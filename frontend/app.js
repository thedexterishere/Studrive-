const COMMUNES = [
  { id: 'DZ16-01', name: 'باب الزوار', hub: 'ساحة 5 جويلية - قرب محطة الترامواي الرئيسية', dist: { UNIV3_DELY_IBRAHIM: 22, UNIV3_BEN_AKNOUN: 19 }, dep: { '08:00-12:30': '07:05', '12:30-17:00': '11:45', '08:00-17:00': '07:05' } },
  { id: 'DZ16-02', name: 'القبة', hub: 'ساحة العناصر (رويسو) / محطة المترو القبة', dist: { UNIV3_DELY_IBRAHIM: 12, UNIV3_BEN_AKNOUN: 9 }, dep: { '08:00-12:30': '07:20', '12:30-17:00': '11:55', '08:00-17:00': '07:20' } },
  { id: 'DZ16-03', name: 'جسر قسنطينة (عين النعجة)', hub: 'محطة القطار / ساحة السوق المغطى عين النعجة', dist: { UNIV3_DELY_IBRAHIM: 15, UNIV3_BEN_AKNOUN: 12 }, dep: { '08:00-12:30': '07:15', '12:30-17:00': '11:50', '08:00-17:00': '07:15' } },
  { id: 'DZ16-04', name: 'الشراقة', hub: 'الساحة المركزية للشراقة - قرب البريد المركزي', dist: { UNIV3_DELY_IBRAHIM: 6, UNIV3_BEN_AKNOUN: 8 }, dep: { '08:00-12:30': '07:35', '12:30-17:00': '12:05', '08:00-17:00': '07:35' } },
  { id: 'DZ16-05', name: 'بئر مراد رايس', hub: 'ساحة بئر مراد رايس - قرب محطة الحافلات', dist: { UNIV3_DELY_IBRAHIM: 8, UNIV3_BEN_AKNOUN: 5 }, dep: { '08:00-12:30': '07:30', '12:30-17:00': '12:00', '08:00-17:00': '07:30' } },
  { id: 'DZ16-06', name: 'الدرارية', hub: 'المركز الثقافي / محطة الحافلات الرئيسية الدرارية', dist: { UNIV3_DELY_IBRAHIM: 7, UNIV3_BEN_AKNOUN: 9 }, dep: { '08:00-12:30': '07:30', '12:30-17:00': '12:00', '08:00-17:00': '07:30' } },
  { id: 'DZ16-07', name: 'الحراش', hub: 'محطة المترو والقطار الحراش المركزية', dist: { UNIV3_DELY_IBRAHIM: 18, UNIV3_BEN_AKNOUN: 15 }, dep: { '08:00-12:30': '07:10', '12:30-17:00': '11:45', '08:00-17:00': '07:10' } }
];

const DESTINATIONS = {
  UNIV3_DELY_IBRAHIM: { name: 'جامعة الجزائر 3 - دالي إبراهيم', dropOff: 'البوابة الرئيسية - مقابل محطة الحافلات دالي إبراهيم' },
  UNIV3_BEN_AKNOUN: { name: 'جامعة الجزائر 3 - بن عكنون', dropOff: 'مدخل القطب الجامعي بن عكنون (طريق حيدرة)' }
};

const STORAGE_KEY = 'studrive_mvp_state_v1';

let state = loadState();

function defaultState() {
  return {
    currentUser: null,
    members: [],
    pin: String(Math.floor(1000 + Math.random() * 9000)),
    driverAssigned: null,
    contractMonth: 'الشهر الجاري (عقد شهر بشهر)',
    inviteCode: null
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : defaultState();
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => { el.style.display = 'none'; }, 5000);
}

function addLog(text) {
  const box = document.getElementById('activityLog');
  const time = new Date().toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit' });
  const div = document.createElement('div');
  div.className = 'log-item';
  div.textContent = `[${time}] ${text}`;
  box.prepend(div);
}

window.onload = () => {
  const select = document.getElementById('communeSelect');
  COMMUNES.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.name;
    select.appendChild(opt);
  });
  updateRoutePreview();
  renderAll();
};

