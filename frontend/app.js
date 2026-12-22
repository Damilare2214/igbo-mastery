/* Igbo Mastery classroom: a single-page app with no build step and no accounts.
 * Lessons, quizzes and practice come from the API; progress, flashcard scheduling and the
 * certificate live in this browser (localStorage).
 */
const API_BASE = (location.hostname === "localhost" || location.hostname === "127.0.0.1" ||
                  location.hostname.endsWith(".e2b.app"))
  ? ""
  : "https://igbo-mastery-api.onrender.com";

const PROGRESS_KEY = "igbo_progress", SRS_KEY = "igbo_srs", CERT_KEY = "igbo_cert", PASS = 70;
["igbo_mastery_token", "igbo_mastery_user"].forEach(k => localStorage.removeItem(k));   // old logins are no longer used

const state = {
  content: null,
  progress: Object.assign({ completed: [], quizzes: {} }, JSON.parse(localStorage.getItem(PROGRESS_KEY) || "{}")),
  srs: JSON.parse(localStorage.getItem(SRS_KEY) || "{}"),   // cardId -> {box, due}
  deck: null,
  quizPicks: {},
  quizResults: {},
  fcQueue: [],
  fcIndex: 0,
  fcFlipped: false,
  fluencyTab: "dialogues",
};
const saveProgress = () => localStorage.setItem(PROGRESS_KEY, JSON.stringify(state.progress));
const saveSrs = () => localStorage.setItem(SRS_KEY, JSON.stringify(state.srs));

/* ---------------- helpers ---------------- */
const $app = document.getElementById("app");

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

