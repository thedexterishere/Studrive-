(function () {
  const authScreen = document.getElementById("auth-screen");
  const studentScreen = document.getElementById("student-screen");
  const driverScreen = document.getElementById("driver-screen");

  const modeButtons = document.querySelectorAll(".mode-btn");
  const roleButtons = document.querySelectorAll(".role-option");
  const nameField = document.getElementById("name-field");
  const fullNameInput = document.getElementById("full-name");
  const authForm = document.getElementById("auth-form");
  const submitAuthBtn = document.getElementById("submit-auth-btn");

  const studentWelcome = document.getElementById("student-welcome");
  const driverWelcome = document.getElementById("driver-welcome");
  const logoutButtons = document.querySelectorAll(".logout-btn");

  let selectedRole = "student";
  let selectedSlot = "صباحي (08:00 - 12:30)";
  let userCoords = null;
  let deposit = 5000;
  const MAX_DEPOSIT = 5000;

  function syncAuthButtonLabel() {
    submitAuthBtn.textContent =
      selectedRole === "student" ? "دخول كزبون إلى التطبيق" : "دخول كسائق إلى التطبيق";
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      modeButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      nameField.style.display = btn.dataset.mode === "register" ? "block" : "none";
    });
  });

  roleButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      roleButtons.forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      selectedRole = btn.dataset.role;
      syncAuthButtonLabel();
    });
  });

  function showScreen(screenId) {
    [authScreen, studentScreen, driverScreen].forEach((sc) => sc.classList.remove("active"));
    document.getElementById(screenId).classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  authForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const displayName = fullNameInput.value.trim();

    if (selectedRole === "student") {
      studentWelcome.textContent = displayName
        ? `مرحباً بك يا ${displayName} (زبون)`
        : "مرحباً بك أيها الزبون";
      showScreen("student-screen");
      setTimeout(() => map.invalidateSize(), 120);
    } else {
      driverWelcome.textContent = displayName
        ? `مرحباً بك يا ${displayName} (سائق)`
        : "مرحباً بك أيها السائق";
      showScreen("driver-screen");
    }
  });

  logoutButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      showScreen("auth-screen");
    });
  });

  // ==================== منطق واجهة الزبون والخريطة ====================
  const campusEl = document.getElementById("campus");
  const muniEl = document.getElementById("muni");
  const stGroupEl = document.getElementById("st-group");
  const stShareEl = document.getElementById("st-share");
  const gpsBadgeEl = document.getElementById("gps-badge");
  const gmapsDirBtn = document.getElementById("gmaps-dir-btn");
  const studentNoteEl = document.getElementById("student-note");

  const map = L.map("map").setView([36.7538, 2.9875], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap"
  }).addTo(map);

  const startMarker = L.circleMarker([36.7169, 3.1806], {
    radius: 8,
    color: "#0f3d2e",
    fillColor: "#10b981",
    fillOpacity: 0.9
  }).addTo(map);

  const endMarker = L.circleMarker([36.7538, 2.9875], {
    radius: 9,
    color: "#1e3a8a",
    fillColor: "#2563eb",
    fillOpacity: 0.9
  }).addTo(map);

  const line = L.polyline(
    [
      [36.7169, 3.1806],
      [36.7538, 2.9875]
    ],
    { color: "#0f3d2e", weight: 4, dashArray: "6, 6" }
  ).addTo(map);

  function fmtDzd(val) {
    return Number(val).toLocaleString("en-US") + " دج";
  }

  function updateStudentTrip() {
    const cOpt = campusEl.options[campusEl.selectedIndex];
    const mOpt = muniEl.options[muniEl.selectedIndex];

    const destLat = parseFloat(cOpt.dataset.lat);
    const destLng = parseFloat(cOpt.dataset.lng);
    const startLat = userCoords ? userCoords.lat : parseFloat(mOpt.dataset.lat);
    const startLng = userCoords ? userCoords.lng : parseFloat(mOpt.dataset.lng);

    const share = Math.round(parseInt(mOpt.dataset.cost, 10) / 4);
    stGroupEl.textContent = `4/4 طلبة • ${mOpt.value} ◀ ${cOpt.textContent} • ${selectedSlot}`;
    stShareEl.textContent = `${fmtDzd(share)} / شهر`;

    startMarker.setLatLng([startLat, startLng]);
    endMarker.setLatLng([destLat, destLng]);
    line.setLatLngs([
      [startLat, startLng],
      [destLat, destLng]
    ]);
    map.fitBounds(line.getBounds(), { padding: [25, 25] });

    gmapsDirBtn.href =
      `https://www.google.com/maps/dir/?api=1&origin=${startLat},${startLng}` +
      `&destination=${destLat},${destLng}&travelmode=driving`;
  }

  document.querySelectorAll("#slot-row .chip-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#slot-row .chip-btn").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      selectedSlot = btn.dataset.slot;
      updateStudentTrip();
    });
  });

  campusEl.addEventListener("change", updateStudentTrip);
  muniEl.addEventListener("change", updateStudentTrip);

  document.getElementById("gps-btn").addEventListener("click", () => {
    if (!navigator.geolocation) {
      gpsBadgeEl.textContent = "غير مدعوم";
      studentNoteEl.textContent = "المتصفح لا يدعم تحديد الموقع؛ يمكنك فتح التوجيه في خرائط جوجل مباشرة.";
      return;
    }
    gpsBadgeEl.textContent = "جارٍ طلب الإذن...";
    studentNoteEl.textContent = "يرجى السماح بالوصول للموقع من نافذة الهاتف.";

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        userCoords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6))
        };
        gpsBadgeEl.textContent = "GPS مفعّل ✓";
        studentNoteEl.textContent =
          `تم تحديد موقعك (${userCoords.lat}, ${userCoords.lng}). اضغط "الوصول للوجهة في خرائط جوجل" لفتح المسار.`;
        updateStudentTrip();
      },
      () => {
        gpsBadgeEl.textContent = "الإذن مرفوض";
        studentNoteEl.textContent = "تم رفض إذن الموقع أو تعذّر الوصول لـ GPS. تأكد من تفعيل الموقع في الهاتف.";
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  document.getElementById("share-parent-btn").addEventListener("click", () => {
    studentNoteEl.textContent = "تم تجهيز رابط تتبع الرحلة مع رمز التحقق لمشاركته مع الولي.";
  });

  // ==================== منطق واجهة السائق ====================
  const driverDepositEl = document.getElementById("driver-deposit");
  const driverMeterEl = document.getElementById("driver-meter");
  const driverDepositTextEl = document.getElementById("driver-deposit-text");
  const driverNoteEl = document.getElementById("driver-note");

  function renderDriverDeposit() {
    const pct = Math.max(0, Math.min(100, (deposit / MAX_DEPOSIT) * 100));
    driverDepositEl.textContent = fmtDzd(deposit);
    driverMeterEl.style.width = pct + "%";

    if (deposit === MAX_DEPOSIT) {
      driverMeterEl.style.backgroundColor = "#059669";
      driverDepositTextEl.textContent = "0 تأخيرات مسجلة هذا الشهر.";
      driverNoteEl.textContent = "العقد نشط: رصيد الأمان كامل ولم يتم تسجيل أي اقتطاع لصالح الطلبة.";
    } else if (deposit > 0) {
      const cut = MAX_DEPOSIT - deposit;
      const each = Math.round(cut / 4);
      driverMeterEl.style.backgroundColor = "#b45309";
      driverDepositTextEl.textContent = `خُصم ${fmtDzd(cut)} ووُزّع ${fmtDzd(each)} لكل طالب من الأربعة.`;
      driverNoteEl.textContent = `تم خصم ${fmtDzd(cut)} من رصيد الأمان وتوزيع ${fmtDzd(each)} لكل طالب.`;
    } else {
      driverMeterEl.style.backgroundColor = "#b91c1c";
      driverDepositTextEl.textContent = "نفد رصيد الأمان — يُحوّل المسار لسائق احتياطي.";
      driverNoteEl.textContent = "تم استنفاد رصيد الأمان وتعليق العقد لحماية الطلبة.";
    }
  }

  document.getElementById("driver-delay-btn").addEventListener("click", () => {
    if (deposit > 0) {
      deposit = Math.max(0, deposit - 1000);
      renderDriverDeposit();
    }
  });

  document.getElementById("driver-reset-btn").addEventListener("click", () => {
    deposit = MAX_DEPOSIT;
    renderDriverDeposit();
  });

  syncAuthButtonLabel();
  updateStudentTrip();
  renderDriverDeposit();
})();
