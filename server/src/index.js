// YantraVaani server: REST API + WebSocket live updates + static client.
const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const QRCode = require('qrcode');
const { WebSocketServer } = require('ws');

const { q, getSetting, setSetting, parseNote, DATA_DIR } = require('./db');
const ai = require('./ai');
const { LANGS, LANG_CODES, ISSUE_LABELS, QUICK_REPLIES, PHRASES, phrase, templateSummaries } = require('./lang');
const { seedSample } = require('./seed');

const PORT = process.env.PORT || 3000;
const app = express();
app.set('trust proxy', true); // correct https host behind tunnels / hosting proxies
app.use(express.json({ limit: '2mb' }));
const upload = multer({ dest: path.join(DATA_DIR, 'audio'), limits: { fileSize: 8 * 1024 * 1024 } });

// ---------- helpers ----------
const NOTE_SELECT = `SELECT n.*, u.name AS user_name, u.lang AS user_lang, m.code AS machine_code, m.name AS machine_name
  FROM notes n LEFT JOIN users u ON u.id = n.user_id LEFT JOIN machines m ON m.id = n.machine_id`;
const getNote = (id) => parseNote(q.get(`${NOTE_SELECT} WHERE n.id = ?`, id));
const allMachines = () => q.all('SELECT * FROM machines ORDER BY id');
const allPhrases = (key, vars = {}) => Object.fromEntries(LANG_CODES.map((l) => [l, phrase(key, l, vars)]));
const say = (n, lang) => n.translations[lang] || n.translations.en || n.transcript;

function machineHealth() {
  return allMachines().map((m) => {
    const open = q.get("SELECT COUNT(*) c FROM notes WHERE machine_id=? AND kind='report' AND status='open'", m.id).c;
    const critical = q.get("SELECT COUNT(*) c FROM notes WHERE machine_id=? AND kind='report' AND status='open' AND urgency='critical'", m.id).c;
    const week = q.get("SELECT COUNT(*) c FROM notes WHERE machine_id=? AND kind='report' AND status!='draft' AND created_at >= datetime('now','-7 days')", m.id).c;
    const tips = q.get("SELECT COUNT(*) c FROM notes WHERE machine_id=? AND kind='tip' AND approved=1", m.id).c;
    return { ...m, open, critical, week, tips, health: critical ? 'critical' : open ? 'warning' : 'ok' };
  });
}

// ---------- live updates ----------
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
function broadcast(type, payload) {
  const msg = JSON.stringify({ type, payload });
  wss.clients.forEach((c) => c.readyState === 1 && c.send(msg));
}

// ---------- auth ----------
function auth(roles) {
  return (req, res, next) => {
    const token = req.get('x-token') || req.query.token;
    const s = token && q.get('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?', token);
    if (!s) return res.status(401).json({ error: 'Please log in' });
    if (roles && !roles.includes(s.role)) return res.status(403).json({ error: 'Not allowed for your role' });
    req.user = s;
    next();
  };
}
const anyone = auth();
const boss = auth(['supervisor', 'admin']);
const admin = auth(['admin']);