function toggleRoleFields() {
  const role = document.getElementById('userRoleSelect').value;
  document.getElementById('guardianFieldWrap').style.display = role === 'student' ? 'block' : 'none';
  document.getElementById('driverFieldWrap').style.display = role === 'driver' ? 'block' : 'none';
}

function registerSessionUser() {
  const name = document.getElementById('userNameInput').value.trim();
  const role = document.getElementById('userRoleSelect').value;
  const gender = document.getElementById('userGenderSelect').value;
  const phone = document.getElementById('userPhoneInput').value.trim() || '0550000000';
  const guardianPhone = document.getElementById('guardianPhoneInput').value.trim();
  const vehicle = document.getElementById('vehicleInput').value.trim();
  const kyc = document.getElementById('kycCheck').checked;

  if (!name) {
    showToast('يرجى إدخال الاسم الكامل لتسجيل الملف.');
    return;
  }
  if (!kyc) {
    showToast('التحقق الأولي (KYC) مطلوب قبل تفعيل الحساب.');
    return;
  }

  state.currentUser = {
    name,
    role,
    gender,
    phone,
    guardianPhone: guardianPhone || 'غير مضاف',
    vehicle: vehicle || 'داسيا لوغان - 00412 116 16',
    points: 110,
    goldenBadge: true
  };

  if (role === 'driver') {
    state.driverAssigned = `${name} (${state.currentUser.vehicle}) - موثق KYC ✓`;
  }

  saveState();
  renderAll();
  addLog(`تم تسجيل ملف ${name} (${role === 'student' ? 'طالب' : role === 'driver' ? 'سائق' : 'ولي أمر'}) بحالة موثق KYC.`);
  showToast(`تم حفظ ملف ${name} بنجاح.`);
}

function logoutSessionUser() {
  state.currentUser = null;
  saveState();
  renderAll();
}

function quickDemoFill() {
  document.getElementById('userNameInput').value = 'سارة بن موسى';
  document.getElementById('userRoleSelect').value = 'student';
  document.getElementById('userGenderSelect').value = 'female';
  document.getElementById('userPhoneInput').value = '0555 12 34 56';
  document.getElementById('guardianPhoneInput').value = '0661 98 76 54';
  document.getElementById('communeSelect').value = 'DZ16-02';
  document.getElementById('destSelect').value = 'UNIV3_DELY_IBRAHIM';
  document.getElementById('slotSelect').value = '08:00-12:30';
  document.getElementById('groupGenderSelect').value = 'female';
  updateRoutePreview();
  showToast('تمت تعبئة بيانات عرض سريعة (القبة ← جامعة الجزائر 3 دالي إبراهيم، 08:00-12:30).');
}

function getPricing() {
  const communeId = document.getElementById('communeSelect').value;
  const destCode = document.getElementById('destSelect').value;
  const slot = document.getElementById('slotSelect').value;
  const commune = COMMUNES.find(c => c.id === communeId);
  const km = commune.dist[destCode];
  const mult = slot === '08:00-17:00' ? 1.35 : 1.0;
  const raw = Math.round(((km * 35 * 2 * 20 * mult) / 4) / 100) * 100;
  const monthly = Math.max(2500, raw);
  const examPass = Math.round((monthly / 4) * 1.15);
  return { km, monthly, examPass };
}

function updateRoutePreview() {
  const communeId = document.getElementById('communeSelect').value;
  const destCode = document.getElementById('destSelect').value;
  const slot = document.getElementById('slotSelect').value;
  const commune = COMMUNES.find(c => c.id === communeId);
  const dest = DESTINATIONS[destCode];
  const p = getPricing();

  document.getElementById('routePreviewBox').innerHTML = `
    <strong>نقطة التجمع الذكية:</strong> ${commune.hub}<br/>
    <strong>نقطة الإنزال المعتمدة:</strong> ${dest.dropOff}<br/>
    <strong>تنبيه الازدحام والانطلاق المقترح:</strong> <span style="color:#1e40af;font-weight:800;">${commune.dep[slot]}</span> (المسافة التقريبية: ${p.km} كم)
  `;
}

