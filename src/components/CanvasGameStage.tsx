import React, { useMemo } from "react";
import { Modal, Platform, SafeAreaView, StatusBar, StyleSheet } from "react-native";
import { WebView } from "react-native-webview";
import { buildBilliardsHtml } from "./billiardsHtml";

export type CanvasGameId = "ludo" | "domino" | "xo" | "billiards";

interface CanvasGameStageProps {
  visible: boolean;
  gameId: CanvasGameId;
  onClose: () => void;
}

function buildGameHtml(initialGame: CanvasGameId): string {
  if (initialGame === "billiards") {
    return buildBilliardsHtml({ mode: "bot" });
  }
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"/>
<style>
  *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;user-select:none}
  html,body{height:100%;width:100%;overflow:hidden;background:#050814;color:#fff;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif}
  .app{display:flex;flex-direction:column;height:100%;width:100%;padding:calc(10px + env(safe-area-inset-top)) 10px calc(10px + env(safe-area-inset-bottom));background:radial-gradient(circle at 50% 8%,#1a254b,#050814 74%)}
  .top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
  .btnPill{display:flex;align-items:center;gap:5px;padding:7px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:#fff;font-size:12px;font-weight:800;cursor:pointer}
  .btnPill.exit{border-color:rgba(239,68,68,.5);background:rgba(239,68,68,.18);color:#fca5a5}
  .btnPill.gold{border-color:rgba(245,196,81,.55);background:rgba(245,196,81,.16);color:#fde68a}
  .titleBox{text-align:right}
  .title{font-size:15px;font-weight:900;color:#F5C451;letter-spacing:.3px}
  .sub{font-size:11px;color:#94a3b8;font-weight:700}
  .stage{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;min-height:0}
  canvas{border-radius:18px;box-shadow:0 18px 46px rgba(0,0,0,.75);touch-action:none;max-width:100%;max-height:100%}
  .hud{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}
  .diceBtn{flex:1;display:flex;align-items:center;justify-content:center;gap:10px;padding:11px 16px;border-radius:14px;border:none;background:linear-gradient(135deg,#F5C451,#D97706);color:#111;font-weight:900;font-size:14px;box-shadow:0 6px 20px rgba(245,196,81,.35);cursor:pointer}
  .diceBtn:disabled{opacity:.45;box-shadow:none}
  .chatBox{margin-top:8px;background:rgba(15,23,42,.9);border:1px solid rgba(245,196,81,.26);border-radius:14px;padding:8px;display:flex;flex-direction:column;gap:5px}
  .chatLog{max-height:52px;overflow-y:auto;display:flex;flex-direction:column;gap:3px;font-size:11.5px}
  .cMsg{padding:3px 8px;border-radius:8px;max-width:86%}
  .cMsg.me{align-self:flex-end;background:rgba(245,196,81,.2);color:#fde68a}
  .cMsg.bot{align-self:flex-start;background:rgba(56,189,248,.18);color:#bae6fd}
  .quickRow{display:flex;gap:5px;overflow-x:auto}
  .qChip{padding:4px 9px;border-radius:999px;background:rgba(245,196,81,.14);border:1px solid rgba(245,196,81,.32);color:#fde68a;font-size:11px;font-weight:800;white-space:nowrap;cursor:pointer}
  .cInputRow{display:flex;gap:6px}
  .cInput{flex:1;background:#090d1a;border:1px solid rgba(255,255,255,.16);border-radius:999px;color:#fff;padding:6px 12px;font-size:12px;outline:none}
  .cSend{width:34px;height:34px;border-radius:50%;border:none;background:#F5C451;color:#111;font-weight:900;cursor:pointer}
  /* Domino DOM */
  .domTable{flex:1;width:100%;background:radial-gradient(circle at 50% 45%,#065f46,#022c22 85%);border:4px solid #92400e;border-radius:20px;box-shadow:inset 0 0 40px rgba(0,0,0,.6),0 14px 30px rgba(0,0,0,.6);display:flex;flex-direction:column;justify-content:space-between;padding:10px;overflow:hidden}
  .domChain{flex:1;display:flex;align-items:center;gap:4px;overflow-x:auto;padding:10px 6px}
  .domHand{display:flex;gap:7px;overflow-x:auto;padding:6px 2px}
  .tile{background:linear-gradient(160deg,#fffbeb,#fef3c7);border-radius:8px;border:2px solid #cbd5e1;box-shadow:0 4px 10px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;flex-shrink:0;position:relative;cursor:pointer;transition:transform .14s}
  .tile.vert{flex-direction:column;padding:3px}
  .tile.horiz{flex-direction:row;padding:3px}
  .tile.glow{border-color:#F5C451;box-shadow:0 0 14px rgba(245,196,81,.75);transform:translateY(-4px)}
  .tile.dim{opacity:.42}
  .half{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);place-items:center}
  .pip{border-radius:50%}
  .divBar{background:#94a3b8;border-radius:2px}
</style>
</head>
<body>
<div class="app">
  <div class="top">
    <div style="display:flex;gap:6px;align-items:center">
      <button class="btnPill exit" onclick="closeGame()">✕ خروج</button>
      <button class="btnPill gold" id="muteBtn" onclick="toggleMute()">🔊</button>
      <button class="btnPill" onclick="resetGame()">🔄 إعادة</button>
    </div>
    <div class="titleBox">
      <div class="title" id="gTitle">🎮 محرك الألعاب Pro</div>
      <div class="sub" id="gSub">60fps · مجاني بدون عملات</div>
    </div>
  </div>

  <div class="stage" id="stage"></div>
  <div class="hud" id="hud"></div>

  <div class="chatBox" id="chatBox" style="display:none">
    <div class="chatLog" id="chatLog"></div>
    <div class="quickRow">
      <button class="qChip" onclick="sendChat('هلا 👋')">هلا 👋</button>
      <button class="qChip" onclick="sendChat('حظ موفق 🎲')">حظ موفق 🎲</button>
      <button class="qChip" onclick="sendChat('ضربة قوية 💥')">ضربة قوية 💥</button>
      <button class="qChip" onclick="sendChat('ههه 😂')">ههه 😂</button>
      <button class="qChip" onclick="sendChat('أحسنت 👏')">أحسنت 👏</button>
    </div>
    <div class="cInputRow">
      <button class="cSend" onclick="sendChat()">➤</button>
      <input class="cInput" id="cInput" placeholder="اكتب رسالة للخصم..." onkeydown="if(event.key==='Enter')sendChat()"/>
    </div>
  </div>
</div>

<script>
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rad = Math.min(Array.isArray(r) ? r[0] : (r || 0), w / 2, h / 2);
    this.beginPath();
    this.moveTo(x + rad, y);
    this.lineTo(x + w - rad, y);
    this.quadraticCurveTo(x + w, y, x + w, y + rad);
    this.lineTo(x + w, y + h - rad);
    this.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    this.lineTo(x + rad, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - rad);
    this.lineTo(x, y + rad);
    this.quadraticCurveTo(x, y, x + rad, y);
    this.closePath();
    return this;
  };
}

const GAME = ${JSON.stringify(initialGame)};
const stage = document.getElementById("stage");
const hud = document.getElementById("hud");
const gTitle = document.getElementById("gTitle");
const gSub = document.getElementById("gSub");
const chatBox = document.getElementById("chatBox");
const chatLog = document.getElementById("chatLog");
let muted = false;
let actx = null;
let shakeMag = 0;

function closeGame(){ if(window.ReactNativeWebView) window.ReactNativeWebView.postMessage("CLOSE"); }
function toggleMute(){ muted = !muted; document.getElementById("muteBtn").textContent = muted ? "🔇" : "🔊"; }
function vibe(ms){ try{ if(!muted && navigator.vibrate) navigator.vibrate(ms); }catch(e){} }
function shake(p){ shakeMag = Math.max(shakeMag, p); }

function tone(freq,dur,type="sine",vol=0.18,slideTo=0){
  if(muted) return;
  try{
    if(!actx) actx = new (window.AudioContext||window.webkitAudioContext)();
    if(actx.state==="suspended") actx.resume();
    const o=actx.createOscillator(), g=actx.createGain();
    o.type=type; o.frequency.setValueAtTime(freq,actx.currentTime);
    if(slideTo>0) o.frequency.exponentialRampToValueAtTime(slideTo,actx.currentTime+dur);
    g.gain.setValueAtTime(vol,actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001,actx.currentTime+dur);
    o.connect(g); g.connect(actx.destination);
    o.start(); o.stop(actx.currentTime+dur);
  }catch(e){}
}
function noiseBurst(dur=0.25,vol=0.14){
  if(muted) return;
  try{
    if(!actx) actx = new (window.AudioContext||window.webkitAudioContext)();
    const len = Math.floor(actx.sampleRate*dur);
    const buf = actx.createBuffer(1,len,actx.sampleRate);
    const data = buf.getChannelData(0);
    for(let i=0;i<len;i++) data[i] = (Math.random()*2-1)*(1-i/len);
    const src = actx.createBufferSource(); src.buffer = buf;
    const f = actx.createBiquadFilter(); f.type="bandpass"; f.frequency.value=900;
    const g = actx.createGain(); g.gain.value=vol;
    src.connect(f); f.connect(g); g.connect(actx.destination); src.start();
  }catch(e){}
}

const sfx = {
  dice: ()=>{ noiseBurst(.09,.12); tone(320,.05,"triangle",.2); setTimeout(()=>tone(520,.06,"triangle",.2),55); },
  step: ()=> tone(560,.05,"sine",.15,720),
  capture: ()=>{ vibe(45); shake(9); noiseBurst(.14,.18); tone(420,.16,"sawtooth",.24,110); },
  home: ()=>{ vibe(30); tone(660,.09,"triangle",.22); setTimeout(()=>tone(880,.18,"triangle",.26),90); },
  win: ()=>{ vibe([40,40,80]); [523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,.2,"triangle",.25),i*95)); },
  lose: ()=>{ vibe(60); tone(320,.25,"sawtooth",.2,150); },
  drop: ()=>{ tone(420,.07,"triangle",.22,220); },
  hit: ()=>{ vibe(14); tone(740,.04,"triangle",.2,480); },
  kick: ()=>{ vibe(25); tone(190,.11,"triangle",.3,85); },
  goal: ()=>{ vibe([35,30,60]); shake(10); noiseBurst(.35,.18); [587,740,880,1174].forEach((f,i)=>setTimeout(()=>tone(f,.16,"triangle",.24),i*85)); },
  save: ()=>{ tone(280,.13,"square",.16,170); },
  flip: ()=> tone(520,.05,"sine",.14,680),
  match: ()=>{ tone(720,.08,"sine",.2); setTimeout(()=>tone(980,.13,"sine",.22),75); },
  boom: ()=>{ vibe(90); shake(14); noiseBurst(.35,.28); tone(140,.32,"sawtooth",.28,55); },
  chat: ()=> tone(780,.06,"sine",.12),
};

function addChat(who, txt){
  const d = document.createElement("div");
  d.className = "cMsg " + (who==="me"?"me":"bot");
  d.textContent = (who==="me"?"أنت: ":"الخصم: ") + txt;
  chatLog.appendChild(d); chatLog.scrollTop = chatLog.scrollHeight;
}
function sendChat(preset){
  const inp = document.getElementById("cInput");
  const txt = (preset || inp.value).trim();
  if(!txt) return;
  if(!preset) inp.value = "";
  addChat("me", txt);
  setTimeout(()=>{
    const r = ["بالتوفيق يا بطل! 🔥","لعبة ممتعة جداً 😎","حركة ذكية 👏","استعد للجولة القادمة 🎲"];
    sfx.chat(); addChat("bot", r[Math.floor(Math.random()*r.length)]);
  }, 600);
}

// ===== PRO VFX ENGINE (Particles + Shockwave Rings + Confetti + Screen Shake) =====
let particles = [], rings = [];
function spawnBurst(x,y,color,count=18){
  for(let i=0;i<count;i++){
    const ang=Math.random()*Math.PI*2, spd=1.5+Math.random()*4.8;
    particles.push({x,y,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd,life:1,color,r:2.5+Math.random()*3.5});
  }
}
function spawnRing(x,y,color,maxR=44){ rings.push({x,y,r:6,maxR,life:1,color}); }
function spawnConfetti(W,H){
  const cols=["#F5C451","#38BDF8","#34D399","#EF4444","#A855F7"];
  for(let i=0;i<55;i++){
    particles.push({x:W/2,y:H*.45,vx:(Math.random()-.5)*11,vy:-4-Math.random()*7,life:1.3,color:cols[i%cols.length],r:3.5+Math.random()*3});
  }
}
function applyShake(ctx){
  if(shakeMag>0.3){ ctx.translate((Math.random()-.5)*shakeMag,(Math.random()-.5)*shakeMag); shakeMag*=0.85; }
  else shakeMag=0;
}
function drawVfx(ctx){
  for(let i=rings.length-1;i>=0;i--){
    const rg=rings[i]; rg.r+=(rg.maxR-rg.r)*.18; rg.life-=0.05;
    if(rg.life<=0){ rings.splice(i,1); continue; }
    ctx.save(); ctx.globalAlpha=rg.life; ctx.strokeStyle=rg.color; ctx.lineWidth=3;
    ctx.beginPath(); ctx.arc(rg.x,rg.y,rg.r,0,Math.PI*2); ctx.stroke(); ctx.restore();
  }
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i]; p.x+=p.vx; p.y+=p.vy; p.vy+=0.1; p.life-=0.024;
    if(p.life<=0){ particles.splice(i,1); continue; }
    ctx.save(); ctx.globalAlpha=Math.min(1,p.life); ctx.fillStyle=p.color;
    ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill(); ctx.restore();
  }
}

// ==========================================
// 1) LUDO PRO 60FPS CANVAS ENGINE
// ==========================================
function initLudo(){
  gTitle.textContent = "🎲 لودو كلاسيك Pro";
  gSub.textContent = "أنت 🔴 ضد الروبوت 🟡 · لعب مجاني";
  chatBox.style.display = "flex";
  const RING=[[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0],[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6]];
  const STARS = new Set([8,21,34,47]), SAFE = new Set([0,8,13,21,26,34,39,47]);
  const RED_H=[[13,7],[12,7],[11,7],[10,7],[9,7],[7.65,7]];
  const YEL_H=[[1,7],[2,7],[3,7],[4,7],[5,7],[6.35,7]];
  const RED_Y=[[10.7,1.7],[10.7,3.3],[12.3,1.7],[12.3,3.3]];
  const YEL_Y=[[1.7,10.7],[1.7,12.3],[3.3,10.7],[3.3,12.3]];

  const S = Math.max(260, Math.min((window.innerWidth||360)-24, (window.innerHeight||640)-285, 365));
  const dpr = window.devicePixelRatio||2;
  const cvs = document.createElement("canvas");
  cvs.width=S*dpr; cvs.height=S*dpr; cvs.style.width=S+"px"; cvs.style.height=S+"px";
  stage.innerHTML=""; stage.appendChild(cvs);
  const ctx = cvs.getContext("2d"); ctx.scale(dpr,dpr);
  const C = S/15;

  let host=[0,0,0,0], guest=[0,0,0,0], dispH=[0,0,0,0], dispG=[0,0,0,0];
  let turn="host", roll=0, ready=false, winner=null, banner="";

  hud.innerHTML='<button class="diceBtn" id="rollBtn">🎲 ارمِ النرد الآن!</button>';
  const rollBtn = document.getElementById("rollBtn");

  function coord(side,idx,step){
    if(step<=0) return side==="host"?RED_Y[idx]:YEL_Y[idx];
    if(step<=51) return RING[((side==="host"?0:26)+step-1)%52];
    const hi=Math.min(5,step-52);
    return side==="host"?RED_H[hi]:YEL_H[hi];
  }
  function canMove(pos,r){ return pos===0?r===6:pos<57&&pos+r<=57; }
  function updateHud(){
    if(winner){ rollBtn.textContent = winner==="host"?"🏆 مبروك فزت! اضغط للإعادة":"🤖 فاز الروبوت! اضغط للإعادة"; rollBtn.disabled=false; return; }
    rollBtn.disabled = turn!=="host"||ready;
    rollBtn.textContent = turn==="host" ? (ready ? \`🎲 ظهر \${roll} — اضغط على الحجر المضيء!\` : "🎲 ارمِ النرد الآن!") : "⏳ دور الروبوت...";
  }
  function hopAnim(side,idx,from,to,cb){
    if(from<=0){ if(side==="host")dispH[idx]=to; else dispG[idx]=to; sfx.step(); cb(); return; }
    let cur=from;
    const tm=setInterval(()=>{
      cur++; sfx.step();
      if(side==="host") dispH[idx]=Math.min(cur,to); else dispG[idx]=Math.min(cur,to);
      if(cur>=to){ clearInterval(tm); cb(); }
    },100);
  }
  function execMove(side,idx){
    const my = side==="host"?host:guest, opp = side==="host"?guest:host;
    const myOff = side==="host"?0:26, oppOff = side==="host"?26:0;
    const from = my[idx], to = from===0?1:from+roll;
    my[idx]=to; ready=false;
    hopAnim(side,idx,from,to,()=>{
      let cap=false;
      if(to>=1&&to<=51){
        const g=(myOff+to-1)%52;
        if(!SAFE.has(g)){
          opp.forEach((op,oi)=>{
            if(op>=1&&op<=51&&((oppOff+op-1)%52)===g){
              opp[oi]=0; if(side==="host")dispG[oi]=0; else dispH[oi]=0; cap=true;
              const [rr,cc]=coord(side,idx,to);
              spawnBurst((cc+.5)*C,(rr+.5)*C,"#F5C451",28);
              spawnRing((cc+.5)*C,(rr+.5)*C,"#EF4444",42);
            }
          });
        }
      }
      const home=to===57;
      if(cap){ sfx.capture(); banner="💥 أكلت حجر الخصم!"; setTimeout(()=>banner="",1600); }
      else if(home){ sfx.home(); spawnRing(S/2,S/2,"#F5C451",55); banner="👑 وصل للتاج!"; setTimeout(()=>banner="",1600); }
      if(my.every(p=>p===57)){ winner=side; if(side==="host"){sfx.win();spawnConfetti(S,S);} else sfx.lose(); updateHud(); return; }
      if(roll!==6&&!cap&&!home) turn = side==="host"?"guest":"host";
      updateHud();
      if(turn==="guest") setTimeout(botTurn,600);
    });
  }
  function botTurn(){
    if(winner||turn!=="guest") return;
    roll = Math.floor(1+Math.random()*6); sfx.dice();
    const valid = guest.map((p,i)=>({p,i})).filter(x=>canMove(x.p,roll));
    if(!valid.length){ turn="host"; updateHud(); return; }
    const pick = valid.find(x=>x.p+roll===57) || valid.find(x=>{
      const np=x.p===0?1:x.p+roll; if(np>51)return false; const g=(26+np-1)%52;
      return !SAFE.has(g)&&host.some(hp=>hp>=1&&hp<=51&&(hp-1)%52===g);
    }) || valid.find(x=>x.p===0) || valid.sort((a,b)=>b.p-a.p)[0];
    execMove("guest",pick.i);
  }
  rollBtn.onclick = ()=>{
    if(winner){ resetGame(); return; }
    if(turn!=="host"||ready) return;
    roll = Math.floor(1+Math.random()*6); sfx.dice();
    const valid = host.filter(p=>canMove(p,roll));
    if(!valid.length){ turn="guest"; updateHud(); setTimeout(botTurn,600); return; }
    ready=true; updateHud();
    const movableIndices = host.map((p,i)=>canMove(p,roll)?i:-1).filter(i=>i!==-1);
    if(movableIndices.length===1) setTimeout(()=>execMove("host",movableIndices[0]),240);
  };
  cvs.onclick = (e)=>{
    if(turn!=="host"||!ready||winner) return;
    const rect=cvs.getBoundingClientRect();
    const x=(e.clientX-rect.left)*(S/rect.width), y=(e.clientY-rect.top)*(S/rect.height);
    for(let i=0;i<4;i++){
      if(!canMove(host[i],roll)) continue;
      const [r,c]=coord("host",i,dispH[i]);
      if(Math.hypot(x-(c+.5)*C,y-(r+.5)*C)<C*.95){ execMove("host",i); break; }
    }
  };
  function drawYard(x,y,col,dark){
    const g=ctx.createLinearGradient(x,y,x+6*C,y+6*C);
    g.addColorStop(0,col); g.addColorStop(1,dark);
    ctx.fillStyle=g; ctx.fillRect(x,y,6*C,6*C);
    ctx.strokeStyle="#0f172a"; ctx.lineWidth=1.5; ctx.strokeRect(x,y,6*C,6*C);
    ctx.fillStyle="#ffffff"; ctx.beginPath(); ctx.roundRect(x+C*.72,y+C*.72,4.56*C,4.56*C,12); ctx.fill();
    [[1.7,1.7],[1.7,3.3],[3.3,1.7],[3.3,3.3]].forEach(([dr,dc])=>{
      ctx.fillStyle="#f1f5f9"; ctx.strokeStyle=col; ctx.lineWidth=2.4;
      ctx.beginPath(); ctx.arc(x+dc*C+.5*C,y+dr*C+.5*C,C*.54,0,Math.PI*2); ctx.fill(); ctx.stroke();
    });
  }
  function drawPawn(px,py,col,darkCol,glow){
    ctx.save();
    if(glow){
      ctx.strokeStyle="#ffffff"; ctx.lineWidth=2.8;
      ctx.beginPath(); ctx.arc(px,py,C*.46+Math.sin(Date.now()/110)*2.5,0,Math.PI*2); ctx.stroke();
    }
    ctx.fillStyle="rgba(0,0,0,.42)"; ctx.beginPath(); ctx.ellipse(px,py+C*.18,C*.36,C*.2,0,0,Math.PI*2); ctx.fill();
    const grad=ctx.createRadialGradient(px-C*.12,py-C*.14,1,px,py,C*.4);
    grad.addColorStop(0,"#ffffff"); grad.addColorStop(0.32,col); grad.addColorStop(1,darkCol);
    ctx.fillStyle=grad; ctx.beginPath(); ctx.arc(px,py,C*.39,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle="#ffffff"; ctx.lineWidth=1.8; ctx.stroke();
    ctx.fillStyle="rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(px,py,C*.15,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }
  function loop(){
    if(GAME!=="ludo") return;
    ctx.save(); applyShake(ctx);
    ctx.fillStyle="#451a03"; ctx.fillRect(0,0,S,S);
    for(let r=0;r<15;r++)for(let c=0;c<15;c++){
      if((r<6&&c<6)||(r<6&&c>8)||(r>8&&c<6)||(r>8&&c>8)||(r>=6&&r<=8&&c>=6&&c<=8)) continue;
      let bg="#f8fafc";
      if(c===7&&r>=9&&r<=13) bg="#fca5a5"; else if(c===7&&r>=1&&r<=5) bg="#fde047";
      else if(r===7&&c>=1&&c<=5) bg="#86efac"; else if(r===7&&c>=9&&c<=13) bg="#93c5fd";
      if(r===13&&c===6) bg="#ef4444"; else if(r===6&&c===1) bg="#22c55e";
      else if(r===1&&c===8) bg="#eab308"; else if(r===8&&c===13) bg="#3b82f6";
      ctx.fillStyle=bg; ctx.fillRect(c*C,r*C,C,C);
      ctx.strokeStyle="rgba(15,23,42,.22)"; ctx.lineWidth=.7; ctx.strokeRect(c*C,r*C,C,C);
      const ri=RING.findIndex(([rr,cc])=>rr===r&&cc===c);
      if(ri!==-1&&STARS.has(ri)){ ctx.fillStyle="#334155"; ctx.font=\`bold \${C*.62}px sans-serif\`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("★",(c+.5)*C,(r+.5)*C); }
    }
    drawYard(0,0,"#22c55e","#15803d"); drawYard(9*C,0,"#eab308","#a16207"); drawYard(0,9*C,"#ef4444","#b91c1c"); drawYard(9*C,9*C,"#3b82f6","#1d4ed8");
    const cx=7.5*C, cy=7.5*C;
    [["#22c55e",6*C,6*C,6*C,9*C],["#eab308",6*C,6*C,9*C,6*C],["#3b82f6",9*C,6*C,9*C,9*C],["#ef4444",6*C,9*C,9*C,9*C]].forEach(([col,x1,y1,x2,y2])=>{
      ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(x1,y1); ctx.lineTo(x2,y2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle="#0f172a"; ctx.lineWidth=1; ctx.stroke();
    });
    ctx.font=\`\${C*1.25}px sans-serif\`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("👑",cx,cy);
    dispH.forEach((st,i)=>{ const [r,c]=coord("host",i,st); drawPawn((c+.5)*C,(r+.5)*C,"#ef4444","#991b1b",turn==="host"&&ready&&canMove(host[i],roll)); });
    dispG.forEach((st,i)=>{ const [r,c]=coord("guest",i,st); drawPawn((c+.5)*C,(r+.5)*C,"#facc15","#a16207",false); });
    drawVfx(ctx);
    if(banner){
      ctx.fillStyle="rgba(245,196,81,.96)"; ctx.beginPath(); ctx.roundRect(S*.2,S*.43,S*.6,36,18); ctx.fill();
      ctx.fillStyle="#111"; ctx.font="bold 14px sans-serif"; ctx.textAlign="center"; ctx.fillText(banner,S/2,S*.43+18);
    }
    ctx.restore();
    requestAnimationFrame(loop);
  }
  updateHud(); loop();
}

// ==========================================
// 3) DOMINOES VIP 3D FELT ENGINE
// ==========================================
function initDomino(){
  gTitle.textContent = "🀄 دومينو الكافيه VIP";
  gSub.textContent = "طاولة خضراء 3D · لعب مجاني";
  chatBox.style.display = "flex";
  let tiles=[]; for(let i=0;i<=6;i++)for(let j=i;j<=6;j++)tiles.push([i,j]);
  tiles.sort(()=>Math.random()-.5);
  let my=tiles.slice(0,7), bot=tiles.slice(7,14), pool=tiles.slice(14), chain=[], L=-1, R=-1, turn="me", passes=0, winner=null, sel=null;

  const PIP={0:[],1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
  function makeHalf(v,sz){
    const h=document.createElement("div"); h.className="half"; h.style.width=sz+"px"; h.style.height=sz+"px";
    const col=v===6?"#dc2626":v===5?"#2563eb":v===1?"#d97706":"#0f172a";
    for(let i=0;i<9;i++){
      const d=document.createElement("div");
      if(PIP[v].includes(i)){ d.className="pip"; d.style.width=Math.max(4,sz*.22)+"px"; d.style.height=d.style.width; d.style.background=col; }
      h.appendChild(d);
    }
    return h;
  }
  function makeTile(a,b,vert,sz,cls=""){
    const t=document.createElement("div"); t.className="tile "+(vert?"vert ":"horiz ")+cls;
    t.appendChild(makeHalf(a,sz));
    const bar=document.createElement("div"); bar.className="divBar";
    if(vert){ bar.style.height="2px"; bar.style.width="82%"; bar.style.margin="2px 0"; }
    else { bar.style.width="2px"; bar.style.height="82%"; bar.style.margin="0 2px"; }
    t.appendChild(bar);
    t.appendChild(makeHalf(b,sz));
    return t;
  }
  function render(){
    stage.innerHTML=\`
      <div class="domTable">
        <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;color:#a7f3d0">
          <span>🤖 الروبوت: \${bot.length} قطع</span>
          <span>🃏 المخزن: \${pool.length}</span>
        </div>
        <div class="domChain" id="dChain"></div>
        <div style="font-size:11.5px;color:#fde68a;font-weight:800;text-align:center" id="dMsg"></div>
        <div class="domHand" id="dHand"></div>
      </div>\`;
    const dc=document.getElementById("dChain"), dh=document.getElementById("dHand"), dm=document.getElementById("dMsg");
    if(!chain.length) dc.innerHTML='<div style="margin:auto;color:#a7f3d0;font-weight:800;font-size:13px">الطاولة جاهزة — العب أول قطعة 🀄</div>';
    else chain.forEach(([a,b])=>dc.appendChild(makeTile(a,b,a===b,22)));
    dc.scrollLeft = dc.scrollWidth;
    dm.textContent = winner ? (winner==="me"?"🏆 مبروك! فزت بالدومينو!":"🤖 فاز الروبوت!") : (turn==="me" ? (chain.length? \`دورك! يسار [\${L}] · يمين [\${R}]\` : "دورك! اختر أي قطعة") : "⏳ دور الروبوت...");
    my.forEach(([a,b],i)=>{
      const ok = !winner && turn==="me" && (!chain.length||a===L||b===L||a===R||b===R);
      const el = makeTile(a,b,true,27, ok?"glow":(turn==="me"?"dim":""));
      el.onclick = ()=>{
        if(!ok) return;
        if(!chain.length) play("me",i,"right");
        else {
          const fL=a===L||b===L, fR=a===R||b===R;
          if(fL&&!fR) play("me",i,"left");
          else if(fR&&!fL) play("me",i,"right");
          else { sel=i; showSides(); }
        }
      };
      dh.appendChild(el);
    });
    hud.innerHTML = winner
      ? '<button class="diceBtn" onclick="resetGame()">🔄 جولة جديدة</button>'
      : \`<button class="diceBtn" \${turn!=="me"?"disabled":""} onclick="drawDom()">\${pool.length?"🃏 اسحب من المخزن ("+pool.length+")":"⏭️ تمرير الدور"}</button>\`;
  }
  function showSides(){
    hud.innerHTML = \`
      <button class="diceBtn" onclick="playSel('right')">العب يمين (\${R}) ➡️</button>
      <button class="diceBtn" style="background:linear-gradient(135deg,#38bdf8,#0284c7);color:#fff" onclick="playSel('left')">⬅️ العب يسار (\${L})</button>\`;
  }
  window.playSel = (side)=>{ if(sel!==null){ const i=sel; sel=null; play("me",i,side); } };
  window.drawDom = ()=>{
    if(turn!=="me"||winner) return;
    sfx.flip();
    if(pool.length){ my.push(pool.pop()); passes=0; render(); }
    else { passes++; turn="bot"; checkBlocked(); render(); if(!winner) setTimeout(botPlay,700); }
  };
  function checkBlocked(){
    if(passes>=2){
      const s=h=>h.reduce((acc,[a,b])=>acc+a+b,0);
      const ms=s(my), bs=s(bot);
      winner = ms<bs?"me":bs<ms?"bot":"draw";
      if(winner==="me")sfx.win(); else sfx.lose();
    }
  }
  function play(who,idx,side){
    const h = who==="me"?my:bot, [a,b]=h[idx];
    if(!chain.length){ chain.push([a,b]); L=a; R=b; }
    else if(side==="left"){ if(b===L){chain.unshift([a,b]);L=a;}else{chain.unshift([b,a]);L=b;} }
    else { if(a===R){chain.push([a,b]);R=b;}else{chain.push([b,a]);R=a;} }
    h.splice(idx,1); passes=0; sfx.drop(); vibe(15);
    if(!h.length){ winner=who; if(who==="me")sfx.win(); else sfx.lose(); render(); return; }
    turn = who==="me"?"bot":"me"; render();
    if(turn==="bot") setTimeout(botPlay,750);
  }
  function botPlay(){
    if(winner||turn!=="bot") return;
    const idx = bot.findIndex(([a,b])=>!chain.length||a===L||b===L||a===R||b===R);
    if(idx!==-1){ const [a,b]=bot[idx]; play("bot",idx,(!chain.length||a===R||b===R)?"right":"left"); }
    else if(pool.length){ sfx.flip(); bot.push(pool.pop()); passes=0; render(); setTimeout(botPlay,550); }
    else { passes++; turn="me"; checkBlocked(); render(); }
  }
  render();
}

// ==========================================
// 3) NEON XO 60FPS
// ==========================================
function initXO(){
  gTitle.textContent = "❌⭕ إكس-أو نيون";
  gSub.textContent = "تحدي الذكاء الاصطناعي · لعب مجاني";
  const W=Math.max(250,Math.min((window.innerWidth||360)-36,315)), C=W/3;
  const dpr=window.devicePixelRatio||2;
  const cvs=document.createElement("canvas");
  cvs.width=W*dpr; cvs.height=W*dpr; cvs.style.width=W+"px"; cvs.style.height=W+"px";
  stage.innerHTML=""; stage.appendChild(cvs);
  const ctx=cvs.getContext("2d"); ctx.scale(dpr,dpr);
  let B=Array(9).fill(""), res=null;
  const check=(b)=>{ const L=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]; for(const [a,c,d] of L)if(b[a]&&b[a]===b[c]&&b[a]===b[d])return b[a]; return b.every(x=>x)?"DRAW":null; };
  function upd(){ hud.innerHTML=res?\`<button class="diceBtn" onclick="resetGame()">\${res==="X"?"🏆 فزت! جولة جديدة":res==="O"?"🤖 فاز الروبوت! انتقم":"🤝 تعادل! أعد اللعب"}</button>\`:'<div style="width:100%;text-align:center;font-weight:900;color:#fde68a">دورك (X الذهبي)</div>'; }
  cvs.onclick=(e)=>{
    if(res) return;
    const r=cvs.getBoundingClientRect();
    const c=Math.floor(((e.clientX-r.left)*(W/r.width))/C), row=Math.floor(((e.clientY-r.top)*(W/r.height))/C), idx=row*3+c;
    if(B[idx]) return;
    B[idx]="X"; sfx.step(); spawnBurst((c+.5)*C,(row+.5)*C,"#F5C451",14); spawnRing((c+.5)*C,(row+.5)*C,"#F5C451",34);
    res=check(B); if(res){ if(res==="X"){sfx.win();spawnConfetti(W,W);} upd(); return; }
    setTimeout(()=>{
      const emp=B.map((v,i)=>v===""?i:-1).filter(i=>i!==-1);
      const best=(s)=>emp.find(i=>{const cp=[...B];cp[i]=s;return check(cp)===s;});
      const pick=best("O")??best("X")??(emp.includes(4)?4:emp[Math.floor(Math.random()*emp.length)]);
      if(pick!==undefined){ B[pick]="O"; sfx.drop(); spawnBurst(((pick%3)+.5)*C,(Math.floor(pick/3)+.5)*C,"#38BDF8",14); }
      res=check(B); if(res==="O")sfx.lose(); upd();
    },320);
  };
  function loop(){
    if(GAME!=="xo") return;
    ctx.fillStyle="#0b1120"; ctx.beginPath(); ctx.roundRect(0,0,W,W,18); ctx.fill();
    ctx.strokeStyle="rgba(245,196,81,.35)"; ctx.lineWidth=3;
    [1,2].forEach(i=>{ ctx.beginPath(); ctx.moveTo(i*C,10); ctx.lineTo(i*C,W-10); ctx.stroke(); ctx.beginPath(); ctx.moveTo(10,i*C); ctx.lineTo(W-10,i*C); ctx.stroke(); });
    B.forEach((v,i)=>{
      const cx=((i%3)+.5)*C, cy=(Math.floor(i/3)+.5)*C;
      if(v==="X"){ ctx.strokeStyle="#F5C451"; ctx.lineWidth=7; ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(cx-24,cy-24); ctx.lineTo(cx+24,cy+24); ctx.moveTo(cx+24,cy-24); ctx.lineTo(cx-24,cy+24); ctx.stroke(); }
      if(v==="O"){ ctx.strokeStyle="#38BDF8"; ctx.lineWidth=7; ctx.beginPath(); ctx.arc(cx,cy,26,0,Math.PI*2); ctx.stroke(); }
    });
    drawVfx(ctx); requestAnimationFrame(loop);
  }
  upd(); loop();
}

function resetGame(){
  chatLog.innerHTML=""; particles=[]; rings=[];
  if(GAME==="ludo") initLudo();
  else if(GAME==="domino") initDomino();
  else if(GAME==="xo") initXO();
}
resetGame();
</script>
</body>
</html>`;
}

export default function CanvasGameStage({ visible, gameId, onClose }: CanvasGameStageProps) {
  const gameHtml = useMemo(() => buildGameHtml(gameId), [gameId]);
  if (!visible) return null;
  return (
    <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={onClose}>
      <SafeAreaView style={styles.root}>
        <WebView
          key={gameId}
          originWhitelist={["*"]}
          source={{ html: gameHtml, baseUrl: "https://shahinaz.local" }}
          style={styles.web}
          javaScriptEnabled
          domStorageEnabled
          androidLayerType="hardware"
          allowsInlineMediaPlayback
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          mediaPlaybackRequiresUserAction={false}
          onMessage={(e) => {
            const raw = e.nativeEvent.data;
            if (raw === "CLOSE") {
              onClose();
              return;
            }
            try {
              const parsed = JSON.parse(raw);
              if (parsed?.type === "CLOSE" || parsed?.type === "FORFEIT") {
                onClose();
              }
            } catch {
              // ignore non-JSON messages
            }
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#050811",
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight ?? 32) + 4 : 0,
    paddingBottom: Platform.OS === "android" ? 10 : 0,
  },
  web: { flex: 1, backgroundColor: "#050811" },
});
