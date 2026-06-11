const express = require('express');
const txnModel = require('../models/transactionModel');
const goalModel = require('../models/goalModel');
const { currentMonth, monthLabel, goalProgress } = require('../utils/helpers');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const month = req.query.month || currentMonth();

    const [totals, byCategory, trend, recent, goals, savedThisMonth] = await Promise.all([
      txnModel.monthlyTotals(req.user.id, month),
      txnModel.expensesByCategory(req.user.id, month),
      txnModel.monthlyTrend(req.user.id, 6, month),
      txnModel.recent(req.user.id, 8),
      goalModel.listByUser(req.user.id),
      goalModel.savedInMonth(req.user.id, month),
    ]);

    // الرصيد المتبقّي بعد طرح اللي اتحوّش الشهر ده
    totals.saved = savedThisMonth;
    totals.balanceAfterSaving = totals.income - totals.expense - savedThisMonth;

    // أقرب 4 أهداف لسه ما اتحققتش (للـ widget)
    const activeGoals = goals
      .map((g) => ({ ...g, progress: goalProgress(g) }))
      .filter((g) => !g.progress.achieved)
      .slice(0, 4);

    res.render('dashboard', {
      title: 'لوحة التحكم',
      month,
      monthName: monthLabel(month),
      totals,
      // بيانات الرسوم البيانية تتمرر كـ JSON للـ Chart.js
      charts: {
        byCategory,
        trend: trend.map((t) => ({ ...t, label: monthLabel(t.month) })),
      },
      recent,
      activeGoals,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