async function api(path, opts = {}) {
  const headers = Object.assign({}, opts.headers || {});
  if (opts.body) headers["Content-Type"] = "application/json";
  const res = await fetch(API_BASE + path, { method: opts.method || "GET", headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  let data = null;
  try { data = await res.json(); } catch (e) { /* non-JSON */ }
  return { ok: res.ok, status: res.status, data };
}

let toastTimer = null;
function toast(msg, ms = 4200) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function setActiveNav() {
  const route = (location.hash || "#/learn").split("?")[0];
  document.querySelectorAll(".main-nav a").forEach(a => {
    const target = a.getAttribute("href").split("?")[0];
    a.classList.toggle("active", route === target || route.startsWith(target + "/") || (target === "#/learn" && (route === "#/" || route.startsWith("#/lesson") || route.startsWith("#/quiz"))));
  });
}

const passed = q => q && q.total > 0 && q.score * 100 >= q.total * PASS;
function progressStats() {
  if (!state.content) return null;
  const lessons = state.content.lessons, quizzes = state.content.quizzes;
  const doneLessons = lessons.filter(l => state.progress.completed.includes(l.id)).length;
  const passedQuizzes = quizzes.filter(q => passed(state.progress.quizzes[q.id])).length;
  const total = lessons.length + quizzes.length, done = doneLessons + passedQuizzes;
  return { done, total, doneLessons, passedQuizzes, lessons: lessons.length, quizzes: quizzes.length, pct: total ? Math.round(done * 100 / total) : 0 };
}
function progressBarHTML() {
  const s = progressStats();
  if (!s) return "";
  return `<div class="progress-track"><div class="progress-fill" style="width:${s.pct}%"></div></div>
    <div class="progress-label">${s.doneLessons} of ${s.lessons} lessons, ${s.passedQuizzes} of ${s.quizzes} quizzes passed. Saved in this browser.</div>`;
}

/* ---------------- pages ---------------- */
async function pageLearn() {
  if (!state.content) await loadContent();
  return `<section class="section">
    <div class="learn-layout">
      <aside class="lesson-side">
        <h3>Your progress</h3>
        ${progressBarHTML()}
        <div class="mt-16" id="lesson-list">${lessonListHTML()}</div>
      </aside>
      <div id="lesson-main">
        <h2>Start with lesson 1</h2>
        <p class="muted">“${esc(state.content.lessons[0].title)}” takes about ${state.content.lessons[0].minutes} minutes. Lessons you mark as finished are ticked in the list.</p>
        <a class="btn btn-primary" href="#/lesson/${state.content.lessons[0].id}">Open lesson 1</a>
      </div>
    </div>
  </section>`;
}

function lessonListHTML() {
  const groups = [{ tier: "free", label: "Foundation" }, { tier: "survival", label: "Survival Igbo" }];
  let html = "";
  for (const grp of groups) {
    const lessons = state.content.lessons.filter(l => l.tier === grp.tier);
    if (!lessons.length) continue;
    html += `<div class="eyebrow mt-16">${esc(grp.label)}</div>`;
    for (const l of lessons) {
      const done = state.progress.completed.includes(l.id);
      html += `<a class="lesson-item ${done ? "done" : ""}" href="#/lesson/${l.id}"><span class="tick" aria-label="${done ? "finished" : "not finished"}">${done ? "✓" : ""}</span><span>${esc(l.title)}</span></a>`;
    }
  }
  return html;
}

async function pageLesson(id) {
  if (!state.content) await loadContent();
  const lesson = state.content.lessons.find(l => l.id === id);
  if (!lesson) return `<section class="section"><p class="alert alert-warn">Lesson not found. <a href="#/learn">Back to lessons</a></p></section>`;
  const done = state.progress.completed.includes(id);
  const quizzes = state.content.quizzes.filter(q => q.lesson === id);
  const idx = state.content.lessons.findIndex(l => l.id === id);
  const next = state.content.lessons[idx + 1];
  let html = `<section class="section lesson">
    <a class="back" href="#/learn">All lessons</a>
    <p class="eyebrow mt-16">${esc(lesson.tier === "free" ? "Foundation" : "Survival Igbo")} · about ${lesson.minutes} minutes${done ? " · finished" : ""}</p>
    <h1>${esc(lesson.title)}</h1>`;
  html += lesson.blocks.map(renderBlock).join("");
  if (quizzes.length) {
    html += `<div class="callout"><div class="callout-title">Quiz</div>
      <p>Check what you just learned. You need ${PASS}% to pass.</p>
      <a class="btn btn-primary" href="#/quiz/${quizzes[0].id}">Take the quiz</a></div>`;
  }
  html += `<div class="mt-24 row">
      ${done ? `<span class="muted">You finished this lesson.</span>` : `<button class="btn btn-primary" id="mark-done" data-lesson="${id}">Mark lesson as finished</button>`}
      ${next ? `<a class="btn btn-outline" href="#/lesson/${next.id}">Next: ${esc(next.title)}</a>` : ""}
    </div></section>`;
  return html;
}

function renderBlock(b) {
  switch (b.type) {
    case "p": return `<div class="lesson-block"><p>${esc(b.text)}</p></div>`;
    case "h3": return `<div class="lesson-block"><h3>${esc(b.text)}</h3></div>`;
    case "callout": return `<div class="callout"><div class="callout-title">${esc(b.title)}</div><p style="margin:0">${esc(b.text)}</p></div>`;
    case "letters": return `<div class="lesson-block"><div class="letters-grid">` +
      b.items.map(i => `<div class="letter-cell"><div class="ltr">${esc(i.letter)}</div><div class="guide">${esc(i.guide)}</div></div>`).join("") + `</div></div>`;
    case "digraphs": return `<div class="lesson-block"><table class="data-table"><tr><th>Letters</th><th>Sound</th><th>Example</th></tr>` +
      b.items.map(i => `<tr><td><strong>${esc(i.letters)}</strong></td><td>${esc(i.guide)}</td><td>${esc(i.example)}</td></tr>`).join("") + `</table></div>`;
    case "dotted": return `<div class="lesson-block">` + b.items.map(d =>
      `<div class="dotted-card"><div class="big">${esc(d.letter)}</div>
        <p class="muted" style="margin:6px 0 0">${esc(d.guide)}</p>
        <div class="words">${d.words.map(w => `<span class="chip">${esc(w.word)}: ${esc(w.meaning)}</span>`).join("")}</div></div>`).join("") + `</div>`;
    case "tones": return `<div class="lesson-block"><div class="tones-grid">` + b.items.map(t =>
      `<div class="tone-item"><div class="word">${esc(t.word)}</div><div class="pattern">${esc(t.pattern)}</div><div class="meaning">${esc(t.meaning)}</div></div>`).join("") + `</div></div>`;
    case "table": return `<div class="lesson-block"><table class="data-table"><tr>${b.head.map(h => `<th>${esc(h)}</th>`).join("")}</tr>` +
      b.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("") + `</table></div>`;
    case "words": return `<div class="lesson-block"><div class="words-grid">` +
      b.items.map(w => `<div class="word-cell"><div class="w">${esc(w.word)}</div><div class="m">${esc(w.meaning)}</div></div>`).join("") + `</div></div>`;
    default: return "";
  }
}

async function pageQuiz(id) {
  if (!state.content) await loadContent();
  const meta = state.content.quizzes.find(q => q.id === id);
  if (!meta) return `<section class="section"><p class="alert alert-warn">Quiz not found. <a href="#/learn">Back to lessons</a></p></section>`;
  const res = await api("/api/quiz/" + id);
  const quiz = res.data;
  const picks = state.quizPicks[id] || (state.quizPicks[id] = []);
  const result = state.quizResults[id];
  const best = state.progress.quizzes[id];
  let html = `<section class="section lesson">
    <a class="back" href="#/lesson/${meta.lesson}">Back to the lesson</a>
    <p class="eyebrow mt-16">${esc(meta.tier === "free" ? "Foundation" : "Survival Igbo")} · quiz${best ? ` · best so far ${best.score} of ${best.total}` : ""}</p>
    <h1>${esc(quiz.title)}</h1>`;
  if (result) {
    html += `<p class="score-banner ${result.passed ? "pass" : "fail"} mt-16">
      ${result.passed ? "Passed" : "Not passed yet"}: ${result.score} of ${result.total} correct.
      ${result.passed ? "" : `You need ${PASS}% to pass.`}</p>`;
  }
  html += quiz.questions.map((q, i) => {
    const picked = picks[i];
    const rev = result && result.review[i];
    const opts = q.options.map((o, oi) => {
      let cls = "quiz-opt", disabled = "";
      if (result) {
        disabled = " disabled";
        if (oi === rev.answer) cls += " correct";
        else if (oi === rev.given) cls += " wrong";
      } else if (picked === oi) cls += " picked";
      return `<button class="${cls}" data-q="${i}" data-o="${oi}"${disabled}>${esc(o)}</button>`;
    }).join("");
    const explain = rev ? `<div class="quiz-explain">${esc(rev.explain)}</div>` : "";
    return `<div class="quiz-q"><div class="q-text">${i + 1}. ${esc(q.q)}</div>${opts}${explain}</div>`;
  }).join("");
  html += result
    ? `<div class="row"><a class="btn btn-primary" href="#/lesson/${meta.lesson}">Back to the lesson</a>
        <button class="btn btn-outline" id="retake">Try again</button></div>`
    : `<button class="btn btn-primary" id="submit-quiz" ${picks.filter(p => p != null).length < quiz.questions.length ? "disabled" : ""}>Submit answers</button>
       <p class="form-note">Answer every question to submit.</p>`;
  return html + `</section>`;
}

/* Flashcards: Leitner boxes kept in this browser. Knew it: up one box. Didn't: back to box 0. */
const BOX_DAYS = [0, 1, 2, 4, 8];
const dueCards = () => state.deck.filter(c => !state.srs[c.id] || state.srs[c.id].due <= Date.now()).map(c => Object.assign({ box: (state.srs[c.id] || {}).box || 0 }, c));
async function pageFlashcards() {
  if (!state.deck) { const res = await api("/api/flashcards"); state.deck = (res.data && res.data.cards) || []; }
  state.fcQueue = dueCards(); state.fcIndex = 0; state.fcFlipped = false;
  return `<section class="section">
    <div class="section-head"><p class="eyebrow">Spaced repetition</p><h2>Flashcards</h2>
      <p>All ${state.deck.length} cards. Cards you know come back less often; cards you miss come back sooner. The schedule is kept in this browser.</p></div>
    <div class="fc-scene" id="fc-scene"></div>
  </section>`;
}

function renderFlashcard() {
  const el = document.getElementById("fc-scene");
  if (!el) return;
  const cards = state.fcQueue;
  if (!cards.length) {
    el.innerHTML = `<div class="center"><h3>Nothing due right now</h3>
      <p class="muted">Come back later. Spacing your reviews helps you remember more with less effort.</p>
      <a class="btn btn-outline" href="#/learn">Back to lessons</a></div>`;
    return;
  }
  const card = cards[state.fcIndex];
  const face = state.fcFlipped
    ? `<div class="back">${esc(card.back)}</div><div class="back-sub">${esc(card.front)}</div>`
    : `<div class="front">${esc(card.front)}</div><div class="hint">Tap or press Space to show the answer</div>`;
  el.innerHTML = `
    <div class="fc-stats"><span>Card ${state.fcIndex + 1} of ${cards.length} due</span><span>${esc(card.group)} · box ${card.box} of 4</span></div>
    <div class="fc-card" id="fc-card">${face}</div>
    ${state.fcFlipped
      ? `<div class="fc-actions"><button class="btn btn-outline" id="fc-no">I didn't know it (2)</button><button class="btn btn-primary" id="fc-yes">I knew it (1)</button></div>`
      : `<div class="fc-actions"><button class="btn btn-primary" id="fc-flip">Show answer</button></div>`}
    <div class="key-hint">Keyboard: Space shows the answer, 1 = knew it, 2 = didn't know it</div>`;
  document.getElementById("fc-card").addEventListener("click", () => { if (!state.fcFlipped) { state.fcFlipped = true; renderFlashcard(); } });
  const flip = document.getElementById("fc-flip"); if (flip) flip.addEventListener("click", () => { state.fcFlipped = true; renderFlashcard(); });
  const yes = document.getElementById("fc-yes"), no = document.getElementById("fc-no");
  if (yes) yes.addEventListener("click", () => reviewCard(card.id, true));
  if (no) no.addEventListener("click", () => reviewCard(card.id, false));
}

function reviewCard(cardId, knew) {
  const cur = (state.srs[cardId] || {}).box || 0, box = knew ? Math.min(cur + 1, BOX_DAYS.length - 1) : 0;
  state.srs[cardId] = { box, due: Date.now() + BOX_DAYS[box] * 864e5 };
  saveSrs();
  state.fcFlipped = false;
  state.fcIndex += 1;
  if (state.fcIndex >= state.fcQueue.length) { state.fcQueue = dueCards(); state.fcIndex = 0; }
  renderFlashcard();
}

async function pageFluency() {
  const tab = state.fluencyTab;
  let body = "";
  if (tab === "dialogues") {
    const res = await api("/api/dialogues");
    body = (res.data.dialogues || []).map(d => `
      <article class="dlg"><h3>${esc(d.title)}</h3>
        <p class="muted">${esc(d.scene)}</p>
        ${d.lines.map(l => `<div class="dlg-line"><div class="speaker">${esc(l.speaker)}</div>
          <div><div class="igbo">${esc(l.igbo)}</div><div class="english">${esc(l.english)}</div></div></div>`).join("")}
      </article>`).join("");
  } else if (tab === "proverbs") {
    const res = await api("/api/proverbs");
    body = (res.data.proverbs || []).map(p => `
      <div class="proverb-card"><div class="igbo">${esc(p.igbo)}</div>
        <div class="english">${esc(p.english)}</div>
        <div class="meaning">${esc(p.meaning)}</div></div>`).join("");
  } else {
    const res = await api("/api/writing-practice");
    body = `<p class="muted">Type the Igbo for each prompt. Use the letter pad for the dotted letters ị ọ ụ ṅ and the tone marks.
      Undotted spellings are accepted while you practise, but the dotted spelling is the correct one.</p>` +
      (res.data.items || []).map(w => `
      <div class="wp-item" data-wp="${w.id}">
        <div class="prompt">${esc(w.prompt)}</div>
        <input class="wp-input" type="text" placeholder="Type the Igbo here" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Your answer">
        <div class="letter-pad">${["ị", "ọ", "ụ", "ṅ", "á", "à", "í", "ì", "ó", "ò", "ú", "ù"].map(ch => `<button type="button" data-ch="${ch}">${ch}</button>`).join("")}</div>
        <button class="btn btn-primary btn-small wp-check">Check</button>
        <button class="btn btn-ghost btn-small wp-hint-btn">Hint</button>
        <div class="wp-hint" hidden>${esc(w.hint)}</div>
        <div class="wp-result" hidden></div>
      </div>`).join("");
  }
  return `<section class="section">
    <div class="section-head"><p class="eyebrow">Fluency kit</p><h2>Practice</h2></div>
    <div class="tabs" role="tablist">
      <button data-tab="dialogues" class="${tab === "dialogues" ? "active" : ""}">Dialogues</button>
      <button data-tab="proverbs" class="${tab === "proverbs" ? "active" : ""}">Proverbs (ilu)</button>
      <button data-tab="writing" class="${tab === "writing" ? "active" : ""}">Writing practice</button>
    </div>
    <div id="fluency-body">${body}</div>
  </section>`;
}

/* Certificate: drawn on this device when every lesson is finished and every quiz passed. No code, no account. */
async function pageCertificate() {
  if (!state.content) await loadContent();
  const s = progressStats(), ready = s.doneLessons === s.lessons && s.passedQuizzes === s.quizzes;
  const saved = JSON.parse(localStorage.getItem(CERT_KEY) || "null");
  return `<section class="section lesson">
    <p class="eyebrow">Certificate</p><h1>Certificate of completion</h1>
    <p class="muted">Finish every lesson and pass every quiz, and you can make a certificate for this course. It is drawn on your device and has no verification code. It is not a school, university or government qualification.</p>
    ${progressBarHTML()}
    ${ready ? `<div class="field mt-24"><label for="cert-name">Your full name, as it should appear</label><input id="cert-name" maxlength="80" value="${esc(saved ? saved.name : "")}"></div>
      <button class="btn btn-primary" id="cert-make">Make my certificate</button>
      <canvas id="cert-canvas" width="1600" height="1131" hidden></canvas><p id="cert-actions"></p>`
      : `<p class="mt-16"><a class="btn btn-primary" href="#/learn">Continue the lessons</a></p>`}
  </section>`;
}

function drawCertificate(name) {
  const cv = document.getElementById("cert-canvas"), x = cv.getContext("2d"), W = cv.width, H = cv.height;
  x.fillStyle = "#efe3cc"; x.fillRect(0, 0, W, H);
  x.strokeStyle = "#1c1410"; x.lineWidth = 5; x.strokeRect(60, 60, W - 120, H - 120);
  // uli border: a row of dots and a spiral in two corners
  x.fillStyle = "#1c1410"; for (let i = 0; i < 46; i++) { x.beginPath(); x.arc(100 + i * (W - 200) / 45, 96, 4, 0, 7); x.fill(); x.beginPath(); x.arc(100 + i * (W - 200) / 45, H - 96, 4, 0, 7); x.fill(); }
  x.lineWidth = 4; for (const [cx, cy] of [[190, 230], [W - 190, H - 230]]) { x.beginPath(); for (let t = 0; t <= 1; t += .005) { const a = t * 3.2 * Math.PI * 2, r = 70 * t; t ? x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : x.moveTo(cx, cy); } x.stroke(); }
  x.textAlign = "center"; x.fillStyle = "#1c1410";
  x.font = "600 64px Georgia, serif"; x.fillText("Certificate of Completion", W / 2, 300);
  x.font = "28px Georgia, serif"; x.fillStyle = "#5c4a3c"; x.fillText("Igbo Mastery certifies that", W / 2, 400);
  let size = 78; x.fillStyle = "#1c1410"; x.font = `italic 600 ${size}px Georgia, serif`;
  while (x.measureText(name).width > W - 400 && size > 40) { size -= 4; x.font = `italic 600 ${size}px Georgia, serif`; }
  x.fillText(name, W / 2, 520);
  x.font = "28px Georgia, serif"; x.fillStyle = "#5c4a3c";
  x.fillText("has finished every lesson and passed every quiz of the Igbo Mastery course:", W / 2, 620);
  x.fillText("the tones, the alphabet, the dotted letters ị ọ ụ ṅ, and survival Igbo.", W / 2, 664);
  x.fillText("Date: " + new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }), W / 2, 780);
  x.font = "20px Georgia, serif"; x.fillStyle = "#8a7766"; x.fillText("A certificate of course completion. It is not a school, university or government qualification.", W / 2, 990);
  cv.hidden = false; cv.style.width = "100%";
  document.getElementById("cert-actions").innerHTML = `<a class="btn btn-primary" download="igbo-mastery-certificate.png" href="${cv.toDataURL("image/png")}">Download (PNG)</a>`;
}