// ---------- public ----------
app.get('/api/health', (_, res) => res.json({ ok: true }));
app.get('/api/bootstrap', (_, res) => {
  res.json({
    factory: q.get('SELECT * FROM factory WHERE id=1') || null,
    users: q.all('SELECT id,name,role,lang FROM users ORDER BY role DESC, name'),
    langs: LANGS, issueLabels: ISSUE_LABELS, quickReplies: QUICK_REPLIES,
    ai: ai.status(),
  });
});
app.post('/api/setup/sample', (req, res) => {
  if (q.get('SELECT id FROM factory WHERE id=1') && !req.body.force) return res.status(400).json({ error: 'Factory already set up' });
  res.json(seedSample());
});
app.post('/api/setup/new', (req, res) => {
  if (q.get('SELECT id FROM factory WHERE id=1')) return res.status(400).json({ error: 'Factory already set up' });
  const { factoryName, city, adminName, pin } = req.body;
  if (!factoryName || !adminName || !/^\d{4}$/.test(pin || '')) return res.status(400).json({ error: 'Factory name, your name and a 4-digit PIN are needed' });
  q.run('INSERT INTO factory(id,name,city) VALUES(1,?,?)', factoryName, city || '');
  q.run("INSERT INTO users(name,role,lang,pin) VALUES(?,'admin','en',?)", adminName, pin);
  res.json({ ok: true });
});
app.post('/api/login', (req, res) => {
  const { userId, pin } = req.body;
  const u = q.get('SELECT * FROM users WHERE id = ?', userId);
  if (!u || u.pin !== String(pin)) return res.status(401).json({ error: 'Wrong PIN' });
  const token = crypto.randomBytes(24).toString('hex');
  q.run('INSERT INTO sessions(token,user_id) VALUES(?,?)', token, u.id);
  res.json({ token, user: { id: u.id, name: u.name, role: u.role, lang: u.lang } });
});
app.post('/api/logout', anyone, (req, res) => {
  q.run('DELETE FROM sessions WHERE token = ?', req.get('x-token'));
  res.json({ ok: true });
});

// ---------- machines ----------
app.get('/api/machines', anyone, (_, res) => res.json(machineHealth()));
app.get('/api/machines/:code', anyone, (req, res) => {
  const m = machineHealth().find((x) => x.code.toLowerCase() === req.params.code.toLowerCase());
  if (!m) return res.status(404).json({ error: 'Machine not found' });
  const isBoss = req.user.role !== 'worker';
  const notes = q.all(`${NOTE_SELECT} WHERE n.machine_id = ? AND n.status != 'draft' ${isBoss ? '' : 'AND (n.approved = 1 OR n.user_id = ?)'} ORDER BY n.created_at DESC LIMIT 100`,
    ...(isBoss ? [m.id] : [m.id, req.user.id])).map(parseNote);
  const hazard = notes.find((n) => n.kind === 'report' && n.status === 'open' && n.urgency === 'critical');
  const lang = req.user.lang;
  const warning = hazard ? phrase('hazardWarn', lang, { m: m.code, last: say(hazard, lang).replace(`${m.code}: `, '') }) : null;
  // Unheard handover from another worker in the last 12 hours.
  const ho = q.get(`${NOTE_SELECT} WHERE n.machine_id=? AND n.kind='handover' AND n.user_id != ? AND n.created_at >= datetime('now','-12 hours')
    AND n.id NOT IN (SELECT note_id FROM heard WHERE user_id = ?) ORDER BY n.created_at DESC LIMIT 1`, m.id, req.user.id, req.user.id);
  const handover = ho ? parseNote(ho) : null;
  res.json({
    machine: m, notes, warning,
    handover: handover && { id: handover.id, text: phrase('handoverFrom', lang, { who: handover.user_name, text: say(handover, lang) }), note: handover },
  });
});
app.post('/api/notes/:id/heard', anyone, (req, res) => {
  q.run('INSERT OR IGNORE INTO heard(user_id,note_id) VALUES(?,?)', req.user.id, req.params.id);
  res.json({ ok: true });
});

// ---------- voice: the core loop ----------
function rulesAnswer(m, notes, lang) {
  const reports = notes.filter((n) => n.kind === 'report');
  const open = reports.filter((n) => n.status === 'open');
  const parts = [];
  const crit = open.find((n) => n.urgency === 'critical');
  if (crit) parts.push(phrase('hazardWarn', lang, { m: m.code, last: say(crit, lang).replace(`${m.code}: `, '') }));
  if (open.length) parts.push(phrase('openIssues', lang, { m: m.code, n: open.length, last: say(open[0], lang).replace(`${m.code}: `, '') }));
  else parts.push(phrase('noIssues', lang, { m: m.code }));
  const week = reports.filter((n) => Date.now() - new Date(n.created_at.replace(' ', 'T') + 'Z') < 7 * 864e5).length;
  if (week > 1) parts.push(phrase('recentCount', lang, { n: week }));
  const tip = notes.find((n) => n.kind === 'tip' && n.approved);
  if (tip) parts.push(phrase('tipIntro', lang, { who: tip.user_name, tip: say(tip, lang) }));
  const fix = reports.find((n) => n.issue_type === 'maintenance_done');
  if (fix) parts.push(phrase('lastFix', lang, { fix: say(fix, lang).replace(`${m.code}: `, '') }));
  return parts.join(' ');
}

