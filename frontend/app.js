const COMMUNES_DATA = [
  { id: 'DZ16-01', name: 'باب الزوار', hub: 'ساحة 5 جويلية - قرب محطة الترامواي الرئيسية', dist: { UNIV3_DELY_IBRAHIM: 22, UNIV3_BEN_AKNOUN: 19 }, dep: { '08:00-12:30': '07:05', '12:30-17:00': '11:45', '08:00-17:00': '07:05' } },
  { id: 'DZ16-02', name: 'القبة', hub: 'ساحة العناصر (رويسو) / محطة المترو القبة', dist: { UNIV3_DELY_IBRAHIM: 12, UNIV3_BEN_AKNOUN: 9 }, dep: { '08:00-12:30': '07:20', '12:30-17:00': '11:55', '08:00-17:00': '07:20' } },
  { id: 'DZ16-03', name: 'جسر قسنطينة (عين النعجة)', hub: 'محطة القطار / ساحة السوق المغطى عين النعجة', dist: { UNIV3_DELY_IBRAHIM: 15, UNIV3_BEN_AKNOUN: 12 }, dep: { '08:00-12:30': '07:15', '12:30-17:00': '11:50', '08:00-17:00': '07:15' } },
  { id: 'DZ16-04', name: 'الشراقة', hub: 'الساحة المركزية للشراقة - قرب البريد المركزي', dist: { UNIV3_DELY_IBRAHIM: 6, UNIV3_BEN_AKNOUN: 8 }, dep: { '08:00-12:30': '07:35', '12:30-17:00': '12:05', '08:00-17:00': '07:35' } },
  { id: 'DZ16-05', name: 'بئر مراد رايس', hub: 'ساحة بئر مراد رايس - قرب محطة الحافلات', dist: { UNIV3_DELY_IBRAHIM: 8, UNIV3_BEN_AKNOUN: 5 }, dep: { '08:00-12:30': '07:30', '12:30-17:00': '12:00', '08:00-17:00': '07:30' } },
  { id: 'DZ16-06', name: 'الدرارية', hub: 'المركز الثقافي / محطة الحافلات الرئيسية الدرارية', dist: { UNIV3_DELY_IBRAHIM: 7, UNIV3_BEN_AKNOUN: 9 }, dep: { '08:00-12:30': '07:30', '12:30-17:00': '12:00', '08:00-17:00': '07:30' } },
  { id: 'DZ16-07', name: 'الحراش', hub: 'محطة المترو والقطار الحراش المركزية', dist: { UNIV3_DELY_IBRAHIM: 18, UNIV3_BEN_AKNOUN: 15 }, dep: { '08:00-12:30': '07:10', '12:30-17:00': '11:45', '08:00-17:00': '07:10' } }
];

const DESTINATIONS_DATA = {
  UNIV3_DELY_IBRAHIM: { name: 'جامعة الجزائر 3 - دالي إبراهيم', dropOff: 'البوابة الرئيسية - مقابل محطة الحافلات دالي إبراهيم' },
  UNIV3_BEN_AKNOUN: { name: 'جامعة الجزائر 3 - بن عكنون', dropOff: 'مدخل القطب الجامعي بن عكنون (طريق حيدرة)' }
};

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => { el.style.display = 'none'; }, 5500);
}

window.onload = () => {
  const select = document.getElementById('communeSelect');
  COMMUNES_DATA.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.name;
    select.appendChild(opt);
  });
  updateSmartPreview();
};

function calculateEstimate(commune, destCode, slot) {
  const km = commune.dist[destCode];
  const mult = slot === '08:00-17:00' ? 1.35 : 1.0;
  const raw = Math.round(((km * 35 * 2 * 20 * mult) / 4) / 100) * 100;
  const monthly = Math.max(2500, raw - 500); // خصم 500 دج رصيد دعوات
  const examPass = Math.round((monthly / 4) * 1.15);
  return { km, monthly, examPass };
}

function updateSmartPreview() {
  const communeId = document.getElementById('communeSelect').value;
  const destCode = document.getElementById('destinationSelect').value;
  const slot = document.getElementById('timeSlotSelect').value;

  const commune = COMMUNES_DATA.find(c => c.id === communeId);
  const dest = DESTINATIONS_DATA[destCode];
  const est = calculateEstimate(commune, destCode, slot);

  document.getElementById('livePreviewBox').innerHTML = `
    <strong>نقطة التجمع الذكية:</strong> ${commune.hub}<br/>
    <strong>نقطة الإنزال المعتمدة:</strong> ${dest.dropOff}<br/>
    <strong>تنبيه الازدحام (الانطلاق المقترح):</strong> الساعة <span style="color:#1e40af; font-weight:800;">${commune.dep[slot]}</span> (المسافة: ${est.km} كم) |
    <strong>التكلفة الشهرية التقديرية:</strong> <span style="color:#15803d; font-weight:800;">${est.monthly} دج</span>
  `;
}

