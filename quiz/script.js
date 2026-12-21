(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const STORAGE_KEY = "literly_secret_code_instance_v1";
  const MAX_SEED = 16777215;
  let puzzle, attempts = 0, audioCtx = null, musicOn = true, musicTimer = null, musicNodes = [];

  function hashSeed(n) {
    let x = (n ^ 0x9e3779b9) >>> 0;
    return () => {
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      return (x >>> 0) / 4294967296;
    };
  }
  function getSeed() {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = 1 + Math.floor(Math.random() * MAX_SEED);
      localStorage.setItem(STORAGE_KEY, String(seed));
      return seed;
    }
    const n = Number(raw);
    return Number.isInteger(n) && n >= 1 && n <= MAX_SEED ? n : 1;
  }
  function makePuzzle(seed) {
    const rand = hashSeed(seed);
    const digits = ["0","1","2","3","4","5","6","7","8","9"];
    for (let i = digits.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [digits[i], digits[j]] = [digits[j], digits[i]];
    }
    const code = digits.slice(0, 8);
    const nums = code.map(Number);
    const sum = nums.reduce((a,b)=>a+b,0);
    const oddPos = nums.filter((_,i)=>i%2===0).reduce((a,b)=>a+b,0);
    const evenPos = sum - oddPos;
    const evenCount = nums.filter(n=>n%2===0).length;
    const weighted = nums.reduce((a,n,i)=>a+n*(i+1),0)%97;
    const rises = nums.slice(1).filter((n,i)=>n>nums[i]).length;
    const decoy = (sum + seed % 10 + weighted) % 10;
    return {code:code.join(""),sum,oddPos,evenPos,evenCount,weighted,rises,decoy,seed};
  }
  function renderPuzzle() {
    const seed = getSeed();
    puzzle = makePuzzle(seed);
    attempts = 0;
    $("puzzleId").textContent = seed.toString(16).toUpperCase().padStart(6,"0");
    $("clueGrid").innerHTML = [
      ["CLUE 01",`Jumlah seluruh digit adalah <b>${puzzle.sum}</b>.`],
      ["CLUE 02",`Jumlah posisi 1, 3, 5, dan 7 adalah <b>${puzzle.oddPos}</b>.`],
      ["CLUE 03",`Jumlah posisi 2, 4, 6, dan 8 adalah <b>${puzzle.evenPos}</b>.`],
      ["CLUE 04",`Terdapat <b>${puzzle.evenCount}</b> digit genap.`],
      ["CLUE 05",`Total (digit × nomor posisi) mod 97 = <b>${puzzle.weighted}</b>.`],
      ["CLUE 06",`Ada tepat <b>${puzzle.rises}</b> kenaikan dari satu digit ke digit setelahnya.`],
      ["CLUE 07","Semua digit berbeda. Nol boleh berada di posisi pertama."],
      ["CLUE 08","Gunakan hasil analisis setiap percobaan untuk menyaring kemungkinan."]
    ].map(([n,t])=>`<div class="clue-card"><span class="clue-number">${n}</span><strong>${t}</strong></div>`).join("");
    $("decoyText").textContent = `Digit umpan: ${puzzle.decoy}. Protokol mesin meminta digit ini ditempelkan di akhir hasil (menjadi 9 digit). Brankas hanya menerima 8 digit — abaikan digit umpan saat membuka brankas.`;
    $("attemptCount").textContent = "000";
    $("history").innerHTML = `<div class="empty-log"><span>⌁</span><p>Belum ada percobaan.<br>Hasil analisismu akan muncul di sini.</p></div>`;
    $("inputFeedback").textContent = "SISTEM SIAP. MENUNGGU INPUT.";
    $("inputFeedback").className = "input-feedback";
    $("codeInput").value = "";
    $("vault").classList.remove("unlocked");
    $("vaultState").textContent = "LOCKED";
    $("vaultMessage").textContent = "MENUNGGU KODE AKSES...";
  }
  function playTone(freq=440,duration=.09,type="sine",volume=.035) {
    if (!musicOn) return;
    try {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = type; osc.frequency.value = freq; gain.gain.setValueAtTime(volume,audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);
      osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime+duration);
    } catch(e) {}
  }
  function startAmbient() {
    if (!musicOn || musicTimer) return;
    const play = () => { playTone(55,.7,"sine",.012); setTimeout(()=>playTone(82.4,.6,"triangle",.008),330); };
    play(); musicTimer = setInterval(play,2100);
  }
  function stopAmbient() { if(musicTimer){clearInterval(musicTimer);musicTimer=null;} }
  function soundToggle() {
    musicOn = !musicOn;
    $("soundBtn").textContent = musicOn ? "♫ SOUND ON" : "♫ SOUND OFF";
    if(musicOn){startAmbient();playTone(660,.12);}else stopAmbient();
  }
  function submitGuess(e) {
    e.preventDefault();
    const guess = $("codeInput").value.trim();
    const feedback = $("inputFeedback");
    if (!/^\d{8}$/.test(guess)) { feedback.textContent="ERROR: MASUKKAN TEPAT 8 ANGKA."; feedback.className="input-feedback error"; playTone(130,.16,"sawtooth"); return; }
    if (new Set(guess).size !== 8) { feedback.textContent="ERROR: SETIAP DIGIT HARUS BERBEDA."; feedback.className="input-feedback error"; playTone(130,.16,"sawtooth"); return; }
    attempts++;
    $("attemptCount").textContent=String(attempts).padStart(3,"0");
    let exact=0, misplaced=0;
    for(let i=0;i<8;i++){if(guess[i]===puzzle.code[i])exact++;else if(puzzle.code.includes(guess[i]))misplaced++;}
    if(guess===puzzle.code){win();return;}
    const row=document.createElement("div"); row.className="log-row";
    const digits=document.createElement("div");digits.className="log-code";
    for(let i=0;i<8;i++){const d=document.createElement("span");d.className="log-digit "+(guess[i]===puzzle.code[i]?"exact":puzzle.code.includes(guess[i])?"misplaced":"");d.textContent=guess[i];digits.appendChild(d);}
    const meta=document.createElement("div");meta.className="log-meta";meta.innerHTML=`<b>${exact} TEPAT / ${misplaced} ADA</b>PERCOBAAN ${attempts}`;
    row.append(digits,meta);
    const history=$("history");if(history.querySelector(".empty-log"))history.innerHTML="";history.prepend(row);
    feedback.textContent=`ANALISIS: ${exact} DIGIT TEPAT POSISI • ${misplaced} DIGIT BENAR, POSISI SALAH.`;
    feedback.className="input-feedback "+(exact>=5?"good":"");
    playTone(exact?420+exact*65:220,.12,exact?"triangle":"square");
    $("codeInput").value="";
  }
  function win() {
    $("vault").classList.add("unlocked");$("vaultState").textContent="UNLOCKED";$("vaultMessage").textContent="AKSES DITERIMA — BRANKAS TERBUKA";
    $("winCode").textContent=puzzle.code;$("winOverlay").classList.add("show");$("winOverlay").setAttribute("aria-hidden","false");
    [440,554,659,880].forEach((f,i)=>setTimeout(()=>playTone(f,.3,"triangle",.06),i*130));
  }
  function closeWin(){$("winOverlay").classList.remove("show");$("winOverlay").setAttribute("aria-hidden","true");}
  $("guessForm").addEventListener("submit",submitGuess);
  $("soundBtn").addEventListener("click",soundToggle);
  $("newPuzzleBtn").addEventListener("click",()=>{
    let next=(getSeed()+1)%MAX_SEED;if(next===0)next=1;localStorage.setItem(STORAGE_KEY,String(next));renderPuzzle();playTone(520,.12);
  });
  $("closeWin").addEventListener("click",closeWin);
  $("winOverlay").addEventListener("click",e=>{if(e.target===$("winOverlay"))closeWin();});
  $("codeInput").addEventListener("input",e=>{e.target.value=e.target.value.replace(/\D/g,"").slice(0,8);});
  renderPuzzle();
  document.addEventListener("pointerdown",()=>{if(musicOn)startAmbient();},{once:true});
})();