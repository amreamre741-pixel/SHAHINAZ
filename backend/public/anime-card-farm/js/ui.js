import { formatCash, formatMult, formatCountdown } from "./format.js";
import { createStarterCardArtDataUrl } from "./textures.js";

export function createUI({ getState, onTeleport, onSave, onResetSave, onSetConveyorTier, onApplySettings }) {
  const cashAmountEl = document.getElementById("cash-amount");
  const cashBonusEl = document.getElementById("cash-bonus");
  const luckValEl = document.getElementById("stat-luck-val");
  const cashValEl = document.getElementById("stat-cash-val");
  const gemsValEl = document.getElementById("stat-gems-val");
  const hotbarEl = document.getElementById("hotbar");
  const giftCountdownEl = document.getElementById("gift-countdown");
  const giftBadgeEl = document.getElementById("badge-gift");
  const giftLabelEl = document.getElementById("gift-label-text");
  const toastEl = document.getElementById("toast");

  const modalBackdropEl = document.getElementById("modal-backdrop");
  const modalTitleEl = document.getElementById("modal-title");
  const modalBodyEl = document.getElementById("modal-body");
  const modalCloseEl = document.getElementById("modal-close");

  let toastTimer = null;
  let cardArtCache = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add("hidden");
    }, 2800);
  }

  function renderHotbar(state) {
    hotbarEl.innerHTML = "";
    state.hotbar.forEach((card, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hotbar-slot" + (state.selectedSlot === idx ? " active" : "") + (card ? "" : " is-empty");
      btn.setAttribute("aria-label", card ? card.name : `خانة فارغة ${idx + 1}`);

      if (card) {
        if (!cardArtCache) {
          cardArtCache = createStarterCardArtDataUrl(card);
        }
        const img = document.createElement("img");
        img.src = cardArtCache;
        img.alt = card.name;
        btn.appendChild(img);

        const starSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        starSvg.setAttribute("viewBox", "0 0 24 24");
        starSvg.setAttribute("class", "slot-star");
        const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
        poly.setAttribute("points", "12,2 15,9 22,9.5 16.5,14 18.2,21 12,17.2 5.8,21 7.5,14 2,9.5 9,9");
        poly.setAttribute("fill", "#fde047");
        poly.setAttribute("stroke", "#422006");
        poly.setAttribute("stroke-width", "1.5");
        starSvg.appendChild(poly);
        btn.appendChild(starSvg);
      }

      btn.addEventListener("click", () => {
        const s = getState();
        s.selectedSlot = idx;
        renderHotbar(s);
        onSave();
        showToast(card ? `تم تحديد بطاقة: ${card.name}` : `الخانة ${idx + 1} فارغة — افتح الحزم بالمرحلة 2`);
      });

      hotbarEl.appendChild(btn);
    });
  }

  function syncHud(state) {
    cashAmountEl.textContent = formatCash(state.cash);
    cashBonusEl.textContent = `+${state.bonusPct}%`;
    luckValEl.textContent = formatMult(state.luckMult);
    cashValEl.textContent = formatMult(state.cashMult);
    gemsValEl.textContent = String(Math.floor(state.gems));

    if (state.giftReady) {
      giftCountdownEl.textContent = "جاهز!";
      giftBadgeEl.classList.remove("hidden");
      giftLabelEl.textContent = "جاهز!";
    } else {
      giftCountdownEl.textContent = formatCountdown(state.giftCooldownSec);
      giftBadgeEl.classList.add("hidden");
      giftLabelEl.textContent = formatCountdown(state.giftCooldownSec);
    }
  }

  function closeModal() {
    modalBackdropEl.classList.add("hidden");
  }

  function openModal(key) {
    const s = getState();
    modalBodyEl.innerHTML = "";

    if (key === "gifts") {
      modalTitleEl.textContent = "مكافآت اللعب والهدايا";
      const wrap = document.createElement("div");
      wrap.innerHTML = s.giftReady
        ? `<div class="modal-box">
             <h3>هدية الانطلاقة جاهزة!</h3>
             <p>احصل على دعم بداية مجاني لبناء قاعدتك وفتح أولى الحزم.</p>
             <p>المكافأة: <strong dir="ltr">+$150.0</strong> و <strong dir="ltr">+10</strong> جواهر</p>
             <button id="btn-claim-welcome" class="modal-action-btn" type="button">استلام المكافأة الآن</button>
           </div>`
        : `<div class="modal-box">
             <h3>الهدية القادمة قيد العد التنازلي</h3>
             <p>تم استلام هديتك بنجاح! انتظر انتهاء المؤقت للحصول على المكافأة التالية.</p>
             <p>الوقت المتبقي: <strong>${formatCountdown(s.giftCooldownSec)}</strong></p>
           </div>`;
      modalBodyEl.appendChild(wrap);

      const claimBtn = document.getElementById("btn-claim-welcome");
      if (claimBtn) {
        claimBtn.addEventListener("click", () => {
          const st = getState();
          if (!st.giftReady) return;
          st.cash += 150;
          st.gems += 10;
          st.giftReady = false;
          st.giftCooldownSec = 300;
          onSave();
          syncHud(st);
          showToast("تم استلام +$150.0 و +10 جواهر!");
          closeModal();
        });
      }
    } else if (key === "upgrades") {
      modalTitleEl.textContent = "تحديث الحزام الناقل والحظ";
      const tierNames = { 1: "البوابة الترابية بالطحالب", 2: "البوابة الحجرية", 3: "البوابة الذهبية" };
      modalBodyEl.innerHTML = `
        <p>مع تطور مستواك في المرحلة 2 تتغير بوابات الحزام الناقل تلقائياً وتزداد ندرة البطاقات.</p>
        <div class="modal-box" style="margin-top:8px">
          <h3>المستوى الحالي: ${tierNames[s.conveyorTier] || tierNames[1]}</h3>
          <p>يمكنك معاينة مظهر البوابات الثلاث داخل القاعدة مباشرة:</p>
          <div class="tier-row">
            <button type="button" class="modal-action-btn secondary" data-preview-tier="1">1. الترابي</button>
            <button type="button" class="modal-action-btn secondary" data-preview-tier="2">2. الحجري</button>
            <button type="button" class="modal-action-btn secondary" data-preview-tier="3">3. الذهبي</button>
          </div>
        </div>
        <div class="modal-grid">
          <div class="modal-box">
            <h3>تحديث حظ أكبر</h3>
            <p>يرفع نسبة الحظ (+0.50x) — يتفعل للشراء بالمرحلة 2 ($146.0)</p>
          </div>
          <div class="modal-box">
            <h3>سرعة الحزام الناقل</h3>
            <p>يضاعف سرعة ظهور الحزم النادرة — قريباً بالمرحلة 2</p>
          </div>
        </div>
      `;
      modalBodyEl.querySelectorAll("[data-preview-tier]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const t = Number(btn.getAttribute("data-preview-tier"));
          s.conveyorTier = t;
          onSetConveyorTier(t);
          onSave();
          showToast(`تم تغيير شكل البوابة إلى: ${tierNames[t]}`);
          openModal("upgrades");
        });
      });
    } else if (key === "shop") {
      modalTitleEl.textContent = "متجر الحزم والمضاعفات";
      modalBodyEl.innerHTML = `
        <p>جميع الحزم والمضاعفات متاحة بالعملات والجواهر داخل اللعبة بدون دفع حقيقي:</p>
        <div class="modal-grid">
          <div class="modal-box">
            <h3>حزمة المبتدئين (2x حظ)</h3>
            <p>تعزز السحوبات الأولى للبطاقات النادرة (قريباً بالمرحلة 2)</p>
          </div>
          <div class="modal-box">
            <h3>حزمة المحترفين (4x حظ)</h3>
            <p>تفتح بطاقات Mythic و LR بنسبة مضاعفة (المرحلة 2)</p>
          </div>
          <div class="modal-box">
            <h3>مضاعف المال 2x</h3>
            <p>يضاعف دخل جميع منصات العرض (المرحلة 4)</p>
          </div>
          <div class="modal-box">
            <h3>أرباح الأوفلاين 2x</h3>
            <p>يضاعف أرباحك أثناء إغلاق اللعبة (المرحلة 4)</p>
          </div>
        </div>
      `;
    } else if (key === "index") {
      modalTitleEl.textContent = `فهرس البطاقات (${s.discoveredIds.length} / 12)`;
      modalBodyEl.innerHTML = `
        <p>اجمع كل بطاقات الأنمي لزيادة مضاعف الحظ والمال تلقائياً:</p>
        <div class="modal-grid">
          <div class="modal-box">
            <h3>ظل النينجا (مكتشفة)</h3>
            <p>الندرة: نادر | الدخل الأساسي: $2.50/ثانية</p>
          </div>
          <div class="modal-box">
            <h3>حارس الجليد (مقفلة)</h3>
            <p>ستظهر في الحزام الناقل بالمرحلة 2</p>
          </div>
          <div class="modal-box">
            <h3>حاصد القمر LR (مقفلة)</h3>
            <p>ستظهر في الحزام الناقل المتطور بالمرحلة 2</p>
          </div>
          <div class="modal-box">
            <h3>سيد الرعد Secret (مقفلة)</h3>
            <p>متاحة مع الحظ العالي وبوابات الذهب</p>
          </div>
        </div>
      `;
    } else if (key === "items") {
      modalTitleEl.textContent = "العناصر والتعزيزات";
      modalBodyEl.innerHTML = `
        <div class="modal-grid">
          <div class="modal-box">
            <h3>نقل تلقائي للحزام</h3>
            <p>تحديد الندرات التي تُفتح تلقائياً على الحزام (المرحلة 2)</p>
          </div>
          <div class="modal-box">
            <h3>مفاتيح برج اللانهاية</h3>
            <p>تُستخدم لتحدي طوابق برج اللانهاية وكسب الجواهر (المرحلة 4)</p>
          </div>
        </div>
      `;
    } else if (key === "profile") {
      modalTitleEl.textContent = "الملف التعريفي للاعب";
      const mins = Math.floor(s.playtimeSec / 60);
      const secs = Math.floor(s.playtimeSec % 60);
      modalBodyEl.innerHTML = `
        <div class="modal-grid">
          <div class="modal-box">
            <h3>إحصائيات الثروة</h3>
            <p>المال: <strong>${formatCash(s.cash)}</strong></p>
            <p>الجواهر: <strong>${Math.floor(s.gems)}</strong></p>
          </div>
          <div class="modal-box">
            <h3>التقدم والمضاعفات</h3>
            <p>الحظ: <strong>${formatMult(s.luckMult)}</strong> | النقود: <strong>${formatMult(s.cashMult)}</strong></p>
            <p>البطاقات: <strong>${s.discoveredIds.length}</strong> | اللعب: ${mins}د ${secs}ث</p>
          </div>
        </div>
        <button id="btn-reset-save" class="modal-action-btn danger" type="button">إعادة ضبط الحفظ من الصفر</button>
      `;
      document.getElementById("btn-reset-save").addEventListener("click", () => {
        onResetSave();
        closeModal();
        showToast("تمت إعادة ضبط الحفظ التلقائي.");
      });
    } else if (key === "guild") {
      modalTitleEl.textContent = "النقابة والتحالفات";
      modalBodyEl.innerHTML = `
        <div class="modal-box">
          <h3>مبنى النقابة نشط في الساحة الخارجية</h3>
          <p>يمكنك السير إلى مبنى النقابة يمين الساحة الآن، وسيتم تفعيل الانضمام والمكافآت الجماعية (+25% مال) في المرحلة 4.</p>
        </div>
      `;
    } else if (key === "settings") {
      modalTitleEl.textContent = "إعدادات الهاتف والأداء";
      modalBodyEl.innerHTML = `
        <div class="modal-grid">
          <div class="modal-box">
            <h3>الظلال ثلاثية الأبعاد</h3>
            <p>الحالة الحالية: <strong>${s.settings.shadows ? "مفعلة" : "معطلة"}</strong></p>
            <button id="btn-toggle-shadows" class="modal-action-btn secondary" type="button">تبديل الظلال</button>
          </div>
          <div class="modal-box">
            <h3>جودة الدقة للهاتف</h3>
            <p>الحالة الحالية: <strong>${s.settings.highQuality ? "عالية" : "اقتصادية للبطارية"}</strong></p>
            <button id="btn-toggle-quality" class="modal-action-btn secondary" type="button">تبديل الجودة</button>
          </div>
        </div>
      `;
      document.getElementById("btn-toggle-shadows").addEventListener("click", () => {
        s.settings.shadows = !s.settings.shadows;
        onApplySettings(s.settings);
        onSave();
        openModal("settings");
      });
      document.getElementById("btn-toggle-quality").addEventListener("click", () => {
        s.settings.highQuality = !s.settings.highQuality;
        onApplySettings(s.settings);
        onSave();
        openModal("settings");
      });
    }

    modalBackdropEl.classList.remove("hidden");
  }

  // Wire top navigation teleports
  document.querySelectorAll("[data-tp]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onTeleport(btn.getAttribute("data-tp"));
    });
  });

  // Wire modals
  document.querySelectorAll("[data-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openModal(btn.getAttribute("data-modal"));
    });
  });

  modalCloseEl.addEventListener("click", closeModal);
  modalBackdropEl.addEventListener("click", (e) => {
    if (e.target === modalBackdropEl) closeModal();
  });

  return {
    syncHud,
    renderHotbar,
    showToast,
    openModal,
    closeModal,
  };
}
