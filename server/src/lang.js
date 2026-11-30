// Language data used when no AI key is set: templated phrases so the
// app still speaks to every worker in their own language.

const LANGS = {
  hi: { name: 'हिन्दी', english: 'Hindi', bcp: 'hi-IN' },
  or: { name: 'ଓଡ଼ିଆ', english: 'Odia', bcp: 'od-IN' },
  bn: { name: 'বাংলা', english: 'Bengali', bcp: 'bn-IN' },
  as: { name: 'অসমীয়া', english: 'Assamese', bcp: 'as-IN' },
  ta: { name: 'தமிழ்', english: 'Tamil', bcp: 'ta-IN' },
  en: { name: 'English', english: 'English', bcp: 'en-IN' },
};
const LANG_CODES = Object.keys(LANGS);

const ISSUE_TYPES = [
  'breakdown', 'noise', 'overheating', 'quality_reject', 'material_shortage',
  'safety_hazard', 'maintenance_done', 'handover_note', 'tip', 'other',
];

const ISSUE_LABELS = {
  en: { breakdown: 'Breakdown', noise: 'Unusual noise', overheating: 'Overheating', quality_reject: 'Parts rejected', material_shortage: 'Material shortage', safety_hazard: 'SAFETY HAZARD', maintenance_done: 'Fixed / maintenance done', handover_note: 'Shift handover', tip: 'Operator tip', other: 'Other issue' },
  hi: { breakdown: 'मशीन खराब', noise: 'अजीब आवाज़', overheating: 'ज़्यादा गरम', quality_reject: 'पार्ट रिजेक्ट', material_shortage: 'माल की कमी', safety_hazard: 'सुरक्षा खतरा', maintenance_done: 'ठीक किया गया', handover_note: 'शिफ्ट हैंडओवर', tip: 'ऑपरेटर की सलाह', other: 'दूसरी समस्या' },
  ta: { breakdown: 'இயந்திரப் பழுது', noise: 'அசாதாரண சத்தம்', overheating: 'அதிக சூடு', quality_reject: 'பாகங்கள் நிராகரிப்பு', material_shortage: 'பொருள் பற்றாக்குறை', safety_hazard: 'பாதுகாப்பு ஆபத்து', maintenance_done: 'சரி செய்யப்பட்டது', handover_note: 'ஷிஃப்ட் ஒப்படைப்பு', tip: 'ஆபரேட்டர் குறிப்பு', other: 'பிற பிரச்சினை' },
  bn: { breakdown: 'মেশিন বিকল', noise: 'অস্বাভাবিক শব্দ', overheating: 'অতিরিক্ত গরম', quality_reject: 'পার্টস বাতিল', material_shortage: 'মালের ঘাটতি', safety_hazard: 'নিরাপত্তা ঝুঁকি', maintenance_done: 'মেরামত হয়েছে', handover_note: 'শিফট হস্তান্তর', tip: 'অপারেটরের পরামর্শ', other: 'অন্য সমস্যা' },
  or: { breakdown: 'ମେସିନ ଖରାପ', noise: 'ଅସ୍ୱାଭାବିକ ଶବ୍ଦ', overheating: 'ଅଧିକ ଗରମ', quality_reject: 'ପାର୍ଟସ ରିଜେକ୍ଟ', material_shortage: 'ମାଲ ଅଭାବ', safety_hazard: 'ସୁରକ୍ଷା ବିପଦ', maintenance_done: 'ମରାମତି ହୋଇଛି', handover_note: 'ସିଫ୍ଟ ହସ୍ତାନ୍ତର', tip: 'ଅପରେଟରଙ୍କ ପରାମର୍ଶ', other: 'ଅନ୍ୟ ସମସ୍ୟା' },
  as: { breakdown: 'মেচিন বিকল', noise: 'অস্বাভাৱিক শব্দ', overheating: 'অতিৰিক্ত গৰম', quality_reject: 'পাৰ্টছ বাতিল', material_shortage: 'সামগ্ৰীৰ অভাৱ', safety_hazard: 'সুৰক্ষা বিপদ', maintenance_done: 'মেৰামতি হৈছে', handover_note: 'শ্বিফ্ট হস্তান্তৰ', tip: 'অপাৰেটৰৰ পৰামৰ্শ', other: 'অন্য সমস্যা' },
};

