'use strict';
const TILE=40, WORLD_W=64, WORLD_H=18, PEER_PREFIX='splay-engine-v1-';
const canvas=document.getElementById('gameCanvas'), ctx=canvas.getContext('2d');
const $=id=>document.getElementById(id);
const TOOLS=[
 {id:'grass',name:'أرض عشبية',icon:'🟩',bg:'#58a65c'},
 {id:'ground',name:'أرض ترابية',icon:'🟫',bg:'#8a5a35'},
 {id:'block',name:'مربع حجري',icon:'⬜',bg:'#9aa7b4'},
 {id:'bridge',name:'جسر خشبي',icon:'🪵',bg:'#b07a45'},
 {id:'platform',name:'منصة',icon:'🟨',bg:'#e9c46a'},
 {id:'coin',name:'عملة',icon:'🪙',bg:'#5c4a12'},
 {id:'flag',name:'علم الفوز',icon:'🚩',bg:'#5c2434'},
 {id:'spike',name:'أشواك',icon:'🔺',bg:'#3c4654'},
 {id:'tree',name:'شجرة',icon:'🌳',bg:'#245c3a'},
 {id:'spawn',name:'نقطة البداية',icon:'⭐',bg:'#66551a'},
 {id:'erase',name:'ممحاة',icon:'🧽',bg:'#6d6875'}
];
const CHARACTERS=[
 {id:'knight',name:'فارس',icon:'🛡️',body:'#4361ee',skin:'#f2c49b'},
 {id:'robot',name:'روبوت',icon:'🤖',body:'#8d99ae',skin:'#d9e2ec'},
 {id:'cat',name:'قطة',icon:'🐱',body:'#f4845f',skin:'#ffd6a5'},
 {id:'astro',name:'رائد فضاء',icon:'🚀',body:'#edf2f4',skin:'#f2c49b'}
];
const SOLID=new Set(['grass','ground','block','bridge','platform']);
let mode='editor', tool='grass', cameraX=0, painting=false, undoStack=[];
let game=loadInitialGame();
let player=makePlayer(), keys={}, collected=new Set(), won=false, frame=0;
let peer=null, hostConnection=null, connections=new Map(), remotePlayers=new Map();
let isHost=false, roomCode='', myPeerId='', lastNetworkSend=0;

function sampleGame(){
 const tiles={};
 const put=(x,y,t)=>tiles[x+','+y]=t;
 for(let x=0;x<64;x++){ if(!(x>18&&x<23)&&!(x>40&&x<45)){put(x,16,'grass');put(x,17,'ground');} }
 for(let x=18;x<23;x++) put(x,14,'bridge');
 for(let x=40;x<45;x++) put(x,13,'bridge');
 [[6,13],[7,13],[10,11],[11,11],[12,11],[27,13],[28,13],[29,13],[33,10],[34,10],[50,13],[51,13],[55,11],[56,11]].forEach(([x,y])=>put(x,y,'platform'));
 [[8,15],[11,10],[20,13],[28,12],[34,9],[42,12],[51,12],[56,10]].forEach(([x,y])=>put(x,y,'coin'));
 [[4,15],[15,15],[31,15],[48,15]].forEach(([x,y])=>put(x,y,'tree'));
 put(60,15,'flag'); put(37,15,'spike'); put(38,15,'spike');
 return {name:'مغامرة الأبطال',character:'knight',spawn:{x:2,y:15},tiles};
}
function loadInitialGame(){
 if(window.EMBEDDED_GAME) return normalizeGame(window.EMBEDDED_GAME);
 try{ const saved=JSON.parse(localStorage.getItem('splay-engine-game')); if(saved) return normalizeGame(saved); }catch(e){}
 return sampleGame();
}
function normalizeGame(g){
 const s=sampleGame();
 return {name:String(g?.name||s.name).slice(0,40),character:CHARACTERS.some(c=>c.id===g?.character)?g.character:'knight',
 spawn:{x:clamp(+g?.spawn?.x||2,0,WORLD_W-1),y:clamp(+g?.spawn?.y||15,0,WORLD_H-1)},
 tiles:(g&&typeof g.tiles==='object'&&g.tiles)?g.tiles:s.tiles};
}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function makePlayer(){return {x:game.spawn.x*TILE+6,y:game.spawn.y*TILE-8,w:28,h:48,vx:0,vy:0,dir:1,onGround:false,moving:false};}
function resetPlayer(){player=makePlayer();collected=new Set();won=false;$('coinsLabel').textContent='🪙 0';}
function toast(msg){const t=$('toast');t.textContent=msg;t.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.hidden=true,2600);}
function currentCharacter(){return CHARACTERS.find(c=>c.id===game.character)||CHARACTERS[0];}