function joinOrCreateGroup() {
  const isTrusted = document.getElementById('trustedCircleBox').checked;
  const gender = document.getElementById('groupGenderSelect').value;

  if (!state.currentUser) {
    showToast('سجّل ملف المستخدم أولاً في الخطوة 1 (أو اضغط "تعبئة سريعة للعرض").');
    return;
  }

  if (state.members.length >= 4) {
    showToast('المجموعة مكتملة بالفعل (4/4 طلبة). يمكنك تجربة الغياب/التبديل أو إعادة ضبط العرض.');
    return;
  }

  const alreadyIn = state.members.some(m => m.name === state.currentUser.name);
  if (alreadyIn) {
    showToast('هذا المستخدم مضاف مسبقاً في المجموعة. اضغط "إضافة طالب زمـيل" لتجربة اكتمال 4/4.');
    return;
  }

  state.members.push({
    name: state.currentUser.name,
    points: state.currentUser.points,
    paid: false,
    isCaptain: state.members.length === 0
  });

  if (isTrusted && !state.inviteCode) {
    state.inviteCode = 'STD-' + Math.random().toString(36).substring(2, 7).toUpperCase();
  }

  if (state.members.length === 4 && !state.driverAssigned) {
    state.driverAssigned = gender === 'female'
      ? 'سائقة موثقة (KYC ✓) - رونو سامبول'
      : 'سائق موثق (KYC ✓) - داسيا لوغان';
    addLog('اكتملت المجموعة (4/4) وتم ربطها بسائق موثق وبدء الاتفاق الشهري.');
  } else {
    addLog(`انضم ${state.currentUser.name} إلى المجموعة (${state.members.length}/4).`);
  }

  saveState();
  renderAll();
}

function simulatePeerStudent() {
  const gender = document.getElementById('groupGenderSelect').value;
  if (state.members.length >= 4) {
    showToast('المجموعة مكتملة بالفعل (4/4 طلبة).');
    return;
  }

  const peerNames = gender === 'female'
    ? ['إيناس ك.', 'مريم ل.', 'شيماء ب.', 'هديل م.']
    : ['أمين ك.', 'ياسين ل.', 'بلال ب.', 'رياض م.'];

  const nextName = peerNames[state.members.length] || `طالب ${state.members.length + 1}`;
  state.members.push({
    name: nextName,
    points: 105 - state.members.length * 3,
    paid: true,
    isCaptain: state.members.length === 0
  });

  if (state.members.length === 4 && !state.driverAssigned) {
    state.driverAssigned = gender === 'female'
      ? 'سائقة موثقة (KYC ✓) - رونو سامبول'
      : 'سائق موثق (KYC ✓) - داسيا لوغان';
    addLog('اكتملت المجموعة (4/4) وتم تعيين السائق الموثق تلقائياً!');
    showToast('اكتملت المجموعة (4/4) وتعيّن السائق الموثق!');
  } else {
    addLog(`تمت إضافة ${nextName} (${state.members.length}/4).`);
  }

  saveState();
  renderAll();
}

function sendStatusAlert(msg) {
  if (state.members.length === 0) {
    showToast('أضف عضواً واحداً على الأقل في المجموعة أولاً.');
    return;
  }
  addLog(`إشعار فوري للمجموعة والسائق: "${msg}".`);
  showToast(`تم إرسال الإشعار: "${msg}"`);
}

function requestSeatSwap() {
  if (state.members.length === 0) {
    showToast('لا توجد مجموعة نشطة بعد.');
    return;
  }
  addLog('تم طلب "لن أحضر اليوم" وفتح مقعد للتبديل ليوم واحد (يُغلق قبل 21:00 لرحلات الصباح أو قبل ساعتين).');
  showToast('تم فتح تبديل المقعد ليوم واحد وفق مهلة الإغلاق المعتمدة.');
}

function shareGuardianRoute() {
  const token = 'TRK-' + Math.random().toString(36).substring(2, 7).toUpperCase();
  addLog(`تمت مشاركة رابط التتبع المباشر (${token}) مع ولي الأمر المراقب.`);
  showToast(`تم توليد رابط تتبع الرحلة لولي الأمر:\nhttps://studrive.dz/guardian/${token}`);
}