/* ---------------- legal ---------------- */
function pageTerms() {
  return `<section class="section legal"><div class="legal-card">
    <h1>Terms of Service</h1>
    <p class="updated">Last updated: 13 December 2026</p>
    <h2>1. What this is</h2>
    <p>Igbo Mastery is an online course that teaches the Igbo language. By using it you agree to these terms.</p>
    <h2>2. No account needed</h2>
    <p>You don't need an account. Your progress and flashcard schedule are saved in your own browser, so clearing your browser data or changing devices starts you again.</p>
    <h2>3. Free for everyone</h2>
    <p>Every part of the course (the Foundation, Survival Igbo and the Fluency Kit) is free. We do not take payments or collect card details.</p>
    <h2>4. Using the content fairly</h2>
    <p>The lessons, quizzes, flashcards, dialogues and proverbs are for your personal learning. Please do not copy and resell them. Sharing what you learn, and encouraging others to learn Igbo, is always welcome.</p>
    <h2>5. The certificate</h2>
    <p>The certificate is made on your device when you finish every lesson and pass every quiz. It records that you completed this course and has no verification code. It is not a school, university or government qualification.</p>
    <h2>6. Changes</h2>
    <p>We may update these terms as the course grows. If we make an important change, we will post the new version here with a new date.</p>
    <h2>7. Contact</h2>
    <p>Questions about these terms? Email <a href="mailto:languageemasteryy@gmail.com">languageemasteryy@gmail.com</a>.</p>
  </div></section>`;
}