app.post('/api/voice', anyone, upload.single('audio'), async (req, res) => {
  const user = req.user;
  const lang = req.body.lang || user.lang;
  const mode = req.body.mode || 'report';
  const machines = allMachines();
  const current = machines.find((m) => String(m.id) === String(req.body.machineId));
  let audioPath = null;
  if (req.file) {
    audioPath = `${req.file.filename}.webm`;
    fs.renameSync(req.file.path, path.join(DATA_DIR, 'audio', audioPath));
  }
  try {
    // 1. Speech to text: Sarvam if a key is set, otherwise the browser's transcript.
    let transcript = (req.body.browserTranscript || '').trim();
    let heardLang = lang;
    if (audioPath && ai.keys().sarvam) {
      try {
        const stt = await ai.transcribe(path.join(DATA_DIR, 'audio', audioPath), req.file.mimetype);
        if (stt && stt.transcript) { transcript = [req.body.prefix, stt.transcript].filter(Boolean).join(' '); if (LANGS[stt.lang]) heardLang = stt.lang; }
      } catch (e) { console.warn('[voice] STT failed, using browser text:', e.message); }
    }
    if (!transcript && !audioPath) return res.json({ status: 'empty', say: phrase('sayAgain', lang) });
    if (!transcript) {
      // Audio but no text (e.g. no key and browser STT unavailable): keep the voice for a human.
      const id = q.run(`INSERT INTO notes(machine_id,user_id,kind,issue_type,urgency,lang,transcript,translations,audio_path,status)
        VALUES(?,?,?,?,?,?,?,?,?,'unclear')`, current?.id || null, user.id, mode === 'tip' || mode === 'handover' ? mode : 'report',
        'other', 'low', lang, '', JSON.stringify(templateSummaries({ machineCode: current?.code || '?', issue_type: 'other' })), audioPath).lastInsertRowid;
      broadcast('note', getNote(id));
      return res.json({ status: 'saved', say: phrase('unclearSaved', lang) });
    }

    // 2. Safety words override everything, in every mode.
    const safetyWord = ai.findSafety(transcript);

    if (mode === 'ask' && !safetyWord) {
      if (!current) return res.json({ status: 'clarify', field: 'machine', transcript, say: phrase('whichMachine', lang) });
      const notes = q.all(`${NOTE_SELECT} WHERE n.machine_id = ? AND n.status != 'draft' AND (n.kind != 'tip' OR n.approved = 1) ORDER BY n.created_at DESC LIMIT 60`, current.id).map(parseNote);
      const { answer, source } = await ai.answerQuestion({ question: transcript, lang, machine: current, notes, fallback: rulesAnswer(current, notes, lang) });
      return res.json({ status: 'answer', transcript, say: answer, source });
    }

    if ((mode === 'tip' || mode === 'handover') && !safetyWord) {
      if (!current) return res.json({ status: 'clarify', field: 'machine', transcript, say: phrase('whichMachine', lang) });
      const { translations, source } = await ai.translateAll(transcript, heardLang);
      const id = q.run(`INSERT INTO notes(machine_id,user_id,kind,issue_type,lang,transcript,translations,audio_path,approved,source)
        VALUES(?,?,?,?,?,?,?,?,?,?)`, current.id, user.id, mode, mode === 'tip' ? 'tip' : 'handover_note', heardLang, transcript,
        JSON.stringify(translations), audioPath, mode === 'tip' && user.role === 'worker' ? 0 : 1, source).lastInsertRowid;
      broadcast('note', getNote(id));
      return res.json({ status: 'saved', transcript, say: phrase(mode === 'tip' ? 'tipSaved' : 'handoverSaved', lang) });
    }

    // 3. Report: understand it.
    const a = await ai.analyzeReport({ text: transcript, lang: heardLang, machines, currentId: current?.id });
    const machine = a.machine.machine;
    if (a.urgency === 'critical' || safetyWord) {
      const id = q.run(`INSERT INTO notes(machine_id,user_id,kind,issue_type,part,quantity,urgency,lang,transcript,translations,audio_path,status,source)
        VALUES(?,?,'report','safety_hazard',?,?,'critical',?,?,?,?,'open',?)`, machine?.id || current?.id || null, user.id, a.part, a.quantity,
        heardLang, transcript, JSON.stringify(a.summaries), audioPath, a.source).lastInsertRowid;
      const note = getNote(id);
      broadcast('alert', note);
      return res.json({ status: 'alert', transcript, say: phrase('alertSent', lang), note });
    }
    if (!machine) {
      const key = a.machine.spokenNumber ? 'unknownMachine' : 'whichMachine';
      return res.json({ status: 'clarify', field: 'machine', transcript, say: phrase(key, lang, { n: a.machine.spokenNumber }) });
    }
    if (a.source === 'llm' && a.quantity_confident === false && a.issue_type === 'quality_reject') {
      return res.json({ status: 'clarify', field: 'quantity', transcript, say: phrase('howMany', lang) });
    }
    const id = q.run(`INSERT INTO notes(machine_id,user_id,kind,issue_type,part,quantity,urgency,lang,transcript,translations,audio_path,status,source)
      VALUES(?,?,'report',?,?,?,?,?,?,?,?,'draft',?)`, machine.id, user.id, a.issue_type, a.part, a.quantity, a.urgency, heardLang,
      transcript, JSON.stringify(a.summaries), audioPath, a.source).lastInsertRowid;
    const note = getNote(id);
    return res.json({ status: 'confirm', transcript, note, say: `${say(note, lang)}. ${phrase('isCorrect', lang)}` });
  } catch (e) {
    console.error('[voice]', e);
    res.status(500).json({ status: 'error', say: phrase('sayAgain', lang), error: e.message });
  }
});

