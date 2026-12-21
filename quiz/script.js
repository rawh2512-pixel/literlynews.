// THE THREE GODS — cinematic edition
// Core three-question logic is preserved. Voice uses the browser Speech Synthesis API.
const $ = id => document.getElementById(id);
const sections = ["briefing","game","final"];
let stage = 0, safeGod = null, answers = [], questionPlan = [], soundEnabled = true;
const prizeURL = "https://wa.me/6283192610735/?text=aku+berhasil";

function showOnly(id){
  sections.forEach(section => $(section).classList.add("hidden"));
  $(id).classList.remove("hidden");
  $(id).scrollIntoView({behavior:"smooth",block:"start"});
}
function tone(freq=440,duration=.12,type="sine",volume=.035){
  if(!soundEnabled) return;
  try{
    const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;
    const ctx=new Ctx(),osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type=type;osc.frequency.value=freq;gain.gain.setValueAtTime(volume,ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+duration);
    osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+duration);
    osc.onended=()=>ctx.close();
  }catch(e){}
}
function speak(text,kind="narrator"){
  if(!soundEnabled || !("speechSynthesis" in window)){ $("voiceStatus").textContent="Suara otomatis tidak didukung browser ini. Kamu tetap bisa membaca teks.";return; }
  speechSynthesis.cancel();
  const utter=new SpeechSynthesisUtterance(text);
  utter.lang="id-ID";
  utter.rate=kind==="god"?0.88:0.96;
  utter.pitch=kind==="god"?0.72:1.04;
  utter.volume=1;
  const voices=speechSynthesis.getVoices();
  const chosen=voices.find(v=>v.lang && v.lang.toLowerCase().startsWith("id"));
  if(chosen) utter.voice=chosen;
  utter.onstart=()=>{$("voiceStatus").textContent=kind==="god"?"Suara sang dewa sedang berbicara…":"Narator sedang membacakan…";};
  utter.onend=()=>{$("voiceStatus").textContent="Tekan “DENGARKAN LAGI” jika ingin mengulang suara.";};
  utter.onerror=()=>{$("voiceStatus").textContent="Suara tidak tersedia pada perangkat ini. Lanjutkan dengan membaca teks.";};
  speechSynthesis.speak(utter);
}
function narrateQuestion(){
  if(!questionPlan[stage])return;
  const p=questionPlan[stage];
  speak(`Pertanyaan ${stage+1}. Tanyakan kepada Dewa ${p.target}. ${p.display}. Dengarkan jawaban dewa, lalu pilih DA atau JA.`, "narrator");
}
$("soundToggle").addEventListener("click",()=>{
  soundEnabled=!soundEnabled;
  $("soundToggle").textContent=soundEnabled?"◖ SOUND ON":"◖ SOUND OFF";
  $("soundToggle").setAttribute("aria-pressed",String(soundEnabled));
  if(!soundEnabled && "speechSynthesis" in window)speechSynthesis.cancel();
  if(soundEnabled){tone(620,.16);speak("Suara telah diaktifkan.","narrator");}
});
$("beginButton").addEventListener("click",()=>{tone(330,.2);showOnly("briefing");speak("Selamat datang di tantangan Three Gods. Pelajari aturan permainan sebelum memasuki ruang interogasi.");});
$("acceptButton").addEventListener("click",startInterrogation);
$("replayButton").addEventListener("click",()=>{tone(520,.08);narrateQuestion();});
$("submitButton").addEventListener("click",submitAnswer);

