const TODAY = new Date().toLocaleDateString('pt-BR');
document.getElementById('dateLabel').innerText = new Date().toLocaleDateString('pt-BR', {
  weekday: 'short', day: '2-digit', month: 'short'
});

const FALLBACK_SVG = "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" fill="#1e293b"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-size="44">🍽️</text></svg>`
);

function buildFoodImageUrl(promptEn) {
  const clean = encodeURIComponent(`appetizing food photography of ${promptEn}, natural lighting, clean plate, top view`);
  return `https://image.pollinations.ai/prompt/${clean}?width=240&height=240&nologo=true&seed=42`;
}

// Cardápio brasileiro realista com macros completos e fotos
const PRESET_CATALOG = [
  { name: '2 Ovos mexidos + 1 Pão francês', cat: 'Café', kcal: 280, prot: 16, carb: 30, fat: 11, img: buildFoodImageUrl('scrambled eggs with brazilian french bread roll') },
  { name: '3 Ovos cozidos ou mexidos', cat: 'Café', kcal: 225, prot: 18, carb: 2, fat: 15, img: buildFoodImageUrl('three boiled eggs sliced on plate') },
  { name: 'Cuscuz (150g) + 2 Ovos', cat: 'Café', kcal: 320, prot: 15, carb: 42, fat: 10, img: buildFoodImageUrl('yellow corn couscous with two fried eggs brazilian breakfast') },
  { name: 'Pão de forma (2 fatias) + Queijo Minas', cat: 'Café', kcal: 260, prot: 14, carb: 28, fat: 9, img: buildFoodImageUrl('sliced sandwich bread with white fresh cheese') },
  { name: 'PF Clássico: Arroz (150g), Feijão (100g) e Frango (150g)', cat: 'Almoço', kcal: 520, prot: 52, carb: 56, fat: 9, img: buildFoodImageUrl('brazilian plate rice beans and grilled chicken breast') },
  { name: 'Arroz (150g), Feijão (100g) e 3 Ovos', cat: 'Almoço', kcal: 490, prot: 26, carb: 56, fat: 17, img: buildFoodImageUrl('brazilian rice and beans with three eggs') },
  { name: 'Macarrão (150g) + Carne Moída Magra (120g)', cat: 'Almoço', kcal: 480, prot: 34, carb: 54, fat: 12, img: buildFoodImageUrl('pasta with lean ground beef tomato sauce') },
  { name: 'Batata Cozida (200g) + Frango Desfiado (150g)', cat: 'Almoço', kcal: 410, prot: 48, carb: 38, fat: 6, img: buildFoodImageUrl('boiled potatoes with shredded chicken breast') },
  { name: 'Sardinha/Atum (1 lata) + Salada + 2 Torradas', cat: 'Almoço', kcal: 290, prot: 26, carb: 18, fat: 11, img: buildFoodImageUrl('tuna salad with green leaves and whole grain toasts') },
  { name: 'Banana + 2 col. Aveia + 1 col. Mel (Pré-treino)', cat: 'Lanche', kcal: 230, prot: 5, carb: 48, fat: 3, img: buildFoodImageUrl('sliced banana with oats and honey drizzle in bowl') },
  { name: 'Iogurte Natural Desnatado (170g)', cat: 'Lanche', kcal: 90, prot: 8, carb: 10, fat: 1, img: buildFoodImageUrl('plain white greek yogurt in small bowl') },
  { name: 'Vitamina: Leite (250ml) + Banana + Aveia', cat: 'Lanche', kcal: 290, prot: 12, carb: 48, fat: 6, img: buildFoodImageUrl('banana oat milk smoothie in glass') }
];

const DEFAULT_CHALLENGES = [
  { id: 1, text: 'Bater meta de água diária', done: false },
  { id: 2, text: 'Bater pelo menos 90% da meta de proteína', done: false },
  { id: 3, text: 'Zero beliscos ou açúcar líquido hoje', done: false },
  { id: 4, text: 'Treino de força + cardio concluído', done: false }
];

// Migra chave antiga se existir
const oldV2 = JSON.parse(localStorage.getItem('nutrifirme_v2') || 'null');