function pagePrivacy() {
  return `<section class="section legal"><div class="legal-card">
    <h1>Privacy Policy</h1>
    <p class="updated">Last updated: 13 December 2026</p>
    <h2>What we collect</h2>
    <p>Nothing about you. There are no accounts. Your progress, flashcard schedule and the name on your certificate stay in your own browser and are never sent to us. When you check a quiz or a writing exercise, your answers are sent to our server to be marked and are not stored.</p>
    <h2>Who else sees your data</h2>
    <p>Our hosting providers see normal web traffic, such as IP addresses. Fonts load from Google Fonts. We do not use advertising trackers and we do not sell information.</p>
    <h2>Older accounts</h2>
    <p>If you created an account before accounts were removed, email <a href="mailto:languageemasteryy@gmail.com">languageemasteryy@gmail.com</a> and we will delete it.</p>
    <h2>Children</h2>
    <p>The course is designed to be used by families together. Children should use it with a parent or guardian.</p>
    <h2>Contact</h2>
    <p>Any privacy question: <a href="mailto:languageemasteryy@gmail.com">languageemasteryy@gmail.com</a>.</p>
  </div></section>`;
}

/* ---------------- data loading ---------------- */
async function loadContent() {
  const res = await api("/api/content");
  if (!res.ok || !res.data) throw new Error("content");
  state.content = res.data;
}