function renewNextMonth() {
  addLog('تم تسجيل تثبيت المجموعة للشهر المقبل (نافذة التجديد المعتمدة: من 25 إلى 28 من الشهر).');
  showToast('تم تأكيد رغبة التجديد للشهر المقبل (عقد شهر بشهر).');
}

function assignBackupDriverDemo() {
  state.driverAssigned = 'سائق بديل موثق (KYC ✓) - سيارة احتياطية';
  saveState();
  renderAll();
  addLog('تم تفعيل بروتوكول السيارة البديلة بسائق موثق بالكامل وإبلاغ المجموعة وولي الأمر.');
  showToast('تم تعيين سائق بديل موثق لتغطية الرحلة بأمان.');
}

function sendSOSAlert() {
  addLog('⚠️ إنذار طوارئ SOS: تم إرسال الموقع الجغرافي لولي الأمر وإدارة Studrive وأرقام النجدة (1548 / 1055 / 14).');
  showToast('تنبيه SOS مفعّل!\nتم إرسال الموقع لولي الأمر والإدارة.\nالشرطة: 1548 | الدرك: 1055 | الحماية المدنية: 14');
}

function resetDemoData() {
  localStorage.removeItem(STORAGE_KEY);
  state = defaultState();
  renderAll();
  document.getElementById('activityLog').innerHTML = '<div class="log-item">• تم إعادة ضبط العرض بنجاح. جاهز لبداية جديدة.</div>';
  showToast('تم إعادة ضبط بيانات العرض.');
}

function renderAll() {
  const authTag = document.getElementById('authStatusTag');
  const loginForm = document.getElementById('loginFormArea');
  const banner = document.getElementById('activeUserBanner');

  if (state.currentUser) {
    authTag.textContent = 'حساب موثق (KYC ✓)';
    authTag.className = 'tag tag-green';
    loginForm.style.display = 'none';
    banner.style.display = 'block';
    document.getElementById('activeUserSummary').innerHTML = `
      <strong>المستخدم النشط:</strong> ${state.currentUser.name}
      <span class="tag tag-blue">${state.currentUser.role}</span>
      <span class="tag tag-gold">المنضبط الذهبي (${state.currentUser.points} نقطة)</span><br/>
      <span style="font-size:12.5px; color:#475569;">الهاتف: ${state.currentUser.phone} (محمي) | ولي الأمر: ${state.currentUser.guardianPhone}</span>
    `;
  } else {
    authTag.textContent = 'غير مسجّل بعد (وضع العرض)';
    authTag.className = 'tag tag-amber';
    loginForm.style.display = 'block';
    banner.style.display = 'none';
  }

  const p = getPricing();
  document.getElementById('monthlyPriceVal').textContent = `${p.monthly} دج`;
  document.getElementById('examPassVal').textContent = `${p.examPass} دج`;
  document.getElementById('pinVal').textContent = state.pin;
  document.getElementById('groupCountTag').textContent = `${state.members.length} / 4 طلبة في المجموعة` + (state.inviteCode ? ` • رمز الدعوة: ${state.inviteCode}` : '');
  document.getElementById('driverContractVal').textContent = state.driverAssigned || 'بانتظار اكتمال 4 طلبة';

  const grid = document.getElementById('membersGrid');
  let html = '';
  for (let i = 0; i < 4; i++) {
    const m = state.members[i];
    if (m) {
      html += `
        <div class="member-card active-slot">
          <div style="font-weight:800;">${m.name}</div>
          <div style="font-size:12px; color:#475569; margin:4px 0;">نقاط الانضباط: ${m.points}</div>
          <span class="tag ${m.isCaptain ? 'tag-blue' : 'tag-green'}">${m.isCaptain ? 'القائد الطلابي' : 'عضو مؤكد'}</span>
        </div>
      `;
    } else {
      html += `
        <div class="member-card">
          <div style="font-weight:700; color:#94a3b8;">مقعد شاغر (${i + 1}/4)</div>
          <div style="font-size:12px; color:#94a3b8; margin-top:4px;">بانتظار مطابقة رباعية</div>
        </div>
      `;
    }
  }
  grid.innerHTML = html;
}
