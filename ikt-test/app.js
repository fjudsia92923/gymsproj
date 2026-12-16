const SIZE = 20;
const LETTERS = ["А", "Б", "В", "Г", "Д"];
const bank = window.QUESTIONS;

const tests = [];
for (let i = 0; i < bank.length; i += SIZE) {
  tests.push({
    n: tests.length + 1,
    from: i,
    count: Math.min(SIZE, bank.length - i),
  });
}

const scores = JSON.parse(localStorage.getItem("ikt-2026-scores") || "{}");

const state = {
  view: "home",
  test: 0,
  step: 0,
  seed: 1,
  orders: [],
  picks: [],
};

const app = document.getElementById("app");
const note = document.getElementById("top-note");

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleIndexes(len, rng) {
  const arr = Array.from({ length: len }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function startTest(index) {
  const test = tests[index];
  const rng = mulberry32((Date.now() ^ (index + 1) * 997) >>> 0);
  state.view = "quiz";
  state.test = index;
  state.step = 0;
  state.seed = 1;
  state.orders = [];
  state.picks = Array(test.count).fill(null);
  for (let i = 0; i < test.count; i++) {
    const q = bank[test.from + i];
    state.orders.push(shuffleIndexes(q.options.length, rng));
  }
  render();
}

function currentTest() {
  return tests[state.test];
}

function answeredCount() {
  return state.picks.filter((p) => p !== null).length;
}

function finish() {
  const test = currentTest();
  let correct = 0;
  for (let i = 0; i < test.count; i++) {
    const q = bank[test.from + i];
    const chosen = state.picks[i];
    if (chosen !== null && state.orders[i][chosen] === q.answer) correct += 1;
  }
  scores[test.n] = { correct, total: test.count, at: Date.now() };
  localStorage.setItem("ikt-2026-scores", JSON.stringify(scores));
  state.view = "result";
  state.result = { correct, total: test.count };
  render();
}

function render() {
  if (state.view === "home") renderHome();
  else if (state.view === "quiz") renderQuiz();
  else renderResult();
}

function renderHome() {
  note.textContent = `${bank.length} вопросов в файле. Состав каждого теста фиксирован: следующие 20 по порядку документа.`;
  const cards = tests
    .map((test) => {
      const saved = scores[test.n];
      const range = `${test.from + 1}–${test.from + test.count}`;
      const pill = saved
        ? `<span class="score-pill">прошлый результат ${saved.correct} из ${saved.total}</span>`
        : "";
      return `<button class="card" data-test="${test.n - 1}">
        <b>Тест ${test.n}</b>
        <span>Вопросы ${range} из файла · ${test.count} заданий</span>
        ${pill}
      </button>`;
    })
    .join("");
  app.innerHTML = `
    <p class="lead">Ответы берутся строго из документа: текст вопроса и все пять вариантов без замен. Внутри вопроса варианты перемешаны, чтобы верный ответ не стоял всегда первым. Сам набор из 20 вопросов не перемешивается и не подменяется.</p>
    <div class="grid">${cards}</div>`;
  app.querySelectorAll("[data-test]").forEach((btn) => {
    btn.addEventListener("click", () => startTest(Number(btn.dataset.test)));
  });
}

function renderQuiz() {
  const test = currentTest();
  const q = bank[test.from + state.step];
  const order = state.orders[state.step];
  const pick = state.picks[state.step];
  note.textContent = `Тест ${test.n} · вопросы ${test.from + 1}–${test.from + test.count} файла`;
  const options = order
    .map((optIndex, viewIndex) => {
      const on = pick === viewIndex ? " on" : "";
      return `<button class="opt${on}" data-opt="${viewIndex}">
        <span class="letter">${LETTERS[viewIndex]}</span>
        <span>${escapeHtml(q.options[optIndex])}</span>
      </button>`;
    })
    .join("");
  const map = state.picks
    .map((p, i) => {
      const cls = [i === state.step ? "here" : "", p !== null ? "filled" : ""]
        .filter(Boolean)
        .join(" ");
      return `<button class="${cls}" data-step="${i}">${i + 1}</button>`;
    })
    .join("");
  const last = state.step === test.count - 1;
  app.innerHTML = `
    <div class="quiz-head">
      <button class="quiet" id="back-home">К списку тестов</button>
      <span>${answeredCount()} из ${test.count} с ответом</span>
    </div>
    <div class="progress"><i style="width:${((state.step + 1) / test.count) * 100}%"></i></div>
    <p class="q-num">Вопрос ${state.step + 1} из ${test.count} · в файле №${test.from + state.step + 1}</p>
    <h2 class="question">${escapeHtml(q.q)}</h2>
    <div class="options">${options}</div>
    <div class="nav">
      <button class="btn ghost" id="prev" ${state.step === 0 ? "disabled" : ""}>Назад</button>
      ${
        last
          ? `<button class="btn primary" id="done">Завершить тест</button>`
          : `<button class="btn primary" id="next">Дальше</button>`
      }
    </div>
    <div class="map">${map}</div>`;

  document.getElementById("back-home").onclick = () => {
    state.view = "home";
    render();
  };
  app.querySelectorAll("[data-opt]").forEach((btn) => {
    btn.onclick = () => {
      state.picks[state.step] = Number(btn.dataset.opt);
      render();
    };
  });
  const prev = document.getElementById("prev");
  if (prev) prev.onclick = () => { state.step -= 1; render(); };
  const next = document.getElementById("next");
  if (next) next.onclick = () => { state.step += 1; render(); };
  const done = document.getElementById("done");
  if (done) done.onclick = finish;
  app.querySelectorAll("[data-step]").forEach((btn) => {
    btn.onclick = () => {
      state.step = Number(btn.dataset.step);
      render();
    };
  });
}

function renderResult() {
  const test = currentTest();
  const { correct, total } = state.result;
  const pct = Math.round((correct / total) * 100);
  note.textContent = `Тест ${test.n} завершён`;
  const rows = [];
  for (let i = 0; i < test.count; i++) {
    const q = bank[test.from + i];
    const chosen = state.picks[i];
    const chosenSource = chosen === null ? null : state.orders[i][chosen];
    const ok = chosenSource === q.answer;
    const yours = chosenSource === null ? "нет ответа" : q.options[chosenSource];
    rows.push(`<article class="rev ${ok ? "ok" : "bad"}">
      <p class="tag">${ok ? "верно" : "ошибка"} · вопрос ${i + 1}</p>
      <p>${escapeHtml(q.q)}</p>
      <p class="line">Ваш ответ: ${escapeHtml(yours)}</p>
      ${ok ? "" : `<p class="line">Верный ответ: ${escapeHtml(q.options[q.answer])}</p>`}
    </article>`);
  }
  const next = state.test < tests.length - 1;
  app.innerHTML = `
    <p class="result-score">${correct}<small> / ${total}</small></p>
    <p class="verdict">${pct}% · тест ${test.n}, вопросы ${test.from + 1}–${test.from + test.count} файла</p>
    <div class="actions">
      <button class="btn primary" id="retry">Пройти этот тест снова</button>
      ${next ? `<button class="btn ghost" id="next-test">Следующий тест</button>` : ""}
      <button class="btn ghost" id="home">Все тесты</button>
    </div>
    <div class="review">${rows.join("")}</div>`;
  document.getElementById("retry").onclick = () => startTest(state.test);
  document.getElementById("home").onclick = () => { state.view = "home"; render(); };
  const nxt = document.getElementById("next-test");
  if (nxt) nxt.onclick = () => startTest(state.test + 1);
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

document.addEventListener("keydown", (event) => {
  if (state.view !== "quiz") return;
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  const test = currentTest();
  if (event.key === "ArrowRight" && state.step < test.count - 1) {
    state.step += 1;
    render();
  } else if (event.key === "ArrowLeft" && state.step > 0) {
    state.step -= 1;
    render();
  } else if (/^[1-5]$/.test(event.key)) {
    const viewIndex = Number(event.key) - 1;
    if (viewIndex < state.orders[state.step].length) {
      state.picks[state.step] = viewIndex;
      render();
    }
  }
});

render();
