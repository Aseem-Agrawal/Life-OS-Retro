import crypto from 'node:crypto';
import { todayStr } from './seedData.js';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
};

function getAuthConfig() {
  const appPassword = process.env.APP_PASSWORD || '';
  const sessionSecret =
    process.env.SESSION_SECRET ||
    crypto.createHash('sha256').update(appPassword || 'lifeos-local').digest('hex');
  return { appPassword, sessionSecret };
}

function signToken(payload, sessionSecret) {
  const sig = crypto.createHmac('sha256', sessionSecret).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function parseCookies(cookieHeader) {
  const raw = cookieHeader || '';
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function verifySessionCookie(cookieHeader) {
  const { appPassword, sessionSecret } = getAuthConfig();
  if (!appPassword) return true;
  const cookies = parseCookies(cookieHeader);
  const token = cookies.lifeos_session || '';
  const dot = token.lastIndexOf('.');
  if (dot === -1) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac('sha256', sessionSecret).update(payload).digest('hex');
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

function jsonResponse(status, data, extraHeaders = {}) {
  return {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
    body: JSON.stringify(data),
  };
}

function getSafeSettings(map) {
  const geminiKey = map.geminiApiKey || process.env.GEMINI_API_KEY || '';
  const openaiKey = map.openaiApiKey || process.env.OPENAI_API_KEY || '';
  const usdaKey = map.usdaApiKey || process.env.USDA_API_KEY || '';

  return {
    userName: map.userName || 'COMMANDER',
    calorieTarget: Number(map.calorieTarget || 2200),
    proteinTarget: Number(map.proteinTarget || 150),
    carbsTarget: Number(map.carbsTarget || 220),
    fatTarget: Number(map.fatTarget || 70),
    waterTargetMl: Number(map.waterTargetMl || 2500),
    studyDailyGoalMin: Number(map.studyDailyGoalMin || 120),
    dayCount: Number(map.dayCount || map.sadhanaDay || 14),
    morningTime: map.morningTime || '07:00',
    eveningTime: map.eveningTime || '21:30',
    aiProvider: map.aiProvider || 'gemini',
    geminiModel: map.geminiModel || 'gemini-2.5-flash',
    openaiBaseUrl: map.openaiBaseUrl || 'https://api.openai.com/v1',
    openaiModel: map.openaiModel || 'gpt-4o-mini',
    googleClientId: map.googleClientId || '',
    googleIcalUrl: map.googleIcalUrl || '',
    lastCalendarSync: map.lastCalendarSync || '',
    hasGeminiKey: Boolean(geminiKey),
    hasOpenaiKey: Boolean(openaiKey),
    hasUsdaKey: Boolean(usdaKey),
  };
}

// Parse iCalendar (.ics) text into events
function parseIcsEvents(icsText, targetDate) {
  const unfolded = icsText.replace(/\r\n[ \t]/g, '').replace(/\r/g, '');
  const lines = unfolded.split('\n');
  const events = [];
  let current = null;

  for (const line of lines) {
    if (line.startsWith('BEGIN:VEVENT')) {
      current = {};
    } else if (line.startsWith('END:VEVENT') && current) {
      events.push(current);
      current = null;
    } else if (current) {
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const keyPart = line.slice(0, colonIdx).split(';')[0].toUpperCase();
      const val = line.slice(colonIdx + 1).trim();
      if (keyPart === 'SUMMARY') current.summary = val.replace(/\\,/g, ',').replace(/\\n/g, ' ');
      if (keyPart === 'DESCRIPTION') current.description = val.replace(/\\,/g, ',').replace(/\\n/g, ' ');
      if (keyPart === 'UID') current.uid = val;
      if (keyPart === 'DTSTART') current.dtstart = val;
      if (keyPart === 'DTEND') current.dtend = val;
    }
  }

  const parseDt = (dt) => {
    if (!dt) return null;
    const m = dt.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
    if (!m) return null;
    const [, y, mo, d, hh = '09', mm = '00', ss = '00', z] = m;
    if (z === 'Z') {
      const utc = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(hh), Number(mm), Number(ss)));
      return {
        date: `${utc.getFullYear()}-${String(utc.getMonth() + 1).padStart(2, '0')}-${String(utc.getDate()).padStart(2, '0')}`,
        time: `${String(utc.getHours()).padStart(2, '0')}:${String(utc.getMinutes()).padStart(2, '0')}`,
      };
    }
    return { date: `${y}-${mo}-${d}`, time: `${hh}:${mm}` };
  };

  const results = [];
  for (const ev of events) {
    const start = parseDt(ev.dtstart);
    const end = parseDt(ev.dtend);
    if (!start) continue;
    if (targetDate && start.date !== targetDate) continue;
    results.push({
      external_id: ev.uid || `${start.date}-${start.time}-${ev.summary || 'ev'}`,
      date: start.date,
      start_time: start.time,
      end_time: end ? end.time : start.time,
      title: ev.summary || 'Google Calendar Event',
      notes: ev.description || '',
    });
  }
  return results;
}

const INDIAN_FOOD_DB = [
  { keys: ['aloo paratha'], name: 'Aloo Paratha (1 medium w/ ghee)', cal: 290, p: 6, c: 38, f: 12, unit: 'pc' },
  { keys: ['paneer paratha'], name: 'Paneer Paratha (1 medium)', cal: 330, p: 12, c: 34, f: 15, unit: 'pc' },
  { keys: ['gobi paratha', 'gobhi paratha'], name: 'Gobi Paratha (1 medium)', cal: 250, p: 6, c: 34, f: 10, unit: 'pc' },
  { keys: ['paratha'], name: 'Plain Paratha (1 medium)', cal: 185, p: 4, c: 25, f: 8, unit: 'pc' },
  { keys: ['butter naan'], name: 'Butter Naan (1 pc)', cal: 310, p: 8, c: 48, f: 10, unit: 'pc' },
  { keys: ['naan'], name: 'Tandoori Naan (1 pc)', cal: 260, p: 8, c: 48, f: 4, unit: 'pc' },
  { keys: ['roti', 'chapati', 'chapathi', 'phulka'], name: 'Whole Wheat Roti / Phulka', cal: 85, p: 3, c: 17, f: 0.8, unit: 'pc' },
  { keys: ['puri'], name: 'Puri (1 pc)', cal: 110, p: 2, c: 13, f: 5.5, unit: 'pc' },
  { keys: ['chole bhature'], name: 'Chole Bhature (1 plate)', cal: 580, p: 15, c: 72, f: 26, unit: 'plate' },
  { keys: ['pav bhaji'], name: 'Pav Bhaji (1 plate w/ 2 pav)', cal: 430, p: 10, c: 56, f: 18, unit: 'plate' },
  { keys: ['masala dosa'], name: 'Masala Dosa (1 crisp w/ potato)', cal: 340, p: 7, c: 50, f: 12, unit: 'pc' },
  { keys: ['dosa'], name: 'Plain Dosa (1 pc)', cal: 165, p: 4, c: 28, f: 4, unit: 'pc' },
  { keys: ['idli'], name: 'Steamed Idli', cal: 65, p: 2, c: 13, f: 0.4, unit: 'pc' },
  { keys: ['uttapam'], name: 'Vegetable Uttapam (1 pc)', cal: 240, p: 6, c: 38, f: 7, unit: 'pc' },
  { keys: ['vada', 'medu vada'], name: 'Medu Vada (1 pc)', cal: 140, p: 3.5, c: 15, f: 7.5, unit: 'pc' },
  { keys: ['poha'], name: 'Kanda Poha (1 plate)', cal: 250, p: 5, c: 42, f: 7, unit: 'plate' },
  { keys: ['upma'], name: 'Rava Upma (1 bowl)', cal: 260, p: 6, c: 40, f: 8, unit: 'bowl' },
  { keys: ['moong dal chilla', 'moong chilla'], name: 'Moong Dal Chilla (1 pc)', cal: 125, p: 8, c: 15, f: 3, unit: 'pc' },
  { keys: ['besan chilla', 'chilla'], name: 'Besan Chilla (1 pc)', cal: 130, p: 7, c: 14, f: 5, unit: 'pc' },
  { keys: ['dal makhani'], name: 'Dal Makhani (1 katori)', cal: 290, p: 9, c: 24, f: 17, unit: 'katori' },
  { keys: ['dal tadka', 'dal fry', 'moong dal', 'toor dal', 'masoor dal', 'dal'], name: 'Dal Tadka / Home Dal (1 katori)', cal: 180, p: 10, c: 24, f: 5, unit: 'katori' },
  { keys: ['rajma chawal'], name: 'Rajma Chawal (1 bowl)', cal: 410, p: 15, c: 72, f: 6, unit: 'bowl' },
  { keys: ['rajma'], name: 'Rajma Masala (1 katori)', cal: 210, p: 11, c: 30, f: 5, unit: 'katori' },
  { keys: ['chole', 'chana masala'], name: 'Chole / Chana Masala (1 katori)', cal: 240, p: 10, c: 34, f: 7, unit: 'katori' },
  { keys: ['kadhi'], name: 'Kadhi Pakora (1 katori)', cal: 175, p: 6, c: 16, f: 9, unit: 'katori' },
  { keys: ['sambar'], name: 'Sambar (1 katori)', cal: 135, p: 6, c: 20, f: 3, unit: 'katori' },
  { keys: ['khichdi'], name: 'Moong Dal Khichdi (1 bowl)', cal: 260, p: 9, c: 42, f: 6, unit: 'bowl' },
  { keys: ['chicken biryani'], name: 'Chicken Biryani (1 plate)', cal: 490, p: 27, c: 50, f: 18, unit: 'plate' },
  { keys: ['biryani'], name: 'Veg Biryani (1 plate)', cal: 380, p: 9, c: 58, f: 12, unit: 'plate' },
  { keys: ['pulao'], name: 'Veg Pulao (1 bowl)', cal: 310, p: 7, c: 50, f: 9, unit: 'bowl' },
  { keys: ['jeera rice'], name: 'Jeera Rice (1 bowl)', cal: 240, p: 4.5, c: 44, f: 5, unit: 'bowl' },
  { keys: ['rice', 'chawal'], name: 'Steamed Rice (1 bowl / 150g)', cal: 195, p: 4, c: 43, f: 0.4, unit: '150g' },
  { keys: ['paneer tikka'], name: 'Paneer Tikka (100g)', cal: 280, p: 20, c: 7, f: 19, unit: '100g' },
  { keys: ['paneer bhurji'], name: 'Paneer Bhurji (1 katori / 100g)', cal: 290, p: 17, c: 6, f: 22, unit: '100g' },
  { keys: ['palak paneer'], name: 'Palak Paneer (1 katori)', cal: 270, p: 14, c: 10, f: 19, unit: 'katori' },
  { keys: ['kadai paneer', 'shahi paneer', 'matar paneer'], name: 'Paneer Curry (1 katori)', cal: 320, p: 13, c: 14, f: 23, unit: 'katori' },
  { keys: ['paneer'], name: 'Fresh Paneer (100g)', cal: 265, p: 18, c: 4, f: 20, unit: '100g' },
  { keys: ['soya chunks', 'soya'], name: 'Soya Chunks (50g dry / 1 bowl cooked)', cal: 172, p: 26, c: 16, f: 0.3, unit: '50g' },
  { keys: ['sprouts', 'moong sprouts'], name: 'Mixed Sprouts Bowl', cal: 110, p: 9, c: 18, f: 1, unit: 'bowl' },
  { keys: ['curd', 'dahi', 'yogurt'], name: 'Plain Curd / Dahi (1 katori / 150g)', cal: 95, p: 5, c: 7, f: 5, unit: '150g' },
  { keys: ['raita'], name: 'Boondi / Cucumber Raita (1 katori)', cal: 90, p: 4, c: 8, f: 4.5, unit: 'katori' },
  { keys: ['lassi'], name: 'Sweet Lassi (1 glass)', cal: 190, p: 6, c: 28, f: 6, unit: 'glass' },
  { keys: ['chaas', 'buttermilk'], name: 'Masala Chaas / Buttermilk (1 glass)', cal: 45, p: 2.5, c: 4, f: 2, unit: 'glass' },
  { keys: ['bhindi', 'aloo gobhi', 'gobi', 'palak', 'baingan', 'sabzi', 'subzi', 'mix veg'], name: 'Home Sabzi / Bhaji (1 katori)', cal: 150, p: 3.5, c: 16, f: 8, unit: 'katori' },
  { keys: ['samosa'], name: 'Punjabi Samosa (1 pc)', cal: 260, p: 4, c: 30, f: 14, unit: 'pc' },
  { keys: ['chai', 'tea'], name: 'Masala Chai w/ Milk & Sugar (1 cup)', cal: 80, p: 2, c: 10, f: 3, unit: 'cup' },
  { keys: ['coffee'], name: 'Milk Coffee (1 cup)', cal: 75, p: 2.5, c: 9, f: 3, unit: 'cup' },
  { keys: ['milk', 'doodh'], name: 'Toned Milk (250ml glass)', cal: 145, p: 8, c: 12, f: 7.5, unit: '250ml' },
  { keys: ['egg bhurji'], name: 'Egg Bhurji (2 eggs)', cal: 220, p: 14, c: 4, f: 16, unit: '2 eggs' },
  { keys: ['omelette', 'omlette'], name: '2-Egg Masala Omelette', cal: 180, p: 13, c: 2, f: 13, unit: '2 eggs' },
  { keys: ['boiled egg', 'egg', 'anda'], name: 'Boiled Egg (1 large)', cal: 75, p: 6.5, c: 0.5, f: 5, unit: 'pc' },
  { keys: ['butter chicken'], name: 'Butter Chicken (1 bowl)', cal: 410, p: 26, c: 14, f: 28, unit: 'bowl' },
  { keys: ['tandoori chicken'], name: 'Tandoori Chicken (150g)', cal: 260, p: 28, c: 4, f: 14, unit: '150g' },
  { keys: ['chicken breast', 'chicken'], name: 'Grilled Chicken Breast (100g)', cal: 165, p: 31, c: 0, f: 3.6, unit: '100g' },
  { keys: ['fish'], name: 'Grilled / Curry Fish (150g)', cal: 190, p: 25, c: 2, f: 9, unit: '150g' },
  { keys: ['oats', 'daliya'], name: 'Oats / Daliya Bowl (50g dry)', cal: 190, p: 7, c: 33, f: 3.5, unit: '50g' },
  { keys: ['whey', 'protein shake'], name: 'Whey Protein Shake (1 scoop)', cal: 125, p: 25, c: 3, f: 1.5, unit: 'scoop' },
  { keys: ['banana'], name: 'Banana (1 medium)', cal: 105, p: 1.3, c: 27, f: 0.4, unit: 'pc' },
  { keys: ['apple'], name: 'Apple (1 medium)', cal: 95, p: 0.5, c: 25, f: 0.3, unit: 'pc' },
  { keys: ['peanuts'], name: 'Roasted Peanuts (30g)', cal: 170, p: 7.5, c: 5, f: 14, unit: '30g' },
  { keys: ['almonds', 'badam'], name: 'Almonds / Badam (15g / ~12 pcs)', cal: 87, p: 3, c: 3, f: 7.5, unit: '15g' },
  { keys: ['ghee', 'butter'], name: 'Desi Ghee / Butter (1 tsp / 5g)', cal: 45, p: 0, c: 0, f: 5, unit: 'tsp' },
];

function estimateIndianMeal(query) {
  const parts = String(query || '')
    .split(/\+|,|&|\band\b/i)
    .map((s) => s.trim())
    .filter(Boolean);

  let totalCal = 0;
  let totalP = 0;
  let totalC = 0;
  let totalF = 0;
  const matchedNames = [];
  const individualItems = [];

  for (const part of parts) {
    const lower = part.toLowerCase();
    const entry = INDIAN_FOOD_DB.find((item) => item.keys.some((k) => lower.includes(k)));
    if (!entry) continue;

    const gramMatch = lower.match(/(\d+(?:\.\d+)?)\s*(g|gm|grams|ml)\b/);
    const countMatch = lower.match(/(?:^|\s)(\d+(?:\.\d+)?)\s*(?:x\s*)?(?=[a-z])/);

    let mult = 1;
    if (gramMatch) {
      const amt = Number(gramMatch[1]);
      if (entry.unit === '100g') mult = amt / 100;
      else if (entry.unit === '150g') mult = amt / 150;
      else if (entry.unit === '50g') mult = amt / 50;
      else if (entry.unit === '30g') mult = amt / 30;
      else if (entry.unit === '15g') mult = amt / 15;
      else if (entry.unit === '250ml') mult = amt / 250;
      else mult = amt / 100;
    } else if (countMatch) {
      mult = Number(countMatch[1]);
      if (entry.unit === '2 eggs') mult = mult / 2;
    }

    const cal = Math.round(entry.cal * mult);
    const p = Math.round(entry.p * mult * 10) / 10;
    const c = Math.round(entry.c * mult * 10) / 10;
    const f = Math.round(entry.f * mult * 10) / 10;

    totalCal += cal;
    totalP += p;
    totalC += c;
    totalF += f;
    matchedNames.push(part);
    individualItems.push({
      name: `${part} (${entry.name})`,
      calories: cal,
      protein_g: Math.round(p),
      carbs_g: Math.round(c),
      fat_g: Math.round(f),
      source: 'Indian & Fitness Macro Table',
    });
  }

  if (individualItems.length === 0) {
    return [
      {
        name: query,
        calories: 320,
        protein_g: 14,
        carbs_g: 40,
        fat_g: 11,
        source: 'Local Meal Estimate (Add Gemini/OpenAI key in API Hub for exact custom AI breakdown)',
      },
    ];
  }

  if (individualItems.length > 1) {
    return [
      {
        name: `Combined Meal: ${matchedNames.join(' + ')}`,
        calories: Math.round(totalCal),
        protein_g: Math.round(totalP),
        carbs_g: Math.round(totalC),
        fat_g: Math.round(totalF),
        source: 'AI Indian Meal Estimator (Combined Portion)',
      },
      ...individualItems.slice(0, 3),
    ];
  }

  return individualItems;
}

function buildLocalFallback(mode, prompt, context) {
  const lower = (prompt || '').toLowerCase();
  if (mode === 'meal_estimate') {
    const items = estimateIndianMeal(prompt);
    return JSON.stringify({ items });
  }

  if (mode === 'study_roadmap') {
    const topic = prompt || 'Core Subject';
    return JSON.stringify({
      milestones: [
        { title: `${topic}: Core concepts & mental model notes`, est_minutes: 60 },
        { title: `${topic}: Guided practice drills (5 problems)`, est_minutes: 90 },
        { title: `${topic}: Build mini-project / active recall test`, est_minutes: 120 },
        { title: `${topic}: Spaced repetition review & error log`, est_minutes: 45 },
      ],
    });
  }

  if (mode === 'subtopic_breakdown') {
    const topic = prompt || 'Topic';
    return JSON.stringify({
      subtopics: [
        { title: `${topic} — Key definitions & mental model`, notes: 'Write 1-page summary' },
        { title: `${topic} — Worked examples & edge cases`, notes: 'Trace 3 examples step-by-step' },
        { title: `${topic} — Timed practice drill`, notes: 'Solve without looking at notes' },
      ],
    });
  }

  if (mode === 'daily_plan') {
    const todos = context?.todos || [];
    const openTodos = todos.filter((t) => !t.completed);
    const firstTodo = openTodos[0]?.title || 'Deep Work Sprint #1 (Zero notifications)';
    const secondTodo = openTodos[1]?.title || 'Skill Drills & Active Recall';
    const blocks = [
      { start_time: '09:30', end_time: '10:30', title: firstTodo, category: 'FOCUS' },
      { start_time: '14:00', end_time: '14:45', title: secondTodo, category: 'STUDY' },
      { start_time: '17:15', end_time: '18:00', title: 'Strength + Zone-2 Walk (Evening)', category: 'FITNESS' },
      { start_time: '21:30', end_time: '22:00', title: 'Random Thoughts Brain Dump & Tomorrow Prep', category: 'NOTES' },
    ];
    return JSON.stringify({
      summary: `Priority Lock: ${openTodos.length} open tasks. Clear your top priority before noon and wrap up with a quick brain dump tonight.`,
      blocks,
    });
  }

  if (mode === 'workout_plan') {
    const isLeg = lower.includes('leg');
    const isPull = lower.includes('pull');
    const exercises = isLeg
      ? [
          { name: 'Barbell Back Squat', muscle_group: 'LEGS', sets: 4, reps: 8, weight_kg: 70 },
          { name: 'Romanian Deadlift', muscle_group: 'LEGS', sets: 3, reps: 10, weight_kg: 60 },
          { name: 'Walking Lunges', muscle_group: 'LEGS', sets: 3, reps: 12, weight_kg: 16 },
        ]
      : isPull
      ? [
          { name: 'Weighted Pull-Ups', muscle_group: 'BACK', sets: 4, reps: 8, weight_kg: 10 },
          { name: 'Chest-Supported Row', muscle_group: 'BACK', sets: 4, reps: 10, weight_kg: 40 },
          { name: 'Hammer Curls', muscle_group: 'ARMS', sets: 3, reps: 12, weight_kg: 14 },
        ]
      : [
          { name: 'Incline Dumbbell Press', muscle_group: 'CHEST', sets: 4, reps: 10, weight_kg: 24 },
          { name: 'Seated Overhead Press', muscle_group: 'SHOULDERS', sets: 3, reps: 10, weight_kg: 18 },
          { name: 'Cable Lateral Raises', muscle_group: 'SHOULDERS', sets: 3, reps: 15, weight_kg: 7.5 },
        ];
    return JSON.stringify({
      summary: `${isLeg ? 'LOWER POWER' : isPull ? 'PULL & POSTERIOR' : 'UPPER PUSH/HYPERTROPHY'} split with Zone-2 finisher.`,
      exercises,
      cardio: { activity: 'Zone-2 Incline Walk', duration_minutes: 25, distance_km: 2.2, calories_burned: 210, intensity: 'MODERATE' },
    });
  }

  if (mode === 'journal_reflect' || mode === 'sadhana_reflect') {
    return [
      `RANDOM THOUGHTS PROMPT:`,
      `• What was the best idea or insight you had today?`,
      `• What is one thing draining your attention that you can drop tomorrow?`,
      `• Write 1 clear target for tomorrow morning before checking your phone.`,
    ].join('\n');
  }

  return `RETRO-77 READY. Prompt received: "${prompt}". Connect a Gemini or OpenAI API key in the API Hub (top right) for full custom reasoning, or use the quick-plan actions across Daily Planner, Study, and Fitness!`;
}

async function runAiAssist(store, { mode, prompt, context }) {
  const map = await store.getSettingsMap();
  const settings = getSafeSettings(map);
  const geminiKey = map.geminiApiKey || process.env.GEMINI_API_KEY || '';
  const openaiKey = map.openaiApiKey || process.env.OPENAI_API_KEY || '';
  const provider = settings.aiProvider;

  const systemPrompt = `You are RETRO-77, a sharp, practical personal Life OS AI strategist.
Return concise, actionable, structured output. When returning JSON is helpful or requested, return clean JSON without markdown code fences unless asked for text.`;

  const userMessage = context?.instruction
    ? `${context.instruction}\n\nUSER QUERY: ${prompt}`
    : `MODE: ${mode}\nUSER REQUEST: ${prompt}\nCONTEXT: ${JSON.stringify(context || {})}`;

  if ((provider === 'gemini' && geminiKey) || (!openaiKey && geminiKey)) {
    const model = settings.geminiModel || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userMessage }] }],
          generationConfig: { temperature: 0.3 },
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (text) return { engine: `GEMINI (${model})`, text };
      }
    } catch {
      // Fall through to OpenAI or local engine
    }
  }

  if (openaiKey) {
    const base = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
    const model = settings.openaiModel || 'gpt-4o-mini';
    try {
      const resp = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage },
          ],
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const text = data?.choices?.[0]?.message?.content || '';
        if (text) return { engine: `OPENAI (${model})`, text };
      }
    } catch {
      // Fall through to local engine
    }
  }

  return {
    engine: 'LOCAL RETRO ENGINE',
    text: buildLocalFallback(mode, prompt, context),
  };
}

