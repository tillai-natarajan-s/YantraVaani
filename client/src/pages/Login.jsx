import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Volume2 } from 'lucide-react';
import { api, session } from '../lib/api';
import { t } from '../lib/i18n';
import { speak } from '../lib/voice';
import { Logo, PinPad } from '../components/ui';

const LANG_NAME = { hi: 'हिन्दी', or: 'ଓଡ଼ିଆ', bn: 'বাংলা', as: 'অসমীয়া', ta: 'தமிழ்', en: 'English' };

export default function Login() {
  const { role } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [users, setUsers] = useState([]);
  const [pick, setPick] = useState(null);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    api('/bootstrap').then((b) => {
      const want = role === 'worker' ? ['worker'] : role === 'admin' ? ['admin'] : ['supervisor', 'admin'];
      setUsers(b.users.filter((u) => want.includes(u.role)));
    });
  }, [role]);

  const choose = (u) => { setPick(u); setPin(''); setErr(''); speak(`${u.name}. ${t('enterPin', u.lang)}`, u.lang); };
  const login = async (p) => {
    try {
      const r = await api('/login', { method: 'POST', body: { userId: pick.id, pin: p } });
      session.set(r);
      const next = params.get('next');
      nav(next || (r.user.role === 'worker' ? '/w' : r.user.role === 'admin' ? '/admin' : '/s'), { replace: true });
    } catch {
      setErr(t('wrongPin', pick.lang)); setPin(''); speak(t('wrongPin', pick.lang), pick.lang);
    }
  };

  return (
    <div className="mx-auto min-h-screen max-w-md px-6 py-6">
      <div className="mb-8 flex items-center justify-between">
        <button onClick={() => (pick ? setPick(null) : nav('/'))} className="grid h-12 w-12 place-items-center rounded-xl bg-steel" aria-label="Back"><ArrowLeft /></button>
        <Logo size="text-xl" />
      </div>
      {!pick ? (
        <>
          <h1 className="mb-1 font-display text-3xl font-bold">{role === 'worker' ? 'आप कौन हैं? · Who are you?' : 'Sign in'}</h1>
          <p className="mb-6 text-mute">{role === 'worker' ? 'Tap your name' : 'Choose your account'}</p>
          <div className="grid grid-cols-2 gap-3">
            {users.map((u) => (
              <button key={u.id} onClick={() => choose(u)} className="flex flex-col items-center gap-2 rounded-2xl bg-steel p-4 active:bg-steel2">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-safety font-display text-2xl font-bold text-coal">{u.name.split(' ').map((x) => x[0]).join('').slice(0, 2)}</span>
                <span className="text-center font-semibold leading-tight">{u.name}</span>
                <span className="text-sm text-mute">{LANG_NAME[u.lang]}</span>
              </button>
            ))}
            {!users.length && <p className="col-span-2 text-mute">No accounts yet. Ask your factory admin to add you.</p>}
          </div>
        </>
      ) : (
        <div className="text-center">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-safety font-display text-3xl font-bold text-coal">{pick.name.split(' ').map((x) => x[0]).join('').slice(0, 2)}</span>
          <h2 className="mt-3 font-display text-2xl font-bold">{pick.name}</h2>
          <button onClick={() => speak(t('enterPin', pick.lang), pick.lang)} className="mx-auto mt-1 mb-6 flex items-center gap-2 text-mute"><Volume2 className="h-4 w-4" />{t('enterPin', pick.lang)}</button>
          <PinPad value={pin} onChange={setPin} onDone={login} />
          {err && <p className="mt-4 font-semibold text-signal">{err}</p>}
          <p className="mt-6 text-xs text-mute">Sample PINs: Ramesh 1111 · Bikash 2222 · Rahul 3333 · Pranjal 4444 · Selvam 6666 · Murugan 5555 · Admin 0000</p>
        </div>
      )}
    </div>
  );
}