// Plain speech-to-text (used for spoken yes/no on the read-back).
app.post('/api/stt', anyone, upload.single('audio'), async (req, res) => {
  let transcript = '';
  if (req.file && ai.keys().sarvam) { try { transcript = (await ai.transcribe(req.file.path, req.file.mimetype))?.transcript || ''; } catch (e) { console.warn(e.message); } }
  if (req.file) fs.unlink(req.file.path, () => {});
  res.json({ transcript });
});

app.post('/api/notes/:id/confirm', anyone, (req, res) => {
  const n = getNote(req.params.id);
  if (!n || n.user_id !== req.user.id) return res.status(404).json({ error: 'Not found' });
  q.run("UPDATE notes SET status='open' WHERE id=?", n.id);
  const note = getNote(n.id);
  broadcast('note', note);
  res.json({ ok: true, say: phrase('sent', req.user.lang), note });
});
app.post('/api/notes/:id/reject', anyone, (req, res) => {
  const n = getNote(req.params.id);
  if (!n || n.user_id !== req.user.id) return res.status(404).json({ error: 'Not found' });
  if (Number(req.body.attempt) >= 2) {
    q.run("UPDATE notes SET status='unclear', issue_type='other', urgency='low' WHERE id=?", n.id);
    broadcast('note', getNote(n.id));
    return res.json({ status: 'unclear', say: phrase('unclearSaved', req.user.lang) });
  }
  q.run('DELETE FROM notes WHERE id=?', n.id);
  res.json({ status: 'retry', say: phrase('sayAgain', req.user.lang) });
});

// ---------- worker inbox (replies to my reports) ----------
app.get('/api/inbox', anyone, (req, res) => {
  const rows = q.all(`${NOTE_SELECT} WHERE n.kind='reply' AND n.parent_id IN (SELECT id FROM notes WHERE user_id=?)
    AND n.id NOT IN (SELECT note_id FROM heard WHERE user_id=?) ORDER BY n.created_at`, req.user.id, req.user.id).map(parseNote);
  res.json(rows.map((n) => ({ ...n, say: say(n, req.user.lang) })));
});

