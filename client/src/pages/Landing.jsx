import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HardHat, LayoutDashboard, Settings, Factory, Sparkles, Mic, Flag, HelpCircle, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { api, session } from '../lib/api';
import { Logo, Stripe, Button } from '../components/ui';

export default function Landing() {
  const nav = useNavigate();
  const [boot, setBoot] = useState(null);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ factoryName: '', city: '', adminName: '', pin: '' });
  const [mode, setMode] = useState('choose');

  const load = () => api('/bootstrap').then(setBoot).catch((e) => setErr(e.message));
  useEffect(() => {
    const s = session.get();
    if (s) nav(s.user.role === 'worker' ? '/w' : s.user.role === 'admin' ? '/admin' : '/s', { replace: true });
    else load();
  }, []);

  const sample = async () => { await api('/setup/sample', { method: 'POST', body: {} }); load(); };
  const create = async () => {
    setErr('');
    try { await api('/setup/new', { method: 'POST', body: form }); await load(); nav('/login/admin'); } catch (e) { setErr(e.message); }
  };

  if (!boot) return <div className="grid min-h-screen place-items-center"><Logo size="text-3xl" /></div>;

  const aiOn = boot.ai.llm !== 'rules';
  return (
    <div className="min-h-screen">
      <Stripe />
      <div className="mx-auto grid min-h-[calc(100vh-8px)] max-w-md items-center gap-10 px-6 py-10 lg:max-w-6xl lg:grid-cols-[1.15fr_1fr] lg:gap-20 lg:px-12">
        <section className="flex flex-col">
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .4 }}><Logo size="text-4xl lg:text-6xl" /></motion.div>
        <Greeting />
        <p className="mt-2 font-display text-xl text-paper lg:text-4xl lg:leading-tight">
          <motion.span className="block" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .35, duration: .45 }}>Every machine remembers.</motion.span>
          <motion.span className="block text-safety" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .8, duration: .45 }}>Every worker is heard.</motion.span>
        </p>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="mt-3 text-mute lg:mt-5 lg:max-w-lg lg:text-lg">Voice-first reporting, questions and shift handover for factory floors — in Hindi, Odia, Bengali, Assamese, Tamil and English.</motion.p>

        <div className={`mt-6 flex items-start gap-3 rounded-xl p-3 text-sm ${aiOn ? 'bg-ok/15 text-ok' : 'bg-safety/10 text-safety'}`}>
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{aiOn
            ? `AI mode on — speech: ${boot.ai.speech}, understanding: ${boot.ai.llm}.`
            : 'Running without API keys: browser speech + built-in rules. Add a Sarvam key in Admin → Settings for full multilingual AI.'}</span>
        </div>
        <div className="mt-8 hidden gap-3 lg:grid lg:grid-cols-3">
          {[[Flag, 'Report by voice', 'Any language, read back before sending'], [HelpCircle, 'Ask the machine', 'Answers from its own spoken memory'], [AlertTriangle, 'Instant safety alerts', '"Dhuaan!" turns the dashboard red']].map(([I, h, d], i) => (
            <motion.div key={h} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 + i * .12 }} className="rounded-2xl bg-steel p-4">
              <I className="mb-2 h-6 w-6 text-safety" /><div className="font-display font-bold">{h}</div><div className="mt-1 text-sm text-mute">{d}</div>
            </motion.div>
          ))}
        </div>
        </section>
        <section className="flex flex-col lg:rounded-3xl lg:bg-steel/40 lg:p-8 lg:ring-1 lg:ring-steel2">

        {!boot.factory ? (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-bold">Set up your factory</h2>
            {mode === 'choose' && (
              <>
                <Button className="w-full py-4 text-lg" onClick={sample}><Sparkles /> Load sample factory</Button>
                <p className="text-sm text-mute">6 machines, 5 workers in 5 languages, a supervisor and real-looking history. Best for trying it out.</p>
                <Button variant="ghost" className="w-full py-4 text-lg text-paper" onClick={() => setMode('new')}><Factory /> Start fresh</Button>
              </>
            )}
            {mode === 'new' && (
              <div className="space-y-3">
                {[['factoryName', 'Factory name'], ['city', 'City'], ['adminName', 'Your name (admin)'], ['pin', 'Choose a 4-digit PIN']].map(([k, l]) => (
                  <input key={k} placeholder={l} value={form[k]} inputMode={k === 'pin' ? 'numeric' : 'text'} maxLength={k === 'pin' ? 4 : 80}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="w-full rounded-xl bg-steel px-4 py-3 text-paper outline-none focus:ring-2 focus:ring-safety" />
                ))}
                {err && <p className="text-signal">{err}</p>}
                <Button className="w-full py-3" onClick={create}>Create factory</Button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm uppercase tracking-widest text-mute">{boot.factory.name} · {boot.factory.city}</p>
            <button onClick={() => nav('/login/worker')} className="flex w-full items-center gap-4 rounded-2xl bg-safety p-5 text-left text-coal active:scale-[.98]">
              <HardHat className="h-12 w-12" />
              <div><div className="font-display text-2xl font-bold">I'm a worker</div><div className="font-medium">मज़दूर · தொழிலாளி · শ্রমিক · ଶ୍ରମିକ</div></div>
              <Mic className="ml-auto h-8 w-8" />
            </button>
            <button onClick={() => nav('/login/supervisor')} className="flex w-full items-center gap-4 rounded-2xl bg-steel p-5 text-left active:scale-[.98]">
              <LayoutDashboard className="h-12 w-12 text-safety" />
              <div><div className="font-display text-2xl font-bold">I'm a supervisor</div><div className="text-mute">Dashboard · மேற்பார்வையாளர்</div></div>
            </button>
            <button onClick={() => nav('/login/admin')} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-mute hover:text-paper">
              <Settings className="h-5 w-5" /> Factory admin
            </button>
          </div>
        )}
        <p className="pt-8 text-xs text-mute">Tip: on Android Chrome, use "Add to Home screen" to install YantraVaani like an app.</p>
        </section>
      </div>
    </div>
  );
}

const HELLO = [['नमस्ते', 'Hindi'], ['வணக்கம்', 'Tamil'], ['নমস্কার', 'Bengali'], ['ନମସ୍କାର', 'Odia'], ['নমস্কাৰ', 'Assamese'], ['Hello', 'English']];
function Greeting() {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % HELLO.length), 1800); return () => clearInterval(t); }, []);
  return (
    <div className="mt-5 flex h-10 items-center gap-3 overflow-hidden">
      <AnimatePresence mode="wait">
        <motion.span key={i} initial={{ y: 28, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -28, opacity: 0 }} transition={{ duration: .35 }}
          className="font-display text-3xl font-bold text-safety">{HELLO[i][0]}</motion.span>
      </AnimatePresence>
      <span className="text-xs uppercase tracking-widest text-mute">{HELLO[i][1]}</span>
    </div>
  );
}