let state = JSON.parse(localStorage.getItem('nutrifirme_v3')) || {
  apiKey: oldV2?.apiKey || '',
  model: 'gemini-3.8-flash',
  enableImages: true,
  calGoal: oldV2?.calGoal || 2370,
  protGoal: oldV2?.protGoal || 170,
  carbGoal: 245,
  fatGoal: 72,
  waterGoal: 3150,
  waterCurrent: 0,
  date: TODAY,
  meals: [],
  history: oldV2?.history || {},
  weights: oldV2?.weights || [{ date: TODAY, weight: 90.0 }],
  challenges: oldV2?.challenges || DEFAULT_CHALLENGES,
  chat: [
    { role: 'ai', text: 'Foco total hoje. Me diz o que você tem na geladeira, pede troca barata ou manda a real se estiver pensando em furar o plano.' }
  ],
  profile: { sex: 'M', age: 29, weight: 90, height: 180, goalWeight: 82, activity: 1.55, goal: 'recomp' }
};

// Migra modelo antigo descontinuado automaticamente
if (!state.model || state.model === 'gemini-2.5-flash' || state.model === 'gemini-2.0-flash') {
  state.model = 'gemini-3.8-flash';
}

// Virada de dia automática
if (state.date !== TODAY) {
  state.date = TODAY;
  state.meals = [];
  state.waterCurrent = 0;
  state.challenges = state.challenges.map(c => ({ ...c, done: false }));
  saveState();
}

let activeCatalogCat = 'Todos';

function saveState() {
  const totals = getTotals();
  state.history[TODAY] = { kcal: totals.kcal, prot: totals.prot, goal: state.calGoal };
  localStorage.setItem('nutrifirme_v3', JSON.stringify(state));
  renderAll();
}

function getTotals() {
  return state.meals.reduce((acc, m) => ({
    kcal: acc.kcal + (Number(m.kcal) || 0),
    prot: acc.prot + (Number(m.prot) || 0),
    carb: acc.carb + (Number(m.carb) || 0),
    fat: acc.fat + (Number(m.fat) || 0)
  }), { kcal: 0, prot: 0, carb: 0, fat: 0 });
}