function renderTools(){
 $('tools').innerHTML=TOOLS.map(t=>`<button class="tool ${tool===t.id?'active':''}" data-tool="${t.id}"><span class="swatch" style="background:${t.bg}">${t.icon}</span>${t.name}</button>`).join('');
 document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{tool=b.dataset.tool;renderTools();setMode('editor');});
 $('characters').innerHTML=CHARACTERS.map(c=>`<button class="character ${game.character===c.id?'active':''}" data-char="${c.id}"><span>${c.icon}</span>${c.name}</button>`).join('');
 document.querySelectorAll('[data-char]').forEach(b=>b.onclick=()=>{game.character=b.dataset.char;renderTools();saveGame(false);});
}
function setMode(next){
 mode=next;
 $('editorBtn').classList.toggle('active',mode==='editor');
 $('playBtn').classList.toggle('active',mode==='play');
 $('modeLabel').textContent=mode==='editor'?'وضع المحرر':'وضع اللعب';
 $('touchControls').hidden=!(mode==='play'&&matchMedia('(pointer:coarse)').matches);
 if(mode==='play') resetPlayer();
}
function saveGame(notify=true){
 game.name=$('gameName').value.trim()||'لعبة بدون اسم';
 localStorage.setItem('splay-engine-game',JSON.stringify(game));
 $('lobbyGameName').textContent=game.name;
 if(notify) toast('تم حفظ اللعبة ✅');
}
function pushUndo(){undoStack.push(JSON.stringify(game));if(undoStack.length>40)undoStack.shift();}

