(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const STORAGE_KEY = "literly_secret_code_instance_v2";
  const MAX_SEED = 16777215;
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const DIGITS = "01234";
  const POOL = LETTERS + DIGITS;
  const VOWELS = "AEIOU";
  let puzzle, attempts = 0, audioCtx = null, audioReady = false, shieldTimer = null;

  function hashSeed(n) {
    let x = (n ^ 0x9e3779b9) >>> 0;
    return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
  }
  function getSeed() {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) { const seed = 1 + Math.floor(Math.random() * MAX_SEED); localStorage.setItem(STORAGE_KEY, String(seed)); return seed; }
    const n = Number(raw);
    return Number.isInteger(n) && n >= 1 && n <= MAX_SEED ? n : 1;
  }
  function shuffle(arr, rand) {
    for (let i=arr.length-1;i>0;i--) { const j=Math.floor(rand()*(i+1)); [arr[i],arr[j]]=[arr[j],arr[i]]; }
    return arr;
  }
  function rank(ch) { return ch >= "A" && ch <= "Z" ? ch.charCodeAt(0)-64 : 27+Number(ch); }
  function makePuzzle(seed) {
    const rand=hashSeed(seed);
    const letters=shuffle(LETTERS.split(""),rand).slice(0,11);
    const digits=shuffle(DIGITS.split(""),rand);
    const code=shuffle([...letters,...digits],rand).join("");
    const chars=[...code], digitSum=chars.filter(c=>DIGITS.includes(c)).reduce((s,c)=>s+Number(c),0);
    const vowels=chars.filter(c=>VOWELS.includes(c)).length;
    const lowLetters=chars.filter(c=>LETTERS.includes(c)&&c<="M").length;
    const weighted=chars.reduce((s,c,i)=>s+rank(c)*(i+1),0)%997;
    const rises=chars.slice(1).filter((c,i)=>rank(c)>rank(chars[i])).length;
    const digitPositions=chars.map((c,i)=>DIGITS.includes(c)?i+1:0).filter(Boolean);
    const digitPosSum=digitPositions.reduce((a,b)=>a+b,0);
    const firstHalfLetters=chars.slice(0,8).filter(c=>LETTERS.includes(c)).length;
    return {code,digitSum,vowels,lowLetters,weighted,rises,digitPosSum,firstHalfLetters,seed};
  }
  function renderPuzzle() {
    puzzle=makePuzzle(getSeed()); attempts=0;
    $("puzzleId").textContent=puzzle.seed.toString(16).toUpperCase().padStart(6,"0");
    const clues=[
      ["CLUE 01",`Kode terdiri dari <b>16 karakter unik</b>: 11 huruf dan 5 angka.`],
      ["CLUE 02",`Jumlah seluruh angka dalam kode adalah <b>${puzzle.digitSum}</b>.`],
      ["CLUE 03",`Terdapat tepat <b>${puzzle.vowels}</b> huruf vokal (A, E, I, O, U).`],
      ["CLUE 04",`Ada <b>${puzzle.lowLetters}</b> huruf dari rentang A sampai M.`],
      ["CLUE 05",`Nilai checksum posisi (nilai karakter × posisi) mod 997 adalah <b>${puzzle.weighted}</b>.`],
      ["CLUE 06",`Ada tepat <b>${puzzle.rises}</b> kenaikan nilai karakter dari kiri ke kanan.`],
      ["CLUE 07",`Jumlah posisi yang ditempati angka adalah <b>${puzzle.digitPosSum}</b>.`],
      ["CLUE 08",`Di 8 posisi pertama terdapat <b>${puzzle.firstHalfLetters}</b> huruf.`]
    ];
    $("clueGrid").innerHTML=clues.map(([n,t])=>`<div class="clue-card"><span class="clue-number">${n}</span><strong>${t}</strong></div>`).join("");
    $("decoyText").textContent="SINYAL PALSU TERDETEKSI: satu petunjuk visual sengaja dibuat untuk mengalihkan perhatian. Abaikan instruksi yang meminta menambahkan karakter ke-17.";
    $("attemptCount").textContent="000"; $("remainingCount").textContent="8 KESEMPATAN TERSISA";
    $("history").innerHTML='<div class="empty-log"><span>⌁</span><p>Belum ada percobaan.<br>Setiap analisis akan tercatat di sini.</p></div>';
    $("inputFeedback").textContent="SISTEM SIAP. MASUKKAN 16 KARAKTER.";
    $("inputFeedback").className="input-feedback"; $("codeInput").value="";paint();
    $("codeInput").disabled=false; document.querySelector(".submit-btn").disabled=false;
    $("vault").classList.remove("unlocked","shaking"); $("vaultState").textContent="LOCKED";
    $("vaultMessage").textContent="MENUNGGU KODE AKSES...";
  }
  let muted = localStorage.getItem("literly_muted")==="1", master=null;
  function audio() {
    if(muted) return false;
    try {
      if(!audioCtx){ audioCtx=new (window.AudioContext||window.webkitAudioContext)(); master=audioCtx.createDynamicsCompressor(); master.connect(audioCtx.destination); }
      if(audioCtx.state==="suspended") audioCtx.resume();
      return true;
    } catch(e) { return false; }
  }
  // [frekuensi awal, frekuensi akhir, durasi, jenis gelombang, volume, jeda]
  function tone(f,to,dur,type,vol,delay=0) {
    const t=audioCtx.currentTime+delay, o=audioCtx.createOscillator(), g=audioCtx.createGain();
    o.type=type; o.frequency.setValueAtTime(f,t); o.frequency.exponentialRampToValueAtTime(to,t+dur);
    g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+.005); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t+dur+.02);
  }
  const SFX={
    type:[[1900,900,.03,"square",.025]],
    click:[[500,200,.06,"triangle",.08]],
    enter:[[140,70,.18,"sine",.15],[900,500,.05,"square",.02,.12]],
    guess:[0,1,2,3].map(i=>[1200,600,.04,"square",.03,i*.09]),
    wrong:[[180,90,.22,"sawtooth",.06],[150,75,.25,"sawtooth",.06,.14]],
    near:[[660,660,.14,"sine",.09],[990,990,.25,"sine",.09,.12]],
    lock:[[110,40,.45,"sine",.25],[320,120,.12,"square",.04,.05]],
    win:[[110,45,.4,"sine",.22],...[523,659,784,1047].map((f,i)=>[f,f,.6,"triangle",.07,.3+i*.11])]
  };
  function sfx(name){ if(audio()) SFX[name].forEach(a=>tone(...a)); }
  function paint() {
    const v=$("codeInput").value;
    [...$("slots").children].forEach((s,i)=>{ const c=v[i]||""; if(s.textContent!==c){s.textContent=c; s.classList.toggle("on",!!c);} });
    $("dialCount").textContent=v.length; $("dial").style.transform=`rotate(${v.length*22.5}deg)`;
  }
  function addHistory(guess,exact,misplaced) {
    const row=document.createElement("div"); row.className="log-row";
    const digits=document.createElement("div"); digits.className="log-code";
    [...guess].forEach((c,i)=>{const d=document.createElement("span");d.className="log-digit "+(c===puzzle.code[i]?"exact":puzzle.code.includes(c)?"misplaced":"");d.textContent=c;d.style.animationDelay=i*45+"ms";digits.appendChild(d);});
    const meta=document.createElement("div");meta.className="log-meta";
    const b=document.createElement("b");b.textContent=`${exact} TEPAT / ${misplaced} ADA`;
    const small=document.createElement("span");small.textContent=`PERCOBAAN ${attempts}`;
    meta.append(b,small);row.append(digits,meta);
    const history=$("history");if(history.querySelector(".empty-log"))history.innerHTML="";history.prepend(row);
  }
  function endGame() {
    $("inputFeedback").textContent="AKSES DITOLAK. 8 KESEMPATAN TELAH HABIS.";
    $("inputFeedback").className="input-feedback error";
    $("codeInput").disabled=true;document.querySelector(".submit-btn").disabled=true;
    $("vaultMessage").textContent="PROTOKOL TERKUNCI — COBA PUZZLE BARU.";
    sfx("lock");
  }
  function submitGuess(e) {
    e.preventDefault(); sfx("click");
    if(attempts>=8)return;
    const input=$("codeInput"), guess=input.value.trim().toUpperCase(), feedback=$("inputFeedback");
    if(!/^[A-Z0-4]{16}$/.test(guess)){feedback.textContent="ERROR: MASUKKAN 16 KARAKTER A–Z / 0–4.";feedback.className="input-feedback error";sfx("wrong");return;}
    if(new Set(guess).size!==16){feedback.textContent="ERROR: SEMUA KARAKTER HARUS BERBEDA.";feedback.className="input-feedback error";sfx("wrong");return;}
    attempts++; $("attemptCount").textContent=String(attempts).padStart(3,"0");
    let exact=0,misplaced=0;
    for(let i=0;i<16;i++){if(guess[i]===puzzle.code[i])exact++;else if(puzzle.code.includes(guess[i]))misplaced++;}
    if(guess===puzzle.code){addHistory(guess,16,0);win();return;}
    addHistory(guess,exact,misplaced);
    const left=8-attempts; $("remainingCount").textContent=`${left} KESEMPATAN TERSISA`;
    feedback.textContent=`ANALISIS: ${exact} TEPAT POSISI • ${misplaced} BENAR, POSISI SALAH • ${left} SISA.`;
    feedback.className="input-feedback "+(exact>=8?"good":"error");
    $("vault").classList.remove("shaking"); void $("vault").offsetWidth; $("vault").classList.add("shaking");
    sfx(exact>=8?"near":"guess");
    input.value="";paint();
    if(attempts>=8)endGame();
  }
  function win() {
    $("vault").classList.add("unlocked");$("vaultState").textContent="UNLOCKED";
    $("vaultMessage").textContent="AKSES DITERIMA — BRANKAS TERBUKA";
    $("winCode").textContent=puzzle.code;$("winOverlay").classList.add("show");
    $("winOverlay").setAttribute("aria-hidden","false");sfx("win");
  }
  function closeWin(){ $("winOverlay").classList.remove("show");$("winOverlay").setAttribute("aria-hidden","true");sfx("click"); }
  function shield() {
    $("screenShield").classList.add("show");
    clearTimeout(shieldTimer);
    shieldTimer=setTimeout(()=>$("screenShield").classList.remove("show"),2600);
  }
  $("guessForm").addEventListener("submit",submitGuess);
  $("codeInput").addEventListener("input",e=>{
    const old=e.target.value; e.target.value=old.toUpperCase().replace(/[^A-Z0-4]/g,"").slice(0,16);
    if(e.target.value.length>old.length)sfx("type");
  });
  $("newPuzzleBtn").addEventListener("click",()=>{
    let next=(getSeed()+1)%MAX_SEED;if(!next)next=1;localStorage.setItem(STORAGE_KEY,String(next));
    renderPuzzle();sfx("enter");
  });
  $("closeWin").addEventListener("click",closeWin);
  $("winOverlay").addEventListener("click",e=>{if(e.target===$("winOverlay"))closeWin();});
  // Browser-limited screenshot deterrent: catches PrintScreen and common capture/print transitions.
  document.addEventListener("keydown",e=>{if(e.key==="PrintScreen"){shield();sfx("lock");}});
  window.addEventListener("blur",()=>{shield();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)shield();});
  window.addEventListener("beforeprint",shield);
  $("slots").innerHTML="<i></i>".repeat(16);
  function label(){ $("soundBtn").textContent=muted?"Suara: mati":"Suara: nyala"; $("soundBtn").setAttribute("aria-pressed",String(!muted)); }
  $("soundBtn").addEventListener("click",()=>{ muted=!muted; localStorage.setItem("literly_muted",muted?"1":"0"); label(); sfx("click"); });
  $("codeInput").addEventListener("input",paint);
  label();
  renderPuzzle();
})();