/**
 * Shared request router usable by both Node HTTP server and Netlify Functions v2.
 */
export async function handleApiRequest(reqLike, store) {
  const method = (reqLike.method || 'GET').toUpperCase();
  const pathname = reqLike.pathname || '/';
  const searchParams = reqLike.searchParams || new URLSearchParams();
  const cookieHeader = reqLike.cookieHeader || '';
  const isHttps = Boolean(reqLike.isHttps);
  const readBody = async () => (typeof reqLike.body === 'function' ? reqLike.body() : reqLike.body || {});

  if (method === 'OPTIONS') {
    return { status: 204, headers: CORS_HEADERS, body: '' };
  }

  try {
    const { appPassword, sessionSecret } = getAuthConfig();

    if (pathname === '/api/health' && method === 'GET') {
      return jsonResponse(200, { ok: true, date: todayStr(), authRequired: Boolean(appPassword) });
    }

    if (pathname === '/api/auth/status' && method === 'GET') {
      return jsonResponse(200, {
        authRequired: Boolean(appPassword),
        authenticated: verifySessionCookie(cookieHeader),
      });
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      if (!appPassword) return jsonResponse(200, { ok: true });
      const body = await readBody();
      const pw = String(body.password || '');
      const a = Buffer.from(pw);
      const b = Buffer.from(appPassword);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return jsonResponse(401, { error: 'Invalid passcode' });
      }
      const token = signToken(`user:${Date.now()}`, sessionSecret);
      const cookie = `lifeos_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${isHttps ? '; Secure' : ''}`;
      return jsonResponse(200, { ok: true }, { 'Set-Cookie': cookie });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      const cookie = `lifeos_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${isHttps ? '; Secure' : ''}`;
      return jsonResponse(200, { ok: true }, { 'Set-Cookie': cookie });
    }

    if (pathname.startsWith('/api/') && !verifySessionCookie(cookieHeader)) {
      return jsonResponse(401, { error: 'Passcode required', authRequired: true });
    }

    if (pathname === '/api/bootstrap' && method === 'GET') {
      const date = searchParams.get('date') || todayStr();
      const [data, map] = await Promise.all([store.getBootstrap(date), store.getSettingsMap()]);
      return jsonResponse(200, { date, settings: getSafeSettings(map), ...data });
    }

    // TODOS
    if (pathname === '/api/todos' && method === 'POST') {
      return jsonResponse(201, await store.addTodo(await readBody()));
    }
    if (pathname.startsWith('/api/todos/') && method === 'PATCH') {
      const result = await store.updateTodo(pathname.split('/')[3], await readBody());
      if (!result) return jsonResponse(404, { error: 'Not found' });
      return jsonResponse(200, result);
    }
    if (pathname.startsWith('/api/todos/') && method === 'DELETE') {
      await store.deleteTodo(pathname.split('/')[3]);
      return jsonResponse(200, { ok: true });
    }

    // SCHEDULE
    if (pathname === '/api/schedule/batch' && method === 'POST') {
      const body = await readBody();
      const blocks = Array.isArray(body.blocks) ? body.blocks : [];
      const date = body.date || todayStr();
      return jsonResponse(201, await store.addScheduleBatch(date, blocks));
    }
    if (pathname === '/api/schedule' && method === 'POST') {
      return jsonResponse(201, await store.addSchedule(await readBody()));
    }
    if (pathname.startsWith('/api/schedule/') && method === 'PATCH') {
      const result = await store.updateSchedule(pathname.split('/')[3], await readBody());
      if (!result) return jsonResponse(404, { error: 'Not found' });
      return jsonResponse(200, result);
    }
    if (pathname.startsWith('/api/schedule/') && method === 'DELETE') {
      await store.deleteSchedule(pathname.split('/')[3]);
      return jsonResponse(200, { ok: true });
    }

    // HABITS
    if (pathname === '/api/habits' && method === 'POST') {
      return jsonResponse(201, await store.addHabit(await readBody()));
    }
    if (pathname.match(/^\/api\/habits\/[^/]+\/toggle$/) && method === 'POST') {
      const id = pathname.split('/')[3];
      const body = await readBody();
      return jsonResponse(200, await store.toggleHabit(id, body.date || todayStr()));
    }
    if (pathname.startsWith('/api/habits/') && method === 'DELETE') {
      await store.deleteHabit(pathname.split('/')[3]);
      return jsonResponse(200, { ok: true });
    }

    // RANDOM THOUGHTS NOTEPAD
    if (pathname.startsWith('/api/journal-notes/') && method === 'PUT') {
      const date = pathname.split('/')[3];
      return jsonResponse(200, await store.saveJournalNote(date, await readBody()));
    }

    // STUDY SUBJECTS & SKILLS
    if (pathname === '/api/study/subjects' && method === 'POST') {
      return jsonResponse(201, await store.addSubject(await readBody()));
    }
    if (pathname.startsWith('/api/study/subjects/') && method === 'PATCH') {
      const result = await store.updateSubject(pathname.split('/')[4], await readBody());
      if (!result) return jsonResponse(404, { error: 'Not found' });
      return jsonResponse(200, result);
    }
    if (pathname.startsWith('/api/study/subjects/') && method === 'DELETE') {
      await store.deleteSubject(pathname.split('/')[4]);
      return jsonResponse(200, { ok: true });
    }

    // STUDY MILESTONES
    if (pathname === '/api/study/milestones' && method === 'POST') {
      return jsonResponse(201, await store.addMilestone(await readBody()));
    }
    if (pathname.startsWith('/api/study/milestones/') && method === 'PATCH') {
      const result = await store.updateMilestone(pathname.split('/')[4], await readBody());
      if (!result) return jsonResponse(404, { error: 'Not found' });
      return jsonResponse(200, result);
    }
    if (pathname.startsWith('/api/study/milestones/') && method === 'DELETE') {
      await store.deleteMilestone(pathname.split('/')[4]);
      return jsonResponse(200, { ok: true });
    }

    // STUDY SUB-TOPICS
    if (pathname === '/api/study/subtopics' && method === 'POST') {
      return jsonResponse(201, await store.addSubtopic(await readBody()));
    }
    if (pathname.startsWith('/api/study/subtopics/') && method === 'PATCH') {
      const result = await store.updateSubtopic(pathname.split('/')[4], await readBody());
      if (!result) return jsonResponse(404, { error: 'Not found' });
      return jsonResponse(200, result);
    }
    if (pathname.startsWith('/api/study/subtopics/') && method === 'DELETE') {
      await store.deleteSubtopic(pathname.split('/')[4]);
      return jsonResponse(200, { ok: true });
    }

    // STUDY SESSIONS
    if (pathname === '/api/study/sessions' && method === 'POST') {
      return jsonResponse(201, await store.logStudySession(await readBody()));
    }
    if (pathname.startsWith('/api/study/sessions/') && method === 'DELETE') {
      await store.deleteStudySession(pathname.split('/')[4]);
      return jsonResponse(200, { ok: true });
    }

    // FITNESS: EXERCISES, CARDIO, MEALS, METRICS
    if (pathname === '/api/fitness/copy-previous' && method === 'POST') {
      const body = await readBody();
      const result = await store.copyPreviousWorkout(body.date || todayStr());
      return jsonResponse(result.copied > 0 ? 201 : 200, result);
    }
    if (pathname === '/api/fitness/exercises/batch' && method === 'POST') {
      const body = await readBody();
      const date = body.date || todayStr();
      const exercises = Array.isArray(body.exercises) ? body.exercises : [];
      return jsonResponse(201, await store.addWorkoutBatch(date, exercises, body.cardio));
    }
    if (pathname === '/api/fitness/exercises' && method === 'POST') {
      return jsonResponse(201, await store.addExercise(await readBody()));
    }
    if (pathname.startsWith('/api/fitness/exercises/') && method === 'PATCH') {
      const result = await store.updateExercise(pathname.split('/')[4], await readBody());
      if (!result) return jsonResponse(404, { error: 'Not found' });
      return jsonResponse(200, result);
    }
    if (pathname.startsWith('/api/fitness/exercises/') && method === 'DELETE') {
      await store.deleteExercise(pathname.split('/')[4]);
      return jsonResponse(200, { ok: true });
    }

    if (pathname === '/api/fitness/cardio' && method === 'POST') {
      return jsonResponse(201, await store.addCardio(await readBody()));
    }
    if (pathname.startsWith('/api/fitness/cardio/') && method === 'DELETE') {
      await store.deleteCardio(pathname.split('/')[4]);
      return jsonResponse(200, { ok: true });
    }

    if (pathname === '/api/fitness/meals' && method === 'POST') {
      return jsonResponse(201, await store.addMeal(await readBody()));
    }
    if (pathname.startsWith('/api/fitness/meals/') && method === 'DELETE') {
      await store.deleteMeal(pathname.split('/')[4]);
      return jsonResponse(200, { ok: true });
    }

    if (pathname.startsWith('/api/metrics/') && method === 'PUT') {
      await store.saveMetrics(pathname.split('/')[3], await readBody());
      return jsonResponse(200, { ok: true });
    }

    // SETTINGS
    if (pathname === '/api/settings' && method === 'PUT') {
      const body = await readBody();
      const allowed = [
        'userName', 'calorieTarget', 'proteinTarget', 'carbsTarget', 'fatTarget',
        'waterTargetMl', 'studyDailyGoalMin', 'dayCount', 'morningTime', 'eveningTime',
        'aiProvider', 'geminiModel', 'openaiBaseUrl', 'openaiModel', 'googleClientId', 'googleIcalUrl',
        'geminiApiKey', 'openaiApiKey', 'usdaApiKey',
      ];
      const updates = {};
      for (const key of allowed) {
        if (body[key] !== undefined) {
          if (['geminiApiKey', 'openaiApiKey', 'usdaApiKey'].includes(key) && body[key] === '') continue;
          updates[key] = String(body[key]);
        }
      }
      await store.setSettings(updates);
      const map = await store.getSettingsMap();
      return jsonResponse(200, { ok: true, settings: getSafeSettings(map) });
    }

    // GOOGLE CALENDAR SYNC (iCal URL or raw ICS)
    if (pathname === '/api/calendar/sync-ical' && method === 'POST') {
      const body = await readBody();
      const targetDate = body.date || todayStr();
      const map = await store.getSettingsMap();
      let icsText = body.icsText || '';
      const url = body.icalUrl || map.googleIcalUrl || '';

      if (!icsText && url) {
        const resp = await fetch(url);
        if (!resp.ok) {
          return jsonResponse(400, { error: `Failed to fetch Google Calendar iCal feed (${resp.status})` });
        }
        icsText = await resp.text();
      }
      if (!icsText) {
        return jsonResponse(400, { error: 'Provide a Google Calendar Secret iCal URL or .ics content.' });
      }
      if (body.icalUrl) await store.setSettings({ googleIcalUrl: String(body.icalUrl) });

      const parsed = parseIcsEvents(icsText, targetDate);
      const merged = await store.mergeExternalEvents(parsed);
      return jsonResponse(200, { ok: true, matchedForDate: parsed.length, ...merged });
    }

    // GOOGLE CALENDAR OAUTH API SYNC
    if (pathname === '/api/calendar/sync-oauth' && method === 'POST') {
      const body = await readBody();
      const accessToken = body.accessToken;
      const targetDate = body.date || todayStr();
      if (!accessToken) return jsonResponse(400, { error: 'Missing Google OAuth access token' });

      const timeMin = new Date(`${targetDate}T00:00:00`).toISOString();
      const timeMax = new Date(`${targetDate}T23:59:59`).toISOString();
      const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}`;
      const resp = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!resp.ok) {
        const txt = await resp.text();
        return jsonResponse(400, { error: `Google Calendar API error: ${txt.slice(0, 180)}` });
      }
      const data = await resp.json();
      const items = data.items || [];
      const events = [];
      for (const ev of items) {
        const startIso = ev.start?.dateTime || (ev.start?.date ? `${ev.start.date}T09:00:00` : null);
        const endIso = ev.end?.dateTime || (ev.end?.date ? `${ev.end.date}T10:00:00` : null);
        if (!startIso) continue;
        const s = new Date(startIso);
        const e = endIso ? new Date(endIso) : s;
        const startTime = `${String(s.getHours()).padStart(2, '0')}:${String(s.getMinutes()).padStart(2, '0')}`;
        const endTime = `${String(e.getHours()).padStart(2, '0')}:${String(e.getMinutes()).padStart(2, '0')}`;
        events.push({
          external_id: ev.id,
          date: targetDate,
          start_time: startTime,
          end_time: endTime,
          title: ev.summary || 'Google Event',
          notes: ev.description || '',
        });
      }
      const merged = await store.mergeExternalEvents(events);
      return jsonResponse(200, { ok: true, found: items.length, ...merged });
    }

    // EXPORT ICS
    if (pathname === '/api/calendar/export-ics' && method === 'GET') {
      const date = searchParams.get('date') || todayStr();
      const blocks = await store.getScheduleForDate(date);
      const compactDate = date.replace(/-/g, '');
      const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//LIFE OS RETRO-77//EN',
      ];
      for (const b of blocks) {
        const st = b.start_time.replace(':', '') + '00';
        const et = b.end_time.replace(':', '') + '00';
        lines.push('BEGIN:VEVENT');
        lines.push(`UID:${b.id}@lifeos.retro77`);
        lines.push(`DTSTART:${compactDate}T${st}`);
        lines.push(`DTEND:${compactDate}T${et}`);
        lines.push(`SUMMARY:${b.title}`);
        if (b.notes) lines.push(`DESCRIPTION:${b.notes}`);
        lines.push('END:VEVENT');
      }
      lines.push('END:VCALENDAR');
      return {
        status: 200,
        headers: {
          'Content-Type': 'text/calendar; charset=utf-8',
          'Content-Disposition': `attachment; filename="lifeos-${date}.ics"`,
          ...CORS_HEADERS,
        },
        body: lines.join('\r\n'),
      };
    }

    // AI ASSIST
    if (pathname === '/api/ai/assist' && method === 'POST') {
      const result = await runAiAssist(store, await readBody());
      return jsonResponse(200, result);
    }

    // AI-FIRST NUTRITION & INDIAN FOOD LOOKUP
    if (pathname === '/api/nutrition/lookup' && method === 'POST') {
      const body = await readBody();
      const query = (body.query || '').trim();
      if (!query) return jsonResponse(400, { error: 'Missing food query' });

      const aiPrompt = `Estimate realistic calories and macros for this food/meal query (especially accurate for Indian dishes, katoris, rotis, parathas, dosas, sabzi, paneer, dal, and gram quantities): "${query}".
Return ONLY clean JSON: { "items": [ { "name": "Food + exact portion", "calories": number, "protein_g": number, "carbs_g": number, "fat_g": number } ] } with 1 to 3 helpful options (exact requested meal first, plus alternative serving sizes if helpful).`;

      const aiRes = await runAiAssist(store, { mode: 'meal_estimate', prompt: query, context: { instruction: aiPrompt } });
      try {
        const cleaned = aiRes.text.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(cleaned);
        const list = Array.isArray(parsed) ? parsed : parsed.items || (parsed.calories !== undefined ? [parsed] : []);
        if (list.length > 0) {
          return jsonResponse(200, {
            items: list.slice(0, 4).map((item) => ({
              name: item.name || query,
              calories: Math.round(Number(item.calories || 0)),
              protein_g: Math.round(Number(item.protein_g || 0)),
              carbs_g: Math.round(Number(item.carbs_g || 0)),
              fat_g: Math.round(Number(item.fat_g || 0)),
              source: aiRes.engine,
            })),
          });
        }
      } catch {
        // Fall through to calibrated Indian meal table
      }

      return jsonResponse(200, { items: estimateIndianMeal(query) });
    }

    // RESET EVERYTHING TO 0
    if (pathname === '/api/reset' && method === 'POST') {
      const body = await readBody();
      await store.resetAll(Boolean(body.resetSettings));
      return jsonResponse(200, { ok: true, reset: true });
    }

    // FULL JSON EXPORT
    if (pathname === '/api/export' && method === 'GET') {
      const [rawExport, map] = await Promise.all([store.exportAll(), store.getSettingsMap()]);
      const payload = {
        exportedAt: new Date().toISOString(),
        ...rawExport,
        settings: getSafeSettings(map),
      };
      return {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="lifeos-backup-${todayStr()}.json"`,
          ...CORS_HEADERS,
        },
        body: JSON.stringify(payload, null, 2),
      };
    }

    return null;
  } catch (err) {
    console.error('[API ERROR]', err);
    return jsonResponse(500, { error: err?.message || 'Internal server error' });
  }
}
