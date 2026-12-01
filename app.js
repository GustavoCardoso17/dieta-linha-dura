const TODAY = new Date().toLocaleDateString('pt-BR');
document.getElementById('dateLabel').innerText = TODAY;

const DEFAULT_CHALLENGES = [
  { id: 1, text: 'Beber pelo menos 3 litros de água hoje', done: false },
  { id: 2, text: 'Bater a meta diária de proteínas (ovo/frango/leite)', done: false },
  { id: 3, text: 'Zero açúcar líquido ou beliscos fora de hora', done: false },
  { id: 4, text: 'Treino de força + cardio concluído', done: false }
];

let state = JSON.parse(localStorage.getItem('nutrifirme_v2')) || {
  apiKey: '',
  calGoal: 2370,
  protGoal: 170,
  date: TODAY,
  meals: [],
  history: {}, // { "01/12/2026": { kcal: 2100, prot: 165, goal: 2370 } }
  weights: [{ date: TODAY, weight: 90.0 }],
  challenges: DEFAULT_CHALLENGES,
  profile: { sex: 'M', age: 29, weight: 90, height: 180, activity: 1.55, goal: 'recomp' }
};

// Virada de dia automática
if (state.date !== TODAY) {
  state.date = TODAY;
  state.meals = [];
  state.challenges = state.challenges.map(c => ({ ...c, done: false }));
  saveState();
}

function saveState() {
  const totalCal = state.meals.reduce((s, m) => s + m.kcal, 0);
  const totalProt = state.meals.reduce((s, m) => s + m.prot, 0);
  state.history[TODAY] = { kcal: totalCal, prot: totalProt, goal: state.calGoal };
  localStorage.setItem('nutrifirme_v2', JSON.stringify(state));
  renderAll();
}

// --- MINI QUIZ ---
function openQuizModal() {
  document.getElementById('quizCard').style.display = 'block';
  document.getElementById('configCard').style.display = 'none';
  if (state.profile) {
    document.getElementById('qSex').value = state.profile.sex;
    document.getElementById('qAge').value = state.profile.age;
    document.getElementById('qWeight').value = state.profile.weight;
    document.getElementById('qHeight').value = state.profile.height;
    document.getElementById('qActivity').value = state.profile.activity;
    document.getElementById('qGoal').value = state.profile.goal;
  }
}

function closeQuizModal() {
  document.getElementById('quizCard').style.display = 'none';
}

function calculateQuiz() {
  const sex = document.getElementById('qSex').value;
  const age = Number(document.getElementById('qAge').value) || 29;
  const weight = Number(document.getElementById('qWeight').value) || 90;
  const height = Number(document.getElementById('qHeight').value) || 180;
  const activity = Number(document.getElementById('qActivity').value) || 1.55;
  const goal = document.getElementById('qGoal').value;

  // Mifflin-St Jeor
  let bmr = (10 * weight) + (6.25 * height) - (5 * age) + (sex === 'M' ? 5 : -161);
  let tdee = bmr * activity;

  let targetCal = tdee;
  let protFactor = 1.9;

  if (goal === 'recomp') {
    targetCal = tdee - 500;
    protFactor = 1.9;
  } else if (goal === 'cut') {
    targetCal = tdee - 650;
    protFactor = 2.0;
  } else if (goal === 'bulk') {
    targetCal = tdee + 250;
    protFactor = 1.8;
  }

  // Piso de segurança nunca abaixo da TMB ou 1400 kcal
  targetCal = Math.max(Math.round(targetCal / 10) * 10, Math.round(bmr), 1400);
  const targetProt = Math.round(weight * protFactor);

  state.calGoal = targetCal;
  state.protGoal = targetProt;
  state.profile = { sex, age, weight, height, activity, goal };

  // Atualiza peso se mudou
  const lastW = state.weights[state.weights.length - 1];
  if (!lastW || lastW.weight !== weight) {
    state.weights.push({ date: TODAY, weight });
  }

  document.getElementById('quizResult').innerHTML = `
    ✅ <strong>Análise Concluída!</strong><br>
    • Taxa Basal (TMB): ~${Math.round(bmr)} kcal | Gasto Diário: ~${Math.round(tdee)} kcal<br>
    • Nova Meta Aplicada: <strong>${targetCal} kcal</strong> e <strong>${targetProt}g de proteína</strong>/dia.
  `;
  saveState();
}