// --- MODALS ---
function openModal(id) {
  document.getElementById(id).classList.add('open');
  if (id === 'catalogModal') renderCatalog();
  if (id === 'configModal') {
    document.getElementById('apiKeyInput').value = state.apiKey;
    document.getElementById('modelSelect').value = state.model || 'gemini-3.8-flash';
    document.getElementById('goalInput').value = state.calGoal;
    document.getElementById('proteinInput').value = state.protGoal;
    document.getElementById('carbInput').value = state.carbGoal;
    document.getElementById('fatInput').value = state.fatGoal;
    document.getElementById('toggleImages').checked = state.enableImages !== false;
  }
  if (id === 'quizModal' && state.profile) {
    document.getElementById('qSex').value = state.profile.sex;
    document.getElementById('qAge').value = state.profile.age;
    document.getElementById('qWeight').value = state.profile.weight;
    document.getElementById('qHeight').value = state.profile.height;
    document.getElementById('qGoalWeight').value = state.profile.goalWeight || 82;
    document.getElementById('qActivity').value = state.profile.activity;
    document.getElementById('qGoal').value = state.profile.goal;
  }
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// --- TABS ---
function switchTab(tab) {
  const tabs = ['log', 'perf', 'chal', 'chat'];
  tabs.forEach(t => {
    const cap = t.charAt(0).toUpperCase() + t.slice(1);
    document.getElementById('view' + cap).style.display = (t === tab) ? 'block' : 'none';
    document.getElementById('nav' + cap).classList.toggle('active', t === tab);
  });
  if (tab === 'perf') renderPerformance();
  if (tab === 'chat') renderChat();
}

// --- QUIZ ---
function calculateQuiz() {
  const sex = document.getElementById('qSex').value;
  const age = Number(document.getElementById('qAge').value) || 29;
  const weight = Number(document.getElementById('qWeight').value) || 90;
  const height = Number(document.getElementById('qHeight').value) || 180;
  const goalWeight = Number(document.getElementById('qGoalWeight').value) || 82;
  const activity = Number(document.getElementById('qActivity').value) || 1.55;
  const goal = document.getElementById('qGoal').value;

  const bmr = (10 * weight) + (6.25 * height) - (5 * age) + (sex === 'M' ? 5 : -161);
  const tdee = bmr * activity;

  let targetCal = tdee;
  let protFactor = 1.9;
  if (goal === 'recomp') { targetCal = tdee - 500; protFactor = 1.9; }
  else if (goal === 'cut') { targetCal = tdee - 650; protFactor = 2.0; }
  else if (goal === 'bulk') { targetCal = tdee + 250; protFactor = 1.8; }

  targetCal = Math.max(Math.round(targetCal / 10) * 10, Math.round(bmr), 1400);
  const targetProt = Math.round(weight * protFactor);
  const targetFat = Math.round(weight * 0.8);
  const targetCarb = Math.max(80, Math.round((targetCal - (targetProt * 4) - (targetFat * 9)) / 4));
  const targetWater = Math.round((weight * 35) / 50) * 50;

  state.calGoal = targetCal;
  state.protGoal = targetProt;
  state.carbGoal = targetCarb;
  state.fatGoal = targetFat;
  state.waterGoal = targetWater;
  state.profile = { sex, age, weight, height, goalWeight, activity, goal };

  const lastW = state.weights[state.weights.length - 1];
  if (!lastW || lastW.weight !== weight) state.weights.push({ date: TODAY, weight });

  const resBox = document.getElementById('quizResult');
  resBox.style.display = 'block';
  resBox.innerHTML = `
    <strong>✅ Plano Calculado e Aplicado!</strong><br>
    • TMB: ${Math.round(bmr)} kcal | Gasto Diário: ${Math.round(tdee)} kcal<br>
    • Meta: <strong>${targetCal} kcal</strong> (${targetProt}g P • ${targetCarb}g C • ${targetFat}g G)<br>
    • Água recomendada: <strong>${(targetWater / 1000).toFixed(2)} L/dia</strong>
  `;
  saveState();
}

function saveConfig() {
  state.apiKey = document.getElementById('apiKeyInput').value.trim();
  state.model = document.getElementById('modelSelect').value;
  state.calGoal = Number(document.getElementById('goalInput').value) || 2370;
  state.protGoal = Number(document.getElementById('proteinInput').value) || 170;
  state.carbGoal = Number(document.getElementById('carbInput').value) || 245;
  state.fatGoal = Number(document.getElementById('fatInput').value) || 72;
  state.enableImages = document.getElementById('toggleImages').checked;
  closeModal('configModal');
  saveState();
}

// --- WATER ---
function addWater(ml) {
  state.waterCurrent = Math.max(0, state.waterCurrent + ml);
  saveState();
}

// --- CATALOG MODAL ---
function setCatalogCat(cat, btn) {
  activeCatalogCat = cat;
  document.querySelectorAll('.cat-pill').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  renderCatalog();
}

function renderCatalog() {
  const q = (document.getElementById('catalogSearch').value || '').toLowerCase();
  const grid = document.getElementById('catalogGrid');
  const filtered = PRESET_CATALOG.filter(item =>
    (activeCatalogCat === 'Todos' || item.cat === activeCatalogCat) &&
    item.name.toLowerCase().includes(q)
  );
  grid.innerHTML = filtered.map((item, idx) => `
    <div class="cat-item">
      <img src="${state.enableImages ? item.img : FALLBACK_SVG}" onerror="this.src='${FALLBACK_SVG}'" alt="${item.name}" />
      <div class="cat-item-info">
        <div class="cat-item-title">${item.name}</div>
        <div class="cat-item-sub">${item.kcal} kcal • ${item.prot}g P • ${item.carb}g C • ${item.fat}g G</div>
      </div>
      <button class="btn-primary" style="min-height:34px; padding:0 12px; font-size:12px;" onclick="addPresetItem(${PRESET_CATALOG.indexOf(item)})">+ Add</button>
    </div>
  `).join('') || '<p class="muted-sm">Nenhum alimento encontrado. Use a barra de IA para calcular qualquer prato!</p>';
}

function addPresetItem(idx) {
  const item = PRESET_CATALOG[idx];
  const period = document.getElementById('mealPeriod').value;
  state.meals.push({
    name: item.name, period, kcal: item.kcal, prot: item.prot, carb: item.carb, fat: item.fat,
    img: state.enableImages ? item.img : FALLBACK_SVG
  });
  closeModal('catalogModal');
  showToast(`✅ Adicionado em ${period}: ${item.name} (${item.kcal} kcal).`);
  saveState();
}

// --- MANUAL & AI FOOD ---
function toggleManualForm() {
  const f = document.getElementById('manualForm');
  f.style.display = f.style.display === 'none' ? 'flex' : 'none';
}

function logFoodManual() {
  const name = document.getElementById('manName').value.trim();
  const kcal = Number(document.getElementById('manKcal').value);
  const prot = Number(document.getElementById('manProt').value) || 0;
  const carb = Number(document.getElementById('manCarb').value) || 0;
  const fat = Number(document.getElementById('manFat').value) || 0;
  if (!name || !kcal) { alert('Informe o nome e as calorias.'); return; }

  const period = document.getElementById('mealPeriod').value;
  const img = state.enableImages ? buildFoodImageUrl(name) : FALLBACK_SVG;
  state.meals.push({ name, period, kcal, prot, carb, fat, img });
  ['manName', 'manKcal', 'manProt', 'manCarb', 'manFat'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('manualForm').style.display = 'none';
  showToast(`📝 Lançamento manual salvo em ${period}.`);
  saveState();
}

function showToast(msg) {
  const el = document.getElementById('aiFeedback');
  el.style.display = 'block';
  el.innerHTML = msg;
}

async function callGemini(prompt, systemInstruction, jsonMode = false) {
  if (!state.apiKey) {
    alert('Configure sua Gemini API Key (⚙️) para usar a IA, ou use o Cardápio Visual / Manual Offline!');
    openModal('configModal');
    throw new Error('NO_KEY');
  }
  const model = state.model || 'gemini-3.8-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${state.apiKey}`;
  const body = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }]
  };
  if (jsonMode) body.generationConfig = { responseMimeType: 'application/json' };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Erro na API Gemini');
  return data.candidates[0].content.parts[0].text;
}

