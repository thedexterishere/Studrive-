(function () {
  const state = {
    slot: "صباحي (08:00 - 12:30)",
    groupType: "بنات فقط",
    discount: 500,
    deposit: 5000,
    maxDeposit: 5000
  };

  const campusEl = document.getElementById("campus");
  const muniEl = document.getElementById("municipality");
  const promoInput = document.getElementById("promoCode");
  const toastEl = document.getElementById("toast");

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 2800);
  }

  function formatDz(amount) {
    return amount.toLocaleString("ar-DZ") + " دج";
  }

  function renderStudent() {
    const opt = muniEl.options[muniEl.selectedIndex];
    const carCost = Number(opt.dataset.cost);
    const stop = opt.dataset.stop;
    const muni = opt.value;
    const campus = campusEl.value;
    const share = Math.round(carCost / 4);
    const activeDiscount = Math.min(state.discount, share);
    const finalShare = share - activeDiscount;

    document.getElementById("gtypeBadge").textContent = state.groupType;
    document.getElementById("matchText").textContent =
      `مجموعة 4/4 مكتملة من ${muni} إلى ${campus} — ${state.slot}.`;
    document.getElementById("carTotal").textContent = formatDz(carCost);
    document.getElementById("perStudent").textContent = formatDz(share);
    document.getElementById("discountVal").textContent = "- " + formatDz(activeDiscount);
    document.getElementById("netVal").textContent = formatDz(finalShare) + " / شهر";
    document.getElementById("stopName").textContent = stop;
  }

  function renderDriver() {
    const pct = Math.max(0, Math.min(100, (state.deposit / state.maxDeposit) * 100));
    const fillEl = document.getElementById("depositFill");
    const statusEl = document.getElementById("depositStatus");

    document.getElementById("depositAmount").textContent = formatDz(state.deposit);
    fillEl.style.width = pct + "%";

    if (state.deposit === state.maxDeposit) {
      fillEl.style.background = "#047857";
      statusEl.textContent = "0 تأخيرات هذا الشهر — مؤهل للحصول على خصم العمولة.";
    } else if (state.deposit > 0) {
      fillEl.style.background = "#b45309";
      const deducted = state.maxDeposit - state.deposit;
      const perStudent = Math.round(deducted / 4);
      statusEl.textContent =
        `تم خصم ${formatDz(deducted)} وتوزيع ${formatDz(perStudent)} لكل طالب من المجموعة.`;
    } else {
      fillEl.style.background = "#b91c1c";
      statusEl.textContent = "انتهى رصيد الأمان — يُحوّل المسار إلى سائق احتياطي.";
    }
  }

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.view;
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("is-active"));
      document.querySelectorAll(".view").forEach((v) => v.classList.remove("is-active"));
      tab.classList.add("is-active");
      document.getElementById("view-" + target).classList.add("is-active");
    });
  });

  document.querySelectorAll("#slotGroup .choice").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#slotGroup .choice").forEach((b) => b.classList.remove("is-selected"));
      btn.classList.add("is-selected");
      state.slot = btn.dataset.slot;
      renderStudent();
    });
  });

  document.querySelectorAll("#groupTypeRow .choice").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#groupTypeRow .choice").forEach((b) => b.classList.remove("is-selected"));
      btn.classList.add("is-selected");
      state.groupType = btn.dataset.gtype;
      renderStudent();
    });
  });

  campusEl.addEventListener("change", renderStudent);
  muniEl.addEventListener("change", renderStudent);

  document.getElementById("applyPromoBtn").addEventListener("click", () => {
    if (!promoInput.value.trim()) {
      showToast("أدخل رمز الخصم أولاً");
      return;
    }
    state.discount = 1000;
    renderStudent();
    showToast("تم تطبيق خصم بقيمة 1,000 دج");
  });

  document.getElementById("shareGuardianBtn").addEventListener("click", () => {
    showToast("تم تجهيز رابط التتبع المباشر لمشاركته مع الولي");
  });

  document.getElementById("arrivedStopBtn").addEventListener("click", () => {
    showToast("تم تسجيل وجودك في نقطة التجمع");
  });

  document.getElementById("onTimeBtn").addEventListener("click", () => {
    showToast("تم تسجيل الوصول في الموعد المحدد");
  });

  document.getElementById("delayBtn").addEventListener("click", () => {
    if (state.deposit <= 0) {
      showToast("رصيد الأمان مستنفد بالكامل");
      return;
    }
    state.deposit = Math.max(0, state.deposit - 1000);
    renderDriver();
    showToast("خُصم 1,000 دج ووُزّع 250 دج لكل طالب");
  });

  document.getElementById("resetDepositBtn").addEventListener("click", () => {
    state.deposit = state.maxDeposit;
    renderDriver();
    showToast("تمت إعادة ضبط رصيد الأمان إلى 5,000 دج");
  });

  renderStudent();
  renderDriver();
})();
