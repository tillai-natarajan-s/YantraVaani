// Voice + language intelligence.
// Every function has a no-key fallback so the app always works.
const fs = require('fs');
const { getSetting } = require('./db');
const { LANGS, LANG_CODES, ISSUE_TYPES, templateSummaries } = require('./lang');

const SARVAM = 'https://api.sarvam.ai';

function keys() {
  return {
    sarvam: getSetting('SARVAM_API_KEY') || process.env.SARVAM_API_KEY || '',
    gemini: getSetting('GEMINI_API_KEY') || process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-flash-latest',
    sarvamModel: process.env.SARVAM_LLM_MODEL || 'sarvam-105b',
  };
}
function status() {
  const k = keys();
  return {
    speech: k.sarvam ? 'sarvam' : 'browser',
    llm: k.sarvam ? 'sarvam' : k.gemini ? 'gemini' : 'rules',
    tts: k.sarvam ? 'sarvam' : 'browser',
  };
}

// ---------- Speech to text ----------
async function transcribe(audioPath, mime) {
  const k = keys();
  if (!k.sarvam || !audioPath) return null;
  const form = new FormData();
  const buf = fs.readFileSync(audioPath);
  form.append('file', new Blob([buf], { type: mime || 'audio/webm' }), 'voice.webm');
  form.append('model', 'saaras:v4');
  form.append('mode', 'codemix');
  form.append('language_code', 'unknown');
  const res = await fetch(`${SARVAM}/speech-to-text`, {
    method: 'POST', headers: { 'api-subscription-key': k.sarvam }, body: form,
  });
  if (!res.ok) throw new Error(`Sarvam STT ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const j = await res.json();
  const code = (j.language_code || '').split('-')[0];
  return { transcript: j.transcript || '', lang: code === 'od' ? 'or' : code };
}

// ---------- Text to speech ----------
async function speak(text, lang) {
  const k = keys();
  if (!k.sarvam || !text) return null;
  const bcp = (LANGS[lang] || LANGS.en).bcp;
  if (lang === 'as') return null; // no Assamese voice yet: browser fallback
  for (const field of ['target_language_code', 'language_code']) {
    const res = await fetch(`${SARVAM}/text-to-speech`, {
      method: 'POST',
      headers: { 'api-subscription-key': k.sarvam, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.slice(0, 1500), [field]: bcp }),
    });
    if (res.ok) {
      const j = await res.json();
      if (j.audios && j.audios[0]) return { audio: j.audios[0], mime: 'audio/wav' };
    }
  }
  return null;
}

// ---------- LLM ----------
async function llmJSON(system, user) {
  const k = keys();
  if (k.sarvam) {
    const res = await fetch(`${SARVAM}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'api-subscription-key': k.sarvam, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: k.sarvamModel,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        response_format: { type: 'json_object' },
        temperature: 0.2,
      }),
    });
    if (!res.ok) throw new Error(`Sarvam LLM ${res.status}`);
    const j = await res.json();
    return parseJSON(j.choices?.[0]?.message?.content);
  }
  if (k.gemini) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${k.geminiModel}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'x-goog-api-key': k.gemini, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}`);
    const j = await res.json();
    return parseJSON(j.candidates?.[0]?.content?.parts?.[0]?.text);
  }
  return null;
}
function parseJSON(s) {
  if (!s) return null;
  const m = s.match(/\{[\s\S]*\}/);
  try { return JSON.parse(m ? m[0] : s); } catch { return null; }
}

// ---------- Rule-based understanding (no key) ----------
const SAFETY_WORDS = [
  'dhuaan', 'dhuan', 'dhuwa', 'dhua', 'smoke', 'aag', 'fire', 'gas', 'spark', 'chingari', 'haath phas', 'hath phas',
  'haat phas', 'hand stuck', 'stuck hand', 'current laga', 'shock', 'leak', 'jal raha', 'burning', 'blast', 'explosion',
  'धुआ', 'धुँआ', 'धुआँ', 'आग', 'गैस', 'करंट', 'फंस', 'फँस', 'चिंगारी', 'लीक', 'जल रहा',
  'புகை', 'பொகை', 'தீ ', 'தீப்பிடி', 'எரிகிறது', 'எரியுது', 'கேஸ்', 'ஸ்பார்க்', 'கரண்ட் அடி', 'லீக்', 'ஷாக்', 'கசிவு', 'கை மாட்டி', 'கை சிக்கி',
  'ধোঁয়া', 'আগুন', 'গ্যাস', 'হাত আটকে', 'ধোঁৱা', 'জুই', 'গেছ',
  'ଧୂଆଁ', 'ନିଆଁ', 'ଗ୍ୟାସ', 'ହାତ ଫସି', 'ସକ୍',
];
const ISSUE_WORDS = {
  maintenance_done: ['fixed', 'repaired', 'theek kar', 'thik kar', 'ठीक कर', 'replace kiya', 'changed', 'badal diya', 'சரி செய்த', 'சரி பண்ண', 'மாத்திட்', 'டைட் பண்ண', 'ঠিক করে', 'ମରାମତି', 'tighten kiya', 'tightened'],
  overheating: ['garam', 'hot', 'heat', 'overheat', 'गरम', 'சூடு', 'சூடா', 'சூட', 'ஹீட்', 'গরম', 'ଗରମ', 'গৰম', 'temperature'],
  noise: ['awaaz', 'awaz', 'noise', 'sound', 'khat', 'khad', 'आवाज़', 'आवाज', 'சத்தம்', 'சவுண்ட்', 'ஆட்டம்', 'শব্দ', 'ଶବ୍ଦ', 'vibration', 'kaanp'],
  quality_reject: ['reject', 'rijekt', 'defect', 'kharab piece', 'scrap', 'रिजेक्ट', 'நிராகரி', 'ரிஜெக்ட்', 'ரிஜக்ட்', 'டிபெக்ட்', 'ஸ்கிராப்', 'বাতিল', 'ରିଜେକ୍ଟ', 'burr', 'crack', 'size galat'],
  material_shortage: ['khatam', 'khatm', 'shortage', 'material nahi', 'maal nahi', 'coolant', 'oil kam', 'ख़त्म', 'खत्म', 'தீர்ந்து', 'தீந்து', 'கூலன்ட்', 'காலி', 'இல்ல', 'শেষ', 'ସରିଗଲା', 'empty'],
  breakdown: ['band ho', 'ruk gaya', 'chal nahi', 'not working', 'stopped', 'broken', 'jam', 'atak', 'टूट', 'बंद हो', 'रुक गय', 'நின்று', 'நின்னு', 'நிக்குது', 'ஓடல', 'ஓடவில்லை', 'பழுது', 'ஜாம்', 'பிரேக்', 'বন্ধ', 'ବନ୍ଦ', 'error'],
};
const NUM_WORDS = {
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10,
  bees: 20, tees: 30, chalis: 40, pachas: 50, pachaas: 50, sau: 100,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, thirty: 30, fifty: 50, hundred: 100,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10, 'बीस': 20, 'तीस': 30, 'पचास': 50, 'सौ': 100,
};

function findSafety(text) {
  const t = ` ${text.toLowerCase()} `;
  return SAFETY_WORDS.find((w) => t.includes(w));
}

function extractNumbers(text) {
  const nums = [];
  const t = text.toLowerCase().replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d));
  for (const m of t.matchAll(/\d+/g)) nums.push({ n: parseInt(m[0], 10), at: m.index, raw: m[0] });
  for (const tok of t.split(/[\s,.।]+/)) {
    if (NUM_WORDS[tok] !== undefined) nums.push({ n: NUM_WORDS[tok], at: t.indexOf(tok), raw: tok });
  }
  return nums.sort((a, b) => a.at - b.at);
}

function detectMachine(text, machines, currentId) {
  const t = text.toLowerCase();
  for (const m of machines) {
    const code = m.code.toLowerCase();
    const [kind, num] = code.split('-');
    if (t.includes(code) || t.includes(code.replace('-', ' ')) || (num && new RegExp(`${kind}\\s*-?\\s*${num}\\b`).test(t))) {
      return { machine: m, confidence: 'high' };
    }
  }
  const mm = t.match(/(machine|mashin|मशीन|மெஷின்|மிஷின்|মেশিন|ମେସିନ)\s*(no\.?|number|नंबर)?\s*(\d+|[a-zऀ-ॿ]+)/);
  if (mm) {
    const n = /\d+/.test(mm[3]) ? parseInt(mm[3], 10) : NUM_WORDS[mm[3]];
    if (n) {
      const m = machines.find((x) => x.code.endsWith(`-${n}`));
      return m ? { machine: m, confidence: 'high' } : { machine: null, spokenNumber: n, confidence: 'unknown' };
    }
  }
  const cur = machines.find((m) => m.id === currentId);
  return { machine: cur || null, confidence: cur ? 'context' : 'none' };
}

function rulesAnalyze(text, machines, currentId) {
  const safety = findSafety(text);
  let issue = 'other';
  const t = text.toLowerCase();
  for (const [type, words] of Object.entries(ISSUE_WORDS)) {
    if (words.some((w) => t.includes(w))) { issue = type; break; }
  }
  if (safety) issue = 'safety_hazard';
  const mdet = detectMachine(text, machines, currentId);
  const machineNum = mdet.machine ? mdet.machine.code.split('-')[1] : null;
  const nums = extractNumbers(text).filter((x) => String(x.n) !== machineNum && x.n !== mdet.spokenNumber);
  const quantity = nums.length ? nums[nums.length - 1].n : null;
  const urgency = safety ? 'critical' : ['breakdown', 'overheating'].includes(issue) ? 'medium' : issue === 'quality_reject' && quantity >= 20 ? 'medium' : 'low';
  return { issue_type: issue, quantity, urgency, safety_word: safety || null, part: null, machine: mdet };
}

// ---------- Public: analyze a spoken report ----------
async function analyzeReport({ text, lang, machines, currentId }) {
  const base = rulesAnalyze(text, machines, currentId);
  let result = { ...base, source: 'rules' };
  try {
    const sys = `You are the understanding engine of YantraVaani, a voice app on Indian factory floors.
