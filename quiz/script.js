// THE THREE GODS — vanilla JavaScript
// Strategy uses the classic embedded-question form:
// "If I asked you P, would you answer DA?"
// For any non-RANDOM god, DA means P is true and JA means P is false,
// even though the meanings of DA/JA and the god's truthfulness are unknown.

const $ = (id) => document.getElementById(id);
const sections = ["briefing", "game", "final"];
let stage = 0;
let safeGod = null;
let answers = [];
let questionPlan = [];

function showOnly(id) {
  sections.forEach(section => $(section).classList.add("hidden"));
  $(id).classList.remove("hidden");
  $(id).scrollIntoView({ behavior: "smooth", block: "start" });
}

$("beginButton").addEventListener("click", () => showOnly("briefing"));
$("acceptButton").addEventListener("click", startInterrogation);

function startInterrogation() {
  stage = 0;
  safeGod = null;
  answers = [];
  questionPlan = [];
  showOnly("game");
  renderQuestion();
}

function embeddedQuestion(target, proposition) {
  return `“Jika aku bertanya kepadamu ‘${proposition}’, apakah kamu akan menjawab DA?”`;
}

function renderQuestion() {
  let target, proposition, display;

  if (stage === 0) {
    target = "A";
    proposition = "Apakah Dewa B adalah RANDOM?";
    display = embeddedQuestion("A", proposition);
    $("helperText").textContent = "Pertanyaan pertama: tanyakan kalimat ini kepada Dewa A.";
  } else if (stage === 1) {
    // If Q1 answer is DA, C is guaranteed non-random; otherwise B is.
    safeGod = answers[0] === "DA" ? "C" : "B";
    target = safeGod;
    proposition = "Apakah Dewa A adalah RANDOM?";
    display = embeddedQuestion(target, proposition);
    $("helperText").textContent = `Tanyakan kepada Dewa ${target}. Dia dijamin bukan RANDOM berdasarkan jawaban pertama.`;
  } else {
    target = safeGod;
    if (answers[1] === "DA") {
      proposition = `Apakah kamu adalah TRUE?`;
      display = embeddedQuestion(target, proposition);
      $("helperText").textContent = `Dewa A sudah teridentifikasi sebagai RANDOM. Tanyakan ini kepada Dewa ${target}.`;
    } else {
      proposition = "Apakah Dewa A adalah TRUE?";
      display = embeddedQuestion(target, proposition);
      $("helperText").textContent = `Dewa A bukan RANDOM. Tanyakan ini kepada Dewa ${target}.`;
    }
  }

  questionPlan[stage] = { target, proposition, display };
  $("stepNumber").textContent = String(stage + 1).padStart(2, "0");
  $("questionKicker").textContent = `QUESTION 0${stage + 1}`;
  $("targetName").textContent = `DEWA ${target}`;
  $("questionText").textContent = display;
  $("progressFill").style.width = `${(stage / 3) * 100}%`;
  document.querySelectorAll(".answer-button").forEach(button => {
    button.onclick = () => recordAnswer(button.dataset.answer);
  });
}

function recordAnswer(answer) {
  answers[stage] = answer;
  updateHistory();
  stage++;
  if (stage < 3) {
    renderQuestion();
  } else {
    $("progressFill").style.width = "100%";
    showOnly("final");
  }
}

function updateHistory() {
  const list = $("historyList");
  list.innerHTML = "";
  answers.forEach((answer, index) => {
    const item = document.createElement("li");
    item.textContent = `Pertanyaan ${index + 1} kepada Dewa ${questionPlan[index].target}: jawaban ${answer}.`;
    list.appendChild(item);
  });
}

function deriveIdentity() {
  // Q1: if DA, B may be RANDOM or A may be RANDOM; C is guaranteed non-random.
  //      if JA, B is guaranteed non-random.
  // Q2 to safeGod asks whether A is RANDOM.
  // Q2 DA => A is RANDOM. Q3 asks safeGod whether safeGod is TRUE.
  // Q2 JA => A is not RANDOM. Q3 asks whether A is TRUE.
  const identity = {};
  const X = safeGod;
  // Q2 DA: A=RANDOM, Q3 tells X's identity.
  if (answers[1] === "DA") {
    identity.A = "RANDOM";
    identity[X] = answers[2] === "DA" ? "TRUE" : "FALSE";
    const other = ["A", "B", "C"].find(g => g !== "A" && g !== X);
    identity[other] = identity[X] === "TRUE" ? "FALSE" : "TRUE";
  } else {
    // A is non-random; Q3 says whether A is TRUE.
    identity.A = answers[2] === "DA" ? "TRUE" : "FALSE";
    identity[X] = identity.A === "TRUE" ? "FALSE" : "TRUE";
    const other = ["A", "B", "C"].find(g => g !== "A" && g !== X);
    identity[other] = "RANDOM";
  }
  return identity;
}

function submitAnswer() {
  const name = $("playerName")?.value?.trim() || "Peserta";
  const guesses = {
    A: $("guessA").value,
    B: $("guessB").value,
    C: $("guessC").value
  };
  const proof = $("proof").value.trim();
  const result = $("result");

  if (!guesses.A || !guesses.B || !guesses.C || !proof) {
    showResult("DATA BELUM LENGKAP", "Lengkapi identitas ketiga dewa dan tuliskan pembuktian logikamu terlebih dahulu.", false);
    return;
  }
  if (new Set(Object.values(guesses)).size !== 3) {
    showResult("IDENTITAS TIDAK VALID", "Setiap dewa harus memiliki identitas yang berbeda: TRUE, FALSE, dan RANDOM.", false);
    return;
  }

  const correct = deriveIdentity();
  const passed = ["A", "B", "C"].every(god => guesses[god] === correct[god]);

  if (passed) {
    showResult("CHALLENGE SOLVED", `Selamat, ${escapeHTML(name)}. Kesimpulan identitasmu benar. Kamu berhasil melewati tantangan Three Gods.`, true);
  } else {
    showResult("NOT QUITE.", "Kesimpulanmu belum tepat. Periksa kembali hubungan antara jawaban DA/JA dan strategi pertanyaanmu. Kunci jawaban tidak akan ditampilkan.", false);
  }
}

function showResult(title, message, success) {
  const result = $("result");
  result.classList.remove("hidden");
  result.innerHTML = `<h3>${title}</h3><p>${message}</p>`;
  if (success) {
    const link = document.createElement("a");
    link.href = "https://wa.me/6281234567/?text=aku+menang";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "UNLOCK WHATSAPP ↗";
    result.appendChild(link);
  }
  result.scrollIntoView({ behavior: "smooth", block: "center" });
}

function escapeHTML(value) {
  return value.replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

// Subtle star field
for (let i = 0; i < 75; i++) {
  const star = document.createElement("i");
  star.className = "star";
  star.style.left = `${Math.random() * 100}%`;
  star.style.top = `${Math.random() * 100}%`;
  star.style.animationDelay = `${Math.random() * 3}s`;
  $("stars").appendChild(star);
}