const PHRASES = {
  pieces: { en: '{n} pieces', hi: '{n} पीस', ta: '{n} பீஸ்', bn: '{n} পিস', or: '{n} ପିସ', as: '{n} পিচ' },
  isCorrect: { en: 'Is that right?', hi: 'सही है?', ta: 'சரியா?', bn: 'ঠিক আছে?', or: 'ଠିକ ଅଛି?', as: 'ঠিক আছে নে?' },
  sent: { en: 'Sent. The supervisor has it.', hi: 'भेज दिया। सुपरवाइज़र को मिल गया।', ta: 'அனுப்பப்பட்டது. மேற்பார்வையாளருக்கு கிடைத்தது.', bn: 'পাঠানো হয়েছে। সুপারভাইজার পেয়েছেন।', or: 'ପଠାଗଲା। ସୁପରଭାଇଜର ପାଇଲେ।', as: 'পঠোৱা হ\'ল। চুপাৰভাইজাৰে পালে।' },
  alertSent: { en: 'Alert sent. Move to a safe place now.', hi: 'अलर्ट भेज दिया। तुरंत सुरक्षित जगह जाओ।', ta: 'எச்சரிக்கை அனுப்பப்பட்டது. உடனே பாதுகாப்பான இடத்துக்குச் செல்லுங்கள்.', bn: 'সতর্কবার্তা পাঠানো হয়েছে। এখনই নিরাপদ জায়গায় যান।', or: 'ସତର୍କ ବାର୍ତ୍ତା ପଠାଗଲା। ଏବେ ସୁରକ୍ଷିତ ସ୍ଥାନକୁ ଯାଆନ୍ତୁ।', as: 'সতৰ্কবাণী পঠোৱা হ\'ল। এতিয়াই সুৰক্ষিত ঠাইলৈ যাওক।' },
  sayAgain: { en: 'Please say it again.', hi: 'फिर से बोलिए।', ta: 'மீண்டும் சொல்லுங்கள்.', bn: 'আবার বলুন।', or: 'ପୁଣି କୁହନ୍ତୁ।', as: 'আকৌ কওক।' },
  unclearSaved: { en: 'Saved your voice for the supervisor to listen.', hi: 'आपकी आवाज़ सुपरवाइज़र के लिए सेव कर दी।', ta: 'உங்கள் குரல் மேற்பார்வையாளருக்காக சேமிக்கப்பட்டது.', bn: 'আপনার কণ্ঠ সুপারভাইজারের জন্য রাখা হয়েছে।', or: 'ଆପଣଙ୍କ ସ୍ୱର ସୁପରଭାଇଜରଙ୍କ ପାଇଁ ସେଭ ହେଲା।', as: 'আপোনাৰ মাত চুপাৰভাইজাৰৰ বাবে সাঁচি থোৱা হ\'ল।' },
  tipSaved: { en: 'Tip saved. Other workers will hear it after approval.', hi: 'सलाह सेव हो गई। मंज़ूरी के बाद बाकी लोग सुनेंगे।', ta: 'குறிப்பு சேமிக்கப்பட்டது. ஒப்புதலுக்குப் பின் மற்றவர்கள் கேட்பார்கள்.', bn: 'পরামর্শ রাখা হয়েছে। অনুমোদনের পর অন্যরা শুনবে।', or: 'ପରାମର୍ଶ ସେଭ ହେଲା। ଅନୁମୋଦନ ପରେ ଅନ୍ୟମାନେ ଶୁଣିବେ।', as: 'পৰামৰ্শ সাঁচি থোৱা হ\'ল। অনুমোদনৰ পিছত আনে শুনিব।' },
  handoverSaved: { en: 'Handover saved for the next shift.', hi: 'अगली शिफ्ट के लिए हैंडओवर सेव हो गया।', ta: 'அடுத்த ஷிஃப்ட்டுக்கான ஒப்படைப்பு சேமிக்கப்பட்டது.', bn: 'পরের শিফটের জন্য হস্তান্তর রাখা হয়েছে।', or: 'ପରବର୍ତ୍ତୀ ସିଫ୍ଟ ପାଇଁ ହସ୍ତାନ୍ତର ସେଭ ହେଲା।', as: 'পৰৱৰ্তী শ্বিফ্টৰ বাবে হস্তান্তৰ সাঁচি থোৱা হ\'ল।' },
  noIssues: { en: '{m} has no open problems.', hi: '{m} में कोई खुली समस्या नहीं है।', ta: '{m} இல் திறந்த பிரச்சினை எதுவும் இல்லை.', bn: '{m}-এ কোনো খোলা সমস্যা নেই।', or: '{m}ରେ କୌଣସି ଖୋଲା ସମସ୍ୟା ନାହିଁ।', as: '{m}ত কোনো খোলা সমস্যা নাই।' },
  openIssues: { en: '{m} has {n} open problems. Latest: {last}.', hi: '{m} में {n} खुली समस्याएँ हैं। आख़िरी: {last}।', ta: '{m} இல் {n} திறந்த பிரச்சினைகள் உள்ளன. கடைசியாக: {last}.', bn: '{m}-এ {n}টি খোলা সমস্যা আছে। সর্বশেষ: {last}।', or: '{m}ରେ {n}ଟି ଖୋଲା ସମସ୍ୟା ଅଛି। ଶେଷ: {last}।', as: '{m}ত {n}টা খোলা সমস্যা আছে। শেহতীয়া: {last}।' },
  recentCount: { en: 'This week it had {n} reports.', hi: 'इस हफ़्ते {n} रिपोर्ट आईं।', ta: 'இந்த வாரம் {n} புகார்கள் வந்தன.', bn: 'এই সপ্তাহে {n}টি রিপোর্ট এসেছে।', or: 'ଏହି ସପ୍ତାହରେ {n}ଟି ରିପୋର୍ଟ ଆସିଛି।', as: 'এই সপ্তাহত {n}টা ৰিপৰ্ট আহিছে।' },
  tipIntro: { en: 'Tip from {who}: {tip}', hi: '{who} की सलाह: {tip}', ta: '{who} அவர்களின் குறிப்பு: {tip}', bn: '{who}-এর পরামর্শ: {tip}', or: '{who}ଙ୍କ ପରାମର୍ଶ: {tip}', as: '{who}ৰ পৰামৰ্শ: {tip}' },
  lastFix: { en: 'Last fix: {fix}.', hi: 'आख़िरी मरम्मत: {fix}।', ta: 'கடைசி பழுது நீக்கம்: {fix}.', bn: 'শেষ মেরামত: {fix}।', or: 'ଶେଷ ମରାମତି: {fix}।', as: 'শেষ মেৰামতি: {fix}।' },
  resolved: { en: 'The problem on {m} is fixed.', hi: '{m} की समस्या ठीक हो गई।', ta: '{m} பிரச்சினை சரி செய்யப்பட்டது.', bn: '{m}-এর সমস্যা ঠিক হয়েছে।', or: '{m}ର ସମସ୍ୟା ଠିକ ହୋଇଗଲା।', as: '{m}ৰ সমস্যা ঠিক হ\'ল।' },
  hazardWarn: { en: 'Careful. {m} has an open safety problem: {last}.', hi: 'सावधान। {m} में सुरक्षा समस्या है: {last}।', ta: 'கவனம். {m} இல் பாதுகாப்புப் பிரச்சினை உள்ளது: {last}.', bn: 'সাবধান। {m}-এ নিরাপত্তা সমস্যা আছে: {last}।', or: 'ସାବଧାନ। {m}ରେ ସୁରକ୍ଷା ସମସ୍ୟା ଅଛି: {last}।', as: 'সাৱধান। {m}ত সুৰক্ষা সমস্যা আছে: {last}।' },
  handoverFrom: { en: 'Handover from {who}: {text}', hi: '{who} का हैंडओवर: {text}', ta: '{who} அவர்களின் ஒப்படைப்பு: {text}', bn: '{who}-এর হস্তান্তর: {text}', or: '{who}ଙ୍କ ହସ୍ତାନ୍ତର: {text}', as: '{who}ৰ হস্তান্তৰ: {text}' },
  whichMachine: { en: 'Which machine? Say the number again.', hi: 'कौन सी मशीन? नंबर फिर से बोलिए।', ta: 'எந்த இயந்திரம்? எண்ணை மீண்டும் சொல்லுங்கள்.', bn: 'কোন মেশিন? নম্বরটা আবার বলুন।', or: 'କେଉଁ ମେସିନ? ନମ୍ବର ପୁଣି କୁହନ୍ତୁ।', as: 'কোনটো মেচিন? নম্বৰটো আকৌ কওক।' },
  unknownMachine: { en: 'Machine {n} was not found. Which machine?', hi: 'मशीन {n} नहीं मिली। कौन सी मशीन?', ta: 'இயந்திரம் {n} கிடைக்கவில்லை. எந்த இயந்திரம்?', bn: 'মেশিন {n} পাওয়া যায়নি। কোন মেশিন?', or: 'ମେସିନ {n} ମିଳିଲା ନାହିଁ। କେଉଁ ମେସିନ?', as: 'মেচিন {n} পোৱা নগ\'ল। কোনটো মেচিন?' },
  howMany: { en: 'How many pieces? Say the number.', hi: 'कितने पीस? नंबर बोलिए।', ta: 'எத்தனை பீஸ்? எண்ணைச் சொல்லுங்கள்.', bn: 'কত পিস? সংখ্যাটা বলুন।', or: 'କେତେ ପିସ? ସଂଖ୍ୟା କୁହନ୍ତୁ।', as: 'কিমান পিচ? সংখ্যাটো কওক।' },
};

