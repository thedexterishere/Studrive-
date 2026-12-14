(function () {
  const { communes, sampleStudents, sampleDrivers } = window.STUDRIVE_DATA;

  const state = {
    role: "student",
    campus: "دالي إبراهيم",
    commune: communes[0].name,
    time: "07:30",
    gender: "إناث",
    plan: "monthly",
    seatOffset: 0,
    discipline: 95,
    dailyCode: "SD-4829"
  };

  const els = {
    campusSelect: document.getElementById("campusSelect"),
    communeSelect: document.getElementById("communeSelect"),
    timeSelect: document.getElementById("timeSelect"),
    genderSelect: document.getElementById("genderSelect"),
    planSelect: document.getElementById("planSelect"),
    btnStudent: document.getElementById("btnStudent"),
    btnDriver: document.getElementById("btnDriver"),
    roleBadge: document.getElementById("roleBadge"),
    matchForm: document.getElementById("matchForm"),
    squadContainer: document.getElementById("squadContainer"),
    pricingSummary: document.getElementById("pricingSummary"),
    dailyCode: document.getElementById("dailyCode"),
    disciplineScore: document.getElementById("disciplineScore"),
    actionFeedback: document.getElementById("actionFeedback"),
    securityAlert: document.getElementById("securityAlert")
  };

  function populateCommunes() {
    els.communeSelect.innerHTML = communes
      .map((c) => `<option value="${c.name}">${c.name}</option>`)
      .join("");
  }

  function getSeatLabels(offset) {
    const base = ["المقعد الأمامي", "النافذة اليمنى", "الوسط الخلفي", "النافذة اليسرى"];
    return base.map((_, idx) => base[(idx + offset) % base.length]);
  }

  function renderSquad() {
    const members = sampleStudents[state.gender] || sampleStudents["إناث"];
    const seats = getSeatLabels(state.seatOffset);
    const driver = sampleDrivers[0];

    const driverHtml =
      state.role === "driver"
        ? `<p><strong>السائق المعتمد:</strong> ${driver.name} (${driver.car}) — تزكية مجتمعية: ${driver.endorsements} طالب</p>`
        : `<p><strong>السائق المزكّى:</strong> ${driver.name} (${driver.car}) — ${driver.rating} | تزكية: ${driver.endorsements}</p>`;

    const itemsHtml = members
      .map(
        (name, i) => `
        <div class="member-item">
          <span>${name}</span>
          <span class="seat-tag">${seats[i]}</span>
        </div>`
      )
      .join("");

    els.squadContainer.innerHTML = `
      <div><strong>الوجهة:</strong> ${state.campus} — <strong>البلدية:</strong> ${state.commune}</div>
      <div><strong>التوقيت:</strong> ${state.time} | <strong>المجموعة:</strong> ${state.gender} (4 مقاعد مكتملة)</div>
      ${driverHtml}
      <div class="member-list">${itemsHtml}</div>
    `;
  }

  function renderPricing() {
    const selected = communes.find((c) => c.name === state.commune) || communes[0];
    const sessions = state.plan === "exams" ? 12 : 22;
    const discountRate = state.plan === "exams" ? 0.15 : 0.1;
    const gross = selected.baseFare * sessions;
    const net = Math.round(gross * (1 - discountRate));

    els.pricingSummary.innerHTML = `
      <div class="price-line"><span>سعر الرحلة التقديري</span><span>${selected.baseFare} دج</span></div>
      <div class="price-line"><span>عدد أيام التنقل المحتسبة</span><span>${sessions} يوم</span></div>
      <div class="price-line"><span>خصم التجميع والالتزام</span><span>${Math.round(discountRate * 100)}%</span></div>
      <div class="price-line price-total"><span>الإجمالي التقديري</span><span>${net.toLocaleString("ar-DZ")} دج</span></div>
    `;
  }

  function renderMeta() {
    els.roleBadge.textContent = state.role === "student" ? "وضع الطالب" : "وضع السائق";
    els.btnStudent.classList.toggle("active", state.role === "student");
    els.btnDriver.classList.toggle("active", state.role === "driver");
    els.dailyCode.textContent = state.dailyCode;
    els.disciplineScore.textContent = `${state.discipline} / 100`;
  }

  function setFeedback(msg) {
    els.actionFeedback.textContent = msg;
  }

  function setSecurityAlert(msg, isSos = false) {
    els.securityAlert.textContent = msg;
    els.securityAlert.classList.toggle("sos-active", isSos);
  }

  els.btnStudent.addEventListener("click", () => {
    state.role = "student";
    renderMeta();
    renderSquad();
  });

  els.btnDriver.addEventListener("click", () => {
    state.role = "driver";
    renderMeta();
    renderSquad();
  });

  els.matchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    state.campus = els.campusSelect.value;
    state.commune = els.communeSelect.value;
    state.time = els.timeSelect.value;
    state.gender = els.genderSelect.value;
    state.plan = els.planSelect.value;
    state.dailyCode = "SD-" + Math.floor(1000 + Math.random() * 9000);
    renderSquad();
    renderPricing();
    renderMeta();
    setFeedback("تم تحديث المجموعة الرباعية وتوليد رمز صعود يومي جديد.");
  });

  document.getElementById("btnRotateSeat").addEventListener("click", () => {
    state.seatOffset = (state.seatOffset + 1) % 4;
    renderSquad();
    setFeedback("تم تدوير المقاعد اليومية بالتساوي بين أعضاء المجموعة.");
  });

  document.getElementById("btnReportAbsence").addEventListener("click", () => {
    state.discipline = Math.min(100, state.discipline + 1);
    renderMeta();
    setFeedback("تم تسجيل الغياب ضمن المهلة المحددة؛ نقاط الانضباط محفوظة.");
  });

  document.getElementById("btnRenewCheck").addEventListener("click", () => {
    setFeedback("نافذة التجديد الشهري متاحة قبل بداية الشهر بـ 5 أيام لتأكيد المقعد.");
  });

  document.getElementById("btnShareLink").addEventListener("click", () => {
    const dummyLink = `https://studrive.example/track/${state.dailyCode}`;
    navigator.clipboard?.writeText(dummyLink).catch(() => {});
    setSecurityAlert(`تم تجهيز رابط التتبع المباشر: ${dummyLink}`);
  });

  document.getElementById("btnSos").addEventListener("click", () => {
    setSecurityAlert("تنبيه طوارئ SOS (محاكاة): تم إرسال الموقع وجهات الاتصال الموثوقة.", true);
  });

  populateCommunes();
  renderMeta();
  renderSquad();
  renderPricing();
})();
