const TODAY = new Date().toLocaleDateString('pt-BR');
document.getElementById('dateLabel').innerText = TODAY;

let state = JSON.parse(localStorage.getItem('nutrifirme_data')) || {
  apiKey: '',
  calGoal: 2000,
  protGoal: 150,
  date: TODAY,
  meals: [],
  chat: []
};

if (state.date !== TODAY) {
  state.date = TODAY;
  state.meals = [];
  saveState();
}

if (!state.apiKey) document.getElementById('configCard').style.display = 'block';

function saveState() {
  localStorage.setItem('nutrifirme_data', JSON.stringify(state));
  render();
}

function toggleConfig() {
  const el = document.getElementById('configCard');
  el.style.display = el.style.display === 'none' ? 'block' : 'none';
  document.getElementById('apiKeyInput').value = state.apiKey;
  document.getElementById('goalInput').value = state.calGoal;
  document.getElementById('proteinInput').value = state.protGoal;
}

function saveConfig() {
  state.apiKey = document.getElementById('apiKeyInput').value.trim();
  state.calGoal = Number(document.getElementById('goalInput').value) || 2000;
  state.protGoal = Number(document.getElementById('proteinInput').value) || 150;
  document.getElementById('configCard').style.display = 'none';
  saveState();
}

function switchTab(tab) {
  document.getElementById('viewLog').style.display = tab === 'log' ? 'block' : 'none';
  document.getElementById('viewChat').style.display = tab === 'chat' ? 'block' : 'none';
  document.getElementById('tabLog').classList.toggle('active', tab === 'log');
  document.getElementById('tabChat').classList.toggle('active', tab === 'chat');
}

function render() {
  const totalCal = state.meals.reduce((s, m) => s + m.kcal, 0);
  const totalProt = state.meals.reduce((s, m) => s + m.prot, 0);
  const pct = Math.round((totalCal / state.calGoal) * 100);
  const left = state.calGoal - totalCal;

  document.getElementById('calTotal').innerText = totalCal;
  document.getElementById('calGoal').innerText = state.calGoal;
  document.getElementById('protTotal').innerText = totalProt;
  document.getElementById('protGoal').innerText = state.protGoal;
  document.getElementById('calLeft').innerText = left;
  document.getElementById('pctLabel').innerText = pct + '%';

  const bar = document.getElementById('progressBar');
  bar.style.width = Math.min(pct, 100) + '%';

  const alertBox = document.getElementById('alertBox');
  if (totalCal > state.calGoal) {
    bar.style.background = 'var(--danger)';
    alertBox.style.display = 'block';
    alertBox.innerText = `🚨 ALERTA VERMELHO: Você ultrapassou sua meta em ${Math.abs(left)} kcal! Pare de beliscar hoje e compense na água e no treino.`;
  } else if (pct >= 85) {
    bar.style.background = 'var(--warn)';
    alertBox.style.display = 'block';
    alertBox.innerText = `⚠️ ATENÇÃO: Restam apenas ${left} kcal para hoje. Escolha proteínas magras e baratas (ovo, frango) se for comer de novo.`;
  } else {
    bar.style.background = 'var(--accent)';
    alertBox.style.display = 'none';
  }

  const list = document.getElementById('mealList');
  list.innerHTML = state.meals.length ? '' : '<p class="small">Nenhuma refeição registrada hoje.</p>';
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
}

function removeMeal(index) {
  state.meals.splice(index, 1);
  saveState();
}

function resetDay() {
  if (confirm('Zerar refeições de hoje?')) {
    state.meals = [];
    saveState();
  }
}

async function callGemini(prompt, systemInstruction, jsonMode = false) {
  if (!state.apiKey) {
    alert('Configure sua API Key do Gemini primeiro!');
    toggleConfig();
    throw new Error('Sem API Key');
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${state.apiKey}`;
  const body = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }]
  };
  if (jsonMode) {
    body.generationConfig = { responseMimeType: 'application/json' };
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Erro na API');
  return data.candidates[0].content.parts[0].text;
}

async function logFood() {
  const input = document.getElementById('foodInput');
  const text = input.value.trim();
  if (!text) return;

  const btn = document.getElementById('btnLog');
  btn.disabled = true;
  btn.innerText = '...';

  const currentCal = state.meals.reduce((s, m) => s + m.kcal, 0);
  const sys = `Você é um nutricionista brasileiro linha-dura, direto e adaptado à realidade financeira comum (arroz, feijão, ovo, frango, pão, banana, cuscuz).
  Calcule as calorias e proteínas aproximadas da refeição informada.
  Responda ESTRITAMENTE neste formato JSON:
  {"name": "Resumo curto do alimento", "kcal": numero_inteiro, "prot": numero_inteiro, "cobrança": "Uma frase curta e firme avaliando essa escolha considerando que o usuário já consumiu ${currentCal} de ${state.calGoal} kcal hoje."}`;

  try {
    const raw = await callGemini(text, sys, true);
    const parsed = JSON.parse(raw);
    state.meals.push({ name: parsed.name, kcal: parsed.kcal, prot: parsed.prot });
    document.getElementById('aiFeedback').innerText = `💬 Coach: "${parsed.cobrança}"`;
    input.value = '';
    saveState();
  } catch (e) {
    alert('Erro ao calcular alimento: ' + e.message);
  } finally {
    btn.disabled = false;
    btn.innerText = 'Lançar';
  }
}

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
  const sys = `Você é um treinador e nutricionista brasileiro MUITO firme nas cobranças, sem vitimismo e 100% adaptado à realidade de quem tem orçamento apertado.
  Nunca recomende alimentos caros (salmão, aspargos, whey importado, castanhas caras) a menos que o usuário peça. Foque em comida de verdade acessível: ovo, peito de frango, moela, fígado, sardinha, arroz, feijão, batata, banana, aveia, leite, iogurte natural.
  Contexto atual do usuário hoje: consumiu ${totalCal} kcal de uma meta de ${state.calGoal} kcal, e ${totalProt}g de proteína de uma meta de ${state.protGoal}g.
  Seja direto, motivador na base da disciplina e dê respostas curtas e práticas.`;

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

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

render();
