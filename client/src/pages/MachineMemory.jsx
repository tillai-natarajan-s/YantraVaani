import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Brain } from 'lucide-react';
import { api, session, useLive } from '../lib/api';
import { MachineTag, Health, Logo } from '../components/ui';
import NoteCard from '../components/NoteCard';

// Everything ever said about one machine: problems, fixes, tips, handovers.
export default function MachineMemory() {
  const { code } = useParams();
  const { user } = session.get();
  const [data, setData] = useState(null);
  const [boot, setBoot] = useState(null);
  const [kind, setKind] = useState('');
  const load = () => api(`/machines/${code}`).then(setData);
  useEffect(() => { load(); api('/bootstrap').then(setBoot); }, [code]);
  useLive((type, p) => { if (p?.machine_code === code) load(); });
  if (!data || !boot) return <div className="light-app grid min-h-screen place-items-center">Loading…</div>;
  const m = data.machine;
  const notes = data.notes.filter((n) => n.kind !== 'reply' && (!kind || n.kind === kind));
  const count = (k) => data.notes.filter((n) => n.kind === k).length;

  return (
    <div className="light-app min-h-screen bg-concrete text-coal">
      <header className="bg-coal px-5 py-3 text-paper"><div className="flex items-center gap-4"><Link to="/s" className="rounded-lg bg-steel p-2"><ArrowLeft /></Link><Logo size="text-xl" /></div></header>
      <div className="mx-auto max-w-3xl p-5">
        <div className="mb-5 rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-3"><MachineTag code={m.code} className="text-2xl" /><Health health={m.health} label={m.health.toUpperCase()} /></div>
          <h1 className="mt-2 font-display text-2xl font-bold">{m.name}</h1>
          <p className="mt-1 flex items-center gap-2 text-black/60"><Brain className="h-4 w-4" /> Machine memory — what workers can ask about by voice, in their own language.</p>
          <div className="mt-4 grid grid-cols-4 gap-2 text-center">
            {[['Open', m.open], ['This week', m.week], ['Tips', count('tip')], ['Handovers', count('handover')]].map(([l, v]) => (
              <div key={l} className="rounded-xl bg-concrete p-2"><div className="font-display text-2xl font-bold">{v}</div><div className="text-xs text-black/50">{l}</div></div>
            ))}
          </div>
        </div>
        <div className="mb-3 flex gap-2">
          {[['', 'Everything'], ['report', 'Reports'], ['tip', 'Tips'], ['handover', 'Handovers']].map(([k, l]) => (
            <button key={k} onClick={() => setKind(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${kind === k ? 'bg-coal text-paper' : 'bg-white'}`}>{l}</button>
          ))}
        </div>
        <div className="space-y-3">
          {notes.map((n) => <NoteCard key={n.id} note={{ ...n, replies: data.notes.filter((r) => r.parent_id === n.id) }} lang={user.lang} issueLabels={boot.issueLabels} onChange={load} />)}
        </div>
      </div>
    </div>
  );
}