const QUICK_REPLIES = {
  coming: { en: 'Coming now. Wait at the machine.', hi: 'अभी आ रहे हैं। मशीन के पास रुको।', ta: 'இப்போதே வருகிறேன். இயந்திரத்தின் அருகே இருங்கள்.', bn: 'এখনই আসছি। মেশিনের কাছে থাকুন।', or: 'ଏବେ ଆସୁଛି। ମେସିନ ପାଖରେ ରୁହନ୍ତୁ।', as: 'এতিয়াই আহি আছোঁ। মেচিনৰ ওচৰত থাকক।' },
  stop: { en: 'Stop the machine now. Do not restart it.', hi: 'मशीन अभी बंद करो। दोबारा चालू मत करना।', ta: 'இயந்திரத்தை இப்போதே நிறுத்துங்கள். மீண்டும் இயக்க வேண்டாம்.', bn: 'মেশিন এখনই বন্ধ করুন। আবার চালু করবেন না।', or: 'ମେସିନ ଏବେ ବନ୍ଦ କରନ୍ତୁ। ପୁଣି ଚାଲୁ କରନ୍ତୁ ନାହିଁ।', as: 'মেচিন এতিয়াই বন্ধ কৰক। আকৌ চলাব নালাগে।' },
  noted: { en: 'Noted. Keep working carefully.', hi: 'ठीक है, नोट कर लिया। ध्यान से काम करो।', ta: 'குறித்துக்கொண்டேன். கவனமாக வேலை செய்யுங்கள்.', bn: 'নোট করা হয়েছে। সাবধানে কাজ করুন।', or: 'ନୋଟ କରାଗଲା। ସାବଧାନରେ କାମ କରନ୍ତୁ।', as: 'টোকা হ\'ল। সাৱধানে কাম কৰক।' },
};

function fill(template, vars) {
  return template.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}
function phrase(key, lang, vars = {}) {
  const p = PHRASES[key];
  return fill(p[lang] || p.en, vars);
}

// Build a short summary of a structured report in every language.
function templateSummaries({ machineCode, issue_type, quantity }) {
  const out = {};
  for (const l of LANG_CODES) {
    const label = (ISSUE_LABELS[l] || ISSUE_LABELS.en)[issue_type] || ISSUE_LABELS.en.other;
    let s = `${machineCode}: ${label}`;
    if (quantity) s += `, ${fill(PHRASES.pieces[l], { n: quantity })}`;
    out[l] = s;
  }
  return out;
}

module.exports = { LANGS, LANG_CODES, ISSUE_TYPES, ISSUE_LABELS, PHRASES, QUICK_REPLIES, phrase, fill, templateSummaries };
