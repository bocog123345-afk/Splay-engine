'use strict';
/* Splay engine — محرر ألعاب منصات عربي، يعمل على الجوال أولاً.
   كل الرسومات مرسومة بالكانفس والمتجهات، بدون صور جاهزة. */

const TILE = 40, WORLD_W = 64, WORLD_H = 18;
const WORLD_PX_W = WORLD_W * TILE, WORLD_PX_H = WORLD_H * TILE;
const PEER_PREFIX = 'splay-engine-v1-';
const SAVE_KEY = 'splay-engine-game-v2';
const LEGACY_KEY = 'splay-engine-game';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
let uidCounter = 1;
const uid = () => 'el' + (uidCounter++) + Math.random().toString(36).slice(2, 7);

/* ---------------- أنواع العناصر ---------------- */
const ICONS = {
  grass:'<svg viewBox="0 0 48 48"><rect x="4" y="14" width="40" height="30" rx="3" fill="#8a5a35"/><rect x="4" y="8" width="40" height="13" rx="4" fill="#43aa5b"/><path d="M12 8l-2-5M22 8V2M33 8l2-5" stroke="#2d8a4e" stroke-width="3" stroke-linecap="round"/></svg>',
  ground:'<svg viewBox="0 0 48 48"><rect x="4" y="8" width="40" height="36" rx="4" fill="#8a5a35"/><ellipse cx="16" cy="22" rx="5" ry="3.4" fill="#6f4525"/><ellipse cx="32" cy="33" rx="6" ry="4" fill="#6f4525"/><ellipse cx="34" cy="16" rx="3.6" ry="2.6" fill="#a5713f"/></svg>',
  block:'<svg viewBox="0 0 48 48"><rect x="5" y="5" width="38" height="38" rx="4" fill="#aebac7"/><rect x="11" y="11" width="26" height="26" rx="2" fill="none" stroke="#667789" stroke-width="3"/><path d="M11 24h26" stroke="#667789" stroke-width="3"/></svg>',
  bridge:'<svg viewBox="0 0 48 48"><path d="M3 17h42" stroke="#5f3d22" stroke-width="3.4" stroke-linecap="round"/><rect x="5" y="20" width="10" height="17" rx="2" fill="#c68b59"/><rect x="19" y="20" width="10" height="17" rx="2" fill="#b07a45"/><rect x="33" y="20" width="10" height="17" rx="2" fill="#c68b59"/><rect x="3" y="27" width="42" height="6" fill="#8a5a35"/></svg>',
  platform:'<svg viewBox="0 0 48 48"><rect x="3" y="16" width="42" height="13" rx="4" fill="#e9c46a"/><rect x="3" y="16" width="42" height="5" rx="2.5" fill="#f7dd9a"/><rect x="10" y="29" width="7" height="11" fill="#b0893d"/><rect x="31" y="29" width="7" height="11" fill="#b0893d"/></svg>',
  coin:'<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="16" fill="#ffd23f" stroke="#d99a00" stroke-width="3.4"/><path d="M24 14l3 6.2 6.8 1-4.9 4.7 1.2 6.8L24 29.4l-6.1 3.3 1.2-6.8-4.9-4.7 6.8-1z" fill="#9a6a00"/></svg>',
  spike:'<svg viewBox="0 0 48 48"><path d="M5 42L13 14l8 28M19 42l8-30 8 30M33 42l6-24 6 24" fill="#596579"/><rect x="3" y="40" width="42" height="5" rx="2" fill="#3c4654"/></svg>',
  tree:'<svg viewBox="0 0 48 48"><rect x="21" y="27" width="7" height="17" rx="2" fill="#7a4a2b"/><circle cx="24" cy="17" r="14" fill="#2d8a4e"/><circle cx="11" cy="25" r="9" fill="#35995a"/><circle cx="37" cy="25" r="9" fill="#277a43"/><circle cx="19" cy="14" r="2.6" fill="#ef476f"/><circle cx="30" cy="21" r="2.6" fill="#ef476f"/></svg>',
  flag:'<svg viewBox="0 0 48 48"><path d="M14 44V5" stroke="#5f3d22" stroke-width="4" stroke-linecap="round"/><path d="M14 6l24 8-24 9z" fill="#ef476f"/><ellipse cx="14" cy="44" rx="9" ry="3.4" fill="#cbbd9d"/></svg>',
  spawn:'<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" fill="none" stroke="#0e9594" stroke-width="3.4" stroke-dasharray="6 5"/><path d="M24 13v15M17 22l7 7 7-7" fill="none" stroke="#0e9594" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  erase:'<svg viewBox="0 0 48 48"><path d="M31 7l10 10-17 17H12l-7-7z" fill="#f2a7bb" stroke="#c96a84" stroke-width="2.6" stroke-linejoin="round"/><path d="M24 14l10 10M8 42h34" stroke="#c96a84" stroke-width="3" stroke-linecap="round"/></svg>',
  character:'<svg viewBox="0 0 48 48"><circle cx="24" cy="13" r="8" fill="#f2c49b"/><path d="M16 11a8 8 0 0 1 16 0l-3-6H19z" fill="#3b2a20"/><rect x="14" y="21" width="20" height="15" rx="6" fill="#ff6b4a"/><path d="M17 36l-4 8M31 36l4 8M15 25l-7 6M33 25l7-5" stroke="#263238" stroke-width="4.4" stroke-linecap="round"/></svg>'
};

const ELEMENT_TYPES = {
  grass:    {name:'أرض عشبية', solid:true,  paint:true,  color:'#43aa5b'},
  ground:   {name:'أرض ترابية', solid:true,  paint:true,  color:'#8a5a35'},
  block:    {name:'مربع حجري', solid:true,  paint:true,  color:'#aebac7'},
  bridge:   {name:'جسر خشبي', solid:true,  paint:true,  color:'#b07a45'},
  platform: {name:'منصة',      solid:true,  paint:true,  color:'#e9c46a'},
  coin:     {name:'عملة',      solid:false, paint:false, color:'#ffd23f'},
  spike:    {name:'أشواك',     solid:false, paint:true,  color:'#596579'},
  tree:     {name:'شجرة',      solid:false, paint:false, color:'#2d8a4e'},
  flag:     {name:'علم الفوز', solid:false, paint:false, color:'#ef476f'}
};
const TOOL_ORDER = ['character','grass','ground','block','bridge','platform','coin','spike','tree','flag','spawn'];
const TOOL_META = {
  character:{name:'شخصية', icon:'character'},
  spawn:{name:'نقطة بداية', icon:'spawn'}
};

/* ---------------- الشخصية وأساليب المشي ---------------- */
const CHARACTER_STYLES = {
  boy:   {name:'ولد',        desc:'شعر قصير وملابس يومية'},
  girl:  {name:'بنت',        desc:'شعر طويل مربوط وتنورة'},
  knight:{name:'فارس',       desc:'خوذة ودرع وريشة حمراء'},
  robot: {name:'روبوت',      desc:'جسم معدني وهوائي وعين مضيئة'},
  astro: {name:'رائد فضاء',  desc:'خوذة زجاجية وحقيبة ظهر'},
  cat:   {name:'قبعة قطة',   desc:'أذنا قطة وذيل مرح'}
};

/* كل أسلوب يغيّر حركة الساقين والذراعين واهتزاز الجسم والميلان فعلاً */
const WALK_STYLES = {
  normal: {name:'مشي عادي',  desc:'خطوات طبيعية هادئة',        stride:.62, arm:.55, bob:2.2, lean:.04, lift:.35, rate:1,   crouch:0,   stiff:0},
  run:    {name:'جري سريع',  desc:'ميلان للأمام وخطوات واسعة',  stride:1.05,arm:.95, bob:4.6, lean:.30, lift:.75, rate:1.55,crouch:.04, stiff:0},
  bouncy: {name:'نطّاط مرح', desc:'يقفز مع كل خطوة',           stride:.55, arm:.8,  bob:8.5, lean:.06, lift:.95, rate:1.15,crouch:0,   stiff:0},
  robot:  {name:'روبوت',     desc:'حركات مستقيمة متقطعة',       stride:.5,  arm:.5,  bob:.6,  lean:0,   lift:.22, rate:.85, crouch:0,   stiff:1},
  sneak:  {name:'تسلل',      desc:'منحنٍ وخطوات حذرة بطيئة',    stride:.42, arm:.3,  bob:1.1, lean:.34, lift:.55, rate:.62, crouch:.22, stiff:0},
  heavy:  {name:'ثقيل قوي',  desc:'خطوات قصيرة واهتزاز واضح',   stride:.38, arm:.42, bob:3.6, lean:.10, lift:.18, rate:.66, crouch:.07, stiff:0}
};

function defaultCharacter(){
  return {
    name:'البطل', style:'boy',
    skin:'#f2c49b', hair:'#3b2a20', shirt:'#ff6b4a', pants:'#2b50aa', shoes:'#263238',
    size:1, speed:4.4, jump:12.4, gravity:1, dir:1,
    walkStyle:'normal', walkRate:1
  };
}

const SKIN_TONES = ['#ffe0bd','#f2c49b','#e0ac7e','#c68642','#8d5524','#5c3a21'];
const HAIR_COLORS = ['#1c1410','#3b2a20','#6b4423','#a5713f','#d9b36c','#b0b7bd','#ef476f','#4361ee'];
const CLOTH_COLORS = ['#ff6b4a','#ef476f','#ffb703','#2ec4b6','#0e9594','#4361ee','#2b50aa','#7b2d8b','#43aa5b','#263238','#f4efe6','#8d99ae'];

/* ---------------- حالة اللعبة ---------------- */
function sampleGame(){
  const elements = [];
  const put = (type, x, y, w = 1, h = 1) => elements.push({id:uid(), type, x, y, w, h, color:ELEMENT_TYPES[type].color});
  for (let x = 0; x < WORLD_W; x++){
    if (!(x > 18 && x < 23) && !(x > 40 && x < 45)){ put('grass', x, 16); put('ground', x, 17); }
  }
  for (let x = 18; x < 23; x++) put('bridge', x, 14);
  for (let x = 40; x < 45; x++) put('bridge', x, 13);
  [[6,13],[7,13],[10,11],[11,11],[12,11],[27,13],[28,13],[29,13],[33,10],[34,10],[50,13],[51,13],[55,11],[56,11]]
    .forEach(([x,y]) => put('platform', x, y));
  [[8,15],[11,10],[20,13],[28,12],[34,9],[42,12],[51,12],[56,10]].forEach(([x,y]) => put('coin', x, y));
  [[4,14],[15,14],[31,14],[48,14]].forEach(([x,y]) => put('tree', x, y, 1.4, 2));
  put('flag', 60, 14, 1.2, 2);
  put('spike', 37, 15); put('spike', 38, 15);
  return {
    name:'مغامرة الأبطال', character:defaultCharacter(), characterPresent:true,
    spawn:{x:2, y:14.4}, elements,
    scripts:[{id:'script-main', name:'main.js', code:[
      '// ملف JavaScript داخل لعبتك',
      '// شغّل الكود من تبويب JavaScript أو ابدأ اللعب.',
      'Splay.onStart(() => {',
      "  Splay.log('بدأت اللعبة');",
      '});',
      '',
      'Splay.onCollect((coins) => {',
      "  Splay.log('العملات: ' + coins);",
      '});'
    ].join('\n')}],
    activeScriptId:'script-main'
  };
}

function normalizeCharacter(raw, legacyStyle){
  const c = Object.assign(defaultCharacter(), (raw && typeof raw === 'object') ? raw : {});
  if (legacyStyle && CHARACTER_STYLES[legacyStyle]) c.style = legacyStyle;
  if (!CHARACTER_STYLES[c.style]) c.style = 'boy';
  if (!WALK_STYLES[c.walkStyle]) c.walkStyle = 'normal';
  c.name = String(c.name || 'البطل').slice(0, 24);
  ['skin','hair','shirt','pants','shoes'].forEach(k => {
    if (!/^#[0-9a-f]{6}$/i.test(c[k] || '')) c[k] = defaultCharacter()[k];
  });
  c.size = clamp(+c.size || 1, .65, 1.6);
  c.speed = clamp(+c.speed || 4.4, 1.5, 9);
  c.jump = clamp(+c.jump || 12.4, 6, 19);
  c.gravity = clamp(+c.gravity || 1, .35, 1.9);
  c.walkRate = clamp(+c.walkRate || 1, .4, 2.2);
  c.dir = c.dir === -1 ? -1 : 1;
  return c;
}

function normalizeGame(g){
  const s = sampleGame();
  if (!g || typeof g !== 'object') return s;
  let elements = null;
  if (Array.isArray(g.elements)){
    elements = g.elements
      .filter(e => e && ELEMENT_TYPES[e.type])
      .map(e => ({
        id: String(e.id || uid()), type:e.type,
        x: clamp(+e.x || 0, -2, WORLD_W), y: clamp(+e.y || 0, -2, WORLD_H),
        w: clamp(+e.w || 1, .4, 12), h: clamp(+e.h || 1, .4, 8),
        color: /^#[0-9a-f]{6}$/i.test(e.color || '') ? e.color : ELEMENT_TYPES[e.type].color,
        scriptId: e.scriptId ? String(e.scriptId) : undefined
      }));
  } else if (g.tiles && typeof g.tiles === 'object'){
    /* ترحيل من النسخة القديمة: مربعات الشبكة تصبح عناصر قابلة للتحديد */
    elements = [];
    Object.entries(g.tiles).forEach(([key, type]) => {
      if (!ELEMENT_TYPES[type]) return;
      const [x, y] = key.split(',').map(Number);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const big = (type === 'tree' || type === 'flag');
      elements.push({id:uid(), type, x, y: big ? y - 1 : y, w: big ? 1.3 : 1, h: big ? 2 : 1, color:ELEMENT_TYPES[type].color});
    });
  }
  const scripts = Array.isArray(g.scripts)
    ? g.scripts.filter(f => f && typeof f === 'object').slice(0, 40).map((f, i) => ({
        id: String(f.id || ('script-' + (i + 1))),
        name: String(f.name || ('script-' + (i + 1) + '.js')).slice(0, 40),
        code: String(f.code || '').slice(0, 60000)
      }))
    : [];
  return {
    name: String(g.name || s.name).slice(0, 40),
    character: normalizeCharacter(g.character, typeof g.character === 'string' ? g.character : null),
    characterPresent: g.characterPresent !== false,
    spawn: {
      x: clamp(Number.isFinite(+g.spawn?.x) ? +g.spawn.x : 2, 0, WORLD_W - 1),
      y: clamp(Number.isFinite(+g.spawn?.y) ? +g.spawn.y : 14.4, 0, WORLD_H - 1)
    },
    elements: elements === null ? s.elements : elements,
    scripts,
    activeScriptId: scripts.some(f => f.id === g.activeScriptId) ? g.activeScriptId : (scripts[0]?.id || '')
  };
}

function loadInitialGame(){
  if (window.EMBEDDED_GAME) return normalizeGame(window.EMBEDDED_GAME);
  try{
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved) return normalizeGame(saved);
    const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY));
    if (legacy) return normalizeGame(legacy);
  }catch(e){/* تخزين غير متاح */}
  return sampleGame();
}

