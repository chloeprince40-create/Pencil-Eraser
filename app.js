import { initState, step, starsFor, eraseInkCircle, erasePaperTiles } from './game.js';
import { LEVELS } from './levels.js';
import { extractPhoneMessage, applyPhoneInput, padPointToWorld, worldToPadPixel } from './protocol.js';

const params = new URLSearchParams(location.search);
const mode = params.get('mode') || (window.innerWidth >= 1000 ? 'tv' : 'phone');

let ws = null, roomCode = '', slot = null, playerId = localStorage.getItem('pe_pid') || null;
let peerCount = 0, started = false;
let phoneInputs = { 0: {left:false,right:false,draw:false,rub:false,pause:false}, 1: {left:false,right:false,draw:false,rub:false,pause:false} };
let lastPhoneInput = { 0: null, 1: null };
let lastPhoneInputTime = { 0: 0, 1: 0 };
let pausedByUser = false, pausedByDrop = false;
let overlayKind = '';
let lastHudAt = 0;
let lastStepAt = 0;
let gameState = null;
let particles = [];
function spawnParticles(x, y, color, n=12, spread=4){
  for(let i=0;i<n;i++){
    const a = Math.random()*Math.PI*2;
    const sp = 1 + Math.random()*spread;
    particles.push({x, y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp - 2, life:0.6+Math.random()*0.4, maxLife:1.0, color, size:2+Math.random()*3});
  }
}
let currentLevel = 0;
let levelStart = 0;
let clearScreen = false;
let levelSelect = false;
let bestTimes = JSON.parse(localStorage.getItem('pe_best') || '{}');
let starsByLevel = JSON.parse(localStorage.getItem('pe_stars') || '{}');
let unlockedLevel = parseInt(localStorage.getItem('pe_unlocked') || '0', 10) || 0;
let clearedLevelIds = new Set(JSON.parse(localStorage.getItem('pe_cleared') || '[]'));
function saveCleared(){ localStorage.setItem('pe_cleared', JSON.stringify([...clearedLevelIds])); }
let lang = localStorage.getItem('pe_lang') || 'en';
let soundOn = localStorage.getItem('pe_sound') !== 'off';
let showSelectIndex = 0;

const I18N = {
  en: {
    roomCode: 'Room code', joinHint: 'Open the game on your phone and enter this code.',
    manette1: 'Controller 1', manette2: 'Controller 2',
    startWhen: 'The game starts when both controllers are connected.',
    level: 'Level', time: 'Time', best: 'Best', stars: 'Stars',
    draw: 'Draw', erase: 'Erase', pause: 'Pause', resume: 'Resume',
    clear: 'Level cleared!', next: 'Next level', select: 'Choose a level', close: 'Close', retry: 'Retry',
    paused: 'Paused', pauseHint: 'Press Pause on a controller to resume.',
    connect: 'Connected', waitingTv: 'Waiting for TV...', tvGone: 'TV disappeared.',
    invalidCode: 'Invalid code', roomFull: 'Room full',
    emptyInk: 'Out of ink', emptyDust: 'Out of dust',
    charPencil: 'Pencil', charEraser: 'Eraser', ink: 'Ink', dust: 'Dust',
    locked: 'Locked',
  },
  fr: {
    roomCode: 'Code de la salle', joinHint: 'Ouvre le jeu sur ton téléphone et entre ce code.',
    manette1: 'Manette 1', manette2: 'Manette 2',
    startWhen: 'La partie démarre quand les deux manettes sont connectées.',
    level: 'Niveau', time: 'Temps', best: 'Meilleur', stars: 'Étoiles',
    draw: 'Dessiner', erase: 'Gommer', pause: 'Pause', resume: 'Reprendre',
    clear: 'Niveau terminé !', next: 'Niveau suivant', select: 'Choisir un niveau', close: 'Fermer', retry: 'Rejouer',
    paused: 'Pause', pauseHint: 'Appuie sur Pause sur une manette pour reprendre.',
    connect: 'Connecté', waitingTv: 'En attente de la TV...', tvGone: 'La TV a disparu.',
    invalidCode: 'Code invalide', roomFull: 'Salle pleine',
    emptyInk: 'Plus d\'encre', emptyDust: 'Plus de poussière',
    charPencil: 'Crayon', charEraser: 'Gomme', ink: 'Encre', dust: 'Poussière',
    locked: 'Verrouillé',
  }
};
function T(k){ return (I18N[lang] && I18N[lang][k]) || (I18N.en[k] || k); }
function saveUnlocked(){ localStorage.setItem('pe_unlocked', String(unlockedLevel)); }
function saveLang(){ localStorage.setItem('pe_lang', lang); }

let audioCtx = null;
function ensureAudio(){ if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)(); if(audioCtx.state==='suspended') audioCtx.resume(); }
function tone(freq,dur,type='sine',vol=0.08,when=0){
  if(!soundOn) return;
  ensureAudio();
  const o=audioCtx.createOscillator(); const g=audioCtx.createGain();
  o.type=type; o.frequency.value=freq;
  g.gain.setValueAtTime(0.0001, audioCtx.currentTime+when);
  g.gain.exponentialRampToValueAtTime(vol, audioCtx.currentTime+when+0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime+when+dur);
  o.connect(g); g.connect(audioCtx.destination);
  o.start(audioCtx.currentTime+when); o.stop(audioCtx.currentTime+when+dur+0.02);
}
function scribbleSound(){ tone(280+Math.random()*220, 0.06, 'sawtooth', 0.035); }
function rubSound(){ tone(130+Math.random()*90, 0.07, 'square', 0.03); }
function popSound(){ tone(700, 0.09, 'sine', 0.09); }
function chimeSound(){ tone(523,0.12,'sine',0.1,0); tone(659,0.12,'sine',0.1,0.12); tone(784,0.2,'sine',0.1,0.24); }
function emptySound(){ tone(180,0.18,'square',0.06); }
function tapSound(){ tone(880,0.06,'triangle',0.05); }
function stepSound(){ tone(220+Math.random()*60,0.04,'square',0.025); }
function drawSound(){ tone(320+Math.random()*180,0.07,'sawtooth',0.03); }
function rubSound2(){ tone(150+Math.random()*80,0.08,'square',0.03); }
function breakSound(){ tone(440,0.1,'triangle',0.08); tone(330,0.1,'triangle',0.06,0.08); }
function deathSound(){ tone(180,0.2,'sawtooth',0.08); tone(120,0.3,'sawtooth',0.08,0.15); }
function plateSound(){ tone(660,0.1,'sine',0.08); }
function gateSound(){ tone(523,0.12,'sine',0.08); tone(784,0.15,'sine',0.08,0.1); }
function clearSound(){ tone(523,0.12,'sine',0.1,0); tone(659,0.12,'sine',0.1,0.12); tone(784,0.2,'sine',0.1,0.24); tone(1046,0.25,'sine',0.1,0.4); }

let musicInterval = null;
const MELODY = [523,587,659,784,659,587,523,392, 523,659,784,880,784,659,523,523];
function startMusic(){
  if(!soundOn) return;
  if(musicInterval) return;
  let i = 0;
  musicInterval = setInterval(()=>{
    if(!soundOn){ stopMusic(); return; }
    if(audioCtx && audioCtx.state!=='running') ensureAudio();
    const f = MELODY[i % MELODY.length];
    tone(f, 0.28, 'triangle', 0.04);
    if(i % 4 === 0) tone(f/2, 0.4, 'sine', 0.025);
    i++;
  }, 320);
}
function stopMusic(){ if(musicInterval){ clearInterval(musicInterval); musicInterval=null; } }
function setSound(on){
  soundOn = !!on;
  localStorage.setItem('pe_sound', soundOn ? 'on' : 'off');
  if(soundOn) startMusic(); else stopMusic();
  const b = document.getElementById('tvSoundBtn'); if(b) b.textContent = soundOn ? '🔊' : '🔇';
  const pb = document.getElementById('btnSound'); if(pb) pb.textContent = soundOn ? '🔊' : '🔇';
}

function vibrate(ms=200){ if(navigator.vibrate) navigator.vibrate(ms); }
function saveBest(){ localStorage.setItem('pe_best', JSON.stringify(bestTimes)); localStorage.setItem('pe_stars', JSON.stringify(starsByLevel)); }
function genCode(){ const c='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let r=''; for(let i=0;i<4;i++) r+=c[Math.floor(Math.random()*c.length)]; return r; }

const overlay = document.getElementById('tvOverlay');
function setOverlay(html, kind=''){ if(!overlay) return; overlay.innerHTML = html; overlay.style.pointerEvents = html ? 'auto' : 'none'; overlayKind = kind; }

function resetHud(){
  const elLevelCircle = document.getElementById('hudLevelCircle'); if(elLevelCircle) elLevelCircle.textContent = '1';
  const elLevelName = document.getElementById('hudLevelName'); if(elLevelName) elLevelName.textContent = 'FIRST LINE';
  const elTime = document.getElementById('hudTime'); if(elTime) elTime.textContent = '0.0s';
  const elStars = document.getElementById('hudStars'); if(elStars) elStars.textContent = '☆☆☆';
  const mp = document.getElementById('meterPFill'); if(mp) mp.style.width = '100%';
  const me = document.getElementById('meterEFill'); if(me) me.style.width = '100%';
  const pp = document.getElementById('hudPctP'); if(pp) pp.textContent = '100%';
  const pe = document.getElementById('hudPctE'); if(pe) pe.textContent = '100%';
}
function showRoomCode(){
  resetHud();
  setOverlay(`
    <div class="panel">
      <div style="display:flex;justify-content:flex-end;gap:6px;margin-bottom:6px">
        <button class="pill ${lang==='en'?'ok':'wait'}" id="langEnBtn" style="cursor:pointer;padding:4px 10px;font-size:14px">EN</button>
        <button class="pill ${lang==='fr'?'ok':'wait'}" id="langFrBtn" style="cursor:pointer;padding:4px 10px;font-size:14px">FR</button>
      </div>
      <h1>${T('roomCode')}</h1>
      <div class="roomCode">${roomCode}</div>
      <p class="sub">${T('joinHint')}</p>
      <div class="pillRow">
        <div class="pill ${peerCount>=1?'ok':'wait'}">${T('manette1')} ${peerCount>=1?'✓':'…'}</div>
        <div class="pill ${peerCount>=2?'ok':'wait'}">${T('manette2')} ${peerCount>=2?'✓':'…'}</div>
      </div>
      <p class="small">${T('startWhen')}</p>
      <div class="pillRow"><button class="pill wait" id="roomSelectBtn" style="cursor:pointer">${T('select')}</button></div>
    </div>
  `, 'room');
  const rsb = document.getElementById('roomSelectBtn'); if(rsb) rsb.onclick = () => showLevelSelect();
  const enb=document.getElementById('langEnBtn'); if(enb) enb.onclick=()=>{ lang='en'; saveLang(); broadcastLang(); showRoomCode(); };
  const frb=document.getElementById('langFrBtn'); if(frb) frb.onclick=()=>{ lang='fr'; saveLang(); broadcastLang(); showRoomCode(); };
}
function broadcastLang(){
  broadcast({type:'lang', lang});
  if(ws&&ws.readyState===1) ws.send(JSON.stringify({type:'broadcast',payload:{type:'lang',lang}}));
}
function showCountdown(n){
  setOverlay(`<div class="panel"><h2>${T('level')} ${currentLevel+1}</h2><p>${LEVELS[currentLevel].name}</p><div id="countdownNum">${n}</div></div>`, 'countdown');
}
function showClear(){
  const lvl = LEVELS[currentLevel];
  const t = (performance.now()-levelStart)/1000;
  const st = starsFor(lvl, t);
  starsByLevel[currentLevel] = Math.max(starsByLevel[currentLevel]||0, st);
  if(!bestTimes[currentLevel] || t < bestTimes[currentLevel]) bestTimes[currentLevel] = t;
  // unlock next level
  if (currentLevel >= unlockedLevel && currentLevel < LEVELS.length - 1) {
    unlockedLevel = currentLevel + 1;
    saveUnlocked();
  }
  clearedLevelIds.add(LEVELS[currentLevel].id);
  saveCleared();
  saveBest();
  setOverlay(`
    <div class="panel">
      <h1>${T('clear')}</h1>
      <p>${lvl.name}</p>
      <p>${T('time')} : <b>${t.toFixed(1)}s</b> &nbsp; (par ${lvl.par}s)</p>
      <p>${T('stars')} : <span style="color:#f0a23a">${'★'.repeat(st)}${'☆'.repeat(3-st)}</span></p>
      <div class="pillRow">
        ${currentLevel < LEVELS.length-1 ? `<button class="pill ok" id="tvNextBtn" style="cursor:pointer">${T('next')} ▶</button>` : ''}
        <button class="pill ok" id="tvRetryBtn2" style="cursor:pointer">↻ ${T('retry')||'Retry'}</button>
        <button class="pill wait" id="tvSelectBtn" style="cursor:pointer">${T('select')}</button>
      </div>
    </div>
  `, 'clear');
  const nb = document.getElementById('tvNextBtn'); if(nb) nb.onclick = () => nextLevel();
  const rb2 = document.getElementById('tvRetryBtn2'); if(rb2) rb2.onclick = () => { if(started && gameState){ startLevel(currentLevel); } };
  const sb = document.getElementById('tvSelectBtn'); if(sb) sb.onclick = () => showLevelSelect();
  clearScreen = true;
  broadcast({type:'vibrate'});
  chimeSound();
  broadcast({type:'broadcast',payload:{type:'hud',won:true,level:currentLevel+1,name:lvl.name,meterP:gameState.meters.pencil,meterE:gameState.meters.eraser,paused:false,lang}});
}
function showLevelSelect(){
  levelSelect = true;
  clearScreen = false;
  setOverlay(`
    <div class="panel">
      <h2>${T('select')}</h2>
      <div id="levelGrid"></div>
      <p class="small" style="margin-top:14px">${T('select')}</p>
      <div class="pillRow"><button class="pill wait" id="closeSelect" style="cursor:pointer">${T('close')}</button></div>
    </div>
  `, 'select');
  const grid = document.getElementById('levelGrid');
  LEVELS.forEach((l,i)=>{
    const cleared = clearedLevelIds.has(l.id);
    const card = document.createElement('div');
    card.className = 'lvlCard' + (i===currentLevel?' current':'') + (cleared?' cleared':'');
    const st = starsByLevel[i]||0;
    const bt = bestTimes[i];
    card.innerHTML = `<div class="lvlNum">${T('level')} ${i+1}${cleared?' ✓':''}</div><div class="lvlName">${l.name}</div><div class="lvlStars">${'★'.repeat(st)}${'☆'.repeat(3-st)}</div><div class="lvlTime">${bt? T('best')+' '+bt.toFixed(1)+'s':''}</div>`;
    card.style.cursor='pointer';
    card.onclick = () => { levelSelect=false; startLevel(i); };
    grid.appendChild(card);
  });
  const cb = document.getElementById('closeSelect'); if(cb) cb.onclick = () => { levelSelect=false; setOverlay(''); };
}
function showPaused(){ setOverlay(`<div class="panel"><h2>${T('paused')}</h2><p class="sub">${T('pauseHint')}</p><div class="pillRow"><button class="pill ok" id="retryPausedBtn" style="cursor:pointer">↻ ${T('retry')}</button><button class="pill wait" id="selectPausedBtn" style="cursor:pointer">${T('select')}</button></div></div>`, 'pause'); const rb=document.getElementById('retryPausedBtn'); if(rb) rb.onclick=()=>{ if(started && gameState){ startLevel(currentLevel); } }; const sbp=document.getElementById('selectPausedBtn'); if(sbp) sbp.onclick=()=>showLevelSelect(); }
function hideOverlay(){ setOverlay('', ''); }

function connect(code){
  const proto = location.protocol==='https:'?'wss:':'ws:';
  ws = new WebSocket(proto+'//'+location.host+'/ws/'+code);
  ws.onopen = () => { ws.send(JSON.stringify({type:'hello',role:mode,code,playerId})); };
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if(msg.type==='welcome'){
      if(msg.role==='tv'){ roomCode=code; showRoomCode(); }
      else {
        slot = msg.slot; playerId = msg.playerId; window.slot=slot;
        localStorage.setItem('pe_pid', playerId);
        onPhoneWelcome(msg);
      }
    }
    if(msg.type==='hud' && mode==='phone'){ applyPhoneHud(msg); if(msg.lang){ lang=msg.lang; saveLang(); applyLangPhone(); } }
    if(msg.type==='lang' && mode==='phone'){ if(msg.lang){ lang=msg.lang; saveLang(); applyLangPhone(); } }
    if(msg.type==='vibrate' && mode==='phone'){ vibrate(220); }
    if(msg.type==='broadcast' && mode==='phone'){
      if(msg.payload && msg.payload.type==='vibrate') vibrate(220);
      if(msg.payload && msg.payload.type==='hud') applyPhoneHud(msg.payload);
      if(msg.payload && msg.payload.type==='lang'){ if(msg.payload.lang){ lang=msg.payload.lang; saveLang(); applyLangPhone(); } }
      if(msg.payload && msg.payload.type==='level'){
        phoneLevel = msg.payload.level || phoneLevel;
        if(msg.payload.name) phoneLevelName = msg.payload.name;
        if(msg.payload.lang) { lang = msg.payload.lang; saveLang(); applyLangPhone(); }
        if(msg.payload.pencilPos) phonePencilPos = msg.payload.pencilPos;
        if(msg.payload.eraserPos) phoneEraserPos = msg.payload.eraserPos;
        if(msg.payload.inkStrokes) phoneInkStrokes = msg.payload.inkStrokes;
        phoneLevelIndex = (msg.payload.level||phoneLevel) - 1;
        phoneInputState.pause = false;
        setTimeout(function(){ if(window.drawPadPreview) window.drawPadPreview(); }, 50);
        const btnPause = document.getElementById('btnPause'); if(btnPause) btnPause.textContent = '⏸';
        const hl = document.getElementById('hudLevelPhone'); if(hl) hl.textContent = phoneLevel + (phoneLevelName?' — '+phoneLevelName:'');
        showPhoneMsg('');
      }
      if(msg.payload && msg.payload.type==='paused'){ showPhoneMsg(msg.payload.paused ? T('paused') : ''); }
    }
    if(msg.type==='peer_join'){ peerCount++; window.__pe = {mode, peerCount, started, overlayKind}; if(mode==='tv'){ if(peerCount>=2){ pausedByDrop=false; if(overlayKind==='pause' && !pausedByUser) hideOverlay(); } showRoomCode(); broadcast({type:'broadcast',payload:{type:'lang',lang}});   if(peerCount>=2 && !started){ started=true; startMusic(); setTimeout(()=>{ let n=3; showCountdown(n); const iv=setInterval(()=>{ n--; if(n<=0){ clearInterval(iv); startLevel(currentLevel); } else showCountdown(n); }, 900); }, 400); } } }
    if(msg.type==='peer_drop'){ peerCount=Math.max(0,peerCount-1); if(mode==='tv'){ pausedByDrop=true; if(overlayKind!=='clear' && overlayKind!=='select') showPaused(); } }
    if(mode==='tv'){
      const pm = extractPhoneMessage(msg);
      if(pm) handlePhoneMsg(pm.msg, pm.slot);
    }
    if(msg.type==='tv_ready' && mode==='phone'){ showPhoneMsg(''); }
    if(msg.type==='level' && mode==='phone'){
      phoneLevel = msg.level || phoneLevel;
      if(msg.name) phoneLevelName = msg.name;
      if(msg.lang) { lang = msg.lang; saveLang(); applyLangPhone(); }
      if(msg.pencilPos) phonePencilPos = msg.pencilPos;
      if(msg.eraserPos) phoneEraserPos = msg.eraserPos;
      if(msg.inkStrokes) phoneInkStrokes = msg.inkStrokes;
      phoneLevelIndex = (msg.level||phoneLevel) - 1;
      phoneInputState.pause = false;
      const btnPause = document.getElementById('btnPause'); if(btnPause) btnPause.textContent = '⏸';
      const hl = document.getElementById('hudLevelPhone'); if(hl) hl.textContent = phoneLevel + (phoneLevelName?' — '+phoneLevelName:'');
      showPhoneMsg('');
    }
    if(msg.type==='paused' && mode==='phone'){ showPhoneMsg(msg.paused ? T('paused') : ''); }
    if(msg.type==='tv_gone' && mode==='phone'){ showPhoneMsg(T('tvGone')); }
    if(msg.type==='waiting_tv' && mode==='phone'){ showPhoneMsg(''); }
    if(msg.type==='error'){ showPhoneMsg(T('invalidCode') + ' : '+msg.code); }
  };
  ws.onclose = () => { setTimeout(()=>connect(code), 1200); };
  window.ws = ws;
}

