// Self-contained WebGL Three.js (r147) 3D game scenes injected into CanvasGameStage
// Falls back automatically to 2D Canvas Pro if THREE is unavailable.

export const THREE_GAMES_SCRIPT = `
function makeDiceFaceTex(n){
  const c=document.createElement("canvas"); c.width=128; c.height=128;
  const x=c.getContext("2d");
  x.fillStyle="#fffbeb"; x.fillRect(0,0,128,128);
  x.strokeStyle="#d97706"; x.lineWidth=8; x.strokeRect(4,4,120,120);
  const P={1:[[64,64]],2:[[34,34],[94,94]],3:[[34,34],[64,64],[94,94]],4:[[34,34],[94,34],[34,94],[94,94]],5:[[34,34],[94,34],[64,64],[34,94],[94,94]],6:[[34,28],[94,28],[34,64],[94,64],[34,100],[94,100]]};
  x.fillStyle=n===1?"#dc2626":"#0f172a";
  (P[n]||P[1]).forEach(([px,py])=>{ x.beginPath(); x.arc(px,py,12,0,Math.PI*2); x.fill(); });
  return new THREE.CanvasTexture(c);
}

// 1) WEBGL 3D LUDO BOARD + 3D TUMBLING DICE + 3D JUMPING PAWNS
function initLudo3D(){
  gTitle.textContent = "🎲 لودو WebGL 3D";
  gSub.textContent = "مجسمات 3D حقيقية · نرد يدور · دردشة";
  chatBox.style.display = "flex";
  const W=Math.max(270,Math.min((window.innerWidth||360)-20,380));
  const H=Math.max(270,Math.min((window.innerHeight||640)-285,375));
  stage.innerHTML="";
  const renderer = new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setSize(W,H); renderer.setPixelRatio(Math.min(window.devicePixelRatio||2,2));
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.domElement.style.borderRadius="18px";
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, W/H, 0.1, 100);
  let camAngle = 0;
  camera.position.set(0, 14.5, 11.2);
  camera.lookAt(0, 0, 0.4);

  scene.add(new THREE.AmbientLight(0xffffff, 0.72));
  const dir = new THREE.DirectionalLight(0xfffbeb, 0.95);
  dir.position.set(6, 16, 8); dir.castShadow=true;
  dir.shadow.mapSize.set(1024,1024);
  scene.add(dir);
  const goldPt = new THREE.PointLight(0xf5c451, 0.55, 25);
  goldPt.position.set(0, 6, 0); scene.add(goldPt);

  // Draw crisp 15x15 Ludo board texture for the 3D slab top
  const bCvs = document.createElement("canvas"); bCvs.width=1024; bCvs.height=1024;
  const bc = bCvs.getContext("2d"); const C=1024/15;
  const RING=[[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0],[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6]];
  const STARS=new Set([8,21,34,47]), SAFE=new Set([0,8,13,21,26,34,39,47]);
  for(let r=0;r<15;r++)for(let c=0;c<15;c++){
    if((r<6&&c<6)||(r<6&&c>8)||(r>8&&c<6)||(r>8&&c>8)||(r>=6&&r<=8&&c>=6&&c<=8)) continue;
    let bg="#f8fafc";
    if(c===7&&r>=9&&r<=13)bg="#fca5a5"; else if(c===7&&r>=1&&r<=5)bg="#fde047";
    else if(r===7&&c>=1&&c<=5)bg="#86efac"; else if(r===7&&c>=9&&c<=13)bg="#93c5fd";
    if(r===13&&c===6)bg="#ef4444"; else if(r===6&&c===1)bg="#22c55e";
    else if(r===1&&c===8)bg="#eab308"; else if(r===8&&c===13)bg="#3b82f6";
    bc.fillStyle=bg; bc.fillRect(c*C,r*C,C,C);
    bc.strokeStyle="rgba(15,23,42,.28)"; bc.lineWidth=2; bc.strokeRect(c*C,r*C,C,C);
    const ri=RING.findIndex(([rr,cc])=>rr===r&&cc===c);
    if(ri!==-1&&STARS.has(ri)){ bc.fillStyle="#334155"; bc.font="bold 42px sans-serif"; bc.textAlign="center"; bc.textBaseline="middle"; bc.fillText("★",(c+.5)*C,(r+.5)*C); }
  }
  const dy=(x,y,col)=>{
    bc.fillStyle=col; bc.fillRect(x,y,6*C,6*C);
    bc.fillStyle="#fff"; bc.fillRect(x+C*.75,y+C*.75,4.5*C,4.5*C);
    [[1.7,1.7],[1.7,3.3],[3.3,1.7],[3.3,3.3]].forEach(([dr,dc])=>{
      bc.fillStyle="#e2e8f0"; bc.strokeStyle=col; bc.lineWidth=5;
      bc.beginPath(); bc.arc(x+dc*C+.5*C,y+dr*C+.5*C,C*.52,0,Math.PI*2); bc.fill(); bc.stroke();
    });
  };
  dy(0,0,"#22c55e"); dy(9*C,0,"#eab308"); dy(0,9*C,"#ef4444"); dy(9*C,9*C,"#3b82f6");
  const cx=512,cy=512;
  [["#22c55e",6*C,6*C,6*C,9*C],["#eab308",6*C,6*C,9*C,6*C],["#3b82f6",9*C,6*C,9*C,9*C],["#ef4444",6*C,9*C,9*C,9*C]].forEach(([col,x1,y1,x2,y2])=>{
    bc.fillStyle=col; bc.beginPath(); bc.moveTo(cx,cy); bc.lineTo(x1,y1); bc.lineTo(x2,y2); bc.closePath(); bc.fill();
  });
  bc.font="74px sans-serif"; bc.textAlign="center"; bc.textBaseline="middle"; bc.fillText("👑",cx,cy);

  const boardTex = new THREE.CanvasTexture(bCvs);
  const woodMat = new THREE.MeshStandardMaterial({color:0x451a03, roughness:0.45, metalness:0.2});
  const topMat = new THREE.MeshStandardMaterial({map:boardTex, roughness:0.35});
  const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.55, 11.2), [woodMat,woodMat,topMat,woodMat,woodMat,woodMat]);
  boardMesh.position.y = -0.28; boardMesh.receiveShadow = true;
  scene.add(boardMesh);

  // 3D Tumbling Dice Cube
  const diceMats = [3,4,1,6,2,5].map(n=>new THREE.MeshStandardMaterial({map:makeDiceFaceTex(n), roughness:0.3}));
  const diceMesh = new THREE.Mesh(new THREE.BoxGeometry(1.35,1.35,1.35), diceMats);
  diceMesh.position.set(0, 1.1, 6.7); diceMesh.castShadow=true;
  scene.add(diceMesh);
  let diceSpinT = 0;

  // 3D Pawns
  function makePawn(colorHex){
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({color:colorHex, roughness:0.22, metalness:0.25});
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.3,0.42,20), mat);
    base.position.y=0.21; base.castShadow=true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2,20,16), mat);
    head.position.y=0.52; head.castShadow=true;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32,0.42,24), new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,transparent:true,opacity:0}));
    ring.rotation.x = -Math.PI/2; ring.position.y=0.03;
    grp.add(base, head, ring);
    grp.userData.ring = ring;
    return grp;
  }

  const hostPawns = [0,1,2,3].map(()=>{ const p=makePawn(0xef4444); scene.add(p); return p; });
  const guestPawns = [0,1,2,3].map(()=>{ const p=makePawn(0xfacc15); scene.add(p); return p; });

  const RED_H=[[13,7],[12,7],[11,7],[10,7],[9,7],[7.65,7]];
  const YEL_H=[[1,7],[2,7],[3,7],[4,7],[5,7],[6.35,7]];
  const RED_Y=[[10.7,1.7],[10.7,3.3],[12.3,1.7],[12.3,3.3]];
  const YEL_Y=[[1.7,10.7],[1.7,12.3],[3.3,10.7],[3.3,12.3]];

  let host=[0,0,0,0], guest=[0,0,0,0], dispH=[0,0,0,0], dispG=[0,0,0,0];
  let turn="host", roll=0, ready=false, winner=null, hopLift={side:"",idx:-1,lift:0};

  function coord(side,idx,step){
    if(step<=0) return side==="host"?RED_Y[idx]:YEL_Y[idx];
    if(step<=51) return RING[((side==="host"?0:26)+step-1)%52];
    const hi=Math.min(5,step-52); return side==="host"?RED_H[hi]:YEL_H[hi];
  }
  function gridToWorld(r,c){ const cell=11.2/15; return [(c-7)*cell, (r-7)*cell]; }
  function canMove(pos,r){ return pos===0?r===6:pos<57&&pos+r<=57; }

  hud.innerHTML='<button class="diceBtn" id="rollBtn">🎲 ارمِ النرد 3D!</button>';
  const rollBtn = document.getElementById("rollBtn");

  function updateHud(){
    if(winner){ rollBtn.textContent = winner==="host"?"🏆 مبروك فزت! اضغط للإعادة":"🤖 فاز الروبوت! اضغط للإعادة"; rollBtn.disabled=false; return; }
    rollBtn.disabled = turn!=="host"||ready;
    rollBtn.textContent = turn==="host" ? (ready ? \`🎲 ظهر \${roll} — اضغط الحجر المضيء!\` : "🎲 ارمِ النرد 3D!") : "⏳ دور الروبوت...";
  }
  function hopAnim(side,idx,from,to,cb){
    if(from<=0){ if(side==="host")dispH[idx]=to; else dispG[idx]=to; sfx.step(); cb(); return; }
    let cur=from;
    const tm=setInterval(()=>{
      cur++; sfx.step();
      hopLift={side,idx,lift:0.45}; setTimeout(()=>{ hopLift.lift=0; },65);
      if(side==="host") dispH[idx]=Math.min(cur,to); else dispG[idx]=Math.min(cur,to);
      if(cur>=to){ clearInterval(tm); hopLift={side:"",idx:-1,lift:0}; cb(); }
    },115);
  }
  function execMove(side,idx){
    const my=side==="host"?host:guest, opp=side==="host"?guest:host;
    const myOff=side==="host"?0:26, oppOff=side==="host"?26:0;
    const from=my[idx], to=from===0?1:from+roll;
    my[idx]=to; ready=false;
    hopAnim(side,idx,from,to,()=>{
      let cap=false;
      if(to>=1&&to<=51){
        const g=(myOff+to-1)%52;
        if(!SAFE.has(g)) opp.forEach((op,oi)=>{ if(op>=1&&op<=51&&((oppOff+op-1)%52)===g){ opp[oi]=0; if(side==="host")dispG[oi]=0; else dispH[oi]=0; cap=true; } });
      }
      const home=to===57;
      if(cap) sfx.capture(); else if(home) sfx.home();
      if(my.every(p=>p===57)){ winner=side; if(side==="host")sfx.win(); else sfx.lose(); updateHud(); return; }
      if(roll!==6&&!cap&&!home) turn=side==="host"?"guest":"host";
      updateHud();
      if(turn==="guest") setTimeout(botTurn,650);
    });
  }
  function botTurn(){
    if(winner||turn!=="guest") return;
    roll=Math.floor(1+Math.random()*6); diceSpinT=1; sfx.dice();
    const valid=guest.map((p,i)=>({p,i})).filter(x=>canMove(x.p,roll));
    if(!valid.length){ turn="host"; updateHud(); return; }
    const pick=valid.find(x=>x.p+roll===57)||valid.find(x=>{ const np=x.p===0?1:x.p+roll; if(np>51)return false; const g=(26+np-1)%52; return !SAFE.has(g)&&host.some(hp=>hp>=1&&hp<=51&&(hp-1)%52===g); })||valid.find(x=>x.p===0)||valid.sort((a,b)=>b.p-a.p)[0];
    setTimeout(()=>execMove("guest",pick.i),450);
  }
  rollBtn.onclick=()=>{
    if(winner){ resetGame(); return; }
    if(turn!=="host"||ready) return;
    roll=Math.floor(1+Math.random()*6); diceSpinT=1; sfx.dice();
    const valid=host.filter(p=>canMove(p,roll));
    if(!valid.length){ turn="guest"; updateHud(); setTimeout(botTurn,650); return; }
    ready=true; updateHud();
    const mv=host.map((p,i)=>canMove(p,roll)?i:-1).filter(i=>i!==-1);
    if(mv.length===1) setTimeout(()=>execMove("host",mv[0]),380);
  };

  // Drag to slightly orbit 3D camera + Raycast tap to move pawn
  const raycaster = new THREE.Raycaster();
  let dragStart=null, dragged=false;
  renderer.domElement.addEventListener("pointerdown",(e)=>{ dragStart={x:e.clientX,y:e.clientY}; dragged=false; });
  renderer.domElement.addEventListener("pointermove",(e)=>{
    if(!dragStart) return;
    if(Math.abs(e.clientX-dragStart.x)>6) dragged=true;
    camAngle = Math.max(-0.55, Math.min(0.55, camAngle + (e.clientX-dragStart.x)*0.004));
    dragStart.x = e.clientX;
  });
  renderer.domElement.addEventListener("pointerup",(e)=>{
    dragStart=null;
    if(dragged || turn!=="host" || !ready || winner) return;
    const rect=renderer.domElement.getBoundingClientRect();
    const mouse=new THREE.Vector2(((e.clientX-rect.left)/rect.width)*2-1, -((e.clientY-rect.top)/rect.height)*2+1);
    raycaster.setFromCamera(mouse, camera);
    for(let i=0;i<4;i++){
      if(!canMove(host[i],roll)) continue;
      if(raycaster.intersectObject(hostPawns[i],true).length>0){ execMove("host",i); break; }
    }
  });

  const targetRot={1:[0,0,0],6:[Math.PI,0,0],2:[Math.PI/2,0,0],5:[-Math.PI/2,0,0],3:[0,0,Math.PI/2],4:[0,0,-Math.PI/2]};
  function loop(){
    if(GAME!=="ludo") return;
    camera.position.x = Math.sin(camAngle)*11.5;
    camera.position.z = Math.cos(camAngle)*11.5;
    camera.lookAt(0,0,0.4);

    if(diceSpinT>0){
      diceSpinT = Math.max(0, diceSpinT-0.045);
      diceMesh.rotation.x += 0.35; diceMesh.rotation.y += 0.42;
      diceMesh.position.y = 1.1 + Math.sin(diceSpinT*Math.PI)*2.2;
    } else if(roll>0){
      const [rx,ry,rz] = targetRot[roll]||[0,0,0];
      diceMesh.rotation.x += (rx-diceMesh.rotation.x)*0.22;
      diceMesh.rotation.y += (ry-diceMesh.rotation.y)*0.22;
      diceMesh.rotation.z += (rz-diceMesh.rotation.z)*0.22;
      diceMesh.position.y += (0.85-diceMesh.position.y)*0.22;
    }

    hostPawns.forEach((p,i)=>{
      const [r,c]=coord("host",i,dispH[i]);
      const [wx,wz]=gridToWorld(r,c);
      p.position.x += (wx-p.position.x)*0.28;
      p.position.z += (wz-p.position.z)*0.28;
      const ly = (hopLift.side==="host"&&hopLift.idx===i)?hopLift.lift:0;
      p.position.y += (ly-p.position.y)*0.35;
      const glow = turn==="host"&&ready&&canMove(host[i],roll);
      p.userData.ring.material.opacity = glow ? (0.55+0.45*Math.sin(Date.now()/120)) : 0;
    });
    guestPawns.forEach((p,i)=>{
      const [r,c]=coord("guest",i,dispG[i]);
      const [wx,wz]=gridToWorld(r,c);
      p.position.x += (wx-p.position.x)*0.28;
      p.position.z += (wz-p.position.z)*0.28;
      const ly = (hopLift.side==="guest"&&hopLift.idx===i)?hopLift.lift:0;
      p.position.y += (ly-p.position.y)*0.35;
    });

    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  updateHud(); loop();
}

// 2) WEBGL 3D NEON AIR HOCKEY
function initAirHockey3D(){
  gTitle.textContent = "🏒 هوكي WebGL 3D";
  gSub.textContent = "طاولة 3D · فيزياء 60fps · أول من يصل لـ 7";
  const W=Math.max(270,Math.min((window.innerWidth||360)-20,370));
  const H=Math.max(360,Math.min((window.innerHeight||640)-200,470));
  stage.innerHTML="";
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setSize(W,H); renderer.setPixelRatio(Math.min(window.devicePixelRatio||2,2));
  renderer.domElement.style.borderRadius="18px";
  stage.appendChild(renderer.domElement);

  const scene=new THREE.Scene(); scene.background=new THREE.Color(0x040916);
  const camera=new THREE.PerspectiveCamera(48, W/H, 0.1, 100);
  camera.position.set(0, 12.8, 9.6); camera.lookAt(0,0,0.4);

  scene.add(new THREE.AmbientLight(0xffffff,0.65));
  const dl=new THREE.DirectionalLight(0xffffff,0.85); dl.position.set(4,12,6); scene.add(dl);

  const TW=8.2, TH=12.2, GW=3.2;
  const table=new THREE.Mesh(new THREE.BoxGeometry(TW,0.4,TH), new THREE.MeshStandardMaterial({color:0x071326,roughness:0.25,metalness:0.35}));
  table.position.y=-0.2; scene.add(table);

  // Neon rails & center line
  const railMat=new THREE.MeshStandardMaterial({color:0x0284c7,emissive:0x0369a1,emissiveIntensity:0.5});
  [[-TW/2,0,0.25,TH],[TW/2,0,0.25,TH]].forEach(([x,y,w,l])=>{
    const r=new THREE.Mesh(new THREE.BoxGeometry(w,0.45,l),railMat); r.position.set(x,0.2,0); scene.add(r);
  });
  const midLine=new THREE.Mesh(new THREE.PlaneGeometry(TW-0.4,0.08),new THREE.MeshBasicMaterial({color:0x38bdf8,transparent:true,opacity:0.45}));
  midLine.rotation.x=-Math.PI/2; midLine.position.y=0.02; scene.add(midLine);

  const puckMesh=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.22,24), new THREE.MeshStandardMaterial({color:0xf5c451,emissive:0xd97706,emissiveIntensity:0.65}));
  puckMesh.position.y=0.11; scene.add(puckMesh);
  const puckLight=new THREE.PointLight(0xf5c451,0.9,6); puckLight.position.set(0,0.6,0); scene.add(puckLight);

  const meMesh=new THREE.Mesh(new THREE.CylinderGeometry(0.68,0.74,0.34,28), new THREE.MeshStandardMaterial({color:0x38bdf8,emissive:0x0284c7,emissiveIntensity:0.45}));
  meMesh.position.set(0,0.17,TH*.35); scene.add(meMesh);
  const botMesh=new THREE.Mesh(new THREE.CylinderGeometry(0.68,0.74,0.34,28), new THREE.MeshStandardMaterial({color:0xef4444,emissive:0x991b1b,emissiveIntensity:0.45}));
  botMesh.position.set(0,0.17,-TH*.35); scene.add(botMesh);

  let puck={x:0,z:0,vx:0,vz:0}, me={x:0,z:TH*.35,vx:0,vz:0}, bot={x:0,z:-TH*.35,vx:0,vz:0};
  let sMe=0, sBot=0, winner=null;

  function updHud(){
    hud.innerHTML = winner
      ? \`<button class="diceBtn" onclick="resetGame()">\${winner==="me"?"🏆 فزت 3D! العب مجدداً":"🤖 فاز الروبوت! انتقم"}</button>\`
      : \`<div style="width:100%;text-align:center;font-weight:900;color:#fde68a;font-size:14px">أنت \${sMe} 🔵  —  🔴 \${sBot} الروبوت</div>\`;
  }
  const ray=new THREE.Raycaster(), plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  function drag(cx,cy){
    if(winner) return;
    const rect=renderer.domElement.getBoundingClientRect();
    const ndc=new THREE.Vector2(((cx-rect.left)/rect.width)*2-1, -((cy-rect.top)/rect.height)*2+1);
    ray.setFromCamera(ndc,camera);
    const pt=new THREE.Vector3();
    if(ray.ray.intersectPlane(plane,pt)){
      const nx=Math.max(-TW/2+0.9,Math.min(TW/2-0.9,pt.x));
      const nz=Math.max(0.8,Math.min(TH/2-0.9,pt.z));
      me.vx=nx-me.x; me.vz=nz-me.z; me.x=nx; me.z=nz;
    }
  }
  renderer.domElement.addEventListener("pointermove",(e)=>drag(e.clientX,e.clientY));
  renderer.domElement.addEventListener("pointerdown",(e)=>drag(e.clientX,e.clientY));

  function hitPad(pd){
    const dx=puck.x-pd.x, dz=puck.z-pd.z, d=Math.hypot(dx,dz), minD=1.12;
    if(d<minD&&d>0){
      const nx=dx/d, nz=dz/d; puck.x=pd.x+nx*minD; puck.z=pd.z+nz*minD;
      const spd=Math.min(0.38, Math.hypot(puck.vx,puck.vz)*0.9 + Math.hypot(pd.vx,pd.vz)*0.6 + 0.13);
      puck.vx=nx*spd; puck.vz=nz*spd; sfx.hit();
    }
  }
  function loop(){
    if(GAME!=="airhockey") return;
    if(!winner){
      const tx = puck.z<0.5 ? Math.max(-TW/2+0.9,Math.min(TW/2-0.9,puck.x)) : 0;
      const tz = puck.z<0 ? Math.max(-TH/2+0.9,Math.min(-0.8,puck.z-0.5)) : -TH*.35;
      bot.vx=(tx-bot.x)*0.1; bot.vz=(tz-bot.z)*0.1; bot.x+=bot.vx; bot.z+=bot.vz;
      puck.x+=puck.vx; puck.z+=puck.vz; puck.vx*=0.993; puck.vz*=0.993;
      if(puck.x<-TW/2+0.55){ puck.x=-TW/2+0.55; puck.vx*=-0.92; sfx.hit(); }
      if(puck.x>TW/2-0.55){ puck.x=TW/2-0.55; puck.vx*=-0.92; sfx.hit(); }
      if(puck.z<-TH/2+0.5){
        if(Math.abs(puck.x)<GW/2){ sMe++; sfx.goal(); puck={x:0,z:0,vx:(Math.random()-.5)*.08,vz:0.12}; if(sMe>=7){winner="me";sfx.win();} updHud(); }
        else { puck.z=-TH/2+0.5; puck.vz*=-0.92; sfx.hit(); }
      }
      if(puck.z>TH/2-0.5){
        if(Math.abs(puck.x)<GW/2){ sBot++; sfx.lose(); puck={x:0,z:0,vx:(Math.random()-.5)*.08,vz:-0.12}; if(sBot>=7)winner="bot"; updHud(); }
        else { puck.z=TH/2-0.5; puck.vz*=-0.92; sfx.hit(); }
      }
      hitPad(me); hitPad(bot);
      me.vx*=0.6; me.vz*=0.6;
    }
    puckMesh.position.set(puck.x,0.11,puck.z);
    puckLight.position.set(puck.x,0.6,puck.z);
    meMesh.position.set(me.x,0.17,me.z);
    botMesh.position.set(bot.x,0.17,bot.z);
    renderer.render(scene,camera);
    requestAnimationFrame(loop);
  }
  updHud(); loop();
}
`;