function tileAt(tx,ty){return game.tiles[tx+','+ty];}
function draw(){
 frame++;
 const cam=mode==='play'?clamp(player.x-canvas.width/2,0,WORLD_W*TILE-canvas.width):cameraX;
 drawBackground(cam);
 for(let ty=0;ty<WORLD_H;ty++)for(let tx=0;tx<WORLD_W;tx++){
   const t=tileAt(tx,ty); if(!t)continue;
   const x=tx*TILE-cam,y=ty*TILE; if(x<-TILE||x>canvas.width)continue;
   if(t==='coin'&&collected.has(tx+','+ty))continue;
   drawTile(t,x,y,tx,ty);
 }
 if(mode==='editor'){
   ctx.strokeStyle='rgba(255,255,255,.16)';ctx.lineWidth=1;
   for(let x=-(cam%TILE);x<canvas.width;x+=TILE){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,canvas.height);ctx.stroke();}
   for(let y=0;y<canvas.height;y+=TILE){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(canvas.width,y);ctx.stroke();}
   drawSpawn(game.spawn.x*TILE-cam,game.spawn.y*TILE);
 }
 remotePlayers.forEach(p=>drawCharacter(p.x-cam,p.y,p.character,p.dir,p.moving,p.name));
 drawCharacter(player.x-cam,player.y,game.character,player.dir,player.moving,mode==='play'?$('playerName').value.trim():'');
 requestAnimationFrame(draw);
}
function drawBackground(cam){
 ctx.fillStyle='#8fd3f4';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#ffd93d';ctx.beginPath();ctx.arc(1080,92,46,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='rgba(255,255,255,.92)';
 for(let i=0;i<7;i++){const x=((i*260-(cam*.25)%260)+canvas.width)%canvas.width-80,y=70+(i%3)*48;cloud(x,y);}
 ctx.fillStyle='#7fbf7a';
 for(let i=0;i<6;i++){const x=i*280-(cam*.45%280)-100;ctx.beginPath();ctx.ellipse(x,690,230,150,0,Math.PI,0);ctx.fill();}
}
function cloud(x,y){ctx.beginPath();ctx.ellipse(x,y,58,25,0,0,Math.PI*2);ctx.ellipse(x+42,y+5,45,20,0,0,Math.PI*2);ctx.ellipse(x-45,y+7,42,18,0,0,Math.PI*2);ctx.fill();}
function drawTile(t,x,y,tx,ty){
 ctx.save();
 if(t==='grass'||t==='ground'){
   ctx.fillStyle=t==='grass'?'#8a5a35':'#7a4a2b';ctx.fillRect(x,y,TILE,TILE);
   ctx.fillStyle='rgba(0,0,0,.14)';ctx.fillRect(x+7,y+22,7,5);ctx.fillRect(x+25,y+30,8,5);
   if(t==='grass'){ctx.fillStyle='#43aa5b';ctx.fillRect(x,y,TILE,13);ctx.fillStyle='#65c978';for(let i=0;i<5;i++)ctx.fillRect(x+4+i*8,y-4-(i%2)*3,3,8);}
 }else if(t==='block'){
   ctx.fillStyle='#aebac7';ctx.fillRect(x+1,y+1,TILE-2,TILE-2);ctx.strokeStyle='#667789';ctx.lineWidth=3;ctx.strokeRect(x+4,y+4,TILE-8,TILE-8);
   ctx.beginPath();ctx.moveTo(x+4,y+20);ctx.lineTo(x+36,y+20);ctx.stroke();
 }else if(t==='bridge'){
   ctx.fillStyle='#8a5a35';ctx.fillRect(x,y+9,TILE,9);ctx.fillStyle='#c68b59';
   for(let i=0;i<3;i++)ctx.fillRect(x+3+i*14,y+5,10,17);
   ctx.strokeStyle='#5f3d22';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y+5);ctx.lineTo(x+TILE,y+5);ctx.stroke();
 }else if(t==='platform'){
   ctx.fillStyle='#e9c46a';ctx.fillRect(x,y+8,TILE,16);ctx.fillStyle='#f4d58d';ctx.fillRect(x,y+8,TILE,6);ctx.fillStyle='#b0893d';ctx.fillRect(x+5,y+24,6,10);ctx.fillRect(x+29,y+24,6,10);
 }else if(t==='coin'){
   const bob=Math.sin(frame/12+tx)*3;ctx.fillStyle='#ffd93d';ctx.beginPath();ctx.ellipse(x+20,y+20+bob,12,15,0,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle='#d99a00';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#9a6a00';ctx.font='bold 16px system-ui';ctx.textAlign='center';ctx.fillText('★',x+20,y+26+bob);
 }else if(t==='flag'){
   ctx.fillStyle='#5f3d22';ctx.fillRect(x+17,y-34,5,74);ctx.fillStyle='#ef476f';ctx.beginPath();ctx.moveTo(x+22,y-34);ctx.lineTo(x+58,y-20);ctx.lineTo(x+22,y-5);ctx.fill();
 }else if(t==='spike'){
   ctx.fillStyle='#596579';for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(x+i*14,y+TILE);ctx.lineTo(x+7+i*14,y+9);ctx.lineTo(x+14+i*14,y+TILE);ctx.fill();}
 }else if(t==='tree'){
   ctx.fillStyle='#7a4a2b';ctx.fillRect(x+16,y+12,9,30);ctx.fillStyle='#2d8a4e';
   ctx.beginPath();ctx.arc(x+20,y+4,25,0,Math.PI*2);ctx.arc(x+2,y+17,17,0,Math.PI*2);ctx.arc(x+38,y+17,17,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
function drawSpawn(x,y){ctx.font='28px system-ui';ctx.textAlign='center';ctx.fillText('⭐',x+20,y+30);}
function drawCharacter(x,y,id,dir,moving,name){
 const c=CHARACTERS.find(v=>v.id===id)||CHARACTERS[0],step=moving?Math.sin(frame/4)*7:0;
 ctx.save();ctx.translate(x+14,y);
 if(name){ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.fillStyle='rgba(16,24,32,.75)';const w=ctx.measureText(name).width+16;ctx.beginPath();ctx.roundRect(-w/2,-34,w,23,11);ctx.fill();ctx.fillStyle='#fff';ctx.fillText(name,0,-18);}
 ctx.scale(dir||1,1);
 ctx.strokeStyle='#263238';ctx.lineWidth=7;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(-5,34);ctx.lineTo(-7+step,49);ctx.moveTo(6,34);ctx.lineTo(8-step,49);ctx.stroke();
 ctx.fillStyle=c.body;ctx.beginPath();ctx.roundRect(-14,12,28,26,9);ctx.fill();
 ctx.strokeStyle=c.body;ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(10,18);ctx.lineTo(20,29-step*.5);ctx.moveTo(-10,18);ctx.lineTo(-19,29+step*.5);ctx.stroke();
 ctx.fillStyle=c.skin;ctx.beginPath();ctx.arc(0,0,15,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#17202a';ctx.beginPath();ctx.arc(6,-1,2.5,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#17202a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(5,5,5,.2,1.4);ctx.stroke();
 if(id==='knight'){ctx.fillStyle='#c7d0da';ctx.beginPath();ctx.arc(0,-3,16,Math.PI,0);ctx.fill();ctx.fillStyle='#ef476f';ctx.fillRect(-3,-27,7,13);}
 if(id==='robot'){ctx.strokeStyle='#52616f';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(0,-25);ctx.stroke();ctx.fillStyle='#ffbe0b';ctx.beginPath();ctx.arc(0,-28,5,0,Math.PI*2);ctx.fill();}
 if(id==='cat'){ctx.fillStyle='#f4845f';[[-13,-10],[13,-10]].forEach(([ex,ey])=>{ctx.beginPath();ctx.moveTo(ex-7,ey+5);ctx.lineTo(ex,ey-11);ctx.lineTo(ex+8,ey+5);ctx.fill();});}
 if(id==='astro'){ctx.strokeStyle='#dbe7ef';ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,0,19,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#ef476f';ctx.fillRect(-4,20,9,9);}
 ctx.restore();
}

function solidAtPixel(x,y){return SOLID.has(tileAt(Math.floor(x/TILE),Math.floor(y/TILE)));}
function collides(p){
 const pts=[[p.x+2,p.y+2],[p.x+p.w-2,p.y+2],[p.x+2,p.y+p.h-2],[p.x+p.w-2,p.y+p.h-2],[p.x+p.w/2,p.y+2],[p.x+p.w/2,p.y+p.h-2]];
 return pts.some(([x,y])=>solidAtPixel(x,y));
}
function updatePlayer(){
 if(mode!=='play')return;
 const left=keys.ArrowLeft||keys.KeyA||keys.left,right=keys.ArrowRight||keys.KeyD||keys.right;
 const jump=keys.Space||keys.ArrowUp||keys.KeyW||keys.jump;
 player.vx=left?-4.4:right?4.4:0;player.moving=!!player.vx;if(player.vx)player.dir=Math.sign(player.vx);
 if(jump&&player.onGround){player.vy=-12.2;player.onGround=false;}
 player.vy=Math.min(15,player.vy+.62);
 player.x=clamp(player.x+player.vx,0,WORLD_W*TILE-player.w);
 if(collides(player)){player.x-=player.vx;while(!collides({...player,x:player.x+Math.sign(player.vx)}))player.x+=Math.sign(player.vx);}
 const oldY=player.y;player.y+=player.vy;player.onGround=false;
 if(collides(player)){
   if(player.vy>0){player.y=Math.floor((player.y+player.h)/TILE)*TILE-player.h-.01;player.onGround=true;}
   else if(player.vy<0){player.y=Math.floor(player.y/TILE+1)*TILE+.01;}
   else player.y=oldY;
   player.vy=0;
 }
 if(player.y>WORLD_H*TILE+80){toast('وقعت! رجعت لنقطة البداية');const keep=collected;resetPlayer();collected=keep;}
 const cx=Math.floor((player.x+player.w/2)/TILE),cy=Math.floor((player.y+player.h/2)/TILE),here=tileAt(cx,cy),key=cx+','+cy;
 if(here==='coin'&&!collected.has(key)){collected.add(key);$('coinsLabel').textContent='🪙 '+collected.size;toast('جمعت عملة 🪙');}
 if(here==='spike'){toast('انتبه من الأشواك!');const keep=collected;resetPlayer();collected=keep;}
 if(here==='flag'&&!won){won=true;toast('🎉 فزت! وصلت لعلم النهاية');}
 sendPosition();
}
setInterval(updatePlayer,1000/60);

function canvasPoint(e){
 const r=canvas.getBoundingClientRect();
 return {x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height};
}
function paint(e){
 if(mode!=='editor')return;
 const p=canvasPoint(e),tx=Math.floor((p.x+cameraX)/TILE),ty=Math.floor(p.y/TILE);
 if(tx<0||tx>=WORLD_W||ty<0||ty>=WORLD_H)return;
 const selected=e.button===2?'erase':tool;
 if(selected==='spawn')game.spawn={x:tx,y:ty};
 else if(selected==='erase')delete game.tiles[tx+','+ty];
 else game.tiles[tx+','+ty]=selected;
}
canvas.addEventListener('pointerdown',e=>{if(mode!=='editor')return;pushUndo();painting=true;canvas.setPointerCapture(e.pointerId);paint(e);});
canvas.addEventListener('pointermove',e=>{if(painting)paint(e);});
canvas.addEventListener('pointerup',()=>{painting=false;saveGame(false);});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{keys[e.code]=true;if(mode==='play'&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))e.preventDefault();});
addEventListener('keyup',e=>keys[e.code]=false);
document.querySelectorAll('[data-key]').forEach(b=>{
 const k=b.dataset.key;
 b.addEventListener('pointerdown',e=>{e.preventDefault();keys[k]=true;});
 ['pointerup','pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,()=>keys[k]=false));
});

function makeCode(){const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='';for(let i=0;i<6;i++)s+=chars[Math.floor(Math.random()*chars.length)];return s;}
function setNetwork(msg){$('networkStatus').textContent=msg;}
function updateRoomUI(){
 $('roomLabel').textContent=roomCode?`الغرفة: ${roomCode}`:'أوفلاين';
 $('playersLabel').textContent='اللاعبون: '+(1+remotePlayers.size);
}
function destroyPeer(){try{peer?.destroy();}catch(e){}peer=null;hostConnection=null;connections.clear();remotePlayers.clear();isHost=false;roomCode='';updateRoomUI();}
function playerPayload(){return {type:'pos',id:myPeerId,name:$('playerName').value.trim()||'لاعب',character:game.character,x:Math.round(player.x),y:Math.round(player.y),dir:player.dir,moving:player.moving};}
function broadcast(data){connections.forEach(c=>{if(c.open)c.send(data);});}
function sendPosition(){
 const now=Date.now();if(now-lastNetworkSend<70)return;lastNetworkSend=now;
 if(isHost){broadcast({type:'state',players:[playerPayload(),...remotePlayers.values()]});}
 else if(hostConnection?.open)hostConnection.send(playerPayload());
}
function applyPlayers(list){
 if(!Array.isArray(list))return;
 const seen=new Set();
 list.forEach(p=>{if(p.id&&p.id!==myPeerId){remotePlayers.set(p.id,p);seen.add(p.id);}});
 [...remotePlayers.keys()].forEach(id=>{if(!seen.has(id))remotePlayers.delete(id);});
 updateRoomUI();
}
function createRoom(){
 if(!window.Peer){setNetwork('تعذر تحميل خدمة الغرف. تأكد من الإنترنت ثم حاول مرة أخرى، أو العب أوفلاين.');return;}
 destroyPeer();saveGame(false);roomCode=makeCode();isHost=true;
 setNetwork('جارٍ إنشاء الغرفة...');
 peer=new Peer(PEER_PREFIX+roomCode);
 peer.on('open',id=>{myPeerId=id;$('roomCodeText').textContent=roomCode;$('roomCodeBox').hidden=false;$('offlineBtn').textContent='▶️ دخول اللعبة وانتظار الأصدقاء';setNetwork('غرفتك جاهزة. انسخ الرمز وارسله لأصحابك، ثم ادخل اللعبة.');updateRoomUI();});
 peer.on('connection',conn=>{
   connections.set(conn.peer,conn);
   conn.on('open',()=>{conn.send({type:'welcome',game,players:[playerPayload(),...remotePlayers.values()]});toast('دخل صديق إلى الغرفة 👋');updateRoomUI();});
   conn.on('data',data=>{if(data?.type==='pos'){remotePlayers.set(conn.peer,{...data,id:conn.peer});updateRoomUI();}});
   conn.on('close',()=>{connections.delete(conn.peer);remotePlayers.delete(conn.peer);updateRoomUI();toast('غادر أحد اللاعبين الغرفة');});
 });
 peer.on('error',err=>{setNetwork(err.type==='unavailable-id'?'الرمز مستخدم صدفةً، اضغط إنشاء غرفة مرة أخرى.':'حدثت مشكلة في الاتصال بالغرفة. جرّب مرة أخرى أو العب أوفلاين.');});
}
function joinRoom(){
 const code=$('joinCode').value.trim().toUpperCase();
 if(code.length!==6){setNetwork('اكتب رمز الغرفة المكوّن من 6 خانات.');return;}
 if(!window.Peer){setNetwork('تعذر تحميل خدمة الغرف. تأكد من الإنترنت ثم حاول مرة أخرى.');return;}
 destroyPeer();roomCode=code;setNetwork('جارٍ الاتصال بالغرفة '+code+'...');
 peer=new Peer();
 const timeout=setTimeout(()=>{if(!hostConnection?.open)setNetwork('لم نصل إلى الغرفة. تأكد أن صديقك أنشأها وما زال داخل الموقع، وأن الرمز صحيح.');},12000);
 peer.on('open',id=>{
   myPeerId=id;hostConnection=peer.connect(PEER_PREFIX+code,{reliable:true});
   hostConnection.on('open',()=>{clearTimeout(timeout);setNetwork('تم الاتصال!');$('lobby').hidden=true;setMode('play');updateRoomUI();toast('دخلت الغرفة '+code+' 🎉');});
   hostConnection.on('data',data=>{
     if(data?.type==='welcome'){game=normalizeGame(data.game);$('gameName').value=game.name;renderTools();resetPlayer();applyPlayers(data.players);}
     if(data?.type==='state')applyPlayers(data.players);
   });
   hostConnection.on('close',()=>{toast('انقطع الاتصال بصاحب الغرفة');destroyPeer();});
 });
 peer.on('error',()=>{clearTimeout(timeout);setNetwork('تعذر الدخول. تأكد من الرمز وأن صاحب الغرفة ما زال متصلاً.');});
}

function safeName(){return (game.name||'my-game').trim().replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'')||'my-game';}
function download(blob,filename){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
async function buildStandaloneHtml(){
 saveGame(false);
 const [html,css,js]=await Promise.all(['index.html','styles.css','app.js'].map(async f=>{const r=await fetch(f);if(!r.ok)throw new Error(f);return r.text();}));
 const embedded=JSON.stringify(game).replace(/</g,'\\u003c');
 return html.replace('<link rel="stylesheet" href="styles.css">','<style>\n'+css+'\n</style>')
   .replace('<script src="app.js"></script>','<script>window.EMBEDDED_GAME='+embedded+';<\/script>\n<script>\n'+js.replace(/<\/script/gi,'<\\/script')+'\n<\/script>');
}
async function exportHtml(){
 try{download(new Blob([await buildStandaloneHtml()],{type:'text/html;charset=utf-8'}),safeName()+'.html');toast('تم تصدير اللعبة HTML ✅');}
 catch(e){toast('افتح الموقع من رابط GitHub Pages لتصدير HTML، أو صدّر JSON الآن');}
}
function exeFiles(standalone){
 const pkg={name:'splay-engine-game',version:'1.0.0',description:game.name,main:'main.js',scripts:{start:'electron .',dist:'electron-builder --win portable'},
 devDependencies:{electron:'^33.2.1','electron-builder':'^24.13.3'},
 build:{appId:'com.splayengine.game',productName:game.name||'Splay engine Game',files:['main.js','game.html','package.json'],win:{target:'portable'},portable:{artifactName:(game.name||'Splay engine Game')+'.exe'}}};
 const main=`const {app,BrowserWindow}=require('electron');const path=require('path');
function createWindow(){const win=new BrowserWindow({width:1280,height:800,autoHideMenuBar:true,title:${JSON.stringify(game.name)}});win.loadFile(path.join(__dirname,'game.html'));}
app.whenReady().then(createWindow);app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});`;
 const workflow=`name: Build Windows EXE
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
 const readme=`# ${game.name}

هذا مشروع لعبة Windows جاهز.

## بناء ملف EXE من GitHub
1. أنشئ مستودعاً جديداً في GitHub.
2. ارفع كل ملفات هذا المجلد إلى المستودع.
3. افتح تبويب Actions وشغّل Build Windows EXE.
4. بعد انتهاء البناء حمّل windows-game-exe من Artifacts، وبداخله ملف .exe.

عند فتح اللعبة تظهر أولاً نافذة: إنشاء غرفة، أو إدخال رمز غرفة، أو اللعب أوفلاين.
`;
 return {pkg:JSON.stringify(pkg,null,2),main,workflow,readme,standalone};
}
async function exportExeProject(){
 if(!window.JSZip){toast('تعذر تحميل أداة ZIP، تأكد من الإنترنت');return;}
 try{
   toast('جارٍ تجهيز مشروع EXE...');
   const files=exeFiles(await buildStandaloneHtml()),zip=new JSZip(),root=zip.folder(safeName()+'-exe-project');
   root.file('game.html',files.standalone);root.file('main.js',files.main);root.file('package.json',files.pkg);root.file('README.md',files.readme);
   root.folder('.github').folder('workflows').file('build-exe.yml',files.workflow);
   download(await zip.generateAsync({type:'blob'}),safeName()+'-exe-project.zip');
   toast('تم تنزيل مشروع EXE ✅ ارفعه إلى GitHub لبناء .exe');
 }catch(e){toast('افتح الموقع من رابط GitHub Pages لتصدير مشروع EXE');}
}

$('editorBtn').onclick=()=>setMode('editor');
$('playBtn').onclick=()=>setMode('play');
$('lobbyBtn').onclick=()=>{$('lobby').hidden=false;};
$('saveBtn').onclick=()=>saveGame(true);
$('gameName').addEventListener('input',()=>{game.name=$('gameName').value;$('lobbyGameName').textContent=game.name||'لعبة بدون اسم';});
$('cameraRange').addEventListener('input',e=>cameraX=+e.target.value);
$('undoBtn').onclick=()=>{const prev=undoStack.pop();if(prev){game=normalizeGame(JSON.parse(prev));$('gameName').value=game.name;renderTools();saveGame(false);}};
$('sampleBtn').onclick=()=>{pushUndo();game=sampleGame();$('gameName').value=game.name;renderTools();resetPlayer();saveGame(false);toast('تم تحميل المثال الجاهز ✨');};
$('clearBtn').onclick=()=>{if(confirm('مسح كل عناصر اللعبة؟')){pushUndo();game.tiles={};game.spawn={x:2,y:15};saveGame(false);}};
$('createRoomBtn').onclick=createRoom;
$('joinRoomBtn').onclick=joinRoom;
$('joinCode').addEventListener('keydown',e=>{if(e.key==='Enter')joinRoom();});
$('copyCodeBtn').onclick=async()=>{try{await navigator.clipboard.writeText(roomCode);toast('تم نسخ رمز الغرفة: '+roomCode);}catch(e){toast('رمز الغرفة: '+roomCode);}};
$('offlineBtn').onclick=()=>{$('lobby').hidden=true;setMode('play');updateRoomUI();};
$('openEditorBtn').onclick=()=>{$('lobby').hidden=true;setMode('editor');};
$('exportHtmlBtn').onclick=exportHtml;
$('exportExeBtn').onclick=exportExeProject;
$('exportJsonBtn').onclick=()=>{saveGame(false);download(new Blob([JSON.stringify(game,null,2)],{type:'application/json'}),safeName()+'.json');};
$('importFile').addEventListener('change',async e=>{
 const file=e.target.files[0];if(!file)return;
 try{pushUndo();game=normalizeGame(JSON.parse(await file.text()));$('gameName').value=game.name;renderTools();resetPlayer();saveGame(false);toast('تم استيراد اللعبة ✅');}
 catch(err){toast('ملف اللعبة غير صالح');}
 e.target.value='';
});

$('gameName').value=game.name;
$('lobbyGameName').textContent=game.name;
$('cameraRange').max=WORLD_W*TILE-canvas.width;
renderTools();resetPlayer();updateRoomUI();draw();