async function logFoodAI() {
  const input = document.getElementById('foodInput');
  const text = input.value.trim();
  if (!text) return;

  const btn = document.getElementById('btnLog');
  btn.disabled = true;
  btn.innerHTML = '<span>...</span>';

  const totals = getTotals();
  const sys = `Você é um nutricionista brasileiro linha-dura, realista e adaptado ao orçamento comum.
  Estime calorias, proteínas, carboidratos e gorduras da refeição informada.
  Responda ESTRITAMENTE em JSON válido:
  {
    "name": "Nome curto em português",
    "kcal": numero_inteiro,
    "prot": numero_inteiro,
    "carb": numero_inteiro,
    "fat": numero_inteiro,
    "image_prompt": "short 3 to 5 words English description of the dish for food photography",
    "cobranca": "Frase curta e firme avaliando essa refeição considerando que o usuário já consumiu ${totals.kcal}/${state.calGoal} kcal hoje."
  }`;

  try {
    const raw = await callGemini(text, sys, true);
    const parsed = JSON.parse(raw);
    const period = document.getElementById('mealPeriod').value;
    const imgUrl = state.enableImages && parsed.image_prompt ? buildFoodImageUrl(parsed.image_prompt) : FALLBACK_SVG;

    state.meals.push({
      name: parsed.name,
      period,
      kcal: Number(parsed.kcal) || 0,
      prot: Number(parsed.prot) || 0,
      carb: Number(parsed.carb) || 0,
      fat: Number(parsed.fat) || 0,
      img: imgUrl
    });
    input.value = '';
    showToast(`🔥 <strong>Coach:</strong> "${parsed.cobranca}"`);
    saveState();
  } catch (e) {
    if (e.message !== 'NO_KEY') alert('Erro na IA: ' + e.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg><span>IA</span>`;
  }
}

function removeMeal(index) {
  state.meals.splice(index, 1);
  saveState();
}

function resetDay() {
  if (confirm('Zerar todas as refeições de hoje?')) {
    state.meals = [];
    saveState();
  }
}

// --- DISCIPLINE SCORE (0-100) ---
function computeDisciplineScore(totals) {
  let score = 0;
  // 1. Calorias (40 pts)
  if (totals.kcal > 0) {
    if (totals.kcal <= state.calGoal) score += Math.min(40, Math.round((totals.kcal / state.calGoal) * 40));
    else score += Math.max(0, 40 - Math.round(((totals.kcal - state.calGoal) / 300) * 20));
  }
  // 2. Proteína (25 pts)
  score += Math.min(25, Math.round((totals.prot / Math.max(1, state.protGoal)) * 25));
  // 3. Água (15 pts)
  score += Math.min(15, Math.round((state.waterCurrent / Math.max(1, state.waterGoal)) * 15));
  // 4. Desafios (20 pts)
  const done = state.challenges.filter(c => c.done).length;
  if (state.challenges.length) score += Math.round((done / state.challenges.length) * 20);
  return Math.min(100, score);
}

// --- PERFORMANCE ---
function renderPerformance() {
  document.getElementById('chartGoalLabel').innerText = state.calGoal;
  const chart = document.getElementById('weekChart');
  chart.innerHTML = '';

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString('pt-BR');
    const entry = state.history[key] || { kcal: 0, prot: 0, goal: state.calGoal };
    days.push({ shortDay: key.slice(0, 5), ...entry });
  }

  const maxCal = Math.max(state.calGoal * 1.25, ...days.map(d => d.kcal), 2400);
  const goalPct = Math.min(100, Math.round((state.calGoal / maxCal) * 100));
  document.getElementById('goalLine').style.bottom = `calc(${goalPct}% * 0.8 + 20px)`;

  let sumCal = 0, sumProt = 0, activeDays = 0, onTrackDays = 0;
  days.forEach(d => {
    const hPct = Math.min(Math.round((d.kcal / maxCal) * 100), 100);
    const over = d.kcal > d.goal;
    if (d.kcal > 0) {
      sumCal += d.kcal; sumProt += d.prot; activeDays++;
      if (!over) onTrackDays++;
    }
    chart.innerHTML += `
      <div class="bar-col">
        <span class="bar-val">${d.kcal || ''}</span>
        <div class="bar-rect" style="height:${hPct}%; background:${over ? 'var(--rose)' : 'var(--emerald)'};"></div>
        <span class="bar-day">${d.shortDay}</span>
      </div>`;
  });

  document.getElementById('statAvgCal').innerText = activeDays ? Math.round(sumCal / activeDays) : 0;
  document.getElementById('statAvgProt').innerText = (activeDays ? Math.round(sumProt / activeDays) : 0) + 'g';
  document.getElementById('statStreak').innerText = onTrackDays + 'd';

  // BMI & Projection
  const currentW = state.weights.length ? state.weights[state.weights.length - 1].weight : (state.profile?.weight || 90);
  const hMeters = (state.profile?.height || 180) / 100;
  const bmi = (currentW / (hMeters * hMeters)).toFixed(1);
  const goalW = state.profile?.goalWeight || 82;
  const diffKg = currentW - goalW;

  document.getElementById('statBMI').innerText = bmi;
  document.getElementById('statGoalWeight').innerText = goalW + ' kg';
  if (diffKg > 0.3) {
    const weeks = Math.ceil(diffKg / 0.6); // média sustentável ~0.6 kg/sem
    document.getElementById('statEta').innerText = `~${weeks} sem`;
  } else {
    document.getElementById('statEta').innerText = 'Na Meta!';
  }

  // Weight history
  const wList = document.getElementById('weightHistory');
  wList.innerHTML = [...state.weights].reverse().slice(0, 8).map((w, idx, arr) => {
    const prev = arr[idx + 1];
    let badge = '<span class="m-pill">Inicial</span>';
    if (prev) {
      const diff = (w.weight - prev.weight).toFixed(1);
      if (diff < 0) badge = `<span class="m-pill kcal">${diff} kg</span>`;
      else if (diff > 0) badge = `<span class="m-pill" style="color:#fda4af;background:rgba(244,63,94,0.14);">+${diff} kg</span>`;
      else badge = `<span class="m-pill">0.0 kg</span>`;
    }
    return `<div class="weight-row"><span>📅 ${w.date} — <strong>${w.weight.toFixed(1)} kg</strong></span>${badge}</div>`;
  }).join('');
}

function logWeight() {
  const val = Number(document.getElementById('weightInput').value);
  if (!val || val < 30 || val > 300) return;
  const idx = state.weights.findIndex(w => w.date === TODAY);
  if (idx >= 0) state.weights[idx].weight = val;
  else state.weights.push({ date: TODAY, weight: val });
  state.profile.weight = val;
  document.getElementById('weightInput').value = '';
  saveState();
  renderPerformance();
}

// --- CHALLENGES ---
function toggleChallenge(id) {
  const c = state.challenges.find(x => x.id === id);
  if (c) c.done = !c.done;
  saveState();
}
function addChallenge() {
  const inp = document.getElementById('newChalInput');
  const text = inp.value.trim();
  if (!text) return;
  state.challenges.push({ id: Date.now(), text, done: false });
  inp.value = '';
  saveState();
}
function deleteChallenge(id) {
  state.challenges = state.challenges.filter(c => c.id !== id);
  saveState();
}

// --- CHAT ---
function renderChat() {
  const box = document.getElementById('chatBox');
  box.innerHTML = state.chat.map(m => `<div class="msg ${m.role}">${m.text.replace(/\n/g, '<br>')}</div>`).join('');
  box.scrollTop = box.scrollHeight;
}

function clearChat() {
  state.chat = [{ role: 'ai', text: 'Chat limpo. Manda a próxima dúvida ou o que você tem na geladeira.' }];
  saveState();
  renderChat();
}

function sendQuickPrompt(text) {
  document.getElementById('chatInput').value = text;
  sendChat();
}

async function sendChat() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  if (!text) return;

  state.chat.push({ role: 'user', text });
  input.value = '';
  renderChat();

  const btn = document.getElementById('btnChat');
  btn.disabled = true;

  const totals = getTotals();
  const score = computeDisciplineScore(totals);
  const sys = `Você é um nutricionista e treinador brasileiro MUITO firme nas cobranças, direto e adaptado à realidade financeira comum.
  Jamais sugira alimentos caros/gourmet (salmão, aspargos, whey importado) a menos que o usuário peça. Foque em comida acessível: ovo, frango, moela, fígado, sardinha, arroz, feijão, batata, banana, aveia, leite, iogurte natural.
  Dados do usuário hoje: ${totals.kcal}/${state.calGoal} kcal, ${totals.prot}/${state.protGoal}g proteína, ${totals.carb}/${state.carbGoal}g carbo, ${totals.fat}/${state.fatGoal}g gordura, água ${state.waterCurrent}/${state.waterGoal} ml, Nota de Disciplina ${score}/100.
  Dê respostas objetivas, práticas e cobre consistência.`;

  try {
    const reply = await callGemini(text, sys, false);
    state.chat.push({ role: 'ai', text: reply });
  } catch (e) {
    if (e.message !== 'NO_KEY') state.chat.push({ role: 'ai', text: 'Erro: ' + e.message });
  } finally {
    btn.disabled = false;
    saveState();
    renderChat();
  }
}

// --- MAIN RENDER ---
function renderAll() {
  const totals = getTotals();
  const left = state.calGoal - totals.kcal;
  const pct = Math.min(100, Math.round((totals.kcal / Math.max(1, state.calGoal)) * 100));

  // Ring SVG (circumference = 2 * pi * 58 = 364.42)
  const circ = 364.42;
  const ring = document.getElementById('calRing');
  ring.style.strokeDashoffset = circ - (circ * pct) / 100;

  if (totals.kcal > state.calGoal) {
    ring.style.stroke = 'var(--rose)';
    document.getElementById('calLeftBig').innerText = '+' + Math.abs(left);
    document.getElementById('calLeftLabel').innerText = 'excedido';
  } else if (pct >= 85) {
    ring.style.stroke = 'var(--amber)';
    document.getElementById('calLeftBig').innerText = left;
    document.getElementById('calLeftLabel').innerText = 'restantes';
  } else {
    ring.style.stroke = 'var(--emerald)';
    document.getElementById('calLeftBig').innerText = left;
    document.getElementById('calLeftLabel').innerText = 'restantes';
  }

  document.getElementById('calTotal').innerText = totals.kcal + ' kcal';
  document.getElementById('calGoal').innerText = state.calGoal + ' kcal';

  // Macros
  document.getElementById('protTotal').innerText = totals.prot;
  document.getElementById('protGoal').innerText = state.protGoal;
  document.getElementById('protBar').style.width = Math.min(100, Math.round((totals.prot / Math.max(1, state.protGoal)) * 100)) + '%';

  document.getElementById('carbTotal').innerText = totals.carb;
  document.getElementById('carbGoal').innerText = state.carbGoal;
  document.getElementById('carbBar').style.width = Math.min(100, Math.round((totals.carb / Math.max(1, state.carbGoal)) * 100)) + '%';

  document.getElementById('fatTotal').innerText = totals.fat;
  document.getElementById('fatGoal').innerText = state.fatGoal;
  document.getElementById('fatBar').style.width = Math.min(100, Math.round((totals.fat / Math.max(1, state.fatGoal)) * 100)) + '%';

  // Discipline
  const score = computeDisciplineScore(totals);
  document.getElementById('disciplineScore').innerText = score + '/100';
  document.getElementById('disciplineBar').style.width = score + '%';

  // Header streak
  const streak = Object.values(state.history).filter(d => d.kcal > 0 && d.kcal <= d.goal).length;
  document.getElementById('headerStreak').innerText = streak + 'd';

  // Water
  document.getElementById('waterCurrent').innerText = state.waterCurrent;
  document.getElementById('waterGoal').innerText = state.waterGoal;
  document.getElementById('waterBar').style.width = Math.min(100, Math.round((state.waterCurrent / Math.max(1, state.waterGoal)) * 100)) + '%';

  // Alert banner
  const alertBox = document.getElementById('alertBox');
  if (totals.kcal > state.calGoal) {
    alertBox.className = 'alert-banner';
    alertBox.style.display = 'block';
    alertBox.innerText = `🚨 META ESTOURADA (+${Math.abs(left)} kcal): Pare com os beliscos agora, feche o dia na água e compense no treino.`;
  } else if (pct >= 85) {
    alertBox.className = 'alert-banner warn';
    alertBox.style.display = 'block';
    alertBox.innerText = `⚠️ ALERTA DE LIMITE: Restam apenas ${left} kcal. Priorize proteína magra e barata (ovo cozido, frango, iogurte desnatado).`;
  } else {
    alertBox.style.display = 'none';
  }

  // Meals grouped by period
  const list = document.getElementById('mealList');
  if (!state.meals.length) {
    list.innerHTML = `<p class="muted-sm" style="text-align:center; padding:18px 0;">Nenhuma refeição lançada hoje. Use a IA acima ou abra o Cardápio Visual com fotos.</p>`;
  } else {
    const periods = ['Café da Manhã', 'Almoço', 'Lanche / Pré-Treino', 'Jantar'];
    let html = '';
    periods.forEach(p => {
      const items = state.meals.map((m, idx) => ({ ...m, idx })).filter(m => (m.period || 'Almoço') === p);
      if (!items.length) return;
      const subKcal = items.reduce((s, x) => s + x.kcal, 0);
      html += `<div class="meal-group">
        <div class="meal-group-header"><span>${p}</span><span>${subKcal} kcal</span></div>`;
      items.forEach(m => {
        const imgSrc = m.img || FALLBACK_SVG;
        html += `
          <div class="meal-card">
            <img class="meal-thumb" src="${imgSrc}" onload="this.classList.add('loaded')" onerror="this.src='${FALLBACK_SVG}';this.classList.add('loaded')" alt="${m.name}" />
            <div class="meal-info">
              <div class="meal-title">${m.name}</div>
              <div class="meal-macros">
                <span class="m-pill kcal">${m.kcal} kcal</span>
                <span class="m-pill">P: ${m.prot}g</span>
                <span class="m-pill">C: ${m.carb || 0}g</span>
                <span class="m-pill">G: ${m.fat || 0}g</span>
              </div>
            </div>
            <button class="del-btn" onclick="removeMeal(${m.idx})" title="Remover">✕</button>
          </div>`;
      });
      html += `</div>`;
    });
    list.innerHTML = html;
  }

  // Challenges
  const doneCount = state.challenges.filter(c => c.done).length;
  const totalChals = state.challenges.length;
  document.getElementById('chalScore').innerText = `${doneCount}/${totalChals}`;
  document.getElementById('chalBar').style.width = totalChals ? Math.round((doneCount / totalChals) * 100) + '%' : '0%';
  document.getElementById('challengeList').innerHTML = state.challenges.map(c => `
    <div class="chal-item ${c.done ? 'done' : ''}">
      <div class="row-gap">
        <button class="chk-circle ${c.done ? 'checked' : ''}" onclick="toggleChallenge(${c.id})">${c.done ? '✓' : ''}</button>
        <span style="font-size:13.5px; text-decoration:${c.done ? 'line-through' : 'none'}; opacity:${c.done ? 0.7 : 1};">${c.text}</span>
      </div>
      <button class="del-btn" onclick="deleteChallenge(${c.id})">✕</button>
    </div>
  `).join('');
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

renderAll();