function broadcast(payload){ try { if(ws&&ws.readyState===1) ws.send(JSON.stringify({type:'broadcast',payload})); } catch(e){} }
const appliedStrokeIds = new Set();
let appliedStrokeCount = 0;
let lastStrokeMsg = '';
function applyStrokeToState(state, slot, stroke, id){
  const strokeKey = (typeof slot === 'number' ? slot : 0) + ':' + id;
  const p = state.players.pencil;
  const er = state.players.eraser;
  const actor = slot === 1 ? er : p;
  const maxInk = slot === 1 ? 4 : 5;
  const inkKey = slot === 1 ? 'eraser' : 'pencil';
  // check bounds: every point must be inside the level grid
  for(const pt of stroke){
    const px = (pt.x||0), py = (pt.y||0);
  }
  // check reach: every point within 3.0 of actor
  for(const pt of stroke){
  }
  // check total length vs ink
  let total = 0;
  for(let i=1;i<stroke.length;i++){ total += Math.hypot((stroke[i].x||0)-(stroke[i-1].x||0), (stroke[i].y||0)-(stroke[i-1].y||0)); }
  // apply
  appliedStrokeIds.add(strokeKey);
  appliedStrokeCount++;
  if(slot === 1){
    // rub: erase ink + paper tiles
    for(let i=0;i<stroke.length;i++){
      const pt = stroke[i];
      // reuse handleRubbing-style? Just erase circles along stroke
    }
    // simple: push a rub by calling erase via a synthetic input? Instead, replicate minimal: eraseInkCircle per point
  }
  // For pencil: push an ink stroke and deduct ink
  if(slot === 0){
    try {
      const active = [];
      state.inkStrokes.push(active);
      const first = stroke[0];
      const w0 = { x: Number(first.x)||0, y: Number(first.y)||0 };
      active.push(w0);
      let ink = Number(state.meters.pencil) || 0;
      let prev = w0;
      // Ink cost is the real polyline length only (no charge for reach).
      for(let i=1;i<stroke.length;i++){
        const pt = { x: Number(stroke[i].x)||0, y: Number(stroke[i].y)||0 };
        const seg = Math.max(0.01, Math.hypot(pt.x-prev.x, pt.y-prev.y));
        if(ink >= seg - 1e-9){
          active.push(pt);
          ink = Math.max(0, ink - seg);
          prev = pt;
        } else {
          break;
        }
      }
      state.meters.pencil = ink;
      state.events.push('draw');
      lastStrokeMsg = '';
    } catch(err){
    }
  } else {
    for(let i=0;i<stroke.length;i++){
      const pt = stroke[i];
      eraseInkCircle(state, pt.x||0, pt.y||0, 1.5);
      erasePaperTiles(state, pt.x||0, pt.y||0, 1.5);
    }
    state.meters.eraser = Math.max(0, state.meters.eraser - Math.min(total, state.meters.eraser));
    state.events.push('rub');
    lastStrokeMsg = '';
    boardDirty = true;
  }
  boardDirty = true;
  broadcastHud();
}
function handlePhoneMsg(msg, slot){
  if(!msg) return;
    if (msg.type === 'input') {
    const s = (typeof msg.slot === 'number') ? msg.slot : slot;
    lastPhoneInput[s] = msg;
    lastPhoneInputTime[s] = Date.now();
    applyPhoneInput(phoneInputs, s, msg);
  }
  if(msg.type==='draw'){ const s = (typeof msg.slot === 'number') ? msg.slot : slot; if(gameState) applyStrokeToState(gameState, s, msg.stroke, msg.id); }
  if(msg.type==='rub'){ const s = (typeof msg.slot === 'number') ? msg.slot : slot; if(gameState) applyStrokeToState(gameState, s, msg.stroke, msg.id); }
  if(msg.type==='next'){ if(clearScreen) nextLevel(); }
  if(msg.type==='retry'){ if(!clearScreen && !levelSelect && started){ startLevel(currentLevel); } }
  if(msg.type==='select'){ if(typeof msg.level === 'number' && msg.level >= 0 && msg.level < LEVELS.length){ startLevel(msg.level); } }
}


function startLevel(i){
  appliedStrokeIds.clear();
  appliedStrokeCount = 0;
  currentLevel = i;
  gameState = initState(LEVELS[i]);
  window.gameState = gameState;
  levelStart = performance.now();
  clearScreen = false;
  levelSelect = false;
  pausedByUser = false;
  pausedByDrop = false;
  phoneInputs = { 0: {left:false,right:false,draw:false,rub:false,pause:false}, 1: {left:false,right:false,draw:false,rub:false,pause:false} };
  lastPhoneInput = { 0: null, 1: null };
  lastPhoneInputTime = { 0: 0, 1: 0 };
    hideOverlay();
  boardDirty = true;
  window.__pe = window.__pe || {}; window.__pe.started = started; window.__pe.levelStarted = true; window.__pe.level = i;
  
  broadcastHud();
  broadcast({type:'level', level:i+1, name:LEVELS[i].name, lang, inkStrokes: gameState.inkStrokes,
    pencilPos: {x: gameState.players.pencil.x, y: gameState.players.pencil.y},
    eraserPos: {x: gameState.players.eraser.x, y: gameState.players.eraser.y} });
}
function nextLevel(){
  if(currentLevel < LEVELS.length-1){ startLevel(currentLevel+1); }
  else { showLevelSelect(); }
}
function broadcastHud(){
  try {
  if(!gameState) return;
  const lvl = LEVELS[currentLevel];
  const t = (performance.now()-levelStart)/1000;
  const st = starsFor(lvl, t);
  const elLevelCircle = document.getElementById('hudLevelCircle'); if(elLevelCircle) elLevelCircle.textContent = (currentLevel+1);
  const elLevelName = document.getElementById('hudLevelName'); if(elLevelName) elLevelName.textContent = lvl.name.toUpperCase();
  const elTime = document.getElementById('hudTime'); if(elTime) elTime.textContent = t.toFixed(1)+'s';
  const elStars = document.getElementById('hudStars'); if(elStars) { let s=''; for(let i=0;i<3;i++) s += i < st ? '⭐' : '☆'; elStars.textContent = s; }
  const mp = document.getElementById('meterPFill'); if(mp) mp.style.width = (gameState.meters.pencil/5*100)+'%';
  const me = document.getElementById('meterEFill'); if(me) me.style.width = (gameState.meters.eraser/4*100)+'%';
  const pp = document.getElementById('hudPctP'); if(pp) pp.textContent = Math.round(gameState.meters.pencil/5*100)+'%';
  const pe = document.getElementById('hudPctE'); if(pe) pe.textContent = Math.round(gameState.meters.eraser/4*100)+'%';
  // draw avatars
  for(const [id, kind] of [['hudAvatarP','pencil'],['hudAvatarE','eraser']]){
    const canvas = document.getElementById(id);
    if(canvas){
      const c = canvas.getContext('2d');
      const r = 19;
      c.clearRect(0,0,38,38);
      const grad = c.createRadialGradient(r-r*0.3, r-r*0.35, 1, r, r, r+1);
      if(kind==='pencil'){ grad.addColorStop(0,'#FFD477'); grad.addColorStop(0.5,'#F6A137'); grad.addColorStop(1,'#CC6A1E'); }
      else { grad.addColorStop(0,'#FFD2E2'); grad.addColorStop(0.5,'#F68FB4'); grad.addColorStop(1,'#CE5C87'); }
      c.beginPath(); c.arc(r,r,r,0,Math.PI*2); c.fillStyle=grad; c.fill();
      c.strokeStyle='rgba(255,244,224,0.85)'; c.lineWidth=2; c.stroke();
      c.save(); c.beginPath(); c.arc(r,r,r-1.6,0,Math.PI*2); c.clip();
      c.translate(r,r); const s=r/23; c.scale(s,s);
      if(kind==='pencil'){
        c.translate(0,1);
        c.beginPath(); c.moveTo(-2.7,19); c.lineTo(2.7,19); c.lineTo(0,25); c.closePath(); c.fillStyle='#2C2630'; c.fill();
        c.beginPath(); c.moveTo(-5.2,9); c.lineTo(5.2,9); c.lineTo(2.8,17); c.lineTo(-2.8,17); c.closePath(); c.fillStyle='#FFD89B'; c.fill();
      } else {
        c.translate(0,1.5);
        c.fillStyle='#FFF2DE'; c.beginPath(); c.roundRect(-5,9,4.6,8,2); c.fill(); c.beginPath(); c.roundRect(1,9,4.6,8,2); c.fill();
      }
      c.restore();
    }
  }

  const paused = pausedByUser || pausedByDrop;
  broadcast({type:'hud', level:currentLevel+1, name:lvl.name, meterP:gameState.meters.pencil, meterE:gameState.meters.eraser, won:gameState.won, paused, lang, strokeMsg: lastStrokeMsg,
    pencilPos: {x: gameState.players.pencil.x, y: gameState.players.pencil.y},
    eraserPos: {x: gameState.players.eraser.x, y: gameState.players.eraser.y},
    inkStrokes: gameState.inkStrokes });
} catch(e){}
}

// rendering
const canvas = document.getElementById('gameCanvas');
let ctx = null;
if(canvas){ ctx = canvas.getContext('2d'); }
let bgCanvas = null, bgCtx = null, boardDirty = true;
function ensureBg(){ if(!bgCanvas){ bgCanvas = document.createElement('canvas'); bgCtx = bgCanvas.getContext('2d'); } }
function markBoardDirty(){ boardDirty = true; }
function resizeCanvas(){
  if(!canvas) return;
  const dpr = Math.min(window.devicePixelRatio||1, 2);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(rect.width*dpr));
  canvas.height = Math.max(1, Math.floor(rect.height*dpr));
  ensureBg();
  bgCanvas.width = canvas.width;
  bgCanvas.height = canvas.height;
  boardDirty = true;
}
window.addEventListener('resize', resizeCanvas);