// ---------- supervisor ----------
app.get('/api/feed', boss, (req, res) => {
  const where = ["n.status != 'draft'", "n.kind != 'reply'"];
  const p = [];
  if (req.query.machine) { where.push('m.code = ?'); p.push(req.query.machine); }
  if (req.query.urgency) { where.push('n.urgency = ?'); p.push(req.query.urgency); }
  if (req.query.status) { where.push('n.status = ?'); p.push(req.query.status); }
  if (req.query.kind) { where.push('n.kind = ?'); p.push(req.query.kind); }
  const notes = q.all(`${NOTE_SELECT} WHERE ${where.join(' AND ')} ORDER BY CASE WHEN n.urgency='critical' AND n.status='open' THEN 0 ELSE 1 END, n.created_at DESC LIMIT 200`, ...p).map(parseNote);
  const replies = q.all(`${NOTE_SELECT} WHERE n.kind='reply'`).map(parseNote);
  res.json(notes.map((n) => ({ ...n, replies: replies.filter((r) => r.parent_id === n.id) })));
});
app.get('/api/stats', boss, (req, res) => {
  const c = (sql) => q.get(sql).c;
  const health = machineHealth();
  const lang = req.user.lang;
  const shift = q.all(`${NOTE_SELECT} WHERE n.status != 'draft' AND n.kind IN ('report','handover') AND n.created_at >= datetime('now','-8 hours') ORDER BY n.created_at`).map(parseNote);
  res.json({
    open: c("SELECT COUNT(*) c FROM notes WHERE kind='report' AND status='open'"),
    critical: c("SELECT COUNT(*) c FROM notes WHERE kind='report' AND status='open' AND urgency='critical'"),
    resolvedToday: c("SELECT COUNT(*) c FROM notes WHERE status='resolved' AND resolved_at >= datetime('now','-24 hours')"),
    unclear: c("SELECT COUNT(*) c FROM notes WHERE status='unclear'"),
    pendingTips: c("SELECT COUNT(*) c FROM notes WHERE kind='tip' AND approved=0"),
    repeatOffenders: health.filter((m) => m.week >= 3).sort((a, b) => b.week - a.week),
    weekByIssue: q.all("SELECT issue_type k, COUNT(*) c FROM notes WHERE kind='report' AND status!='draft' AND created_at >= datetime('now','-7 days') GROUP BY issue_type ORDER BY c DESC").map((r) => ({ ...r, label: (ISSUE_LABELS[lang] || ISSUE_LABELS.en)[r.k] || r.k })),
    weekLanguages: q.all("SELECT lang k, COUNT(*) c FROM notes WHERE status!='draft' AND kind!='reply' AND created_at >= datetime('now','-7 days') GROUP BY lang ORDER BY c DESC"),
    shiftSummary: shift.map((n) => ({ at: n.created_at, who: n.user_name, kind: n.kind, text: say(n, lang) })),
    machines: health,
  });
});
async function createReply(req, parent, { quick, text, audioPath }) {
  let translations; let transcript; let source = 'rules';
  if (quick && QUICK_REPLIES[quick]) { translations = { ...QUICK_REPLIES[quick] }; transcript = QUICK_REPLIES[quick][req.user.lang] || QUICK_REPLIES[quick].en; }
  else { transcript = text; ({ translations, source } = await ai.translateAll(text, req.user.lang)); }
  const id = q.run(`INSERT INTO notes(machine_id,user_id,parent_id,kind,lang,transcript,translations,audio_path,source)
    VALUES(?,?,?,'reply',?,?,?,?,?)`, parent.machine_id, req.user.id, parent.id, req.user.lang, transcript, JSON.stringify(translations), audioPath || null, source).lastInsertRowid;
  const reply = getNote(id);
  broadcast('reply', { ...reply, to_user_id: parent.user_id });
  return reply;
}
app.post('/api/notes/:id/reply', boss, upload.single('audio'), async (req, res) => {
  const parent = getNote(req.params.id);
  if (!parent) return res.status(404).json({ error: 'Not found' });
  let text = (req.body.text || req.body.browserTranscript || '').trim();
  let audioPath = null;
  if (req.file) {
    audioPath = `${req.file.filename}.webm`;
    fs.renameSync(req.file.path, path.join(DATA_DIR, 'audio', audioPath));
    if (ai.keys().sarvam) { try { const s = await ai.transcribe(path.join(DATA_DIR, 'audio', audioPath), req.file.mimetype); if (s?.transcript) text = s.transcript; } catch (e) { console.warn(e.message); } }
  }
  if (!req.body.quick && !text) return res.status(400).json({ error: 'Nothing heard. Try again or use a quick reply.' });
  res.json(await createReply(req, parent, { quick: req.body.quick, text, audioPath }));
});
app.post('/api/notes/:id/resolve', boss, async (req, res) => {
  const n = getNote(req.params.id);
  if (!n) return res.status(404).json({ error: 'Not found' });
  q.run("UPDATE notes SET status='resolved', resolved_at=datetime('now') WHERE id=?", n.id);
  const translations = allPhrases('resolved', { m: n.machine_code });
  const id = q.run(`INSERT INTO notes(machine_id,user_id,parent_id,kind,lang,transcript,translations) VALUES(?,?,?,'reply',?,?,?)`,
    n.machine_id, req.user.id, n.id, req.user.lang, translations[req.user.lang], JSON.stringify(translations)).lastInsertRowid;
  broadcast('reply', { ...getNote(id), to_user_id: n.user_id });
  broadcast('note', getNote(n.id));
  res.json(getNote(n.id));
});
app.post('/api/notes/:id/approve', boss, (req, res) => {
  q.run('UPDATE notes SET approved=1 WHERE id=?', req.params.id);
  const n = getNote(req.params.id); broadcast('note', n); res.json(n);
});
app.delete('/api/notes/:id', boss, (req, res) => { q.run('DELETE FROM notes WHERE id=?', req.params.id); broadcast('deleted', { id: Number(req.params.id) }); res.json({ ok: true }); });
app.get('/api/audio/:file', anyone, (req, res) => {
  const f = path.join(DATA_DIR, 'audio', path.basename(req.params.file));
  if (!fs.existsSync(f)) return res.status(404).end();
  res.type('audio/webm').sendFile(f);
});
app.post('/api/tts', anyone, async (req, res) => {
  try { const r = await ai.speak(req.body.text, req.body.lang); res.json(r || { fallback: true }); }
  catch (e) { res.json({ fallback: true }); }
});

