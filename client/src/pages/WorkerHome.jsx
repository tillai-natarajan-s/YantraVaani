import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, QrCode, ChevronRight } from 'lucide-react';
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
