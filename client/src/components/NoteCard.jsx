import { useRef, useState } from 'react';
import { ChevronDown, CheckCircle2, Mic, Square, Volume2, ThumbsUp, Trash2, Loader2, Languages } from 'lucide-react';
import { api, audioUrl, timeAgo } from '../lib/api';
import { speak, startRecording } from '../lib/voice';
import { MachineTag } from './ui';

const LANG_TAG = { hi: 'HI', or: 'OR', bn: 'BN', as: 'AS', ta: 'TA', en: 'EN' };
const EDGE = { critical: 'border-l-signal', medium: 'border-l-amber', low: 'border-l-ok' };
const KIND = { report: 'Report', tip: 'Operator tip', handover: 'Shift handover' };

export default function NoteCard({ note, lang, issueLabels, onChange, compact, isNew }) {
  const [open, setOpen] = useState(false);
  const [rec, setRec] = useState(null);
  const [busy, setBusy] = useState(false);
  const [allLangs, setAllLangs] = useState(false);
  const [done, setDone] = useState(false);
  const recRef = useRef(null);
  const text = note.translations[lang] || note.translations.en || note.transcript;
  const crit = note.urgency === 'critical' && note.status === 'open';

  const quick = async (q) => { setBusy(true); await api(`/notes/${note.id}/reply`, { method: 'POST', body: { quick: q } }); setBusy(false); onChange?.(); };
  const voiceReply = async () => {
    if (!recRef.current) {
      try { const r = await startRecording(lang); recRef.current = r; setRec(r); } catch { alert('Microphone blocked'); }
      return;
    }
    const r = recRef.current; recRef.current = null; setRec(null); setBusy(true);
    const out = await r.stop();
    const form = new FormData();
    form.append('browserTranscript', out.transcript);
    if (out.blob.size > 1000) form.append('audio', out.blob, 'reply.webm');
    try { await api(`/notes/${note.id}/reply`, { method: 'POST', form }); } catch (e) { alert(e.message); }
    setBusy(false); onChange?.();
  };
  const act = async (path, method = 'POST') => {
    setBusy(true); await api(`/notes/${note.id}${path}`, { method }); setBusy(false);
    if (path === '/resolve') { setDone(true); setTimeout(() => onChange?.(), 700); } else onChange?.();
  };

  return (
    <div className={`${isNew ? 'new-flash' : ''} ${done ? '!bg-ok/25 !border-l-ok scale-[.98]' : ''} rounded-xl border-l-[6px] bg-white p-4 shadow-sm transition-all duration-500 ${EDGE[note.urgency] || 'border-l-mute'} ${crit ? 'ring-2 ring-signal' : ''} ${note.status === 'resolved' ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <MachineTag code={note.machine_code || '?'} className="text-xs text-coal" />
        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${crit ? 'bg-signal text-white' : 'bg-black/5'}`}>
          {note.kind === 'report' ? (issueLabels?.[lang]?.[note.issue_type] || note.issue_type) : KIND[note.kind]}
        </span>
        {note.status === 'unclear' && <span className="rounded-full bg-amber/20 px-2 py-0.5 text-xs font-bold text-amber">Unclear — listen</span>}
        {note.status === 'resolved' && <span className="rounded-full bg-ok/20 px-2 py-0.5 text-xs font-bold text-green-700">Resolved</span>}
        {note.kind === 'tip' && !note.approved && <span className="rounded-full bg-safety/30 px-2 py-0.5 text-xs font-bold">Needs approval</span>}
        <span className="ml-auto text-xs text-black/50">{note.user_name} · {LANG_TAG[note.lang] || note.lang} · {timeAgo(note.created_at)}</span>
      </div>

      <div className="mt-2 flex items-start gap-2">
        <p className={`flex-1 font-semibold ${compact ? 'text-base' : 'text-lg'}`}>{text || '(voice only)'}</p>
        <button onClick={() => speak(text, lang)} className="text-black/40 hover:text-black" aria-label="Read aloud"><Volume2 className="h-5 w-5" /></button>
      </div>

      {done && <p className="mt-1 flex items-center gap-1 font-semibold text-green-700"><CheckCircle2 className="h-4 w-4" /> Resolved — worker told by voice</p>}
      <div className="mt-1 flex flex-wrap gap-4">
        <button onClick={() => setOpen(!open)} className="flex items-center gap-1 text-xs text-black/50 hover:text-black">
          <ChevronDown className={`h-3 w-3 transition ${open ? 'rotate-180' : ''}`} /> Original words & audio
        </button>
        <button onClick={() => setAllLangs(!allLangs)} className="flex items-center gap-1 text-xs text-black/50 hover:text-black">
          <Languages className="h-3 w-3" /> {allLangs ? 'Hide' : 'All'} languages
        </button>
      </div>
      {allLangs && (
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {['hi', 'ta', 'or', 'bn', 'as', 'en'].map((l) => (
            <div key={l} className="slide-in flex items-start gap-2 rounded-lg bg-concrete p-2 text-sm">
              <span className="mt-0.5 rounded bg-coal px-1.5 text-[10px] font-bold text-safety">{LANG_TAG[l]}</span>
              <span className="flex-1">{note.translations[l] || <i className="text-black/40">add AI key to translate</i>}</span>
              {note.translations[l] && <button onClick={() => speak(note.translations[l], l)} className="text-black/40 hover:text-black"><Volume2 className="h-4 w-4" /></button>}
            </div>
          ))}
        </div>
      )}
      {open && (
        <div className="mt-2 space-y-2 rounded-lg bg-concrete p-3 text-sm">
          <p><span className="font-semibold">Said ({note.lang}):</span> {note.transcript || '—'}</p>
          {note.translations.en && lang !== 'en' && <p><span className="font-semibold">English:</span> {note.translations.en}</p>}
          {note.audio_path && <audio controls src={audioUrl(note.audio_path)} className="h-9 w-full" />}
          <p className="text-xs text-black/40">Understood by: {note.source === 'llm' ? 'AI' : note.source === 'seed' ? 'sample data' : 'built-in rules'}</p>
        </div>
      )}

      {note.replies?.length > 0 && (
        <div className="mt-3 space-y-1 border-t border-black/5 pt-2">
          {note.replies.map((r) => <p key={r.id} className="text-sm text-black/70">↳ <b>{r.user_name}:</b> {r.translations[lang] || r.transcript}</p>)}
        </div>
      )}

      {!compact && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {(note.kind === 'report') && note.status !== 'resolved' && (
            <>
              <button disabled={busy} onClick={() => quick('coming')} className="rounded-lg bg-coal px-3 py-1.5 text-sm font-semibold text-paper">Coming now</button>
              <button disabled={busy} onClick={() => quick('stop')} className="rounded-lg bg-signal px-3 py-1.5 text-sm font-semibold text-white">Stop machine</button>
              <button disabled={busy} onClick={() => quick('noted')} className="rounded-lg bg-black/5 px-3 py-1.5 text-sm font-semibold">Noted</button>
              <button disabled={busy && !rec} onClick={voiceReply} className={`flex items-center gap-2 rounded-xl px-4 py-2 font-bold shadow-sm transition ${rec ? 'animate-pulse bg-signal text-white' : 'bg-safety hover:brightness-95'}`}>
                {rec ? <><Square className="h-5 w-5" /> Stop & send</> : <><Mic className="h-5 w-5" /> Speak reply <span className="text-xs font-medium opacity-70">→ {LANG_TAG[note.user_lang || note.lang]}</span></>}
              </button>
              <button disabled={busy} onClick={() => act('/resolve')} className="ml-auto flex items-center gap-1 rounded-lg bg-ok px-3 py-1.5 text-sm font-semibold"><CheckCircle2 className="h-4 w-4" /> Resolve</button>
            </>
          )}
          {note.kind === 'tip' && !note.approved && (
            <button disabled={busy} onClick={() => act('/approve')} className="flex items-center gap-1 rounded-lg bg-ok px-3 py-1.5 text-sm font-semibold"><ThumbsUp className="h-4 w-4" /> Approve — let workers hear it</button>
          )}
          {note.kind !== 'report' && (
            <button disabled={busy} onClick={() => confirm('Delete this note?') && act('', 'DELETE')} className="ml-auto text-black/30 hover:text-signal" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
          )}
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        </div>
      )}
    </div>
  );
}
