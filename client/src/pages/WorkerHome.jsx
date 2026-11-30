import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, QrCode, ChevronRight, Mic, CheckCircle2 } from 'lucide-react';
import { api, session, useLive } from '../lib/api';
import { t } from '../lib/i18n';
import { speak, vibrate } from '../lib/voice';
import { Logo, Stripe, MachineTag, Health } from '../components/ui';
import Inbox from './Inbox';

export default function WorkerHome() {
  const nav = useNavigate();
  const { user } = session.get();
  const lang = user.lang;
  const [machines, setMachines] = useState([]);
  const load = () => api('/machines').then(setMachines);
  useEffect(() => { load(); speak(t('myMachines', lang), lang); }, []);
  useLive((type) => { if (['note', 'alert', 'reply'].includes(type)) load(); if (type === 'alert') vibrate([400, 100, 400]); });

  const logout = async () => { await api('/logout', { method: 'POST' }).catch(() => {}); session.clear(); nav('/'); };
  const label = (h) => t(h === 'critical' ? 'machineCrit' : h === 'warning' ? 'machineWarn' : 'machineOk', lang);

  return (
    <div className="min-h-screen pb-10">
      <Stripe />
      <div className="mx-auto max-w-5xl">
      <header className="flex items-center justify-between px-5 py-4">
        <Logo size="text-xl" />
        <button onClick={logout} className="flex items-center gap-2 rounded-xl bg-steel px-3 py-2 text-sm"><LogOut className="h-4 w-4" />{user.name.split(' ')[0]}</button>
      </header>
      <Inbox lang={lang} />
      <main className="px-5">
        <section className="mb-6 rounded-2xl bg-steel p-4">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-safety">{t('howTitle', lang)}</h2>
          <div className="grid grid-cols-3 gap-3 text-center">
            {[[QrCode, 'how1'], [Mic, 'how2'], [CheckCircle2, 'how3']].map(([I, k], i) => (
              <div key={k} className="flex flex-col items-center gap-2">
                <span className="relative grid h-14 w-14 place-items-center rounded-full bg-safety text-coal"><I className="h-7 w-7" /><span className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-coal text-xs font-bold text-safety ring-2 ring-safety">{i + 1}</span></span>
                <span className="text-sm leading-tight">{t(k, lang)}</span>
              </div>
            ))}
          </div>
        </section>
        <h1 className="mb-4 font-display text-2xl font-bold">{t('myMachines', lang)}</h1>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {machines.map((m) => (
            <button key={m.id} onClick={() => nav(`/m/${m.code}`)}
              className={`flex items-center gap-4 rounded-2xl p-4 text-left active:scale-[.98] ${m.health === 'critical' ? 'bg-signal/20 ring-2 ring-signal' : 'bg-steel'}`}>
              <div className="flex-1">
                <MachineTag code={m.code} className="text-xl text-safety" />
                <div className="mt-1 text-mute">{m.name}</div>
                <div className="mt-2"><Health health={m.health} label={label(m.health)} /></div>
              </div>
              <ChevronRight className="h-8 w-8 text-mute" />
            </button>
          ))}
        </div>
        <p className="mt-6 flex items-center gap-2 text-sm text-mute"><QrCode className="h-4 w-4" /> Scan the sticker on your machine to open it directly.</p>
      </main>
      </div>
    </div>
  );
}