let game = loadInitialGame();
let mode = 'editor';              // editor | play
let editorTool = 'select';        // select | pan | erase | نوع عنصر
let selection = null;             // {kind:'character'} | {kind:'element', id}
let camera = {x:0, y:0, zoom:1};
let view = {cssW:960, cssH:540, scale:1, dpr:1};
let keys = {}, collected = new Set(), won = false, playTime = 0;
let joystick = {x:0, y:0, active:false, pointerId:null};
let scriptHooks = {start:[], update:[], jump:[], collect:[], win:[]};
let scriptMoveAxis = null, scriptSpeedMultiplier = 1, scriptJumpQueued = false;
let jumpBuffer = 0, coyoteTime = 0, jumpWasHeld = false;
let walkPhase = 0, previewPhase = 0, lastFrameAt = performance.now();
let undoStack = [], redoStack = [], lastCommitted = JSON.stringify(game);
let peer = null, hostConnection = null, connections = new Map(), remotePlayers = new Map();
let isHost = false, roomCode = '', myPeerId = '', lastNetworkSend = 0;

function charSize(c = game.character){
  return {w: 30 * c.size, h: 54 * c.size};
}
function makePlayer(){
  const s = charSize();
  return {
    x: game.spawn.x * TILE + (TILE - s.w) / 2,
    y: (game.spawn.y + 1.6) * TILE - s.h,
    w: s.w, h: s.h, vx:0, vy:0,
    dir: game.character.dir, moving:false, onGround:false, phase:0
  };
}
let player = makePlayer();

