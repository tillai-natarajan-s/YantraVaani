import { useEffect, useRef, useState } from 'react';
import { Mic, Delete } from 'lucide-react';
import { startRecording } from '../lib/voice';

export function Logo({ size = 'text-2xl', light = false }) {
  return (
    <div className={`flex items-center gap-2 font-display font-bold ${size}`}>
      <Wave className="h-[1em] w-[1.2em] text-safety" />
      <span className={light ? 'text-coal' : 'text-paper'}>Yantra</span>
      <span className="-ml-2 text-safety">Vaani</span>
    </div>
  );
}

export function Wave({ className = '' }) {
  return (
    <svg viewBox="0 0 48 40" className={className} fill="currentColor" aria-hidden>
      {[[0, 14, 12], [10, 8, 24], [20, 2, 36], [30, 10, 20], [40, 15, 10]].map(([x, y, h]) => <rect key={x} x={x} y={y} width="7" height={h} rx="3.5" />)}
    </svg>
  );
}

export function Stripe({ className = '' }) {
  return <div className={`hazard-stripe h-2 w-full ${className}`} />;
}

export function MachineTag({ code, className = '' }) {
  return <span className={`inline-block rounded-md border-2 border-current px-2 py-0.5 font-mono font-bold tracking-widest ${className}`}>{code}</span>;
}

export function Health({ health, label }) {
  const c = { ok: 'bg-ok', warning: 'bg-amber', critical: 'bg-signal animate-pulse' }[health] || 'bg-mute';
  return <span className="inline-flex items-center gap-1.5 text-sm"><span className={`h-3 w-3 rounded-full ${c}`} />{label}</span>;
}

// Push-to-talk: hold to record, release to send. Also works as tap-to-start / tap-to-stop.
export function MicButton({ compact, lang, disabled, busy, onResult, onError, label, listeningLabel, thinkingLabel }) {
  const [rec, setRec] = useState(null);
  const [levels, setLevels] = useState(Array(16).fill(0));
  const [live, setLive] = useState('');
  const raf = useRef();
  const pressAt = useRef(0);
  const recRef = useRef(null);
  const smooth = useRef(Array(16).fill(0));

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const begin = async () => {
    if (disabled || busy || recRef.current) return;
    pressAt.current = Date.now();
    try {
      const r = await startRecording(lang);
      recRef.current = r; setRec(r);
      const tick = () => {
        const raw = r.level();
        smooth.current = smooth.current.map((v, i) => v + ((raw[i] || 0) - v) * 0.35); // ease toward new level
        setLevels(smooth.current); setLive(r.liveText());
        raf.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) { onError?.(e); }
  };
  const end = async () => {
    const r = recRef.current;
    if (!r) return;
    if (Date.now() - pressAt.current < 350 && !r.tapMode) { r.tapMode = true; return; }
    recRef.current = null; setRec(null);
    cancelAnimationFrame(raf.current);
    smooth.current = Array(16).fill(0);
    setLevels(Array(16).fill(0)); setLive('');
    const out = await r.stop();
    onResult?.(out);
  };

  const size = compact ? 'w-[42vw] max-w-[170px]' : 'w-[62vw] max-w-[260px]';
  const barH = compact ? 22 : 36;
  return (
    <div className={`flex flex-col items-center select-none ${compact ? 'gap-2' : 'gap-4'}`}>
      <div className={`relative aspect-square ${size}`}>
        {rec && [0, 0.6, 1.2].map((d) => <span key={d} className="ripple" style={{ animationDelay: `${d}s` }} />)}
        <button
          type="button"
          aria-label={label}
          disabled={disabled}
          onPointerDown={(e) => { e.preventDefault(); if (recRef.current?.tapMode) end(); else begin(); }}
          onPointerUp={() => recRef.current && !recRef.current.tapMode && end()}
          onPointerLeave={() => recRef.current && !recRef.current.tapMode && Date.now() - pressAt.current > 350 && end()}
          onContextMenu={(e) => e.preventDefault()}
          className={`relative grid h-full w-full place-items-center rounded-full transition-all duration-300 touch-none
            ${rec ? 'scale-105 bg-signal' : busy ? 'bg-steel2' : 'bg-safety active:scale-95 mic-breathe'} ${disabled ? 'opacity-40 !animate-none' : ''}`}
        >
          {busy ? (
            <span className="flex h-1/3 items-end gap-1.5">
              {[0, 1, 2, 3, 4].map((i) => <span key={i} className="sweep-bar block h-full w-2.5 rounded-full bg-safety" style={{ animationDelay: `${i * 0.12}s` }} />)}
            </span>
          ) : <Mic className={`h-2/5 w-2/5 transition-colors ${rec ? 'text-white' : 'text-coal'}`} strokeWidth={2.2} />}
        </button>
      </div>
      <div className="flex items-end gap-1" style={{ height: barH + 4 }}>
        {levels.map((v, i) => (
          busy
            ? <span key={i} className="sweep-bar w-2 rounded-full bg-safety/70" style={{ height: barH, animationDelay: `${(i % 8) * 0.08}s` }} />
            : <span key={i} className="w-2 rounded-full bg-safety" style={{ height: `${4 + (v / 255) * barH}px`, opacity: rec ? 1 : 0.25, transition: 'height 60ms linear' }} />
        ))}
      </div>
      <p className="min-h-[1.5rem] text-center text-lg font-semibold text-paper">
        {rec ? (live || listeningLabel) : busy ? thinkingLabel : label}
      </p>
    </div>
  );
}

export function PinPad({ value, onChange, onDone }) {
  const press = (d) => {
    const v = (value + d).slice(0, 4);
    onChange(v);
    if (v.length === 4) setTimeout(() => onDone(v), 120);
  };
  return (
    <div className="mx-auto w-full max-w-xs">
      <div className="mb-6 flex justify-center gap-4">
        {[0, 1, 2, 3].map((i) => <span key={i} className={`h-5 w-5 rounded-full border-2 border-safety ${value.length > i ? 'bg-safety' : ''}`} />)}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k) => k === '' ? <span key="blank" /> : (
          <button key={k} type="button" onClick={() => (k === 'del' ? onChange(value.slice(0, -1)) : press(k))}
            className="h-16 rounded-2xl bg-steel text-2xl font-bold text-paper active:bg-steel2 grid place-items-center">
            {k === 'del' ? <Delete /> : k}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Button({ children, variant = 'primary', className = '', ...p }) {
  const v = {
    primary: 'bg-safety text-coal hover:brightness-95',
    dark: 'bg-coal text-paper hover:bg-steel',
    ghost: 'bg-transparent border-2 border-current',
    danger: 'bg-signal text-white',
    ok: 'bg-ok text-coal',
    light: 'bg-white text-coal border border-black/10 hover:bg-black/5',
  }[variant];
  return <button type="button" className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-semibold transition disabled:opacity-50 ${v} ${className}`} {...p}>{children}</button>;
}
