export interface BilliardsHtmlOpts {
  mode: "bot" | "online";
  isHost?: boolean;
  hostName?: string;
  guestName?: string;
  winnerPayout?: number;
  initialState?: any;
}

const BILLIARDS_HTML_TEMPLATE = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"/>
<title>بلياردو SHAHINAZ VIP 8-Ball</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
  html,body{height:100%;width:100%;overflow:hidden;background:#050811;color:#fff;font-family:system-ui,-apple-system,"Noto Sans Arabic","Cairo",Tahoma,sans-serif;touch-action:none}
  .app{display:flex;flex-direction:column;height:100%;width:100%;padding:calc(6px + env(safe-area-inset-top)) 6px calc(6px + env(safe-area-inset-bottom));background:radial-gradient(circle at 50% 28%,#141e33 0%,#050811 78%)}

  /* Top VIP Scoreboard */
  .topBar{display:flex;align-items:center;justify-content:space-between;gap:5px;padding-bottom:6px;flex-shrink:0}
  .pCard{flex:1;min-width:0;background:rgba(15,23,42,.88);border:1.5px solid rgba(148,163,184,.25);border-radius:12px;padding:4px 7px;display:flex;flex-direction:column;gap:3px;transition:border-color .2s,box-shadow .2s}
  .pCard.active{border-color:#F5C451;box-shadow:0 0 12px rgba(245,196,81,.38);background:rgba(30,24,10,.92)}
  .pRow{display:flex;align-items:center;justify-content:space-between;gap:4px}
  .pName{font-size:11px;font-weight:900;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pGrp{font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:999px;background:rgba(255,255,255,.08);color:#fde68a;flex-shrink:0}
  .tray{display:flex;align-items:center;gap:2.5px;min-height:13px;overflow:hidden}
  .miniBall{width:11px;height:11px;border-radius:50%;border:1px solid rgba(255,255,255,.55);display:inline-flex;align-items:center;justify-content:center;font-size:6.5px;font-weight:900;color:#0f172a;flex-shrink:0;box-shadow:inset -1px -1px 2px rgba(0,0,0,.45)}
  .miniBall.ghost{opacity:.18;border-style:dashed}

  .ctrlCluster{display:flex;flex-direction:column;align-items:center;gap:4px;flex-shrink:0}
  .ctrlBtns{display:flex;gap:4px;align-items:center}
  .icoBtn{height:28px;min-width:28px;padding:0 7px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(15,23,42,.9);color:#f8fafc;font-size:12px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
  .icoBtn.exit{border-color:rgba(239,68,68,.55);background:rgba(127,29,29,.65);color:#fecaca}
  .potTag{font-size:9.5px;font-weight:900;color:#34d399;background:rgba(6,78,59,.55);border:1px solid rgba(52,211,153,.4);border-radius:999px;padding:1px 7px;white-space:nowrap}

  /* Main Arena Row (Table Canvas + Side Cue Power Gauge) */
  .arenaRow{flex:1;min-height:0;display:flex;align-items:stretch;gap:6px;position:relative;direction:ltr}
  .tableWrap{flex:1;min-width:0;min-height:0;display:flex;align-items:center;justify-content:center;position:relative}
  canvas#poolCanvas{display:block;max-width:100%;max-height:100%;border-radius:16px;box-shadow:0 18px 46px rgba(0,0,0,.85);touch-action:none}

  /* Side Power Pull Gauge & Spin/Fine Controls */
  .sideRail{width:48px;flex-shrink:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:4px 0;gap:6px;direction:rtl}
  .spinBtn{width:42px;height:42px;border-radius:50%;border:2px solid #F5C451;background:radial-gradient(circle at 35% 30%,#ffffff,#e2e8f0 68%,#94a3b8);position:relative;box-shadow:0 4px 12px rgba(0,0,0,.6);cursor:pointer;flex-shrink:0}
  .spinBtnDot{width:10px;height:10px;border-radius:50%;background:#dc2626;border:1.5px solid #fff;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
  .nudgeCol{display:flex;gap:3px}
  .nudgeBtn{width:20px;height:24px;border-radius:6px;border:1px solid rgba(255,255,255,.22);background:rgba(15,23,42,.92);color:#fde68a;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;cursor:pointer}
  .nudgeBtn:active{transform:scale(.9)}

  .powerWrap{flex:1;min-height:150px;width:42px;background:rgba(9,14,26,.92);border:1.5px solid rgba(245,196,81,.4);border-radius:21px;padding:6px 4px;display:flex;flex-direction:column;align-items:center;position:relative;touch-action:none;box-shadow:inset 0 0 14px rgba(0,0,0,.75)}
  .powerPct{font-size:9.5px;font-weight:900;color:#fde68a;margin-bottom:3px;min-height:13px}
  .powerTrack{flex:1;width:14px;border-radius:9px;background:#0f172a;border:1px solid rgba(255,255,255,.14);position:relative;overflow:hidden}
  .powerFill{position:absolute;left:0;right:0;top:0;height:0%;background:linear-gradient(180deg,#22c55e,#eab308,#ef4444);border-radius:9px}
  .cueThumb{position:absolute;left:50%;top:22px;transform:translateX(-50%);width:32px;height:44px;border-radius:10px;background:linear-gradient(90deg,#78350f,#d97706,#92400e);border:2px solid #fde68a;box-shadow:0 4px 12px rgba(0,0,0,.7);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;pointer-events:none}
  .cueThumb span{display:block;width:16px;height:2.5px;border-radius:2px;background:#fef3c7}
  .powerWrap.disabled{opacity:.38}

  /* Spin Popover */
  .spinPop{position:absolute;right:56px;top:6px;width:168px;background:rgba(15,23,42,.97);border:2px solid #F5C451;border-radius:16px;padding:10px;z-index:30;display:none;flex-direction:column;align-items:center;gap:8px;box-shadow:0 14px 36px rgba(0,0,0,.8);direction:rtl}
  .spinPop.open{display:flex}
  .spinPad{width:108px;height:108px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffffff,#e2e8f0 70%,#94a3b8);border:2px solid #475569;position:relative;touch-action:none;box-shadow:inset -6px -6px 14px rgba(0,0,0,.25)}
  .spinPadCrossH{position:absolute;left:8px;right:8px;top:50%;height:1px;background:rgba(15,23,42,.2)}
  .spinPadCrossV{position:absolute;top:8px;bottom:8px;left:50%;width:1px;background:rgba(15,23,42,.2)}
  .spinPadTarget{width:18px;height:18px;border-radius:50%;background:#dc2626;border:2.5px solid #fff;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);box-shadow:0 2px 6px rgba(0,0,0,.5);pointer-events:none}
  .spinReset{padding:4px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.1);color:#fff;font-size:11px;font-weight:800;cursor:pointer}

  /* Floating Callout & Bottom Bar */
  .callout{position:absolute;top:14px;left:50%;transform:translateX(-50%);background:linear-gradient(135deg,rgba(245,196,81,.96),rgba(217,119,6,.96));color:#090b10;padding:5px 14px;border-radius:999px;font-size:12px;font-weight:900;box-shadow:0 6px 18px rgba(0,0,0,.55);z-index:20;display:none;white-space:nowrap}
  .botBar{flex-shrink:0;padding-top:5px;display:flex;flex-direction:column;gap:4px}
  .statusLine{display:flex;align-items:center;justify-content:space-between;gap:6px;background:rgba(15,23,42,.9);border:1px solid rgba(245,196,81,.26);border-radius:11px;padding:5px 10px}
  .statusText{font-size:11.5px;font-weight:900;color:#fde68a;flex:1;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .chatToggle{padding:3px 9px;border-radius:999px;border:1px solid rgba(56,189,248,.45);background:rgba(56,189,248,.16);color:#bae6fd;font-size:10.5px;font-weight:900;cursor:pointer;flex-shrink:0}
  .placeConfirmBtn{padding:4px 10px;border-radius:999px;border:none;background:linear-gradient(135deg,#34d399,#059669);color:#042f2e;font-size:10.5px;font-weight:900;cursor:pointer;display:none;flex-shrink:0}

  .chatDrawer{display:none;flex-direction:column;gap:4px;background:rgba(15,23,42,.95);border:1px solid rgba(245,196,81,.3);border-radius:12px;padding:6px 8px}
  .chatDrawer.open{display:flex}
  .chatLog{max-height:54px;overflow-y:auto;display:flex;flex-direction:column;gap:3px;font-size:11px}
  .cMsg{padding:2px 8px;border-radius:8px;max-width:85%}
  .cMsg.me{align-self:flex-start;background:rgba(245,196,81,.2);color:#fde68a}
  .cMsg.opp{align-self:flex-end;background:rgba(56,189,248,.18);color:#bae6fd}
  .qRow{display:flex;gap:5px;overflow-x:auto}
  .qChip{padding:3px 8px;border-radius:999px;border:1px solid rgba(245,196,81,.35);background:rgba(245,196,81,.12);color:#fde68a;font-size:10.5px;font-weight:800;white-space:nowrap;cursor:pointer}
  .cInputRow{display:flex;gap:5px}
  .cInput{flex:1;background:#070b16;border:1px solid rgba(255,255,255,.18);border-radius:999px;color:#fff;padding:5px 10px;font-size:11.5px;outline:none}
  .cSend{padding:0 12px;border-radius:999px;border:none;background:#F5C451;color:#111;font-weight:900;font-size:11.5px;cursor:pointer}

  /* End Match Overlay (Bot Mode) */
  .winBanner{display:none;position:absolute;inset:0;background:rgba(4,7,16,.76);align-items:center;justify-content:center;z-index:40;padding:18px}
  .winBanner.open{display:flex}
  .winCard{width:100%;max-width:300px;background:linear-gradient(180deg,#1e293b,#0f172a);border:2px solid #F5C451;border-radius:20px;padding:18px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.85)}
  .winCard h2{font-size:20px;font-weight:900;color:#fde68a;margin-bottom:6px}
  .winCard p{font-size:12.5px;color:#cbd5e1;margin-bottom:14px}
  .winBtn{width:100%;padding:11px;border-radius:13px;border:none;background:linear-gradient(135deg,#F5C451,#D97706);color:#0f172a;font-size:14px;font-weight:900;cursor:pointer}
</style>
</head>
<body>
<div class="app">
  <div class="topBar">
    <div class="pCard" id="hostCard">
      <div class="pRow">
        <span class="pName" id="hostNameEl">اللاعب 1</span>
        <span class="pGrp" id="hostGrpEl">مفتوحة</span>
      </div>
      <div class="tray" id="hostTray"></div>
    </div>

    <div class="ctrlCluster">
      <div class="ctrlBtns">
        <button class="icoBtn exit" id="btnExit" title="خروج">✕</button>
        <button class="icoBtn" id="btnMute" title="الصوت">🔊</button>
        <button class="icoBtn" id="btnTheme" title="لون الطاولة">🎨</button>
        <button class="icoBtn" id="btnRestart" title="إعادة" style="display:none">🔄</button>
      </div>
      <div class="potTag" id="potTag">🎱 8-BALL VIP</div>
    </div>

    <div class="pCard" id="guestCard">
      <div class="pRow">
        <span class="pName" id="guestNameEl">اللاعب 2</span>
        <span class="pGrp" id="guestGrpEl">مفتوحة</span>
      </div>
      <div class="tray" id="guestTray"></div>
    </div>
  </div>

  <div class="arenaRow">
    <div class="tableWrap">
      <canvas id="poolCanvas"></canvas>
      <div class="callout" id="calloutEl"></div>

      <div class="winBanner" id="winBanner">
        <div class="winCard">
          <h2 id="winTitle">🏆 فوز ملكي!</h2>
          <p id="winSub">أُسقطت الكرة السوداء #8 بنجاح</p>
          <button class="winBtn" id="btnPlayAgain">🔄 مباراة جديدة</button>
        </div>
      </div>
    </div>

    <div class="sideRail">
      <button class="spinBtn" id="btnSpin" aria-label="نقطة الضرب والسبين">
        <span class="spinBtnDot" id="spinBtnDot"></span>
      </button>
      <div class="nudgeCol">
        <button class="nudgeBtn" id="btnNudgeL" title="توجيه دقيق يسار">◀</button>
        <button class="nudgeBtn" id="btnNudgeR" title="توجيه دقيق يمين">▶</button>
      </div>
      <div class="powerWrap" id="powerWrap" aria-label="مؤشر قوة الضربة">
        <div class="powerPct" id="powerPct">اسحب</div>
        <div class="powerTrack"><div class="powerFill" id="powerFill"></div></div>
        <div class="cueThumb" id="cueThumb"><span></span><span></span><span></span></div>
      </div>
    </div>

    <div class="spinPop" id="spinPop">
      <div style="font-size:11.5px;font-weight:900;color:#fde68a">تأثير الكرة (Spin / English)</div>
      <div class="spinPad" id="spinPad">
        <div class="spinPadCrossH"></div>
        <div class="spinPadCrossV"></div>
        <div class="spinPadTarget" id="spinPadTarget"></div>
      </div>
      <div style="font-size:10px;color:#94a3b8" id="spinLabel">ضربة وسط متوازنة</div>
      <button class="spinReset" id="spinResetBtn">إعادة للمركز</button>
    </div>
  </div>

  <div class="botBar">
    <div class="statusLine">
      <span class="statusText" id="statusText">🎱 الكرة جاهزة للكسر! وجّه العصا واسحب القوة</span>
      <button class="placeConfirmBtn" id="btnConfirmCue">تموضع ✓</button>
      <button class="chatToggle" id="btnChatToggle">💬 دردشة</button>
    </div>
    <div class="chatDrawer" id="chatDrawer">
      <div class="chatLog" id="chatLog"></div>
      <div class="qRow">
        <button class="qChip" data-q="هلا 👋">هلا 👋</button>
        <button class="qChip" data-q="كسر ناري 💥">كسر ناري 💥</button>
        <button class="qChip" data-q="ضربة عالمية 🔥">ضربة عالمية 🔥</button>
        <button class="qChip" data-q="حظ موفق 🎱">حظ موفق 🎱</button>
        <button class="qChip" data-q="أحسنت 👏">أحسنت 👏</button>
      </div>
      <div class="cInputRow">
        <button class="cSend" id="btnChatSend">إرسال</button>
        <input class="cInput" id="chatInput" placeholder="اكتب رسالة سريعة..."/>
      </div>
    </div>
  </div>
</div>

<script>
(function(){
  "use strict";
  var CFG = __BILLIARDS_CONFIG__;
  var TABLE_W = 480;
  var TABLE_H = 900;
  var RAIL = 52;
  var LOG_W = TABLE_W + RAIL * 2;
  var LOG_H = TABLE_H + RAIL * 2;
  var BALL_R = 15.5;
  var MAX_SHOT_SPEED = 1480;
  var DT = 1 / 240;

  var POCKETS = [
    { x: 8, y: 8, r: 28 },
    { x: TABLE_W - 8, y: 8, r: 28 },
    { x: -3, y: TABLE_H / 2, r: 27 },
    { x: TABLE_W + 3, y: TABLE_H / 2, r: 27 },
    { x: 8, y: TABLE_H - 8, r: 28 },
    { x: TABLE_W - 8, y: TABLE_H - 8, r: 28 }
  ];

  var JAW_KNUCKLES = [
    { x: 42, y: 0, r: 4.5 }, { x: 0, y: 42, r: 4.5 },
    { x: TABLE_W - 42, y: 0, r: 4.5 }, { x: TABLE_W, y: 42, r: 4.5 },
    { x: 0, y: TABLE_H / 2 - 26, r: 4.5 }, { x: 0, y: TABLE_H / 2 + 26, r: 4.5 },
    { x: TABLE_W, y: TABLE_H / 2 - 26, r: 4.5 }, { x: TABLE_W, y: TABLE_H / 2 + 26, r: 4.5 },
    { x: 42, y: TABLE_H, r: 4.5 }, { x: 0, y: TABLE_H - 42, r: 4.5 },
    { x: TABLE_W - 42, y: TABLE_H, r: 4.5 }, { x: TABLE_W, y: TABLE_H - 42, r: 4.5 }
  ];

  var BALL_COLORS = {
    0: "#fbf9f1",
    1: "#facc15", 2: "#2563eb", 3: "#dc2626", 4: "#7c3aed", 5: "#f97316", 6: "#16a34a", 7: "#991b1b",
    8: "#14161e",
    9: "#facc15", 10: "#2563eb", 11: "#dc2626", 12: "#7c3aed", 13: "#f97316", 14: "#16a34a", 15: "#991b1b"
  };

  var THEMES = [
    { name: "emerald", feltLight: "#128a66", feltMid: "#0a6147", feltDark: "#043828", cushion: "#074b37", wood1: "#6a2e13", wood2: "#3b1707", gold: "#f5c451" },
    { name: "sapphire", feltLight: "#1b6db0", feltMid: "#0e4b7d", feltDark: "#062745", cushion: "#0a3961", wood1: "#4a2a18", wood2: "#24130a", gold: "#93c5fd" },
    { name: "burgundy", feltLight: "#9b1f3f", feltMid: "#6c1028", feltDark: "#3b0514", cushion: "#530a1e", wood1: "#3d1c16", wood2: "#1b0a08", gold: "#fde047" }
  ];

  var themeIdx = 0;
  var muted = false;
  var audioCtx = null;
  var lastBallSoundMs = 0;
  var lastRailSoundMs = 0;

  function postRN(obj) {
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      try { window.ReactNativeWebView.postMessage(JSON.stringify(obj)); } catch (e) {}
    }
  }

  function vibe(ms) {
    try { if (!muted && navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
  }

  function unlockAudio() {
    if (muted) return null;
    try {
      if (!audioCtx) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audioCtx = new Ctx();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    } catch (e) {
      return null;
    }
  }

  function playNoise(duration, filterType, freq, q, gainVal, startTimeOffset) {
    var ctx = unlockAudio();
    if (!ctx) return;
    var now = ctx.currentTime + (startTimeOffset || 0);
    var len = Math.max(64, Math.floor(ctx.sampleRate * duration));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var ch = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
    }
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, now);
    flt.Q.setValueAtTime(q || 1, now);
    var g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + duration);
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(now);
  }

  var SFX = {
    strike: function(power) {
      if (muted) return;
      var ctx = unlockAudio(); if (!ctx) return;
      var now = ctx.currentTime;
      var amp = Math.min(0.6, 0.2 + power * 0.42);
      // Warm maple cue shaft thump + leather tip snap
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(210 + power * 90, now);
      o.frequency.exponentialRampToValueAtTime(68, now + 0.065);
      g.gain.setValueAtTime(amp, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      o.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.075);

      var o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o2.type = "sine";
      o2.frequency.setValueAtTime(2350 + power * 700, now);
      o2.frequency.exponentialRampToValueAtTime(1100, now + 0.025);
      g2.gain.setValueAtTime(amp * 0.45, now);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
      o2.connect(g2); g2.connect(ctx.destination);
      o2.start(now); o2.stop(now + 0.03);

      playNoise(0.025, "bandpass", 2800, 1.4, amp * 0.28, 0);
      vibe(Math.round(12 + power * 24));
    },
    ballHit: function(relSpeed) {
      if (muted) return;
      var t = performance.now();
      if (t - lastBallSoundMs < 14) return;
      lastBallSoundMs = t;
      var ctx = unlockAudio(); if (!ctx) return;
      var now = ctx.currentTime;
      var norm = Math.max(0.06, Math.min(1, relSpeed / 820));
      var vol = Math.pow(norm, 0.72) * 0.55;

      // Phenolic resin dual partials (Aramith ceramic clack)
      var o1 = ctx.createOscillator(), g1 = ctx.createGain();
      o1.type = "sine";
      o1.frequency.setValueAtTime(2580 + norm * 380, now);
      g1.gain.setValueAtTime(vol, now);
      g1.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);
      o1.connect(g1); g1.connect(ctx.destination);
      o1.start(now); o1.stop(now + 0.035);

      var o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o2.type = "triangle";
      o2.frequency.setValueAtTime(4650 + norm * 520, now);
      g2.gain.setValueAtTime(vol * 0.48, now);
      g2.gain.exponentialRampToValueAtTime(0.0008, now + 0.022);
      o2.connect(g2); g2.connect(ctx.destination);
      o2.start(now); o2.stop(now + 0.025);

      playNoise(0.014, "highpass", 3100, 1, vol * 0.42, 0);
      if (norm > 0.45) vibe(10);
    },
    railHit: function(spd) {
      if (muted) return;
      var t = performance.now();
      if (t - lastRailSoundMs < 24) return;
      lastRailSoundMs = t;
      var ctx = unlockAudio(); if (!ctx) return;
      var now = ctx.currentTime;
      var norm = Math.max(0.08, Math.min(1, spd / 720));
      var vol = norm * 0.36;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(118 + norm * 35, now);
      o.frequency.exponentialRampToValueAtTime(48, now + 0.075);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      o.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.085);
      playNoise(0.05, "lowpass", 360, 1.2, vol * 0.4, 0);
    },
    pocket: function() {
      if (muted) return;
      var ctx = unlockAudio(); if (!ctx) return;
      var now = ctx.currentTime;
      // 1. Leather jaw thud
      playNoise(0.06, "bandpass", 320, 1.4, 0.35, 0);
      // 2. Deep drop thump
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(135, now + 0.03);
      o.frequency.exponentialRampToValueAtTime(52, now + 0.14);
      g.gain.setValueAtTime(0.32, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      o.connect(g); g.connect(ctx.destination);
      o.start(now + 0.03); o.stop(now + 0.17);
      // 3. Distant return rail tap
      var o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o2.type = "sine";
      o2.frequency.setValueAtTime(1520, now + 0.17);
      g2.gain.setValueAtTime(0.14, now + 0.17);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      o2.connect(g2); g2.connect(ctx.destination);
      o2.start(now + 0.17); o2.stop(now + 0.21);
      vibe(26);
    },
    chalk: function() {
      if (muted) return;
      playNoise(0.075, "highpass", 4200, 1.8, 0.09, 0);
    },
    foul: function() {
      if (muted) return;
      var ctx = unlockAudio(); if (!ctx) return;
      var now = ctx.currentTime;
      [210, 155].forEach(function(freq, idx) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(freq, now + idx * 0.11);
        g.gain.setValueAtTime(0.16, now + idx * 0.11);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.13);
        o.connect(g); g.connect(ctx.destination);
        o.start(now + idx * 0.11); o.stop(now + idx * 0.11 + 0.14);
      });
      vibe([45, 35, 45]);
    },
    win: function() {
      if (muted) return;
      var ctx = unlockAudio(); if (!ctx) return;
      var now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach(function(f, idx) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(f, now + idx * 0.09);
        g.gain.setValueAtTime(0.24, now + idx * 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.38);
        o.connect(g); g.connect(ctx.destination);
        o.start(now + idx * 0.09); o.stop(now + idx * 0.09 + 0.4);
      });
      vibe([40, 40, 90]);
    },
    lose: function() {
      if (muted) return;
      var ctx = unlockAudio(); if (!ctx) return;
      var now = ctx.currentTime;
      [340, 270, 210].forEach(function(f, idx) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(f, now + idx * 0.12);
        g.gain.setValueAtTime(0.14, now + idx * 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.2);
        o.connect(g); g.connect(ctx.destination);
        o.start(now + idx * 0.12); o.stop(now + idx * 0.12 + 0.22);
      });
      vibe(80);
    },
    chat: function() {
      if (muted) return;
      var ctx = unlockAudio(); if (!ctx) return;
      var now = ctx.currentTime;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(860, now);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      o.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.1);
    }
  };

  function makeInitialBalls() {
    var list = [{ id: 0, x: TABLE_W / 2, y: 690, vx: 0, vy: 0, pocketed: false, rx: 0, ry: 0 }];
    var rack = [[1], [10, 3], [4, 8, 11], [12, 5, 13, 6], [9, 14, 7, 15, 2]];
    var apexX = TABLE_W / 2, apexY = 265, dy = BALL_R * 1.77, dx = BALL_R * 2.04;
    for (var r = 0; r < rack.length; r++) {
      var row = rack[r];
      var sx = apexX - ((row.length - 1) * dx) / 2;
      for (var c = 0; c < row.length; c++) {
        list.push({
          id: row[c],
          x: sx + c * dx,
          y: apexY - r * dy,
          vx: 0, vy: 0, pocketed: false,
          rx: (row[c] * 1.7) % 6.28,
          ry: (row[c] * 0.9) % 6.28
        });
      }
    }
    return list;
  }

  // State
  var st = {
    balls: makeInitialBalls(),
    turn: "host",
    hostGroup: "",
    guestGroup: "",
    isBreak: true,
    ballInHand: false,
    shotSeq: 0,
    lastLog: "🎱 الكرة جاهزة للكسر! وجّه العصا واسحب القوة",
    chat: [],
    winner: null
  };

  var mySide = (CFG.mode === "online" && !CFG.isHost) ? "guest" : "host";
  var aimAngle = -Math.PI / 2;
  var pullPower = 0;
  var spinX = 0;
  var spinY = 0;
  var strikeLunge = 0;
  var isSimulating = false;
  var activeShotSpinX = 0;
  var activeShotSpinY = 0;
  var activeShotDirX = 0;
  var activeShotDirY = -1;
  var activeShotSpeed = 0;
  var cueFirstHitSpinDone = false;
  var firstHitId = null;
  var pocketedThisShot = [];
  var prevMyGroup = "";
  var prevMyRemaining = 7;
  var simStepCount = 0;
  var physicsAccum = 0;
  var pendingServerState = null;
  var waitingServerAck = false;
  var lastAppliedSeq = 0;
  var botThinking = false;
  var lastShotWasLocalOnline = false;

  var particles = [];
  var pocketAnims = [];
  var calloutTimer = null;

  function showCallout(text) {
    var el = document.getElementById("calloutEl");
    el.textContent = text;
    el.style.display = "block";
    clearTimeout(calloutTimer);
    calloutTimer = setTimeout(function() { el.style.display = "none"; }, 2200);
  }

  function isGroupBall(id, grp) {
    if (grp === "solids") return id >= 1 && id <= 7;
    if (grp === "stripes") return id >= 9 && id <= 15;
    return false;
  }

  function isMyTurn() {
    return !st.winner && st.turn === mySide;
  }

  function getMyGroup() {
    return mySide === "host" ? st.hostGroup : st.guestGroup;
  }

  function findSafeCueSpot(balls, prefX, prefY) {
    function cxClamp(v) { return Math.max(BALL_R + 6, Math.min(TABLE_W - BALL_R - 6, v)); }
    function cyClamp(v) { return Math.max(BALL_R + 6, Math.min(TABLE_H - BALL_R - 6, v)); }
    function okSpot(x, y) {
      for (var i = 0; i < balls.length; i++) {
        var b = balls[i];
        if (!b.pocketed && b.id !== 0 && Math.hypot(b.x - x, b.y - y) < BALL_R * 2.05) return false;
      }
      return true;
    }
    var tx = cxClamp(prefX), ty = cyClamp(prefY);
    if (okSpot(tx, ty)) return { x: tx, y: ty };
    for (var rad = 16; rad <= 220; rad += 16) {
      for (var a = 0; a < 12; a++) {
        var ang = (a / 12) * Math.PI * 2;
        var nx = cxClamp(tx + Math.cos(ang) * rad);
        var ny = cyClamp(ty + Math.sin(ang) * rad);
        if (okSpot(nx, ny)) return { x: nx, y: ny };
      }
    }
    return { x: TABLE_W / 2, y: 690 };
  }

  function isCuePlacementValid(x, y) {
    if (x < BALL_R + 4 || x > TABLE_W - BALL_R - 4 || y < BALL_R + 4 || y > TABLE_H - BALL_R - 4) return false;
    for (var i = 0; i < st.balls.length; i++) {
      var b = st.balls[i];
      if (!b.pocketed && b.id !== 0 && Math.hypot(b.x - x, b.y - y) < BALL_R * 2.04) return false;
    }
    return true;
  }

  // Canvas Setup & Luxury Offscreen Table Builder
  var canvas = document.getElementById("poolCanvas");
  var ctx = canvas.getContext("2d");
  var dpr = Math.min(window.devicePixelRatio || 2, 2.5);
  canvas.width = Math.round(LOG_W * dpr);
  canvas.height = Math.round(LOG_H * dpr);

  var tableBg = document.createElement("canvas");
  tableBg.width = Math.round(LOG_W * dpr);
  tableBg.height = Math.round(LOG_H * dpr);

  function buildTableBg() {
    var t = THEMES[themeIdx];
    var bctx = tableBg.getContext("2d");
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.clearRect(0, 0, LOG_W, LOG_H);

    // 1. Rich Mahogany Hardwood Rails with rounded outer rim
    bctx.save();
    var woodGrad = bctx.createLinearGradient(0, 0, LOG_W, LOG_H);
    woodGrad.addColorStop(0, t.wood1);
    woodGrad.addColorStop(0.5, t.wood2);
    woodGrad.addColorStop(1, t.wood1);
    bctx.fillStyle = woodGrad;
    bctx.beginPath();
    bctx.roundRect(0, 0, LOG_W, LOG_H, 28);
    bctx.fill();

    // Subtle organic wood grain streaks
    bctx.clip();
    bctx.strokeStyle = "rgba(0,0,0,0.16)";
    bctx.lineWidth = 2;
    for (var gy = 10; gy < LOG_H; gy += 18) {
      bctx.beginPath();
      bctx.moveTo(0, gy);
      bctx.quadraticCurveTo(LOG_W * 0.5, gy + ((gy % 36 === 0) ? 7 : -7), LOG_W, gy);
      bctx.stroke();
    }
    bctx.restore();

    // Outer specular bezel
    bctx.strokeStyle = "rgba(255,255,255,0.22)";
    bctx.lineWidth = 2.5;
    bctx.beginPath();
    bctx.roundRect(2, 2, LOG_W - 4, LOG_H - 4, 26);
    bctx.stroke();

    // 2. Brushed Brass Corner & Side Pocket Plates
    function drawBrassPlate(x, y, w, h, rad) {
      var bg = bctx.createLinearGradient(x, y, x + w, y + h);
      bg.addColorStop(0, "#fef3c7");
      bg.addColorStop(0.45, t.gold);
      bg.addColorStop(1, "#78350f");
      bctx.fillStyle = bg;
      bctx.beginPath();
      bctx.roundRect(x, y, w, h, rad || 12);
      bctx.fill();
      bctx.strokeStyle = "rgba(0,0,0,0.45)";
      bctx.lineWidth = 1.5;
      bctx.stroke();
    }
    drawBrassPlate(4, 4, 68, 68, 22);
    drawBrassPlate(LOG_W - 72, 4, 68, 68, 22);
    drawBrassPlate(4, LOG_H - 72, 68, 68, 22);
    drawBrassPlate(LOG_W - 72, LOG_H - 72, 68, 68, 22);
    drawBrassPlate(2, RAIL + TABLE_H / 2 - 34, 42, 68, 12);
    drawBrassPlate(LOG_W - 44, RAIL + TABLE_H / 2 - 34, 42, 68, 12);

    // 3. Inlaid White/Gold Pearl Diamond Rail Sights (18 diamonds)
    function drawDiamond(dx, dy) {
      bctx.save();
      bctx.translate(dx, dy);
      bctx.rotate(Math.PI / 4);
      bctx.fillStyle = "#fef3c7";
      bctx.strokeStyle = "#92400e";
      bctx.lineWidth = 1.2;
      bctx.fillRect(-4, -4, 8, 8);
      bctx.strokeRect(-4, -4, 8, 8);
      bctx.restore();
    }
    for (var s = 1; s <= 3; s++) {
      var hx = RAIL + (TABLE_W / 4) * s;
      drawDiamond(hx, RAIL * 0.46);
      drawDiamond(hx, LOG_H - RAIL * 0.46);
      var vy1 = RAIL + (TABLE_H / 8) * s;
      var vy2 = RAIL + TABLE_H / 2 + (TABLE_H / 8) * s;
      drawDiamond(RAIL * 0.46, vy1);
      drawDiamond(LOG_W - RAIL * 0.46, vy1);
      drawDiamond(RAIL * 0.46, vy2);
      drawDiamond(LOG_W - RAIL * 0.46, vy2);
    }

    // 4. Championship Felt Playfield
    bctx.save();
    bctx.beginPath();
    bctx.roundRect(RAIL - 14, RAIL - 14, TABLE_W + 28, TABLE_H + 28, 14);
    bctx.clip();

    var feltGrad = bctx.createRadialGradient(
      RAIL + TABLE_W / 2, RAIL + TABLE_H * 0.46, 30,
      RAIL + TABLE_W / 2, RAIL + TABLE_H * 0.5, TABLE_H * 0.62
    );
    feltGrad.addColorStop(0, t.feltLight);
    feltGrad.addColorStop(0.58, t.feltMid);
    feltGrad.addColorStop(1, t.feltDark);
    bctx.fillStyle = feltGrad;
    bctx.fillRect(RAIL - 14, RAIL - 14, TABLE_W + 28, TABLE_H + 28);

    // Subtle woven cloth texture
    bctx.fillStyle = "rgba(255,255,255,0.025)";
    for (var n = 0; n < 1600; n++) {
      var nx = (n * 73) % LOG_W;
      var ny = (n * 197) % LOG_H;
      bctx.fillRect(nx, ny, 2, 2);
    }

    // Cushion Rubber Lip Borders
    bctx.fillStyle = t.cushion;
    // Top rail segments
    bctx.fillRect(RAIL + 42, RAIL - 14, TABLE_W - 84, 14);
    // Bottom rail segments
    bctx.fillRect(RAIL + 42, RAIL + TABLE_H, TABLE_W - 84, 14);
    // Left upper & lower rails
    bctx.fillRect(RAIL - 14, RAIL + 42, 14, TABLE_H / 2 - 68);
    bctx.fillRect(RAIL - 14, RAIL + TABLE_H / 2 + 26, 14, TABLE_H / 2 - 68);
    // Right upper & lower rails
    bctx.fillRect(RAIL + TABLE_W, RAIL + 42, 14, TABLE_H / 2 - 68);
    bctx.fillRect(RAIL + TABLE_W, RAIL + TABLE_H / 2 + 26, 14, TABLE_H / 2 - 68);

    // Cushion inner shadow onto felt
    var shTop = bctx.createLinearGradient(0, RAIL, 0, RAIL + 22);
    shTop.addColorStop(0, "rgba(0,0,0,0.42)");
    shTop.addColorStop(1, "rgba(0,0,0,0)");
    bctx.fillStyle = shTop;
    bctx.fillRect(RAIL, RAIL, TABLE_W, 22);

    var shBot = bctx.createLinearGradient(0, RAIL + TABLE_H - 22, 0, RAIL + TABLE_H);
    shBot.addColorStop(0, "rgba(0,0,0,0)");
    shBot.addColorStop(1, "rgba(0,0,0,0.42)");
    bctx.fillStyle = shBot;
    bctx.fillRect(RAIL, RAIL + TABLE_H - 22, TABLE_W, 22);

    var shL = bctx.createLinearGradient(RAIL, 0, RAIL + 20, 0);
    shL.addColorStop(0, "rgba(0,0,0,0.38)");
    shL.addColorStop(1, "rgba(0,0,0,0)");
    bctx.fillStyle = shL;
    bctx.fillRect(RAIL, RAIL, 20, TABLE_H);

    var shR = bctx.createLinearGradient(RAIL + TABLE_W - 20, 0, RAIL + TABLE_W, 0);
    shR.addColorStop(0, "rgba(0,0,0,0)");
    shR.addColorStop(1, "rgba(0,0,0,0.38)");
    bctx.fillStyle = shR;
    bctx.fillRect(RAIL + TABLE_W - 20, RAIL, 20, TABLE_H);

    // Head string baulk line + D arc + spot marks
    bctx.strokeStyle = "rgba(255,255,255,0.2)";
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.moveTo(RAIL, RAIL + 690);
    bctx.lineTo(RAIL + TABLE_W, RAIL + 690);
    bctx.stroke();
    bctx.beginPath();
    bctx.arc(RAIL + TABLE_W / 2, RAIL + 690, 72, 0, Math.PI, false);
    bctx.stroke();

    // Foot spot & head spot
    bctx.fillStyle = "rgba(255,255,255,0.35)";
    bctx.beginPath(); bctx.arc(RAIL + TABLE_W / 2, RAIL + 265, 4, 0, Math.PI * 2); bctx.fill();
    bctx.beginPath(); bctx.arc(RAIL + TABLE_W / 2, RAIL + 690, 4, 0, Math.PI * 2); bctx.fill();

    // Golden Crown Center Watermark
    bctx.save();
    bctx.translate(RAIL + TABLE_W / 2, RAIL + TABLE_H * 0.5);
    bctx.strokeStyle = "rgba(245,196,81,0.16)";
    bctx.lineWidth = 2;
    bctx.beginPath(); bctx.arc(0, 0, 56, 0, Math.PI * 2); bctx.stroke();
    bctx.fillStyle = "rgba(245,196,81,0.16)";
    bctx.font = "900 18px sans-serif";
    bctx.textAlign = "center";
    bctx.textBaseline = "middle";
    bctx.fillText("SHAHINAZ", 0, -8);
    bctx.font = "800 12px sans-serif";
    bctx.fillText("8-BALL VIP", 0, 12);
    bctx.restore();

    bctx.restore();

    // 5. Six Deep Recessed Leather Pockets
    POCKETS.forEach(function(p) {
      var px = RAIL + p.x;
      var py = RAIL + p.y;
      var pr = p.r;

      var rim = bctx.createRadialGradient(px, py, pr * 0.5, px, py, pr * 1.18);
      rim.addColorStop(0, "#020306");
      rim.addColorStop(0.75, "#1a110d");
      rim.addColorStop(1, "rgba(0,0,0,0)");
      bctx.fillStyle = rim;
      bctx.beginPath();
      bctx.arc(px, py, pr * 1.16, 0, Math.PI * 2);
      bctx.fill();

      var hole = bctx.createRadialGradient(px - 3, py - 3, 2, px, py, pr * 0.92);
      hole.addColorStop(0, "#000000");
      hole.addColorStop(0.85, "#080b12");
      hole.addColorStop(1, "#2a1b14");
      bctx.fillStyle = hole;
      bctx.beginPath();
      bctx.arc(px, py, pr * 0.92, 0, Math.PI * 2);
      bctx.fill();
    });
  }
  buildTableBg();

  function drawBall(x, y, id, rx, ry, alpha, scale) {
    var bx = RAIL + x;
    var by = RAIL + y;
    var r = BALL_R * (scale || 1);
    ctx.save();
    if (alpha !== undefined && alpha < 1) ctx.globalAlpha = alpha;

    // Ground cast shadow
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.beginPath();
    ctx.ellipse(bx + r * 0.24, by + r * 0.3, r * 0.98, r * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sphere clip
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.clip();

    var col = BALL_COLORS[id] || "#ffffff";
    var isStripe = id >= 9;

    if (isStripe) {
      // Cream white base + colored rotating stripe band
      ctx.fillStyle = "#faf7ec";
      ctx.fillRect(bx - r, by - r, r * 2, r * 2);
      var bandOffset = Math.sin(ry) * r * 0.42;
      ctx.fillStyle = col;
      ctx.fillRect(bx - r - 2, by - r * 0.56 + bandOffset, r * 2 + 4, r * 1.12);
    } else {
      ctx.fillStyle = col;
      ctx.fillRect(bx - r, by - r, r * 2, r * 2);
    }

    // Projection for medallion / cue red dot
    var pxOff = Math.sin(rx) * r * 0.44;
    var pyOff = Math.sin(ry) * r * 0.38;

    if (id === 0) {
      // Cue ball pro red trainer dot
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.arc(bx + pxOff, by + pyOff, r * 0.19, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // White medallion circle + ball number
      ctx.fillStyle = "#fcfaf2";
      ctx.beginPath();
      ctx.arc(bx + pxOff, by + pyOff, r * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.font = "900 " + Math.round(r * 0.66) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(id), bx + pxOff, by + pyOff + 0.6);
    }

    // 3D Sphere shading vignette
    var shade = ctx.createRadialGradient(bx - r * 0.36, by - r * 0.36, r * 0.1, bx, by, r * 1.04);
    shade.addColorStop(0, "rgba(255,255,255,0.22)");
    shade.addColorStop(0.55, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.48)");
    ctx.fillStyle = shade;
    ctx.fillRect(bx - r, by - r, r * 2, r * 2);

    // Crisp glossy double highlight
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.beginPath();
    ctx.ellipse(bx - r * 0.34, by - r * 0.36, r * 0.25, r * 0.14, -0.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Exact circle-sweep raycast for Laser Sight & Ghost Ball
  function raycastAim(cx, cy, ang) {
    var dx = Math.cos(ang), dy = Math.sin(ang);
    var bestT = 1400;
    var hitBall = null;

    // Wall bounds
    if (dx > 1e-6) bestT = Math.min(bestT, (TABLE_W - BALL_R - cx) / dx);
    else if (dx < -1e-6) bestT = Math.min(bestT, (BALL_R - cx) / dx);
    if (dy > 1e-6) bestT = Math.min(bestT, (TABLE_H - BALL_R - cy) / dy);
    else if (dy < -1e-6) bestT = Math.min(bestT, (BALL_R - cy) / dy);

    var radSum = BALL_R * 2;
    var radSq = radSum * radSum;
    for (var i = 0; i < st.balls.length; i++) {
      var b = st.balls[i];
      if (b.pocketed || b.id === 0) continue;
      var ox = cx - b.x, oy = cy - b.y;
      var proj = ox * dx + oy * dy;
      var cVal = ox * ox + oy * oy - radSq;
      var disc = proj * proj - cVal;
      if (disc < 0) continue;
      var tHit = -proj - Math.sqrt(disc);
      if (tHit > 0 && tHit < bestT) {
        bestT = tHit;
        hitBall = b;
      }
    }
    return {
      tx: cx + dx * bestT,
      ty: cy + dy * bestT,
      dx: dx, dy: dy,
      hitBall: hitBall
    };
  }

  function isTargetLegal(ballId) {
    if (st.isBreak) return true;
    var grp = getMyGroup();
    if (!grp) {
      if (ballId === 8) {
        for (var i = 0; i < st.balls.length; i++) {
          if (!st.balls[i].pocketed && st.balls[i].id !== 0 && st.balls[i].id !== 8) return false;
        }
      }
      return true;
    }
    var myLeft = 0;
    for (var j = 0; j < st.balls.length; j++) {
      if (!st.balls[j].pocketed && isGroupBall(st.balls[j].id, grp)) myLeft++;
    }
    return myLeft > 0 ? isGroupBall(ballId, grp) : ballId === 8;
  }

  function drawAimAndCue(cue) {
    if (st.winner || isSimulating || !isMyTurn() || botThinking) return;

    if (st.ballInHand) {
      var validSpot = isCuePlacementValid(cue.x, cue.y);
      ctx.save();
      ctx.strokeStyle = validSpot ? "#fde047" : "#ef4444";
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(RAIL + cue.x, RAIL + cue.y, BALL_R + 7 + Math.sin(Date.now() / 140) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    var ray = raycastAim(cue.x, cue.y, aimAngle);
    var legal = !ray.hitBall || isTargetLegal(ray.hitBall.id);
    var gx = RAIL + ray.tx, gy = RAIL + ray.ty;
    var cx = RAIL + cue.x, cy = RAIL + cue.y;

    ctx.save();
    // Dotted aim laser
    ctx.strokeStyle = legal ? "rgba(255,255,255,0.78)" : "rgba(239,68,68,0.85)";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(gx, gy);
    ctx.stroke();

    // Ghost ball impact circle
    ctx.setLineDash([]);
    ctx.strokeStyle = legal ? "#fde68a" : "#ef4444";
    ctx.lineWidth = 2.2;
    ctx.fillStyle = legal ? "rgba(255,255,255,0.16)" : "rgba(239,68,68,0.22)";
    ctx.beginPath();
    ctx.arc(gx, gy, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (ray.hitBall && legal) {
      var nx = ray.hitBall.x - ray.tx;
      var ny = ray.hitBall.y - ray.ty;
      var len = Math.hypot(nx, ny) || 1;
      nx /= len; ny /= len;

      // Object ball predicted travel path
      var obx = RAIL + ray.hitBall.x, oby = RAIL + ray.hitBall.y;
      var objGrad = ctx.createLinearGradient(obx, oby, obx + nx * 135, oby + ny * 135);
      objGrad.addColorStop(0, "rgba(250,204,21,0.95)");
      objGrad.addColorStop(1, "rgba(250,204,21,0)");
      ctx.strokeStyle = objGrad;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(obx, oby);
      ctx.lineTo(obx + nx * 135, oby + ny * 135);
      ctx.stroke();

      // Cue ball tangent deflection preview adjusted slightly by topspin/draw
      var tanX = ray.dx - (ray.dx * nx + ray.dy * ny) * nx + ray.dx * spinY * 0.25;
      var tanY = ray.dy - (ray.dx * nx + ray.dy * ny) * ny + ray.dy * spinY * 0.25;
      var tanLen = Math.hypot(tanX, tanY) || 1;
      tanX /= tanLen; tanY /= tanLen;
      ctx.strokeStyle = "rgba(56,189,248,0.72)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + tanX * 72, gy + tanY * 72);
      ctx.stroke();
    } else if (!legal) {
      ctx.fillStyle = "#ef4444";
      ctx.font = "900 18px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("×", gx, gy);
    }

    // Luxury Tapered Cue Stick drawn behind cue ball
    var backOffset = BALL_R + 10 + pullPower * 84 - strikeLunge;
    var stickLen = 305;
    ctx.translate(cx, cy);
    ctx.rotate(aimAngle + Math.PI);

    // Cue shadow on cloth
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.moveTo(backOffset, 6);
    ctx.lineTo(backOffset + stickLen, 9);
    ctx.lineTo(backOffset + stickLen, 14);
    ctx.lineTo(backOffset, 9);
    ctx.closePath();
    ctx.fill();

    // Cobalt chalk tip
    ctx.fillStyle = "#2563eb";
    ctx.fillRect(backOffset, -3, 5, 6);
    // Ivory ferrule
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(backOffset + 5, -3.2, 8, 6.4);
    // Curly maple shaft tapering to ebony handle
    var shaftGrad = ctx.createLinearGradient(backOffset + 13, 0, backOffset + stickLen, 0);
    shaftGrad.addColorStop(0, "#fde68a");
    shaftGrad.addColorStop(0.54, "#d97706");
    shaftGrad.addColorStop(0.56, "#1e293b");
    shaftGrad.addColorStop(1, "#090d16");
    ctx.fillStyle = shaftGrad;
    ctx.beginPath();
    ctx.moveTo(backOffset + 13, -3.3);
    ctx.lineTo(backOffset + stickLen, -6.2);
    ctx.lineTo(backOffset + stickLen, 6.2);
    ctx.lineTo(backOffset + 13, 3.3);
    ctx.closePath();
    ctx.fill();

    // Gold decorative cue rings
    ctx.fillStyle = "#f5c451";
    ctx.fillRect(backOffset + 168, -4.9, 5, 9.8);
    ctx.fillRect(backOffset + stickLen - 16, -6.1, 4, 12.2);

    ctx.restore();
  }

  function spawnPocketBurst(px, py, color) {
    for (var i = 0; i < 20; i++) {
      var a = Math.random() * Math.PI * 2;
      var s = 1.4 + Math.random() * 4.4;
      particles.push({ x: RAIL + px, y: RAIL + py, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, col: color, r: 2.2 + Math.random() * 2.5 });
    }
  }

  function spawnChalkBurst(cx, cy, ang) {
    for (var i = 0; i < 10; i++) {
      var a = ang + Math.PI + (Math.random() - 0.5) * 1.1;
      var s = 1 + Math.random() * 2.8;
      particles.push({ x: RAIL + cx, y: RAIL + cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.75, col: "#38bdf8", r: 1.8 + Math.random() * 1.8 });
    }
  }

  function spawnConfetti() {
    var cols = ["#f5c451", "#38bdf8", "#34d399", "#ef4444", "#a855f7"];
    for (var i = 0; i < 65; i++) {
      particles.push({
        x: LOG_W / 2 + (Math.random() - 0.5) * 180,
        y: LOG_H * 0.4,
        vx: (Math.random() - 0.5) * 8,
        vy: -5 - Math.random() * 6,
        life: 1.6,
        col: cols[i % cols.length],
        r: 3.5 + Math.random() * 3
      });
    }
  }

  function fireShot(ang, pwr, sx, sy, bySide, skipLocalServerPost) {
    var cue = null;
    for (var i = 0; i < st.balls.length; i++) if (st.balls[i].id === 0) cue = st.balls[i];
    if (!cue || isSimulating) return;

    cue.pocketed = false;
    activeShotSpinX = sx;
    activeShotSpinY = sy;
    activeShotDirX = Math.cos(ang);
    activeShotDirY = Math.sin(ang);
    activeShotSpeed = pwr * MAX_SHOT_SPEED;
    cueFirstHitSpinDone = false;
    firstHitId = null;
    pocketedThisShot = [];
    simStepCount = 0;
    physicsAccum = 0;
    strikeLunge = 18;

    prevMyGroup = (bySide === "host") ? st.hostGroup : st.guestGroup;
    prevMyRemaining = 7;
    if (prevMyGroup) {
      prevMyRemaining = 0;
      for (var k = 0; k < st.balls.length; k++) {
        if (!st.balls[k].pocketed && isGroupBall(st.balls[k].id, prevMyGroup)) prevMyRemaining++;
      }
    }

    cue.vx = activeShotDirX * activeShotSpeed;
    cue.vy = activeShotDirY * activeShotSpeed;
    isSimulating = true;
    pullPower = 0;
    updatePowerThumb(0);

    SFX.strike(pwr);
    spawnChalkBurst(cue.x, cue.y, ang);

    if (CFG.mode === "online" && !skipLocalServerPost) {
      lastShotWasLocalOnline = true;
      waitingServerAck = true;
      postRN({
        type: "SHOOT",
        angle: ang,
        power: pwr,
        spinX: sx,
        spinY: sy,
        cueX: cue.x,
        cueY: cue.y
      });
    }
    syncHud();
  }

  function stepPhysicsSubtick() {
    simStepCount++;
    var moving = false;
    for (var i = 0; i < st.balls.length; i++) {
      var b = st.balls[i];
      if (b.pocketed) continue;
      var spd = Math.hypot(b.vx, b.vy);
      if (spd < 5.0) { b.vx = 0; b.vy = 0; continue; }
      moving = true;
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      b.rx += (b.vx * DT) / BALL_R;
      b.ry += (b.vy * DT) / BALL_R;

      var drag = spd > 180 ? Math.pow(0.46, DT) : Math.pow(0.22, DT);
      var nextSpd = Math.max(0, spd * drag - 92 * DT);
      if (nextSpd < 5.0) { b.vx = 0; b.vy = 0; }
      else { var s = nextSpd / spd; b.vx *= s; b.vy *= s; }
    }

    if (!moving && simStepCount > 4) {
      finishShotSimulation();
      return;
    }

    // Pocket check
    for (var i2 = 0; i2 < st.balls.length; i2++) {
      var b2 = st.balls[i2];
      if (b2.pocketed) continue;
      for (var p = 0; p < POCKETS.length; p++) {
        var pk = POCKETS[p];
        if (Math.hypot(b2.x - pk.x, b2.y - pk.y) < pk.r) {
          b2.pocketed = true;
          b2.vx = 0; b2.vy = 0;
          pocketedThisShot.push(b2.id);
          pocketAnims.push({ id: b2.id, x: b2.x, y: b2.y, tx: pk.x, ty: pk.y, t: 1, rx: b2.rx, ry: b2.ry });
          SFX.pocket();
          spawnPocketBurst(pk.x, pk.y, BALL_COLORS[b2.id] || "#F5C451");
          break;
        }
      }
    }

    // Cushion & pocket mouth knuckles
    for (var i3 = 0; i3 < st.balls.length; i3++) {
      var b3 = st.balls[i3];
      if (b3.pocketed) continue;
      var nearCornerTB = b3.y < 42 || b3.y > TABLE_H - 42;
      var nearCornerSide = b3.x < 42 || b3.x > TABLE_W - 42;
      var inCorner = nearCornerTB && nearCornerSide;
      var inSide = Math.abs(b3.y - TABLE_H / 2) < 26 && (b3.x < BALL_R + 6 || b3.x > TABLE_W - BALL_R - 6);

      if (!inCorner && !inSide) {
        if (b3.x < BALL_R) {
          b3.x = BALL_R;
          SFX.railHit(Math.abs(b3.vx));
          b3.vx = Math.abs(b3.vx) * 0.84;
          if (b3.id === 0) b3.vy += activeShotSpinX * Math.abs(b3.vx) * 0.14;
        } else if (b3.x > TABLE_W - BALL_R) {
          b3.x = TABLE_W - BALL_R;
          SFX.railHit(Math.abs(b3.vx));
          b3.vx = -Math.abs(b3.vx) * 0.84;
          if (b3.id === 0) b3.vy -= activeShotSpinX * Math.abs(b3.vx) * 0.14;
        }
        if (b3.y < BALL_R) {
          b3.y = BALL_R;
          SFX.railHit(Math.abs(b3.vy));
          b3.vy = Math.abs(b3.vy) * 0.84;
          if (b3.id === 0) b3.vx -= activeShotSpinX * Math.abs(b3.vy) * 0.14;
        } else if (b3.y > TABLE_H - BALL_R) {
          b3.y = TABLE_H - BALL_R;
          SFX.railHit(Math.abs(b3.vy));
          b3.vy = -Math.abs(b3.vy) * 0.84;
          if (b3.id === 0) b3.vx += activeShotSpinX * Math.abs(b3.vy) * 0.14;
        }
      } else {
        b3.x = Math.max(-10, Math.min(TABLE_W + 10, b3.x));
        b3.y = Math.max(-10, Math.min(TABLE_H + 10, b3.y));
      }

      for (var k = 0; k < JAW_KNUCKLES.length; k++) {
        var kn = JAW_KNUCKLES[k];
        var dx = b3.x - kn.x, dy = b3.y - kn.y;
        var dist = Math.hypot(dx, dy), minD = BALL_R + kn.r;
        if (dist < minD && dist > 1e-6) {
          var nx = dx / dist, ny = dy / dist;
          b3.x = kn.x + nx * minD;
          b3.y = kn.y + ny * minD;
          var vn = b3.vx * nx + b3.vy * ny;
          if (vn < 0) {
            SFX.railHit(-vn);
            b3.vx -= 1.82 * vn * nx;
            b3.vy -= 1.82 * vn * ny;
          }
        }
      }
    }

    // Ball-to-ball elastic collisions
    var minDist = BALL_R * 2;
    for (var aIdx = 0; aIdx < st.balls.length; aIdx++) {
      var ba = st.balls[aIdx];
      if (ba.pocketed) continue;
      for (var bIdx = aIdx + 1; bIdx < st.balls.length; bIdx++) {
        var bb = st.balls[bIdx];
        if (bb.pocketed) continue;
        var cdx = bb.x - ba.x, cdy = bb.y - ba.y;
        var cdist = Math.hypot(cdx, cdy);
        if (cdist < minDist && cdist > 1e-6) {
          var cnx = cdx / cdist, cny = cdy / cdist;
          var over = (minDist - cdist) * 0.502;
          ba.x -= cnx * over; ba.y -= cny * over;
          bb.x += cnx * over; bb.y += cny * over;
          if (firstHitId === null) {
            if (ba.id === 0) firstHitId = bb.id;
            else if (bb.id === 0) firstHitId = ba.id;
          }
          var rvx = bb.vx - ba.vx, rvy = bb.vy - ba.vy;
          var velN = rvx * cnx + rvy * cny;
          if (velN < 0) {
            SFX.ballHit(-velN);
            var imp = -(1 + 0.96) * velN * 0.5;
            ba.vx -= imp * cnx; ba.vy -= imp * cny;
            bb.vx += imp * cnx; bb.vy += imp * cny;
            if (!cueFirstHitSpinDone && (ba.id === 0 || bb.id === 0) && Math.abs(activeShotSpinY) > 0.05) {
              cueFirstHitSpinDone = true;
              var cRef = ba.id === 0 ? ba : bb;
              var boost = activeShotSpinY * Math.min(activeShotSpeed * 0.42, 420);
              cRef.vx += activeShotDirX * boost;
              cRef.vy += activeShotDirY * boost;
            }
          }
        }
      }
    }

    if (simStepCount >= 2400) {
      finishShotSimulation();
    }
  }

  function finishShotSimulation() {
    isSimulating = false;
    for (var i = 0; i < st.balls.length; i++) { st.balls[i].vx = 0; st.balls[i].vy = 0; }

    if (CFG.mode === "online") {
      if (pendingServerState) {
        commitAuthoritativeState(pendingServerState);
        pendingServerState = null;
      }
      syncHud();
      return;
    }

    // Bot mode 8-Ball rule resolution
    var shooter = st.turn;
    var opp = shooter === "host" ? "guest" : "host";
    var scratched = pocketedThisShot.indexOf(0) !== -1;
    var eightPotted = pocketedThisShot.indexOf(8) !== -1;
    var nonEightPots = pocketedThisShot.filter(function(id) { return id !== 0 && id !== 8; });

    var foul = false;
    if (!st.isBreak) {
      if (firstHitId === null) foul = true;
      else if (prevMyGroup !== "") {
        if (prevMyRemaining > 0 && !isGroupBall(firstHitId, prevMyGroup)) foul = true;
        else if (prevMyRemaining === 0 && firstHitId !== 8) foul = true;
      } else if (firstHitId === 8) {
        for (var k = 0; k < st.balls.length; k++) {
          if (!st.balls[k].pocketed && st.balls[k].id !== 0 && st.balls[k].id !== 8) { foul = true; break; }
        }
      }
    }

    if (eightPotted) {
      var legalWin = !st.isBreak && prevMyGroup !== "" && prevMyRemaining === 0 && !scratched && !foul;
      st.winner = legalWin ? shooter : opp;
      st.isBreak = false;
      if (st.winner === "host") {
        SFX.win();
        spawnConfetti();
        st.lastLog = "👑 فوز ملكي! أُسقطت الكرة السوداء #8";
        document.getElementById("winTitle").textContent = "🏆 مبروك فزت في البلياردو!";
        document.getElementById("winSub").textContent = "ضربات متقنة وسيطرة تامة على الطاولة!";
      } else {
        SFX.lose();
        st.lastLog = scratched ? "💥 سقطت البيضاء مع الكرة #8!" : "🤖 فاز الروبوت بسقوط الكرة #8!";
        document.getElementById("winTitle").textContent = "🤖 فاز روبوت شاهيناز!";
        document.getElementById("winSub").textContent = scratched ? "دخلت الكرة البيضاء مع #8!" : "استعد للانتقام في جولة جديدة!";
      }
      document.getElementById("winBanner").classList.add("open");
      syncHud();
      return;
    }

    if (scratched) {
      var cueB = st.balls.find(function(b) { return b.id === 0; });
      var spot = findSafeCueSpot(st.balls, TABLE_W / 2, 690);
      cueB.pocketed = false; cueB.x = spot.x; cueB.y = spot.y;
    }

    if (!st.isBreak && st.hostGroup === "" && !foul && !scratched && nonEightPots.length > 0) {
      var fId = nonEightPots[0];
      if (fId >= 1 && fId <= 7) {
        st.hostGroup = shooter === "host" ? "solids" : "stripes";
        st.guestGroup = shooter === "host" ? "stripes" : "solids";
      } else if (fId >= 9 && fId <= 15) {
        st.hostGroup = shooter === "host" ? "stripes" : "solids";
        st.guestGroup = shooter === "host" ? "solids" : "stripes";
      }
    }

    var shooterGrp = shooter === "host" ? st.hostGroup : st.guestGroup;
    var scoredOwn = shooterGrp !== ""
      ? nonEightPots.some(function(id) { return isGroupBall(id, shooterGrp); })
      : nonEightPots.length > 0;
    var wasBreak = st.isBreak;
    st.isBreak = false;

    if (foul || scratched) {
      st.turn = opp;
      st.ballInHand = true;
      SFX.foul();
      st.lastLog = scratched ? "⚠️ سقطت البيضاء! الكرة باليد للخصم" : "⚠️ مخالفة أول لمسة! الكرة باليد";
      showCallout(st.turn === "host" ? "🎯 الكرة في يدك!" : "⚠️ مخالفة — الكرة مع الروبوت");
    } else if (scoredOwn) {
      st.ballInHand = false;
      st.lastLog = wasBreak ? "💥 كسر رائع! واصل اللعب" : "🎯 ضربة متقنة! استمر في اللعب";
      showCallout(wasBreak ? "💥 كسر ناري!" : "🎯 في الجيب!");
    } else {
      st.turn = opp;
      st.ballInHand = false;
      st.lastLog = st.turn === "host" ? "⚡ دورك الآن! وجّه واسحب القوة" : "🤖 الروبوت يفكر في الضربة...";
    }

    syncHud();
    if (st.turn === "guest" && !st.winner) {
      scheduleBotShot();
    }
  }

  function scheduleBotShot() {
    if (botThinking || st.winner) return;
    botThinking = true;
    syncHud();
    setTimeout(function() {
      if (st.winner || st.turn !== "guest") { botThinking = false; return; }
      var cue = st.balls.find(function(b) { return b.id === 0; });
      if (st.ballInHand) {
        var spot = findSafeCueSpot(st.balls, TABLE_W / 2 + (Math.random() - 0.5) * 90, 620);
        cue.x = spot.x; cue.y = spot.y; cue.pocketed = false;
        st.ballInHand = false;
      }

      // Smart AI shot evaluation: score every legal ball -> pocket pair
      var grp = st.guestGroup;
      var rem = grp ? st.balls.filter(function(b) { return !b.pocketed && isGroupBall(b.id, grp); }).length : 7;
      var targets = st.balls.filter(function(b) {
        if (b.pocketed || b.id === 0) return false;
        if (st.isBreak) return b.id === 1;
        if (!grp) return b.id !== 8;
        return rem > 0 ? isGroupBall(b.id, grp) : b.id === 8;
      });
      if (!targets.length) targets = st.balls.filter(function(b) { return !b.pocketed && b.id !== 0; });

      var bestScore = -1e9, bestAngle = -Math.PI / 2, bestPower = 0.72;
      for (var ti = 0; ti < targets.length; ti++) {
        var tb = targets[ti];
        for (var pi = 0; pi < POCKETS.length; pi++) {
          var pk = POCKETS[pi];
          var pdx = pk.x - tb.x, pdy = pk.y - tb.y;
          var pDist = Math.hypot(pdx, pdy) || 1;
          var ux = pdx / pDist, uy = pdy / pDist;
          // Ghost ball point behind target ball
          var gx = tb.x - ux * (BALL_R * 2);
          var gy = tb.y - uy * (BALL_R * 2);
          if (gx < BALL_R || gx > TABLE_W - BALL_R || gy < BALL_R || gy > TABLE_H - BALL_R) continue;
          var cdx = gx - cue.x, cdy = gy - cue.y;
          var cDist = Math.hypot(cdx, cdy) || 1;
          var cuX = cdx / cDist, cuY = cdy / cDist;
          var dot = cuX * ux + cuY * uy;
          if (dot <= 0.15) continue; // extreme back cut
          var score = dot * 120 - (pDist + cDist) * 0.08;
          if (score > bestScore) {
            bestScore = score;
            bestAngle = Math.atan2(cdy, cdx);
            bestPower = Math.max(0.45, Math.min(0.88, 0.38 + (cDist + pDist) / 1450));
          }
        }
      }
      if (st.isBreak) {
        bestAngle = Math.atan2(265 - cue.y, 240 - cue.x);
        bestPower = 0.94;
      } else {
        bestAngle += (Math.random() - 0.5) * 0.045;
      }
      botThinking = false;
      fireShot(bestAngle, bestPower, 0, st.isBreak ? 0.25 : 0, "guest", true);
    }, 900);
  }

  function commitAuthoritativeState(srv) {
    st.turn = srv.turn === "guest" ? "guest" : "host";
    st.hostGroup = srv.hostGroup || "";
    st.guestGroup = srv.guestGroup || "";
    st.isBreak = Boolean(srv.isBreak);
    st.ballInHand = Boolean(srv.ballInHand);
    st.shotSeq = Number(srv.shotSeq || 0);
    st.lastLog = srv.lastLog || st.lastLog;
    if (Array.isArray(srv.chat)) st.chat = srv.chat;

    var prevMap = {};
    for (var i = 0; i < st.balls.length; i++) prevMap[st.balls[i].id] = st.balls[i];
    if (Array.isArray(srv.balls)) {
      st.balls = srv.balls.map(function(sb) {
        var old = prevMap[sb.id] || { rx: 0, ry: 0 };
        return {
          id: sb.id,
          x: sb.x,
          y: sb.y,
          vx: 0, vy: 0,
          pocketed: Boolean(sb.pocketed),
          rx: old.rx,
          ry: old.ry
        };
      });
    }
    if (Array.isArray(srv.chat)) renderChat();
    syncHud();
  }

  window.applyServerState = function(srv) {
    if (!srv || CFG.mode !== "online") return;
    waitingServerAck = false;
    var seq = Number(srv.shotSeq || 0);
    if (Array.isArray(srv.chat)) {
      var prevLen = st.chat.length;
      st.chat = srv.chat;
      renderChat();
      if (st.chat.length > prevLen) {
        var last = st.chat[st.chat.length - 1];
        if (last && last.isHost !== Boolean(CFG.isHost)) SFX.chat();
      }
    }

    if (seq > lastAppliedSeq && srv.lastShot) {
      lastAppliedSeq = seq;
      if (lastShotWasLocalOnline && srv.lastShot.by === mySide) {
        lastShotWasLocalOnline = false;
        if (isSimulating) {
          pendingServerState = srv;
        } else {
          commitAuthoritativeState(srv);
        }
        return;
      }
      // Opponent shot: replay from startBalls visually with physics & studio sounds!
      if (Array.isArray(srv.lastShot.startBalls)) {
        st.balls = srv.lastShot.startBalls.map(function(b) {
          return { id: b.id, x: b.x, y: b.y, vx: 0, vy: 0, pocketed: Boolean(b.pocketed), rx: 0, ry: 0 };
        });
      }
      pendingServerState = srv;
      aimAngle = srv.lastShot.angle;
      fireShot(srv.lastShot.angle, srv.lastShot.power, srv.lastShot.spinX || 0, srv.lastShot.spinY || 0, srv.lastShot.by, true);
      return;
    }

    if (!isSimulating) {
      commitAuthoritativeState(srv);
    } else {
      pendingServerState = srv;
    }
  };

  function syncHud() {
    document.getElementById("hostNameEl").textContent = CFG.hostName || "أنت 🔴";
    document.getElementById("guestNameEl").textContent = CFG.guestName || (CFG.mode === "bot" ? "روبوت شاهيناز 🤖" : "المنافس");
    document.getElementById("hostCard").classList.toggle("active", !st.winner && st.turn === "host");
    document.getElementById("guestCard").classList.toggle("active", !st.winner && st.turn === "guest");

    function grpLabel(g) {
      return g === "solids" ? "ممتلئة 1-7" : g === "stripes" ? "مخططة 9-15" : "مفتوحة";
    }
    document.getElementById("hostGrpEl").textContent = grpLabel(st.hostGroup);
    document.getElementById("guestGrpEl").textContent = grpLabel(st.guestGroup);

    function renderTray(elId, grp) {
      var tray = document.getElementById(elId);
      tray.innerHTML = "";
      var start = grp === "stripes" ? 9 : 1;
      var end = grp === "stripes" ? 15 : 7;
      if (!grp) {
        var span = document.createElement("span");
        span.style.cssText = "font-size:9px;color:#94a3b8;font-weight:700";
        span.textContent = "أدخل كرة لتحديد المجموعة";
        tray.appendChild(span);
        return;
      }
      for (var id = start; id <= end; id++) {
        var bObj = st.balls.find(function(b) { return b.id === id; });
        var dot = document.createElement("span");
        dot.className = "miniBall" + (bObj && bObj.pocketed ? " ghost" : "");
        dot.style.background = BALL_COLORS[id];
        dot.textContent = String(id);
        if (id === 2 || id === 4 || id === 7 || id === 10 || id === 12 || id === 15) dot.style.color = "#fff";
        tray.appendChild(dot);
      }
    }
    renderTray("hostTray", st.hostGroup);
    renderTray("guestTray", st.guestGroup);

    var pWrap = document.getElementById("powerWrap");
    pWrap.classList.toggle("disabled", !isMyTurn() || isSimulating || botThinking || waitingServerAck);

    var confirmBtn = document.getElementById("btnConfirmCue");
    confirmBtn.style.display = (isMyTurn() && st.ballInHand && !isSimulating) ? "inline-flex" : "none";

    var statusEl = document.getElementById("statusText");
    if (waitingServerAck) statusEl.textContent = "⏳ جاري تأكيد الضربة مع الخادم...";
    else statusEl.textContent = st.lastLog;
  }

  function renderChat() {
    var log = document.getElementById("chatLog");
    log.innerHTML = "";
    st.chat.forEach(function(m) {
      var div = document.createElement("div");
      var isMe = CFG.mode === "online" ? (m.isHost === Boolean(CFG.isHost)) : m.isHost;
      div.className = "cMsg " + (isMe ? "me" : "opp");
      div.textContent = (isMe ? "أنت: " : "الخصم: ") + m.text;
      log.appendChild(div);
    });
    log.scrollTop = log.scrollHeight;
  }

  // Canvas Aiming & Ball-in-Hand Pointer Controls
  var draggingBall = false;
  var draggingAim = false;

  function clientToTable(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var lx = ((clientX - rect.left) / rect.width) * LOG_W - RAIL;
    var ly = ((clientY - rect.top) / rect.height) * LOG_H - RAIL;
    return { x: lx, y: ly };
  }

  canvas.addEventListener("pointerdown", function(e) {
    e.preventDefault();
    unlockAudio();
    if (!isMyTurn() || isSimulating || botThinking || waitingServerAck) return;
    var pt = clientToTable(e.clientX, e.clientY);
    var cue = st.balls.find(function(b) { return b.id === 0; });
    if (!cue) return;
    if (st.ballInHand && Math.hypot(pt.x - cue.x, pt.y - cue.y) < BALL_R * 3.0) {
      draggingBall = true;
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      return;
    }
    draggingAim = true;
    canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    if (Math.hypot(pt.x - cue.x, pt.y - cue.y) > 12) {
      aimAngle = Math.atan2(pt.y - cue.y, pt.x - cue.x);
    }
  });

  canvas.addEventListener("pointermove", function(e) {
    if (!draggingBall && !draggingAim) return;
    var pt = clientToTable(e.clientX, e.clientY);
    var cue = st.balls.find(function(b) { return b.id === 0; });
    if (!cue) return;
    if (draggingBall) {
      var nx = Math.max(BALL_R + 4, Math.min(TABLE_W - BALL_R - 4, pt.x));
      var ny = Math.max(BALL_R + 4, Math.min(TABLE_H - BALL_R - 4, pt.y));
      cue.x = nx; cue.y = ny;
    } else if (draggingAim && Math.hypot(pt.x - cue.x, pt.y - cue.y) > 10) {
      aimAngle = Math.atan2(pt.y - cue.y, pt.x - cue.x);
    }
  });

  function stopCanvasDrag() {
    if (draggingBall) {
      var cue = st.balls.find(function(b) { return b.id === 0; });
      if (cue && !isCuePlacementValid(cue.x, cue.y)) {
        var safe = findSafeCueSpot(st.balls, cue.x, cue.y);
        cue.x = safe.x; cue.y = safe.y;
      }
    }
    draggingBall = false;
    draggingAim = false;
  }
  canvas.addEventListener("pointerup", stopCanvasDrag);
  canvas.addEventListener("pointercancel", stopCanvasDrag);

  // Tactile Vertical Power Gauge Drag-to-Shoot
  var powerWrap = document.getElementById("powerWrap");
  var powerFill = document.getElementById("powerFill");
  var powerPct = document.getElementById("powerPct");
  var cueThumb = document.getElementById("cueThumb");
  var pulling = false;
  var pullStartY = 0;

  function updatePowerThumb(p) {
    var clamped = Math.max(0, Math.min(1, p));
    var trackH = Math.max(80, powerWrap.clientHeight - 70);
    powerFill.style.height = (clamped * 100).toFixed(0) + "%";
    cueThumb.style.top = Math.round(22 + clamped * trackH) + "px";
    powerPct.textContent = clamped < 0.08 ? "إلغاء" : Math.round(clamped * 100) + "%";
    if (clamped === 0) powerPct.textContent = "اسحب";
  }

  powerWrap.addEventListener("pointerdown", function(e) {
    e.preventDefault();
    unlockAudio();
    if (!isMyTurn() || isSimulating || botThinking || waitingServerAck) return;
    pulling = true;
    pullStartY = e.clientY;
    pullPower = 0.04;
    powerWrap.setPointerCapture && powerWrap.setPointerCapture(e.pointerId);
    updatePowerThumb(pullPower);
  });

  powerWrap.addEventListener("pointermove", function(e) {
    if (!pulling) return;
    var maxDrag = Math.max(100, powerWrap.clientHeight - 54);
    var delta = Math.max(0, e.clientY - pullStartY);
    pullPower = Math.max(0, Math.min(1, delta / maxDrag));
    updatePowerThumb(pullPower);
  });

  function releaseShot() {
    if (!pulling) return;
    pulling = false;
    var pwr = pullPower;
    if (pwr >= 0.08 && isMyTurn() && !isSimulating) {
      if (st.ballInHand) {
        var cue = st.balls.find(function(b) { return b.id === 0; });
        if (cue && !isCuePlacementValid(cue.x, cue.y)) {
          var safe = findSafeCueSpot(st.balls, cue.x, cue.y);
          cue.x = safe.x; cue.y = safe.y;
        }
        st.ballInHand = false;
      }
      fireShot(aimAngle, pwr, spinX, spinY, mySide, false);
    } else {
      pullPower = 0;
      updatePowerThumb(0);
    }
  }
  powerWrap.addEventListener("pointerup", releaseShot);
  powerWrap.addEventListener("pointercancel", releaseShot);

  // Spin / English Cue-Ball Selector
  var btnSpin = document.getElementById("btnSpin");
  var spinPop = document.getElementById("spinPop");
  var spinPad = document.getElementById("spinPad");
  var spinPadTarget = document.getElementById("spinPadTarget");
  var spinBtnDot = document.getElementById("spinBtnDot");
  var spinLabel = document.getElementById("spinLabel");

  function syncSpinUI() {
    spinPadTarget.style.left = (50 + spinX * 36) + "%";
    spinPadTarget.style.top = (50 - spinY * 36) + "%";
    spinBtnDot.style.left = (50 + spinX * 30) + "%";
    spinBtnDot.style.top = (50 - spinY * 30) + "%";
    var desc = [];
    if (spinY > 0.2) desc.push("متابعة للأمام");
    else if (spinY < -0.2) desc.push("سحب للخلف");
    if (spinX > 0.2) desc.push("انحراف يمين");
    else if (spinX < -0.2) desc.push("انحراف يسار");
    spinLabel.textContent = desc.length ? desc.join(" + ") : "ضربة وسط متوازنة";
  }

  btnSpin.onclick = function() {
    unlockAudio();
    SFX.chalk();
    spinPop.classList.toggle("open");
  };

  var spinDragging = false;
  function updateSpinFromPoint(cx, cy) {
    var rect = spinPad.getBoundingClientRect();
    var rx = ((cx - rect.left) / rect.width - 0.5) * 2;
    var ry = -((cy - rect.top) / rect.height - 0.5) * 2;
    var mag = Math.hypot(rx, ry);
    if (mag > 1) { rx /= mag; ry /= mag; }
    spinX = rx; spinY = ry;
    syncSpinUI();
  }
  spinPad.addEventListener("pointerdown", function(e) {
    e.preventDefault();
    spinDragging = true;
    SFX.chalk();
    updateSpinFromPoint(e.clientX, e.clientY);
  });
  window.addEventListener("pointermove", function(e) { if (spinDragging) updateSpinFromPoint(e.clientX, e.clientY); });
  window.addEventListener("pointerup", function() { spinDragging = false; });
  document.getElementById("spinResetBtn").onclick = function() {
    spinX = 0; spinY = 0; syncSpinUI(); SFX.chalk();
  };

  // Micro-Aim Nudge Buttons & Action Bar Buttons
  document.getElementById("btnNudgeL").onclick = function() { if (isMyTurn() && !isSimulating) aimAngle -= 0.014; };
  document.getElementById("btnNudgeR").onclick = function() { if (isMyTurn() && !isSimulating) aimAngle += 0.014; };
  document.getElementById("btnConfirmCue").onclick = function() {
    st.ballInHand = false;
    syncHud();
  };
  document.getElementById("btnMute").onclick = function() {
    muted = !muted;
    document.getElementById("btnMute").textContent = muted ? "🔇" : "🔊";
  };
  document.getElementById("btnTheme").onclick = function() {
    themeIdx = (themeIdx + 1) % THEMES.length;
    buildTableBg();
    showCallout(themeIdx === 0 ? "🟢 طاولة الزمرد الملكية" : themeIdx === 1 ? "🔵 طاولة البطولة الزرقاء" : "🔴 طاولة المخمل العنابي");
  };
  document.getElementById("btnExit").onclick = function() {
    postRN({ type: CFG.mode === "online" ? "FORFEIT" : "CLOSE" });
  };

  function resetBotMatch() {
    st.balls = makeInitialBalls();
    st.turn = "host";
    st.hostGroup = "";
    st.guestGroup = "";
    st.isBreak = true;
    st.ballInHand = false;
    st.winner = null;
    st.lastLog = "🎱 الكرة جاهزة للكسر! وجّه العصا واسحب القوة";
    isSimulating = false;
    botThinking = false;
    aimAngle = -Math.PI / 2;
    pullPower = 0;
    spinX = 0; spinY = 0;
    syncSpinUI();
    updatePowerThumb(0);
    document.getElementById("winBanner").classList.remove("open");
    syncHud();
  }

  if (CFG.mode === "bot") {
    document.getElementById("btnRestart").style.display = "inline-flex";
    document.getElementById("btnRestart").onclick = resetBotMatch;
    document.getElementById("btnPlayAgain").onclick = resetBotMatch;
    document.getElementById("potTag").textContent = "🤖 ضد الروبوت";
  } else {
    document.getElementById("potTag").textContent = "🏆 " + (CFG.winnerPayout || 180) + " 🪙";
  }

  // Quick Chat Drawer
  var chatDrawer = document.getElementById("chatDrawer");
  document.getElementById("btnChatToggle").onclick = function() { chatDrawer.classList.toggle("open"); };
  function sendChatMsg(text) {
    var clean = String(text || "").trim();
    if (!clean) return;
    if (CFG.mode === "online") {
      postRN({ type: "CHAT", text: clean });
    } else {
      st.chat.push({ id: "c" + Date.now(), isHost: true, text: clean });
      renderChat();
      setTimeout(function() {
        var replies = ["ضربة موفقة! 🎱", "كسر قوي 💥", "أنت منافس شرس 😎", "حظاً طيباً 🔥"];
        SFX.chat();
        st.chat.push({ id: "b" + Date.now(), isHost: false, text: replies[Math.floor(Math.random() * replies.length)] });
        renderChat();
      }, 650);
    }
  }
  document.getElementById("btnChatSend").onclick = function() {
    var inp = document.getElementById("chatInput");
    sendChatMsg(inp.value); inp.value = "";
  };
  document.getElementById("chatInput").addEventListener("keydown", function(e) {
    if (e.key === "Enter") { sendChatMsg(e.target.value); e.target.value = ""; }
  });
  document.querySelectorAll(".qChip").forEach(function(btn) {
    btn.onclick = function() { sendChatMsg(btn.getAttribute("data-q")); };
  });

  // Main 60fps Render & Fixed-Step Loop
  var lastTs = performance.now();
  function frame(now) {
    var dt = Math.min(0.04, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    if (isSimulating) {
      physicsAccum += dt;
      while (physicsAccum >= DT && isSimulating) {
        physicsAccum -= DT;
        stepPhysicsSubtick();
      }
    }
    if (strikeLunge > 0) strikeLunge = Math.max(0, strikeLunge - dt * 110);

    // Draw Table BG
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, LOG_W, LOG_H);
    ctx.drawImage(tableBg, 0, 0, LOG_W, LOG_H);

    // Swirl pocket drops
    for (var pi = pocketAnims.length - 1; pi >= 0; pi--) {
      var pa = pocketAnims[pi];
      pa.t -= dt * 3.8;
      if (pa.t <= 0) { pocketAnims.splice(pi, 1); continue; }
      var ix = pa.tx + (pa.x - pa.tx) * pa.t;
      var iy = pa.ty + (pa.y - pa.ty) * pa.t;
      drawBall(ix, iy, pa.id, pa.rx, pa.ry, pa.t, 0.35 + pa.t * 0.65);
    }

    // Active balls (non-cue first, cue last)
    var cueBall = null;
    for (var i = 0; i < st.balls.length; i++) {
      var b = st.balls[i];
      if (b.pocketed) continue;
      if (b.id === 0) { cueBall = b; continue; }
      drawBall(b.x, b.y, b.id, b.rx, b.ry, 1, 1);
    }
    if (cueBall) drawBall(cueBall.x, cueBall.y, 0, cueBall.rx, cueBall.ry, 1, 1);

    // Aiming & Luxury Cue Stick
    if (cueBall) drawAimAndCue(cueBall);

    // Particles (chalk & pocket stars)
    for (var k = particles.length - 1; k >= 0; k--) {
      var pt = particles[k];
      pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.08; pt.life -= dt * 1.4;
      if (pt.life <= 0) { particles.splice(k, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.min(1, pt.life);
      ctx.fillStyle = pt.col;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    requestAnimationFrame(frame);
  }

  if (CFG.mode === "online" && CFG.initialState) {
    commitAuthoritativeState(CFG.initialState);
    lastAppliedSeq = Number(CFG.initialState.shotSeq || 0);
  } else {
    syncHud();
  }
  syncSpinUI();
  updatePowerThumb(0);
  requestAnimationFrame(frame);

  // Test & Debug API
  window.BILLIARDS_DEBUG = {
    getState: function() {
      return {
        mode: CFG.mode,
        turn: st.turn,
        isBreak: st.isBreak,
        ballInHand: st.ballInHand,
        hostGroup: st.hostGroup,
        guestGroup: st.guestGroup,
        theme: THEMES[themeIdx].name,
        isSimulating: isSimulating,
        ballsCount: st.balls.filter(function(b) { return !b.pocketed; }).length,
        cue: st.balls.find(function(b) { return b.id === 0; })
      };
    },
    setTheme: function(idx) {
      themeIdx = ((idx % THEMES.length) + THEMES.length) % THEMES.length;
      buildTableBg();
    },
    toggleSpin: function() {
      spinX = 0.45; spinY = 0.55;
      syncSpinUI();
      spinPop.classList.toggle("open");
    },
    shootSim: function(ang, pwr, sx, sy) {
      aimAngle = ang;
      fireShot(ang, pwr, sx || 0, sy || 0, mySide, true);
      var guard = 0;
      while (isSimulating && guard < 2450) {
        stepPhysicsSubtick();
        guard++;
      }
      return { steps: guard, pocketedThisShot: pocketedThisShot.slice(), turn: st.turn, isBreak: st.isBreak };
    },
    testSounds: function() {
      try {
        SFX.chalk();
        SFX.strike(0.8);
        SFX.ballHit(650);
        SFX.railHit(380);
        SFX.pocket();
        return { ok: true };
      } catch (e) {
        return { ok: false, error: String(e) };
      }
    }
  };
})();
</script>
</body>
</html>`;

export function buildBilliardsHtml(opts: BilliardsHtmlOpts): string {
  const safeCfg = {
    mode: opts.mode,
    isHost: opts.isHost ?? true,
    hostName: opts.hostName || "أنت 🔴",
    guestName: opts.guestName || (opts.mode === "bot" ? "روبوت شاهيناز 🤖" : "الخصم"),
    winnerPayout: opts.winnerPayout ?? 180,
    initialState: opts.initialState || null,
  };
  return BILLIARDS_HTML_TEMPLATE.replace("__BILLIARDS_CONFIG__", JSON.stringify(safeCfg));
}
