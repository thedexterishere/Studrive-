function calculateStudrivePricing({ distanceKm, timeSlot, daysPerWeek = 5, referralCredit = 0 }) {
  const slotMultiplier = timeSlot === '08:00-17:00' ? 1.35 : 1.0;
  const baseTripCost = distanceKm * 35;
  const monthlyCarTotal = baseTripCost * 2 * (daysPerWeek * 4) * slotMultiplier;

  const rawPerStudent = Math.round((monthlyCarTotal / 4) / 100) * 100;
  const finalMonthly = Math.max(2500, rawPerStudent - referralCredit);

  return {
    suggestedMonthlyPerStudentDZD: finalMonthly,
    minRangeDZD: Math.round(finalMonthly * 0.9),
    maxRangeDZD: Math.round(finalMonthly * 1.1),
    examPassWeeklyDZD: Math.round((finalMonthly / 4) * 1.15)
  };
}

module.exports = { calculateStudrivePricing };
