import React from "react";
import { Modal, Platform, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";

export type CanvasGameId = "ludo" | "domino" | "penalty" | "connect4" | "memory" | "xo";

interface CanvasGameStageProps {
  visible: boolean;
  gameId: CanvasGameId;
  onClose: () => void;
}

function buildGameHtml(initialGame: CanvasGameId): string {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"/>
<style>
  *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;user-select:none}
  html,body{height:100%;width:100%;overflow:hidden;background:#060913;color:#fff;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif}
  .app{display:flex;flex-direction:column;height:100%;width:100%;padding:calc(10px + env(safe-area-inset-top)) 10px calc(10px + env(safe-area-inset-bottom));background:radial-gradient(circle at 50% 10%,#17203d,#060913 72%)}
  .top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
  .btnPill{display:flex;align-items:center;gap:5px;padding:7px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:#fff;font-size:12px;font-weight:800;cursor:pointer}
  .btnPill.exit{border-color:rgba(239,68,68,.5);background:rgba(239,68,68,.18);color:#fca5a5}
  .btnPill.gold{border-color:rgba(245,196,81,.55);background:rgba(245,196,81,.16);color:#fde68a}
  .titleBox{text-align:right}
  .title{font-size:15px;font-weight:900;color:#F5C451;letter-spacing:.3px}
  .sub{font-size:11px;color:#94a3b8;font-weight:700}
  .stage{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;min-height:0}
  canvas{border-radius:16px;box-shadow:0 16px 40px rgba(0,0,0,.65);touch-action:manipulation;max-width:100%;max-height:100%}
  .hud{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}
  .diceBtn{flex:1;display:flex;align-items:center;justify-content:center;gap:10px;padding:11px 16px;border-radius:14px;border:none;background:linear-gradient(135deg,#F5C451,#D97706);color:#111;font-weight:900;font-size:14px;box-shadow:0 6px 20px rgba(245,196,81,.35);cursor:pointer}
  .diceBtn:disabled{opacity:.45;box-shadow:none}
  .chatBox{margin-top:8px;background:rgba(15,23,42,.88);border:1px solid rgba(245,196,81,.26);border-radius:14px;padding:8px;display:flex;flex-direction:column;gap:5px}
  .chatLog{max-height:54px;overflow-y:auto;display:flex;flex-direction:column;gap:3px;font-size:11.5px}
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
  .tile.glow{border-color:#F5C451;box-shadow:0 0 14px rgba(245,196,81,.7);transform:translateY(-4px)}
  .tile.dim{opacity:.42}
  .half{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);place-items:center}
  .pip{border-radius:50%}
  .divBar{background:#94a3b8;border-radius:2px}
  /* Memory 3D Cards */
  .memGrid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;width:100%;max-width:340px;perspective:900px}
  .mCard{aspect-ratio:1;position:relative;transform-style:preserve-3d;transition:transform .42s cubic-bezier(.22,1,.36,1);cursor:pointer}
  .mCard.flipped,.mCard.matched{transform:rotateY(180deg)}
  .mFace{position:absolute;inset:0;border-radius:14px;backface-visibility:hidden;display:flex;align-items:center;justify-content:center;font-size:30px;box-shadow:0 8px 18px rgba(0,0,0,.45)}
  .mBack{background:linear-gradient(135deg,#1e293b,#0f172a);border:2px solid #F5C451;color:#F5C451;font-size:22px;font-weight:900}
  .mFront{background:linear-gradient(145deg,#1e1b4b,#312e81);border:2px solid #818cf8;transform:rotateY(180deg)}
  .mCard.matched .mFront{background:linear-gradient(145deg,#065f46,#047857);border-color:#34d399;box-shadow:0 0 18px rgba(52,211,153,.55)}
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
      <div class="title" id="gTitle">🎮 صالة الألعاب</div>
      <div class="sub" id="gSub">لعب مجاني بالكامل · بدون عملات</div>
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

function closeGame(){
  if(window.ReactNativeWebView) window.ReactNativeWebView.postMessage("CLOSE");
}
function toggleMute(){
  muted = !muted;
  document.getElementById("muteBtn").textContent = muted ? "🔇" : "🔊";
}
function tone(freq,dur,type="sine",vol=0.18){
  if(muted) return;
  try{
    if(!actx) actx = new (window.AudioContext||window.webkitAudioContext)();
    if(actx.state==="suspended") actx.resume();
    const o=actx.createOscillator(), g=actx.createGain();
    o.type=type; o.frequency.value=freq;
    g.gain.setValueAtTime(vol,actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001,actx.currentTime+dur);
    o.connect(g); g.connect(actx.destination);
    o.start(); o.stop(actx.currentTime+dur);
  }catch(e){}
}
const sfx = {
  dice: ()=>{ tone(320,.05,"triangle",.2); setTimeout(()=>tone(460,.05,"triangle",.2),55); setTimeout(()=>tone(620,.07,"triangle",.22),110); },
  step: ()=> tone(540,.06,"sine",.16),
  capture: ()=>{ tone(420,.08,"sawtooth",.22); setTimeout(()=>tone(180,.18,"sawtooth",.24),80); },
  home: ()=>{ tone(660,.09,"triangle",.22); setTimeout(()=>tone(880,.16,"triangle",.25),90); },
  win: ()=>{ [523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,.18,"triangle",.24),i*95)); },
  lose: ()=>{ tone(320,.14,"sawtooth",.18); setTimeout(()=>tone(210,.22,"sawtooth",.2),140); },
  drop: ()=>{ tone(380,.06,"triangle",.22); setTimeout(()=>tone(240,.08,"triangle",.2),50); },
  kick: ()=>{ tone(160,.1,"triangle",.3); },
  goal: ()=>{ [587,740,880,1174].forEach((f,i)=>setTimeout(()=>tone(f,.15,"triangle",.24),i*85)); },
  save: ()=>{ tone(260,.12,"square",.16); },
  flip: ()=> tone(520,.05,"sine",.14),
  match: ()=>{ tone(720,.08,"sine",.2); setTimeout(()=>tone(960,.12,"sine",.22),75); },
  chat: ()=> tone(780,.06,"sine",.12),
};

function addChat(who, txt){
  const d = document.createElement("div");
  d.className = "cMsg " + (who==="me"?"me":"bot");
  d.textContent = (who==="me"?"أنت: ":"الخصم: ") + txt;
  chatLog.appendChild(d);
  chatLog.scrollTop = chatLog.scrollHeight;
}
function sendChat(preset){
  const inp = document.getElementById("cInput");
  const txt = (preset || inp.value).trim();
  if(!txt) return;
  if(!preset) inp.value = "";
  addChat("me", txt);
  setTimeout(()=>{
    const r = ["بالتوفيق يا بطل! 🔥","لعبة ممتعة جداً 😎","حركة ذكية 👏","استعد للجولة القادمة 🎲"];
    sfx.chat();
    addChat("bot", r[Math.floor(Math.random()*r.length)]);
  }, 600);
}

let particles = [];
function spawnBurst(x,y,color,count=18){
  for(let i=0;i<count;i++){
    const ang = Math.random()*Math.PI*2, spd = 1.5+Math.random()*4.5;
    particles.push({x,y,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd,life:1,color,r:2.5+Math.random()*3.5});
  }
}
function drawParticles(ctx){
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];
    p.x+=p.vx; p.y+=p.vy; p.vy+=0.08; p.life-=0.025;
    if(p.life<=0){ particles.splice(i,1); continue; }
    ctx.save(); ctx.globalAlpha=p.life; ctx.fillStyle=p.color;
    ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill(); ctx.restore();
  }
}

// ==========================================
// 1) LUDO 60FPS CANVAS ENGINE
// ==========================================
function initLudo(){
  gTitle.textContent = "🎲 لودو كلاسيك 3D";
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
    },105);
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
              const [rr,cc]=coord(side,idx,to); spawnBurst((cc+.5)*C,(rr+.5)*C,"#F5C451",24);
            }
          });
        }
      }
      const home=to===57;
      if(cap){ sfx.capture(); banner="💥 أكلت حجر الخصم!"; setTimeout(()=>banner="",1600); }
      else if(home){ sfx.home(); banner="👑 وصل للتاج!"; setTimeout(()=>banner="",1600); }
      if(my.every(p=>p===57)){ winner=side; if(side==="host")sfx.win(); else sfx.lose(); spawnBurst(S/2,S/2,"#F5C451",40); updateHud(); return; }
      if(roll!==6&&!cap&&!home) turn = side==="host"?"guest":"host";
      updateHud();
      if(turn==="guest") setTimeout(botTurn,650);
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
    if(!valid.length){ turn="guest"; updateHud(); setTimeout(botTurn,650); return; }
    ready=true; updateHud();
    // Auto-move if only 1 distinct choice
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
      const px=(c+.5)*C, py=(r+.5)*C;
      if(Math.hypot(x-px,y-py)<C*.95){ execMove("host",i); break; }
    }
  };

  function drawYard(x,y,col){
    ctx.fillStyle=col; ctx.fillRect(x,y,6*C,6*C);
    ctx.fillStyle="#fff";
    ctx.beginPath(); ctx.roundRect(x+C*.75,y+C*.75,4.5*C,4.5*C,10); ctx.fill();
    [[1.7,1.7],[1.7,3.3],[3.3,1.7],[3.3,3.3]].forEach(([dr,dc])=>{
      ctx.fillStyle="#f1f5f9"; ctx.strokeStyle=col; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(x+dc*C+.5*C,y+dr*C+.5*C,C*.52,0,Math.PI*2); ctx.fill(); ctx.stroke();
    });
  }
  function drawPawn(px,py,col,darkCol,glow){
    ctx.save();
    if(glow){ ctx.strokeStyle="#fff"; ctx.lineWidth=2.5; ctx.beginPath(); ctx.arc(px,py,C*.44+Math.sin(Date.now()/120)*2.5,0,Math.PI*2); ctx.stroke(); }
    ctx.fillStyle="rgba(0,0,0,.4)"; ctx.beginPath(); ctx.arc(px,py+2.5,C*.38,0,Math.PI*2); ctx.fill();
    const grad=ctx.createRadialGradient(px-C*.12,py-C*.12,1,px,py,C*.4);
    grad.addColorStop(0,"#fff"); grad.addColorStop(0.35,col); grad.addColorStop(1,darkCol);
    ctx.fillStyle=grad; ctx.beginPath(); ctx.arc(px,py,C*.38,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle="rgba(255,255,255,.7)"; ctx.lineWidth=1.2; ctx.stroke();
    ctx.restore();
  }
  function loop(){
    if(GAME!=="ludo") return;
    ctx.clearRect(0,0,S,S);
    // Board cells
    for(let r=0;r<15;r++)for(let c=0;c<15;c++){
      if((r<6&&c<6)||(r<6&&c>8)||(r>8&&c<6)||(r>8&&c>8)||(r>=6&&r<=8&&c>=6&&c<=8)) continue;
      let bg="#f8fafc";
      if(c===7&&r>=9&&r<=13) bg="#fca5a5"; else if(c===7&&r>=1&&r<=5) bg="#fde047";
      else if(r===7&&c>=1&&c<=5) bg="#86efac"; else if(r===7&&c>=9&&c<=13) bg="#93c5fd";
      if(r===13&&c===6) bg="#ef4444"; else if(r===6&&c===1) bg="#22c55e";
      else if(r===1&&c===8) bg="#eab308"; else if(r===8&&c===13) bg="#3b82f6";
      ctx.fillStyle=bg; ctx.fillRect(c*C,r*C,C,C);
      ctx.strokeStyle="rgba(15,23,42,.2)"; ctx.lineWidth=.6; ctx.strokeRect(c*C,r*C,C,C);
      const ri=RING.findIndex(([rr,cc])=>rr===r&&cc===c);
      if(ri!==-1&&STARS.has(ri)){ ctx.fillStyle="#475569"; ctx.font=\`bold \${C*.6}px sans-serif\`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("★",(c+.5)*C,(r+.5)*C); }
    }
    drawYard(0,0,"#22c55e"); drawYard(9*C,0,"#eab308"); drawYard(0,9*C,"#ef4444"); drawYard(9*C,9*C,"#3b82f6");
    // Center 4-color triangles
    const cx=7.5*C, cy=7.5*C;
    [["#22c55e",6*C,6*C,6*C,9*C],["#eab308",6*C,6*C,9*C,6*C],["#3b82f6",9*C,6*C,9*C,9*C],["#ef4444",6*C,9*C,9*C,9*C]].forEach(([col,x1,y1,x2,y2])=>{
      ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(x1,y1); ctx.lineTo(x2,y2); ctx.closePath(); ctx.fill();
    });
    ctx.font=\`\${C*1.2}px sans-serif\`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("👑",cx,cy);
    // Pawns
    dispH.forEach((st,i)=>{ const [r,c]=coord("host",i,st); drawPawn((c+.5)*C,(r+.5)*C,"#ef4444","#991b1b",turn==="host"&&ready&&canMove(host[i],roll)); });
    dispG.forEach((st,i)=>{ const [r,c]=coord("guest",i,st); drawPawn((c+.5)*C,(r+.5)*C,"#facc15","#a16207",false); });
    drawParticles(ctx);
    if(banner){
      ctx.fillStyle="rgba(245,196,81,.95)"; ctx.beginPath(); ctx.roundRect(S*.2,S*.43,S*.6,36,18); ctx.fill();
      ctx.fillStyle="#111"; ctx.font="bold 14px sans-serif"; ctx.textAlign="center"; ctx.fillText(banner,S/2,S*.43+18);
    }
    requestAnimationFrame(loop);
  }
  updateHud(); loop();
}

// ==========================================
// 2) DOMINOES VIP 3D FELT ENGINE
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
    h.splice(idx,1); passes=0; sfx.drop();
    if(!h.length){ winner=who; if(who==="me")sfx.win(); else sfx.lose(); render(); return; }
    turn = who==="me"?"bot":"me"; render();
    if(turn==="bot") setTimeout(botPlay,750);
  }
  function botPlay(){
    if(winner||turn!=="bot") return;
    const idx = bot.findIndex(([a,b])=>!chain.length||a===L||b===L||a===R||b===R);
    if(idx!==-1){
      const [a,b]=bot[idx];
      play("bot",idx,(!chain.length||a===R||b===R)?"right":"left");
    } else if(pool.length){
      sfx.flip(); bot.push(pool.pop()); passes=0; render(); setTimeout(botPlay,550);
    } else {
      passes++; turn="me"; checkBlocked(); render();
    }
  }
  render();
}

// ==========================================
// 3) PENALTY SHOOTOUT 60FPS STADIUM
// ==========================================
function initPenalty(){
  gTitle.textContent = "⚽ ركلات الترجيح 3D";
  gSub.textContent = "ملعب ليلي · تسديد مباشر";
  const W=Math.max(260, Math.min((window.innerWidth||360)-24,370)), H=Math.max(260, Math.min((window.innerHeight||640)-230,360));
  const dpr=window.devicePixelRatio||2;
  const cvs=document.createElement("canvas");
  cvs.width=W*dpr; cvs.height=H*dpr; cvs.style.width=W+"px"; cvs.style.height=H+"px";
  stage.innerHTML=""; stage.appendChild(cvs);
  const ctx=cvs.getContext("2d"); ctx.scale(dpr,dpr);

  let round=1, me=0, bot=0, bx=W/2, by=H*.84, tx=W/2, ty=H*.84, kx=W/2, tkx=W/2, shooting=false, msg="اختر زاوية التسديد!";
  function renderHud(){
    hud.innerHTML = round>5
      ? '<button class="diceBtn" onclick="resetGame()">🔄 مباراة جديدة</button>'
      : \`<button class="diceBtn" onclick="shoot(1)" \${shooting?"disabled":""}>➡️ يمين</button>
         <button class="diceBtn" onclick="shoot(0)" \${shooting?"disabled":""}>⬆️ وسط</button>
         <button class="diceBtn" onclick="shoot(-1)" \${shooting?"disabled":""}>⬅️ يسار</button>\`;
  }
  window.shoot = (dir)=>{
    if(shooting||round>5) return;
    shooting=true; renderHud(); sfx.kick();
    const kDir=[-1,0,1][Math.floor(Math.random()*3)];
    tx = W/2 + dir*(W*.28); ty = H*.24;
    tkx = W/2 + kDir*(W*.25);
    setTimeout(()=>{
      if(dir!==kDir){ me++; sfx.goal(); msg="⚽ جوووول! في المقص! 🔥"; spawnBurst(tx,ty,"#F5C451",28); }
      else { bot++; sfx.save(); msg="🧤 تصدى الحارس للكرة!"; spawnBurst(tx,ty,"#38BDF8",14); }
      setTimeout(()=>{ bx=W/2; by=H*.84; tx=W/2; ty=H*.84; kx=W/2; tkx=W/2; round++; shooting=false; if(round>5){ msg=me>bot?"🏆 مبروك فزت بالكأس!":"🤖 فاز الحارس!"; if(me>bot)sfx.win(); } else msg="الركلة "+round+" من 5"; renderHud(); },900);
    },420);
  };
  function loop(){
    if(GAME!=="penalty") return;
    bx+=(tx-bx)*.18; by+=(ty-by)*.18; kx+=(tkx-kx)*.16;
    const grd=ctx.createLinearGradient(0,0,0,H); grd.addColorStop(0,"#020617"); grd.addColorStop(.32,"#064e3b"); grd.addColorStop(1,"#047857");
    ctx.fillStyle=grd; ctx.fillRect(0,0,W,H);
    // Goal posts & net
    const gx=W*.14, gw=W*.72, gy=H*.14, gh=H*.22;
    ctx.strokeStyle="rgba(255,255,255,.15)"; ctx.lineWidth=1;
    for(let x=gx;x<=gx+gw;x+=14){ ctx.beginPath(); ctx.moveTo(x,gy); ctx.lineTo(x,gy+gh); ctx.stroke(); }
    for(let y=gy;y<=gy+gh;y+=12){ ctx.beginPath(); ctx.moveTo(gx,y); ctx.lineTo(gx+gw,y); ctx.stroke(); }
    ctx.strokeStyle="#fff"; ctx.lineWidth=4; ctx.strokeRect(gx,gy,gw,gh);
    // Keeper
    ctx.fillStyle="#38bdf8"; ctx.beginPath(); ctx.roundRect(kx-18,gy+gh-42,36,40,8); ctx.fill();
    ctx.fillStyle="#fde68a"; ctx.beginPath(); ctx.arc(kx,gy+gh-50,10,0,Math.PI*2); ctx.fill();
    // Ball
    const sc = 0.65 + (by/H)*.55;
    ctx.fillStyle="rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(bx,by+12*sc,14*sc,5*sc,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(bx,by,13*sc,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle="#0f172a"; ctx.lineWidth=2; ctx.stroke();
    // Score
    ctx.fillStyle="rgba(0,0,0,.55)"; ctx.beginPath(); ctx.roundRect(12,10,W-24,32,12); ctx.fill();
    ctx.fillStyle="#fde68a"; ctx.font="bold 13px sans-serif"; ctx.textAlign="center";
    ctx.fillText(\`⚽ أنت \${me} — \${bot} الحارس  |  \${msg}\`, W/2, 30);
    drawParticles(ctx);
    requestAnimationFrame(loop);
  }
  renderHud(); loop();
}

// ==========================================
// 4) CONNECT-4 60FPS ARCADE
// ==========================================
function initConnect4(){
  gTitle.textContent = "🔴🟡 4 على التوالي 3D";
  gSub.textContent = "لعب مجاني ضد الروبوت";
  const W=Math.max(260, Math.min((window.innerWidth||360)-24,350)), C=W/7, H=C*6;
  const dpr=window.devicePixelRatio||2;
  const cvs=document.createElement("canvas");
  cvs.width=W*dpr; cvs.height=H*dpr; cvs.style.width=W+"px"; cvs.style.height=H+"px";
  stage.innerHTML=""; stage.appendChild(cvs);
  const ctx=cvs.getContext("2d"); ctx.scale(dpr,dpr);
  let B=Array(42).fill(""), turn="R", win=null, dropY=0, animCell=-1;

  function checkW(b){
    for(let r=0;r<6;r++)for(let c=0;c<7;c++){
      const v=b[r*7+c]; if(!v) continue;
      for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){
        let k=1; while(k<4&&r+dr*k>=0&&r+dr*k<6&&c+dc*k>=0&&c+dc*k<7&&b[(r+dr*k)*7+c+dc*k]===v)k++;
        if(k===4) return v;
      }
    }
    return b.every(x=>x)?"DRAW":null;
  }
  function drop(col,sym){
    for(let r=5;r>=0;r--) if(!B[r*7+col]){
      B[r*7+col]=sym; animCell=r*7+col; dropY=-C; sfx.drop();
      win=checkW(B);
      if(win){ if(win==="R"){sfx.win();spawnBurst(W/2,H/2,"#F5C451",30);} else if(win==="Y")sfx.lose(); }
      else turn=sym==="R"?"Y":"R";
      updateHud(); return true;
    }
    return false;
  }
  function botMove(){
    if(win||turn!=="Y") return;
    const cols=[0,1,2,3,4,5,6].filter(c=>!B[c]);
    let pick=cols[Math.floor(Math.random()*cols.length)];
    for(const s of ["Y","R"]){
      const found=cols.find(c=>{ const sim=[...B]; for(let r=5;r>=0;r--)if(!sim[r*7+c]){sim[r*7+c]=s;break;} return checkW(sim)===s; });
      if(found!==undefined){ pick=found; break; }
    }
    drop(pick,"Y");
  }
  function updateHud(){
    hud.innerHTML = win
      ? \`<button class="diceBtn" onclick="resetGame()">\${win==="R"?"🏆 فزت! العب مجدداً":win==="Y"?"🤖 فاز الروبوت! أعد اللعب":"🤝 تعادل! أعد اللعب"}</button>\`
      : \`<div style="width:100%;text-align:center;font-weight:900;color:\${turn==="R"?"#fca5a5":"#fde047"}">\${turn==="R"?"🔴 دورك — اضغط على أي عمود":"🟡 دور الروبوت..."}</div>\`;
  }
  cvs.onclick=(e)=>{
    if(turn!=="R"||win) return;
    const rect=cvs.getBoundingClientRect();
    const col=Math.floor(((e.clientX-rect.left)*(W/rect.width))/C);
    if(drop(col,"R")&&!win) setTimeout(botMove,450);
  };
  function loop(){
    if(GAME!=="connect4") return;
    ctx.fillStyle="#1d4ed8"; ctx.beginPath(); ctx.roundRect(0,0,W,H,16); ctx.fill();
    for(let r=0;r<6;r++)for(let c=0;c<7;c++){
      const idx=r*7+c, v=B[idx], cx=(c+.5)*C, cy=(r+.5)*C;
      ctx.fillStyle="#070d1d"; ctx.beginPath(); ctx.arc(cx,cy,C*.4,0,Math.PI*2); ctx.fill();
      if(v){
        let py=cy; if(idx===animCell){ dropY+=(cy-dropY)*.28; py=dropY; if(Math.abs(cy-dropY)<1)animCell=-1; }
        const g=ctx.createRadialGradient(cx-4,py-4,2,cx,py,C*.4);
        g.addColorStop(0,"#fff"); g.addColorStop(.35,v==="R"?"#ef4444":"#facc15"); g.addColorStop(1,v==="R"?"#991b1b":"#a16207");
        ctx.fillStyle=g; ctx.beginPath(); ctx.arc(cx,py,C*.39,0,Math.PI*2); ctx.fill();
      }
    }
    drawParticles(ctx);
    requestAnimationFrame(loop);
  }
  updateHud(); loop();
}

// ==========================================
// 5) MEMORY 3D FLIP CARDS
// ==========================================
function initMemory(){
  gTitle.textContent = "🃏 ذاكرة البطاقات 3D";
  gSub.textContent = "طابق كل الأزواج · لعب مجاني";
  const icons=["👑","💎","🔥","⚡","🦁","🚀"];
  const deck=[...icons,...icons].sort(()=>Math.random()-.5);
  let picked=[], lock=false, matched=0, moves=0;
  const grid=document.createElement("div"); grid.className="memGrid";
  stage.innerHTML=""; stage.appendChild(grid);
  deck.forEach((em,i)=>{
    const c=document.createElement("div"); c.className="mCard";
    c.innerHTML=\`<div class="mFace mBack">✦</div><div class="mFace mFront">\${em}</div>\`;
    c.onclick=()=>{
      if(lock||c.classList.contains("flipped")||c.classList.contains("matched")) return;
      sfx.flip(); c.classList.add("flipped"); picked.push({i,em,c});
      if(picked.length===2){
        moves++; lock=true;
        const [a,b]=picked;
        if(a.em===b.em){
          setTimeout(()=>{ a.c.classList.add("matched"); b.c.classList.add("matched"); matched++; picked=[]; lock=false; if(matched===6)sfx.win(); else sfx.match(); upd(); },260);
        } else {
          setTimeout(()=>{ a.c.classList.remove("flipped"); b.c.classList.remove("flipped"); picked=[]; lock=false; upd(); },680);
        }
      }
      upd();
    };
    grid.appendChild(c);
  });
  function upd(){
    hud.innerHTML = matched===6
      ? '<button class="diceBtn" onclick="resetGame()">🏆 ممتاز! العب مجدداً</button>'
      : \`<div style="width:100%;text-align:center;font-weight:900;color:#fde68a">المحاولات: \${moves} · الأزواج: \${matched}/6</div>\`;
  }
  upd();
}

// ==========================================
// 6) NEON XO 60FPS
// ==========================================
function initXO(){
  gTitle.textContent = "❌⭕ إكس-أو نيون";
  gSub.textContent = "تحدي الذكاء الاصطناعي · لعب مجاني";
  const W=Math.max(250, Math.min((window.innerWidth||360)-36,315)), C=W/3;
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
    B[idx]="X"; sfx.step(); spawnBurst((c+.5)*C,(row+.5)*C,"#F5C451",12);
    res=check(B); if(res){ if(res==="X")sfx.win(); upd(); return; }
    setTimeout(()=>{
      const emp=B.map((v,i)=>v===""?i:-1).filter(i=>i!==-1);
      const best=(s)=>emp.find(i=>{const cp=[...B];cp[i]=s;return check(cp)===s;});
      const pick=best("O")??best("X")??(emp.includes(4)?4:emp[Math.floor(Math.random()*emp.length)]);
      if(pick!==undefined){ B[pick]="O"; sfx.drop(); spawnBurst(((pick%3)+.5)*C,(Math.floor(pick/3)+.5)*C,"#38BDF8",12); }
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
    drawParticles(ctx);
    requestAnimationFrame(loop);
  }
  upd(); loop();
}

function resetGame(){
  chatLog.innerHTML="";
  if(GAME==="ludo") initLudo();
  else if(GAME==="domino") initDomino();
  else if(GAME==="penalty") initPenalty();
  else if(GAME==="connect4") initConnect4();
  else if(GAME==="memory") initMemory();
  else if(GAME==="xo") initXO();
}
resetGame();
</script>
</body>
</html>`;
}

export default function CanvasGameStage({ visible, gameId, onClose }: CanvasGameStageProps) {
  if (!visible) return null;
  return (
    <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        <WebView
          key={gameId}
          originWhitelist={["*"]}
          source={{ html: buildGameHtml(gameId), baseUrl: "https://shahinaz.local" }}
          style={styles.web}
          javaScriptEnabled
          domStorageEnabled
          androidLayerType="hardware"
          mediaPlaybackRequiresUserAction={false}
          onMessage={(e) => {
            if (e.nativeEvent.data === "CLOSE") onClose();
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#060913" },
  web: { flex: 1, backgroundColor: "#060913" },
});
