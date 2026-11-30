import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Trash2, KeyRound, QrCode, LayoutDashboard, LogOut, RefreshCw, Users, Cog } from 'lucide-react';
import { api, session } from '../lib/api';
import { Logo, Button, MachineTag } from '../components/ui';

const LANGS = [['hi', 'Hindi / Bhojpuri'], ['or', 'Odia'], ['bn', 'Bengali'], ['as', 'Assamese'], ['ta', 'Tamil'], ['en', 'English']];
const input = 'rounded-lg border border-black/10 bg-white px-3 py-2 outline-none focus:ring-2 focus:ring-safety';

export default function Admin() {
  const nav = useNavigate();
  const [users, setUsers] = useState([]);
  const [machines, setMachines] = useState([]);
  const [settings, setSettings] = useState(null);
  const [u, setU] = useState({ name: '', role: 'worker', lang: 'hi', pin: '', phone: '' });
  const [m, setM] = useState({ code: '', name: '', type: '' });
  const [keys, setKeys] = useState({ SARVAM_API_KEY: '', GEMINI_API_KEY: '' });
  const [msg, setMsg] = useState('');

  const load = () => { api('/admin/users').then(setUsers); api('/machines').then(setMachines); api('/admin/settings').then(setSettings); };
  useEffect(load, []);
  const run = async (fn, ok) => { setMsg(''); try { await fn(); setMsg(ok); load(); } catch (e) { setMsg(`⚠ ${e.message}`); } };

  return (
    <div className="light-app min-h-screen bg-concrete text-coal">
      <header className="flex flex-wrap items-center gap-3 bg-coal px-5 py-3 text-paper">
        <Logo size="text-xl" /><span className="text-sm text-mute">Factory admin</span>
        <div className="ml-auto flex gap-2 text-sm">
          <Link to="/s" className="flex items-center gap-1 rounded-lg bg-steel px-3 py-1.5"><LayoutDashboard className="h-4 w-4" /> Dashboard</Link>
          <button onClick={() => { session.clear(); nav('/'); }} className="flex items-center gap-1 rounded-lg bg-steel px-3 py-1.5"><LogOut className="h-4 w-4" /> Log out</button>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-5 p-5 lg:grid-cols-2">
        {msg && <div className="rounded-xl bg-white p-3 font-semibold shadow-sm lg:col-span-2">{msg}</div>}

        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-bold"><Users className="h-5 w-5 text-safety" /> People</h2>
          <div className="mb-4 grid grid-cols-2 gap-2">
            <input className={input} placeholder="Name" value={u.name} onChange={(e) => setU({ ...u, name: e.target.value })} />
            <input className={input} placeholder="Phone (optional)" value={u.phone} onChange={(e) => setU({ ...u, phone: e.target.value })} />
            <select className={input} value={u.role} onChange={(e) => setU({ ...u, role: e.target.value })}><option value="worker">Worker</option><option value="supervisor">Supervisor</option><option value="admin">Admin</option></select>
            <select className={input} value={u.lang} onChange={(e) => setU({ ...u, lang: e.target.value })}>{LANGS.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select>
            <input className={input} placeholder="4-digit PIN" inputMode="numeric" maxLength={4} value={u.pin} onChange={(e) => setU({ ...u, pin: e.target.value.replace(/\D/g, '') })} />
            <Button onClick={() => run(() => api('/admin/users', { method: 'POST', body: u }).then(() => setU({ ...u, name: '', pin: '', phone: '' })), 'Person added')}><Plus className="h-4 w-4" /> Add</Button>
          </div>
          <ul className="divide-y divide-black/5">
            {users.map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-2">
                <span className="flex-1 font-semibold">{x.name}</span>
                <span className="rounded-full bg-concrete px-2 text-xs">{x.role}</span>
                <span className="w-24 text-sm text-black/50">{LANGS.find(([c]) => c === x.lang)?.[1]}</span>
                <button onClick={() => confirm(`Remove ${x.name}?`) && run(() => api(`/admin/users/${x.id}`, { method: 'DELETE' }), 'Removed')} className="text-black/30 hover:text-signal"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-bold"><Cog className="h-5 w-5 text-safety" /> Machines</h2>
          <div className="mb-4 grid grid-cols-3 gap-2">
            <input className={input} placeholder="Code e.g. PRESS-7" value={m.code} onChange={(e) => setM({ ...m, code: e.target.value })} />
            <input className={input} placeholder="Name" value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} />
            <Button onClick={() => run(() => api('/admin/machines', { method: 'POST', body: m }).then(() => setM({ code: '', name: '', type: '' })), 'Machine added')}><Plus className="h-4 w-4" /> Add</Button>
          </div>
          <ul className="divide-y divide-black/5">
            {machines.map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-2">
                <MachineTag code={x.code} className="text-xs" /><span className="flex-1">{x.name}</span>
                <button onClick={() => confirm(`Delete ${x.code} and its whole memory?`) && run(() => api(`/admin/machines/${x.id}`, { method: 'DELETE' }), 'Machine removed')} className="text-black/30 hover:text-signal"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <a href={`/api/admin/qr-sheet?token=${session.get().token}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-coal px-4 py-2 font-semibold text-paper"><QrCode className="h-4 w-4" /> Print QR stickers</a>
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="mb-1 flex items-center gap-2 font-display text-xl font-bold"><KeyRound className="h-5 w-5 text-safety" /> AI keys</h2>
          <p className="mb-3 text-sm text-black/60">
            Current mode — speech: <b>{settings?.ai.speech}</b>, understanding: <b>{settings?.ai.llm}</b>, voice: <b>{settings?.ai.tts}</b>.
            Without keys, YantraVaani uses the browser's speech engine and built-in language rules. A Sarvam AI key adds Indian-language speech-to-text, AI understanding, translation and natural voices.
          </p>
          <div className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
            <input className={input} type="password" placeholder={settings?.SARVAM_API_KEY ? `Sarvam: ${settings.SARVAM_API_KEY}` : 'Sarvam AI key (dashboard.sarvam.ai)'} value={keys.SARVAM_API_KEY} onChange={(e) => setKeys({ ...keys, SARVAM_API_KEY: e.target.value })} />
            <input className={input} type="password" placeholder={settings?.GEMINI_API_KEY ? `Gemini: ${settings.GEMINI_API_KEY}` : 'Gemini key (optional backup)'} value={keys.GEMINI_API_KEY} onChange={(e) => setKeys({ ...keys, GEMINI_API_KEY: e.target.value })} />
            <Button onClick={() => run(() => api('/admin/settings', { method: 'POST', body: Object.fromEntries(Object.entries(keys).filter(([, v]) => v)) }).then(() => setKeys({ SARVAM_API_KEY: '', GEMINI_API_KEY: '' })), 'Keys saved')}>Save keys</Button>
          </div>
          <div className="mt-5 border-t border-black/5 pt-4">
            <Button variant="light" onClick={() => confirm('Replace ALL data with the sample factory?') && run(() => api('/admin/reset-sample', { method: 'POST' }).then(() => { session.clear(); nav('/'); }), 'Sample loaded')}><RefreshCw className="h-4 w-4" /> Reset to sample factory</Button>
          </div>
        </section>
      </div>
    </div>
  );
}
