// Voice in and out.
// Recording: MediaRecorder captures audio for server-side speech-to-text (Sarvam)
// and for the permanent original-audio record. In parallel the browser's own
// speech recognition (when available) gives a transcript, so the app works with no API key.
import { BCP } from './i18n';
import { api } from './api';

const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const browserSttSupported = !!SR;

export async function startRecording(lang) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
  });
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start();
  const started = Date.now();

  let transcript = '';
  let recog = null;
  if (SR) {
    try {
      recog = new SR();
      recog.lang = BCP[lang] || 'hi-IN';
      recog.interimResults = true;
      recog.continuous = true;
      recog.onresult = (e) => {
        transcript = Array.from(e.results).map((r) => r[0].transcript).join(' ');
      };
      recog.onerror = () => {};
      recog.start();
    } catch { recog = null; }
  }

  // Simple level meter for the waveform.
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 64;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const levels = new Uint8Array(analyser.frequencyBinCount);

  return {
    level() { analyser.getByteFrequencyData(levels); return Array.from(levels.slice(0, 16)); },
    liveText: () => transcript,
    async stop() {
      const duration = Date.now() - started;
      if (recog) { try { recog.stop(); } catch { /* ignore */ } }
      await new Promise((r) => { rec.onstop = r; rec.stop(); });
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
      await new Promise((r) => setTimeout(r, 350)); // let final speech results land
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      return { blob, transcript: transcript.trim(), duration };
    },
  };
}

// Speak text in the user's language: server voice (Sarvam) if configured, else browser voice.
let currentAudio = null;
export async function speak(text, lang) {
  if (!text) return;
  stopSpeaking();
  try {
    const r = await api('/tts', { method: 'POST', body: { text, lang } });
    if (r.audio) {
      currentAudio = new Audio(`data:${r.mime || 'audio/wav'};base64,${r.audio}`);
      await currentAudio.play();
      return;
    }
  } catch { /* fall through to browser */ }
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = BCP[lang] || 'hi-IN';
  const voices = window.speechSynthesis.getVoices();
  const v = voices.find((x) => x.lang?.toLowerCase().startsWith(u.lang.toLowerCase().slice(0, 2)));
  if (v) u.voice = v;
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
}
export function stopSpeaking() {
  if (currentAudio) { currentAudio.pause(); currentAudio = null; }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

export function vibrate(pattern = [200, 100, 200]) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}

// Offline queue (IndexedDB): reports recorded with no network are sent later.
const DB = 'yv-offline';
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('queue', { keyPath: 'id', autoIncrement: true });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function queueVoice(fields, blob) {
  const db = await idb();
  await new Promise((res) => { const tx = db.transaction('queue', 'readwrite'); tx.objectStore('queue').add({ fields, blob, at: Date.now() }); tx.oncomplete = res; });
}
export async function pendingCount() {
  try {
    const db = await idb();
    return await new Promise((res) => { const r = db.transaction('queue').objectStore('queue').count(); r.onsuccess = () => res(r.result); r.onerror = () => res(0); });
  } catch { return 0; }
}
export async function flushQueue() {
  const db = await idb();
  const items = await new Promise((res) => { const r = db.transaction('queue').objectStore('queue').getAll(); r.onsuccess = () => res(r.result); });
  let sent = 0;
  for (const it of items) {
    const form = new FormData();
    Object.entries(it.fields).forEach(([k, v]) => form.append(k, v));
    // Queued reports skip the read-back: send as a saved voice note for the supervisor.
    form.set('mode', it.fields.mode === 'ask' ? 'report' : it.fields.mode);
    if (it.blob) form.append('audio', it.blob, 'voice.webm');
    try {
      const r = await api('/voice', { method: 'POST', form });
      if (r.status === 'confirm' && r.note) await api(`/notes/${r.note.id}/confirm`, { method: 'POST' });
      await new Promise((res) => { const tx = db.transaction('queue', 'readwrite'); tx.objectStore('queue').delete(it.id); tx.oncomplete = res; });
      sent++;
    } catch { break; }
  }
  return sent;
}