function tilePx(){ if(!gameState) return 48; const w=canvas.width, h=canvas.height; return Math.min((w*0.9)/gameState.width, (h*0.9)/gameState.height); }
function origin(){ const g=gameState; const t=tilePx(); const w=canvas.width,h=canvas.height; return { x:(w-g.width*t)/2, y:(h-g.height*t)/2, t }; }
  window.origin = origin;
window.__debugFoot = function(){
  if(!gameState) return null;
  const o = origin(); const t = o.t; const PLAYER_HEIGHT = 0.88;
  const out = {};
  for(const key of ['pencil','eraser']){
    const p = gameState.players[key];
    const lvl = LEVELS[currentLevel];
    const supportRow = Math.round(p.y);
    const tileTopY = o.y + supportRow*t;
    const footPixelY = o.y + p.y*t;
    let tileCode = '?';
    try { tileCode = lvl.tiles[supportRow][Math.floor(p.x)]; } catch(e){}
    out[key] = { 'p.y': p.y, tileSize: t, supportRow, tileCode, footPixelY, tileTopY, diff: tileTopY - footPixelY, PLAYER_HEIGHT };
  }
  return out;
};

function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function charShadow(rx,ry,ox){
  ctx.save();ctx.translate(ox||0,-2);ctx.scale(1,ry/rx);
  const g=ctx.createRadialGradient(0,0,rx*.15,0,0,rx);g.addColorStop(0,'rgba(49,24,8,.48)');g.addColorStop(.58,'rgba(49,24,8,.25)');g.addColorStop(1,'rgba(49,24,8,0)');
  ctx.beginPath();ctx.arc(0,0,rx,0,6.283);ctx.fillStyle=g;ctx.fill();ctx.restore();
}
function friendlyEye(ox,oy,rx,ry,look){
  ctx.beginPath();ctx.ellipse(ox,oy,rx,ry,0,0,6.283);ctx.fillStyle='#FFFCF2';ctx.fill();ctx.strokeStyle='rgba(104,48,15,.30)';ctx.lineWidth=1.1;ctx.stroke();
  ctx.beginPath();ctx.ellipse(ox+look,oy+.8,rx*.56,ry*.52,0,0,6.283);ctx.fillStyle='#281F25';ctx.fill();
  ctx.beginPath();ctx.arc(ox+look-rx*.20,oy-ry*.26,rx*.22,0,6.283);ctx.fillStyle='#FFFFFF';ctx.fill();
  ctx.beginPath();ctx.arc(ox+look+rx*.20,oy+ry*.22,rx*.10,0,6.283);ctx.fillStyle='rgba(255,250,242,.75)';ctx.fill();
}
function happyMouth(mx,my,w,d,c1,c2){
  ctx.beginPath();ctx.moveTo(mx-w,my);ctx.quadraticCurveTo(mx,my-w*.16,mx+w,my);ctx.bezierCurveTo(mx+w*.92,my+d,mx-w*.92,my+d,mx-w,my);ctx.closePath();ctx.fillStyle=c1;ctx.fill();
  ctx.save();ctx.clip();ctx.beginPath();ctx.ellipse(mx,my+d*.82,w*.56,d*.34,0,0,6.283);ctx.fillStyle=c2;ctx.fill();ctx.restore();
}
function arch(cx,top,base,w){const r=w/2;ctx.beginPath();ctx.moveTo(cx-r,base);ctx.lineTo(cx-r,top+r);ctx.arc(cx,top+r,r,Math.PI,Math.PI*2,false);ctx.lineTo(cx+r,base);ctx.closePath()}
function flagPath(x,y){ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+9,y-6,x+18,y+5,x+31,y-2);ctx.bezierCurveTo(x+27,y+5,x+24,y+11,x+20,y+17);ctx.bezierCurveTo(x+12,y+11,x+6,y+15,x,y+13);ctx.closePath()}
function starPath(cx,cy,Ro,ri,n,rot){
  ctx.beginPath();
  for(let i=0;i<n*2;i++){const a=(rot||-Math.PI/2)+i*Math.PI/n;const r=i%2?ri:Ro;const x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}
  ctx.closePath();
}
function bez(p0,c1,c2,p1,t){const u=1-t;return{u:u, x:u*u*u*p0.x+3*u*u*t*c1.x+3*u*t*t*c2.x+t*t*t*p1.x, y:u*u*u*p0.y+3*u*u*t*c1.y+3*u*t*t*c2.y+t*t*t*p1.y}}

/* ---------- DESK: warm wood, lamp from top-left ---------- */
function drawPencil(cx,baseY,k){
  k=k||1;ctx.save();ctx.translate(cx,baseY);ctx.scale(k,k);
  charShadow(39,10,4);
  const top=-188;
  let g=ctx.createLinearGradient(0,top,0,top+17);g.addColorStop(0,'#544C5B');g.addColorStop(1,'#201C25');
  ctx.beginPath();ctx.moveTo(0,top-1);ctx.lineTo(8.5,top+16);ctx.lineTo(-8.5,top+16);ctx.closePath();ctx.fillStyle=g;ctx.fill();
  ctx.beginPath();ctx.moveTo(-1.2,top+1.5);ctx.lineTo(-4.6,top+12.5);ctx.lineWidth=1.8;ctx.lineCap='round';ctx.strokeStyle='rgba(255,255,255,.30)';ctx.stroke();
  g=ctx.createLinearGradient(-24,top+14,24,top+50);g.addColorStop(0,'#FFE6B6');g.addColorStop(.5,'#F6CB88');g.addColorStop(1,'#D99B53');
  ctx.beginPath();ctx.moveTo(-7.5,top+13);ctx.bezierCurveTo(-13,top+26,-20,top+37,-25,top+49);ctx.lineTo(25,top+49);ctx.bezierCurveTo(20,top+37,13,top+26,7.5,top+13);ctx.closePath();ctx.fillStyle=g;ctx.fill();
  ctx.save();ctx.clip();ctx.beginPath();ctx.moveTo(-7.5,top+13);ctx.lineTo(-17,top+49);ctx.lineTo(-9,top+49);ctx.lineTo(-2,top+13);ctx.closePath();ctx.fillStyle='rgba(255,244,214,.34)';ctx.fill();ctx.beginPath();ctx.moveTo(10,top+13);ctx.lineTo(25,top+49);ctx.lineTo(14,top+49);ctx.lineTo(5,top+13);ctx.closePath();ctx.fillStyle='rgba(150,88,32,.24)';ctx.fill();ctx.restore();
  g=ctx.createLinearGradient(0,top+176,0,top+190);g.addColorStop(0,'#504858');g.addColorStop(.55,'#2C2732');g.addColorStop(1,'#1B1820');
  ctx.beginPath();ctx.moveTo(-10.5,top+174);ctx.lineTo(10.5,top+174);ctx.lineTo(0,top+190);ctx.closePath();ctx.fillStyle=g;ctx.fill();
  ctx.beginPath();ctx.moveTo(-1,top+178);ctx.lineTo(-3.4,top+186);ctx.lineWidth=1.5;ctx.lineCap='round';ctx.strokeStyle='rgba(255,255,255,.24)';ctx.stroke();
  g=ctx.createLinearGradient(-25,0,25,0);g.addColorStop(0,'#FFE4B2');g.addColorStop(.42,'#F4C681');g.addColorStop(1,'#D29249');
  ctx.beginPath();ctx.moveTo(-25,top+150);ctx.lineTo(25,top+150);ctx.lineTo(10.5,top+176);ctx.quadraticCurveTo(0,top+180,-10.5,top+176);ctx.closePath();ctx.fillStyle=g;ctx.fill();
  ctx.save();ctx.clip();ctx.fillStyle='rgba(255,246,220,.32)';ctx.beginPath();ctx.moveTo(-25,top+150);ctx.lineTo(-12,top+150);ctx.lineTo(-5,top+177);ctx.lineTo(-10.5,top+176);ctx.closePath();ctx.fill();ctx.fillStyle='rgba(130,72,25,.24)';ctx.beginPath();ctx.moveTo(13,top+150);ctx.lineTo(25,top+150);ctx.lineTo(10.5,top+176);ctx.lineTo(5,top+177);ctx.closePath();ctx.fill();ctx.restore();
  const by=top+46,bh=113;
  g=ctx.createLinearGradient(-25,0,25,0);g.addColorStop(0,'#FFCB63');g.addColorStop(.16,'#F8AB40');g.addColorStop(.52,'#F1952A');g.addColorStop(.82,'#DF7D22');g.addColorStop(1,'#C8651D');
  rr(-25,by,50,bh,10);ctx.fillStyle=g;ctx.fill();
  ctx.save();rr(-25,by,50,bh,10);ctx.clip();
  ctx.fillStyle='rgba(255,240,200,.24)';ctx.fillRect(-25,by,12,bh);
  ctx.fillStyle='rgba(112,48,10,.22)';ctx.fillRect(13,by,12,bh);
  ctx.fillStyle='rgba(255,245,215,.34)';ctx.fillRect(-12.2,by,1.8,bh);ctx.fillStyle='rgba(124,54,12,.26)';ctx.fillRect(11,by,2,bh);
  g=ctx.createLinearGradient(0,by+6,0,by+bh-14);g.addColorStop(0,'rgba(255,246,216,.42)');g.addColorStop(.5,'rgba(255,246,216,.18)');g.addColorStop(1,'rgba(255,246,216,0)');rr(-20.5,by+7,7.5,bh-24,4);ctx.fillStyle=g;ctx.fill();
  for(const q of [[-4,by+58,3,36],[3.5,by+72,2.5,28],[8,by+52,2,18]]){ctx.beginPath();ctx.moveTo(q[0],q[1]);ctx.quadraticCurveTo(q[0]+q[2],q[1]+q[3]*.5,q[0],q[1]+q[3]);ctx.lineWidth=1.5;ctx.strokeStyle='rgba(138,63,11,.16)';ctx.stroke()}
  g=ctx.createLinearGradient(0,by+bh-28,0,by+bh);g.addColorStop(0,'rgba(102,40,10,0)');g.addColorStop(1,'rgba(102,40,10,.26)');ctx.fillStyle=g;ctx.fillRect(-25,by+bh-30,50,32);
  ctx.fillStyle='rgba(108,44,10,.20)';ctx.fillRect(-25,by,50,7);
  ctx.restore();
  friendlyEye(-10.5,top+93,7.4,9.6,1.0);friendlyEye(10.5,top+93,7.4,9.6,1.0);
  for(const s of [-1,1]){ctx.beginPath();ctx.moveTo(s*10.5-6,top+78);ctx.quadraticCurveTo(s*10.5,top+74,s*10.5+6,top+78);ctx.lineWidth=2.3;ctx.lineCap='round';ctx.strokeStyle='rgba(123,55,13,.62)';ctx.stroke();}
  for(const s of [-1,1]){ctx.beginPath();ctx.ellipse(s*18.2,top+106,5.6,3.6,0,0,6.283);ctx.fillStyle='rgba(255,105,82,.46)';ctx.fill()}
  happyMouth(0,top+104.5,8.2,14.5,'#4A1D1F','#FF8C8E');
  ctx.restore();
}
function drawEraser(cx,baseY,k){
  k=k||1;ctx.save();ctx.translate(cx,baseY);ctx.scale(k,k);
  charShadow(38,9.5,4);
  const top=-94,by=top,bh=82;
  for(const s of [-1,1]){
    const lx=s<0?-18:8;
    let g=ctx.createLinearGradient(lx,0,lx+10,0);g.addColorStop(0,'#FFB2CB');g.addColorStop(.55,'#EF84A9');g.addColorStop(1,'#C9507B');
    rr(lx,-17,10,19,4.5);ctx.fillStyle=g;ctx.fill();
    ctx.beginPath();ctx.moveTo(lx+2.6,-7);ctx.lineTo(lx+2.6,-2.5);ctx.lineWidth=1.8;ctx.lineCap='round';ctx.strokeStyle='rgba(255,238,244,.5)';ctx.stroke();
  }
  let g=ctx.createLinearGradient(-28,by-2,28,by+bh);g.addColorStop(0,'#FFD6E2');g.addColorStop(.3,'#FBA1C0');g.addColorStop(.68,'#EF7AA3');g.addColorStop(1,'#D55A86');
  rr(-28,by,56,bh,19);ctx.fillStyle=g;ctx.fill();
  ctx.save();rr(-28,by,56,bh,19);ctx.clip();
  let hg=ctx.createRadialGradient(-12,by+11,1,-12,by+11,26);hg.addColorStop(0,'rgba(255,255,250,.52)');hg.addColorStop(.55,'rgba(255,255,250,.14)');hg.addColorStop(1,'rgba(255,255,250,0)');ctx.fillStyle=hg;ctx.fillRect(-30,by,40,38);
  g=ctx.createLinearGradient(8,0,28,0);g.addColorStop(0,'rgba(124,34,78,0)');g.addColorStop(1,'rgba(124,34,78,.26)');ctx.fillStyle=g;ctx.fillRect(8,by,22,bh);
  g=ctx.createLinearGradient(0,by+62,0,by+bh);g.addColorStop(0,'rgba(112,28,64,0)');g.addColorStop(1,'rgba(112,28,64,.25)');ctx.fillStyle=g;ctx.fillRect(-30,by+62,60,24);
  g=ctx.createLinearGradient(-28,0,28,0);g.addColorStop(0,'#A9EFFC');g.addColorStop(.42,'#5FC9E8');g.addColorStop(1,'#288FB6');ctx.fillStyle=g;ctx.fillRect(-30,by+57,60,16);
  ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillRect(-30,by+59.3,60,2.2);ctx.fillStyle='rgba(14,70,96,.34)';ctx.fillRect(-30,by+71.2,60,2.2);
  ctx.restore();
  for(const s of [-1,1]){
    ctx.beginPath();ctx.ellipse(s*19.3,by+42,5,3.5,0,0,6.283);ctx.fillStyle='rgba(255,82,114,.36)';ctx.fill();
  }
  friendlyEye(-10.5,by+31,7.5,9.4,1.0);friendlyEye(10.5,by+31,7.5,9.4,1.0);
  for(const s of [-1,1]){ctx.beginPath();ctx.moveTo(s*10.5-5.6,by+17.5);ctx.quadraticCurveTo(s*10.5,by+14,s*10.5+5.6,by+17.5);ctx.lineWidth=2.1;ctx.lineCap='round';ctx.strokeStyle='rgba(132,45,76,.55)';ctx.stroke();}
  happyMouth(0,by+41.5,6.3,11.5,'#581D2B','#FF9DB6');
  ctx.beginPath();ctx.moveTo(-23,by+25);ctx.quadraticCurveTo(-25.5,by+38,-22.5,by+51);ctx.lineWidth=2.6;ctx.lineCap='round';ctx.strokeStyle='rgba(255,244,249,.38)';ctx.stroke();
  ctx.restore();
}