/* ---------------- حفظ وتراجع ---------------- */
function autosave(){
  game.name = $('gameName').value.trim() || 'لعبة بدون اسم';
  try{ localStorage.setItem(SAVE_KEY, JSON.stringify(game)); }catch(e){}
  $('lobbyGameName').textContent = game.name;
}
function commit(){
  const now = JSON.stringify(game);
  if (now === lastCommitted) { autosave(); return; }
  undoStack.push(lastCommitted);
  if (undoStack.length > 60) undoStack.shift();
  redoStack = [];
  lastCommitted = now;
  autosave(); refreshUndoButtons();
}
function applySnapshot(json){
  game = normalizeGame(JSON.parse(json));
  lastCommitted = JSON.stringify(game);
  selection = null;
  $('gameName').value = game.name;
  renderTools(); renderProps(); renderScripts(); updateCharacterCard(); resetPlayer(); autosave(); refreshUndoButtons();
}
function refreshUndoButtons(){
  $('undoBtn').disabled = !undoStack.length;
  $('redoBtn').disabled = !redoStack.length;
}
function toast(msg){
  const t = $('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, 2600);
}

/* ---------------- رسم الشخصية ----------------
   شخصية مفصلة مرسومة بالكامل: رأس وشعر ووجه وجسم وذراعان
   بساعدين وساقان بساقين وحذاء، وتتحرك حسب أسلوب المشي. */
function shade(hex, amt){
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp(((n >> 8) & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

/* يرسم الشخصية بحيث تكون (x,y) أعلى يسار صندوقها، وارتفاعها h */
function drawCharacter(g, x, y, h, c, opts = {}){
  const dir = opts.dir || c.dir || 1;
  const moving = !!opts.moving, airborne = !!opts.airborne;
  const phase = opts.phase || 0;
  const ws = WALK_STYLES[c.walkStyle] || WALK_STYLES.normal;
  const u = h / 54;                       // وحدة قياس نسبة للارتفاع الأصلي
  const crouch = (moving ? ws.crouch : ws.crouch * .4) * 10 * u;
  const bob = moving && !airborne ? Math.abs(Math.sin(phase)) * ws.bob * u : 0;
  const lean = (moving ? ws.lean : ws.lean * .25) * dir;
  const swing = moving ? Math.sin(phase) : 0;
  const swingQ = ws.stiff ? Math.round(swing * 2) / 2 : swing;   // الروبوت يتحرك بتقطيع
  const stride = (moving ? ws.stride : 0) * 11 * u;
  const armSwing = (moving ? ws.arm : 0) * 9 * u;
  const lift = (moving ? ws.lift : 0) * 7 * u;

  g.save();
  g.translate(x + h * .28, y + h);        // نقطة الارتكاز عند القدمين
  g.scale(dir, 1);
  g.rotate(lean * .55);

  const hipY = -24 * u + crouch * .55 - bob;
  const shoulderY = -40 * u + crouch - bob;
  const headR = 10.5 * u;
  const headY = shoulderY - headR - 2.5 * u;
  const skin = c.skin, shirt = c.shirt, pants = c.pants, shoes = c.shoes, hair = c.hair;
  const robot = c.style === 'robot';

  const limb = (x1, y1, x2, y2, x3, y3, color, width) => {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.stroke();
  };
  const shoe = (fx, fy) => {
    g.fillStyle = shoes;
    g.beginPath(); g.ellipse(fx + 2.6 * u, fy - 1.6 * u, 5.4 * u, 3 * u, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillRect(fx - 2.6 * u, fy - 1.1 * u, 10.4 * u, 1.5 * u);
  };

  /* الساق الخلفية ثم الأمامية، كل ساق فخذ وساق وحذاء */
  const legPose = (s, front) => {
    let footX, footY, kneeX, kneeY;
    if (airborne){
      footX = (front ? 7 : -8) * u; footY = (front ? -4 : -9) * u;
      kneeX = (front ? 8 : -3) * u; kneeY = hipY + 11 * u;
    } else if (moving){
      footX = s * stride;
      footY = -Math.max(0, Math.cos(phase + (front ? 0 : Math.PI))) * lift;
      kneeX = footX * .45 + 3.4 * u;
      kneeY = hipY + 12.5 * u - Math.max(0, -s) * lift * .5;
    } else {
      footX = (front ? 5.5 : -5.5) * u; footY = 0;
      kneeX = (front ? 4 : -4) * u; kneeY = hipY + 12.5 * u;
    }
    return {footX, footY, kneeX, kneeY};
  };
  const backLeg = legPose(-swingQ, false), frontLeg = legPose(swingQ, true);
  const legColor = robot ? '#7d8ca3' : pants;
  limb(-3.4 * u, hipY, backLeg.kneeX, backLeg.kneeY, backLeg.footX, backLeg.footY - 2 * u, shade(legColor.startsWith('#') ? legColor : '#2b50aa', -26), 6.4 * u);
  shoe(backLeg.footX, backLeg.footY);

  /* الذراع الخلفية */
  const armPose = (s, front) => {
    const handX = (airborne ? (front ? 13 : -13) : s * armSwing + (front ? 3 : -3)) * (airborne ? u : 1) + (airborne ? 0 : 0);
    const handY = shoulderY + (airborne ? 2 : 15.5) * u - (moving ? Math.abs(s) * 1.6 * u : 0);
    const elbowX = handX * .5 + (front ? 2.5 : -2.5) * u;
    const elbowY = shoulderY + 8.5 * u;
    return {handX: airborne ? handX : handX, handY, elbowX, elbowY};
  };
  const backArm = armPose(swingQ, false), frontArm = armPose(-swingQ, true);
  const armColor = robot ? '#93a5bd' : shade(shirt, -30);
  limb(-6.5 * u, shoulderY + 3 * u, backArm.elbowX, backArm.elbowY, backArm.handX, backArm.handY, armColor, 5.6 * u);
  g.fillStyle = robot ? '#c7d0da' : shade(skin, -14);
  g.beginPath(); g.arc(backArm.handX, backArm.handY, 3.1 * u, 0, Math.PI * 2); g.fill();

  /* حقيبة رائد الفضاء خلف الجسم */
  if (c.style === 'astro'){
    g.fillStyle = '#c7d0da';
    g.beginPath(); g.roundRect(-15 * u, shoulderY - 2 * u, 8 * u, 19 * u, 3 * u); g.fill();
    g.fillStyle = '#ef476f'; g.fillRect(-14 * u, shoulderY + 3 * u, 6 * u, 5 * u);
  }
  /* ذيل قبعة القطة */
  if (c.style === 'cat'){
    g.strokeStyle = shade(shirt, -18); g.lineWidth = 4.4 * u; g.lineCap = 'round';
    const wag = Math.sin(phase * 1.4) * 4 * u;
    g.beginPath(); g.moveTo(-8 * u, hipY + 2 * u);
    g.quadraticCurveTo(-19 * u, hipY - 2 * u, -17 * u, hipY - 13 * u + wag); g.stroke();
  }
  /* شعر البنت الطويل خلف الظهر */
  if (c.style === 'girl'){
    g.fillStyle = hair;
    g.beginPath();
    g.ellipse(-8.5 * u, headY + 12 * u, 5.5 * u, 15 * u, .12, 0, Math.PI * 2);
    g.fill();
  }

  /* الجذع */
  const torsoTop = shoulderY, torsoH = hipY - shoulderY + 5 * u;
  g.fillStyle = robot ? '#aebac7' : shirt;
  g.beginPath(); g.roundRect(-9.5 * u, torsoTop, 19 * u, torsoH, 6 * u); g.fill();
  g.fillStyle = 'rgba(255,255,255,.20)';
  g.beginPath(); g.roundRect(-9.5 * u, torsoTop, 19 * u, torsoH * .38, 6 * u); g.fill();
  if (robot){
    g.fillStyle = '#263238'; g.beginPath(); g.roundRect(-5.5 * u, torsoTop + 6 * u, 11 * u, 8 * u, 2 * u); g.fill();
    g.fillStyle = '#2ec4b6';
    [0,1,2].forEach(i => { g.beginPath(); g.arc((-3.4 + i * 3.4) * u, torsoTop + 10 * u, 1.25 * u, 0, Math.PI * 2); g.fill(); });
  } else if (c.style === 'knight'){
    g.fillStyle = 'rgba(199,208,218,.92)';
    g.beginPath(); g.roundRect(-9.5 * u, torsoTop + 2 * u, 19 * u, torsoH - 4 * u, 6 * u); g.fill();
    g.strokeStyle = '#8d99ae'; g.lineWidth = 1.6 * u;
    g.beginPath(); g.moveTo(0, torsoTop + 3 * u); g.lineTo(0, torsoTop + torsoH - 3 * u); g.stroke();
    g.fillStyle = '#ef476f';
    g.beginPath(); g.moveTo(0, torsoTop + 6 * u); g.lineTo(4.4 * u, torsoTop + 11 * u); g.lineTo(0, torsoTop + 16 * u); g.lineTo(-4.4 * u, torsoTop + 11 * u); g.fill();
  } else {
    /* جيب وخط خياطة صغير يعطي إحساس ملابس حقيقية */
    g.strokeStyle = 'rgba(0,0,0,.20)'; g.lineWidth = 1.4 * u;
    g.beginPath(); g.roundRect(2.5 * u, torsoTop + 7 * u, 5.5 * u, 5 * u, 1.4 * u); g.stroke();
  }
  /* حزام وبنطال / تنورة */
  if (c.style === 'girl'){
    g.fillStyle = pants;
    g.beginPath();
    g.moveTo(-9 * u, hipY - 3 * u); g.lineTo(9 * u, hipY - 3 * u);
    g.lineTo(13 * u, hipY + 8 * u); g.lineTo(-13 * u, hipY + 8 * u); g.fill();
  } else {
    g.fillStyle = robot ? '#7d8ca3' : pants;
    g.beginPath(); g.roundRect(-9 * u, hipY - 3.5 * u, 18 * u, 8 * u, 3 * u); g.fill();
    g.fillStyle = '#3b2a20'; g.fillRect(-9 * u, hipY - 3.5 * u, 18 * u, 2.6 * u);
    g.fillStyle = '#ffd23f'; g.fillRect(-2 * u, hipY - 3.4 * u, 4 * u, 2.4 * u);
  }

  /* الساق الأمامية والذراع الأمامية فوق الجذع */
  limb(3.4 * u, hipY, frontLeg.kneeX, frontLeg.kneeY, frontLeg.footX, frontLeg.footY - 2 * u, legColor, 6.8 * u);
  shoe(frontLeg.footX, frontLeg.footY);
  limb(6.5 * u, shoulderY + 3 * u, frontArm.elbowX, frontArm.elbowY, frontArm.handX, frontArm.handY, robot ? '#aebac7' : shirt, 5.8 * u);
  g.fillStyle = robot ? '#dbe4f5' : skin;
  g.beginPath(); g.arc(frontArm.handX, frontArm.handY, 3.3 * u, 0, Math.PI * 2); g.fill();

  /* درع الفارس على الذراع الأمامية */
  if (c.style === 'knight'){
    g.fillStyle = '#c7d0da'; g.strokeStyle = '#7d8ca3'; g.lineWidth = 2 * u;
    g.beginPath();
    g.moveTo(frontArm.handX - 6 * u, frontArm.handY - 9 * u);
    g.lineTo(frontArm.handX + 7 * u, frontArm.handY - 9 * u);
    g.lineTo(frontArm.handX + 7 * u, frontArm.handY + 3 * u);
    g.quadraticCurveTo(frontArm.handX, frontArm.handY + 11 * u, frontArm.handX - 6 * u, frontArm.handY + 3 * u);
    g.fill(); g.stroke();
    g.fillStyle = '#4361ee';
    g.beginPath(); g.arc(frontArm.handX + .5 * u, frontArm.handY - 2 * u, 3 * u, 0, Math.PI * 2); g.fill();
  }

  /* الرقبة والرأس */
  g.fillStyle = robot ? '#93a5bd' : shade(skin, -10);
  g.fillRect(-3 * u, shoulderY - 4.5 * u, 6 * u, 5.5 * u);
  g.fillStyle = robot ? '#dbe4f5' : skin;
  g.beginPath(); g.arc(0, headY, headR, 0, Math.PI * 2); g.fill();
  /* أذن */
  if (!robot){ g.fillStyle = shade(skin, -8); g.beginPath(); g.arc(-headR + 1.5 * u, headY + 1 * u, 2.6 * u, 0, Math.PI * 2); g.fill(); }

  const blink = (performance.now() % 3400) < 130;
  if (robot){
    g.fillStyle = '#14213d';
    g.beginPath(); g.roundRect(-2 * u, headY - 5 * u, 12 * u, 8 * u, 3.4 * u); g.fill();
    g.fillStyle = '#2ec4b6';
    g.beginPath(); g.arc(4.6 * u, headY - 1 * u, blink ? .7 * u : 2.1 * u, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#52616f'; g.lineWidth = 2.2 * u;
    g.beginPath(); g.moveTo(0, headY - headR); g.lineTo(0, headY - headR - 7 * u); g.stroke();
    g.fillStyle = '#ffb703'; g.beginPath(); g.arc(0, headY - headR - 9 * u, 3.2 * u, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#93a5bd'; g.fillRect(-headR - 2.4 * u, headY - 3.4 * u, 3.4 * u, 7 * u);
  } else {
    /* عين وحاجب وأنف وفم وخد */
    g.fillStyle = '#17202a';
    if (blink){ g.fillRect(3.4 * u, headY - 1.6 * u, 4.6 * u, 1.5 * u); }
    else { g.beginPath(); g.arc(5.6 * u, headY - 1.4 * u, 1.9 * u, 0, Math.PI * 2); g.fill();
           g.fillStyle = '#fff'; g.beginPath(); g.arc(6.3 * u, headY - 2.1 * u, .65 * u, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = shade(hair, 10); g.lineWidth = 1.7 * u; g.lineCap = 'round';
    g.beginPath(); g.moveTo(3 * u, headY - 5.4 * u); g.lineTo(8 * u, headY - 5.9 * u); g.stroke();
    g.strokeStyle = shade(skin, -55); g.lineWidth = 1.5 * u;
    g.beginPath(); g.moveTo(9.6 * u, headY + .6 * u); g.lineTo(8.4 * u, headY + 3 * u); g.stroke();
    g.strokeStyle = '#8a4b3a'; g.lineWidth = 1.8 * u;
    g.beginPath(); g.arc(5.4 * u, headY + 4.6 * u, 3.4 * u, .25, 1.65); g.stroke();
    g.fillStyle = 'rgba(239,111,111,.42)';
    g.beginPath(); g.ellipse(1.8 * u, headY + 3.8 * u, 3 * u, 1.9 * u, 0, 0, Math.PI * 2); g.fill();

    /* الشعر وأغطية الرأس حسب الشكل */
    g.fillStyle = hair;
    if (c.style === 'boy' || c.style === 'astro'){
      g.beginPath();
      g.arc(0, headY - 1.6 * u, headR + .6 * u, Math.PI * 1.02, Math.PI * 2.02);
      g.quadraticCurveTo(6 * u, headY - 6.5 * u, 1 * u, headY - 4.6 * u);
      g.quadraticCurveTo(-5 * u, headY - 7 * u, -headR, headY - 1.6 * u);
      g.fill();
    } else if (c.style === 'girl'){
      g.beginPath(); g.arc(0, headY - 1.4 * u, headR + .8 * u, Math.PI * .98, Math.PI * 2.05); g.fill();
      g.beginPath(); g.ellipse(4.5 * u, headY - 6.4 * u, 6.4 * u, 3.6 * u, -.25, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ef476f'; g.beginPath(); g.arc(-8.6 * u, headY - 6 * u, 2.7 * u, 0, Math.PI * 2); g.fill();
    } else if (c.style === 'cat'){
      g.fillStyle = shirt;
      [[-8, -1], [7, 1]].forEach(([ex, s]) => {
        g.beginPath();
        g.moveTo((ex - 4.6) * u, headY - 6 * u);
        g.lineTo((ex + s * 1.5) * u, headY - 16.5 * u);
        g.lineTo((ex + 5.4) * u, headY - 6.6 * u);
        g.fill();
        g.fillStyle = '#f2a7bb';
        g.beginPath();
        g.moveTo((ex - 2) * u, headY - 7.6 * u);
        g.lineTo((ex + s * 1.2) * u, headY - 13.4 * u);
        g.lineTo((ex + 3) * u, headY - 7.8 * u);
        g.fill();
        g.fillStyle = shirt;
      });
      g.beginPath(); g.arc(0, headY - 2 * u, headR + .8 * u, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    } else if (c.style === 'knight'){
      g.fillStyle = '#c7d0da';
      g.beginPath(); g.arc(0, headY - 1.8 * u, headR + 1.6 * u, Math.PI, 0); g.fill();
      g.fillRect(-headR - 1.6 * u, headY - 2.4 * u, (headR + 1.6 * u) * 2, 2.6 * u);
      g.fillStyle = '#8d99ae';
      for (let i = 0; i < 4; i++) g.fillRect((2.5 + i * 2.6) * u, headY - 6.4 * u, 1.5 * u, 4.4 * u);
      g.fillStyle = '#ef476f';
      g.beginPath();
      g.moveTo(-1.5 * u, headY - headR - 2 * u);
      g.quadraticCurveTo(-13 * u, headY - headR - 7 * u, -15 * u, headY - 4 * u);
      g.quadraticCurveTo(-8 * u, headY - headR - 1 * u, 1.5 * u, headY - headR - 1 * u);
      g.fill();
    }
    if (c.style === 'astro'){
      g.strokeStyle = 'rgba(219,231,239,.95)'; g.lineWidth = 3.4 * u;
      g.beginPath(); g.arc(0, headY, headR + 4.6 * u, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2.4 * u;
      g.beginPath(); g.arc(0, headY, headR + 4.6 * u, Math.PI * 1.18, Math.PI * 1.52); g.stroke();
    }
  }
  g.restore();

  /* اسم اللاعب فوق الرأس */
  if (opts.name){
    g.save();
    g.font = `800 ${Math.max(12, 13 * u)}px Tajawal, system-ui, sans-serif`;
    g.textAlign = 'center';
    const w = g.measureText(opts.name).width + 18;
    g.fillStyle = 'rgba(20,33,61,.82)';
    g.beginPath(); g.roundRect(x + h * .28 - w / 2, y - 30 * u, w, 23 * u, 11 * u); g.fill();
    g.fillStyle = '#fff';
    g.fillText(opts.name, x + h * .28, y - 14.5 * u);
    g.restore();
  }
}

/* ---------------- رسم العناصر والخلفية ---------------- */
function seeded(n){ const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }

function drawElement(g, e, time){
  const x = e.x * TILE, y = e.y * TILE, w = e.w * TILE, h = e.h * TILE;
  const col = e.color;
  g.save();
  if (e.type === 'grass' || e.type === 'ground'){
    g.fillStyle = e.type === 'grass' ? '#8a5a35' : col;
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(0,0,0,.16)';
    const dots = Math.max(2, Math.round(w / 16));
    for (let i = 0; i < dots; i++){
      const dx = x + seeded(e.x * 10 + i) * (w - 9), dy = y + h * .45 + seeded(e.y * 10 + i) * (h * .45);
      g.beginPath(); g.ellipse(dx + 4, dy, 4.4, 2.8, 0, 0, Math.PI * 2); g.fill();
    }
    if (e.type === 'grass'){
      g.fillStyle = col; g.fillRect(x, y, w, Math.min(14, h * .38));
      g.fillStyle = shade(col, 26);
      const blades = Math.max(3, Math.round(w / 9));
      for (let i = 0; i < blades; i++){
        const bx = x + 3 + i * (w - 6) / blades, bh = 5 + seeded(e.x * 31 + i) * 6;
        g.beginPath(); g.moveTo(bx, y + 2); g.lineTo(bx + 2, y - bh); g.lineTo(bx + 4.4, y + 2); g.fill();
      }
    }
  } else if (e.type === 'block'){
    g.fillStyle = col; g.fillRect(x + 1, y + 1, w - 2, h - 2);
    g.strokeStyle = shade(col, -58); g.lineWidth = 3;
    g.strokeRect(x + 5, y + 5, w - 10, h - 10);
    g.beginPath(); g.moveTo(x + 5, y + h / 2); g.lineTo(x + w - 5, y + h / 2); g.stroke();
    g.fillStyle = shade(col, -70);
    [[9,9],[w-9,9],[9,h-9],[w-9,h-9]].forEach(([dx,dy]) => { g.beginPath(); g.arc(x + dx, y + dy, 2.4, 0, Math.PI * 2); g.fill(); });
  } else if (e.type === 'bridge'){
    g.fillStyle = shade(col, -42); g.fillRect(x, y + h * .52, w, h * .24);
    const planks = Math.max(2, Math.round(w / 15));
    for (let i = 0; i < planks; i++){
      g.fillStyle = i % 2 ? shade(col, 14) : col;
      g.fillRect(x + 2 + i * (w - 4) / planks, y + h * .3, (w - 4) / planks - 3, h * .46);
    }
    g.strokeStyle = '#5f3d22'; g.lineWidth = 3.4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y + h * .26); g.lineTo(x + w, y + h * .26); g.stroke();
    g.lineWidth = 2.4;
    for (let i = 0; i <= planks; i++){
      const px = x + i * w / planks;
      g.beginPath(); g.moveTo(px, y + h * .26); g.lineTo(px, y + h * .52); g.stroke();
    }
  } else if (e.type === 'platform'){
    g.fillStyle = col;
    g.beginPath(); g.roundRect(x, y + h * .2, w, h * .42, 6); g.fill();
    g.fillStyle = shade(col, 34);
    g.beginPath(); g.roundRect(x, y + h * .2, w, h * .17, 6); g.fill();
    g.fillStyle = shade(col, -52);
    g.fillRect(x + w * .14, y + h * .62, 7, h * .3);
    g.fillRect(x + w * .86 - 7, y + h * .62, 7, h * .3);
  } else if (e.type === 'coin'){
    const bob = Math.sin(time / 340 + e.x * 1.7) * 3;
    const spin = Math.abs(Math.cos(time / 520 + e.x)) * .72 + .28;
    const cx = x + w / 2, cy = y + h / 2 + bob, r = Math.min(w, h) * .36;
    g.fillStyle = col;
    g.beginPath(); g.ellipse(cx, cy, r * spin, r, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = shade(col, -72); g.lineWidth = 3; g.stroke();
    if (spin > .45){
      g.fillStyle = shade(col, -95);
      g.beginPath();
      for (let i = 0; i < 10; i++){
        const a = -Math.PI / 2 + i * Math.PI / 5, rr = (i % 2 ? r * .42 : r * .72) * spin;
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * (i % 2 ? r * .42 : r * .72);
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.fill();
    }
  } else if (e.type === 'spike'){
    const teeth = Math.max(2, Math.round(w / 14));
    for (let i = 0; i < teeth; i++){
      const tx = x + i * w / teeth, tw = w / teeth;
      const grad = g.createLinearGradient(tx, y, tx + tw, y);
      grad.addColorStop(0, shade(col, 34)); grad.addColorStop(1, shade(col, -36));
      g.fillStyle = grad;
      g.beginPath(); g.moveTo(tx, y + h); g.lineTo(tx + tw / 2, y + h * .14); g.lineTo(tx + tw, y + h); g.fill();
    }
    g.fillStyle = shade(col, -58); g.fillRect(x, y + h - 5, w, 5);
  } else if (e.type === 'tree'){
    const trunkW = Math.max(7, w * .16);
    g.fillStyle = '#7a4a2b';
    g.beginPath(); g.roundRect(x + w / 2 - trunkW / 2, y + h * .52, trunkW, h * .48, 3); g.fill();
    g.strokeStyle = '#7a4a2b'; g.lineWidth = trunkW * .55; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + w / 2, y + h * .62); g.lineTo(x + w * .24, y + h * .44); g.stroke();
    g.beginPath(); g.moveTo(x + w / 2, y + h * .58); g.lineTo(x + w * .78, y + h * .4); g.stroke();
    const blobs = [[.5,.3,.34],[.24,.42,.24],[.76,.42,.24],[.38,.18,.24],[.64,.17,.22]];
    blobs.forEach(([bx, by, br], i) => {
      g.fillStyle = shade(col, i % 2 ? 16 : -8);
      g.beginPath(); g.arc(x + bx * w, y + by * h, br * Math.max(w, h * .62), 0, Math.PI * 2); g.fill();
    });
    g.fillStyle = '#ef476f';
    for (let i = 0; i < 5; i++){
      g.beginPath();
      g.arc(x + (.22 + seeded(e.x * 7 + i) * .56) * w, y + (.14 + seeded(e.y * 7 + i) * .36) * h, 3.1, 0, Math.PI * 2);
      g.fill();
    }
  } else if (e.type === 'flag'){
    const poleX = x + w * .3;
    g.fillStyle = '#5f3d22'; g.fillRect(poleX - 2.6, y, 5.2, h);
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(poleX, y - 2, 5, 0, Math.PI * 2); g.fill();
    const wave = Math.sin(time / 240) * 4;
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(poleX + 3, y + 4);
    g.quadraticCurveTo(poleX + w * .42, y + 2 + wave, poleX + w * .72, y + h * .17 + wave);
    g.quadraticCurveTo(poleX + w * .42, y + h * .3 - wave, poleX + 3, y + h * .34);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.beginPath(); g.arc(poleX + w * .3, y + h * .18 + wave * .5, Math.min(w, h) * .085, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#cbbd9d';
    g.beginPath(); g.ellipse(poleX, y + h - 2, w * .3, 5, 0, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

function drawSpawnMarker(g, time){
  const x = game.spawn.x * TILE, y = (game.spawn.y + 1.6) * TILE;
  g.save();
  g.strokeStyle = 'rgba(14,149,148,.95)'; g.lineWidth = 3; g.setLineDash([8, 6]);
  g.lineDashOffset = -time / 60;
  g.beginPath(); g.ellipse(x + TILE / 2, y - 3, 26, 9, 0, 0, Math.PI * 2); g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#0e9594';
  g.font = '800 13px Tajawal, system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText('نقطة البداية', x + TILE / 2, y + 20);
  g.restore();
}

function drawBackground(g, camX, camY, vw, vh, time){
  const sky = g.createLinearGradient(0, camY, 0, camY + vh);
  sky.addColorStop(0, '#8fd8f2'); sky.addColorStop(.62, '#c4ecf8'); sky.addColorStop(1, '#e8f7e9');
  g.fillStyle = sky; g.fillRect(camX, camY, vw, vh);
  /* الشمس بأشعة ناعمة */
  const sunX = camX + vw * .86, sunY = camY + vh * .15;
  g.fillStyle = 'rgba(255,210,63,.35)';
  g.beginPath(); g.arc(sunX, sunY, 58, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffd23f';
  g.beginPath(); g.arc(sunX, sunY, 38, 0, Math.PI * 2); g.fill();
  /* غيوم تتحرك ببطء مع اختلاف المنظر */
  g.fillStyle = 'rgba(255,255,255,.94)';
  for (let i = 0; i < 8; i++){
    const span = vw + 340;
    const cx = camX + (((i * 310 - camX * .22 - time / 260) % span) + span) % span - 170;
    const cy = camY + 44 + (i % 3) * 52, s = .75 + (i % 4) * .16;
    g.beginPath();
    g.ellipse(cx, cy, 56 * s, 23 * s, 0, 0, Math.PI * 2);
    g.ellipse(cx + 40 * s, cy + 5 * s, 42 * s, 18 * s, 0, 0, Math.PI * 2);
    g.ellipse(cx - 42 * s, cy + 7 * s, 38 * s, 16 * s, 0, 0, Math.PI * 2);
    g.fill();
  }
  /* طيور بعيدة */
  g.strokeStyle = 'rgba(20,33,61,.5)'; g.lineWidth = 2.4; g.lineCap = 'round';
  for (let i = 0; i < 4; i++){
    const bx = camX + (((i * 420 - camX * .3 - time / 90) % (vw + 240)) + vw + 240) % (vw + 240) - 120;
    const by = camY + 90 + i * 34 + Math.sin(time / 420 + i) * 5;
    const flap = Math.sin(time / 160 + i * 2) * 4;
    g.beginPath();
    g.moveTo(bx - 11, by + flap); g.quadraticCurveTo(bx - 4, by - 5, bx, by);
    g.quadraticCurveTo(bx + 4, by - 5, bx + 11, by + flap);
    g.stroke();
  }
  /* تلال بعيدة وقريبة */
  const hill = (parallax, base, amp, color, step) => {
    g.fillStyle = color; g.beginPath();
    g.moveTo(camX, camY + vh);
    for (let sx = -step; sx <= vw + step; sx += step){
      const wx = camX + sx;
      const hy = camY + vh - base - Math.abs(Math.sin((wx * parallax) / 290)) * amp;
      g.lineTo(wx, hy);
    }
    g.lineTo(camX + vw, camY + vh); g.fill();
  };
  hill(.45, 66, 120, '#9ed29a', 46);
  hill(.65, 26, 82, '#7fbf7a', 40);
}

/* ---------------- العرض والكاميرا ---------------- */
function resizeCanvas(){
  const shell = $('canvasShell');
  const rect = shell.getBoundingClientRect();
  view.cssW = Math.max(280, rect.width);
  view.cssH = Math.max(260, rect.height);
  view.dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(view.cssW * view.dpr);
  canvas.height = Math.round(view.cssH * view.dpr);
}
function viewScale(){
  /* على الجوال نعرض نحو 13 مربعاً بالعرض، وعلى الشاشات الكبيرة أكثر */
  const fitH = view.cssH / WORLD_PX_H;
  const fitW = view.cssW / (22 * TILE);
  return Math.max(fitH, Math.min(fitW * 1.9, fitH * 1.65)) * camera.zoom;
}
function visibleWorld(){
  const s = viewScale();
  return {w: view.cssW / s, h: view.cssH / s, scale: s};
}
function clampCamera(){
  const v = visibleWorld();
  camera.x = clamp(camera.x, 0, Math.max(0, WORLD_PX_W - v.w));
  camera.y = clamp(camera.y, Math.min(0, WORLD_PX_H - v.h), Math.max(0, WORLD_PX_H - v.h));
  if (v.h >= WORLD_PX_H) camera.y = (WORLD_PX_H - v.h) / 2;
}
function editorCharacterBox(){
  const s = charSize();
  return {
    x: game.spawn.x * TILE + (TILE - s.w) / 2,
    y: (game.spawn.y + 1.6) * TILE - s.h,
    w: s.w, h: s.h
  };
}
function elementBox(e){ return {x:e.x * TILE, y:e.y * TILE, w:e.w * TILE, h:e.h * TILE}; }

function drawSelection(g, box, time){
  g.save();
  g.strokeStyle = '#ff6b4a'; g.lineWidth = 3 / viewScale() * 1.4;
  g.setLineDash([9, 6]); g.lineDashOffset = -time / 55;
  g.beginPath(); g.roundRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12, 12); g.stroke();
  g.setLineDash([]);
  /* مقبض تغيير الحجم في الزاوية */
  g.fillStyle = '#fff'; g.strokeStyle = '#ff6b4a'; g.lineWidth = 3;
  g.beginPath(); g.arc(box.x + box.w + 6, box.y + box.h + 6, 10, 0, Math.PI * 2); g.fill(); g.stroke();
  g.strokeStyle = '#ff6b4a'; g.lineWidth = 2.4; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(box.x + box.w + 1, box.y + box.h + 11);
  g.lineTo(box.x + box.w + 11, box.y + box.h + 1);
  g.moveTo(box.x + box.w + 6, box.y + box.h + 11);
  g.lineTo(box.x + box.w + 11, box.y + box.h + 6);
  g.stroke();
  g.restore();
}

function render(time){
  const v = visibleWorld();
  if (mode === 'play'){
    camera.x = lerp(camera.x, clamp(player.x + player.w / 2 - v.w / 2, 0, Math.max(0, WORLD_PX_W - v.w)), .16);
    camera.y = lerp(camera.y, clamp(player.y + player.h / 2 - v.h * .58, Math.min(0, WORLD_PX_H - v.h), Math.max(0, WORLD_PX_H - v.h)), .12);
    if (v.h >= WORLD_PX_H) camera.y = (WORLD_PX_H - v.h) / 2;
  } else clampCamera();

  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.cssW, view.cssH);
  ctx.scale(v.scale, v.scale);
  ctx.translate(-camera.x, -camera.y);

  drawBackground(ctx, camera.x, camera.y, v.w, v.h, time);

  const sorted = [...game.elements].sort((a, b) => (a.type === 'tree' ? -1 : 0) - (b.type === 'tree' ? -1 : 0));
  sorted.forEach(e => {
    if (e.type === 'coin' && collected.has(e.id)) return;
    const b = elementBox(e);
    if (b.x + b.w < camera.x - 60 || b.x > camera.x + v.w + 60) return;
    drawElement(ctx, e, time);
  });

  if (mode === 'editor'){
    /* شبكة خفيفة تساعد على وضع العناصر */
    ctx.strokeStyle = 'rgba(255,255,255,.20)'; ctx.lineWidth = 1 / v.scale;
    const gx0 = Math.floor(camera.x / TILE) * TILE, gy0 = Math.floor(camera.y / TILE) * TILE;
    ctx.beginPath();
    for (let x = gx0; x < camera.x + v.w + TILE; x += TILE){ ctx.moveTo(x, camera.y); ctx.lineTo(x, camera.y + v.h); }
    for (let y = gy0; y < camera.y + v.h + TILE; y += TILE){ ctx.moveTo(camera.x, y); ctx.lineTo(camera.x + v.w, y); }
    ctx.stroke();
    drawSpawnMarker(ctx, time);
  }

  remotePlayers.forEach(p => {
    const c = normalizeCharacter(p.characterProps, p.character);
    const s = charSize(c);
    drawCharacter(ctx, p.x, p.y, s.h, c, {
      dir:p.dir, moving:p.moving, phase:p.phase || 0, name:p.name
    });
  });

  if (mode === 'editor'){
    if (game.characterPresent){
      const b = editorCharacterBox();
      const selected = selection && (selection.kind === 'character' || selection.kind === 'all');
      drawCharacter(ctx, b.x, b.y, b.h, game.character, {
        dir: game.character.dir,
        moving: selection && selection.kind === 'character',
        phase: previewPhase,
        name: game.character.name
      });
      if (selected) drawSelection(ctx, b, time);
    }
    if (selection && selection.kind === 'element'){
      const e = game.elements.find(el => el.id === selection.id);
      if (e) drawSelection(ctx, elementBox(e), time);
    }
    if (selection && selection.kind === 'all'){
      game.elements.forEach(e => drawSelection(ctx, elementBox(e), time));
    }
  } else if (game.characterPresent) {
    /* ظل تحت اللاعب */
    ctx.fillStyle = 'rgba(20,33,61,.22)';
    ctx.beginPath();
    ctx.ellipse(player.x + player.w / 2, player.y + player.h + 4, player.w * .52, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    drawCharacter(ctx, player.x, player.y, player.h, game.character, {
      dir: player.dir, moving: player.moving, airborne: !player.onGround,
      phase: player.phase, name: $('playerName').value.trim()
    });
  }

  drawPreview(time);
}

/* معاينة المشي الحية داخل لوحة الخصائص والمصغّرة */
function drawPreview(time){
  const pv = $('walkPreview');
  if (pv && pv.offsetParent !== null && game.characterPresent){
    const g = pv.getContext('2d');
    const w = pv.width, h = pv.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 5; i++){
      const cx = ((i * 130 - time / 14) % (w + 160) + w + 160) % (w + 160) - 80;
      g.beginPath(); g.ellipse(cx, 34 + (i % 2) * 18, 34, 12, 0, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(20,33,61,.25)'; g.lineWidth = 3; g.setLineDash([16, 14]);
    g.lineDashOffset = time / 9;
    g.beginPath(); g.moveTo(0, h - 24); g.lineTo(w, h - 24); g.stroke(); g.setLineDash([]);
    const ch = Math.min(150, h - 44) * clamp(game.character.size, .8, 1.25);
    drawCharacter(g, w / 2 - ch * .28, h - 24 - ch, ch, game.character, {
      dir: game.character.dir, moving:true, phase: previewPhase
    });
  }
}

function updateCharacterCard(){
  if (!game.characterPresent){
    $('characterCardName').textContent = 'لا توجد شخصية';
    $('characterCardMeta').textContent = 'اضغط هنا أو اختر «شخصية» من العناصر لإضافتها';
    const thumb0 = $('characterThumb');
    if (thumb0) thumb0.getContext('2d').clearRect(0, 0, thumb0.width, thumb0.height);
    return;
  }
  $('characterCardName').textContent = game.character.name;
  const ws = WALK_STYLES[game.character.walkStyle];
  $('characterCardMeta').textContent =
    `${CHARACTER_STYLES[game.character.style].name} — ${ws.name}. اضغط لتغيير كل شيء فيها`;
  const thumb = $('characterThumb');
  if (thumb){
    const g = thumb.getContext('2d');
    g.clearRect(0, 0, thumb.width, thumb.height);
    drawCharacter(g, thumb.width / 2 - 34, 14, 122, game.character, {dir:1, moving:false, phase:0});
  }
}

/* ---------------- فيزياء اللعب ---------------- */
function solidElements(){
  return game.elements.filter(e => ELEMENT_TYPES[e.type].solid);
}
function overlaps(a, b){
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function resetPlayer(keepCoins = false){
  player = makePlayer();
  jumpBuffer = 0; coyoteTime = 0; jumpWasHeld = false;
  if (!keepCoins){ collected = new Set(); $('coinsLabel').textContent = '0'; }
  won = false; playTime = 0;
  $('winBanner').hidden = true;
}
function respawn(msg){
  if (msg) toast(msg);
  const coins = collected;
  resetPlayer(true);
  collected = coins;
  $('coinsLabel').textContent = String(collected.size);
}
function inputAxis(){
  const left = keys.ArrowLeft || keys.KeyA;
  const right = keys.ArrowRight || keys.KeyD;
  if (left || right) return (right ? 1 : 0) - (left ? 1 : 0);
  if (joystick.active && Math.abs(joystick.x) > .001) return clamp(joystick.x, -1, 1);
  if (scriptMoveAxis !== null) return clamp(scriptMoveAxis, -1, 1);
  return 0;
}
function updatePlayer(dt){
  if (mode !== 'play' || won || !game.characterPresent) return;
  playTime += dt;
  runScriptHooks('update', dt);
  const c = game.character;
  const jumpHeld = !!(keys.Space || keys.ArrowUp || keys.KeyW || keys.jump);
  const step = dt * 60;
  const axis = inputAxis();
  const targetVx = axis * c.speed * scriptSpeedMultiplier;
  /* تسارع واحتكاك وانعطاف سلس، ووقوف سريع دون انزلاق */
  const rate = player.onGround ? (axis ? 13 : 19) : (axis ? 6.5 : 1.6);
  player.vx += (targetVx - player.vx) * (1 - Math.exp(-rate * dt));
  if (!axis && Math.abs(player.vx) < .09) player.vx = 0;
  player.moving = Math.abs(player.vx) > .28;
  if (Math.abs(axis) > .08) player.dir = Math.sign(axis);
  else if (Math.abs(player.vx) > .4) player.dir = Math.sign(player.vx);

  coyoteTime = player.onGround ? .11 : Math.max(0, coyoteTime - dt);
  if ((jumpHeld && !jumpWasHeld) || scriptJumpQueued) jumpBuffer = .13;
  else jumpBuffer = Math.max(0, jumpBuffer - dt);
  scriptJumpQueued = false;
  jumpWasHeld = jumpHeld;
  if (jumpBuffer > 0 && (player.onGround || coyoteTime > 0)){
    player.vy = -c.jump; player.onGround = false;
    jumpBuffer = 0; coyoteTime = 0;
    runScriptHooks('jump');
  }
  if (!jumpHeld && player.vy < -4.2) player.vy = -4.2; /* نط قصير عند ترك الزر بسرعة */
  player.vy = Math.min(16, player.vy + .62 * c.gravity * step);
  if (player.moving && player.onGround){
    const ws = WALK_STYLES[c.walkStyle];
    /* سرعة الأنيميشن مربوطة بسرعة الحركة الفعلية وأسلوب المشي */
    player.phase += dt * 9.5 * ws.rate * c.walkRate * (Math.abs(player.vx) / 4.4);
  }

  const solids = solidElements().map(elementBox);
  /* حركة أفقية ثم تصادم */
  player.x = clamp(player.x + player.vx * step, 0, WORLD_PX_W - player.w);
  solids.forEach(b => {
    if (!overlaps(player, b)) return;
    if (player.vx > 0) player.x = b.x - player.w - .01;
    else if (player.vx < 0) player.x = b.x + b.w + .01;
  });
  /* حركة عمودية ثم تصادم */
  player.y += player.vy * step;
  const wasFalling = player.vy >= 0;
  player.onGround = false;
  solids.forEach(b => {
    if (!overlaps(player, b)) return;
    if (wasFalling && player.y + player.h - b.y < 30){
      player.y = b.y - player.h - .01; player.vy = 0; player.onGround = true;
    } else if (!wasFalling){
      player.y = b.y + b.h + .01; player.vy = 0;
    }
  });
  if (player.y > WORLD_PX_H + 120){ respawn('وقعت! رجعت لنقطة البداية'); return; }

  const center = {x:player.x + 4, y:player.y + 4, w:player.w - 8, h:player.h - 6};
  for (const e of game.elements){
    if (ELEMENT_TYPES[e.type].solid) continue;
    const b = elementBox(e);
    const hitBox = e.type === 'spike'
      ? {x:b.x + 5, y:b.y + b.h * .42, w:b.w - 10, h:b.h * .58}
      : {x:b.x + b.w * .18, y:b.y + b.h * .1, w:b.w * .64, h:b.h * .85};
    if (!overlaps(center, hitBox)) continue;
    if (e.type === 'coin' && !collected.has(e.id)){
      collected.add(e.id);
      $('coinsLabel').textContent = String(collected.size);
      toast('جمعت عملة — المجموع ' + collected.size);
      runScriptHooks('collect', collected.size);
    } else if (e.type === 'spike'){
      respawn('انتبه من الأشواك!');
      return;
    } else if (e.type === 'flag' && !won){
      won = true;
      const total = game.elements.filter(el => el.type === 'coin').length;
      $('winStats').textContent = `جمعت ${collected.size} من ${total} عملة في ${Math.round(playTime)} ثانية`;
      $('winBanner').hidden = false;
      runScriptHooks('win');
    }
  }
  sendPosition();
}

function loop(now){
  const dt = clamp((now - lastFrameAt) / 1000, 0, .05);
  lastFrameAt = now;
  const ws = WALK_STYLES[game.character.walkStyle];
  previewPhase += dt * 9.5 * ws.rate * game.character.walkRate;
  updatePlayer(dt);
  render(now);
  requestAnimationFrame(loop);
}

/* ---------------- أدوات المحرر ولوحة الخصائص ---------------- */
function setPanel(id){
  document.querySelectorAll('.ptab').forEach(b => b.classList.toggle('active', b.dataset.panel === id));
  document.querySelectorAll('.panel-page').forEach(p => p.classList.toggle('active', p.id === id));
}
document.querySelectorAll('.ptab').forEach(b => b.addEventListener('click', () => setPanel(b.dataset.panel)));

function setEditorTool(tool){
  editorTool = tool;
  $('selectModeBtn').classList.toggle('active', tool === 'select');
  $('panModeBtn').classList.toggle('active', tool === 'pan');
  renderTools();
  $('controlsHint').textContent =
    tool === 'select' ? 'اضغط على الشخصية أو أي عنصر لتعديله. اسحب العنصر لتحريكه، واسحب مساحة فارغة لتحريك الكاميرا.' :
    tool === 'pan' ? 'اسحب المشهد لتحريك الكاميرا.' :
    tool === 'erase' ? 'اضغط أو اسحب فوق العناصر لمسحها.' :
    tool === 'character' ? 'اضغط على المشهد لوضع الشخصية هناك، ثم عدّل كل خصائصها.' :
    tool === 'spawn' ? 'اضغط على المشهد لتحديد نقطة بداية الشخصية.' :
    `اضغط أو اسحب على المشهد لوضع: ${ELEMENT_TYPES[tool].name}`;
}
function renderTools(){
  $('tools').innerHTML = TOOL_ORDER.map(type => {
    const meta = TOOL_META[type] || {name:ELEMENT_TYPES[type].name, icon:type};
    return `<button type="button" class="tool ${editorTool === type ? 'active' : ''}" data-tool="${type}" title="إضافة ${meta.name} إلى المشهد">${ICONS[meta.icon]}<span>${meta.name}</span></button>`;
  }).join('') +
  `<button type="button" class="tool ${editorTool === 'erase' ? 'active' : ''}" data-tool="erase" title="مسح العناصر بالضغط أو السحب">${ICONS.erase}<span>ممحاة</span></button>`;
  document.querySelectorAll('[data-tool]').forEach(b =>
    b.addEventListener('click', () => {
      setMode('editor');
      if (b.dataset.tool === 'character' && !game.characterPresent){
        addCharacterAt(game.spawn.x, game.spawn.y);
        setEditorTool('select');
        selectCharacter(window.innerWidth <= 980);
        closePaletteOnMobile();
        return;
      }
      setEditorTool(b.dataset.tool);
      closePaletteOnMobile();
    }));
}
function addCharacterAt(tileX, tileY){
  game.characterPresent = true;
  game.spawn.x = clamp(tileX, 0, WORLD_W - 1);
  game.spawn.y = clamp(tileY, 0, WORLD_H - 1.6);
  commit(); updateCharacterCard(); resetPlayer();
  toast('تمت إضافة الشخصية — اضغط عليها لتعديل كل شيء فيها');
}
function selectAll(){
  setMode('editor');
  selection = {kind:'all'};
  setEditorTool('select');
  renderProps(); setPanel('propsPanel');
  toast('تم تحديد كل المشهد');
}
function deleteAll(ask = true){
  const count = game.elements.length + (game.characterPresent ? 1 : 0);
  if (!count){ toast('المشهد فارغ أصلاً'); return; }
  if (ask && !confirm('حذف كل شيء؟ سيُحذف ' + count + ' عنصراً بما فيها الشخصية، وستبدأ من مشهد فارغ تماماً.')) return;
  game.elements = [];
  game.characterPresent = false;
  selection = null;
  commit(); renderProps(); updateCharacterCard(); resetPlayer();
  toast('تم حذف الكل — مشهد فارغ، أضف شخصية وعناصر من الجانب');
}
function deleteSelection(){
  if (!selection) return;
  if (selection.kind === 'all'){ deleteAll(true); return; }
  if (selection.kind === 'character'){
    if (!confirm('حذف الشخصية من المشهد؟ تقدر ترجعها من العناصر في الجانب.')) return;
    game.characterPresent = false;
  } else {
    game.elements = game.elements.filter(el => el.id !== selection.id);
  }
  selection = null;
  commit(); renderProps(); updateCharacterCard(); resetPlayer();
}
function duplicateSelection(){
  if (!selection || selection.kind !== 'element') return;
  const e = game.elements.find(el => el.id === selection.id);
  if (!e) return;
  const copy = Object.assign({}, e, {id:uid(), x:clamp(e.x + 1, 0, WORLD_W - e.w), y:clamp(e.y - 1, 0, WORLD_H - e.h)});
  game.elements.push(copy); commit(); selectElement(copy.id);
  toast('تم تكرار ' + ELEMENT_TYPES[e.type].name);
}
function closePaletteOnMobile(){
  if (window.innerWidth <= 980){
    $('palette').classList.remove('open');
    $('paletteToggleBtn').setAttribute('aria-expanded', 'false');
  }
}
$('paletteToggleBtn').addEventListener('click', () => {
  const open = $('palette').classList.toggle('open');
  $('paletteToggleBtn').setAttribute('aria-expanded', String(open));
});
$('paletteCloseBtn').addEventListener('click', closePaletteOnMobile);
$('selectAllBtn').addEventListener('click', selectAll);
$('deleteAllBtn').addEventListener('click', () => deleteAll(true));
$('selectModeBtn').addEventListener('click', () => { setMode('editor'); setEditorTool('select'); });
$('panModeBtn').addEventListener('click', () => { setMode('editor'); setEditorTool('pan'); });
$('editCharacterBtn').addEventListener('click', () => selectCharacter(true));

function selectCharacter(openPanel = false){
  if (!game.characterPresent) addCharacterAt(game.spawn.x, game.spawn.y);
  selection = {kind:'character'};
  renderProps();
  if (openPanel) setPanel('propsPanel');
}
function selectElement(id, openPanel = false){
  selection = {kind:'element', id};
  renderProps();
  if (openPanel) setPanel('propsPanel');
}
function clearSelection(){ selection = null; renderProps(); }

const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

function rangeField(id, label, min, max, step, value, format){
  return `<label class="field">${label}
    <span class="range-row">
      <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}">
      <output id="${id}Out">${format(value)}</output>
    </span>
  </label>`;
}
function bindRange(id, format, apply){
  const input = $(id);
  if (!input) return;
  input.addEventListener('input', () => {
    $(id + 'Out').textContent = format(+input.value);
    apply(+input.value);
    autosave();
  });
  input.addEventListener('change', commit);
}
function colorField(id, label, value, swatches){
  return `<div>
    <label class="color-field"><input type="color" id="${id}" value="${value}"><span>${label}</span></label>
    ${swatches ? `<div class="swatches" data-swatches="${id}">${swatches.map(c =>
      `<button type="button" class="swatch ${c.toLowerCase() === value.toLowerCase() ? 'active' : ''}" data-color="${c}" style="background:${c}" aria-label="${label} ${c}"></button>`).join('')}</div>` : ''}
  </div>`;
}
function bindColor(id, apply){
  const input = $(id);
  if (!input) return;
  input.addEventListener('input', () => { apply(input.value); autosave(); markSwatch(id, input.value); });
  input.addEventListener('change', commit);
  const wrap = document.querySelector(`[data-swatches="${id}"]`);
  if (wrap) wrap.querySelectorAll('[data-color]').forEach(b => b.addEventListener('click', () => {
    input.value = b.dataset.color;
    apply(b.dataset.color);
    markSwatch(id, b.dataset.color);
    commit();
  }));
}
function markSwatch(id, value){
  const wrap = document.querySelector(`[data-swatches="${id}"]`);
  if (wrap) wrap.querySelectorAll('[data-color]').forEach(b =>
    b.classList.toggle('active', b.dataset.color.toLowerCase() === value.toLowerCase()));
}

function renderProps(){
  const box = $('props');
  if (!selection){
    box.innerHTML = `<div class="props-empty">
      ${ICONS.character}
      <p><b>لم تختر شيئاً بعد</b><br>اضغط على الشخصية داخل المشهد لتغيير شكلها وألوانها ومشيها، أو اضغط على أي عنصر لتعديله.</p>
      <button type="button" class="btn solid" id="emptyEditChar">تعديل الشخصية</button>
    </div>`;
    $('emptyEditChar').addEventListener('click', () => selectCharacter(false));
    return;
  }
  if (selection.kind === 'all'){
    const count = game.elements.length + (game.characterPresent ? 1 : 0);
    box.innerHTML = `<div class="props-head">
      <span class="badge">${ICONS.block}</span>
      <div><h2>كل المشهد محدد</h2><p>${count} عنصراً محدداً، بما فيها الشخصية إن وجدت</p></div>
    </div>
    <div class="props-actions">
      <button type="button" class="btn danger full" id="deleteSelectionBtn">حذف كل المحدد</button>
      <button type="button" class="btn full" id="clearSelectionBtn">إلغاء التحديد</button>
    </div>`;
    $('deleteSelectionBtn').addEventListener('click', () => deleteAll(true));
    $('clearSelectionBtn').addEventListener('click', clearSelection);
    return;
  }
  if (selection.kind === 'character') renderCharacterProps(box);
  else renderElementProps(box);
}

function renderCharacterProps(box){
  const c = game.character;
  box.innerHTML = `
    <div class="props-head">
      <span class="badge">${ICONS.character}</span>
      <div><h2>خصائص الشخصية</h2><p>كل تعديل يظهر فوراً في المشهد وفي اللعب</p></div>
    </div>
    <div class="preview-box"><canvas id="walkPreview" width="640" height="340"></canvas></div>
    <p class="preview-caption">معاينة حية: هكذا ستمشي شخصيتك</p>

    <label class="field">اسم الشخصية
      <input type="text" id="charName" maxlength="24" value="${esc(c.name)}" autocomplete="off">
    </label>

    <div class="section-label">شكل الشخصية</div>
    <div class="chip-row" id="charStyles">
      ${Object.entries(CHARACTER_STYLES).map(([id, s]) =>
        `<button type="button" class="pick ${c.style === id ? 'active' : ''}" data-style="${id}" title="${s.desc}">${s.name}</button>`).join('')}
    </div>

    <div class="section-label">أسلوب المشي</div>
    <div class="walk-grid" id="walkStyles">
      ${Object.entries(WALK_STYLES).map(([id, s]) =>
        `<button type="button" class="walk-card ${c.walkStyle === id ? 'active' : ''}" data-walk="${id}"><b>${s.name}</b><small>${s.desc}</small></button>`).join('')}
    </div>
    ${rangeField('charWalkRate', 'سرعة حركة الأرجل والذراعين', .4, 2.2, .05, c.walkRate, v => Math.round(v * 100) + '٪')}

    <div class="section-label">الألوان</div>
    <div class="color-grid">
      ${colorField('charSkin', 'لون البشرة', c.skin, SKIN_TONES)}
      ${colorField('charHair', 'لون الشعر', c.hair, HAIR_COLORS)}
      ${colorField('charShirt', 'لون القميص', c.shirt, CLOTH_COLORS)}
      ${colorField('charPants', 'لون البنطال', c.pants, CLOTH_COLORS)}
      ${colorField('charShoes', 'لون الحذاء', c.shoes, CLOTH_COLORS)}
    </div>

    <div class="section-label">الجسم والحركة</div>
    ${rangeField('charSize', 'حجم الشخصية', .65, 1.6, .05, c.size, v => Math.round(v * 100) + '٪')}
    ${rangeField('charSpeed', 'سرعة المشي', 1.5, 9, .1, c.speed, v => v.toFixed(1))}
    ${rangeField('charJump', 'قوة القفز', 6, 19, .2, c.jump, v => v.toFixed(1))}
    ${rangeField('charGravity', 'الجاذبية عليها', .35, 1.9, .05, c.gravity, v => Math.round(v * 100) + '٪')}

    <div class="section-label">اتجاه البداية</div>
    <div class="chip-row" id="charDir">
      <button type="button" class="pick ${c.dir === 1 ? 'active' : ''}" data-dir="1">تنظر لليمين</button>
      <button type="button" class="pick ${c.dir === -1 ? 'active' : ''}" data-dir="-1">تنظر لليسار</button>
    </div>

    <div class="props-actions">
      <button type="button" class="btn solid full" id="testWalkBtn">جرّبها في وضع اللعب</button>
      <button type="button" class="btn" id="randomCharBtn">شكل عشوائي</button>
      <button type="button" class="btn" id="resetCharBtn">إعادة الافتراضي</button>
    </div>`;

  $('charName').addEventListener('input', e => { c.name = e.target.value.slice(0, 24); updateCharacterCard(); autosave(); });
  $('charName').addEventListener('change', commit);
  box.querySelectorAll('[data-style]').forEach(b => b.addEventListener('click', () => {
    c.style = b.dataset.style; commit(); renderCharacterProps(box); updateCharacterCard();
  }));
  box.querySelectorAll('[data-walk]').forEach(b => b.addEventListener('click', () => {
    c.walkStyle = b.dataset.walk; commit(); renderCharacterProps(box); updateCharacterCard();
    toast('أسلوب المشي: ' + WALK_STYLES[c.walkStyle].name);
  }));
  box.querySelectorAll('[data-dir]').forEach(b => b.addEventListener('click', () => {
    c.dir = +b.dataset.dir; commit(); renderCharacterProps(box);
  }));
  bindRange('charWalkRate', v => Math.round(v * 100) + '٪', v => { c.walkRate = v; });
  bindRange('charSize', v => Math.round(v * 100) + '٪', v => { c.size = v; updateCharacterCard(); });
  bindRange('charSpeed', v => v.toFixed(1), v => { c.speed = v; });
  bindRange('charJump', v => v.toFixed(1), v => { c.jump = v; });
  bindRange('charGravity', v => Math.round(v * 100) + '٪', v => { c.gravity = v; });
  bindColor('charSkin', v => { c.skin = v; updateCharacterCard(); });
  bindColor('charHair', v => { c.hair = v; updateCharacterCard(); });
  bindColor('charShirt', v => { c.shirt = v; updateCharacterCard(); });
  bindColor('charPants', v => { c.pants = v; updateCharacterCard(); });
  bindColor('charShoes', v => { c.shoes = v; updateCharacterCard(); });
  $('testWalkBtn').addEventListener('click', () => setMode('play'));
  $('randomCharBtn').addEventListener('click', () => {
    const pickFrom = arr => arr[Math.floor(Math.random() * arr.length)];
    c.style = pickFrom(Object.keys(CHARACTER_STYLES));
    c.walkStyle = pickFrom(Object.keys(WALK_STYLES));
    c.skin = pickFrom(SKIN_TONES); c.hair = pickFrom(HAIR_COLORS);
    c.shirt = pickFrom(CLOTH_COLORS); c.pants = pickFrom(CLOTH_COLORS); c.shoes = pickFrom(CLOTH_COLORS);
    commit(); renderCharacterProps(box); updateCharacterCard();
  });
  $('resetCharBtn').addEventListener('click', () => {
    game.character = Object.assign(defaultCharacter(), {name: c.name});
    commit(); renderCharacterProps(box); updateCharacterCard();
  });
}

function renderElementProps(box){
  const e = game.elements.find(el => el.id === selection.id);
  if (!e){ clearSelection(); return; }
  const meta = ELEMENT_TYPES[e.type];
  box.innerHTML = `
    <div class="props-head">
      <span class="badge">${ICONS[e.type]}</span>
      <div><h2>${meta.name}</h2><p>اسحبه في المشهد لتحريكه، أو عدّل من هنا</p></div>
    </div>
    ${colorField('elColor', 'لون العنصر', e.color, CLOTH_COLORS)}
    <div class="section-label">المكان والحجم</div>
    ${rangeField('elX', 'المكان الأفقي', 0, WORLD_W - 1, .5, e.x, v => v.toFixed(1))}
    ${rangeField('elY', 'المكان العمودي', 0, WORLD_H - 1, .5, e.y, v => v.toFixed(1))}
    ${rangeField('elW', 'العرض', .4, 12, .2, e.w, v => v.toFixed(1))}
    ${rangeField('elH', 'الارتفاع', .4, 8, .2, e.h, v => v.toFixed(1))}
    <div class="props-actions">
      <button type="button" class="btn" id="dupElBtn">تكرار العنصر</button>
      <button type="button" class="btn danger" id="delElBtn">حذف العنصر</button>
      <button type="button" class="btn full" id="snapElBtn">محاذاة للشبكة</button>
    </div>`;
  bindColor('elColor', v => { e.color = v; });
  bindRange('elX', v => v.toFixed(1), v => { e.x = v; });
  bindRange('elY', v => v.toFixed(1), v => { e.y = v; });
  bindRange('elW', v => v.toFixed(1), v => { e.w = v; });
  bindRange('elH', v => v.toFixed(1), v => { e.h = v; });
  $('dupElBtn').addEventListener('click', () => {
    const copy = Object.assign({}, e, {id:uid(), x:clamp(e.x + 1, 0, WORLD_W - e.w), y:clamp(e.y - 1, 0, WORLD_H - e.h)});
    game.elements.push(copy); commit(); selectElement(copy.id);
    toast('تم تكرار ' + meta.name);
  });
  $('delElBtn').addEventListener('click', () => {
    game.elements = game.elements.filter(el => el.id !== e.id);
    commit(); clearSelection();
    toast('تم حذف ' + meta.name);
  });
  $('snapElBtn').addEventListener('click', () => {
    e.x = Math.round(e.x); e.y = Math.round(e.y);
    e.w = Math.max(1, Math.round(e.w)); e.h = Math.max(1, Math.round(e.h));
    commit(); renderElementProps(box);
  });
}

/* ---------------- اللمس والسحب على المشهد ---------------- */
function pointerWorld(e){
  const r = canvas.getBoundingClientRect();
  const s = viewScale();
  return {
    x: camera.x + (e.clientX - r.left) / s,
    y: camera.y + (e.clientY - r.top) / s,
    cssX: e.clientX - r.left, cssY: e.clientY - r.top
  };
}
function hitCharacter(p){
  if (!game.characterPresent) return false;
  const b = editorCharacterBox();
  const pad = 16;
  return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
}
function hitElement(p){
  for (let i = game.elements.length - 1; i >= 0; i--){
    const e = game.elements[i], b = elementBox(e);
    if (p.x >= b.x - 4 && p.x <= b.x + b.w + 4 && p.y >= b.y - 4 && p.y <= b.y + b.h + 4) return e;
  }
  return null;
}
function onResizeHandle(p){
  if (!selection || selection.kind === 'all') return false;
  const box = selection.kind === 'character'
    ? editorCharacterBox()
    : (() => { const e = game.elements.find(el => el.id === selection.id); return e ? elementBox(e) : null; })();
  if (!box) return false;
  const hx = box.x + box.w + 6, hy = box.y + box.h + 6;
  return Math.hypot(p.x - hx, p.y - hy) < 26 / viewScale() + 12;
}

let drag = null;
canvas.addEventListener('pointerdown', e => {
  if (mode !== 'editor') return;
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  const p = pointerWorld(e);

  if (e.button === 2 || editorTool === 'erase'){
    drag = {kind:'erase'};
    eraseAt(p);
    return;
  }
  if (editorTool === 'pan'){
    drag = {kind:'pan', startCssX:p.cssX, startCssY:p.cssY, camX:camera.x, camY:camera.y};
    return;
  }
  if (editorTool !== 'select'){
    drag = {kind:'paint', lastCell:''};
    paintAt(p);
    return;
  }
  /* أداة التحديد: مقبض الحجم أولاً، ثم الشخصية، ثم العناصر، ثم الكاميرا */
  if (onResizeHandle(p)){
    if (selection.kind === 'character'){
      drag = {kind:'resize-character', startY:p.y, startSize:game.character.size};
    } else {
      const el = game.elements.find(item => item.id === selection.id);
      drag = {kind:'resize-element', id:el.id, startX:p.x, startY:p.y, startW:el.w, startH:el.h};
    }
    return;
  }
  if (hitCharacter(p)){
    selectCharacter(window.innerWidth <= 980);
    const b = editorCharacterBox();
    drag = {kind:'move-character', dx:p.x - b.x, dy:p.y - b.y, moved:false};
    return;
  }
  const el = hitElement(p);
  if (el){
    selectElement(el.id, window.innerWidth <= 980);
    drag = {kind:'move-element', id:el.id, dx:p.x - el.x * TILE, dy:p.y - el.y * TILE, moved:false};
    return;
  }
  clearSelection();
  drag = {kind:'pan', startCssX:p.cssX, startCssY:p.cssY, camX:camera.x, camY:camera.y};
});

canvas.addEventListener('pointermove', e => {
  if (!drag || mode !== 'editor') return;
  e.preventDefault();
  const p = pointerWorld(e);
  const s = viewScale();
  if (drag.kind === 'pan'){
    camera.x = drag.camX - (p.cssX - drag.startCssX) / s;
    camera.y = drag.camY - (p.cssY - drag.startCssY) / s;
    clampCamera();
  } else if (drag.kind === 'paint'){
    paintAt(p);
  } else if (drag.kind === 'erase'){
    eraseAt(p);
  } else if (drag.kind === 'move-character'){
    drag.moved = true;
    const size = charSize();
    const nx = clamp(p.x - drag.dx, 0, WORLD_PX_W - size.w);
    const ny = clamp(p.y - drag.dy, 0, WORLD_PX_H - size.h);
    game.spawn.x = clamp((nx + size.w / 2) / TILE - .5, 0, WORLD_W - 1);
    game.spawn.y = clamp((ny + size.h) / TILE - 1.6, 0, WORLD_H - 1.6);
  } else if (drag.kind === 'move-element'){
    const el = game.elements.find(item => item.id === drag.id);
    if (!el) return;
    drag.moved = true;
    el.x = clamp((p.x - drag.dx) / TILE, 0, WORLD_W - el.w);
    el.y = clamp((p.y - drag.dy) / TILE, 0, WORLD_H - el.h);
  } else if (drag.kind === 'resize-character'){
    game.character.size = clamp(drag.startSize + (p.y - drag.startY) / 130, .65, 1.6);
    updateCharacterCard();
  } else if (drag.kind === 'resize-element'){
    const el = game.elements.find(item => item.id === drag.id);
    if (!el) return;
    el.w = clamp(drag.startW + (p.x - drag.startX) / TILE, .4, 12);
    el.h = clamp(drag.startH + (p.y - drag.startY) / TILE, .4, 8);
  }
});

function endDrag(){
  if (!drag) return;
  const wasPaint = drag.kind === 'paint' || drag.kind === 'erase';
  const changed = wasPaint || drag.moved || drag.kind.startsWith('resize');
  drag = null;
  if (changed){
    commit();
    if (selection) renderProps();
  }
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => {
  if (mode !== 'editor') return;
  e.preventDefault();
  camera.zoom = clamp(camera.zoom * (e.deltaY < 0 ? 1.1 : .9), .55, 2.4);
  clampCamera();
}, {passive:false});

function paintAt(p){
  const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
  if (tx < 0 || tx >= WORLD_W || ty < 0 || ty >= WORLD_H) return;
  if (editorTool === 'character'){
    addCharacterAt(tx, Math.max(0, ty - 1));
    setEditorTool('select'); selectCharacter(window.innerWidth <= 980);
    drag = null;
    return;
  }
  if (editorTool === 'spawn'){
    game.spawn.x = tx; game.spawn.y = clamp(ty - .6, 0, WORLD_H - 1.6);
    commit(); resetPlayer(); toast('تم تحديد نقطة البداية');
    drag = null;
    return;
  }
  const cell = tx + ',' + ty;
  if (drag && drag.lastCell === cell) return;
  if (drag) drag.lastCell = cell;
  const type = editorTool;
  const big = (type === 'tree' || type === 'flag');
  /* لا نكدّس عنصرين في الخلية نفسها عند الرسم */
  const occupied = game.elements.some(e =>
    Math.floor(e.x) === tx && Math.floor(e.y + (big ? 1 : 0)) === ty && e.w <= 1.4 && e.h <= 2);
  if (occupied && ELEMENT_TYPES[type].paint) return;
  game.elements.push({
    id: uid(), type,
    x: tx, y: big ? Math.max(0, ty - 1) : ty,
    w: big ? 1.3 : 1, h: big ? 2 : 1,
    color: ELEMENT_TYPES[type].color
  });
}
function eraseAt(p){
  if (hitCharacter(p)) return;      /* الشخصية لا تُمسح بالممحاة */
  const el = hitElement(p);
  if (el){
    game.elements = game.elements.filter(item => item.id !== el.id);
    if (selection && selection.kind === 'element' && selection.id === el.id) selection = null;
  }
}

/* ---------------- الأوضاع والتحكم ---------------- */
function setMode(next){
  if (next === mode) return;
  if (next === 'play'){
    commit();
    compileScripts('play');
    if (!game.characterPresent){
      toast('أضف شخصية من العناصر في الجانب أولاً، أو أنشئها بكود JavaScript');
      next = 'editor';
    }
  }
  mode = next;
  document.body.classList.toggle('playing', mode === 'play');
  $('editorBtn').classList.toggle('active', mode === 'editor');
  $('playBtn').classList.toggle('active', mode === 'play');
  $('modeLabel').textContent = mode === 'editor' ? 'وضع المحرر' : 'وضع اللعب';
  const coarse = window.matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window || window.innerWidth <= 980;
  $('touchControls').hidden = !(mode === 'play' && coarse);
  $('controlsHint').textContent = mode === 'play'
    ? 'الكمبيوتر: الأسهم أو WASD للحركة ومسافة للنط. الجوال: الجويستيك للمشي وزر نط منفصل، وتقدر تنط أثناء المشي.'
    : 'اضغط الشخصية أو أي عنصر لتعديله. Ctrl+A تحديد الكل، Ctrl+D تكرار، Delete حذف المحدد، Ctrl+Z تراجع.';
  if (mode === 'play'){ resetPlayer(); runScriptHooks('start'); }
  else { resetJoystick(); keys.jump = false; }
}
$('editorBtn').addEventListener('click', () => setMode('editor'));
$('playBtn').addEventListener('click', () => setMode('play'));
$('playAgainBtn').addEventListener('click', () => resetPlayer());
function closeSaveMenu(){
  $('saveMenu').hidden = true;
  $('saveBtn').setAttribute('aria-expanded', 'false');
}
$('saveBtn').addEventListener('click', e => {
  e.stopPropagation();
  const menu = $('saveMenu');
  menu.hidden = !menu.hidden;
  $('saveBtn').setAttribute('aria-expanded', String(!menu.hidden));
});
document.addEventListener('click', e => {
  if (!$('saveMenu').hidden && !e.target.closest('.save-menu-wrap')) closeSaveMenu();
});
$('saveProjectBtn').addEventListener('click', () => {
  closeSaveMenu(); commit(); autosave();
  download(new Blob([JSON.stringify(game, null, 2)], {type:'application/json'}), safeName() + '.json');
  toast('save: حُفظ المشروع في المتصفح ونُزّل ملفه مع ملفات JavaScript');
});
$('installExeBtn').addEventListener('click', () => {
  closeSaveMenu();
  toast('install exe: سينزّل مشروع EXE، وGitHub Actions يبني ملف .exe');
  exportExeProject();
});
$('lobbyBtn').addEventListener('click', () => { $('lobby').hidden = false; });
$('openLobbyBtn').addEventListener('click', () => { $('lobby').hidden = false; });
$('gameName').addEventListener('input', autosave);
$('gameName').addEventListener('change', commit);
$('undoBtn').addEventListener('click', () => {
  if (!undoStack.length) return;
  redoStack.push(lastCommitted);
  applySnapshot(undoStack.pop());
});
$('redoBtn').addEventListener('click', () => {
  if (!redoStack.length) return;
  undoStack.push(lastCommitted);
  applySnapshot(redoStack.pop());
});
$('zoomInBtn').addEventListener('click', () => { camera.zoom = clamp(camera.zoom * 1.18, .55, 2.4); clampCamera(); });
$('zoomOutBtn').addEventListener('click', () => { camera.zoom = clamp(camera.zoom / 1.18, .55, 2.4); clampCamera(); });
$('zoomFitBtn').addEventListener('click', () => { camera.zoom = 1; camera.x = 0; clampCamera(); });
$('sampleBtn').addEventListener('click', () => {
  game = sampleGame();
  $('gameName').value = game.name;
  selection = null; camera.x = 0;
  commit(); renderTools(); renderProps(); renderScripts(); updateCharacterCard(); resetPlayer();
  toast('تم تحميل مرحلة المثال');
});

addEventListener('keydown', e => {
  const tag = document.activeElement && document.activeElement.tagName;
  const typing = /INPUT|SELECT|TEXTAREA/.test(tag || '');
  if (!typing) keys[e.code] = true;
  if (e.code === 'Escape'){
    closeSaveMenu(); closePaletteOnMobile();
    if (mode === 'editor' && !typing) clearSelection();
  }
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS'){
    e.preventDefault();
    $('saveProjectBtn').click();
    return;
  }
  if (typing) return;
  if (mode === 'play' && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code)) e.preventDefault();
  if (mode !== 'editor') return;
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ'){
    e.preventDefault();
    e.shiftKey ? $('redoBtn').click() : $('undoBtn').click();
  } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY'){
    e.preventDefault(); $('redoBtn').click();
  } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyA'){
    e.preventDefault(); selectAll();
  } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyD'){
    e.preventDefault(); duplicateSelection();
  } else if (e.code === 'Delete' || e.code === 'Backspace'){
    e.preventDefault(); deleteSelection();
  } else if (e.code === 'KeyV') setEditorTool('select');
  else if (e.code === 'KeyH') setEditorTool('pan');
  else if (e.code === 'KeyE') setEditorTool('erase');
});
addEventListener('keyup', e => { keys[e.code] = false; });
function resetJoystick(){
  joystick = {x:0, y:0, active:false, pointerId:null};
  const knob = $('joystickKnob'), joy = $('joystick');
  if (knob) knob.style.transform = 'translate(-50%,-50%)';
  if (joy){ joy.classList.remove('active'); joy.setAttribute('aria-valuenow', '0'); }
}
(function setupJoystick(){
  const joy = $('joystick'), knob = $('joystickKnob');
  if (!joy || !knob) return;
  const RADIUS = 42, DEAD = .14;
  function update(e){
    const r = joy.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > RADIUS){ dx = dx / dist * RADIUS; dy = dy / dist * RADIUS; }
    let nx = dx / RADIUS, ny = dy / RADIUS;
    const mag = Math.hypot(nx, ny);
    if (mag < DEAD){ nx = 0; ny = 0; }
    else {
      /* تناسبي بعد المنطقة الميتة: دفعة خفيفة = مشي بطيء، دفعة كاملة = سرعة كاملة */
      const scaled = (mag - DEAD) / (1 - DEAD);
      nx = nx / mag * scaled; ny = ny / mag * scaled;
    }
    joystick.x = clamp(nx, -1, 1); joystick.y = clamp(ny, -1, 1);
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    joy.setAttribute('aria-valuenow', String(Math.round(joystick.x * 100)));
  }
  joy.addEventListener('pointerdown', e => {
    e.preventDefault();
    joystick.active = true; joystick.pointerId = e.pointerId;
    joy.setPointerCapture(e.pointerId);
    joy.classList.add('active');
    update(e);
  });
  joy.addEventListener('pointermove', e => {
    if (joystick.active && e.pointerId === joystick.pointerId){ e.preventDefault(); update(e); }
  });
  const end = e => {
    if (e.pointerId === joystick.pointerId) resetJoystick();
  };
  ['pointerup','pointercancel'].forEach(ev => joy.addEventListener(ev, end));
  /* زر نط منفصل بلمس مستقل: النط أثناء المشي بالجويستيك */
  const jumpBtn = $('jumpBtn');
  const jumpOn = e => { e.preventDefault(); keys.jump = true; jumpBtn.classList.add('pressed'); };
  const jumpOff = e => { e.preventDefault(); keys.jump = false; jumpBtn.classList.remove('pressed'); };
  jumpBtn.addEventListener('pointerdown', jumpOn);
  ['pointerup','pointerleave','pointercancel'].forEach(ev => jumpBtn.addEventListener(ev, jumpOff));
})();


/* ---------------- ملفات JavaScript و Splay API ----------------
   الكود الذي يكتبه المستخدم يعمل داخل اللعبة فقط عبر كائن Splay.
   نمرّر API فقط ونحجب أسماء النافذة والمستند والتخزين كمعاملات. */
const SCRIPT_EXAMPLES = {
  place: [
    '// بناء مكان ومنصات بالكود',
    'Splay.buildGround(2, 16, 14);',
    'Splay.addPlatform(5, 13, 4, 1);',
    'Splay.addPlatform(11, 11, 4, 1);',
    'Splay.addCoin(7, 12);',
    'Splay.addCoin(13, 10);',
    'Splay.addTree(3, 14);',
    'Splay.addFlag(18, 14);',
    'Splay.setSpawn(3, 14);',
    "Splay.log('تم بناء المكان');"
  ].join('\n'),
  character: [
    '// إنشاء شخصية وتعديل كل شيء فيها',
    'Splay.createCharacter({',
    "  name: 'بطل الكود',",
    "  style: 'knight',",
    "  walkStyle: 'run',",
    "  shirt: '#4361ee',",
    "  pants: '#14213d',",
    '  size: 1.1,',
    '  speed: 5.4,',
    '  jump: 13.5,',
    '  gravity: 0.95',
    '});',
    "Splay.log('تم إنشاء الشخصية');"
  ].join('\n'),
  movement: [
    '// برمجة الحركة: سرعة ونط وأحداث',
    "Splay.player.setWalkStyle('bouncy');",
    'Splay.player.setSpeed(5.2);',
    'Splay.player.setJump(13);',
    '',
    'Splay.onStart(() => {',
    "  Splay.log('ابدأ بالجويستيك أو WASD');",
    '});',
    '',
    'Splay.onJump(() => {',
    "  Splay.log('نطت الشخصية');",
    '});',
    '',
    'Splay.onCollect((coins) => {',
    "  Splay.log('العملات الآن: ' + coins);",
    '  if (coins >= 3) Splay.player.setSpeed(6.5);',
    '});',
    '',
    '// حركة تلقائية اختيارية: فعّل السطر التالي إن أردت',
    '// Splay.onUpdate((dt) => Splay.player.move(0.65));'
  ].join('\n')
};

function activeScript(){
  return game.scripts.find(f => f.id === game.activeScriptId) || game.scripts[0] || null;
}
function scriptOutput(text, isError = false){
  const out = $('scriptOutput');
  if (!out) return;
  out.textContent = text;
  out.classList.toggle('error', !!isError);
}
function renderScripts(){
  const list = $('scriptList');
  if (!list) return;
  if (!game.scripts.length){
    list.innerHTML = '<p class="hint">لا توجد ملفات بعد. اضغط «ملف JavaScript جديد» وابدأ البرمجة.</p>';
  } else {
    list.innerHTML = game.scripts.map(f =>
      `<button type="button" class="script-file ${f.id === game.activeScriptId ? 'active' : ''}" data-script="${esc(f.id)}" title="فتح ${esc(f.name)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l4 4v14H7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 3v4h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
        <span dir="ltr">${esc(f.name)}<small>${f.code.split('\n').length} سطراً</small></span>
      </button>`).join('');
    list.querySelectorAll('[data-script]').forEach(b => b.addEventListener('click', () => {
      saveScriptEditor(false);
      game.activeScriptId = b.dataset.script;
      renderScripts();
      autosave();
    }));
  }
  const f = activeScript();
  $('scriptName').value = f ? f.name : '';
  $('scriptCode').value = f ? f.code : '';
  $('scriptName').disabled = !f;
  $('scriptCode').disabled = !f;
  $('runScriptBtn').disabled = !f;
  $('deleteScriptBtn').disabled = !f;
}
function saveScriptEditor(commitIt = true){
  const f = activeScript();
  if (!f) return;
  let name = $('scriptName').value.trim() || 'script.js';
  if (!/\.js$/i.test(name)) name += '.js';
  f.name = name.slice(0, 40);
  f.code = $('scriptCode').value.slice(0, 60000);
  if (commitIt) commit(); else autosave();
}
function newScript(){
  saveScriptEditor(false);
  let n = game.scripts.length + 1;
  let name = n === 1 ? 'main.js' : 'script-' + n + '.js';
  while (game.scripts.some(f => f.name === name)) name = 'script-' + (++n) + '.js';
  const file = {
    id: 'script-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name,
    code: [
      '// ' + name,
      '// برمج مكاناً أو شخصية أو حركة باستخدام Splay API',
      "Splay.log('مرحباً من " + name + "');"
    ].join('\n')
  };
  game.scripts.push(file);
  game.activeScriptId = file.id;
  commit(); renderScripts();
  scriptOutput('تم إنشاء ' + name + '. اكتب الكود ثم اضغط «تشغيل الكود».');
  toast('تم إنشاء ملف ' + name);
}
function makeSplayApi(file, logs){
  const addElement = (type, x, y, w = 1, h = 1, color) => {
    if (!ELEMENT_TYPES[type]) throw new Error('نوع عنصر غير معروف: ' + type);
    const e = {
      id: uid(), type,
      x: clamp(+x || 0, 0, WORLD_W - .4), y: clamp(+y || 0, 0, WORLD_H - .4),
      w: clamp(+w || 1, .4, 12), h: clamp(+h || 1, .4, 8),
      color: /^#[0-9a-f]{6}$/i.test(color || '') ? color : ELEMENT_TYPES[type].color,
      scriptId: file.id
    };
    game.elements.push(e);
    return e;
  };
  const setCharacter = props => {
    if (!props || typeof props !== 'object') throw new Error('مرّر خصائص الشخصية ككائن');
    game.characterPresent = true;
    game.character = normalizeCharacter(Object.assign({}, game.character, props));
    updateCharacterCard();
    if (selection && selection.kind === 'character') renderProps();
    return Object.assign({}, game.character);
  };
  const api = {
    addElement,
    addPlatform: (x, y, w = 3, h = 1) => addElement('platform', x, y, w, h),
    addBlock: (x, y, w = 1, h = 1) => addElement('block', x, y, w, h),
    addCoin: (x, y) => addElement('coin', x, y),
    addSpike: (x, y) => addElement('spike', x, y),
    addTree: (x, y) => addElement('tree', x, y, 1.4, 2),
    addFlag: (x, y) => addElement('flag', x, y, 1.2, 2),
    buildGround: (x, y, length = 10, type = 'grass') => {
      const out = [];
      for (let i = 0; i < clamp(+length || 0, 0, WORLD_W); i++) out.push(addElement(type, (+x || 0) + i, y));
      return out;
    },
    clearLevel: () => { game.elements = []; selection = null; },
    setSpawn: (x, y) => {
      game.spawn.x = clamp(+x || 0, 0, WORLD_W - 1);
      game.spawn.y = clamp(+y || 0, 0, WORLD_H - 1.6);
      resetPlayer(true);
    },
    createCharacter: setCharacter,
    character: {
      set: setCharacter,
      get: () => Object.assign({}, game.character),
      remove: () => { game.characterPresent = false; updateCharacterCard(); }
    },
    player: {
      move: axis => { scriptMoveAxis = clamp(+axis || 0, -1, 1); },
      stop: () => { scriptMoveAxis = 0; },
      jump: () => { scriptJumpQueued = true; },
      teleport: (x, y) => {
        player.x = clamp((+x || 0) * TILE, 0, WORLD_PX_W - player.w);
        player.y = clamp((+y || 0) * TILE, 0, WORLD_PX_H - player.h);
        player.vx = 0; player.vy = 0;
      },
      setSpeed: v => { game.character.speed = clamp(+v || game.character.speed, 1.5, 9); },
      setJump: v => { game.character.jump = clamp(+v || game.character.jump, 6, 19); },
      setGravity: v => { game.character.gravity = clamp(+v || game.character.gravity, .35, 1.9); },
      setWalkStyle: style => {
        if (!WALK_STYLES[style]) throw new Error('أسلوب مشي غير معروف: ' + style);
        game.character.walkStyle = style; updateCharacterCard();
      },
      setSpeedMultiplier: v => { scriptSpeedMultiplier = clamp(+v || 1, .2, 2.5); },
      position: () => ({x: player.x / TILE, y: player.y / TILE, vx: player.vx, vy: player.vy, onGround: player.onGround})
    },
    onStart: fn => { if (typeof fn === 'function') scriptHooks.start.push(fn); },
    onUpdate: fn => { if (typeof fn === 'function') scriptHooks.update.push(fn); },
    onJump: fn => { if (typeof fn === 'function') scriptHooks.jump.push(fn); },
    onCollect: fn => { if (typeof fn === 'function') scriptHooks.collect.push(fn); },
    onWin: fn => { if (typeof fn === 'function') scriptHooks.win.push(fn); },
    coins: () => collected.size,
    time: () => playTime,
    log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' '))
  };
  return api;
}
function runScriptHooks(name, arg){
  const hooks = scriptHooks[name] || [];
  for (const fn of [...hooks]){
    try{ fn(arg); }
    catch(err){
      scriptHooks[name] = hooks.filter(h => h !== fn);
      scriptOutput('خطأ في حدث ' + name + ': ' + (err && err.message ? err.message : err), true);
      toast('خطأ في كود JavaScript — افتح تبويب JavaScript للتفاصيل');
    }
  }
}
function compileScripts(context = 'editor'){
  scriptHooks = {start:[], update:[], jump:[], collect:[], win:[]};
  scriptMoveAxis = null; scriptSpeedMultiplier = 1; scriptJumpQueued = false;
  const logs = [], errors = [];
  for (const file of game.scripts){
    /* إعادة تشغيل الملف تستبدل العناصر التي بناها سابقاً بدل تكرارها */
    game.elements = game.elements.filter(e => e.scriptId !== file.id);
    const api = makeSplayApi(file, logs);
    const safeConsole = {log: api.log, warn: api.log, error: api.log};
    try{
      const run = new Function(
        'Splay', 'console', 'window', 'document', 'globalThis', 'self',
        'localStorage', 'sessionStorage', 'fetch', 'XMLHttpRequest', 'WebSocket',
        '"use strict";\n' + file.code
      );
      run(api, safeConsole, undefined, undefined, undefined, undefined,
          undefined, undefined, undefined, undefined, undefined);
    }catch(err){
      errors.push(file.name + ': ' + (err && err.message ? err.message : String(err)));
    }
  }
  updateCharacterCard();
  if (selection) renderProps();
  if (errors.length){
    scriptOutput(errors.join('\n'), true);
    if (context === 'editor') toast('فيه خطأ في كود JavaScript');
  } else {
    scriptOutput(logs.length ? logs.join('\n') : 'تم تشغيل الكود بنجاح داخل اللعبة.');
  }
  return {logs, errors};
}
$('newScriptBtn').addEventListener('click', newScript);
$('scriptName').addEventListener('input', () => saveScriptEditor(false));
$('scriptName').addEventListener('change', () => { saveScriptEditor(true); renderScripts(); });
$('scriptCode').addEventListener('input', () => saveScriptEditor(false));
$('scriptCode').addEventListener('change', () => saveScriptEditor(true));
$('scriptCode').addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  e.preventDefault();
  const ta = e.target, start = ta.selectionStart;
  ta.setRangeText('  ', start, ta.selectionEnd, 'end');
  saveScriptEditor(false);
});
$('runScriptBtn').addEventListener('click', () => {
  saveScriptEditor(true);
  const result = compileScripts('editor');
  commit(); renderScripts(); renderProps(); updateCharacterCard(); resetPlayer();
  if (!result.errors.length) toast('تم تشغيل كود JavaScript داخل اللعبة');
});
$('deleteScriptBtn').addEventListener('click', () => {
  const f = activeScript();
  if (!f) return;
  if (!confirm('حذف ملف ' + f.name + '؟')) return;
  game.scripts = game.scripts.filter(item => item.id !== f.id);
  game.elements = game.elements.filter(e => e.scriptId !== f.id);
  game.activeScriptId = game.scripts[0]?.id || '';
  commit(); renderScripts(); renderProps();
  scriptOutput('تم حذف ' + f.name + '.');
  toast('تم حذف ' + f.name);
});
document.querySelectorAll('[data-example]').forEach(b => b.addEventListener('click', () => {
  if (!activeScript()) newScript();
  const ta = $('scriptCode');
  ta.value = (ta.value.trim() ? ta.value.replace(/\s*$/, '\n\n') : '') + SCRIPT_EXAMPLES[b.dataset.example] + '\n';
  saveScriptEditor(true); renderScripts();
  scriptOutput('تم إدراج المثال. اضغط «تشغيل الكود» لتطبيقه.');
  toast('تم إدراج المثال في ملف JavaScript');
}));


/* ---------------- الغرف: اتصال مباشر بين المتصفحات ---------------- */
function makeCode(){
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
function setNetwork(msg){ $('networkStatus').textContent = msg; }
function updateRoomUI(){
  $('roomLabel').textContent = roomCode ? 'الغرفة: ' + roomCode : 'أوفلاين';
  $('playersLabel').textContent = 'اللاعبون: ' + (1 + remotePlayers.size);
}
function destroyPeer(){
  try{ peer && peer.destroy(); }catch(e){}
  peer = null; hostConnection = null;
  connections.clear(); remotePlayers.clear();
  isHost = false; roomCode = '';
  updateRoomUI();
}
function playerPayload(){
  return {
    type:'pos', id:myPeerId,
    name: $('playerName').value.trim() || 'لاعب',
    characterProps: game.character,
    x: Math.round(player.x), y: Math.round(player.y),
    dir: player.dir, moving: player.moving, phase: player.phase
  };
}
function broadcast(data){ connections.forEach(c => { if (c.open) c.send(data); }); }
function sendPosition(){
  if (!peer) return;
  const now = Date.now();
  if (now - lastNetworkSend < 70) return;
  lastNetworkSend = now;
  if (isHost) broadcast({type:'state', players:[playerPayload(), ...remotePlayers.values()]});
  else if (hostConnection && hostConnection.open) hostConnection.send(playerPayload());
}
function applyPlayers(list){
  if (!Array.isArray(list)) return;
  const seen = new Set();
  list.forEach(p => {
    if (p.id && p.id !== myPeerId){ remotePlayers.set(p.id, p); seen.add(p.id); }
  });
  [...remotePlayers.keys()].forEach(id => { if (!seen.has(id)) remotePlayers.delete(id); });
  updateRoomUI();
}
function createRoom(){
  if (!window.Peer){
    setNetwork('تعذر تحميل خدمة الغرف. تأكد من الإنترنت ثم حاول مرة أخرى، أو العب أوفلاين.');
    return;
  }
  destroyPeer(); commit();
  roomCode = makeCode(); isHost = true;
  setNetwork('جارٍ إنشاء الغرفة...');
  peer = new Peer(PEER_PREFIX + roomCode);
  peer.on('open', id => {
    myPeerId = id;
    $('roomCodeText').textContent = roomCode;
    $('roomCodeBox').hidden = false;
    $('offlineBtn').textContent = 'دخول اللعبة وانتظار الأصدقاء';
    setNetwork('غرفتك جاهزة. انسخ الرمز وارسله لأصحابك، ثم ادخل اللعبة وابقَ فيها أثناء اللعب.');
    updateRoomUI();
  });
  peer.on('connection', conn => {
    connections.set(conn.peer, conn);
    conn.on('open', () => {
      conn.send({type:'welcome', game, players:[playerPayload(), ...remotePlayers.values()]});
      toast('دخل صديق إلى الغرفة');
      updateRoomUI();
    });
    conn.on('data', data => {
      if (data && data.type === 'pos'){
        remotePlayers.set(conn.peer, Object.assign({}, data, {id:conn.peer}));
        updateRoomUI();
      }
    });
    conn.on('close', () => {
      connections.delete(conn.peer);
      remotePlayers.delete(conn.peer);
      updateRoomUI();
      toast('غادر أحد اللاعبين الغرفة');
    });
  });
  peer.on('error', err => {
    setNetwork(err.type === 'unavailable-id'
      ? 'الرمز مستخدم صدفةً، اضغط إنشاء غرفة مرة أخرى.'
      : 'حدثت مشكلة في الاتصال بالغرفة. جرّب مرة أخرى أو العب أوفلاين.');
  });
}
function joinRoom(){
  const code = $('joinCode').value.trim().toUpperCase();
  if (code.length !== 6){ setNetwork('اكتب رمز الغرفة المكوّن من 6 خانات.'); return; }
  if (!window.Peer){ setNetwork('تعذر تحميل خدمة الغرف. تأكد من الإنترنت ثم حاول مرة أخرى.'); return; }
  destroyPeer();
  roomCode = code;
  setNetwork('جارٍ الاتصال بالغرفة ' + code + '...');
  peer = new Peer();
  const timeout = setTimeout(() => {
    if (!hostConnection || !hostConnection.open)
      setNetwork('لم نصل إلى الغرفة. تأكد أن صديقك أنشأها وما زال داخل اللعبة، وأن الرمز صحيح.');
  }, 12000);
  peer.on('open', id => {
    myPeerId = id;
    hostConnection = peer.connect(PEER_PREFIX + code, {reliable:true});
    hostConnection.on('open', () => {
      clearTimeout(timeout);
      setNetwork('تم الاتصال');
      $('lobby').hidden = true;
      setMode('play'); updateRoomUI();
      toast('دخلت الغرفة ' + code);
    });
    hostConnection.on('data', data => {
      if (!data) return;
      if (data.type === 'welcome'){
        game = normalizeGame(data.game);
        lastCommitted = JSON.stringify(game);
        $('gameName').value = game.name;
        selection = null;
        renderTools(); renderProps(); renderScripts(); updateCharacterCard(); resetPlayer();
        applyPlayers(data.players);
      }
      if (data.type === 'state') applyPlayers(data.players);
    });
    hostConnection.on('close', () => { toast('انقطع الاتصال بصاحب الغرفة'); destroyPeer(); });
  });
  peer.on('error', () => {
    clearTimeout(timeout);
    setNetwork('تعذر الدخول. تأكد من الرمز وأن صاحب الغرفة ما زال متصلاً.');
  });
}
$('createRoomBtn').addEventListener('click', createRoom);
$('joinRoomBtn').addEventListener('click', joinRoom);
$('joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom(); });
$('copyCodeBtn').addEventListener('click', async () => {
  try{ await navigator.clipboard.writeText(roomCode); toast('تم نسخ رمز الغرفة: ' + roomCode); }
  catch(e){ toast('رمز الغرفة: ' + roomCode); }
});
$('offlineBtn').addEventListener('click', () => { $('lobby').hidden = true; setMode('play'); updateRoomUI(); });
$('openEditorBtn').addEventListener('click', () => { $('lobby').hidden = true; setMode('editor'); });

/* ---------------- التصدير والاستيراد ---------------- */
function safeName(){
  return (game.name || 'my-game').trim().replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'my-game';
}
function download(blob, filename){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function buildStandaloneHtml(){
  commit();
  const embedded = JSON.stringify(game).replace(/</g, '\\u003c');
  try{
    const [html, css, js] = await Promise.all(['index.html','styles.css','app.js'].map(async f => {
      const r = await fetch(f);
      if (!r.ok) throw new Error(f);
      return r.text();
    }));
    return html
      .replace('<link rel="stylesheet" href="styles.css">', '<style>\n' + css + '\n</style>')
      .replace('<script src="app.js"></script>',
        '<script>window.EMBEDDED_GAME=' + embedded + ';<\/script>\n<script>\n' +
        js.replace(/<\/script/gi, '<\\/script') + '\n<\/script>');
  }catch(e){
    /* معاينة الملف الواحد: CSS وJS مضمّنان أصلاً، فننسخ الصفحة الحالية */
    const clone = document.documentElement.cloneNode(true);
    clone.querySelector('body')?.classList.remove('playing');
    clone.querySelector('#lobby')?.removeAttribute('hidden');
    clone.querySelector('#saveMenu')?.setAttribute('hidden', '');
    clone.querySelector('#palette')?.classList.remove('open');
    const scripts = [...clone.querySelectorAll('script')];
    const appScript = scripts.find(sc => (sc.getAttribute('src') || '').endsWith('app.js') || sc.textContent.includes('Splay engine'));
    if (!appScript || (appScript.getAttribute('src') || '').endsWith('app.js')) throw e;
    const embed = document.createElement('script');
    embed.textContent = 'window.EMBEDDED_GAME=' + embedded + ';';
    appScript.parentNode.insertBefore(embed, appScript);
    return '<!doctype html>\n' + clone.outerHTML;
  }
}
async function exportHtml(){
  try{
    download(new Blob([await buildStandaloneHtml()], {type:'text/html;charset=utf-8'}), safeName() + '.html');
    toast('تم تنزيل لعبتك HTML — تفتح أولاً على نافذة الغرف');
  }catch(e){
    toast('افتح الموقع من رابط GitHub Pages لتصدير HTML، أو صدّر JSON الآن');
  }
}
function exeFiles(standalone){
  const pkg = {
    name:'splay-engine-game', version:'1.0.0', description:game.name, main:'main.js',
    scripts:{start:'electron .', dist:'electron-builder --win portable'},
    devDependencies:{electron:'^33.2.1', 'electron-builder':'^24.13.3'},
    build:{
      appId:'com.splayengine.game',
      productName: game.name || 'Splay engine Game',
      files:['main.js','game.html','package.json'],
      win:{target:'portable'},
      portable:{artifactName:(game.name || 'Splay engine Game') + '.exe'}
    }
  };
  const main = `const {app, BrowserWindow} = require('electron');
const path = require('path');
function createWindow(){
  const win = new BrowserWindow({width:1280, height:800, autoHideMenuBar:true, title:${JSON.stringify(game.name)}});
  win.loadFile(path.join(__dirname, 'game.html'));
}
app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
`;
  const workflow = `name: Build Windows EXE
on:
  workflow_dispatch:
  push:
    branches: [main]
jobs:
  build:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm install
      - run: npm run dist
      - uses: actions/upload-artifact@v4
        with:
          name: windows-game-exe
          path: dist/*.exe
`;
  const readme = `# ${game.name}

هذا مشروع لعبة Windows جاهز، صُنع بـ Splay engine.

## بناء ملف EXE من GitHub
1. أنشئ مستودعاً جديداً في GitHub.
2. ارفع كل ملفات هذا المجلد إلى المستودع.
3. افتح تبويب Actions وشغّل Build Windows EXE.
4. بعد انتهاء البناء حمّل windows-game-exe من Artifacts، وبداخله ملف .exe.

عند فتح اللعبة تظهر أولاً نافذة: إنشاء غرفة برمز من 6 خانات، أو إدخال رمز غرفة صديق، أو اللعب أوفلاين.
`;
  return {pkg:JSON.stringify(pkg, null, 2), main, workflow, readme, standalone};
}
async function exportExeProject(){
  if (!window.JSZip){ toast('تعذر تحميل أداة ZIP، تأكد من الإنترنت'); return; }
  try{
    toast('جارٍ تجهيز مشروع EXE...');
    const files = exeFiles(await buildStandaloneHtml());
    const zip = new JSZip();
    const root = zip.folder(safeName() + '-exe-project');
    root.file('game.html', files.standalone);
    root.file('main.js', files.main);
    root.file('package.json', files.pkg);
    root.file('README.md', files.readme);
    root.folder('.github').folder('workflows').file('build-exe.yml', files.workflow);
    download(await zip.generateAsync({type:'blob'}), safeName() + '-exe-project.zip');
    toast('تم تنزيل مشروع EXE — ارفعه إلى GitHub وسيبني Actions ملف .exe');
  }catch(e){
    toast('افتح الموقع من رابط GitHub Pages لتصدير مشروع EXE');
  }
}
$('exportHtmlBtn').addEventListener('click', exportHtml);
$('exportJsonBtn').addEventListener('click', () => {
  commit();
  download(new Blob([JSON.stringify(game, null, 2)], {type:'application/json'}), safeName() + '.json');
  toast('تم تنزيل ملف اللعبة JSON');
});
$('importFile').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try{
    game = normalizeGame(JSON.parse(await file.text()));
    $('gameName').value = game.name;
    selection = null; camera.x = 0;
    commit(); renderTools(); renderProps(); renderScripts(); updateCharacterCard(); resetPlayer();
    toast('تم استيراد اللعبة');
  }catch(err){
    toast('ملف اللعبة غير صالح');
  }
  e.target.value = '';
});

/* ---------------- البداية ---------------- */
$('gameName').value = game.name;
$('lobbyGameName').textContent = game.name;
renderTools();
renderProps();
renderScripts();
updateCharacterCard();
resetPlayer();
updateRoomUI();
refreshUndoButtons();
resizeCanvas();
if (window.ResizeObserver) new ResizeObserver(resizeCanvas).observe($('canvasShell'));
addEventListener('resize', resizeCanvas);
addEventListener('orientationchange', () => setTimeout(resizeCanvas, 120));
requestAnimationFrame(loop);
