(function () {
  const {
    communes,
    communeCoords,
    campusCoords,
    pricingConfig,
    sampleStudents,
    sampleDrivers,
    kpis,
    pitchDeck
  } = window.STUDRIVE_DATA;

  const campusDestinations = {
    "دالي إبراهيم": "جامعة الجزائر 3 دالي إبراهيم، الجزائر العاصمة",
    "بن عكنون": "جامعة الجزائر 3 بن عكنون، الجزائر العاصمة"
  };

  const state = {
    view: "demo",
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

  const geoState = {
    coords: null,
    error: null
  };

  let mapInstance = null;
  let originMarker = null;
  let destMarker = null;
  let routeLine = null;

  const els = {
    tabDemo: document.getElementById("tabDemo"),
    tabPitch: document.getElementById("tabPitch"),
    demoSection: document.getElementById("demoSection"),
    pitchSection: document.getElementById("pitchSection"),
    kpiGrid: document.getElementById("kpiGrid"),
    pitchSlides: document.getElementById("pitchSlides"),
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

  function haversineKm([lat1, lon1], [lat2, lon2]) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  function estimateRoute(originLatLng, destLatLng, departureTime) {
    const straightKm = haversineKm(originLatLng, destLatLng);
    const roadFactor = 1.3;
    const distanceKm = +(straightKm * roadFactor).toFixed(1);

    const isPeak = departureTime === "07:30" || departureTime === "17:00";
    const avgSpeedKmh = isPeak ? 22 : 30;
    const rawMinutes = Math.round((distanceKm / avgSpeedKmh) * 60);
    const minMinutes = Math.max(5, rawMinutes - 3);
    const maxMinutes = Math.max(minMinutes + 4, rawMinutes + 5);

    return {
      distanceKm,
      durationLabel: `${minMinutes} - ${maxMinutes} دقيقة${isPeak ? " (ذروة)" : ""}`
    };
  }

  function getCurrentRouteMetrics() {
    const originLatLng = geoState.coords
      ? [geoState.coords.latitude, geoState.coords.longitude]
      : communeCoords[state.commune] || [36.7015, 3.0685];
    const destLatLng = campusCoords[state.campus] || [36.7495, 2.9995];
    return estimateRoute(originLatLng, destLatLng, state.time);
  }

  function initMap() {
    const mapEl = document.getElementById("mapCanvas");
    if (!mapEl || typeof L === "undefined" || mapInstance) return;

    const initialCenter = campusCoords[state.campus] || [36.75, 3.0];
    mapInstance = L.map("mapCanvas", { zoomControl: true }).setView(initialCenter, 12);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap"
    }).addTo(mapInstance);
  }

  function updateMap() {
    if (!mapInstance && typeof L !== "undefined") {
      initMap();
    }
    if (!mapInstance) return;

    const originLatLng = geoState.coords
      ? [geoState.coords.latitude, geoState.coords.longitude]
      : communeCoords[state.commune] || [36.7015, 3.0685];

    const destLatLng = campusCoords[state.campus] || [36.7495, 2.9995];
    const originLabel = geoState.coords ? "موقع الهاتف الحالي" : `نقطة الانطلاق: ${state.commune}`;
    const destLabel = `الوجهة: جامعة الجزائر 3 — ${state.campus}`;

    if (!originMarker) {
      originMarker = L.circleMarker(originLatLng, {
        radius: 8,
        color: "#0f766e",
        fillColor: "#0f766e",
        fillOpacity: 0.9
      }).addTo(mapInstance);
    } else {
      originMarker.setLatLng(originLatLng);
    }
    originMarker.bindPopup(originLabel);

    if (!destMarker) {
      destMarker = L.marker(destLatLng).addTo(mapInstance);
    } else {
      destMarker.setLatLng(destLatLng);
    }
    destMarker.bindPopup(destLabel);

    const points = [originLatLng, destLatLng];
    if (!routeLine) {
      routeLine = L.polyline(points, {
        color: "#0f766e",
        weight: 3,
        dashArray: "6, 6"
      }).addTo(mapInstance);
    } else {
      routeLine.setLatLngs(points);
    }

    const bounds = L.latLngBounds(points);
    mapInstance.fitBounds(bounds, { padding: [28, 28], maxZoom: 14 });
  }

  function renderRouteMetrics() {
    const metricsEl = document.getElementById("routeMetrics");
    if (!metricsEl) return;

    const { distanceKm, durationLabel } = getCurrentRouteMetrics();
    const sourceText = geoState.coords ? "موقع الهاتف" : state.commune;

    metricsEl.innerHTML = `
      <span><strong>المسافة التقديرية (${sourceText}):</strong> ~${distanceKm} كم</span>
      <span><strong>مدة الوصول التقريبية:</strong> ${durationLabel}</span>
    `;
  }

  function buildGoogleMapsUrl() {
    const dest = encodeURIComponent(campusDestinations[state.campus] || "جامعة الجزائر 3");
    if (geoState.coords) {
      const { latitude, longitude } = geoState.coords;
      return `https://www.google.com/maps/dir/?api=1&origin=${latitude},${longitude}&destination=${dest}&travelmode=driving`;
    }
    const origin = encodeURIComponent(`${state.commune}، الجزائر العاصمة`);
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&travelmode=driving`;
  }

  function renderGeoSection() {
    const badge = document.getElementById("geoStatusBadge");
    const details = document.getElementById("geoDetails");
    const linkEl = document.getElementById("gmapsDirLink");

    if (linkEl) {
      linkEl.href = buildGoogleMapsUrl();
    }

    if (badge && details) {
      if (geoState.coords) {
        const { latitude, longitude, accuracy } = geoState.coords;
        badge.textContent = "متصل";
        badge.className = "pill safe";
        details.innerHTML = `
          <span><strong>الإحداثيات الحالية:</strong> ${latitude.toFixed(5)}, ${longitude.toFixed(5)}</span>
          <span><strong>الدقة التقريبية:</strong> ±${Math.round(accuracy)} متر</span>
        `;
      } else if (geoState.error) {
        badge.textContent = "تنبيه";
        badge.className = "pill";
        details.innerHTML = `<span>${geoState.error}</span>`;
      } else {
        badge.textContent = "غير مفعّل";
        badge.className = "pill";
        details.innerHTML = `<span><strong>نقطة الانطلاق التقديرية:</strong> ${state.commune} (الجزائر العاصمة)</span>`;
      }
    }

    renderRouteMetrics();
    renderPricing();
    updateMap();
  }

  function renderView() {
    const isDemo = state.view === "demo";
    els.demoSection.classList.toggle("hidden", !isDemo);
    els.pitchSection.classList.toggle("hidden", isDemo);
    els.tabDemo.classList.toggle("active", isDemo);
    els.tabPitch.classList.toggle("active", !isDemo);
    if (isDemo && mapInstance) {
      setTimeout(() => mapInstance.invalidateSize(), 50);
    }
  }

  function renderPitch() {
    const { activeSquads, studentsPerSquad, monthlyFeePerStudent, examPassFeePerStudent, roadmap } =
      window.STUDRIVE_DATA.revenueModel;

    const totalStudents = activeSquads * studentsPerSquad;
    const perStudentFee = state.plan === "exams" ? examPassFeePerStudent : monthlyFeePerStudent;
    const monthlyGross = totalStudents * perStudentFee;
    const annualRunRate = monthlyGross * 9;

    els.kpiGrid.innerHTML = kpis
      .map(
        (item) => `
        <div class="kpi-card">
          <div class="kpi-label">${item.label}</div>
          <div class="kpi-value">${item.value}</div>
          <div class="kpi-note">${item.note}</div>
        </div>`
      )
      .join("");

    els.pitchSlides.innerHTML = pitchDeck
      .map(
        (slide) => `
        <article class="card slide-card">
          <span class="slide-num">المحور ${slide.number}</span>
          <h3>${slide.title}</h3>
          <p>${slide.body}</p>
        </article>`
      )
      .join("");

    document.getElementById("revenueBox").innerHTML = `
      <p style="margin:0 0 10px;color:var(--muted);font-size:0.9rem;">
        المسار الحالي: <strong>${state.campus}</strong> — النمط المحدد في الحاسبة: <strong>${
          state.plan === "exams" ? "اشتراك فترة الامتحانات" : "اتفاق شهري"
        }</strong>
      </p>
      <table class="revenue-table">
        <thead>
          <tr>
            <th>المؤشر المالي</th>
            <th>الافتراض / القيمة</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>عدد المجموعات الرباعية النشطة (افتراضي)</td>
            <td>${activeSquads} مجموعة (${totalStudents} طالب)</td>
          </tr>
          <tr>
            <td>رسوم المنصة التقديرية للطالب للدورة</td>
            <td>${perStudentFee.toLocaleString("ar-DZ")} دج</td>
          </tr>
          <tr>
            <td>الإيراد التقديري للدورة الحالية</td>
            <td class="revenue-highlight">${monthlyGross.toLocaleString("ar-DZ")} دج</td>
          </tr>
          <tr>
            <td>التقدير السنوي (9 أشهر دراسية نشطة)</td>
            <td class="revenue-highlight">${annualRunRate.toLocaleString("ar-DZ")} دج</td>
          </tr>
        </tbody>
      </table>
    `;

    document.getElementById("roadmapGrid").innerHTML = roadmap
      .map(
        (step) => `
        <div class="roadmap-card">
          <span class="roadmap-tag">${step.timeline}</span>
          <h3>${step.phase}</h3>
          <p>${step.details}</p>
        </div>`
      )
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
    const { perKmRate, roundTo } = pricingConfig || { perKmRate: 25, roundTo: 10 };
    const { distanceKm } = getCurrentRouteMetrics();

    const distanceComponent = Math.round((distanceKm * perKmRate) / roundTo) * roundTo;
    const farePerTrip = selected.baseFare + distanceComponent;

    const sessions = state.plan === "exams" ? 12 : 22;
    const discountRate = state.plan === "exams" ? 0.15 : 0.1;
    const gross = farePerTrip * sessions;
    const net = Math.round(gross * (1 - discountRate));

    const originSource = geoState.coords ? "موقع الهاتف" : state.commune;

    els.pricingSummary.innerHTML = `
      <div class="price-line"><span>قاعدة الانطلاق (${selected.name})</span><span>${selected.baseFare} دج</span></div>
      <div class="price-line"><span>مساهمة المسافة (~${distanceKm} كم من ${originSource})</span><span>+${distanceComponent} دج</span></div>
      <div class="price-line"><span>سعر الرحلة التقديري</span><span>${farePerTrip} دج</span></div>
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

  els.tabDemo.addEventListener("click", () => {
    state.view = "demo";
    renderView();
  });

  els.tabPitch.addEventListener("click", () => {
    state.view = "pitch";
    renderPitch();
    renderView();
  });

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

  els.campusSelect.addEventListener("change", () => {
    state.campus = els.campusSelect.value;
    renderSquad();
    renderGeoSection();
    renderPitch();
  });

  els.communeSelect.addEventListener("change", () => {
    state.commune = els.communeSelect.value;
    renderSquad();
    renderGeoSection();
  });

  els.timeSelect.addEventListener("change", () => {
    state.time = els.timeSelect.value;
    renderSquad();
    renderRouteMetrics();
  });

  els.planSelect.addEventListener("change", () => {
    state.plan = els.planSelect.value;
    renderPricing();
    renderPitch();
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
    renderGeoSection();
    renderPitch();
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

  document.getElementById("btnLocateMe")?.addEventListener("click", () => {
    if (!("geolocation" in navigator)) {
      geoState.error = "المتصفح الحالي لا يدعم خدمة تحديد الموقع (Geolocation).";
      renderGeoSection();
      return;
    }

    geoState.error = "جاري طلب إذن الموقع وتحديد الإحداثيات...";
    renderGeoSection();

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        geoState.error = null;
        geoState.coords = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy
        };
        renderGeoSection();
        setFeedback("تم تحديد موقع الهاتف وتحديث المسافة والسعر ورابط خرائط جوجل.");
      },
      (err) => {
        geoState.coords = null;
        if (err.code === err.PERMISSION_DENIED) {
          geoState.error = "تم رفض إذن الموقع؛ سيتم الاعتماد على البلدية المختارة كمنطلق.";
        } else {
          geoState.error = "تعذر الحصول على الموقع حالياً؛ يمكنك المحاولة مجدداً أو اختيار البلدية.";
        }
        renderGeoSection();
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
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
  renderView();
  renderPitch();
  renderMeta();
  renderSquad();
  renderGeoSection();
})();