Workers speak Hindi, Bhojpuri, Odia, Bengali, Assamese, Tamil or English, often code-mixed with English machine words, with regional accents and transcription errors. Interpret the MEANING, not exact words.
Machines in this factory: ${machines.map((m) => `${m.code} (${m.name})`).join(', ')}. The worker is standing at ${machines.find((m) => m.id === currentId)?.code || 'unknown'}.
Return ONLY JSON:
{"machine_code": string|null, "machine_confident": boolean, "issue_type": one of ${JSON.stringify(ISSUE_TYPES)}, "part": string|null (English), "quantity": integer|null, "quantity_confident": boolean, "urgency": "low"|"medium"|"critical", "is_safety": boolean, "summaries": {${LANG_CODES.map((l) => `"${l}": short one-line summary in ${LANGS[l].english} script`).join(', ')}}}
Rules: any risk to a person (smoke, fire, gas, sparks, shock, leak, hand caught, burning smell) => is_safety true and urgency critical. Keep English technical words like spindle, coolant, die. Start each summary with the machine code.`;
    const ai = await llmJSON(sys, `Worker language hint: ${lang}. Transcript: "${text}"`);
    if (ai && ai.issue_type) {
      const mByCode = machines.find((m) => m.code.toLowerCase() === String(ai.machine_code || '').toLowerCase());
      result = {
        issue_type: ISSUE_TYPES.includes(ai.issue_type) ? ai.issue_type : 'other',
        quantity: Number.isInteger(ai.quantity) ? ai.quantity : null,
        urgency: ai.is_safety || base.safety_word ? 'critical' : ai.urgency || 'low',
        safety_word: base.safety_word || (ai.is_safety ? 'ai' : null),
        part: ai.part || null,
        machine: mByCode ? { machine: mByCode, confidence: ai.machine_confident ? 'high' : 'context' } : base.machine,
        quantity_confident: ai.quantity_confident !== false,
        summaries: ai.summaries,
        source: 'llm',
      };
      if (result.safety_word) result.issue_type = 'safety_hazard';
    }
  } catch (e) {
    console.warn('[ai] analyze fell back to rules:', e.message);
  }
  const code = result.machine.machine?.code || 'Machine ?';
  const tmpl = templateSummaries({ machineCode: code, issue_type: result.issue_type, quantity: result.quantity });
  result.summaries = { ...tmpl, ...(result.summaries || {}) };
  if (result.source === 'rules') result.summaries[lang] = tmpl[lang];
  return result;
}

// ---------- Public: translate free speech (tips, handovers, replies) ----------
async function translateAll(text, lang) {
  const out = { [lang]: text };
  try {
    const ai = await llmJSON(
      `Translate the factory-floor message into each language, in natural spoken style and native script. Keep English machine words (spindle, die, coolant, CNC). Return ONLY JSON: {${LANG_CODES.map((l) => `"${l}": "..."`).join(', ')}}`,
      `Source language: ${LANGS[lang]?.english || lang}. Message: "${text}"`,
    );
    if (ai) for (const l of LANG_CODES) if (ai[l]) out[l] = ai[l];
    out[lang] = text;
    return { translations: out, source: ai ? 'llm' : 'rules' };
  } catch (e) {
    console.warn('[ai] translate failed:', e.message);
    return { translations: out, source: 'rules' };
  }
}

// ---------- Public: answer a question about a machine from its memory ----------
async function answerQuestion({ question, lang, machine, notes, fallback }) {
  try {
    const memory = notes.slice(0, 40).map((n) => `[${n.created_at}] ${n.kind}${n.status === 'resolved' ? ' (resolved)' : ''} by ${n.user_name || 'worker'}: ${n.translations.en || n.transcript}`).join('\n');
    const ai = await llmJSON(
      `You are the voice of machine ${machine.code} (${machine.name}) in an Indian factory. Answer the worker's question ONLY from the machine memory below. If memory does not cover it, say so and suggest asking the supervisor. Mention open safety problems first. Answer in ${LANGS[lang]?.english || 'Hindi'}, in native script, 1-3 short spoken sentences. Return ONLY JSON: {"answer": "..."}
MACHINE MEMORY (newest first):
${memory || '(empty)'}`,
      question,
    );
    if (ai && ai.answer) return { answer: ai.answer, source: 'llm' };
  } catch (e) {
    console.warn('[ai] answer fell back:', e.message);
  }
  return { answer: fallback, source: 'rules' };
}

module.exports = { transcribe, speak, analyzeReport, translateAll, answerQuestion, status, findSafety, keys };
