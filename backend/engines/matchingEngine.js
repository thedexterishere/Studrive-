class StudriveMatchingEngine {
  constructor(groupsDatabase = []) {
    this.groups = groupsDatabase;
  }

  findOrCreateGroup({ studentId, communeId, destinationCode, timeSlot, gender, isTrustedCircle = false, disciplinePoints = 100 }) {
    if (!isTrustedCircle) {
      const match = this.groups.find(g =>
        g.status === 'forming' &&
        g.groupType === 'auto' &&
        g.communeId === communeId &&
        g.destinationCode === destinationCode &&
        g.timeSlot === timeSlot &&
        g.groupGender === gender &&
        g.members.length < 4
      );

      if (match) {
        match.members.push({ studentId, disciplinePoints, paymentStatus: 'pending', renewNextMonth: true });
        if (match.members.length === 4) {
          match.status = 'searching_driver';
          this.assignGroupCaptain(match);
        }
        return match;
      }
    }

    const newGroup = {
      id: `STD-${Date.now()}`,
      communeId,
      destinationCode,
      timeSlot,
      groupGender: gender,
      groupType: isTrustedCircle ? 'trusted_circle' : 'auto',
      inviteCode: isTrustedCircle ? `INV-${Math.random().toString(36).substring(2, 7).toUpperCase()}` : null,
      members: [{ studentId, disciplinePoints, paymentStatus: 'pending', renewNextMonth: true }],
      captainStudentId: studentId,
      driverId: null,
      status: 'forming'
    };

    this.groups.push(newGroup);
    return newGroup;
  }

  assignGroupCaptain(group) {
    const sorted = [...group.members].sort((a, b) => (b.disciplinePoints || 100) - (a.disciplinePoints || 100));
    group.captainStudentId = sorted[0].studentId;
  }

  canModifyDailySeat({ departureDateTime, actionDateTime }) {
    const dep = new Date(departureDateTime);
    const act = new Date(actionDateTime);
    const diffHours = (dep.getTime() - act.getTime()) / (1000 * 60 * 60);
    const isMorningTrip = dep.getHours() <= 9;
    const passedNightCutoff =
      isMorningTrip &&
      act.toDateString() !== dep.toDateString() &&
      act.getHours() >= 21;

    return {
      allowed: diffHours >= 2 && !passedNightCutoff,
      reason: diffHours < 2 || passedNightCutoff
        ? 'تجاوزت مهلة الإبلاغ (قبل 21:00 لرحلات الصباح أو قبل ساعتين من الانطلاق).'
        : 'مسموح بالتعديل'
    };
  }

  isRenewalWindowOpen(dateInput = new Date()) {
    const day = new Date(dateInput).getDate();
    return day >= 25 && day <= 28;
  }

  processMonthlyRenewal(group, nextMonthStr, currentDate = new Date()) {
    if (!this.isRenewalWindowOpen(currentDate)) {
      return { error: 'نافذة التجديد الشهري تُفتح من يوم 25 إلى يوم 28 من كل شهر.' };
    }
    const staying = group.members.filter(m => m.renewNextMonth === true);
    group.contractMonth = nextMonthStr;
    group.members = staying.map(m => ({ ...m, paymentStatus: 'pending' }));
    group.status = group.members.length === 4 && group.driverId ? 'active' : 'forming';
    return { group, openSeatsCount: 4 - group.members.length };
  }
}

module.exports = StudriveMatchingEngine;
