const txnModel = require('../models/transactionModel');
const goalModel = require('../models/goalModel');

/**
 * الرصيد المتاح (على كل الوقت):
 *   الدخل − المصروفات − اللي اتحوّش في الأهداف
 * ده الفلوس اللي فعلاً معاك وتقدر تحوّش منها.
 */
async function availableBalance(userId) {
  const [totals, saved] = await Promise.all([
    txnModel.allTimeTotals(userId),
    goalModel.totalSaved(userId),
  ]);
  const available = totals.income - totals.expense - saved;
  return {
    income: totals.income,
    expense: totals.expense,
    saved,
    available,
  };
}

module.exports = { availableBalance };