/* ---------- HUD: compact top rail, big readable numbers ---------- */
function hudPill(x,y,w,h,warm){
  const r=h/2;
  ctx.save();ctx.shadowColor='rgba(24,11,4,.46)';ctx.shadowBlur=14;ctx.shadowOffsetX=0;ctx.shadowOffsetY=7;rr(x,y,w,h,r);ctx.fillStyle='#2B2129';ctx.fill();ctx.restore();
  const g=ctx.createLinearGradient(0,y,0,y+h);g.addColorStop(0,warm?'#44332F':'#3B2D35');g.addColorStop(.5,'#30252C');g.addColorStop(1,'#241C23');
  rr(x,y,w,h,r);ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='rgba(255,226,184,.30)';ctx.lineWidth=1.8;ctx.stroke();
  ctx.save();rr(x+4,y+2.5,w-8,h*.45,r);ctx.fillStyle='rgba(255,255,255,.055)';ctx.fill();ctx.restore();
}
function hudStar(cx,cy){
  ctx.save();ctx.shadowColor='rgba(20,9,4,.5)';ctx.shadowBlur=5;ctx.shadowOffsetX=1;ctx.shadowOffsetY=2.5;starPath(cx,cy,17.5,8,5,-Math.PI/2);
  let g=ctx.createLinearGradient(0,cy-17,0,cy+17);g.addColorStop(0,'#FFF1A6');g.addColorStop(.45,'#FFD45E');g.addColorStop(1,'#F0A932');ctx.fillStyle=g;ctx.fill();ctx.restore();
  starPath(cx,cy,17.5,8,5,-Math.PI/2);ctx.strokeStyle='rgba(255,250,224,.62)';ctx.lineWidth=1.3;ctx.lineJoin='round';ctx.stroke();
  starPath(cx-1.5,cy-1.8,9,4.2,5,-Math.PI/2);ctx.fillStyle='rgba(255,252,232,.34)';ctx.fill();
}
function miniAvatar(cx,cy,kind){
  ctx.save();ctx.beginPath();ctx.arc(cx,cy,23,0,6.283);
  let g=ctx.createRadialGradient(cx-7,cy-8,2,cx,cy,24);
  if(kind==='pencil'){g.addColorStop(0,'#FFD477');g.addColorStop(.5,'#F6A137');g.addColorStop(1,'#CC6A1E')}else{g.addColorStop(0,'#FFD2E2');g.addColorStop(.5,'#F68FB4');g.addColorStop(1,'#CE5C87')}
  ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='rgba(255,244,224,.82)';ctx.lineWidth=2.2;ctx.stroke();
  ctx.beginPath();ctx.arc(cx,cy,21.2,0,6.283);ctx.clip();
  if(kind==='pencil'){
    ctx.translate(cx,cy+1);
    ctx.beginPath();ctx.moveTo(-2.7,19);ctx.lineTo(2.7,19);ctx.lineTo(0,25);ctx.closePath();ctx.fillStyle='#2C2630';ctx.fill();
    ctx.beginPath();ctx.moveTo(-5.2,9);ctx.lineTo(5.2,9);ctx.lineTo(2.8,17);ctx.lineTo(-2.8,17);ctx.closePath();ctx.fillStyle='#FFD89B';ctx.fill();
    g=ctx.createLinearGradient(-6,0,6,0);g.addColorStop(0,'#FFFDF4');g.addColorStop(.55,'#FFF0D2');g.addColorStop(1,'#EBCB9A');rr(-5.4,-15,10.8,25,2.5);ctx.fillStyle=g;ctx.fill();
    ctx.fillStyle='rgba(110,55,15,.22)';ctx.fillRect(1.9,-14,1.4,23);ctx.fillStyle='#F08F45';ctx.fillRect(-5.2,-15,10.4,4);
    ctx.beginPath();ctx.moveTo(-4.6,-7);ctx.lineTo(-4.6,2);ctx.lineWidth=1.6;ctx.strokeStyle='rgba(255,255,255,.6)';ctx.stroke();
  }else{
    ctx.translate(cx,cy+1.5);
    rr(-5,9,4.6,8,2);ctx.fillStyle='#FFF2DE';ctx.fill();rr(1,9,4.6,8,2);ctx.fill();
    g=ctx.createLinearGradient(-9,-11,9,11);g.addColorStop(0,'#FFFAF0');g.addColorStop(.55,'#FFF0DD');g.addColorStop(1,'#E6C8A8');rr(-10,-11,20,22,6);ctx.fillStyle=g;ctx.fill();
    ctx.save();rr(-10,-11,20,22,6);ctx.clip();g=ctx.createLinearGradient(-10,0,10,0);g.addColorStop(0,'#9CEBFA');g.addColorStop(1,'#37A8CE');ctx.fillStyle=g;ctx.fillRect(-11,3,22,6.5);ctx.fillStyle='rgba(255,255,255,.6)';ctx.fillRect(-11,4.2,22,1.4);ctx.restore();
    rr(-10,-11,20,22,6);ctx.strokeStyle='rgba(105,45,25,.28)';ctx.lineWidth=1.3;ctx.stroke();
  }
  ctx.restore();
}
function inkBar(x,y,w,h,pct,accent){
  rr(x,y,w,h,h/2);ctx.fillStyle='#191319';ctx.fill();ctx.strokeStyle='rgba(255,255,255,.10)';ctx.lineWidth=1.2;ctx.stroke();
  const fw=Math.max(h,w*pct);
  ctx.save();rr(x,y,w,h,h/2);ctx.clip();
  const g=ctx.createLinearGradient(0,y,0,y+h);g.addColorStop(0,accent.light);g.addColorStop(.5,accent.main);g.addColorStop(1,accent.dark);
  rr(x+1,y+1,fw-1,h-2,(h-2)/2);ctx.fillStyle=g;ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.40)';rr(x+6,y+2.6,Math.max(4,fw-12),h*.30,h*.15);ctx.fill();
  ctx.fillStyle='rgba(65,22,8,.22)';rr(x+5,y+h-4.2,Math.max(4,fw-10),2.4,1.2);ctx.fill();
  ctx.restore();
}
function playerChip(x,kind,label,pct,accent,warm){
  hudPill(x,10,228,62,warm);
  miniAvatar(x+23,41,kind);
  ctx.textBaseline='alphabetic';ctx.textAlign='left';ls('.5px');font(18,800);ctx.fillStyle='#FFF2DE';ctx.fillText(label,x+52,32);ls('0px');
  ctx.textAlign='right';font(21,900);ctx.fillStyle=accent.light;ctx.fillText(pct+'%',x+212,33);ctx.textAlign='left';
  inkBar(x+52,41,160,16,pct/100,accent);
}