// --- CONFIG ---
function toggleConfig() {
  const el = document.getElementById('configCard');
  el.style.display = el.style.display === 'none' ? 'block' : 'none';
  document.getElementById('quizCard').style.display = 'none';
  document.getElementById('apiKeyInput').value = state.apiKey;
  document.getElementById('goalInput').value = state.calGoal;
  document.getElementById('proteinInput').value = state.protGoal;
}

function saveConfig() {
  state.apiKey = document.getElementById('apiKeyInput').value.trim();
  state.calGoal = Number(document.getElementById('goalInput').value) || 2370;
  state.protGoal = Number(document.getElementById('proteinInput').value) || 170;
  document.getElementById('configCard').style.display = 'none';
  saveState();
}

// --- ABAS ---
function switchTab(tab) {
  const tabs = ['log', 'perf', 'chal', 'chat'];
  tabs.forEach(t => {
    document.getElementById('view' + t.charAt(0).toUpperCase() + t.slice(1)).style.display = (t === tab) ? 'block' : 'none';
    document.getElementById('tab' + t.charAt(0).toUpperCase() + t.slice(1)).classList.toggle('active', t === tab);
  });
  if (tab === 'perf') renderPerformance();
}

// --- MENU SUSPENSO & MANUAL ---
function handlePresetChange() {
  const val = document.getElementById('presetSelect').value;
  const btn = document.getElementById('btnQuickAdd');
  if (!val) {
    btn.style.display = 'none';
  } else if (val === 'CUSTOM') {
    btn.style.display = 'none';
    document.getElementById('foodInput').focus();
  } else {
    btn.style.display = 'inline-block';
  }
}

function addFromPreset() {
  const sel = document.getElementById('presetSelect');
  if (!sel.value || sel.value === 'CUSTOM') return;
  const [name, kcal, prot] = sel.value.split('|');
  state.meals.push({ name, kcal: Number(kcal), prot: Number(prot) });
  sel.value = '';
  document.getElementById('btnQuickAdd').style.display = 'none';
  document.getElementById('aiFeedback').innerText = `✅ "${name}" adicionado (${kcal} kcal | ${prot}g prot). Segue o plano!`;
  saveState();
}

function logFoodManual() {
  const name = document.getElementById('manName').value.trim();
  const kcal = Number(document.getElementById('manKcal').value);
  const prot = Number(document.getElementById('manProt').value) || 0;
  if (!name || !kcal) {
    alert('Preencha pelo menos o nome e as calorias!');
    return;
  }
  state.meals.push({ name, kcal, prot });
  document.getElementById('manName').value = '';
  document.getElementById('manKcal').value = '';
  document.getElementById('manProt').value = '';
  document.getElementById('aiFeedback').innerText = `📝 Registro manual salvo: ${name} (${kcal} kcal).`;
  saveState();
}