// ---------- admin ----------
app.get('/api/admin/users', admin, (_, res) => res.json(q.all('SELECT id,name,role,lang,phone,created_at FROM users ORDER BY role, name')));
app.post('/api/admin/users', admin, (req, res) => {
  const { name, role, lang, pin, phone } = req.body;
  if (!name || !['worker', 'supervisor', 'admin'].includes(role) || !LANGS[lang] || !/^\d{4}$/.test(pin || '')) return res.status(400).json({ error: 'Name, role, language and a 4-digit PIN are required' });
  const id = q.run('INSERT INTO users(name,role,lang,pin,phone) VALUES(?,?,?,?,?)', name, role, lang, pin, phone || null).lastInsertRowid;
  res.json({ id: Number(id) });
});
app.delete('/api/admin/users/:id', admin, (req, res) => {
  if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: "You can't remove yourself" });
  q.run('DELETE FROM users WHERE id=?', req.params.id); res.json({ ok: true });
});
app.post('/api/admin/machines', admin, (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase().replace(/\s+/g, '-');
  if (!/^[A-Z]+-\d+$/.test(code) || !req.body.name) return res.status(400).json({ error: 'Use a code like PRESS-7 and give a name' });
  try { res.json({ id: Number(q.run('INSERT INTO machines(code,name,type) VALUES(?,?,?)', code, req.body.name, req.body.type || '').lastInsertRowid) }); }
  catch { res.status(400).json({ error: 'That machine code already exists' }); }
});
app.delete('/api/admin/machines/:id', admin, (req, res) => { q.run('DELETE FROM machines WHERE id=?', req.params.id); res.json({ ok: true }); });
const mask = (k) => (k ? `${k.slice(0, 4)}••••${k.slice(-3)}` : '');
app.get('/api/admin/settings', admin, (_, res) => {
  const k = ai.keys();
  res.json({ SARVAM_API_KEY: mask(k.sarvam), GEMINI_API_KEY: mask(k.gemini), ai: ai.status() });
});
app.post('/api/admin/settings', admin, (req, res) => {
  for (const key of ['SARVAM_API_KEY', 'GEMINI_API_KEY']) if (typeof req.body[key] === 'string') setSetting(key, req.body[key].trim());
  res.json({ ai: ai.status() });
});
app.post('/api/admin/reset-sample', admin, (_, res) => res.json(seedSample()));
app.get('/api/admin/export.csv', boss, (_, res) => {
  const rows = q.all(`${NOTE_SELECT} WHERE n.status != 'draft' ORDER BY n.created_at DESC`).map(parseNote);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['time', 'machine', 'worker', 'kind', 'issue', 'quantity', 'urgency', 'status', 'language', 'original', 'english', 'resolved_at'];
  const lines = rows.map((n) => [n.created_at, n.machine_code, n.user_name, n.kind, n.issue_type, n.quantity, n.urgency, n.status, n.lang, n.transcript, n.translations.en, n.resolved_at].map(esc).join(','));
  res.type('text/csv').set('Content-Disposition', 'attachment; filename="yantravaani-log.csv"').send([head.join(','), ...lines].join('\n'));
});
app.get('/api/admin/qr-sheet', boss, async (req, res) => {
  const origin = process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  const factory = q.get('SELECT * FROM factory WHERE id=1') || { name: 'Factory' };
  const cards = await Promise.all(allMachines().map(async (m) => {
    const svg = await QRCode.toString(`${origin}/m/${m.code}`, { type: 'svg', margin: 1, color: { dark: '#121417', light: '#ffffff' } });
    return `<div class="card"><div class="stripe"></div><div class="code">${m.code}</div><div class="qr">${svg}</div><div class="name">${m.name}</div><div class="hint">Scan · बोलिए · பேசுங்கள் · কথা বলুন · କୁହନ୍ତୁ</div></div>`;
  }));
  res.send(`<!doctype html><html><head><meta charset="utf-8"><title>YantraVaani QR stickers</title><style>
    body{font-family:system-ui,sans-serif;margin:24px;color:#121417} h1{font-size:18px}
    .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
    .card{border:2px solid #121417;border-radius:12px;padding:12px;text-align:center;break-inside:avoid;overflow:hidden}
    .stripe{height:10px;margin:-12px -12px 10px;background:repeating-linear-gradient(45deg,#FFC42E 0 12px,#121417 12px 24px)}
    .code{font:700 26px monospace;letter-spacing:2px}.qr svg{width:170px;height:170px}.name{font-weight:600}.hint{font-size:11px;color:#555;margin-top:4px}
    @media print{button{display:none}}</style></head><body>
    <button onclick="print()">Print stickers</button><h1>${factory.name} — machine stickers</h1><div class="grid">${cards.join('')}</div></body></html>`);
});

// ---------- static client ----------
const CLIENT = process.env.CLIENT_DIR || path.join(__dirname, '..', '..', 'client', 'dist');
app.use(express.static(CLIENT, { index: false }));
app.get(/^\/(?!api|ws).*/, (_, res) => {
  const index = path.join(CLIENT, 'index.html');
  if (fs.existsSync(index)) res.sendFile(index);
  else res.status(503).send('Client not built. Run: npm run build');
});

server.listen(PORT, () => {
  console.log(`YantraVaani running on http://localhost:${PORT}  (AI: ${JSON.stringify(ai.status())})`);
});
