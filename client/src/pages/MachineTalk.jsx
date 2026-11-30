import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Volume2, Check, RotateCcw, AlertTriangle, Keyboard, Send, CloudOff, Flag, HelpCircle, Lightbulb, LogOut as EndIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { api, session, useLive } from '../lib/api';
import { t, yesNo } from '../lib/i18n';
import { speak, stopSpeaking, vibrate, queueVoice, flushQueue, pendingCount } from '../lib/voice';
import { MicButton, MachineTag, Stripe, Health, Wave } from '../components/ui';
import Inbox from './Inbox';

// Sample sentences so anyone can try the flow without a microphone.
const SAMPLES = {
  report: { hi: ['Spindle garam ho gaya, 30 piece reject', 'Machine se ajeeb awaaz aa rahi hai', 'Dhuaan aa raha hai!'], ta: ['ஸ்பிண்டில் சூடாக உள்ளது, 20 பீஸ் reject', 'மெஷின் நின்று போச்சு'], bn: ['মেশিন বন্ধ হয়ে গেছে', 'coolant শেষ'], or: ['ମେସିନରୁ ଅଦ୍ଭୁତ ଶବ୍ଦ ଆସୁଛି', 'ମେସିନ ବନ୍ଦ ହୋଇଗଲା'], as: ['coolant শেষ হৈ আহিছে'], en: ['Spindle is overheating, 30 pieces rejected', 'Smoke coming from the motor!'] },
  ask: { hi: ['Is machine mein kya problem hai?'], ta: ['இந்த மெஷினில் என்ன பிரச்சினை?'], bn: ['এই মেশিনে কী সমস্যা?'], or: ['ଏହି ମେସିନରେ କଣ ସମସ୍ୟା?'], as: ['এই মেচিনত কি সমস্যা?'], en: ['What problems does this machine have?'] },
  tip: { hi: ['Shuru karne se pehle oil level check karo'], ta: ['ஆரம்பிக்கும் முன் ஆயில் லெவல் பாருங்கள்'], bn: ['চালু করার আগে তেল দেখে নিন'], or: ['ଆରମ୍ଭ ପୂର୍ବରୁ ତେଲ ଦେଖନ୍ତୁ'], as: ['আৰম্ভ কৰাৰ আগতে তেল চাওক'], en: ['Check the oil level before starting'] },
  handover: { hi: ['Aaj 200 piece hue, coolant thoda kam hai'], ta: ['இன்று 200 பீஸ் முடிந்தது, கூலன்ட் குறைவு'], bn: ['আজ ২০০ পিস হয়েছে, কুল্যান্ট কম'], or: ['ଆଜି 200 ପିସ ହେଲା, କୁଲାଣ୍ଟ କମ'], as: ['আজি ২০০ পিচ হ\'ল'], en: ['200 pieces done today, coolant is low'] },
};
const MODES = [
  { id: 'report', icon: Flag, hint: 'reportHint' },
  { id: 'ask', icon: HelpCircle, hint: 'askHint' },
  { id: 'tip', icon: Lightbulb, hint: 'tipHint' },
];

