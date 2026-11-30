import { useEffect, useState } from 'react';
import { Volume2, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { api, session, useLive } from '../lib/api';
import { t } from '../lib/i18n';
import { speak, vibrate } from '../lib/voice';

// Supervisor replies to this worker, spoken aloud in the worker's language.
export default function Inbox({ lang }) {
  const me = session.get().user;
  const [items, setItems] = useState([]);
  const load = () => api('/inbox').then((r) => {
    setItems((prev) => {
      const fresh = r.filter((x) => !prev.some((p) => p.id === x.id));
      if (fresh.length) { vibrate(); speak(`${t('supervisorSays', lang)}: ${fresh[fresh.length - 1].say}`, lang); }
      return r;
    });
  }).catch(() => {});
  useEffect(() => { load(); }, []);
  useLive((type, p) => { if (type === 'reply' && p.to_user_id === me.id) load(); });

  const done = async (id) => { await api(`/notes/${id}/heard`, { method: 'POST' }); setItems((x) => x.filter((i) => i.id !== id)); };
  return (
    <div className="mx-5 space-y-2">
      <AnimatePresence>
      {items.map((r) => (
        <motion.div key={r.id} initial={{ opacity: 0, y: -70, scale: .95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, height: 0, marginBottom: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 18 }} className="mb-3 flex items-center gap-3 rounded-2xl bg-ok/15 p-4 ring-2 ring-ok">
          <button onClick={() => speak(r.say, lang)} className="speak-pulse grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ok text-coal" aria-label={t('replay', lang)}><Volume2 /></button>
          <div className="flex-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-ok">{t('supervisorSays', lang)} · {r.machine_code}</div>
            <div className="text-lg font-semibold">{r.say}</div>
          </div>
          <button onClick={() => done(r.id)} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-steel" aria-label={t('ok', lang)}><Check /></button>
        </motion.div>
      ))}
      </AnimatePresence>
    </div>
  );
}