/* ---------------- router ---------------- */
async function render() {
  const hash = location.hash || "#/learn";
  const [path, qs] = hash.slice(1).split("?");
  const parts = path.split("/").filter(Boolean);
  setActiveNav();
  let html = "";
  try {
    if (!parts.length || parts[0] === "learn" || parts[0] === "account" || parts[0] === "pricing") html = await pageLearn();
    else if (parts[0] === "lesson") html = await pageLesson(parts[1]);
    else if (parts[0] === "quiz") html = await pageQuiz(parts[1]);
    else if (parts[0] === "flashcards") html = await pageFlashcards();
    else if (parts[0] === "fluency") html = await pageFluency();
    else if (parts[0] === "certificate") html = await pageCertificate();
    else if (parts[0] === "terms") html = pageTerms();
    else if (parts[0] === "privacy") html = pagePrivacy();
    else html = `<section class="section"><p class="alert alert-warn">Page not found. <a href="#/learn">Go to the lessons</a></p></section>`;
  } catch (e) {
    console.error(e);
    html = `<section class="section"><p class="alert alert-warn">This page couldn't load. The server may be waking up, which can take up to a minute on the first visit of the day. <a href="#/learn" onclick="render();return false">Try again</a>.</p></section>`;
  }
  $app.innerHTML = html;
  window.scrollTo(0, 0);
  afterRender(parts);
}

