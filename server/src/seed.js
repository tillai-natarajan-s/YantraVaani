// Sample factory so judges (and new users) can try the app instantly.
const { q } = require('./db');
const { templateSummaries } = require('./lang');

function ago(hours) {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 19);
}

function seedSample() {
  q.run('DELETE FROM heard'); q.run('DELETE FROM notes'); q.run('DELETE FROM sessions');
  q.run('DELETE FROM users'); q.run('DELETE FROM machines'); q.run('DELETE FROM factory');
  q.run("DELETE FROM sqlite_sequence WHERE name IN ('notes','users','machines')");

  q.run('INSERT INTO factory(id,name,city) VALUES(1,?,?)', 'Sri Murugan Precision Components', 'Sriperumbudur, Tamil Nadu');

  const machines = [
    ['CNC-1', 'CNC Turning Centre', 'cnc'], ['CNC-2', 'Vertical Machining Centre', 'cnc'],
    ['PRESS-3', 'Power Press 63T', 'press'], ['PRESS-4', 'Power Press 100T', 'press'],
    ['LATHE-5', 'Conventional Lathe', 'lathe'], ['PACK-6', 'Packing Line', 'packing'],
  ];
  const M = {};
  for (const [code, name, type] of machines) M[code] = Number(q.run('INSERT INTO machines(code,name,type) VALUES(?,?,?)', code, name, type).lastInsertRowid);

  const users = [
    ['Ramesh Kumar', 'worker', 'hi', '1111'], ['Bikash Behera', 'worker', 'or', '2222'],
    ['Rahul Das', 'worker', 'bn', '3333'], ['Pranjal Bora', 'worker', 'as', '4444'],
    ['Selvam R', 'worker', 'ta', '6666'], ['Murugan S', 'supervisor', 'ta', '5555'],
    ['Factory Admin', 'admin', 'en', '0000'],
  ];
  const U = {};
  for (const [name, role, lang, pin] of users) U[name.split(' ')[0]] = Number(q.run('INSERT INTO users(name,role,lang,pin) VALUES(?,?,?,?)', name, role, lang, pin).lastInsertRowid);

  const add = (n) => q.run(
    `INSERT INTO notes(machine_id,user_id,parent_id,kind,issue_type,quantity,urgency,lang,transcript,translations,status,approved,source,created_at,resolved_at)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    M[n.m], U[n.u], n.parent || null, n.kind, n.issue || null, n.qty || null, n.urg || 'low', n.lang, n.text,
    JSON.stringify(n.tr || templateSummaries({ machineCode: n.m, issue_type: n.issue, quantity: n.qty })),
    n.status || 'open', n.approved === false ? 0 : 1, 'seed', ago(n.h), n.resolvedH ? ago(n.resolvedH) : null,
  ).lastInsertRowid;

  // PRESS-3: the repeat offender, with a senior operator's tip.
  add({ m: 'PRESS-3', u: 'Ramesh', kind: 'report', issue: 'breakdown', urg: 'medium', lang: 'hi', text: 'Press 3 lunch ke baad phir jam ho gaya', h: 70, status: 'resolved', resolvedH: 68 });
  add({ m: 'PRESS-3', u: 'Bikash', kind: 'report', issue: 'breakdown', urg: 'medium', lang: 'or', text: 'ପ୍ରେସ ତିନି ପୁଣି ଜାମ ହୋଇଗଲା', h: 46, status: 'resolved', resolvedH: 45 });
  add({ m: 'PRESS-3', u: 'Selvam', kind: 'tip', issue: 'tip', lang: 'ta', h: 44,
    text: 'மதியம் சாப்பாட்டுக்கு அப்புறம் முதல் பத்து நிமிஷம் மெதுவா ஓட்டுங்க, இல்லன்னா ஜாம் ஆகும்.',
    tr: {
      ta: 'மதியம் சாப்பாட்டுக்கு அப்புறம் முதல் பத்து நிமிஷம் மெதுவா ஓட்டுங்க, இல்லன்னா ஜாம் ஆகும்.',
      en: 'After lunch, run it slowly for the first 10 minutes, otherwise it jams.',
      hi: 'लंच के बाद पहले 10 मिनट मशीन धीरे चलाओ, नहीं तो जाम हो जाएगी।',
      or: 'ଲଞ୍ଚ ପରେ ପ୍ରଥମ 10 ମିନିଟ ମେସିନ ଧୀରେ ଚଲାନ୍ତୁ, ନହେଲେ ଜାମ ହୋଇଯିବ।',
      bn: 'লাঞ্চের পরে প্রথম ১০ মিনিট মেশিন আস্তে চালান, না হলে জ্যাম হয়ে যাবে।',
      as: 'লাঞ্চৰ পিছত প্ৰথম ১০ মিনিট মেচিন লাহে লাহে চলাওক, নহ\'লে জাম হ\'ব।',
    } });
  add({ m: 'PRESS-3', u: 'Selvam', kind: 'report', issue: 'maintenance_done', lang: 'ta', text: 'டை போல்ட் இரண்டு முறை டைட் பண்ணிட்டேன்', h: 30, status: 'resolved', resolvedH: 30,
    tr: { ...templateSummaries({ machineCode: 'PRESS-3', issue_type: 'maintenance_done' }), en: 'PRESS-3: Die bolt tightened twice', hi: 'PRESS-3: डाई बोल्ट दो बार टाइट किया', ta: 'PRESS-3: டை போல்ட் இரண்டு முறை இறுக்கப்பட்டது' } });
  add({ m: 'PRESS-3', u: 'Rahul', kind: 'report', issue: 'safety_hazard', urg: 'critical', lang: 'bn', text: 'প্রেস ৩ এর গার্ড ঢিলা হয়ে গেছে, হাত ঢুকে যেতে পারে', h: 5,
    tr: { ...templateSummaries({ machineCode: 'PRESS-3', issue_type: 'safety_hazard' }), en: 'PRESS-3: SAFETY HAZARD - guard is loose, a hand could get caught', hi: 'PRESS-3: सुरक्षा खतरा - गार्ड ढीला है, हाथ फँस सकता है', ta: 'PRESS-3: பாதுகாப்பு ஆபத்து - கார்டு தளர்ந்துள்ளது, கை மாட்டலாம்', bn: 'PRESS-3: নিরাপত্তা ঝুঁকি - গার্ড ঢিলা, হাত আটকে যেতে পারে' } });

  // CNC-2: overheating + rejects, currently open.
  const r = add({ m: 'CNC-2', u: 'Ramesh', kind: 'report', issue: 'overheating', qty: 30, urg: 'medium', lang: 'hi', text: 'Machine 2 ka spindle garam ho gaya, 30 piece reject', h: 3,
    tr: { ...templateSummaries({ machineCode: 'CNC-2', issue_type: 'overheating', quantity: 30 }), en: 'CNC-2: Spindle overheating, 30 pieces rejected', ta: 'CNC-2: ஸ்பிண்டில் அதிக சூடு, 30 பீஸ் நிராகரிப்பு' } });
  add({ m: 'CNC-2', u: 'Murugan', kind: 'reply', parent: Number(r), lang: 'ta', text: 'இப்போதே வருகிறேன். இயந்திரத்தின் அருகே இருங்கள்.', h: 2.9,
    tr: { ta: 'இப்போதே வருகிறேன். இயந்திரத்தின் அருகே இருங்கள்.', en: 'Coming now. Wait at the machine.', hi: 'अभी आ रहे हैं। मशीन के पास रुको।' } });
  add({ m: 'CNC-2', u: 'Pranjal', kind: 'report', issue: 'material_shortage', urg: 'low', lang: 'as', text: 'CNC 2 ত coolant শেষ হৈ আহিছে', h: 26, status: 'resolved', resolvedH: 24 });

  // Others
  add({ m: 'CNC-1', u: 'Bikash', kind: 'report', issue: 'noise', urg: 'low', lang: 'or', text: 'CNC ଏକରୁ ଅଦ୍ଭୁତ ଶବ୍ଦ ଆସୁଛି', h: 8 });
  add({ m: 'PACK-6', u: 'Pranjal', kind: 'report', issue: 'material_shortage', urg: 'low', lang: 'as', text: 'পেকিং বক্স শেষ হৈছে', h: 1.5 });
  add({ m: 'LATHE-5', u: 'Selvam', kind: 'report', issue: 'quality_reject', qty: 12, urg: 'low', lang: 'ta', text: 'லேத் ஐந்தில் 12 பீஸ் அளவு சரியில்லை', h: 50, status: 'resolved', resolvedH: 47 });
  add({ m: 'CNC-2', u: 'Ramesh', kind: 'handover', issue: 'handover_note', lang: 'hi', h: 0.5,
    text: 'CNC 2 ka spindle abhi bhi thoda garam hai, coolant check karte rehna. 120 piece ho gaye.',
    tr: {
      hi: 'CNC 2 ka spindle abhi bhi thoda garam hai, coolant check karte rehna. 120 piece ho gaye.',
      en: 'CNC-2 spindle is still a bit hot, keep checking the coolant. 120 pieces done.',
      ta: 'CNC-2 ஸ்பிண்டில் இன்னும் கொஞ்சம் சூடாக உள்ளது, கூலன்டை சரிபார்த்துக்கொண்டே இருங்கள். 120 பீஸ் முடிந்தது.',
      or: 'CNC-2 ସ୍ପିଣ୍ଡଲ ଏବେ ବି ଟିକେ ଗରମ, କୁଲାଣ୍ଟ ଯାଞ୍ଚ କରୁଥାନ୍ତୁ। 120 ପିସ ହୋଇଗଲା।',
      bn: 'CNC-2 স্পিন্ডল এখনও একটু গরম, কুল্যান্ট চেক করতে থাকুন। ১২০ পিস হয়ে গেছে।',
      as: 'CNC-2 স্পিণ্ডল এতিয়াও অলপ গৰম, কুলেণ্ট চাই থাকক। ১২০ পিচ হ\'ল।',
    } });
  // A tip waiting for approval
  add({ m: 'LATHE-5', u: 'Selvam', kind: 'tip', issue: 'tip', lang: 'ta', approved: false, h: 4,
    text: 'சக்கை மாற்றும்போது மெஷினை முழுசா நிறுத்திட்டு தான் கை வைக்கணும்.',
    tr: { ta: 'சக்கை மாற்றும்போது மெஷினை முழுசா நிறுத்திட்டு தான் கை வைக்கணும்.', en: 'When changing the chuck, stop the machine fully before putting your hand in.', hi: 'चक बदलते समय मशीन पूरी तरह बंद करके ही हाथ डालो।' } });
  return { machines: Object.keys(M).length, users: Object.keys(U).length };
}

module.exports = { seedSample };
