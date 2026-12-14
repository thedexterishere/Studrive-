(function () {
  var STORAGE_KEY = "studrive_state_v2";

  var MUNI_CENTERS = {
    "باب الزوار": { lat: 36.7169, lng: 3.1806 },
    "القبة": { lat: 36.7236, lng: 3.0889 },
    "بئر مراد رايس": { lat: 36.7428, lng: 3.0506 },
    "الشراقة": { lat: 36.7586, lng: 2.9614 }
  };

  function createInitialState() {
    return {
      requests: [],
      driverProfile: null,
      driverDeposit: 5000
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      var parsed = JSON.parse(raw);
      return {
        requests: Array.isArray(parsed.requests) ? parsed.requests : [],
        driverProfile: parsed.driverProfile || null,
        driverDeposit: typeof parsed.driverDeposit === "number" ? parsed.driverDeposit : 5000
      };
    } catch (e) {
      return createInitialState();
    }
  }

  var state = loadState();
  var currentRole = "student";
  var currentUserLabel = "";
  var draftCoords = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  // ==================== الخريطة ====================
  var map = null;
  var gmapsLinkEl = document.getElementById("student-gmaps-link");

  try {
    if (window.L && document.getElementById("student-map")) {
      map = L.map("student-map").setView([36.7538, 2.9875], 12);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap"
      }).addTo(map);
    }
  } catch (e) {
    map = null;
  }

  function syncStudentMap(originCoords, destCoords) {
    var oLat = originCoords ? originCoords.lat : 36.7169;
    var oLng = originCoords ? originCoords.lng : 3.1806;
    var dLat = destCoords ? destCoords.lat : 36.7538;
    var dLng = destCoords ? destCoords.lng : 2.9875;

    if (map) {
      map.setView([(oLat + dLat) / 2, (oLng + dLng) / 2], 12);
    }
    if (gmapsLinkEl) {
      gmapsLinkEl.href =
        "https://www.google.com/maps/dir/?api=1&origin=" +
        oLat +
        "," +
        oLng +
        "&destination=" +
        dLat +
        "," +
        dLng +
        "&travelmode=driving";
    }
  }

  // ==================== الشاشات والتسجيل ====================
  var screens = {
    auth: document.getElementById("auth-screen"),
    student: document.getElementById("student-screen"),
    driver: document.getElementById("driver-screen"),
    admin: document.getElementById("admin-screen")
  };

  function switchScreen(name) {
    Object.keys(screens).forEach(function (k) {
      if (screens[k]) screens[k].classList.remove("active");
    });
    if (screens[name]) screens[name].classList.add("active");
    window.scrollTo(0, 0);

    if (name === "student") {
      if (map) {
        setTimeout(function () {
          try {
            map.invalidateSize();
          } catch (e) {}
        }, 150);
      }
      renderStudentView();
    } else if (name === "driver") {
      renderDriverView();
    } else if (name === "admin") {
      renderAdminView();
    }
  }

  var modeTabs = document.querySelectorAll(".mode-tab");
  var roleBtns = document.querySelectorAll(".role-btn");
  var authNameWrap = document.getElementById("auth-name-wrap");
  var authSubmit = document.getElementById("auth-submit");
  var authForm = document.getElementById("auth-form");

  for (var i = 0; i < modeTabs.length; i++) {
    modeTabs[i].addEventListener("click", function () {
      for (var m = 0; m < modeTabs.length; m++) {
        modeTabs[m].classList.remove("active");
      }
      this.classList.add("active");
      authNameWrap.style.display = this.getAttribute("data-mode") === "register" ? "block" : "none";
    });
  }

  for (var r = 0; r < roleBtns.length; r++) {
    roleBtns[r].addEventListener("click", function () {
      for (var b = 0; b < roleBtns.length; b++) {
        roleBtns[b].classList.remove("selected");
      }
      this.classList.add("selected");
      currentRole = this.getAttribute("data-role");
      authSubmit.textContent = currentRole === "student" ? "دخول كزبون" : "دخول كسائق";
    });
  }

  authForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var typedName = document.getElementById("auth-fullname").value.trim();
    var contact = document.getElementById("auth-contact").value.trim();
    currentUserLabel = typedName || contact;

    if (currentRole === "student") {
      document.getElementById("student-title").textContent = "مرحباً بك يا " + currentUserLabel;
      switchScreen("student");
    } else {
      document.getElementById("driver-title").textContent = "مرحباً بك يا " + currentUserLabel;
      switchScreen("driver");
    }
  });

  var logoutBtns = document.querySelectorAll(".logout-btn");
  for (var l = 0; l < logoutBtns.length; l++) {
    logoutBtns[l].addEventListener("click", function () {
      switchScreen("auth");
    });
  }

  document.getElementById("open-admin-btn").addEventListener("click", function () {
    switchScreen("admin");
  });

  // ==================== تجميع كل 4 طلبة متقاربين في البلدية ====================
  function distanceKm(a, b) {
    var toRad = function (deg) {
      return (deg * Math.PI) / 180;
    };
    var R = 6371;
    var dLat = toRad(b.lat - a.lat);
    var dLng = toRad(b.lng - a.lng);
    var x =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }

  function clusterMunicipalityRequests(muniRequests) {
    var remaining = muniRequests.slice();
    var fullGroups = [];
    var groupIndex = 1;

    while (remaining.length >= 4) {
      var anchor = remaining.shift();
      remaining.sort(function (r1, r2) {
        return distanceKm(anchor.coords, r1.coords) - distanceKm(anchor.coords, r2.coords);
      });
      var groupMembers = [anchor].concat(remaining.splice(0, 3));
      var groupId = muniRequests[0].muni + "-G" + groupIndex++;

      var acceptedOffer = null;
      for (var g = 0; g < groupMembers.length; g++) {
        if (groupMembers[g].offerPrice) {
          acceptedOffer = groupMembers[g].offerPrice;
          break;
        }
      }

      fullGroups.push({
        id: groupId,
        muni: anchor.muni,
        members: groupMembers,
        offerPrice: acceptedOffer
      });
    }

    return { fullGroups: fullGroups, waiting: remaining };
  }

  function buildAllClusters() {
    var byMuni = {};
    for (var i = 0; i < state.requests.length; i++) {
      var req = state.requests[i];
      if (!byMuni[req.muni]) byMuni[req.muni] = [];
      byMuni[req.muni].push(req);
    }

    var result = {};
    Object.keys(byMuni).forEach(function (muni) {
      result[muni] = clusterMunicipalityRequests(byMuni[muni]);
    });
    return result;
  }

  // ==================== واجهة الزبون ====================
  var requestForm = document.getElementById("group-request-form");
  var openReqBtn = document.getElementById("open-request-form-btn");
  var cancelReqBtn = document.getElementById("cancel-request-btn");
  var stGpsBtn = document.getElementById("st-gps-btn");
  var stCoordsLabel = document.getElementById("st-coords-label");
  var stUniSelect = document.getElementById("st-uni");
  var stMuniSelect = document.getElementById("st-muni");

  openReqBtn.addEventListener("click", function () {
    var isHidden = requestForm.style.display === "none" || requestForm.style.display === "";
    requestForm.style.display = isHidden ? "block" : "none";
    if (isHidden && currentUserLabel && !document.getElementById("st-fullname").value) {
      document.getElementById("st-fullname").value = currentUserLabel;
    }
  });

  cancelReqBtn.addEventListener("click", function () {
    requestForm.style.display = "none";
  });

  stGpsBtn.addEventListener("click", function () {
    if (!navigator.geolocation) {
      stCoordsLabel.textContent = "المتصفح لا يدعم GPS";
      return;
    }
    stCoordsLabel.textContent = "جارٍ طلب إذن الموقع...";
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        draftCoords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6))
        };
        stCoordsLabel.textContent = "تم تحديد موقعك: (" + draftCoords.lat + ", " + draftCoords.lng + ")";
        var uOpt = stUniSelect.options[stUniSelect.selectedIndex];
        syncStudentMap(draftCoords, {
          lat: parseFloat(uOpt.getAttribute("data-dest-lat")),
          lng: parseFloat(uOpt.getAttribute("data-dest-lng"))
        });
      },
      function () {
        stCoordsLabel.textContent = "لم يتم منح إذن الموقع؛ سيُستخدم موقع البلدية.";
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  stUniSelect.addEventListener("change", function () {
    var uOpt = stUniSelect.options[stUniSelect.selectedIndex];
    syncStudentMap(draftCoords, {
      lat: parseFloat(uOpt.getAttribute("data-dest-lat")),
      lng: parseFloat(uOpt.getAttribute("data-dest-lng"))
    });
  });

  requestForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var fullname = document.getElementById("st-fullname").value.trim();
    var phone = document.getElementById("st-phone").value.trim();
    var muni = stMuniSelect.value;
    var uni = stUniSelect.value;
    var uOpt = stUniSelect.options[stUniSelect.selectedIndex];
    var destCoords = {
      lat: parseFloat(uOpt.getAttribute("data-dest-lat")),
      lng: parseFloat(uOpt.getAttribute("data-dest-lng"))
    };

    var center = MUNI_CENTERS[muni] || { lat: 36.7538, lng: 2.9875 };
    var coords = draftCoords || {
      lat: Number((center.lat + (Math.random() - 0.5) * 0.012).toFixed(6)),
      lng: Number((center.lng + (Math.random() - 0.5) * 0.012).toFixed(6))
    };

    state.requests.push({
      id: "REQ-" + Date.now() + "-" + Math.floor(Math.random() * 100),
      fullname: fullname,
      phone: phone,
      muni: muni,
      uni: uni,
      coords: coords,
      destCoords: destCoords,
      offerPrice: null,
      confirmed: false
    });

    saveState();
    draftCoords = null;
    stCoordsLabel.textContent = "تم حفظ الطلب في البلدية — بانتظار اكتمال 4 طلبة متقاربين.";
    requestForm.style.display = "none";
    requestForm.reset();

    syncStudentMap(coords, destCoords);
    renderStudentView();
  });

  function renderStudentView() {
    var clusters = buildAllClusters();
    var groupsContainer = document.getElementById("student-groups-list");
    var notifContainer = document.getElementById("student-notifications-list");

    var munis = Object.keys(clusters);
    if (!munis.length) {
      groupsContainer.innerHTML = '<p class="muted">لا توجد طلبات مسجلة بعد. اضغط على زر "طلب مجموعة" لإضافة طلب.</p>';
      notifContainer.innerHTML = '<p class="muted">لا توجد إشعارات جديدة حالياً.</p>';
      return;
    }

    var groupsHtml = "";
    var notifsHtml = "";

    munis.forEach(function (muni) {
      var data = clusters[muni];
      data.fullGroups.forEach(function (grp) {
        var chips = grp.members
          .map(function (m) {
            return '<span class="member-chip">' + escapeHtml(m.fullname) + " (" + escapeHtml(m.uni) + ")</span>";
          })
          .join("");

        groupsHtml +=
          '<div class="group-card">' +
          "<strong>مجموعة مكتملة (4/4) — " +
          escapeHtml(muni) +
          "</strong>" +
          '<div class="member-chips">' +
          chips +
          "</div>" +
          '<p class="muted small">' +
          (grp.offerPrice
            ? "العرض الشهري للمجموعة: <strong>" +
              Number(grp.offerPrice).toLocaleString("en-US") +
              " دج</strong> (" +
              Math.round(grp.offerPrice / 4).toLocaleString("en-US") +
              " دج / طالب)"
            : "بانتظار قبول سائق وتحديد السعر الشهري.") +
          "</p>" +
          "</div>";

        if (grp.offerPrice) {
          var monthlyShare = Math.round(grp.offerPrice / 4).toLocaleString("en-US");
          var allConfirmed = grp.members.every(function (m) {
            return m.confirmed;
          });
          notifsHtml +=
            '<div class="notif-card">' +
            "<strong>إشعار تكوّن المجموعة وتوفر السائق (" +
            escapeHtml(muni) +
            ")</strong>" +
            '<p class="muted small">تكونت المجموعة من 4 طلبة متقاربين وحدد السائق الاشتراك الشهري بـ <strong>' +
            monthlyShare +
            " دج / شهر</strong> لكل طالب. هل تؤكد الدخول إلى هذه المجموعة وتأكيد الاشتراك الشهري؟</p>" +
            '<div class="actions-row">' +
            '<button type="button" class="btn btn-green btn-sm" onclick="window.__confirmGroup(\'' +
            escapeJs(grp.id) +
            "')\">" +
            (allConfirmed ? "تم تأكيد الدخول والاشتراك ✓" : "تأكيد الدخول وتأكيد الاشتراك الشهري") +
            "</button>" +
            "</div>" +
            "</div>";
        }
      });

      if (data.waiting.length) {
        var waitNames = data.waiting
          .map(function (w) {
            return escapeHtml(w.fullname);
          })
          .join("، ");
        groupsHtml +=
          '<div class="group-card">' +
          "<strong>قائمة الانتظار في " +
          escapeHtml(muni) +
          " (" +
          data.waiting.length +
          "/4)</strong>" +
          '<p class="muted small">الطلبة المنتظرون: ' +
          waitNames +
          " — سيتم ضم كل 4 متقاربين تلقائياً عند اكتمال العدد.</p>" +
          "</div>";
      }
    });

    groupsContainer.innerHTML = groupsHtml;
    notifContainer.innerHTML =
      notifsHtml ||
      '<p class="muted">طلبك مسجل في المجموعة؛ سيصلك إشعار هنا لتأكيد الدخول والاشتراك الشهري فور قبول سائق وتحديد السعر.</p>';
  }

  window.__confirmGroup = function (groupId) {
    var clusters = buildAllClusters();
    Object.keys(clusters).forEach(function (muni) {
      clusters[muni].fullGroups.forEach(function (grp) {
        if (grp.id === groupId) {
          grp.members.forEach(function (m) {
            for (var i = 0; i < state.requests.length; i++) {
              if (state.requests[i].id === m.id) {
                state.requests[i].confirmed = true;
              }
            }
          });
        }
      });
    });
    saveState();
    renderStudentView();
  };

  // ==================== واجهة السائق ====================
  var driverRegForm = document.getElementById("driver-reg-form");
  var driverRegCard = document.getElementById("driver-reg-card");
  var driverActiveCard = document.getElementById("driver-active-card");
  var drMuniSelect = document.getElementById("dr-muni-select");

  function readFileAsDataUrl(file) {
    return new Promise(function (resolve) {
      if (!file || !window.FileReader) return resolve("");
      var reader = new FileReader();
      reader.onload = function () {
        resolve(reader.result);
      };
      reader.onerror = function () {
        resolve("");
      };
      reader.readAsDataURL(file);
    });
  }

  driverRegForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var fullname = document.getElementById("dr-fullname").value.trim();
    var phone = document.getElementById("dr-phone").value.trim();
    var model = document.getElementById("dr-model").value.trim();
    var year = document.getElementById("dr-year").value.trim();
    var vin = document.getElementById("dr-vin").value.trim();
    var fileInput = document.getElementById("dr-carte-grise");
    var file = fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;

    readFileAsDataUrl(file).then(function (imgData) {
      state.driverProfile = {
        fullname: fullname,
        phone: phone,
        model: model,
        year: year,
        vin: vin,
        carteGriseImg: imgData,
        status: "pending"
      };
      saveState();
      renderDriverView();
    });
  });

  function renderDriverView() {
    if (!state.driverProfile) {
      driverRegCard.style.display = "block";
      driverActiveCard.style.display = "none";
      return;
    }

    driverRegCard.style.display = "none";
    driverActiveCard.style.display = "block";

    var badge = document.getElementById("driver-approval-badge");
    var desc = document.getElementById("driver-status-desc");
    var matchingArea = document.getElementById("driver-matching-area");

    badge.className = "status-badge";
    if (state.driverProfile.status === "pending") {
      badge.textContent = "في انتظار قبول الإدارة";
      desc.textContent =
        "تم إرسال ملف السائق (" +
        state.driverProfile.fullname +
        ')؛ يمكنك فتح "لوحة الإدارة" من شاشة الدخول لقبول الحساب.';
      matchingArea.style.display = "none";
    } else if (state.driverProfile.status === "rejected") {
      badge.textContent = "مرفوض من الإدارة";
      badge.className = "status-badge rejected";
      desc.textContent = "تم رفض طلب التسجيل من طرف الإدارة.";
      matchingArea.style.display = "none";
    } else {
      badge.textContent = "مقبول ✓";
      badge.className = "status-badge approved";
      desc.textContent =
        "تم قبول حسابك (" +
        state.driverProfile.fullname +
        " — " +
        state.driverProfile.model +
        " " +
        state.driverProfile.year +
        "). اختر البلدية لاستعراض المجموعات ووضع عرضك الشهري.";
      matchingArea.style.display = "block";
      renderDriverGroupsForMuni();
    }

    document.getElementById("dr-deposit-val").textContent =
      Number(state.driverDeposit).toLocaleString("en-US") + " دج";
  }

  function renderDriverGroupsForMuni() {
    var muni = drMuniSelect.value;
    var clusters = buildAllClusters();
    var muniData = clusters[muni] || { fullGroups: [], waiting: [] };
    var listEl = document.getElementById("driver-groups-list");

    if (!muniData.fullGroups.length) {
      listEl.innerHTML =
        '<p class="muted small">لا توجد مجموعات مكتملة (4/4) في ' +
        escapeHtml(muni) +
        " حالياً (المنتظرون: " +
        muniData.waiting.length +
        ").</p>";
      return;
    }

    listEl.innerHTML = muniData.fullGroups
      .map(function (grp) {
        var names = grp.members
          .map(function (m) {
            return escapeHtml(m.fullname) + " (" + escapeHtml(m.uni) + ")";
          })
          .join(" • ");
        var inputId = "offer-" + grp.id;
        var defaultOffer = grp.offerPrice || 20000;
        return (
          '<div class="group-card">' +
          "<strong>مجموعة " +
          escapeHtml(grp.id) +
          " (4 طلبة متقاربين)</strong>" +
          '<p class="muted small">' +
          names +
          "</p>" +
          '<div class="offer-row">' +
          '<input type="number" id="' +
          escapeHtml(inputId) +
          '" value="' +
          defaultOffer +
          '" min="4000" step="500" placeholder="السعر الشهري (دج)" />' +
          '<button type="button" class="btn btn-green btn-sm" onclick="window.__sendOffer(\'' +
          escapeJs(grp.id) +
          "', '" +
          escapeJs(inputId) +
          "')\">إرسال العرض للطلبة</button>" +
          "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  drMuniSelect.addEventListener("change", renderDriverGroupsForMuni);

  window.__sendOffer = function (groupId, inputId) {
    var val = parseInt(document.getElementById(inputId).value, 10);
    if (!val || val <= 0) return;

    var clusters = buildAllClusters();
    Object.keys(clusters).forEach(function (muni) {
      clusters[muni].fullGroups.forEach(function (grp) {
        if (grp.id === groupId) {
          grp.members.forEach(function (m) {
            for (var i = 0; i < state.requests.length; i++) {
              if (state.requests[i].id === m.id) {
                state.requests[i].offerPrice = val;
                state.requests[i].confirmed = false;
              }
            }
          });
        }
      });
    });

    st notifsHtml = "";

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