function afterRender(parts) {
  const md = document.getElementById("mark-done");
  if (md) md.addEventListener("click", () => {
    const id = md.getAttribute("data-lesson");
    if (!state.progress.completed.includes(id)) state.progress.completed.push(id);
    saveProgress(); toast("Lesson marked as finished."); render();
  });
  if (parts[0] === "quiz") {
    const quizId = parts[1];
    document.querySelectorAll(".quiz-opt[data-q]").forEach(btn =>
      btn.addEventListener("click", () => {
        if (state.quizResults[quizId]) return;
        const q = +btn.getAttribute("data-q"), o = +btn.getAttribute("data-o");
        const picks = state.quizPicks[quizId] || (state.quizPicks[quizId] = []);
        picks[q] = o;
        document.querySelectorAll(`.quiz-opt[data-q="${q}"]`).forEach(x => x.classList.remove("picked"));
        btn.classList.add("picked");
        const submit = document.getElementById("submit-quiz");
        if (submit) submit.disabled = picks.filter(p => p != null).length < document.querySelectorAll(".quiz-q").length;
      }));
    const submit = document.getElementById("submit-quiz");
    if (submit) submit.addEventListener("click", () => submitQuiz(quizId));
    const retake = document.getElementById("retake");
    if (retake) retake.addEventListener("click", () => { delete state.quizPicks[quizId]; delete state.quizResults[quizId]; render(); });
  }
  if (parts[0] === "flashcards") renderFlashcard();
  document.onkeydown = (e) => {
    if (parts[0] !== "flashcards" || e.target.closest("input,textarea")) return;
    const card = state.fcQueue[state.fcIndex];
    if (e.code === "Space") { e.preventDefault(); if (!state.fcFlipped) { state.fcFlipped = true; renderFlashcard(); } }
    else if (e.key === "1" && state.fcFlipped && card) reviewCard(card.id, true);
    else if (e.key === "2" && state.fcFlipped && card) reviewCard(card.id, false);
  };
  if (parts[0] === "fluency") {
    document.querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => { state.fluencyTab = b.getAttribute("data-tab"); render(); }));
    document.querySelectorAll(".letter-pad button").forEach(b =>
      b.addEventListener("click", () => {
        const input = b.closest(".wp-item").querySelector(".wp-input"), ch = b.getAttribute("data-ch");
        const pos = input.selectionStart || input.value.length;
        input.value = input.value.slice(0, pos) + ch + input.value.slice(pos);
        input.focus(); input.selectionStart = input.selectionEnd = pos + ch.length;
      }));
    document.querySelectorAll(".wp-item").forEach(item => {
      const id = item.getAttribute("data-wp"), input = item.querySelector(".wp-input"), result = item.querySelector(".wp-result"), hint = item.querySelector(".wp-hint");
      item.querySelector(".wp-check").addEventListener("click", async () => {
        if (!input.value.trim()) { input.focus(); return; }
        const res = await api("/api/writing-practice/check", { method: "POST", body: { id, answer: input.value } });
        const d = res.data || {};
        result.hidden = false;
        if (d.correct && d.dotted) { result.className = "wp-result ok"; result.textContent = "Correct. Ọ dị mma."; }
        else if (d.correct) { result.className = "wp-result ok"; result.textContent = d.note || "Right word. Remember the dotted letter."; }
        else { result.className = "wp-result bad"; result.textContent = "Not quite. The answer is " + (d.answer || "unavailable") + "."; }
      });
      item.querySelector(".wp-hint-btn").addEventListener("click", () => { hint.hidden = !hint.hidden; });
    });
  }
  const cm = document.getElementById("cert-make");
  if (cm) cm.addEventListener("click", () => {
    const name = document.getElementById("cert-name").value.trim();
    if (name.length < 2) { toast("Please type your full name."); return; }
    localStorage.setItem(CERT_KEY, JSON.stringify({ name, at: Date.now() }));
    drawCertificate(name);
  });
  const toggle = document.getElementById("nav-toggle");
  if (toggle) toggle.onclick = () => document.getElementById("main-nav").classList.toggle("open");
}

async function submitQuiz(quizId) {
  const res = await api("/api/quiz/submit", { method: "POST", body: { quiz_id: quizId, answers: state.quizPicks[quizId] || [] } });
  const d = res.data || {};
  if (!res.ok) { toast(d.error || "Could not mark the quiz. Please try again."); return; }
  state.quizResults[quizId] = d;
  const prev = state.progress.quizzes[quizId];
  if (!prev || d.score > prev.score) { state.progress.quizzes[quizId] = { score: d.score, total: d.total }; saveProgress(); }
  render();
  toast(d.passed ? `Passed with ${d.score} of ${d.total}. Ọ dị mma.` : `${d.score} of ${d.total}. Review the lesson and try again.`);
}

/* ---------------- boot ---------------- */
document.getElementById("year").textContent = new Date().getFullYear();
render();
window.addEventListener("hashchange", render);
