const ALGERIA_EMERGENCY = {
  police: '1548',
  gendarmerie: '1055',
  civilProtection: '14'
};

function generateBoardingPin() {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

function updateDisciplineScore(currentPoints, eventType) {
  const delta = {
    on_time_month: +10,
    valid_absence_notice: 0,
    late_without_notice: -5,
    no_show_unannounced: -15,
    contract_breach: -25
  }[eventType] || 0;

  const updated = Math.max(0, Math.min(120, currentPoints + delta));
  return { points: updated, hasGoldenBadge: updated >= 110 };
}

function assignVerifiedBackupDriver(backupDriver) {
  if (!backupDriver || backupDriver.kycStatus !== 'verified') {
    return { approved: false, reason: 'السائق البديل غير موثق (KYC). لا يُسمح بتعيينه.' };
  }
  return {
    approved: true,
    backupDriverCard: {
      name: backupDriver.fullName,
      phone: backupDriver.phone,
      vehicleModel: backupDriver.vehicleModel,
      plateNumber: backupDriver.plateNumber,
      kycStatus: 'verified'
    }
  };
}

function getProtectedUserView(targetUser, viewerRole, isSameActiveGroup) {
  const canSeePhone = viewerRole === 'admin' || isSameActiveGroup;
  return {
    id: targetUser.id,
    fullName: targetUser.fullName,
    role: targetUser.role,
    disciplinePoints: targetUser.disciplinePoints,
    hasGoldenBadge: targetUser.hasGoldenBadge,
    phone: canSeePhone ? targetUser.phone : 'مخفي لحماية الخصوصية',
    sensitiveDocsVisible: viewerRole === 'admin'
  };
}

function triggerSOSAlert({ tripId, userId, gpsCoords }) {
  return {
    alertId: `SOS-${Date.now()}`,
    tripId,
    triggeredBy: userId,
    location: gpsCoords,
    emergencyNumbers: ALGERIA_EMERGENCY,
    notifyGuardian: true,
    notifyAdminPriority: 'CRITICAL',
    timestamp: new Date().toISOString()
  };
}

module.exports = {
  ALGERIA_EMERGENCY,
  generateBoardingPin,
  updateDisciplineScore,
  assignVerifiedBackupDriver,
  getProtectedUserView,
  triggerSOSAlert
};