async function callGemini(prompt, systemInstruction, jsonMode = false) {
  if (!state.apiKey) {
    alert('Cole sua Gemini API Key em ⚙️ Config para usar a IA, ou use o Menu Suspenso / Registro Manual!');
    toggleConfig();
    throw new Error('Sem API Key');
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${state.apiKey}`;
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
  if (!res.ok) throw new Error(data.error?.message || 'Erro na API');
  return data.candidates[0].content.parts[0].text;
}

async function logFoodAI() {
  const input = document.getElementById('foodInput');
  const text = input.value.trim();
  if (!text) return;

  const btn = document.getElementById('btnLog');
  btn.disabled = true;
  btn.innerText = '...';

  const currentCal = state.meals.reduce((s, m) => s + m.kcal, 0);
  const sys = `Você é um nutricionista brasileiro linha-dura, direto e realista (arroz, feijão, ovo, frango, pão, banana, cuscuz).
  Calcule as calorias e proteínas aproximadas da refeição informada.
  Responda ESTRITAMENTE em JSON:
  {"name": "Resumo curto", "kcal": numero_inteiro, "prot": numero_inteiro, "cobranca": "Frase curta e firme avaliando essa escolha considerando que já consumiu ${currentCal} de ${state.calGoal} kcal hoje."}`;

  try {
    const raw = await callGemini(text, sys, true);
    const parsed = JSON.parse(raw);
    state.meals.push({ name: parsed.name, kcal: parsed.kcal, prot: parsed.prot });
    document.getElementById('aiFeedback').innerText = `💬 Coach: "${parsed.cobranca}"`;
    input.value = '';
    saveState();
  } catch (e) {
    if (e.message !== 'Sem API Key') alert('Erro na IA: ' + e.message);
  } finally {
    btn.disabled = false;
    btn.innerText = 'Calcular IA';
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

// --- DESEMPENHO & PESO ---
function renderPerformance() {
  const chart = document.getElementById('weekChart');
  chart.innerHTML = '';

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString('pt-BR');
    const shortDay = key.slice(0, 5);
    const entry = state.history[key] || { kcal: 0, prot: 0, goal: state.calGoal };
    days.push({ shortDay, ...entry });
  }

  const maxCal = Math.max(state.calGoal * 1.2, ...days.map(d => d.kcal), 2500);
  let sumCal = 0, sumProt = 0, activeDays = 0, onTrackDays = 0;

  days.forEach(d => {
    const hPct = Math.min(Math.round((d.kcal / maxCal) * 100), 100);
    const over = d.kcal > d.goal;
    if (d.kcal > 0) {
      sumCal += d.kcal;
      sumProt += d.prot;
      activeDays++;
      if (!over) onTrackDays++;
    }
    chart.innerHTML += `
      <div class="bar-col">
        <span class="bar-val">${d.kcal || ''}</span>
        <div class="bar-rect" style="height:${hPct}%; background:${over ? 'var(--danger)' : 'var(--accent)'};"></div>
        <span class="bar-day">${d.shortDay}</span>
      </div>
    `;
  });

  document.getElementById('statAvgCal').innerText = activeDays ? Math.round(sumCal / activeDays) : 0;
  document.getElementById('statAvgProt').innerText = (activeDays ? Math.round(sumProt / activeDays) : 0) + 'g';
  document.getElementById('statStreak').innerText = onTrackDays + 'd';

  const wList = document.getElementById('weightHistory');
  wList.innerHTML = '';
  [...state.weights].reverse().slice(0, 8).forEach((w, idx, arr) => {
    const prev = arr[idx + 1];
    let diffBadge = '';
    if (prev) {
      const diff = (w.weight - prev.weight).toFixed(1);
      if (diff < 0) diffBadge = `<span class="badge green">${diff} kg</span>`;
      else if (diff > 0) diffBadge = `<span class="badge red">+${diff} kg</span>`;
      else diffBadge = `<span class="badge">0.0 kg</span>`;
    }
    wList.innerHTML += `
      <div class="meal-item">
        <span>📅 ${w.date} — <strong>${w.weight.toFixed(1)} kg</strong></span>
        ${diffBadge}
      </div>
    `;
  });
}

function logWeight() {
  const val = Number(document.getElementById('weightInput').value);
  if (!val || val < 30 || val > 300) return;
  const existingIdx = state.weights.findIndex(w => w.date === TODAY);
  if (existingIdx >= 0) state.weights[existingIdx].weight = val;
  else state.weights.push({ date: TODAY, weight: val });
  document.getElementById('weightInput').value = '';
  saveState();
  renderPerformance();
}

// --- DESAFIOS ---
function toggleChallenge(id) {
  const c = state.challenges.find(item => item.id === id);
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

// --- CHAT IA ---
async function sendChat() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  if (!text) return;

  const chatBox = document.getElementById('chatBox');
  chatBox.innerHTML += `<div class="msg user">${text}</div>`;
  input.value = '';
  chatBox.scrollTop = chatBox.scrollHeight;

  const btn = document.getElementById('btnChat');
  btn.disabled = true;

  const totalCal = state.meals.reduce((s, m) => s + m.kcal, 0);
  const totalProt = state.meals.reduce((s, m) => s + m.prot, 0);
  const doneChals = state.challenges.filter(c => c.done).length;

  const sys = `Você é um treinador e nutricionista brasileiro MUITO firme nas cobranças, sem passar a mão na cabeça e 100% adaptado à realidade financeira comum.
  Nunca recomende alimentos caros (salmão, aspargos, whey importado, castanhas caras) a menos que o usuário peça. Foque no básico acessível: ovo, peito de frango, moela, fígado, sardinha, arroz, feijão, batata, banana, aveia, leite, iogurte natural.
  Status atual do usuário hoje: ${totalCal}/${state.calGoal} kcal, ${totalProt}/${state.protGoal}g proteína, ${doneChals}/${state.challenges.length} desafios concluídos.
  Seja direto, prático e cobre disciplina.`;

  try {
    const reply = await callGemini(text, sys, false);
    chatBox.innerHTML += `<div class="msg ai">${reply.replace(/\n/g, '<br>')}</div>`;
  } catch (e) {
    chatBox.innerHTML += `<div class="msg ai">Erro: ${e.message}</div>`;
  } finally {
    btn.disabled = false;
    chatBox.scrollTop = chatBox.scrollHeight;
  }
}

// --- RENDER GERAL ---
function renderAll() {
  const totalCal = state.meals.reduce((s, m) => s + m.kcal, 0);
  const totalProt = state.meals.reduce((s, m) => s + m.prot, 0);
  const pct = Math.round((totalCal / state.calGoal) * 100);
  const protPct = Math.min(Math.round((totalProt / state.protGoal) * 100), 100);
  const left = state.calGoal - totalCal;

  document.getElementById('calTotal').innerText = totalCal;
  document.getElementById('calGoal').innerText = state.calGoal;
  document.getElementById('protTotal').innerText = totalProt;
  document.getElementById('protGoal').innerText = state.protGoal;
  document.getElementById('calLeft').innerText = left;

  const pctLabel = document.getElementById('pctLabel');
  pctLabel.innerText = pct + '%';
  pctLabel.className = 'badge ' + (totalCal > state.calGoal ? 'red' : 'green');

  const bar = document.getElementById('progressBar');
  bar.style.width = Math.min(pct, 100) + '%';
  document.getElementById('protBar').style.width = protPct + '%';

  const alertBox = document.getElementById('alertBox');
  if (totalCal > state.calGoal) {
    bar.style.background = 'var(--danger)';
    alertBox.className = 'alert-box';
    alertBox.style.display = 'block';
    alertBox.innerText = `🚨 ESTOUROU A META EM ${Math.abs(left)} KCAL! Feche a boca para beliscos hoje, beba água e mantenha o treino firme.`;
  } else if (pct >= 85) {
    bar.style.background = 'var(--warn)';
    alertBox.className = 'alert-box warn';
    alertBox.style.display = 'block';
    alertBox.innerText = `⚠️ ZONA DE ATENÇÃO: Só restam ${left} kcal hoje. Se bater fome, vá de ovo cozido, frango desfiado ou iogurte desnatado.`;
  } else {
    bar.style.background = 'var(--accent)';
    alertBox.style.display = 'none';
  }

  // Lista refeições
  const list = document.getElementById('mealList');
  list.innerHTML = state.meals.length ? '' : '<p class="small">Nenhuma refeição lançada hoje. Use o menu suspenso ou digite acima.</p>';
  state.meals.forEach((m, i) => {
    list.innerHTML += `
      <div class="meal-item">
        <div>
          <strong>${m.name}</strong><br>
          <span class="small">${m.kcal} kcal • ${m.prot}g proteína</span>
        </div>
        <button class="danger" onclick="removeMeal(${i})">X</button>
      </div>`;
  });

  // Lista desafios
  const chalList = document.getElementById('challengeList');
  chalList.innerHTML = '';
  const doneCount = state.challenges.filter(c => c.done).length;
  document.getElementById('chalScore').innerText = `${doneCount}/${state.challenges.length} concluídos`;

  state.challenges.forEach(c => {
    chalList.innerHTML += `
      <div class="challenge-item ${c.done ? 'done' : ''}">
        <div class="row" style="gap:10px;">
          <button class="chk-btn ${c.done ? 'checked' : ''}" onclick="toggleChallenge(${c.id})">${c.done ? '✓' : ''}</button>
          <span style="font-size:14px; text-decoration:${c.done ? 'line-through' : 'none'};">${c.text}</span>
        </div>
        <button class="danger" onclick="deleteChallenge(${c.id})">X</button>
      </div>
    `;
  });
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

renderAll();
