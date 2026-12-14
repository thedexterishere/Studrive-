(function () {
  const STORAGE_KEY = "studrive_state_v1";

  const MUNI_CENTERS = {
    "باب الزوار": { lat: 36.7169, lng: 3.1806 },
    "القبة": { lat: 36.7236, lng: 3.0889 },
    "بئر مراد رايس": { lat: 36.7428, lng: 3.0506 },
    "الشراقة": { lat: 36.7586, lng: 2.9614 }
  };

  const defaultState = {
    requests: [],
    driverProfile: null,
    driverDeposit: 5000
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      return {
        requests: Array.isArray(parsed.requests) ? parsed.requests : [],
        driverProfile: parsed.driverProfile || null,
        driverDeposit: typeof parsed.driverDeposit === "number" ? parsed.driverDeposit : 5000
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  let state = loadState();
  let currentRole = "student";
  let currentUserLabel = "";
  let draftCoords = null;

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  // ==================== الشاشات والتسجيل ====================
  const screens = {
    auth: document.getElementById("auth-screen"),
    student: document.getElementById("student-screen"),
    driver: document.getElementById("driver-screen"),
    admin: document.getElementById("admin-screen")
  };

  function switchScreen(name) {
    Object.values(screens).forEach((s) => s.classList.remove("active"));
    screens[name].classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (name === "student") {
      setTimeout(() => map.invalidateSize(), 120);
      renderStudentView();
    } else if (name === "driver") {
      renderDriverView();
    } else if (name === "admin") {
      renderAdminView();
    }
  }

  const modeTabs = document.querySelectorAll(".mode-tab");
  const roleBtns = document.querySelectorAll(".role-btn");
  const authNameWrap = document.getElementById("auth-name-wrap");
  const authSubmit = document.getElementById("auth-submit");
  const authForm = document.getElementById("auth-form");

  modeTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      modeTabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      authNameWrap.style.display = tab.dataset.mode === "register" ? "block" : "none";
    });
  });

  roleBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      roleBtns.forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      currentRole = btn.dataset.role;
      authSubmit.textContent = currentRole === "student" ? "دخول كزبون" : "دخول كسائق";
    });
  });

  authForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const typedName = document.getElementById("auth-fullname").value.trim();
    const contact = document.getElementById("auth-contact").value.trim();
    currentUserLabel = typedName || contact;

    if (currentRole === "student") {
      document.getElementById("student-title").textContent = `مرحباً بك يا ${currentUserLabel}`;
      switchScreen("student");
    } else {
      document.getElementById("driver-title").textContent = `مرحباً بك يا ${currentUserLabel}`;
      switchScreen("driver");
    }
  });

  document.querySelectorAll(".logout-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchScreen("auth"));
  });

  document.getElementById("open-admin-btn").addEventListener("click", () => {
    switchScreen("admin");
  });

  // ==================== تجميع كل 4 طلبة متقاربين في البلدية ====================
  function distanceKm(a, b) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const x =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }

  function clusterMunicipalityRequests(muniRequests) {
    const remaining = [...muniRequests];
    const fullGroups = [];
    let groupIndex = 1;

    while (remaining.length >= 4) {
      const anchor = remaining.shift();
      remaining.sort((r1, r2) => distanceKm(anchor.coords, r1.coords) - distanceKm(anchor.coords, r2.coords));
      const groupMembers = [anchor, ...remaining.splice(0, 3)];
      const groupId = `${muniRequests[0].muni}-G${groupIndex++}`;

      const acceptedOffer = groupMembers.find((m) => m.offerPrice)?.offerPrice || null;
      const confirmedCount = groupMembers.filter((m) => m.confirmed).length;

      fullGroups.push({
        id: groupId,
        muni: anchor.muni,
        members: groupMembers,
        offerPrice: acceptedOffer,
        confirmedCount
      });
    }

    return { fullGroups, waiting: remaining };
  }

  function buildAllClusters() {
    const byMuni = {};
    state.requests.forEach((req) => {
      if (!byMuni[req.muni]) byMuni[req.muni] = [];
      byMuni[req.muni].push(req);
    });

    const result = {};
    Object.keys(byMuni).forEach((muni) => {
      result[muni] = clusterMunicipalityRequests(byMuni[muni]);
    });
    return result;
  }

  // ==================== الخريطة ====================
  const map = L.map("student-map").setView([36.7538, 2.9875], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap"
  }).addTo(map);

  const gmapsLinkEl = document.getElementById("student-gmaps-link");

  function syncStudentMap(originCoords, destCoords) {
    const oLat = originCoords ? originCoords.lat : 36.7169;
    const oLng = originCoords ? originCoords.lng : 3.1806;
    const dLat = destCoords ? destCoords.lat : 36.7538;
    const dLng = destCoords ? destCoords.lng : 2.9875;

    map.setView([(oLat + dLat) / 2, (oLng + dLng) / 2], 12);
    gmapsLinkEl.href =
      `https://www.google.com/maps/dir/?api=1&origin=${oLat},${oLng}&destination=${dLat},${dLng}&travelmode=driving`;
  }

  // ==================== واجهة الزبون ====================
  const requestForm = document.getElementById("group-request-form");
  const openReqBtn = document.getElementById("open-request-form-btn");
  const cancelReqBtn = document.getElementById("cancel-request-btn");
  const stGpsBtn = document.getElementById("st-gps-btn");
  const stCoordsLabel = document.getElementById("st-coords-label");
  const stUniSelect = document.getElementById("st-uni");
  const stMuniSelect = document.getElementById("st-muni");

  openReqBtn.addEventListener("click", () => {
    const show = requestForm.style.display === "none";
    requestForm.style.display = show ? "block" : "none";
    if (currentUserLabel && !document.getElementById("st-fullname").value) {
      document.getElementById("st-fullname").value = currentUserLabel;
    }
  });

  cancelReqBtn.addEventListener("click", () => {
    requestForm.style.display = "none";
  });

  stGpsBtn.addEventListener("click", () => {
    if (!navigator.geolocation) {
      stCoordsLabel.textContent = "المتصفح لا يدعم GPS";
      return;
    }
    stCoordsLabel.textContent = "جارٍ طلب إذن الموقع...";
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        draftCoords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6))
        };
        stCoordsLabel.textContent = `تم تحديد موقعك: (${draftCoords.lat}, ${draftCoords.lng})`;
        const uOpt = stUniSelect.options[stUniSelect.selectedIndex];
        syncStudentMap(draftCoords, {
          lat: parseFloat(uOpt.dataset.destLat),
          lng: parseFloat(uOpt.dataset.destLng)
        });
      },
      () => {
        stCoordsLabel.textContent = "لم يتم منح إذن الموقع؛ سيُستخدم موقع البلدية.";
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  stUniSelect.addEventListener("change", () => {
    const uOpt = stUniSelect.options[stUniSelect.selectedIndex];
    syncStudentMap(draftCoords, {
      lat: parseFloat(uOpt.dataset.destLat),
      lng: parseFloat(uOpt.dataset.destLng)
    });
  });

  requestForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const fullname = document.getElementById("st-fullname").value.trim();
    const phone = document.getElementById("st-phone").value.trim();
    const muni = stMuniSelect.value;
    const uni = stUniSelect.value;
    const uOpt = stUniSelect.options[stUniSelect.selectedIndex];
    const destCoords = {
      lat: parseFloat(uOpt.dataset.destLat),
      lng: parseFloat(uOpt.dataset.destLng)
    };

    const center = MUNI_CENTERS[muni] || { lat: 36.7538, lng: 2.9875 };
    const coords = draftCoords || {
      lat: Number((center.lat + (Math.random() - 0.5) * 0.012).toFixed(6)),
      lng: Number((center.lng + (Math.random() - 0.5) * 0.012).toFixed(6))
    };

    const newReq = {
      id: "REQ-" + Date.now() + "-" + Math.floor(Math.random() * 100),
      fullname,
      phone,
      muni,
      uni,
      coords,
      destCoords,
      offerPrice: null,
      confirmed: false
    };

    state.requests.push(newReq);
    saveState();

    draftCoords = null;
    stCoordsLabel.textContent = "تم حفظ الطلب ضمن البلدية — بانتظار اكتمال 4 طلبة متقاربين.";
    requestForm.style.display = "none";
    requestForm.reset();

    syncStudentMap(coords, destCoords);
    renderStudentView();
  });

  function renderStudentView() {
    const clusters = buildAllClusters();
    const groupsContainer = document.getElementById("student-groups-list");
    const notifContainer = document.getElementById("student-notifications-list");

    const munis = Object.keys(clusters);
    if (!munis.length) {
      groupsContainer.innerHTML = '<p class="muted">لا توجد طلبات مسجلة بعد. اضغط على زر "طلب مجموعة" لإضافة طلب.</p>';
      notifContainer.innerHTML = '<p class="muted">لا توجد إشعارات جديدة حالياً.</p>';
      return;
    }

    let groupsHtml = "";
    let notifsHtml = "";

    munis.forEach((muni) => {
      const { fullGroups, waiting } = clusters[muni];

      fullGroups.forEach((grp) => {
        const chips = grp.members
          .map((m) => `<span class="member-chip">${escapeHtml(m.fullname)} (${escapeHtml(m.uni)})</span>`)
          .join("");

        groupsHtml += `
          <div class="group-card">
            <strong>مجموعة مكتملة (4/4) — ${escapeHtml(muni)}</strong>
            <div class="member-chips">${chips}</div>
            <p class="muted small">
              ${grp.offerPrice ? `عرض السائق الشهري للمجموعة: <strong>${Number(grp.offerPrice).toLocaleString("en-US")} دج</strong> (${Math.round(grp.offerPrice / 4).toLocaleString("en-US")} دج / طالب)` : "بانتظار قبول سائق وتحديد السعر الشهري."}
            </p>
          </div>
        `;

        if (grp.offerPrice) {
          const monthlyShare = Math.round(grp.offerPrice / 4).toLocaleString("en-US");
          const allConfirmed = grp.members.every((m) => m.confirmed);
          notifsHtml += `
            <div class="notif-card">
              <strong>إشعار تكوّن المجموعة وتوفر السائق (${escapeHtml(muni)})</strong>
              <p class="muted small">
                تكونت المجموعة من 4 طلبة متقاربين وحدد السائق الاشتراك الشهري بـ <strong>${monthlyShare} دج / شهر</strong> لكل طالب. هل تؤكد الدخول إلى هذه المجموعة وتأكيد الاشتراك الشهري؟
              </p>
              <div class="actions-row">
                <button type="button" class="btn btn-green btn-sm" onclick="window.__confirmGroup('${escapeJs(grp.id)}')">
                  ${allConfirmed ? "تم تأكيد الدخول والاشتراك ✓" : "تأكيد الدخول وتأكيد الاشتراك الشهري"}
                </button>
              </div>
            </div>
          `;
        }
      });

      if (waiting.length) {
        const waitNames = waiting.map((w) => escapeHtml(w.fullname)).join("، ");
        groupsHtml += `
          <div class="group-card">
            <strong>قائمة الانتظار في ${escapeHtml(muni)} (${waiting.length}/4)</strong>
            <p class="muted small">الطلبة المنتظرون: ${waitNames} — سيتم ضم كل 4 متقاربين تلقائياً عند اكتمال العدد.</p>
          </div>
        `;
      }
    });

    groupsContainer.innerHTML = groupsHtml;
    notifContainer.innerHTML =
      notifsHtml ||
      '<p class="muted">طلبك مسجل في المجموعة؛ سيصلك إشعار هنا لتأكيد الدخول والاشتراك الشهري فور قبول سائق وتحديد السعر.</p>';
  }

  window.__confirmGroup = function (groupId) {
    const clusters = buildAllClusters();
    Object.values(clusters).forEach(({ fullGroups }) => {
      fullGroups.forEach((grp) => {
        if (grp.id === groupId) {
          grp.members.forEach((m) => {
            const target = state.requests.find((r) => r.id === m.id);
            if (target) target.confirmed = true;
          });
        }
      });
    });
    saveState();
    renderStudentView();
  };

  // ==================== واجهة السائق ====================
  const driverRegForm = document.getElementById("driver-reg-form");
  const driverRegCard = document.getElementById("driver-reg-card");
  const driverActiveCard = document.getElementById("driver-active-card");
  const drMuniSelect = document.getElementById("dr-muni-select");

  function readFileAsDataUrl(file) {
    return new Promise((resolve) => {
      if (!file) return resolve("");
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  }

  driverRegForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fullname = document.getElementById("dr-fullname").value.trim();
    const phone = document.getElementById("dr-phone").value.trim();
    const model = document.getElementById("dr-model").value.trim();
    const year = document.getElementById("dr-year").value.trim();
    const vin = document.getElementById("dr-vin").value.trim();
    const fileInput = document.getElementById("dr-carte-grise");
    const carteGriseImg = await readFileAsDataUrl(fileInput.files[0]);

    state.driverProfile = {
      fullname,
      phone,
      model,
      year,
      vin,
      carteGriseImg,
      status: "pending"
    };
    saveState();
    renderDriverView();
  });

  function renderDriverView() {
    if (!state.driverProfile) {
      driverRegCard.style.display = "block";
      driverActiveCard.style.display = "none";
      return;
    }

    driverRegCard.style.display = "none";
    driverActiveCard.style.display = "block";

    const badge = document.getElementById("driver-approval-badge");
    const desc = document.getElementById("driver-status-desc");
    const matchingArea = document.getElementById("driver-matching-area");

    badge.className = "status-badge";
    if (state.driverProfile.status === "pending") {
      badge.textContent = "في انتظار قبول الإدارة";
      desc.textContent = `تم إرسال ملف السائق (${state.driverProfile.fullname}) وصورة البطاقة الرمادية؛ يمكنك فتح "لوحة الإدارة" من شاشة الدخول لقبول الحساب.`;
      matchingArea.style.display = "none";
    } else if (state.driverProfile.status === "rejected") {
      badge.textContent = "مرفوض من الإدارة";
      badge.classList.add("rejected");
      desc.textContent = "تم رفض طلب التسجيل من طرف الإدارة.";
      matchingArea.style.display = "none";
    } else {
      badge.textContent = "مقبول ✓";
      badge.classList.add("approved");
      desc.textContent = `تم قبول حسابك (${state.driverProfile.fullname} — ${state.driverProfile.model} ${state.driverProfile.year}). اختر البلدية لاستعراض المجموعات ووضع عرضك الشهري.`;
      matchingArea.style.display = "block";
      renderDriverGroupsForMuni();
    }

    document.getElementById("dr-deposit-val").textContent =
      Number(state.driverDeposit).toLocaleString("en-US") + " دج";
  }

  function renderDriverGroupsForMuni() {
    const muni = drMuniSelect.value;
    const clusters = buildAllClusters();
    const muniData = clusters[muni] || { fullGroups: [], waiting: [] };
    const listEl = document.getElementById("driver-groups-list");

    if (!muniData.fullGroups.length) {
      listEl.innerHTML = `<p class="muted small">لا توجد مجموعات مكتملة (4/4) في ${escapeHtml(muni)} حالياً (المنتظرون: ${muniData.waiting.length}).</p>`;
      return;
    }

    listEl.innerHTML = muniData.fullGroups
      .map((grp) => {
        const names = grp.members.map((m) => `${escapeHtml(m.fullname)} (${escapeHtml(m.uni)})`).join(" • ");
        const inputId = `offer-${grp.id}`;
        const defaultOffer = grp.offerPrice || 20000;
        return `
          <div class="group-card">
            <strong>مجموعة ${escapeHtml(grp.id)} (4 طلبة متقاربين)</strong>
            <p class="muted small">${names}</p>
            <div class="offer-row">
              <input type="number" id="${escapeHtml(inputId)}" value="${defaultOffer}" min="4000" step="500" placeholder="السعر الشهري (دج)" />
              <button type="button" class="btn btn-green btn-sm" onclick="window.__sendOffer('${escapeJs(grp.id)}', '${escapeJs(inputId)}')">
                إرسال العرض للطلبة
              </button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  drMuniSelect.addEventListener("change", renderDriverGroupsForMuni);

  window.__sendOffer = function (groupId, inputId) {
    const val = parseInt(document.getElementById(inputId).value, 10);
    if (!val || val <= 0) return;

    const clusters = buildAllClusters();
    Object.values(clusters).forEach(({ fullGroups }) => {
      fullGroups.forEach((grp) => {
        if (grp.id === groupId) {
          grp.members.forEach((m) => {
            const req = state.requests.find((r) => r.id === m.id);
            if (req) {
              req.offerPrice = val;
              req.confirmed = false;
            }
          });
        }
      });
    });

    saveState();
    renderDriverGroupsForMuni();
    alert("تم إرسال العرض الشهري للطلبة؛ سيظهر لهم إشعار لتأكيد الدخول والاشتراك.");
  };

  document.getElementById("dr-sim-delay-btn").addEventListener("click", () => {
    state.driverDeposit = Math.max(0, state.driverDeposit - 1000);
    saveState();
    renderDriverView();
  });

  // ==================== واجهة الإدارة ====================
  function renderAdminView() {
    const container = document.getElementById("admin-drivers-list");
    if (!state.driverProfile) {
      container.innerHTML = '<p class="muted">لا توجد طلبات سائقين حالياً.</p>';
      return;
    }

    const d = state.driverProfile;
    const imgHtml = d.carteGriseImg
      ? `<img src="${d.carteGriseImg}" alt="البطاقة الرمادية" class="carte-preview" />`
      : '<p class="muted small">لم يتم إرفاق صورة.</p>';

    container.innerHTML = `
      <div class="admin-driver-card">
        <strong>${escapeHtml(d.fullname)} — هاتف: ${escapeHtml(d.phone)}</strong>
        <p class="muted small">المركبة: ${escapeHtml(d.model)} (${escapeHtml(d.year)}) | رقم التعريف: ${escapeHtml(d.vin)}</p>
        <p class="muted small">الحالة الحالية: ${escapeHtml(d.status)}</p>
        ${imgHtml}
        <div class="actions-row">
          <button type="button" class="btn btn-green btn-sm" id="admin-approve-btn">قبول السائق</button>
          <button type="button" class="btn btn-danger btn-sm" id="admin-reject-btn">رفض</button>
        </div>
      </div>
    `;

    document.getElementById("admin-approve-btn").addEventListener("click", () => {
      state.driverProfile.status = "approved";
      saveState();
      renderAdminView();
    });

    document.getElementById("admin-reject-btn").addEventListener("click", () => {
      state.driverProfile.status = "rejected";
      saveState();
      renderAdminView();
    });
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeJs(str) {
    return String(str || "").replace(/\\/g, "\\\\").replace(/'/g, "\\
