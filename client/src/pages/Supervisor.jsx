import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, QrCode, Download, Settings, LogOut, Repeat, ClipboardList, Lightbulb, Volume2, Bell, BarChart3 } from 'lucide-react';
import { motion, AnimatePresence, animate } from 'framer-motion';
import { api, session, useLive } from '../lib/api';
import { speak } from '../lib/voice';
import { Logo, MachineTag, Health } from '../components/ui';
import NoteCard from '../components/NoteCard';

function alarm() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35, 0.7].forEach((at) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = 880; o.type = 'square'; g.gain.value = 0.15;
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 0.2);
    });
  } catch { /* no audio */ }
}

export default function Supervisor() {
  const nav = useNavigate();
  const { user } = session.get();
  const lang = user.lang === 'en' ? 'en' : user.lang;
  const [viewLang, setViewLang] = useState(lang);
  const [feed, setFeed] = useState([]);
  const [stats, setStats] = useState(null);
  const [boot, setBoot] = useState(null);
  const [filter, setFilter] = useState({ machine: '', urgency: '', status: 'open' });
  const [flash, setFlash] = useState(null);
  const unlocked = useRef(false);
  const seen = useRef(null);
  const [fresh, setFresh] = useState(new Set());

  const load = () => {
    const qs = new URLSearchParams(Object.entries(filter).filter(([, v]) => v)).toString();
    api(`/feed?${qs}`).then((rows) => {
      if (seen.current) {
        const nu = rows.filter((r) => !seen.current.has(r.id)).map((r) => r.id);
        if (nu.length) { setFresh(new Set(nu)); setTimeout(() => setFresh(new Set()), 1800); }
      } else seen.current = new Set();
      rows.forEach((r) => seen.current.add(r.id));
      setFeed(rows);
    });
    api('/stats').then(setStats);
  };
  useEffect(() => { api('/bootstrap').then(setBoot); }, []);
  useEffect(load, [filter]);
  useLive((type, p) => {
    if (type === 'alert') {
      setFlash(p); alarm(); speak(p.translations[viewLang] || p.translations.en, viewLang);
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(`⚠ ${p.machine_code}: SAFETY ALERT`, { body: p.translations.en || p.transcript });
    }
    if (['note', 'alert', 'reply', 'deleted'].includes(type)) load();
  });
  const enableAlerts = () => { unlocked.current = true; alarm(); if (typeof Notification !== 'undefined') Notification.requestPermission(); };
  const logout = async () => { await api('/logout', { method: 'POST' }).catch(() => {}); session.clear(); nav('/'); };

  if (!stats || !boot) return <div className="light-app grid min-h-screen place-items-center">Loading…</div>;

  return (
    <div className="light-app min-h-screen bg-concrete text-coal">
      <header className="sticky top-0 z-30 bg-coal text-paper">
        {stats.critical > 0 && <div className="hazard-stripe hazard-move h-2" />}
        <div className="flex flex-wrap items-center gap-4 px-5 py-3">
          <Logo size="text-xl" />
          <span className="hidden text-sm text-mute md:block">{boot.factory?.name}</span>
          <div className="ml-auto flex flex-wrap items-center gap-2 text-sm">
            <select value={viewLang} onChange={(e) => setViewLang(e.target.value)} className="rounded-lg bg-steel px-2 py-1.5">
              {Object.entries(boot.langs).map(([c, l]) => <option key={c} value={c}>Read in {l.english}</option>)}
            </select>
            <button onClick={enableAlerts} className="flex items-center gap-1 rounded-lg bg-steel px-3 py-1.5" title="Enable sound and notifications for alerts"><Bell className="h-4 w-4" /> Alerts</button>
            <a href={`/api/admin/qr-sheet?token=${session.get().token}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-lg bg-steel px-3 py-1.5"><QrCode className="h-4 w-4" /> QR stickers</a>
            <a href={`/api/admin/export.csv?token=${session.get().token}`} className="flex items-center gap-1 rounded-lg bg-steel px-3 py-1.5"><Download className="h-4 w-4" /> Export log</a>
            {user.role === 'admin' && <Link to="/admin" className="flex items-center gap-1 rounded-lg bg-steel px-3 py-1.5"><Settings className="h-4 w-4" /> Admin</Link>}
            <button onClick={logout} className="flex items-center gap-1 rounded-lg bg-steel px-3 py-1.5"><LogOut className="h-4 w-4" /> {user.name.split(' ')[0]}</button>
          </div>
        </div>
      </header>

      <AnimatePresence>
      {flash && (
        <motion.div key={flash.id} initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -80, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          className="flash-red sticky top-[60px] z-20 flex items-center gap-4 px-5 py-4 text-white">
          <AlertTriangle className="shake h-10 w-10 shrink-0" />
          <div className="flex-1"><div className="font-display text-xl font-bold">SAFETY ALERT · {flash.machine_code} · {flash.user_name}</div><div className="text-lg">{flash.translations[viewLang] || flash.translations.en}</div><div className="text-sm opacity-80">Said: “{flash.transcript}”</div></div>
          <button onClick={() => speak(flash.translations[viewLang] || flash.translations.en, viewLang)} className="rounded-lg bg-white/20 p-2"><Volume2 /></button>
          <button onClick={() => setFlash(null)} className="rounded-lg bg-white px-4 py-2 font-bold text-signal">Acknowledge</button>
        </motion.div>
      )}
      </AnimatePresence>

      <div className="grid gap-5 p-5 lg:grid-cols-[240px_1fr_320px]">
        {/* machines */}
        <aside className="space-y-2">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            {[['Open', stats.open, 'text-amber'], ['Critical', stats.critical, 'text-signal'], ['Resolved 24h', stats.resolvedToday, 'text-green-600'], ['Unclear', stats.unclear, 'text-black/60']].map(([l, v, c]) => (
              <div key={l} className="rounded-xl bg-white p-3 shadow-sm"><Counter value={v} className={`font-display text-3xl font-bold ${c}`} /><div className="text-xs uppercase tracking-wider text-black/50">{l}</div></div>
            ))}
          </div>
          <h3 className="pt-3 text-xs font-bold uppercase tracking-widest text-black/50">Machines</h3>
          {stats.machines.map((m) => (
            <Link key={m.id} to={`/s/machine/${m.code}`} className={`block rounded-xl bg-white p-3 shadow-sm hover:ring-2 hover:ring-safety ${m.health === 'critical' ? 'ring-2 ring-signal' : ''}`}>
              <div className="flex items-center justify-between"><MachineTag code={m.code} className="text-xs" /><Health health={m.health} label={m.open ? `${m.open} open` : 'OK'} /></div>
              <div className="mt-1 text-sm text-black/60">{m.name}</div>
              <div className="text-xs text-black/40">{m.week} reports this week · {m.tips} tips</div>
            </Link>
          ))}
        </aside>

        {/* feed */}
        <main className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto font-display text-2xl font-bold">Live floor feed</h2>
            <select value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })} className="rounded-lg bg-white px-2 py-1.5 text-sm shadow-sm">
              <option value="open">Open</option><option value="">All</option><option value="resolved">Resolved</option><option value="unclear">Unclear</option>
            </select>
            <select value={filter.urgency} onChange={(e) => setFilter({ ...filter, urgency: e.target.value })} className="rounded-lg bg-white px-2 py-1.5 text-sm shadow-sm">
              <option value="">Any urgency</option><option value="critical">Critical</option><option value="medium">Medium</option><option value="low">Low</option>
            </select>
            <select value={filter.machine} onChange={(e) => setFilter({ ...filter, machine: e.target.value })} className="rounded-lg bg-white px-2 py-1.5 text-sm shadow-sm">
              <option value="">All machines</option>{stats.machines.map((m) => <option key={m.id}>{m.code}</option>)}
            </select>
          </div>
          <AnimatePresence initial={false}>
            {feed.map((n) => (
              <motion.div key={n.id} layout initial={{ opacity: 0, y: -30, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 60, height: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 28 }}>
                <NoteCard note={n} lang={viewLang} issueLabels={boot.issueLabels} onChange={load} isNew={fresh.has(n.id)} />
              </motion.div>
            ))}
          </AnimatePresence>
          {!feed.length && <div className="rounded-xl bg-white p-10 text-center text-black/50">Nothing here. The floor is quiet.</div>}
        </main>

        {/* insights */}
        <aside className="space-y-4">
          <Panel icon={Repeat} title="Repeat offenders" sub="3+ reports in 7 days">
            {stats.repeatOffenders.length ? stats.repeatOffenders.map((m) => (
              <Link key={m.id} to={`/s/machine/${m.code}`} className="flex items-center justify-between rounded-lg p-2 hover:bg-concrete">
                <MachineTag code={m.code} className="text-xs" /><span className="font-display text-xl font-bold text-signal">{m.week}×</span>
              </Link>
            )) : <p className="text-sm text-black/50">No repeat problems this week.</p>}
          </Panel>
          <Panel icon={BarChart3} title="This week" sub="For the factory owner: what goes wrong, and who is speaking">
            <Bars rows={stats.machines.map((m) => ({ k: m.code, c: m.week, label: m.code }))} color="bg-coal" />
            <div className="my-3 border-t border-black/5" />
            <Bars rows={stats.weekByIssue} color="bg-safety" />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {stats.weekLanguages.map((l) => <span key={l.k} className="rounded-full bg-concrete px-2 py-0.5 text-xs font-semibold">{(boot.langs[l.k] || {}).english || l.k}: {l.c}</span>)}
            </div>
          </Panel>
          <Panel icon={ClipboardList} title="Shift summary" sub="Last 8 hours, auto-built from voice">
            {stats.shiftSummary.length ? <ul className="space-y-1.5 text-sm">{stats.shiftSummary.map((s, i) => <li key={i} className="border-l-2 border-safety pl-2"><span className="font-mono text-xs text-black/50">{new Date(s.at.replace(' ', 'T') + 'Z').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span> <b>{s.who}</b>{s.kind === 'handover' ? ' (handover)' : ''}: {s.text}</li>)}</ul> : <p className="text-sm text-black/50">No reports this shift.</p>}
          </Panel>
          <Panel icon={Lightbulb} title="Tips awaiting approval" sub="Workers hear tips only after you approve">
            {stats.pendingTips ? <button onClick={() => setFilter({ machine: '', urgency: '', status: '' })} className="text-sm font-semibold text-amber underline">{stats.pendingTips} waiting — show all notes</button> : <p className="text-sm text-black/50">All tips reviewed.</p>}
          </Panel>
        </aside>
      </div>
    </div>
  );
}

function Panel({ icon: I, title, sub, children }) {
  return (
    <section className="rounded-xl bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center gap-2"><I className="h-5 w-5 text-safety" /><h3 className="font-display font-bold">{title}</h3></div>
      <p className="mb-3 text-xs text-black/50">{sub}</p>
      {children}
    </section>
  );
}

// Number that counts up to its value and bumps when it changes.
function Counter({ value, className }) {
  const ref = useRef(null);
  const prev = useRef(0);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    const ctl = animate(prev.current, value, { duration: .8, ease: 'easeOut', onUpdate: (v) => { if (ref.current) ref.current.textContent = Math.round(v); } });
    if (prev.current !== value) setBump((b) => b + 1);
    prev.current = value;
    return () => ctl.stop();
  }, [value]);
  return <motion.div key={bump} initial={{ scale: 1.35 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 12 }} style={{ originX: 0 }} className={className}><span ref={ref}>0</span></motion.div>;
}

function Bars({ rows, color }) {
  const max = Math.max(1, ...rows.map((r) => r.c));
  return (
    <div className="space-y-1.5">
      {rows.filter((r) => r.c > 0).map((r, i) => (
        <div key={r.k} className="flex items-center gap-2 text-xs">
          <span className="w-28 truncate font-medium">{r.label}</span>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-concrete">
            <motion.div className={`h-full rounded-full ${color}`} initial={{ width: 0 }} animate={{ width: `${(r.c / max) * 100}%` }} transition={{ delay: i * 0.06, duration: .6, ease: 'easeOut' }} />
          </div>
          <span className="w-5 text-right font-bold">{r.c}</span>
        </div>
      ))}
    </div>
  );
}
