"use strict";

const GENERAL_RE = /general|physician|internal|family/i;


const CATEGORIES = {
  cardiology: {
    label: "Cardiology", topic: "heart or chest", bank: "cardiology", db: /cardio|heart/i,
    words: [/chest (pain|tight|pressure|discomfort|heaviness)|tightness in (my )?chest|pain in (my )?chest/i, /palpitation|racing heart|irregular (heart|pulse)|skipped (a )?beat|heart ?beat|heart (pain|racing|attack|problem)/i, /\bheart\b/i, /blood pressure|\bbp\b|hypertension/i, /cholesterol|angina/i],
  },
  neurology: {
    label: "Neurology", topic: "head or nerve", bank: "neurology", db: /neuro/i,
    words: [/head ?ache|migraine|head (pain|hurts)/i, /dizz|vertigo|lightheaded|light-headed|spinning/i, /numb|tingling|pins and needles/i, /seizure|\bfits?\b|convulsion/i, /tremor|shaking|memory (loss|problem)|forget/i, /stroke|paralys|weakness (in|on)|slurred/i],
  },
  ent: {
    label: "ENT (ear, nose and throat)", topic: "ear, nose or throat", bank: "ent", db: /\bent\b|otolaryn|ear.{0,6}nose|e\.n\.t/i,
    words: [/\bear(s|ache)?\b|ear pain|hearing|tinnitus|ringing in/i, /throat|tonsil|hoarse|voice (change|loss)|swallow/i, /\bnose\b|nasal|sinus|sneez|runny nose|blocked nose|nose ?bleed|snor/i],
  },
  pulmonology: {
    label: "Pulmonology (lungs and breathing)", topic: "breathing or cough", bank: "pulmonology", db: /pulmo|respir|chest physician|lung/i,
    words: [/cough|phlegm|sputum|mucus/i, /breath|wheez|asthma|short(ness)? of breath/i, /\blungs?\b|\btb\b|tuberculosis/i],
  },
  gastroenterology: {
    label: "Gastroenterology (stomach and digestion)", topic: "stomach or digestion", bank: "gastroenterology", db: /gastro|digest|hepat/i,
    words: [/stomach|abdomen|abdominal|belly|tummy/i, /vomit|nausea|nauseous|diarrh|constipat|loose motion/i, /acidity|heartburn|indigestion|bloat|\bgas\b|stool|liver|jaundice|appendix/i],
  },
  dermatology: {
    label: "Dermatology (skin)", topic: "skin", bank: "dermatology", db: /derma|skin/i,
    words: [/\bskin\b|rash|itch|hives|eczema|psoriasis/i, /acne|pimple|dandruff|hair (fall|loss)|\bboils?\b|wart|ringworm|fungal|blister/i],
  },
  orthopedics: {
    label: "Orthopedics (bones and joints)", topic: "bone, joint or back", bank: "orthopedics", db: /ortho|bone|joint|spine/i,
    words: [/joint|knee|shoulder|elbow|wrist|ankle|\bhip\b/i, /back ?pain|neck pain|spine|sciatica|slip(ped)? disc/i, /fracture|sprain|\bbone\b|muscle (pain|cramp)|arthritis|leg pain|\bfell\b|\bfall\b/i],
  },
  psychiatry: {
    label: "Psychiatry (mental health)", topic: "mood or mental health", bank: "psychiatry", db: /psychiat|mental|psycholog/i,
    words: [/anxiety|anxious|panic|depress|hopeless|sad\b|low mood|mood swing/i, /insomnia|can'?t sleep|cannot sleep|trouble sleeping/i, /stress|burn ?out|overwhelm|mental health|suicid|self[- ]harm|end my life|kill myself/i],
  },
  pediatrics: {
    label: "Pediatrics (children)", topic: "your child's health", bank: "general_medicine", db: /pediatr|paediatr|child/i, skipDetect: true,
    words: [/\b(my |our )?(child|kid|baby|infant|toddler|newborn|son|daughter)\b/i, /\b\d{1,2}[- ]?(month|year)s?[- ]?old\b/i],
  },
  gynecology: {
    label: "Gynecology (women's health)", topic: "women's health", bank: "general_medicine", db: /gyn|obst|women/i,
    words: [/period|menstru|pregnan|\bpcos\b|vaginal|pelvic|breast (pain|lump)|missed (a )?period/i],
  },
  urology: {
    label: "Urology", topic: "urinary or kidney", bank: "general_medicine", db: /urolog|nephro|kidney/i,
    words: [/urine|urinary|burning (while|when) (urinating|peeing)|kidney|bladder|prostate/i],
  },
  ophthalmology: {
    label: "Ophthalmology (eyes)", topic: "eyes or vision", bank: "general_medicine", db: /ophthal|eye/i,
    words: [/\beyes?\b|vision|blurr?(y|ed)|eye (pain|redness)|see(ing)? double/i],
  },
  endocrinology: {
    label: "Endocrinology (diabetes and hormones)", topic: "sugar or hormones", bank: "general_medicine", db: /endocrin|diabet/i,
    words: [/diabet|blood sugar|\bsugar level|thyroid|hormon/i],
  },
  general_medicine: {
    label: "General Medicine", topic: "general health", bank: "general_medicine", db: GENERAL_RE,
    words: [/fever|temperature|chills|\bflu\b|\bcold\b/i, /fatigue|tired|exhaust|weak(ness)?\b|body ?ache|body pain|dizzy spells/i, /infection|loss of appetite|weight loss|not feeling well|unwell|feel sick|\bsick\b/i],
  },
};


const PRIORITY = ["cardiology", "neurology", "pulmonology", "gastroenterology", "ent", "orthopedics", "dermatology", "psychiatry", "pediatrics", "gynecology", "urology", "ophthalmology", "endocrinology", "general_medicine"];

function detectCategory(text) {
  const t = String(text || "");
  const scores = {};
  for (const [key, c] of Object.entries(CATEGORIES)) {
    if (c.skipDetect) continue;
    const hits = c.words.reduce((n, re) => n + (re.test(t) ? 1 : 0), 0);
    if (hits) scores[key] = hits * (c.weight || 1);
  }
  const ranked = Object.keys(scores).sort((a, b) => scores[b] - scores[a] || PRIORITY.indexOf(a) - PRIORITY.indexOf(b));
  if (!ranked.length) return { category: null, ranked: [] };
  return { category: ranked[0], ranked };
}



const HEALTH_RE = new RegExp(
  "\\b(" +
    [
      "pain", "ache", "aching", "hurt", "fever", "temperature", "cough", "cold", "flu", "sick", "ill", "unwell", "symptom", "doctor", "dr\\.", "physician", "specialist", "appointment",
      "clinic", "hospital", "medic", "health", "injur", "bleed", "swell", "swollen", "rash", "itch", "dizz", "nause", "vomit", "breath", "chest", "heart", "head", "stomach", "belly",
      "abdom", "throat", "ear", "nose", "eye", "skin", "back", "knee", "joint", "bone", "muscle", "tired", "fatigue", "weak", "sleep", "insomnia", "anxi", "stress", "depress", "panic",
      "pressure", "sugar", "diabet", "thyroid", "pregnan", "period", "child", "baby", "infant", "prescription", "report", "test", "scan", "x-?ray", "mri", "blood", "urine", "allerg",
      "infection", "cancer", "tumou?r", "lump", "burn", "wound", "faint", "seizure", "numb", "tingl", "stroke", "asthma", "wheez", "diarrh", "constipat", "acidity", "bloat",
      "cholesterol", "cardio", "neuro", "ent", "dermat", "ortho", "psychiat", "pediatr", "paediatr", "gyn", "urolog", "ophthal", "gastro", "pulmo", "mental", "vaccin", "surgery",
      "diet", "weight", "pill", "tablet", "dose", "side effect", "vitamin", "nurse", "ambulance", "emergency",
    ].join("|") +
    ")",
  "i"
);

const OFFTOPIC_RE = /\b(python|javascript|java\b|c\+\+|html|css|sql|react|node ?js|code|coding|program(ming)?|algorithm|compile|debug|joke|poem|story|song|lyrics|movie|film|series|cricket|football|ipl|score|match|weather|stock|share price|bitcoin|crypto|recipe|cooking|politic|election|president|prime minister|minister|capital of|translate|homework|essay|maths?|solve|equation|who won|news|horoscope|astrology|gaming|game|shopping|flight|hotel|train ticket|girlfriend|boyfriend|relationship|dating|salary|resume|interview|exam|chatgpt|openai|write (me )?(a|an) )/i;

const GREETING_RE = /^\s*(hi+|hello+|hey+|hlo+|namaste|good\s*(morning|afternoon|evening)|greetings|how are you|yo|sup)[!.,?\s]*$/i;
const THANKS_RE = /^\s*(thanks?( you)?|thank u|ok(ay)?( thanks)?|got it|bye|goodbye|cool|great|nice|fine)[!.,?\s]*$/i;
const HELP_RE = /^\s*help[!.?\s]*$|\bwhat can you do\b|\bhow (do|can) i (book|use)\b|\bhow does (this|it) work\b/i;
const BOOKING_RE = /\b(book|appointment|see a doctor|consult|need a doctor|want a doctor|schedule|meet a doctor)\b/i;
const REQUEST_RE = /\b(want|need|looking for|book|see|find|consult|show|get|meet|appointment|available|any)\b/i;
const FIRST_PERSON_RE = /\b(i|i'm|im|i've|ive|my|me|mine|myself|we|our)\b/i;
const INTERROGATIVE_RE = /^\s*(what|why|how|when|which|who|can|could|is|are|does|do|should|explain|tell me about|define|difference between|meaning of)\b/i;

const SPECIALTY_WORDS = [
  ["cardiology", /\b(cardiolog\w*|heart (doctor|specialist|surgeon))\b/i],
  ["neurology", /\b(neurolog\w*|brain (doctor|specialist)|nerve (doctor|specialist))\b/i],
  ["ent", /\b(ent|ent (doctor|specialist)|ear,? nose,? (and )?throat|otolaryngolog\w*)\b/i],
  ["general_medicine", /\b(general (physician|medicine|doctor|practitioner)|\bgp\b|family (doctor|physician)|physician)\b/i],
  ["pulmonology", /\b(pulmonolog\w*|lung (doctor|specialist)|chest (specialist|physician))\b/i],
  ["gastroenterology", /\b(gastro\w*|stomach (doctor|specialist)|digestive (doctor|specialist))\b/i],
  ["dermatology", /\b(dermatolog\w*|skin (doctor|specialist))\b/i],
  ["orthopedics", /\b(orthop\w*|bone (doctor|specialist)|joint (doctor|specialist))\b/i],
  ["psychiatry", /\b(psychiatr\w*|psycholog\w*|therapist|counsel+or|mental health (doctor|specialist))\b/i],
  ["pediatrics", /\b(pediatric\w*|paediatric\w*|child (specialist|doctor)|baby doctor|kids? doctor)\b/i],
  ["gynecology", /\b(gynaecolog\w*|gynecolog\w*|ob-?gyn|women'?s? (doctor|specialist))\b/i],
  ["urology", /\b(urolog\w*|kidney (doctor|specialist))\b/i],
  ["ophthalmology", /\b(ophthalmolog\w*|eye (doctor|specialist))\b/i],
  ["endocrinology", /\b(endocrin\w*|diabetolog\w*|diabetes (doctor|specialist))\b/i],
];

const CHILD_RE = /\b(my |our )?(child|kid|baby|infant|toddler|newborn|son|daughter)\b|\b\d{1,2}[- ]?(month|year)s?[- ]?old\b/i;
const isChild = (t) => CHILD_RE.test(String(t || ""));
const isHealthRelated = (t) => HEALTH_RE.test(t);
const looksOffTopic = (t) => OFFTOPIC_RE.test(t) && !HEALTH_RE.test(t);
const isInfoQuestion = (t) => INTERROGATIVE_RE.test(t) && !FIRST_PERSON_RE.test(t);

function detectSpecialtyWord(t) {
  for (const [key, re] of SPECIALTY_WORDS) if (re.test(t)) return key;
  return null;
}


function classifyMessage(text) {
  const t = String(text || "").trim();
  if (GREETING_RE.test(t)) return { kind: "greeting" };
  if (THANKS_RE.test(t)) return { kind: "thanks" };
  if (HELP_RE.test(t)) return { kind: "help" };
  if (looksOffTopic(t)) return { kind: "off_topic" };

  const spec = detectSpecialtyWord(t);
  if (spec && (REQUEST_RE.test(t) || t.split(/\s+/).length <= 4) && !isInfoQuestion(t)) return { kind: "specialty_request", category: spec };

  const { category } = detectCategory(t);
  if (isInfoQuestion(t) && (category || isHealthRelated(t) || spec)) return { kind: "health_info", category: category || spec };
  if (category) return { kind: "symptoms", category };
  if (BOOKING_RE.test(t)) return { kind: "booking_intent" };
  if (isHealthRelated(t)) return { kind: "symptoms", category: "general_medicine" };
  return { kind: "unknown" };
}



function parseYesNo(text) {
  const t = String(text || "").trim().toLowerCase();
  if (/\b(not sure|unsure|don'?t know|do not know|maybe|can'?t say|cannot say|no idea|idk)\b/.test(t)) return "unsure";
  if (/^(yes|yeah|yep|yup|y|sure|definitely|correct|right|true|absolutely|ya)\b/.test(t) || /^(i do|i have|i am)[.!\s]*$/.test(t)) return "yes";
  if (/^(no|nope|nah|not really|never|none|nothing|negative|neither|n)\b/.test(t)) return "no";
  if (/\b(i do not|i don'?t|haven'?t|have not|hasn'?t|not at all|no i)\b/.test(t)) return "no";
  return null;
}

const WORD_NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, couple: 2, few: 3 };

function parseDays(text) {
  let t = String(text || "").toLowerCase();
  t = t.replace(/\b\d{1,3}\s*-?\s*(years?|yrs?|months?|weeks?)\s*-?\s*old\b/g, " ").replace(/\baged?\s+\d{1,3}\b/g, " ").replace(/\b(i am|i'm|im)\s+\d{1,3}\b/g, " ");
  t = t.replace(/\b(a couple of|couple of|a few|few)\b/g, (m) => (m.includes("couple") ? "2" : "3"));
  t = t.replace(/\b(an?|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?=hour|hr|day|week|month|year)/g, (_, w) => `${WORD_NUM[w]} `);

  let m;
  if ((m = t.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/))) return Number(m[1]) / 24;
  if ((m = t.match(/(\d+(?:\.\d+)?)\s*(?:days?|d)\b/))) return Number(m[1]);
  if ((m = t.match(/(\d+(?:\.\d+)?)\s*(?:weeks?|wks?)\b/))) return Number(m[1]) * 7;
  if ((m = t.match(/(\d+(?:\.\d+)?)\s*(?:months?|mos?)\b/))) return Number(m[1]) * 30;
  if ((m = t.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?)\b/))) return Number(m[1]) * 365;
  if (/\b(since|from)?\s*last week\b/.test(t)) return 7;
  if (/\blast month\b/.test(t)) return 30;
  if (/\b(today|this (morning|afternoon|evening)|tonight|since morning|last night|just now|right now|just started|few hours|an hour)\b/.test(t)) return 0.5;
  if (/\byesterday\b/.test(t)) return 1;
  if (/\b(long time|ages|chronic|always)\b/.test(t)) return 60;
  return null;
}

const durationOption = (d) => (d < 1 ? "lt1d" : d <= 3 ? "1_3d" : d <= 7 ? "4_7d" : d <= 28 ? "1_4w" : "gt1m");

function parseSeverity(text, { strict = false } = {}) {
  const t = String(text || "").toLowerCase();
  const num = t.match(/\b(\d{1,2})\s*(?:\/|out of)\s*10\b/) || (strict ? null : t.match(/^\s*(\d{1,2})\s*$/));
  if (num) {
    const n = Number(num[1]);
    if (n >= 1 && n <= 10) return n <= 3 ? "mild" : n <= 6 ? "moderate" : "severe";
  }
  if (/\b(severe|severely|unbearable|excruciating|intense|terrible|worst|horrible|very (bad|painful|strong)|extreme|can'?t (bear|stand))\b/.test(t)) return "severe";
  if (/\b(mild|mildly)\b/.test(t)) return "mild";
  if (strict) return null; 
  if (/\bnot (very |that |too |so )?(bad|severe|strong|serious)\b|\b(slight|slightly|minor|manageable)\b/.test(t)) return "mild";
  if (/\b(moderate|medium|bearable|annoying|bothers? me|uncomfortable|so-so)\b/.test(t)) return "moderate";
  return null;
}

function prefillFromText(text) {
  const out = {};
  const d = parseDays(text);
  if (d !== null && d !== 60) out.duration = durationOption(d);
  const s = parseSeverity(text, { strict: true });
  if (s) out.severity = s;
  return out;
}



const YES_NO_UNSURE = [
  { id: "yes", label: "Yes" },
  { id: "no", label: "No" },
  { id: "unsure", label: "Not sure" },
];
const yn = (id, text, level) => ({ id, type: "yesno", text, flag: level ? { level } : null });

const COMMON = {
  duration: {
    id: "duration",
    type: "choice",
    text: "How long have you had this?",
    options: [
      { id: "lt1d", label: "Less than a day" },
      { id: "1_3d", label: "1–3 days" },
      { id: "4_7d", label: "4–7 days" },
      { id: "1_4w", label: "1–4 weeks" },
      { id: "gt1m", label: "More than a month" },
    ],
    parse: (t) => {
      const d = parseDays(t);
      return d === null ? null : durationOption(d);
    },
  },
  severity: {
    id: "severity",
    type: "choice",
    text: "How strong is it right now?",
    options: [
      { id: "mild", label: "Mild — I can do normal things" },
      { id: "moderate", label: "Moderate — it bothers me" },
      { id: "severe", label: "Severe — hard to do anything" },
    ],
    parse: (t) => parseSeverity(t),
  },
  worse: yn("worse", "Is it getting worse or spreading?"),
};

const BANKS = {
  cardiology: {
    seekEmergency: ["Pain or pressure spreading to your arm, jaw or back", "Cold sweat, fainting or severe breathlessness", "Symptoms that get stronger or don't ease within minutes"],
    redFlags: [
      yn("c_spread", "Does the pain or pressure spread to your arm, jaw, neck or back, or come with cold sweat, nausea or feeling faint?", "emergency"),
      yn("c_breath", "Are you short of breath while resting, or is it hard to speak a full sentence?", "emergency"),
      yn("c_sudden", "Did it start suddenly within the last few hours?", "urgent"),
      yn("c_exertion", "Does it come on when you walk, climb stairs or exert yourself, and ease with rest?", "urgent"),
    ],
    common: ["duration", "severity"],
    extra: [yn("c_risk", "Do you have high blood pressure, diabetes, high cholesterol, a known heart condition, or do you smoke?", "risk")],
  },
  neurology: {
    seekEmergency: ["Sudden weakness, numbness or a drooping face", "Trouble speaking or sudden confusion", "A sudden, severe headache unlike any before"],
    redFlags: [
      yn("n_stroke", "Do you have sudden weakness or numbness on one side, a drooping face, slurred speech or sudden confusion?", "emergency"),
      yn("n_thunder", "Did the headache come on suddenly and feel like the worst of your life?", "emergency"),
      yn("n_seizure", "Have you had a seizure, blacked out or lost consciousness today?", "emergency"),
      yn("n_neck", "Do you have fever together with a stiff neck or strong sensitivity to light?", "emergency"),
      yn("n_head", "Did this begin after a blow to the head or a fall?", "urgent"),
    ],
    common: ["duration", "severity"],
    extra: [],
  },
  ent: {
    seekEmergency: ["Swelling of the throat or tongue", "Trouble breathing or swallowing", "A nosebleed that will not stop"],
    redFlags: [
      yn("e_airway", "Is your throat or tongue swelling, or are you struggling to swallow or breathe?", "emergency"),
      yn("e_nose", "Is a nosebleed continuing even after pressing firmly on the nose for 15 minutes?", "emergency"),
      yn("e_fever", "Do you have a high fever (above 101°F / 38.3°C) with severe throat or ear pain?", "urgent"),
      yn("e_hearing", "Did you suddenly lose hearing, or feel severe spinning dizziness?", "urgent"),
    ],
    common: ["duration", "severity", "worse"],
    extra: [],
  },
  general_medicine: {
    seekEmergency: ["Trouble breathing or chest pain", "Confusion, fainting or a seizure", "Unable to drink fluids or very high fever"],
    redFlags: [
      yn("g_critical", "Do you have trouble breathing, chest pain, confusion, or feel like you might faint?", "emergency"),
      yn("g_fever", "Is your fever above 103°F / 39.4°C, or has it lasted more than 3 days?", "urgent"),
      yn("g_fluids", "Are you unable to keep fluids down, or do you have a very dry mouth and very little urine?", "urgent"),
    ],
    common: ["duration", "severity", "worse"],
    extra: [yn("g_risk", "Are you pregnant, over 65, or living with diabetes, or heart, lung or kidney disease?", "risk")],
  },
  pulmonology: {
    seekEmergency: ["Struggling to breathe or speak full sentences", "Blue lips or fingertips", "Coughing up blood"],
    redFlags: [
      yn("p_resp", "Are you struggling to breathe right now (gasping, unable to speak full sentences, or lips turning blue)?", "emergency"),
      yn("p_blood", "Are you coughing up blood?", "emergency"),
      yn("p_wheeze", "Do you wheeze or get breathless when you walk or lie flat?", "urgent"),
      yn("p_fever", "Do you have a fever above 101°F / 38.3°C with the cough?", "urgent"),
    ],
    common: ["duration", "severity", "worse"],
    extra: [],
  },
  gastroenterology: {
    seekEmergency: ["Vomiting blood or black stools", "Severe constant belly pain", "A hard, very tender belly"],
    redFlags: [
      yn("s_blood", "Are you vomiting blood, or passing black or bloody stool?", "emergency"),
      yn("s_pain", "Is the belly pain severe and constant, or is your belly hard and very tender?", "emergency"),
      yn("s_fluids", "Can you not keep fluids down, or do you have signs of dehydration (dizziness, very dry mouth, very little urine)?", "urgent"),
      yn("s_fever", "Do you have a fever above 101°F / 38.3°C with the pain?", "urgent"),
    ],
    common: ["duration", "severity", "worse"],
    extra: [],
  },
  dermatology: {
    seekEmergency: ["Swelling of the face, lips or tongue", "Trouble breathing with a rash", "A rapidly spreading, blistering rash with fever"],
    redFlags: [
      yn("d_swell", "Is your face, lip or tongue swelling, or do you have trouble breathing along with the rash?", "emergency"),
      yn("d_spread", "Is the rash spreading fast, blistering, or painful to touch?", "urgent"),
      yn("d_infect", "Is there pus, increasing redness or warmth, or fever with the skin problem?", "urgent"),
    ],
    common: ["duration", "severity", "worse"],
    extra: [],
  },
  orthopedics: {
    seekEmergency: ["A bone that is visibly out of place or poking out", "Numbness in the groin or legs with loss of bladder or bowel control", "Severe injury with heavy bleeding"],
    redFlags: [
      yn("o_injury", "After an injury, is a bone visibly out of place or poking through the skin, or is the limb unusable?", "emergency"),
      yn("o_cauda", "With the back pain, do you have numbness in the groin or legs, or have you lost control of your bladder or bowels?", "emergency"),
      yn("o_weight", "Can you not put weight on it, or is there marked swelling or bruising?", "urgent"),
      yn("o_fever", "Do you have a fever with a hot, swollen joint?", "urgent"),
    ],
    common: ["duration", "severity"],
    extra: [],
  },
  psychiatry: {
    mental: true,
    seekEmergency: ["Thoughts of harming yourself or others", "Feeling unable to keep yourself safe", "Hearing or seeing things that aren't there"],
    redFlags: [
      yn("m_self", "Are you having thoughts of harming yourself or ending your life?", "emergency"),
      yn("m_other", "Are you having thoughts of harming someone else?", "emergency"),
      yn("m_function", "Have you barely slept or eaten for several days, or do you feel unable to cope with daily life?", "urgent"),
    ],
    common: ["duration", "severity"],
    extra: [],
  },
};

for (const bank of Object.values(BANKS)) {
  bank.questions = [...bank.redFlags, ...bank.common.map((id) => COMMON[id]), ...bank.extra];
}

const bankFor = (category) => CATEGORIES[category]?.bank || "general_medicine";
const optionsFor = (q) => (q.type === "yesno" ? YES_NO_UNSURE : q.options);
const ALL_QUESTIONS = new Map();
for (const q of Object.values(COMMON)) ALL_QUESTIONS.set(q.id, q);
for (const b of Object.values(BANKS)) for (const q of b.questions) ALL_QUESTIONS.set(q.id, q);
const questionById = (_bankKey, id) => ALL_QUESTIONS.get(id) || null;

const dangerQuestions = (bankKey) => (BANKS[bankKey]?.redFlags || []).filter((q) => q.flag?.level === "emergency");


function buildQueue(bankKey, answered = {}, extraBanks = []) {
  const bank = BANKS[bankKey];
  const extras = [...new Set(extraBanks)].filter((k) => k !== bankKey && BANKS[k]).flatMap(dangerQuestions);
  const ordered = [...bank.redFlags, ...extras, ...bank.common.map((id) => COMMON[id]), ...bank.extra];
  return ordered.filter((q) => answered[q.id] === undefined);
}



function skipAllowed(bankKey, queueIds, idx) {
  let lastRed = -1;
  queueIds.forEach((id, i) => {
    if (questionById(bankKey, id)?.flag?.level === "emergency") lastRed = i;
  });
  return idx > lastRed;
}


function answerFromInput(q, text) {
  if (q.type === "yesno") return parseYesNo(text);
  const viaParser = q.parse ? q.parse(text) : null;
  if (viaParser) return viaParser;
  const t = String(text || "").trim().toLowerCase();
  const hit = q.options.find((o) => o.id === t || o.label.toLowerCase() === t);
  return hit ? hit.id : null;
}

const isValidAnswer = (q, value) => (q.type === "yesno" ? ["yes", "no", "unsure"].includes(value) : q.options.some((o) => o.id === value));


const labelOf = (q, v) => (q.type === "yesno" ? ({ yes: "yes", no: "no", unsure: "not sure" })[v] : q.options.find((o) => o.id === v)?.label);

function evaluate(_bankKey, answers) {
  const flags = [];
  let risk = false;

  for (const [id, a] of Object.entries(answers)) {
    const q = ALL_QUESTIONS.get(id);
    if (!q || !q.flag) continue;
    if (a === "yes") {
      if (q.flag.level === "risk") risk = true;
      else flags.push({ id: q.id, level: q.flag.level, text: q.text });
    } else if (a === "unsure" && q.flag.level === "emergency") {
      flags.push({ id: q.id, level: "urgent", text: q.text, unsure: true });
    }
  }

  const sev = answers.severity;
  const worse = answers.worse === "yes";
  let urgency = "routine";
  if (flags.some((f) => f.level === "emergency")) urgency = "emergency";
  else if (flags.length || sev === "severe" || (worse && sev && sev !== "mild") || (risk && sev && sev !== "mild")) urgency = "urgent";

  const findings = [];
  if (answers.duration) findings.push(`Lasting: ${labelOf(COMMON.duration, answers.duration).toLowerCase()}`);
  if (sev) findings.push(`Intensity: ${sev}`);
  if (answers.worse === "yes") findings.push("Getting worse");
  if (risk) findings.push("Has a health risk factor");
  flags.filter((f) => f.level !== "emergency").forEach((f) => findings.push(f.unsure ? "Unsure about a warning sign" : "Warning sign reported"));
  return { urgency, flags, findings };
}



const SELF_HARM_RE = /suicid|self[- ]harm|end my life|kill myself|want to die|hurt myself/i;

function emergencyPlan(bankKey, triggerId) {
  const mental = Boolean(BANKS[bankKey]?.mental) || ["m_self", "m_other"].includes(triggerId);
  if (mental) {
    return {
      variant: "mental",
      headline: "I'm really sorry you're going through this, and I'm glad you told me. You deserve support right now.",
      steps: [
        "If you might act on these thoughts, call 112 now, or go to the nearest emergency department.",
        "You can also call Tele-MANAS (14416), a free 24x7 mental health helpline in India.",
        "Stay with someone you trust. Don't be alone right now. Tell them how you feel.",
        "Move away from anything you could use to hurt yourself, if you can do this safely.",
        "Keep your phone nearby until you have spoken to someone.",
      ],
    };
  }
  const steps = [
    "Call 112 (or 108 for an ambulance) right now. Say clearly what is happening and where you are.",
    "Do not drive yourself. If you are alone, unlock your door and, if you can, ask a neighbour to stay with you.",
    "Sit or lie in the most comfortable position and try to stay calm.",
    "Don't eat or drink anything until a doctor has seen you.",
    "Keep your phone close. Have your medicine list and any recent reports ready for the ambulance team.",
  ];
  const extra = {
    neurology: "Note the exact time the symptoms started. Tell the ambulance team. It matters for treatment.",
    cardiology: "Stay as still as you can. If someone is unresponsive and not breathing normally, start CPR if you know how, and use an AED if one is nearby.",
    pulmonology: "Sit upright and loosen tight clothing around your neck and chest.",
    orthopedics: "Don't move or straighten the injured area. Keep it supported in the position you found it.",
    dermatology: "If you have an allergy emergency medicine prescribed to you, use it exactly as your doctor taught you, then call 112.",
    gastroenterology: "Lie on your side if you feel like vomiting.",
  }[bankKey];
  if (extra) steps.splice(2, 0, extra);
  return { variant: "medical", headline: "This could be a medical emergency. Please act now. Don't wait for an appointment.", steps };
}


function specialtyGroups(category, specialties, { child = false } = {}) {
  const re = CATEGORIES[category]?.db;
  const bySymptom = re ? specialties.filter((s) => re.test(s)) : [];
  const general = specialties.filter((s) => GENERAL_RE.test(s));
  if (child) {
    const peds = specialties.filter((s) => CATEGORIES.pediatrics.db.test(s));
    if (peds.length) return { primary: peds, general: [...new Set([...bySymptom, ...general])] };
  }
  return { primary: bySymptom, general: general.filter((s) => !bySymptom.includes(s)) };
}

module.exports = {
  BANKS,
  CATEGORIES,
  COMMON,
  GENERAL_RE,
  SELF_HARM_RE,
  answerFromInput,
  bankFor,
  buildQueue,
  classifyMessage,
  dangerQuestions,
  detectCategory,
  detectSpecialtyWord,
  emergencyPlan,
  evaluate,
  isChild,
  isHealthRelated,
  isInfoQuestion,
  isValidAnswer,
  labelOf,
  looksOffTopic,
  optionsFor,
  parseDays,
  parseSeverity,
  parseYesNo,
  prefillFromText,
  questionById,
  skipAllowed,
  specialtyGroups,
};