function executeQuadMatching() {
  const communeId = document.getElementById('communeSelect').value;
  const destCode = document.getElementById('destinationSelect').value;
  const slot = document.getElementById('timeSlotSelect').value;
  const gender = document.getElementById('genderSelect').value;
  const isTrusted = document.getElementById('trustedCircleCheck').checked;

  const commune = COMMUNES_DATA.find(c => c.id === communeId);
  const dest = DESTINATIONS_DATA[destCode];
  const est = calculateEstimate(commune, destCode, slot);
  const genderLabel = gender === 'female' ? 'مجموعة إناث فقط' : 'مجموعة ذكور فقط';

  document.getElementById('groupSection').style.display = 'block';
  document.getElementById('routeDetailsText').innerHTML = `
    • <strong>البلدية:</strong> ${commune.name} (${genderLabel})<br/>
    • <strong>نقطة التجمع:</strong> ${commune.hub}<br/>
    • <strong>الوجهة:</strong> ${dest.name}<br/>
    • <strong>التوقيت:</strong> ${slot} (الانطلاق: ${commune.dep[slot]})
    ${isTrusted ? '<br/>• <strong>رمز دعوة دائرة الثقة:</strong> <span style="color:#1e40af;font-weight:800;">STD-INV-94</span>' : ''}
  `;

  document.getElementById('pricingDetailsText').innerHTML = `
    • <strong>المبلغ الشهري لكل طالب:</strong> ${est.monthly} دج (بعد خصم رصيد الدعوات 500 دج)<br/>
    • <strong>باقة فترة الاختبارات (Exam Pass):</strong> ${est.examPass} دج / أسبوع<br/>
    • <strong>السائق المعين:</strong> كريم ب. (موثق KYC ✓ - سيارة داسيا لوغان)
  `;

  const names = gender === 'female'
    ? ['أنتِ (القائدة الطلابية)', 'سارة م.', 'ياسمين ك.', 'نور الهدى ب.']
    : ['أنت (القائد الطلابي)', 'أمين م.', 'يوسف ك.', 'عبد الرحمان ب.'];

  const membersHTML = names.map((name, idx) => `
    <div class="member-slot filled">
      <div style="font-weight:800; font-size:14px;">${name}</div>
      <div style="font-size:12px; color:#475569; margin:4px 0;">نقاط الانضباط: ${110 - idx * 2}</div>
      <span class="tag ${idx === 0 ? 'tag-captain' : 'tag-paid'}">${idx === 0 ? 'قائد المجموعة' : 'مدفوع ✓'}</span>
    </div>
  `).join('');

  document.getElementById('membersContainer').innerHTML = membersHTML;
  document.getElementById('boardingPinCode').textContent = Math.floor(1000 + Math.random() * 9000);
  document.getElementById('groupSection').scrollIntoView({ behavior: 'smooth' });
  showToast('تمت المطابقة الرباعية بنجاح! اكتملت المجموعة وتعيّن السائق الموثق.');
}

function sendQuickStatus(statusText) {
  showToast(`تم إرسال إشعار فوري للسائق وأعضاء المجموعة:\n"${statusText}"`);
}

function openAbsenceSwap() {
  showToast('تم تسجيل إشعار "لن أحضر اليوم" وعرض مقعدك للتبديل ليوم واحد.\nتذكير: تُغلق التعديلات قبل 21:00 لرحلات الصباح أو قبل ساعتين من الانطلاق.');
}

function shareGuardianLink() {
  const token = `STD-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  showToast(`تم إرسال رابط التتبع المباشر لولي الأمر المراقب:\nhttps://studrive.dz/track/${token}`);
}

function toggleMonthlyRenewal() {
  showToast('تم تسجيل رغبتك في تثبيت نفس المجموعة والسائق للشهر المقبل.\nتُؤكد العقود رسمياً خلال نافذة التجديد (من يوم 25 إلى يوم 28 من الشهر).');
}

function simulateBackupDriver() {
  showToast('بروتوكول التأمين التعاوني ضد الأعطال:\nتم إشعار أقرب سائق احتياطي موثق (KYC ✓) في نفس البلدية وإرسال بياناته لولي الأمر.');
}

function triggerSOS() {
  showToast('تنبيه طوارئ SOS نشط!\nتم إرسال إحداثياتك الجغرافية فوراً إلى ولي الأمر وإدارة Studrive.\nأرقام النجدة: الشرطة 1548 | الدرك 1055 | الحماية المدنية 14');
}