export default function MachineTalk() {
  const { code } = useParams();
  const nav = useNavigate();
  const { user } = session.get();
  const lang = user.lang;
  const [data, setData] = useState(null);
  const [mode, setMode] = useState('report');
  const [busy, setBusy] = useState(false);
  const [feed, setFeed] = useState([]);
  const [confirm, setConfirm] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [alert, setAlert] = useState(null);
  const [prefix, setPrefix] = useState('');
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [pending, setPending] = useState(0);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(false);
  const [wide, setWide] = useState(() => window.innerWidth >= 1024);
  useEffect(() => { const f = () => setWide(window.innerWidth >= 1024); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  const spokeWarn = useRef(false);
  const bottom = useRef();

  const load = () => api(`/machines/${code}`).then((d) => {
    setData(d);
    if (!spokeWarn.current) {
      spokeWarn.current = true;
      const intro = [d.warning, d.handover?.text].filter(Boolean).join(' ');
      if (intro) speak(intro, lang);
    }
  }).catch(() => nav('/w'));
  useEffect(() => { load(); pendingCount().then(setPending); return stopSpeaking; }, [code]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [feed, confirm]);
  useEffect(() => {
    const on = async () => { const n = await flushQueue(); if (n) { setPending(await pendingCount()); load(); } };
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
  }, []);
  useLive((type, p) => { if (['note', 'alert'].includes(type) && p.machine_code === code) load(); });

  const push = (who, text, extra = {}) => setFeed((f) => [...f, { id: Math.random(), who, text, ...extra }]);
  const reply = (text) => { push('machine', text); speak(text, lang); };

  async function send({ blob, transcript, duration }) {
    setError('');
    if (confirm) {
      // Hands-free: answer the read-back by voice.
      let said = transcript;
      if (!said && blob && blob.size > 1000) {
        try {
          const f = new FormData(); f.append('audio', blob, 'v.webm'); f.append('lang', lang);
          said = (await api('/stt', { method: 'POST', form: f })).transcript || '';
        } catch { /* ignore */ }
      }
      const ans = yesNo(said);
      if (said) push('me', said);
      if (ans === 'yes') return yes();
      if (ans === 'no') return no();
      speak(t('sayYesNo', lang), lang);
      return;
    }
    const full = [prefix, transcript].filter(Boolean).join(' ');
    if (!transcript && (!blob || duration < 700)) { reply(t('again', lang) + '…'); return; }
    if (transcript) push('me', transcript);
    const fields = { mode, machineId: String(data.machine.id), lang, browserTranscript: full, prefix };
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    if (blob && blob.size > 1000) form.append('audio', blob, 'voice.webm');
    if (!navigator.onLine) { await queueVoice(fields, blob); setPending(await pendingCount()); reply(t('pending', lang)); return; }
    setBusy(true);
    try {
      const r = await api('/voice', { method: 'POST', form });
      if (r.transcript && !transcript) push('me', r.transcript);
      handle(r);
    } catch (e) {
      if (e instanceof TypeError) { await queueVoice(fields, blob); setPending(await pendingCount()); reply(t('pending', lang)); }
      else setError(e.message);
    } finally { setBusy(false); }
  }

  function handle(r) {
    if (r.status === 'confirm') { setPrefix(''); setConfirm(r.note); speak(r.say, lang); return; }
    if (r.status === 'alert') { setPrefix(''); setAlert(r); vibrate([500, 150, 500, 150, 500]); speak(r.say, lang); load(); return; }
    if (r.status === 'clarify') { setPrefix(r.transcript); reply(r.say); return; }
    setPrefix('');
    if (r.status === 'answer' || r.status === 'saved' || r.status === 'empty' || r.status === 'error') { reply(r.say); load(); }
  }

  const yes = async () => {
    const r = await api(`/notes/${confirm.id}/confirm`, { method: 'POST' });
    push('machine', `✓ ${confirm.translations[lang] || confirm.translations.en}`, { ok: true });
    setConfirm(null); setAttempt(0); setTick(true); setTimeout(() => setTick(false), 1100); speak(r.say, lang); load();
  };
  const no = async () => {
    const next = attempt + 1;
    const r = await api(`/notes/${confirm.id}/reject`, { method: 'POST', body: { attempt: next } });
    setConfirm(null);
    setAttempt(r.status === 'unclear' ? 0 : next);
    reply(r.say);
  };
  const sendTyped = () => { if (typed.trim()) { send({ transcript: typed.trim(), duration: 2000 }); setTyped(''); } };
  const endShift = () => { setMode('handover'); reply(t('handoverHint', lang)); };

  if (!data) return <div className="grid min-h-screen place-items-center text-mute">…</div>;
  const m = data.machine;
  const hintKey = mode === 'handover' ? 'handoverHint' : MODES.find((x) => x.id === mode).hint;

  return (
    <div className="mx-auto flex h-[100dvh] max-w-7xl flex-col overflow-hidden">
      {m.health === 'critical' ? <div className="hazard-stripe hazard-move h-3" /> : <Stripe />}
      <header className="flex items-center gap-3 px-4 py-3 lg:px-8 lg:py-5">
        <button onClick={() => nav('/w')} className="grid h-12 w-12 place-items-center rounded-xl bg-steel" aria-label="Back"><ArrowLeft /></button>
        <div className="flex-1">
          <MachineTag code={m.code} className="text-lg text-safety" />
          <div className="mt-0.5"><Health health={m.health} label={t(m.health === 'critical' ? 'machineCrit' : m.health === 'warning' ? 'machineWarn' : 'machineOk', lang)} /></div>
        </div>
        <button onClick={endShift} className="flex flex-col items-center rounded-xl bg-steel px-3 py-2 text-xs"><EndIcon className="h-5 w-5 text-safety" />{t('endShift', lang)}</button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:gap-6 lg:px-4 lg:pb-4">
      {/* conversation */}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-2 lg:rounded-3xl lg:bg-steel/30 lg:p-6 lg:ring-1 lg:ring-steel2">
      <div className="-mx-5"><Inbox lang={lang} /></div>

      {data.warning && (
        <button onClick={() => speak(data.warning, lang)} className="mb-3 flex items-center gap-3 rounded-2xl bg-signal p-4 text-left text-white">
          <AlertTriangle className="h-8 w-8 shrink-0" /><span className="flex-1 font-semibold">{data.warning}</span><Volume2 className="h-6 w-6 shrink-0" />
        </button>
      )}
      {data.handover && (
        <div className="mb-3 flex items-center gap-3 rounded-2xl bg-steel p-4 ring-2 ring-safety">
          <button onClick={() => speak(data.handover.text, lang)} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-safety text-coal"><Volume2 /></button>
          <div className="flex-1"><div className="text-xs font-semibold uppercase tracking-wider text-safety">{t('handoverForYou', lang)}</div><div>{data.handover.text}</div></div>
          <button onClick={async () => { await api(`/notes/${data.handover.id}/heard`, { method: 'POST' }); load(); }} className="grid h-12 w-12 place-items-center rounded-full bg-coal"><Check /></button>
        </div>
      )}
      {pending > 0 && <div className="mb-3 flex items-center gap-2 rounded-xl bg-amber/20 p-3 text-amber"><CloudOff className="h-5 w-5" />{pending} · {t('pending', lang)}</div>}

        {!feed.length && !confirm && (
          <div className="hidden h-[60%] flex-col items-center justify-center text-center text-mute lg:flex">
            <Wave className="mb-4 h-16 w-20 text-safety/40" />
            <div className="font-display text-2xl font-bold text-paper">{m.name}</div>
            <div className="mt-1">{t(hintKey, lang)}</div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {feed.map((f) => (
            <motion.div key={f.id} layout initial={{ opacity: 0, x: f.who === 'me' ? 40 : -40, scale: .96 }} animate={{ opacity: 1, x: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }} className={`flex ${f.who === 'me' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-lg ${f.who === 'me' ? 'rounded-br-md bg-steel2' : f.ok ? 'rounded-bl-md bg-ok/20 text-ok' : 'rounded-bl-md bg-steel'}`}>
                {f.who !== 'me' && <button onClick={() => speak(f.text, lang)} className="float-right ml-2 text-mute" aria-label={t('replay', lang)}><Volume2 className="h-5 w-5" /></button>}
                {f.text}
              </div>
            </motion.div>
          ))}
          {busy && (
            <motion.div key="typing" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex justify-start">
              <div className="flex gap-1.5 rounded-2xl rounded-bl-md bg-steel px-5 py-4">
                {[0, 1, 2].map((i) => <span key={i} className="typing-dot h-2.5 w-2.5 rounded-full bg-safety" style={{ animationDelay: `${i * 0.15}s` }} />)}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
        {confirm && (
          <motion.div key={confirm.id} initial={{ opacity: 0, scale: .85, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .6, y: -40 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }} className="rounded-2xl bg-steel p-4 ring-2 ring-safety">
            <div className="mb-1 text-sm font-semibold uppercase tracking-wider text-safety">{t('isRight', lang)} · <span className="normal-case text-mute">🎤 {t('sayYesNo', lang)}</span></div>
            <div className="mb-4 text-2xl font-bold">{confirm.translations[lang] || confirm.translations.en}</div>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={yes} className="flex h-20 items-center justify-center gap-2 rounded-2xl bg-ok text-xl font-bold text-coal"><Check className="h-8 w-8" />{t('yes', lang)}</button>
              <button onClick={no} className="flex h-20 items-center justify-center gap-2 rounded-2xl bg-steel2 text-xl font-bold"><RotateCcw className="h-7 w-7" />{t('again', lang)}</button>
            </div>
          </motion.div>
        )}
        </AnimatePresence>
        <div ref={bottom} />
      </div>

      {/* mic + modes */}
      <div className="shrink-0 border-t border-steel bg-coal px-4 pb-4 pt-3 lg:flex lg:w-[460px] lg:flex-col lg:justify-center lg:rounded-3xl lg:border-0 lg:bg-steel/30 lg:p-6 lg:ring-1 lg:ring-steel2">
        {mode !== 'handover' ? (
          <div className="mb-3 grid grid-cols-3 gap-2 rounded-2xl bg-steel p-1">
            {MODES.map(({ id, icon: I }) => (
              <button key={id} onClick={() => { setMode(id); setPrefix(''); speak(t(MODES.find((x) => x.id === id).hint, lang), lang); }}
                className={`relative flex h-14 items-center justify-center gap-2 rounded-xl text-lg font-bold ${mode === id ? 'text-coal' : 'text-paper'}`}>
                {mode === id && <motion.span layoutId="modepill" className="absolute inset-0 rounded-xl bg-safety" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <span className="relative flex items-center gap-2"><I className="h-5 w-5" />{t(id, lang)}</span></button>
            ))}
          </div>
        ) : (
          <div className="mb-4 flex items-center justify-between rounded-2xl bg-safety/15 p-3 text-safety">
            <span className="font-bold">{t('endShift', lang)}</span>
            <button onClick={() => setMode('report')} className="rounded-lg bg-steel px-3 py-1 text-paper">✕</button>
          </div>
        )}
        <p className="mb-2 text-center text-sm text-mute">{confirm ? t('sayYesNo', lang) : t(hintKey, lang)}</p>
        <MicButton compact={!wide && (feed.length > 0 || !!confirm || !!data.warning || !!data.handover)} lang={lang} busy={busy} onResult={send}
          onError={() => setError('mic')} label={t('holdToTalk', lang)} listeningLabel={t('listening', lang)} thinkingLabel={t('thinking', lang)} />
        {error === 'mic' ? (
          <div className="mt-3 rounded-xl bg-signal/15 p-3 text-sm text-paper ring-1 ring-signal">
            <div className="mb-1 font-bold text-signal">🎤 {t('noMic', lang)}</div>
            <div>{t('micHelp', lang)}</div>
          </div>
        ) : error && <p className="mt-2 text-center text-signal">{error}</p>}
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {(confirm ? [{ hi: 'हाँ', ta: 'ஆம்', bn: 'হ্যাঁ', or: 'ହଁ', as: 'হয়', en: 'yes' }[lang]] : (SAMPLES[mode]?.[lang] || SAMPLES[mode]?.en || [])).map((s) => (
            <button key={s} disabled={busy} onClick={() => send({ transcript: s, duration: 2000 })} className="rounded-full bg-steel px-3 py-1.5 text-sm text-mute hover:text-paper">“{s}”</button>
          ))}
          <button onClick={() => setTyping((x) => !x)} className="rounded-full bg-steel px-3 py-1.5 text-mute" aria-label="Type instead"><Keyboard className="h-4 w-4" /></button>
        </div>
        {typing && (
          <div className="mt-3 flex gap-2">
            <input value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendTyped()} placeholder="Type if you can't speak…" className="flex-1 rounded-xl bg-steel px-4 py-3 outline-none" />
            <button onClick={sendTyped} className="grid w-14 place-items-center rounded-xl bg-safety text-coal"><Send /></button>
          </div>
        )}
      </div>

      </div>
      <AnimatePresence>
        {tick && (
          <motion.div key="tick" className="pointer-events-none fixed inset-0 z-40 grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div initial={{ scale: .3, rotate: -30 }} animate={{ scale: [0.3, 1.15, 1], rotate: 0 }} exit={{ scale: .4, y: -220, opacity: 0 }} transition={{ duration: .45 }}
              className="grid h-36 w-36 place-items-center rounded-full bg-ok text-coal shadow-[0_0_60px_rgba(52,199,89,.6)]"><Check className="h-20 w-20" strokeWidth={3} /></motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {alert && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flash-red fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 p-8 text-center text-white">
          <div className="hazard-stripe hazard-move absolute inset-x-0 top-0 h-5" /><div className="hazard-stripe hazard-move absolute inset-x-0 bottom-0 h-5" />
          <motion.div initial={{ scale: .2 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }}><AlertTriangle className="shake h-32 w-32" /></motion.div>
          <div className="font-display text-4xl font-bold">{t('alertSent', lang)}</div>
          <div className="text-3xl font-bold">{t('safe', lang)}</div>
          <div className="text-lg opacity-90">{alert.note?.translations?.[lang]}</div>
          <button onClick={() => { setAlert(null); stopSpeaking(); }} className="mt-4 h-16 w-48 rounded-2xl bg-white text-2xl font-bold text-signal">{t('ok', lang)}</button>
        </motion.div>
      )}
    </div>
  );
}