function startInterrogation(){
  stage=0;safeGod=null;answers=[];questionPlan=[];
  $("historyList").innerHTML="<li>Belum ada jawaban.</li>";
  showOnly("game");renderQuestion();tone(390,.22,"triangle");
}
function embeddedQuestion(proposition){return `“Jika aku bertanya kepadamu ‘${proposition}’, apakah kamu akan menjawab DA?”`;}
function renderQuestion(){
  let target,proposition,display;
  if(stage===0){
    target="A";proposition="Apakah Dewa B adalah RANDOM?";
    display=embeddedQuestion(proposition);
    $("helperText").textContent="Ini pertanyaan pembuka. Catat jawaban Dewa A.";
  }else if(stage===1){
    safeGod=answers[0]==="DA"?"C":"B";
    target=safeGod;proposition="Apakah Dewa A adalah RANDOM?";
    display=embeddedQuestion(proposition);
    $("helperText").textContent=`Dewa ${target} dipilih karena dijamin bukan RANDOM berdasarkan jawaban pertama.`;
  }else{
    target=safeGod;
    if(answers[1]==="DA"){
      proposition="Apakah kamu adalah TRUE?";
      $("helperText").textContent=`Dewa A sudah teridentifikasi sebagai RANDOM. Pertanyaan terakhir menentukan identitas Dewa ${target}.`;
    }else{
      proposition="Apakah Dewa A adalah TRUE?";
      $("helperText").textContent=`Dewa A bukan RANDOM. Pertanyaan terakhir menentukan apakah Dewa A jujur atau berbohong.`;
    }
    display=embeddedQuestion(proposition);
  }
  questionPlan[stage]={target,proposition,display};
  $("stepNumber").textContent=String(stage+1).padStart(2,"0");
  $("questionKicker").textContent=`PERTANYAAN 0${stage+1}`;
  $("targetName").textContent=`DEWA ${target}`;
  $("questionText").textContent=display;
  $("sceneGod").textContent=target;
  $("sceneCaption").textContent=`DEWA ${target} · MENUNGGU JAWABANMU`;
  $("progressFill").style.width=`${(stage/3)*100}%`;
  document.querySelectorAll(".answer-button").forEach(button=>button.onclick=()=>recordAnswer(button.dataset.answer));
  setTimeout(narrateQuestion,350);
}
function recordAnswer(answer){
  tone(answer==="DA"?520:300,.16,"triangle");
  answers[stage]=answer;updateHistory();stage++;
  if(stage<3){renderQuestion();}
  else{$("progressFill").style.width="100%";showOnly("final");speak("Tiga pertanyaan telah selesai. Sekarang tentukan identitas ketiga dewa.");}
}
function updateHistory(){
  const list=$("historyList");list.innerHTML="";
  answers.forEach((answer,index)=>{
    const item=document.createElement("li");
    item.textContent=`Pertanyaan ${index+1} kepada Dewa ${questionPlan[index].target}: jawaban ${answer}.`;
    list.appendChild(item);
  });
}
function deriveIdentity(){
  const identity={},X=safeGod;
  if(answers[1]==="DA"){
    identity.A="RANDOM";
    identity[X]=answers[2]==="DA"?"TRUE":"FALSE";
    const other=["A","B","C"].find(g=>g!=="A"&&g!==X);
    identity[other]=identity[X]==="TRUE"?"FALSE":"TRUE";
  }else{
    identity.A=answers[2]==="DA"?"TRUE":"FALSE";
    identity[X]=identity.A==="TRUE"?"FALSE":"TRUE";
    const other=["A","B","C"].find(g=>g!=="A"&&g!==X);
    identity[other]="RANDOM";
  }
  return identity;
}
function submitAnswer(){
  const name=$("playerName").value.trim()||"Peserta";
  const guesses={A:$("guessA").value,B:$("guessB").value,C:$("guessC").value};
  const proof=$("proof").value.trim();
  if(!guesses.A||!guesses.B||!guesses.C||!proof){
    showResult("JAWABAN BELUM LENGKAP","Pilih identitas untuk ketiga dewa dan isi pembuktian singkatmu.",false);tone(190,.2);return;
  }
  if(new Set(Object.values(guesses)).size!==3){
    showResult("IDENTITAS TIDAK VALID","Setiap dewa harus memiliki identitas berbeda: TRUE, FALSE, dan RANDOM.",false);tone(190,.2);return;
  }
  const correct=deriveIdentity();
  const passed=["A","B","C"].every(god=>guesses[god]===correct[god]);
  if(passed){
    showResult("RAHASIA TERUNGKAP",`Selamat, ${escapeHTML(name)}! Kamu berhasil mengungkap identitas ketiga dewa dan menaklukkan tantangan Three Gods.`,true);
    tone(660,.18,"triangle");setTimeout(()=>tone(880,.25,"triangle"),180);
    speak(`Selamat ${name}. Kamu berhasil. Rahasia ketiga dewa telah terungkap.`, "god");
  }else{
    showResult("COBA PIKIRKAN LAGI","Kesimpulanmu belum tepat. Periksa kembali catatan DA dan JA, lalu coba susun identitas ketiga dewa sekali lagi.",false);
    tone(220,.25);speak("Belum tepat. Periksa kembali catatan jawabanmu.");
  }
}
function showResult(title,message,success){
  const result=$("result");result.classList.remove("hidden");result.innerHTML="";
  const heading=document.createElement("h3");heading.textContent=title;
  const paragraph=document.createElement("p");paragraph.textContent=message;
  result.append(heading,paragraph);
  if(success){
    const link=document.createElement("a");link.href=prizeURL;link.target="_blank";link.rel="noopener noreferrer";
    link.textContent="AMBIL HADIAH VIA WHATSAPP ↗";result.appendChild(link);
  }
  result.scrollIntoView({behavior:"smooth",block:"center"});
}
function escapeHTML(value){return value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[char]));}
for(let i=0;i<85;i++){
  const star=document.createElement("i");star.className="star";
  star.style.left=`${Math.random()*100}%`;star.style.top=`${Math.random()*100}%`;
  star.style.animationDelay=`${Math.random()*3}s`;star.style.animationDuration=`${2+Math.random()*4}s`;
  $("stars").appendChild(star);
}