function drawPit(){
  ctx.save();
  const p=new Path2D();
  p.moveTo(374,421);p.bezierCurveTo(390,409,406,421,424,416);p.bezierCurveTo(456,409,472,421,503,416);p.bezierCurveTo(540,410,558,421,585,418);
  p.bezierCurveTo(591,468,584,510,588,556);p.bezierCurveTo(591,602,580,640,566,651);p.bezierCurveTo(548,658,526,646,504,653);p.bezierCurveTo(468,660,448,646,420,653);p.bezierCurveTo(400,657,386,649,380,635);
  p.bezierCurveTo(372,600,382,570,375,540);p.bezierCurveTo(369,500,379,460,374,421);p.closePath();
  ctx.shadowColor='rgba(42,20,6,.38)';ctx.shadowBlur=10;ctx.shadowOffsetY=5;ctx.fillStyle='#3A241C';ctx.fill(p);ctx.shadowColor='transparent';
  ctx.save();ctx.clip(p);
  let g=ctx.createLinearGradient(0,414,0,656);g.addColorStop(0,'#1F1517');g.addColorStop(.32,'#35211D');g.addColorStop(.72,'#5B3A29');g.addColorStop(1,'#754C31');
  ctx.fillStyle=g;ctx.fillRect(360,405,240,260);
  g=ctx.createLinearGradient(0,414,0,500);g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(360,405,240,100);
  for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(388+i*6,636-i*7);ctx.quadraticCurveTo(480,621-i*7,584-i*5,634-i*7);ctx.lineWidth=2;ctx.strokeStyle='rgba(28,14,10,.28)';ctx.stroke()}
  ctx.restore();
  ctx.lineWidth=5.5;ctx.strokeStyle='#F3DFB8';ctx.stroke(p);
  ctx.lineWidth=1.6;ctx.strokeStyle='rgba(94,62,30,.5)';ctx.stroke(p);
  ctx.restore();
}
const GOLD={tl:'#FFE3A9',top:'#F4C278',bot:'#E7A658',side:'#D18440',deep:'#A95C2B',rim:'rgba(255,244,218,.62)'};
const CORAL={tl:'#FFC7AA',top:'#F39A7A',bot:'#E27C61',side:'#C9624F',deep:'#9C4439',rim:'rgba(255,240,224,.62)'};
function drawPlate(){
  const cx=792,y=342,w=64,h=26,th=8;
  ctx.save();ctx.shadowColor='rgba(50,23,8,.38)';ctx.shadowBlur=7;ctx.shadowOffsetX=4;ctx.shadowOffsetY=6;rr(cx-w/2+2,y+th,w,h,12);ctx.fillStyle='#23575F';ctx.fill();ctx.restore();
  rr(cx-w/2+2,y+th,w,h,12);let g=ctx.createLinearGradient(0,y+h,0,y+h+th);g.addColorStop(0,'#3E8A8D');g.addColorStop(1,'#23575F');ctx.fillStyle=g;ctx.fill();
  g=ctx.createLinearGradient(cx-w/2,y,cx+w/2,y+h);g.addColorStop(0,'#A8E2D9');g.addColorStop(.5,'#6DBDB7');g.addColorStop(1,'#449497');
  rr(cx-w/2,y,w,h,12);ctx.fillStyle=g;ctx.fill();
  ctx.beginPath();ctx.moveTo(cx-w/2+11,y+4);ctx.lineTo(cx+w/2-11,y+4);ctx.lineWidth=2.2;ctx.strokeStyle='rgba(255,255,248,.58)';ctx.stroke();
  ctx.save();ctx.shadowColor='rgba(255,200,90,.8)';ctx.shadowBlur=11;rr(cx-19,y+5,38,12,6);ctx.fillStyle='#9B5A20';ctx.fill();ctx.restore();
  g=ctx.createLinearGradient(0,y+3,0,y+18);g.addColorStop(0,'#FFF1B2');g.addColorStop(.45,'#FFCE63');g.addColorStop(1,'#F0A238');
  rr(cx-18,y+3,36,11,5.5);ctx.fillStyle=g;ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.6)';rr(cx-13,y+5,24,2.6,1.3);ctx.fill();
  ctx.beginPath();ctx.moveTo(cx-4,y+10);ctx.lineTo(cx,y+7);ctx.lineTo(cx+4,y+10);ctx.lineWidth=2;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='rgba(120,62,18,.75)';ctx.stroke();
  for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(829+i*5.2,353,2.25,0,6.283);ctx.fillStyle='rgba(255,214,120,.9)';ctx.fill()}
}
function drawGate(){
  const cx=878,top=220,base=344,w=74;
  ctx.save();ctx.translate(cx+7,base-1);ctx.scale(1,.2);let g=ctx.createRadialGradient(0,0,4,0,0,46);g.addColorStop(0,'rgba(46,22,8,.42)');g.addColorStop(1,'rgba(46,22,8,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,46,0,6.283);ctx.fill();ctx.restore();
  ctx.save();ctx.shadowColor='rgba(46,22,8,.42)';ctx.shadowBlur=10;ctx.shadowOffsetX=7;ctx.shadowOffsetY=7;
  arch(cx,top,base,w);g=ctx.createLinearGradient(cx-w/2,top,cx+w/2,base);g.addColorStop(0,'#FFDF9A');g.addColorStop(.45,'#E9AE55');g.addColorStop(1,'#B97530');ctx.fillStyle=g;ctx.fill();ctx.restore();
  arch(cx,top+2.5,base-2,w-5);ctx.strokeStyle='rgba(255,247,225,.50)';ctx.lineWidth=2;ctx.stroke();
  arch(cx,top+9,base,w-18);ctx.fillStyle='#2B1E22';ctx.fill();
  ctx.save();arch(cx,top+9,base,w-18);ctx.clip();
  g=ctx.createLinearGradient(0,top+9,0,base);g.addColorStop(0,'#1E1518');g.addColorStop(.55,'#362522');g.addColorStop(1,'#53372C');ctx.fillStyle=g;ctx.fillRect(cx-36,top,72,base-top+2);
  g=ctx.createLinearGradient(0,base-44,0,base);g.addColorStop(0,'rgba(255,188,104,0)');g.addColorStop(1,'rgba(255,188,104,.25)');ctx.fillStyle=g;ctx.fillRect(cx-36,base-46,72,48);
  ctx.restore();
  const barBottom=base-w*.72;
  for(const bx of [cx-12,cx,cx+12]){
    g=ctx.createLinearGradient(bx-3,0,bx+3,0);g.addColorStop(0,'#FFE6A8');g.addColorStop(.4,'#F2BC62');g.addColorStop(1,'#B77631');
    rr(bx-3.1,top+17,6.2,barBottom-top-14,3.1);ctx.fillStyle=g;ctx.fill();
  }
  g=ctx.createLinearGradient(0,barBottom-6,0,barBottom+2);g.addColorStop(0,'#FFE4A2');g.addColorStop(1,'#B77631');
  rr(cx-w/2+12,barBottom-3,w-24,7.5,3.75);ctx.fillStyle=g;ctx.fill();
  ctx.fillStyle='rgba(255,252,236,.5)';rr(cx-w/2+16,barBottom-1.6,w-32,1.8,.9);ctx.fill();
  ctx.beginPath();ctx.arc(cx,top+1,8,0,6.283);ctx.fillStyle='#FFD680';ctx.fill();ctx.beginPath();ctx.arc(cx-2,top-1,2.6,0,6.283);ctx.fillStyle='rgba(255,255,240,.7)';ctx.fill();
}
function drawDoor(cx,baseY,cs){
  const outerW=64,outerTop=baseY-115,leafW=52,leafTop=baseY-109,leafBase=baseY-2;
  ctx.save();ctx.translate(cx+8,baseY);ctx.scale(1,.22);let g=ctx.createRadialGradient(0,0,4,0,0,46);g.addColorStop(0,'rgba(46,22,8,.44)');g.addColorStop(1,'rgba(46,22,8,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,46,0,6.283);ctx.fill();ctx.restore();
  ctx.save();ctx.shadowColor='rgba(46,22,8,.46)';ctx.shadowBlur=10;ctx.shadowOffsetX=7;ctx.shadowOffsetY=8;
  arch(cx,outerTop,baseY,outerW);g=ctx.createLinearGradient(cx-outerW/2,outerTop,cx+outerW/2,baseY);g.addColorStop(0,'#FFF1CC');g.addColorStop(.5,cs.frame);g.addColorStop(1,cs.frameDark);ctx.fillStyle=g;ctx.fill();ctx.restore();
  arch(cx,outerTop+2.5,baseY-2,outerW-5);ctx.strokeStyle='rgba(255,250,232,.55)';ctx.lineWidth=2;ctx.stroke();
  arch(cx,leafTop,leafBase,leafW);ctx.fillStyle='#4D241C';ctx.fill();
  arch(cx,leafTop+2,leafBase-2,leafW-4);
  g=ctx.createLinearGradient(cx-leafW/2,leafTop,cx+leafW/2,leafBase);g.addColorStop(0,cs.light);g.addColorStop(.38,cs.main);g.addColorStop(1,cs.dark);ctx.fillStyle=g;ctx.fill();
  ctx.save();arch(cx,leafTop+2,leafBase-2,leafW-4);ctx.clip();
  for(const px of [cx-13,cx,cx+13]){ctx.fillStyle='rgba(88,32,14,.22)';ctx.fillRect(px-1,leafTop,2,leafBase-leafTop)}
  for(const px of [cx-12,cx+1,cx+14]){ctx.fillStyle='rgba(255,238,205,.16)';ctx.fillRect(px-1,leafTop,1.4,leafBase-leafTop)}
  g=ctx.createLinearGradient(0,leafBase-34,0,leafBase);g.addColorStop(0,'rgba(72,24,12,0)');g.addColorStop(1,'rgba(72,24,12,.26)');ctx.fillStyle=g;ctx.fillRect(cx-30,leafBase-36,60,38);
  g=ctx.createLinearGradient(cx-leafW/2,leafTop,cx+4,leafTop+60);g.addColorStop(0,'rgba(255,255,244,.32)');g.addColorStop(1,'rgba(255,255,244,0)');ctx.fillStyle=g;ctx.fillRect(cx-30,leafTop,36,70);
  ctx.restore();
  arch(cx,leafTop+2,leafBase-2,leafW-4);ctx.strokeStyle='rgba(83,32,14,.36)';ctx.lineWidth=1.7;ctx.stroke();
  ctx.beginPath();ctx.arc(cx+15,leafBase-41,4.6,0,6.283);ctx.fillStyle='#FFD670';ctx.fill();ctx.strokeStyle='rgba(100,55,15,.65)';ctx.lineWidth=1.4;ctx.stroke();ctx.beginPath();ctx.arc(cx+13.6,leafBase-42.4,1.5,0,6.283);ctx.fillStyle='rgba(255,255,242,.8)';ctx.fill();
  const px=cx-3,py=outerTop-37;
  ctx.beginPath();ctx.moveTo(px,py+8);ctx.lineTo(px,outerTop+6);ctx.lineWidth=3.2;ctx.lineCap='round';ctx.strokeStyle='#6B4727';ctx.stroke();
  ctx.beginPath();ctx.arc(px,py+4,4.2,0,6.283);ctx.fillStyle='#FFD67A';ctx.fill();ctx.strokeStyle='rgba(98,55,18,.6)';ctx.lineWidth=1.3;ctx.stroke();
  ctx.save();ctx.shadowColor='rgba(46,22,8,.32)';ctx.shadowBlur=5;ctx.shadowOffsetX=3;ctx.shadowOffsetY=3;flagPath(px+2,py-6);g=ctx.createLinearGradient(px,py-8,px+30,py+14);g.addColorStop(0,cs.flagLight);g.addColorStop(1,cs.flag);ctx.fillStyle=g;ctx.fill();ctx.restore();
  flagPath(px+2,py-6);ctx.strokeStyle='rgba(100,38,20,.25)';ctx.lineWidth=1.2;ctx.stroke();
  ctx.beginPath();ctx.moveTo(px+5,py-3);ctx.quadraticCurveTo(px+14,py-5,px+24,py-1);ctx.lineWidth=1.6;ctx.strokeStyle='rgba(255,246,225,.55)';ctx.stroke();
}

/* ---------- INK BRIDGE: glossy graphite strands ---------- */

function drawCharacter(kind, p, ox, oy, t, bodyCol, sleeveCol, offX=0, action=false){
  const k = t / 126; // scale to 1.5 tiles tall
  const x = ox + (p.x + offX) * t;
  const y = oy + p.y * t;
  if(kind === 'pencil') drawPencil(x, y, k);
  else drawEraser(x, y, k);
  if(action){
    ctx.strokeStyle = kind==='pencil' ? '#d98200' : '#4a90d9';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([4,4]);
    ctx.beginPath(); ctx.arc(x, y - t*0.5, t*0.7, 0, Math.PI*2); ctx.stroke();
    ctx.setLineDash([]);
  }
}


function rebuildBoard(){
  if(!gameState || !bgCtx) return;
  const g = gameState;
  const lvl = LEVELS[currentLevel];
  const {x:ox,y:oy,t} = origin();
  // warm wooden desk (mockup style)
  const deskGrd = bgCtx.createLinearGradient(0,0,canvas.width,canvas.height);
  deskGrd.addColorStop(0,'#D49A5A'); deskGrd.addColorStop(0.45,'#BE8045'); deskGrd.addColorStop(1,'#9F6333');
  bgCtx.fillStyle = deskGrd; bgCtx.fillRect(0,0,canvas.width,canvas.height);
  // plank lines
  const plank=180;
  for(let p=0;p<4;p++){
    const y0=p*plank;
    bgCtx.fillStyle=p%2?'rgba(255,220,170,.045)':'rgba(70,35,12,.045)'; bgCtx.fillRect(0,y0,canvas.width,plank);
    if(p>0){ bgCtx.fillStyle='rgba(78,40,16,.36)'; bgCtx.fillRect(0,y0-1,canvas.width,2.5); bgCtx.fillStyle='rgba(255,225,175,.13)'; bgCtx.fillRect(0,y0+2,canvas.width,1.5); }
  }
  // lamp glow top-left
  const lamp = bgCtx.createRadialGradient(canvas.width*0.12, canvas.height*0.05, 20, canvas.width*0.12, canvas.height*0.05, canvas.width*0.6);
  lamp.addColorStop(0,'rgba(255,232,180,.62)'); lamp.addColorStop(0.38,'rgba(255,212,145,.25)'); lamp.addColorStop(1,'rgba(255,200,120,0)');
  bgCtx.fillStyle = lamp; bgCtx.fillRect(0,0,canvas.width,canvas.height);
  // vignette
  const vig = bgCtx.createRadialGradient(canvas.width/2,canvas.height/2, canvas.width*0.3, canvas.width/2,canvas.height/2,canvas.width*0.7);
  vig.addColorStop(0,'rgba(34,15,5,0)'); vig.addColorStop(0.62,'rgba(34,15,5,.10)'); vig.addColorStop(1,'rgba(30,13,4,.52)');
  bgCtx.fillStyle = vig; bgCtx.fillRect(0,0,canvas.width,canvas.height);
  bgCtx.fillStyle = lamp; bgCtx.fillRect(0,0,canvas.width,canvas.height);
  // cream paper sheet with shadow (mockup style)
  const sheetX = ox-10, sheetY = oy-10, sheetW = g.width*t+20, sheetH = g.height*t+20, sheetR = 14;
  // shadow
  bgCtx.save(); bgCtx.shadowColor='rgba(40,19,5,.58)'; bgCtx.shadowBlur=26; bgCtx.shadowOffsetX=10; bgCtx.shadowOffsetY=17;
  bgCtx.fillStyle='#B17B44'; bgCtx.beginPath(); bgCtx.roundRect(sheetX+10, sheetY+10, sheetW, sheetH, sheetR); bgCtx.fill();
  bgCtx.restore();
  // paper gradient
  const paperGrd = bgCtx.createLinearGradient(sheetX, sheetY, sheetX+sheetW, sheetY+sheetH);
  paperGrd.addColorStop(0,'#FFFAE9'); paperGrd.addColorStop(0.28,'#FDF2D8'); paperGrd.addColorStop(0.64,'#F8E8C5'); paperGrd.addColorStop(1,'#EDD5A9');
  bgCtx.fillStyle = paperGrd; bgCtx.beginPath(); bgCtx.roundRect(sheetX, sheetY, sheetW, sheetH, sheetR); bgCtx.fill();
  // ruled lines
  bgCtx.strokeStyle = 'rgba(142,111,70,.30)'; bgCtx.lineWidth = 2.2;
  for(let j=1;j<g.height;j++){ bgCtx.beginPath(); bgCtx.moveTo(sheetX+4, oy+j*t+0.5); bgCtx.quadraticCurveTo(ox+g.width*t/2, oy+j*t+2, sheetX+sheetW-4, oy+j*t+0.5); bgCtx.stroke(); }
  bgCtx.strokeStyle = 'rgba(255,251,237,.40)'; bgCtx.lineWidth = 1.4;
  for(let j=1;j<g.height;j++){ bgCtx.beginPath(); bgCtx.moveTo(sheetX+4, oy+j*t+3.5); bgCtx.quadraticCurveTo(ox+g.width*t/2, oy+j*t+5.5, sheetX+sheetW-4, oy+j*t+4.5); bgCtx.stroke(); }
  // paper edge
  bgCtx.strokeStyle = 'rgba(126,89,47,.34)'; bgCtx.lineWidth = 2; bgCtx.beginPath(); bgCtx.roundRect(sheetX, sheetY, sheetW, sheetH, sheetR); bgCtx.stroke();
  // inner shadow top
  const grd = bgCtx.createLinearGradient(sheetX, sheetY, sheetX, sheetY+12);
  grd.addColorStop(0, 'rgba(120,90,50,0.08)'); grd.addColorStop(1, 'rgba(120,90,50,0)');
  bgCtx.fillStyle = grd; bgCtx.fillRect(sheetX+sheetR, sheetY+2, sheetW-sheetR*2, 10);

  const plateOwner = {};
  for(const sw of g.switches){ plateOwner[sw.plate[0]+','+sw.plate[1]] = sw.owner; }

  for(let y=0;y<g.height;y++){
    for(let x=0;x<g.width;x++){
      const code = g.grid[y][x];
      const px = ox+x*t, py=oy+y*t;
      const __solidCodes = new Set(['#','p','f','i','o','=','g']);
      function __isSolidCode(c){ return __solidCodes.has(c); }
      const isBorder = (x===0||x===g.width-1||y===0||y===g.height-1);
      if(code==='#' || code==='p'){
        const ledge = !isBorder && (y>0 && g.grid[y-1][x]==='.');
        const leftAir  = (x>0) && !__isSolidCode(g.grid[y][x-1]);
        const rightAir = (x<g.width-1) && !__isSolidCode(g.grid[y][x+1]);
        const topAir   = (y>0) && !__isSolidCode(g.grid[y-1][x]);
        const botAir   = (y<g.height-1) && !__isSolidCode(g.grid[y+1][x]);
        const r = Math.max(3, t*0.12);
        const tl = (leftAir && topAir) ? r : 0;
        const tr = (rightAir && topAir) ? r : 0;
        const br = (rightAir && botAir) ? r : 0;
        const bl = (leftAir && botAir) ? r : 0;
        if(ledge){
          bgCtx.save(); bgCtx.shadowColor='rgba(36,17,5,0.35)'; bgCtx.shadowBlur=6; bgCtx.shadowOffsetY=3;
          bgCtx.fillStyle='#9D572A'; bgCtx.beginPath(); bgCtx.roundRect(px+1, py+t*0.82, t-2, t*0.18, [0,0,br,bl]); bgCtx.fill();
          bgCtx.restore();
          bgCtx.fillStyle='#D18440'; bgCtx.beginPath(); bgCtx.roundRect(px+1, py+t*0.82, t-2, t*0.18, [0,0,br,bl]); bgCtx.fill();
          const g2 = bgCtx.createLinearGradient(px, py, px, py+t);
          g2.addColorStop(0, '#FFE3A9'); g2.addColorStop(0.35, '#F4C278'); g2.addColorStop(0.7, '#E7A658'); g2.addColorStop(1, '#D18440');
          bgCtx.fillStyle = g2; bgCtx.beginPath(); bgCtx.roundRect(px, py, t, t*0.82+1, [tl,tr,0,0]); bgCtx.fill();
          bgCtx.fillStyle='rgba(255,244,218,0.62)'; bgCtx.beginPath(); bgCtx.roundRect(px+3, py+2, t-6, 3, 2); bgCtx.fill();
        } else {
          bgCtx.save(); bgCtx.shadowColor='rgba(46,23,9,.38)'; bgCtx.shadowBlur=9; bgCtx.shadowOffsetX=7; bgCtx.shadowOffsetY=6;
          bgCtx.fillStyle='#2B656D'; bgCtx.beginPath(); bgCtx.roundRect(px, py, t, t, [tl,tr,br,bl]); bgCtx.fill();
          bgCtx.restore();
          const g2 = bgCtx.createLinearGradient(0, py, 0, py+t);
          g2.addColorStop(0, '#408D8F'); g2.addColorStop(1, '#2B656D');
          bgCtx.fillStyle = g2; bgCtx.beginPath(); bgCtx.roundRect(px, py, t, t, [tl,tr,br,bl]); bgCtx.fill();
          if(topAir){
            const gl = bgCtx.createLinearGradient(px, py, px+t, py+t*0.22);
            gl.addColorStop(0,'#C2EEE5'); gl.addColorStop(0.55,'#8AD3C9'); gl.addColorStop(1,'#5FB4AD');
            bgCtx.fillStyle = gl; bgCtx.beginPath(); bgCtx.roundRect(px, py, t, t*0.22, [tl,tr,0,0]); bgCtx.fill();
            bgCtx.beginPath(); bgCtx.moveTo(px+3, py+t*0.22); bgCtx.lineTo(px+t-3, py+t*0.22); bgCtx.lineWidth=2; bgCtx.strokeStyle='rgba(8,38,44,.35)'; bgCtx.stroke();
            bgCtx.beginPath(); bgCtx.moveTo(px+(tl?3:0), py+4); bgCtx.lineTo(px+t-(tr?3:0), py+4); bgCtx.lineWidth=2.4; bgCtx.lineCap='round'; bgCtx.strokeStyle='rgba(255,255,248,.62)'; bgCtx.stroke();
          }
          const brick = Math.max(8, t*0.6);
          bgCtx.save(); bgCtx.beginPath(); bgCtx.roundRect(px, py, t, t, [tl,tr,br,bl]); bgCtx.clip();
          for(let ly=py+brick; ly<py+t-2; ly+=brick){
            bgCtx.fillStyle='rgba(255,255,255,.09)'; bgCtx.fillRect(px, ly, t, 2);
            bgCtx.fillStyle='rgba(7,31,38,.20)'; bgCtx.fillRect(px, ly+2, t, 2.5);
          }
          bgCtx.fillStyle='rgba(255,250,230,.26)'; bgCtx.fillRect(px, py, Math.max(2,t*0.06), t);
          bgCtx.restore();
        }
      } else if(code==='i'){      } else if(code==='i'){
        const r = Math.max(2, t*0.14);
        bgCtx.fillStyle = '#f0e6d2';
        bgCtx.beginPath(); bgCtx.roundRect(px+1, py+1, t-2, t-2, r); bgCtx.fill();
        bgCtx.strokeStyle = '#c9b89a'; bgCtx.lineWidth = 1.5;
        bgCtx.beginPath(); bgCtx.roundRect(px+1, py+1, t-2, t-2, r); bgCtx.stroke();
        bgCtx.strokeStyle = 'rgba(180,160,130,0.35)'; bgCtx.lineWidth = 1;
        for(let k=4;k<t-4;k+=5){ bgCtx.beginPath(); bgCtx.moveTo(px+4, py+k); bgCtx.lineTo(px+t-4, py+k); bgCtx.stroke(); }
      } else if(code==='i'){
        bgCtx.fillStyle = '#f7f2e8';
        bgCtx.fillRect(px,py,t,t);
      } else if(code==='f'){
        bgCtx.fillStyle = 'rgba(230,210,170,0.7)';
        bgCtx.fillRect(px+2,py+2,t-4,t-4);
        bgCtx.strokeStyle = '#b8a888';
        bgCtx.setLineDash([4,4]);
        bgCtx.strokeRect(px+2,py+2,t-4,t-4);
        bgCtx.setLineDash([]);
      } else if(code==='g'){
        const open = g.openGates.has(x+','+y);
        if(!open){
          // gate flush with ledge top
          bgCtx.fillStyle = '#d8cfc0';
          bgCtx.fillRect(px+ t*0.28, py + t*0.05, t*0.44, t*0.95);
          bgCtx.strokeStyle = '#8a8278'; bgCtx.lineWidth=1.5; bgCtx.strokeRect(px+t*0.28, py+t*0.05, t*0.44, t*0.95);
          bgCtx.strokeStyle = 'rgba(138,130,120,0.5)'; bgCtx.lineWidth=1;
          for(let k=0;k<t*0.95;k+=t*0.18){ bgCtx.beginPath(); bgCtx.moveTo(px+t*0.28, py+t*0.05+k); bgCtx.lineTo(px+t*0.72, py+t*0.05+k); bgCtx.stroke(); }
        }
      } else if(code==='o'){
        const owner = plateOwner[x+','+y] || 'pencil';
        const col = owner==='pencil' ? '#ffd27a' : '#9ec5f0';
        bgCtx.fillStyle = col;
        bgCtx.beginPath(); bgCtx.ellipse(px+t/2, py+t*0.85, t*0.38, t*0.15, 0, 0, Math.PI*2); bgCtx.fill();
        bgCtx.strokeStyle = '#8a8278'; bgCtx.lineWidth=2; bgCtx.stroke();
        bgCtx.fillStyle = 'rgba(255,255,255,0.6)';
        bgCtx.beginPath(); bgCtx.ellipse(px+t/2 - t*0.08, py+t*0.82, t*0.1, t*0.04, 0, 0, Math.PI*2); bgCtx.fill();
      } else if(code==='^'){
        for(let k=0;k<3;k++){
          const cx = px + (k+0.5)*t/3;
          bgCtx.fillStyle = '#c9c2b8';
          bgCtx.beginPath();
          bgCtx.moveTo(cx - t*0.13, py+t);
          bgCtx.lineTo(cx, py+t*0.42);
          bgCtx.lineTo(cx + t*0.13, py+t);
          bgCtx.closePath();
          bgCtx.fill();
          bgCtx.strokeStyle = '#8a8278'; bgCtx.lineWidth=1.5; bgCtx.stroke();
          // tiny face
          bgCtx.fillStyle='#5a5248';
          bgCtx.beginPath(); bgCtx.arc(cx-t*0.04, py+t*0.78, t*0.025, 0, Math.PI*2); bgCtx.fill();
          bgCtx.beginPath(); bgCtx.arc(cx+t*0.04, py+t*0.78, t*0.025, 0, Math.PI*2); bgCtx.fill();
        }
      }
    }
  }

  // soft shadow band under ledges (air directly below a solid tile); enclosed air stays cream
  for(let y=0;y<g.height;y++){
    for(let x=0;x<g.width;x++){
      if(g.grid[y][x] !== '.') continue;
      const hasSolidAbove = y>0 && (g.grid[y-1][x]==='#' || g.grid[y-1][x]==='p' || g.grid[y-1][x]==='f' || g.grid[y-1][x]==='i' || g.grid[y-1][x]==='o' || g.grid[y-1][x]==='=');
      if(!hasSolidAbove) continue;
      const px = ox+x*t, py = oy+y*t;
      const sh = bgCtx.createLinearGradient(px, py, px, py+Math.min(10, t*0.25));
      sh.addColorStop(0, 'rgba(40,20,6,0.22)');
      sh.addColorStop(1, 'rgba(40,20,6,0)');
      bgCtx.fillStyle = sh;
      bgCtx.fillRect(px, py, t, Math.min(10, t*0.25));
    }
  }
  // doors
  for(const [key,door,col,cs] of [['pencil',lvl.pencilDoor,'#ffb347',{frame:'#F5C47B',frameDark:'#BC7833',light:'#FFC76B',main:'#F09A3B',dark:'#D27629',flag:'#F18A29',flagLight:'#FFC66A'}],
                                  ['eraser',lvl.eraserDoor,'#ff8fab',{frame:'#F6B9CE',frameDark:'#C27997',light:'#FFBDD7',main:'#F17FA8',dark:'#D25C8A',flag:'#EC6D9D',flagLight:'#FFB4D2'}]]){
    if(!door) continue;
    const dx = ox + (door[0]+0.5)*t;
    const dy = oy + door[1]*t;
    // door frame
    bgCtx.fillStyle = cs.frame;
    bgCtx.beginPath(); bgCtx.roundRect(dx-t*0.35, dy, t*0.7, t, 8); bgCtx.fill();
    bgCtx.fillStyle = cs.frameDark;
    bgCtx.beginPath(); bgCtx.roundRect(dx-t*0.35, dy+t*0.85, t*0.7, t*0.15, 4); bgCtx.fill();
    // door panel
    const doorGrad = bgCtx.createLinearGradient(dx-t*0.25, dy, dx+t*0.25, dy+t);
    doorGrad.addColorStop(0, cs.light); doorGrad.addColorStop(0.5, cs.main); doorGrad.addColorStop(1, cs.dark);
    bgCtx.fillStyle = doorGrad;
    bgCtx.beginPath(); bgCtx.roundRect(dx-t*0.28, dy+t*0.05, t*0.56, t*0.8, 6); bgCtx.fill();
    // knob
    bgCtx.fillStyle = 'rgba(255,246,220,0.9)';
    bgCtx.beginPath(); bgCtx.arc(dx+t*0.15, dy+t*0.5, t*0.06, 0, Math.PI*2); bgCtx.fill();
    // flag
    bgCtx.fillStyle = cs.flag;
    bgCtx.beginPath();
    bgCtx.moveTo(dx, dy-t*0.1);
    bgCtx.lineTo(dx+t*0.25, dy+t*0.05);
    bgCtx.lineTo(dx, dy+t*0.2);
    bgCtx.closePath(); bgCtx.fill();
    bgCtx.fillStyle = cs.flagLight;
    bgCtx.beginPath();
    bgCtx.moveTo(dx, dy-t*0.05);
    bgCtx.lineTo(dx+t*0.15, dy+t*0.02);
    bgCtx.lineTo(dx, dy+t*0.1);
    bgCtx.closePath(); bgCtx.fill();
  }

}

function drawWorld(){
  if(!gameState || !ctx) return;
  const g = gameState;
  const lvl = LEVELS[currentLevel];
  const {x:ox,y:oy,t} = origin();
  if(boardDirty || !bgCanvas || bgCanvas.width !== canvas.width || bgCanvas.height !== canvas.height){
    ensureBg();
    if(bgCanvas.width !== canvas.width || bgCanvas.height !== canvas.height){ bgCanvas.width = canvas.width; bgCanvas.height = canvas.height; }
    rebuildBoard();
    boardDirty = false;
  }
  ctx.drawImage(bgCanvas, 0, 0);
  // render freehand ink strokes as one continuous warm pencil line
  if(g.inkStrokes && g.inkStrokes.length){
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for(const stroke of g.inkStrokes){
      if(!stroke || stroke.length < 2) continue;
      // soft shadow under the line
      ctx.strokeStyle = 'rgba(40,25,10,0.25)';
      ctx.lineWidth = Math.max(6, t*0.45);
      ctx.beginPath();
      stroke.forEach((pt,i)=>{ const x=ox+pt.x*t; const y=oy+pt.y*t; if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y); });
      ctx.stroke();
      // main line: one continuous warm pencil stroke, width grows slightly with speed
      ctx.strokeStyle = '#3a2510';
      ctx.lineWidth = Math.max(4, t*0.35);
      ctx.beginPath();
      stroke.forEach((pt,i)=>{
        const x=ox+pt.x*t; const y=oy+pt.y*t;
        if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
      });
      ctx.stroke();
    }
    ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  }

  const pp = g.players.pencil, ep = g.players.eraser;
  const overlap = Math.abs(pp.x - ep.x) < 0.75 && Math.abs(pp.y - ep.y) < 0.9;
  const pOff = overlap ? -0.28 : 0;
  const eOff = overlap ? 0.28 : 0;
  drawCharacter('pencil', pp, ox, oy, t, '#f5a623', '#d98200', pOff, phoneInputs[0].draw);
  drawCharacter('eraser', ep, ox, oy, t, '#e889a8', '#4a90d9', eOff, phoneInputs[1].rub);
}

let lastTime = performance.now();
function tvLoop(now){
  if(mode==='tv' && peerCount>=2 && !started){ started=true; startMusic(); setTimeout(()=>{ let n=3; showCountdown(n); const iv=setInterval(()=>{ n--; if(n<=0){ clearInterval(iv); startLevel(currentLevel); } else showCountdown(n); }, 900); }, 400); }
  const dt = Math.min(0.05, (now-lastTime)/1000);
  lastTime = now;
  // Pause is driven by the phone Pause buttons (latching) and by a dropped phone.
  const wantUserPause = !!(phoneInputs[0].pause || phoneInputs[1].pause);
  if(wantUserPause !== pausedByUser){
    pausedByUser = wantUserPause;
    broadcast({type:'paused', paused: pausedByUser || pausedByDrop});
  }
  // draw avatars
  for(const [id, kind] of [['hudAvatarP','pencil'],['hudAvatarE','eraser']]){
    const canvas = document.getElementById(id);
    if(canvas){
      const c = canvas.getContext('2d');
      const r = 19;
      c.clearRect(0,0,38,38);
      const grad = c.createRadialGradient(r-r*0.3, r-r*0.35, 1, r, r, r+1);
      if(kind==='pencil'){ grad.addColorStop(0,'#FFD477'); grad.addColorStop(0.5,'#F6A137'); grad.addColorStop(1,'#CC6A1E'); }
      else { grad.addColorStop(0,'#FFD2E2'); grad.addColorStop(0.5,'#F68FB4'); grad.addColorStop(1,'#CE5C87'); }
      c.beginPath(); c.arc(r,r,r,0,Math.PI*2); c.fillStyle=grad; c.fill();
      c.strokeStyle='rgba(255,244,224,0.85)'; c.lineWidth=2; c.stroke();
      c.save(); c.beginPath(); c.arc(r,r,r-1.6,0,Math.PI*2); c.clip();
      c.translate(r,r); const s=r/23; c.scale(s,s);
      if(kind==='pencil'){
        c.translate(0,1);
        c.beginPath(); c.moveTo(-2.7,19); c.lineTo(2.7,19); c.lineTo(0,25); c.closePath(); c.fillStyle='#2C2630'; c.fill();
        c.beginPath(); c.moveTo(-5.2,9); c.lineTo(5.2,9); c.lineTo(2.8,17); c.lineTo(-2.8,17); c.closePath(); c.fillStyle='#FFD89B'; c.fill();
      } else {
        c.translate(0,1.5);
        c.fillStyle='#FFF2DE'; c.beginPath(); c.roundRect(-5,9,4.6,8,2); c.fill(); c.beginPath(); c.roundRect(1,9,4.6,8,2); c.fill();
      }
      c.restore();
    }
  }

  const paused = pausedByUser || pausedByDrop;
  // Apply held input every frame; clear a slot after 500 ms with no frame.
  for (const slot of [0, 1]) {
    if (Date.now() - (lastPhoneInputTime[slot] || 0) > 500) {
      phoneInputs[slot] = { left:false, right:false, draw:false, rub:false, pause:false, drawStroke:[], rubStroke:[] };
      lastPhoneInput[slot] = null;
    } else if (lastPhoneInput[slot]) {
      applyPhoneInput(phoneInputs, slot, lastPhoneInput[slot]);
    }
  }
  if(gameState && !paused && !clearScreen && !levelSelect){
    const inputs = {
      pencil: { left: phoneInputs[0].left, right: phoneInputs[0].right, draw: phoneInputs[0].draw, rub: false, pause: false, drawStroke: phoneInputs[0].drawStroke || [] },
      eraser: { left: phoneInputs[1].left, right: phoneInputs[1].right, draw: false, rub: phoneInputs[1].rub, pause: false, rubStroke: phoneInputs[1].rubStroke || [] },
      pause: false
    };
    step(gameState, inputs, dt);
    for(const evv of gameState.events){
      if(evv==='draw'){ drawSound(); spawnParticles(gameState.players.pencil.x, gameState.players.pencil.y, '#f5a623', 6, 2); }
      if(evv==='rub'){ rubSound2(); spawnParticles(gameState.players.eraser.x, gameState.players.eraser.y, '#b0d4f1', 6, 2); }
      if(evv==='pop'){ breakSound(); boardDirty = true; }
      if(evv==='plate'){ plateSound(); }
      if(evv==='gate'){ gateSound(); boardDirty = true; }
      if(evv==='clear'){ clearSound(); spawnParticles(gameState.players.pencil.x, gameState.players.pencil.y, '#f5a623', 30, 6); spawnParticles(gameState.players.eraser.x, gameState.players.eraser.y, '#e889a8', 30, 6); }
      if(evv==='death'){ deathSound(); vibrate(220); spawnParticles(gameState.players.pencil.x, gameState.players.pencil.y, '#ff4444', 24, 5); spawnParticles(gameState.players.eraser.x, gameState.players.eraser.y, '#ff4444', 24, 5); }
      if(evv==='empty_ink' || evv==='empty_dust'){ emptySound(); vibrate(120); }
    }
    if(gameState.won && !clearScreen){
      clearScreen = true;
      showClear();
    }
    if(now - lastHudAt > 100){ lastHudAt = now; broadcastHud(); }
    if((gameState.players.pencil.vx!==0||gameState.players.eraser.vx!==0) && now-lastStepAt>260){ lastStepAt=now; stepSound(); }
  }
  // update particles
  for(const pt of particles){ pt.x += pt.vx*dt; pt.y += pt.vy*dt; pt.vy += 18*dt; pt.life -= dt; }
  particles = particles.filter(p=>p.life>0);
  drawWorld();
  // render particles
  if(gameState && ctx){
    const {x:ox,y:oy,t} = origin();
    for(const pt of particles){
      const a = Math.max(0, pt.life/pt.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(ox+pt.x*t, oy+pt.y*t, pt.size, 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if(!started && peerCount<2 && !levelSelect){
    if(overlayKind!=='room') showRoomCode();
  } else if(paused && !clearScreen && !levelSelect){
    if(overlayKind!=='pause') showPaused();
  } else if(overlayKind==='pause'){
    hideOverlay();
  }
  requestAnimationFrame(tvLoop);
}

// ---------- Phone side ----------
let phoneInputState = { left:false, right:false, draw:false, rub:false, pause:false, drawStroke:[], rubStroke:[] };
let phoneLastStrokeMsg = '';
let btnRubActive = false;
let phoneSlot = null;
let phoneChar = '';
let phoneLevel = 1;
let phoneLevelName = '';
let phoneMeterP = 5, phoneMeterE = 4;
let phonePencilPos = {x:0,y:0};
let phoneEraserPos = {x:0,y:0};
let phoneInkStrokes = [];
let phoneLevelIndex = 0;
let selectedLevelIndex = 0;

function onPhoneWelcome(msg){
  phoneSlot = msg.slot;
  phoneChar = msg.character;
  const roleEl = document.getElementById('phoneRoleName');
  if(roleEl) roleEl.textContent = (phoneChar==='pencil' ? T('charPencil') : T('charEraser')).toUpperCase();
  const roleSub = document.getElementById('phoneRoleSub');
  if(roleSub) roleSub.textContent = 'PLAYER ' + (phoneSlot === 0 ? 1 : 2);
  const ric = document.getElementById('roleIconCanvas');
  if(ric){
    const rc = ric.getContext('2d');
    const r = 25;
    rc.clearRect(0,0,50,50);
    // circle background
    const grad = rc.createRadialGradient(r-r*0.3, r-r*0.35, 1, r, r, r+1);
    if(phoneChar==='pencil'){ grad.addColorStop(0,'#FFD477'); grad.addColorStop(0.5,'#F6A137'); grad.addColorStop(1,'#CC6A1E'); }
    else { grad.addColorStop(0,'#FFD2E2'); grad.addColorStop(0.5,'#F68FB4'); grad.addColorStop(1,'#CE5C87'); }
    rc.beginPath(); rc.arc(r,r,r,0,Math.PI*2); rc.fillStyle=grad; rc.fill();
    rc.strokeStyle='rgba(255,244,224,0.85)'; rc.lineWidth=2; rc.stroke();
    rc.save(); rc.beginPath(); rc.arc(r,r,r-1.6,0,Math.PI*2); rc.clip();
    rc.translate(r,r); const s=r/23; rc.scale(s,s);
    if(phoneChar==='pencil'){
      rc.translate(0,1);
      rc.beginPath(); rc.moveTo(-2.7,19); rc.lineTo(2.7,19); rc.lineTo(0,25); rc.closePath(); rc.fillStyle='#2C2630'; rc.fill();
      rc.beginPath(); rc.moveTo(-5.2,9); rc.lineTo(5.2,9); rc.lineTo(2.8,17); rc.lineTo(-2.8,17); rc.closePath(); rc.fillStyle='#FFD89B'; rc.fill();
      const g2=rc.createLinearGradient(-6,0,6,0); g2.addColorStop(0,'#FFFDF4'); g2.addColorStop(0.55,'#FFF0D2'); g2.addColorStop(1,'#EBCB9A');
      rc.fillStyle=g2; rc.beginPath(); rc.roundRect(-5.4,-15,10.8,25,2.5); rc.fill();
      rc.fillStyle='rgba(110,55,15,0.22)'; rc.fillRect(1.9,-14,1.4,23); rc.fillStyle='#F08F45'; rc.fillRect(-5.2,-15,10.4,4);
    } else {
      rc.translate(0,1.5);
      rc.fillStyle='#FFF2DE'; rc.beginPath(); rc.roundRect(-5,9,4.6,8,2); rc.fill(); rc.beginPath(); rc.roundRect(1,9,4.6,8,2); rc.fill();
      const g2=rc.createLinearGradient(-9,-11,9,11); g2.addColorStop(0,'#FFFAF0'); g2.addColorStop(0.55,'#FFF0DD'); g2.addColorStop(1,'#E6C8A8');
      rc.fillStyle=g2; rc.beginPath(); rc.roundRect(-10,-11,20,22,6); rc.fill();
      rc.save(); rc.beginPath(); rc.roundRect(-10,-11,20,22,6); rc.clip();
      const g3=rc.createLinearGradient(-10,0,10,0); g3.addColorStop(0,'#9CEBFA'); g3.addColorStop(1,'#37A8CE');
      rc.fillStyle=g3; rc.fillRect(-11,3,22,6.5);
      rc.fillStyle='rgba(255,255,255,0.6)'; rc.fillRect(-11,4.2,22,1.4); rc.restore();
      rc.strokeStyle='rgba(105,45,25,0.28)'; rc.lineWidth=1.3; rc.beginPath(); rc.roundRect(-10,-11,20,22,6); rc.stroke();
    }
    rc.restore();
  }
  const roleLabel = document.getElementById('roleLabel');
  if(roleLabel) roleLabel.textContent = phoneChar==='pencil' ? T('draw').toUpperCase() : T('erase').toUpperCase();
  const padActionLabel = document.getElementById('padActionLabel');
  if(padActionLabel) padActionLabel.textContent = phoneChar==='pencil' ? T('draw').toUpperCase() : T('erase').toUpperCase();
  const btnActionEl = document.getElementById('btnAction');
  if(btnActionEl) btnActionEl.style.display = 'none';
  const roleHoldLeft = document.getElementById('roleHoldLeft');
  if(roleHoldLeft) roleHoldLeft.textContent = phoneChar==='pencil' ? 'PENCIL INK' : 'ERASER INK';
  const roleHoldRight = document.getElementById('roleHoldRight');
  if(roleHoldRight) roleHoldRight.textContent = phoneChar==='pencil' ? 'HOLD TO DRAW' : 'HOLD TO ERASE';
  const jp = document.getElementById('joinPanel'); if(jp) jp.style.display='none';
  const ph = document.getElementById('phoneHud'); if(ph) ph.style.display='block';
  const ct = document.getElementById('controller'); if(ct) ct.style.display='flex';
  const pb = document.getElementById('phoneBottom'); if(pb) pb.style.display='flex';
  const btn = document.getElementById('btnAction');
  if(btn){
    if(phoneChar==='pencil'){ btn.classList.add('pencil'); btn.classList.remove('eraser'); btn.querySelector('.icon').textContent='✎'; btn.querySelector('.label').textContent=T('draw'); }
    else { btn.classList.add('eraser'); btn.classList.remove('pencil'); btn.querySelector('.icon').textContent='⌫'; btn.querySelector('.label').textContent=T('erase'); }
  }
  const ml = document.getElementById('meterLabel'); if(ml) ml.textContent = phoneChar==='pencil' ? T('ink') : T('dust');
  const pmf = document.getElementById('phoneMeterFill'); if(pmf) pmf.style.background = phoneChar==='pencil' ? '#f5a623' : '#4a90d9';
  showPhoneMsg('');
}
function applyPhoneHud(msg){
  if(typeof msg.level==='number'){ phoneLevel=msg.level; }
  if(msg.name){ phoneLevelName=msg.name; }
  if(typeof msg.meterP==='number') phoneMeterP=msg.meterP;
  if(typeof msg.meterE==='number') phoneMeterE=msg.meterE;
  if(msg.pencilPos) phonePencilPos = msg.pencilPos;
  if(msg.eraserPos) phoneEraserPos = msg.eraserPos;
  if(msg.inkStrokes) phoneInkStrokes = msg.inkStrokes;
  if(typeof msg.level==='number') phoneLevelIndex = msg.level - 1;
  const meter = phoneChar==='pencil' ? phoneMeterP : phoneMeterE;
  const max = phoneChar==='pencil' ? 5 : 4;
  const rp = document.getElementById('phoneRolePct'); if(rp) rp.textContent = Math.round(meter/max*100)+'%';
  const pln = document.getElementById('padLevelName'); if(pln) pln.textContent = (phoneLevelName || ('LEVEL '+phoneLevel)).toUpperCase();
  const pmf = document.getElementById('phoneMeterFill'); if(pmf) pmf.style.width = (meter/max*100)+'%';
  const am = document.getElementById('phoneActionMeter'); if(am){ am.style.width = (meter/max*100)+'%'; am.style.background = phoneChar==='pencil' ? '#f5a623' : '#4a90d9'; }
  const rolePct = document.getElementById('rolePct'); if(rolePct){ rolePct.textContent = Math.round(meter/max*100)+'%'; rolePct.style.color = phoneChar==='pencil' ? '#FFD36A' : '#FFC1D8'; }
  const roleBarFill = document.getElementById('roleBarFill'); if(roleBarFill){ roleBarFill.style.width = (meter/max*100)+'%'; roleBarFill.style.background = phoneChar==='pencil' ? 'linear-gradient(180deg,#FFD36A,#FFA534)' : 'linear-gradient(180deg,#FFC1D8,#F888B2)'; }
  try { if(window.drawPadPreview) window.drawPadPreview(); } catch(e){}
  const nw = document.getElementById('nextWrap'); if(nw) nw.style.display = msg.won ? 'block' : 'none';
  if (msg.paused) { showPhoneMsg(T('paused')); phoneLastStrokeMsg = ''; }
  else if (msg.strokeMsg && msg.strokeMsg !== phoneLastStrokeMsg) { phoneLastStrokeMsg = msg.strokeMsg; showPhoneMsg(msg.strokeMsg); setTimeout(()=>{ if(phoneLastStrokeMsg===msg.strokeMsg){ showPhoneMsg(''); phoneLastStrokeMsg=''; } }, 2000); }
  else if (msg.won) showPhoneMsg(T('clear'));
  else showPhoneMsg('');
}
function showPhoneMsg(t){ const el=document.getElementById('phoneStatus'); if(el){ el.textContent=t||''; el.style.visibility = t ? 'visible' : 'hidden'; } }
function applyLangPhone(){
  const title = document.getElementById('phoneTitle'); if(title) title.textContent = 'Pencil & Eraser';
  const role = document.getElementById('phoneRoleName'); if(role && phoneChar) role.textContent = (phoneChar==='pencil' ? T('charPencil') : T('charEraser')).toUpperCase();
  const roleLabel = document.getElementById('roleLabel'); if(roleLabel && phoneChar) roleLabel.textContent = phoneChar==='pencil' ? T('draw').toUpperCase() : T('erase').toUpperCase();
  const roleHoldRight = document.getElementById('roleHoldRight'); if(roleHoldRight && phoneChar) roleHoldRight.textContent = phoneChar==='pencil' ? 'HOLD TO DRAW' : 'HOLD TO ERASE';
  const btn = document.getElementById('btnAction'); if(btn){ const lab = btn.querySelector('.label'); if(lab) lab.textContent = phoneChar==='pencil' ? T('draw') : T('erase'); }
  const ml = document.getElementById('meterLabel'); if(ml) ml.textContent = phoneChar==='pencil' ? T('ink') : T('dust');
  const jp = document.getElementById('joinBtn'); if(jp) jp.textContent = T('connect');
  const jt = document.getElementById('joinTitle'); if(jt) jt.textContent = T('roomCode');
  const bp = document.getElementById('btnPause'); if(bp && !phoneInputState.pause) bp.textContent = '⏸';
}
function sendPhoneInput(){
  if(mode!=='phone'||!ws||ws.readyState!==1) return;
  const msg = {type:'input', slot: phoneSlot, ...phoneInputState};
  ws.send(JSON.stringify(msg));
}
function bindHold(btnId, onDown, onUp){
  const b = document.getElementById(btnId);
  if(!b) return;
  let downAt = 0;
  let releaseTimer = null;
  const down = (e)=>{
    e.preventDefault();
    if(releaseTimer){ clearTimeout(releaseTimer); releaseTimer = null; }
    if(b.classList.contains('pressed')) return;
    b.classList.add('pressed'); downAt = Date.now(); onDown(); sendPhoneInput();
  };
  const up = (e)=>{
    e.preventDefault();
    if(!b.classList.contains('pressed')) return;
    b.classList.remove('pressed');
    const held = Date.now() - downAt;
    const finish = ()=>{ releaseTimer = null; onUp(); sendPhoneInput(); };
    if(held < 350){ releaseTimer = setTimeout(finish, 350 - held); } else finish();
  };
  b.addEventListener('touchstart', down, {passive:false});
  b.addEventListener('touchend', up, {passive:false});
  b.addEventListener('touchcancel', up, {passive:false});
  b.addEventListener('mousedown', down);
  b.addEventListener('mouseup', up);
  b.addEventListener('mouseleave', up);
}
function bindTap(btnId, cb){
  const b = document.getElementById(btnId);
  if(!b) return;
  let last = 0;
  const h = (e)=>{ e.preventDefault(); const now = Date.now(); if (now - last < 400) return; last = now; tapSound(); cb(); };
  b.addEventListener('touchstart', h, {passive:false});
  b.addEventListener('click', h);
}

// ---------- Wiring ----------
if(mode==='tv'){
  const tsb = document.getElementById('tvSoundBtn'); if(tsb){ tsb.textContent = soundOn?'🔊':'🔇'; tsb.onclick = ()=>{ setSound(!soundOn); tsb.textContent = soundOn?'🔊':'🔇'; }; }
  const trb = document.getElementById('tvRetryBtn'); if(trb){ trb.onclick = ()=>{ if(started && gameState){ startLevel(currentLevel); } }; }
  const tv = document.getElementById('tv'); if(tv) tv.style.display='flex';
  const ph = document.getElementById('phone'); if(ph) ph.style.display='none';
  roomCode = genCode();
  window.roomCode = roomCode;
  connect(roomCode);
  resizeCanvas();
  requestAnimationFrame(tvLoop);
} else {
  const tv = document.getElementById('tv'); if(tv) tv.style.display='none';
  const ph = document.getElementById('phone'); if(ph) ph.style.display='flex';
  const jb = document.getElementById('joinBtn');
  if(jb) jb.addEventListener('click', ()=>{
    tapSound();
    const code = document.getElementById('codeInput').value.trim().toUpperCase();
    if(code.length!==4){ showPhoneMsg(T('invalidCode')); return; }
    connect(code);
  });
  const enp = document.getElementById('langEnBtnPhone');
  if(enp) enp.addEventListener('click', ()=>{ lang='en'; saveLang(); applyLangPhone(); });
  const frp = document.getElementById('langFrBtnPhone');
  if(frp) frp.addEventListener('click', ()=>{ lang='fr'; saveLang(); applyLangPhone(); });
  const ci = document.getElementById('codeInput');
  if(ci) ci.addEventListener('keydown', (e)=>{ if(e.key==='Enter'){ document.getElementById('joinBtn').click(); } });
  bindHold('btnLeft', ()=>{ phoneInputState.left=true; }, ()=>{ phoneInputState.left=false; });
  bindHold('btnRight', ()=>{ phoneInputState.right=true; }, ()=>{ phoneInputState.right=false; });
  const bs = document.getElementById('btnSound');
  if(bs){ bs.textContent = soundOn?'🔊':'🔇'; bs.addEventListener('click', ()=>{ setSound(!soundOn); bs.textContent = soundOn?'🔊':'🔇'; tapSound(); }); }
  bindTap('btnPause', ()=>{ phoneInputState.pause = !phoneInputState.pause; const btnPause = document.getElementById('btnPause'); if(btnPause) btnPause.textContent = phoneInputState.pause ? '▶' : '⏸'; sendPhoneInput(); showPhoneMsg(phoneInputState.pause?T('paused'):''); });
  bindTap('btnRetryPhone', ()=>{ if(ws && ws.readyState===1){ ws.send(JSON.stringify({type:'retry'})); } });

  // Draw pad
  const pad = document.getElementById('drawPad');
  let padStroke = [];
  let padOrigin = null;
  let padActive = false;
  function playerPos(){
    const p = phoneChar==='pencil' ? phonePencilPos : phoneEraserPos;
    if(p && (p.x!==0 || p.y!==0)) return p;
    const lvl = LEVELS[phoneLevelIndex] || LEVELS[0];
    const s = phoneChar==='pencil' ? (lvl && lvl.pencilStart) : (lvl && lvl.eraserStart);
    return s ? {x: s[0]+0.5, y: s[1]} : {x:0, y:0};
  }
  function padPoint(e){
    const rect = pad.getBoundingClientRect();
    const t = e.touches ? e.touches[0] : e;
    if(!padOrigin) padOrigin = playerPos();
    const myPos = padOrigin;
    const result = padPointToWorld(t.clientX, t.clientY, rect, myPos);
    return result;
  }
  let strokeIdCounter = 0;
  function startPad(e){
    if (padActive) return;
    padActive = true;
    e.preventDefault();
    try { if (e.pointerId !== undefined) pad.setPointerCapture(e.pointerId); } catch(err){}
    padOrigin = playerPos();
    padStroke = [padPoint(e)];
    window.__padStroke = padStroke;
    drawPadPreview();
  }
  function movePad(e){
    e.preventDefault();
    const pt = padPoint(e);
    const last = padStroke[padStroke.length-1];
    if(Math.hypot(pt.x-last.x, pt.y-last.y) < 0.05) return;
    padStroke.push(pt);
    window.__padStroke = padStroke;
    drawPadPreview();
  }
  function endPad(e){
    if (!padActive) return;
    padActive = false;
    e.preventDefault();
    padOrigin = null;
    const stroke = padStroke.slice();
    if(stroke.length >= 2 && ws && ws.readyState === 1){
      const id = ++strokeIdCounter;
      const type = phoneChar === 'pencil' ? 'draw' : 'rub';
      try { ws.send(JSON.stringify({ type, slot: phoneSlot, id, stroke })); } catch(err){}
    }
    padStroke = [];
    window.__padStroke = padStroke;
    drawPadPreview();
  }
  if(pad){
    // Pointer events (covers mouse + touch + pen on most browsers)
    if (window.PointerEvent) {
      pad.addEventListener('pointerdown', startPad, {passive:false});
      pad.addEventListener('pointermove', (e)=>{ if(padActive) movePad(e); }, {passive:false});
      pad.addEventListener('pointerup', (e)=>{ if(padActive) endPad(e); }, {passive:false});
      pad.addEventListener('pointercancel', (e)=>{ if(padActive) endPad(e); }, {passive:false});
    }
    // Touch events (backup for Android Chrome / CDP touch dispatch)
    pad.addEventListener('touchstart', startPad, {passive:false});
    pad.addEventListener('touchmove', (e)=>{ if(padActive) movePad(e); }, {passive:false});
    pad.addEventListener('touchend', (e)=>{ if(padActive) endPad(e); }, {passive:false});
    pad.addEventListener('touchcancel', (e)=>{ if(padActive) endPad(e); }, {passive:false});
    // Mouse fallback
    pad.addEventListener('mousedown', startPad);
    window.addEventListener('mousemove', (e)=>{ if(padActive) movePad(e); });
    window.addEventListener('mouseup', (e)=>{ if(padActive) endPad(e); });
  }
  function drawPadPreview(){
    if(!pad) return;
    const c = pad.getContext('2d');
    const w = pad.width, h = pad.height;
    const S = 6;
    const scale = w / S;
    const lvl = LEVELS[phoneLevelIndex] || LEVELS[0];
    let myPos = phoneChar==='pencil' ? phonePencilPos : phoneEraserPos;
    if(!myPos || (myPos.x===0 && myPos.y===0)){
      const s = phoneChar==='pencil' ? (lvl && lvl.pencilStart) : (lvl && lvl.eraserStart);
      myPos = s ? {x: s[0]+0.5, y: s[1]} : {x:0, y:0};
    }
    const otherPos = phoneChar==='pencil' ? phoneEraserPos : phonePencilPos;
    const cx = myPos.x, cy = myPos.y;
    const fakeRect = { left: 0, top: 0, width: w, height: h };
    // background paper
    c.fillStyle = '#FFFAE9'; c.fillRect(0,0,w,h);
    // ruled lines
    c.strokeStyle = 'rgba(180,160,130,0.15)'; c.lineWidth = 1;
    for(let k=0;k<h;k+=scale){ c.beginPath(); c.moveTo(0,k); c.lineTo(w,k); c.stroke(); }
    // grid (centered on player)
    c.strokeStyle = 'rgba(180,160,130,0.25)'; c.lineWidth = 1;
    for(let k=-3;k<=3;k++){
      const gx = w/2 + k*scale;
      const gy = h/2 + k*scale;
      c.beginPath(); c.moveTo(gx,0); c.lineTo(gx,h); c.stroke();
      c.beginPath(); c.moveTo(0,gy); c.lineTo(w,gy); c.stroke();
    }
    // tiles
    if(lvl){
      for(let ty=0;ty<lvl.height;ty++){
        for(let tx=0;tx<lvl.width;tx++){
          const code = (lvl.tiles[ty]||'')[tx];
          const rx = w/2 + (tx+0.5 - cx)*scale;
          const ry = h/2 + (ty+0.5 - cy)*scale;
          if(rx < -scale*0.6 || ry < -scale*0.6 || rx > w+scale*0.6 || ry > h+scale*0.6) continue;
          const px = rx - scale/2, py = ry - scale/2;
          const r = Math.max(2, scale*0.12);
          const __sc = new Set(['#','p','f','i','o','=','g']);
          const isSolidCode = (cc) => __sc.has(cc);
          const isBorderTile = (tx===0 || tx===lvl.width-1 || ty===0 || ty===lvl.height-1);
          if(isSolidCode(code)){
            const ledge = !isBorderTile && (ty>0 && (lvl.tiles[ty-1]||'')[tx]==='.');
            const leftAir  = (tx>0) && !isSolidCode((lvl.tiles[ty]||'')[tx-1]);
            const rightAir = (tx<lvl.width-1) && !isSolidCode((lvl.tiles[ty]||'')[tx+1]);
            const topAir   = (ty>0) && !isSolidCode((lvl.tiles[ty-1]||'')[tx]);
            const botAir   = (ty<lvl.height-1) && !isSolidCode((lvl.tiles[ty+1]||'')[tx]);
            const r = Math.max(2, scale*0.12);
            const tl = (leftAir && topAir) ? r : 0;
            const tr = (rightAir && topAir) ? r : 0;
            const br = (rightAir && botAir) ? r : 0;
            const bl = (leftAir && botAir) ? r : 0;
            const radii = [tl,tr,br,bl];
            if(ledge){
              const sideH = Math.max(2, scale*0.18);
              // shadow under side face
              c.save(); c.shadowColor='rgba(36,17,5,0.3)'; c.shadowBlur=4; c.shadowOffsetY=2;
              c.fillStyle='#9D572A'; c.beginPath(); c.roundRect(px+1, py+scale-sideH, scale-2, sideH, [0,0,br,bl]); c.fill();
              c.restore();
              c.fillStyle='#D18440'; c.beginPath(); c.roundRect(px+1, py+scale-sideH, scale-2, sideH, [0,0,br,bl]); c.fill();
              const g2 = c.createLinearGradient(px, py, px, py+scale);
              g2.addColorStop(0, '#FFE3A9'); g2.addColorStop(0.35, '#F4C278'); g2.addColorStop(0.7, '#E7A658'); g2.addColorStop(1, '#D18440');
              c.fillStyle = g2; c.beginPath(); c.roundRect(px, py, scale, scale-sideH+1, [tl,tr,0,0]); c.fill();
              c.fillStyle='rgba(255,244,218,0.62)'; c.beginPath(); c.roundRect(px+2, py+2, scale-4, 2, 1); c.fill();
            } else {
              // teal wall
              c.save(); c.shadowColor='rgba(46,23,9,.3)'; c.shadowBlur=4; c.shadowOffsetX=3; c.shadowOffsetY=3;
              c.fillStyle='#2B656D'; c.beginPath(); c.roundRect(px, py, scale, scale, radii); c.fill();
              c.restore();
              const g2 = c.createLinearGradient(0, py, 0, py+scale);
              g2.addColorStop(0, '#408D8F'); g2.addColorStop(1, '#2B656D');
              c.fillStyle = g2; c.beginPath(); c.roundRect(px, py, scale, scale, radii); c.fill();
              if(topAir){
                const gl = c.createLinearGradient(px, py, px+scale, py+scale*0.22);
                gl.addColorStop(0,'#C2EEE5'); gl.addColorStop(0.55,'#8AD3C9'); gl.addColorStop(1,'#5FB4AD');
                c.fillStyle = gl; c.beginPath(); c.roundRect(px, py, scale, scale*0.22, [tl,tr,0,0]); c.fill();
              }
              const brick = Math.max(4, scale*0.6);
              c.save(); c.beginPath(); c.roundRect(px, py, scale, scale, radii); c.clip();
              for(let ly=py+brick; ly<py+scale-1; ly+=brick){
                c.fillStyle='rgba(255,255,255,.09)'; c.fillRect(px, ly, scale, 1.5);
                c.fillStyle='rgba(7,31,38,.20)'; c.fillRect(px, ly+1.5, scale, 1.5);
              }
              c.fillStyle='rgba(255,250,230,.26)'; c.fillRect(px, py, Math.max(1,scale*0.06), scale);
              c.restore();
            }
            // spike
            if(code==='^'){
              c.fillStyle='#6b6358';
              for(let k=0;k<3;k++){ const ccx=px+(k+0.5)*scale/3; c.beginPath(); c.moveTo(ccx-scale*0.12,py+scale); c.lineTo(ccx,py+scale*0.45); c.lineTo(ccx+scale*0.12,py+scale); c.closePath(); c.fill(); }
            }
            // plate
            if(code==='o' || code==='='){
              const col = (lvl.switches&&lvl.switches.some(s=>s.plate[0]===tx&&s.plate[1]===ty&&s.owner==='pencil')) ? '#f5a623' : '#4a90d9';
              c.fillStyle = col; c.beginPath(); c.ellipse(rx, py+scale*0.85, scale*0.35, scale*0.14, 0,0,Math.PI*2); c.fill();
            }
            // gate
            if(code==='g'){
              c.fillStyle='#b0a08a'; c.fillRect(px+scale*0.3, py, scale*0.4, scale);
            }
          } else {
            // air: cream (paper already cream); soft shadow band if solid above
            if(ty>0 && isSolidCode((lvl.tiles[ty-1]||'')[tx])){
              const sh = c.createLinearGradient(px, py, px, py+Math.min(8, scale*0.2));
              sh.addColorStop(0, 'rgba(40,20,6,0.18)');
              sh.addColorStop(1, 'rgba(40,20,6,0)');
              c.fillStyle = sh;
              c.fillRect(px, py, scale, Math.min(8, scale*0.2));
            }
          }
        }
      }
      // doors
      for(const [door,col] of [[lvl.pencilDoor,'#d98200'],[lvl.eraserDoor,'#d45f87']]){
        if(!door) continue;
        const dpx = w/2 + (door[0]+0.5 - cx)*scale;
        const dpy = h/2 + (door[1] - cy)*scale;
        c.strokeStyle = col; c.lineWidth = Math.max(2, scale*0.12);
        c.beginPath(); c.arc(dpx, dpy+scale*0.32, scale*0.32, 0, Math.PI*2);
        c.stroke();
      }
    }
    // ink strokes: loop over phoneInkStrokes, convert with worldToPadPixel
    const strokes = phoneInkStrokes || [];
    c.strokeStyle = '#27232D'; c.lineWidth = Math.max(4, scale*0.25); c.lineCap='round'; c.lineJoin='round';
    for(const stroke of strokes){
      if(!stroke || stroke.length < 2) continue;
      c.beginPath();
      stroke.forEach((pt,i)=>{
        const p = worldToPadPixel(pt.x, pt.y, fakeRect, myPos);
        if(i===0) c.moveTo(p.px, p.py); else c.lineTo(p.px, p.py);
      });
      c.stroke();
    }
    // other player (only if within window)
    const opx = w/2 + (otherPos.x - cx)*scale;
    const opy = h/2 + (otherPos.y - cy)*scale;
    if(Math.abs(otherPos.x-cx) <= 3.2 && Math.abs(otherPos.y-cy) <= 2.8){
      c.fillStyle = phoneChar==='pencil' ? '#e889a8' : '#f5a623';
      c.beginPath(); c.arc(opx, opy, scale*0.32, 0, Math.PI*2); c.fill();
      c.strokeStyle='#2b2b2b'; c.lineWidth=2; c.stroke();
    }
    // traced stroke (live)
    if(padStroke.length>1){
      c.strokeStyle = phoneChar==='pencil' ? '#2b2b2b' : '#4a90d9';
      c.lineWidth = Math.max(3, scale*0.1); c.lineCap='round'; c.lineJoin='round';
      c.beginPath();
      padStroke.forEach((pt,i)=>{
        const p = worldToPadPixel(pt.x, pt.y, fakeRect, myPos);
        if(i===0) c.moveTo(p.px, p.py); else c.lineTo(p.px, p.py);
      });
      c.stroke();
    }
    // paper fog around edges
    const fogGrad = c.createRadialGradient(w/2, h/2, Math.min(w,h)*0.35, w/2, h/2, Math.min(w,h)*0.6);
    fogGrad.addColorStop(0, 'rgba(234,214,173,0)');
    fogGrad.addColorStop(0.6, 'rgba(234,214,173,0.4)');
    fogGrad.addColorStop(1, 'rgba(203,169,120,0.85)');
    c.fillStyle = fogGrad;
    c.fillRect(0, 0, w, h);

    // self marker at center
    c.fillStyle = phoneChar==='pencil' ? '#f5a623' : '#e889a8';
    c.beginPath(); c.arc(w/2,h/2, scale*0.28, 0, Math.PI*2); c.fill();
    c.strokeStyle='#2b2b2b'; c.lineWidth=2; c.stroke();
  }
  window.drawPadPreview = drawPadPreview;

  drawPadPreview();

  // Erase button (eraser): big, always visible, thumb-reachable
  if(document.getElementById('btnAction')){
    if(phoneChar==='eraser'){
      document.getElementById('btnAction').classList.add('eraser');
      document.getElementById('btnAction').classList.remove('pencil');
      const ic = document.querySelector('#btnAction .icon'); if(ic) ic.textContent = '⌫';
      const lb = document.querySelector('#btnAction .label'); if(lb) lb.textContent = T('erase');
    } else {
      const btn = document.getElementById('btnAction');
      if(btn){ btn.classList.add('pencil'); btn.classList.remove('eraser');
        const ic = btn.querySelector('.icon'); if(ic) ic.textContent = '✎';
        const lb = btn.querySelector('.label'); if(lb) lb.textContent = T('draw'); }
    }
  }
    setInterval(sendPhoneInput, 80);

  setInterval(function(){ if(window.drawPadPreview) window.drawPadPreview(); }, 250);
}
