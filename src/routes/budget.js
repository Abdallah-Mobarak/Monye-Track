const express = require('express');
const budgetModel = require('../models/budgetModel');
const categoryModel = require('../models/categoryModel');
const txnModel = require('../models/transactionModel');
const { currentMonth, monthClock, budgetStats, formatDate, monthLabel } = require('../utils/helpers');

const router = express.Router();

// ===== صفحة الميزانية / النهاردة =====
router.get('/', async (req, res, next) => {
  try {
    const month = currentMonth();
    const today = formatDate(new Date());
    const clock = monthClock();

    const [overall, catBudgets, categories, tracking] = await Promise.all([
      budgetModel.getOverall(req.user.id),
      budgetModel.listCategoryBudgets(req.user.id),
      categoryModel.listByUser(req.user.id),
      txnModel.expenseTracking(req.user.id, month, today),
    ]);

    const expenseCategories = categories.filter((c) => c.type === 'expense');

    // إحصائيات كل فئة لها ميزانية
    const categoryStats = expenseCategories.map((c) => {
      const spent = tracking.byCategory[String(c.id)] || { month: 0, today: 0 };
      const monthly = catBudgets[c.id] || 0;
      return {
        category: c,
        budget: monthly,
        stats: budgetStats({ monthly, spentMonth: spent.month, spentToday: spent.today, clock }),
      };
    });

    // الإجمالي: لو فيه ميزانية إجمالية نستخدمها، وإلا نجمّع ميزانيات الفئات
    const sumCatBudgets = Object.values(catBudgets).reduce((a, b) => a + Number(b), 0);
    const overallBudget = overall !== null ? overall : sumCatBudgets;
    const overallStats = budgetStats({
      monthly: overallBudget,
      spentMonth: tracking.totalMonth,
      spentToday: tracking.totalToday,
      clock,
    });

    res.render('budget/index', {
      title: 'الميزانية اليومية',
      monthLabelStr: monthLabel(month),
      clock,
      today,
      overall,
      overallBudget,
      overallStats,
      categoryStats,
      hasAnyBudget: overall !== null || sumCatBudgets > 0,
    });
  } catch (err) {
    next(err);
  }
});

// ===== حفظ الميزانيات =====
router.post('/', async (req, res, next) => {
  try {
    // الميزانية الإجمالية
    const overallRaw = (req.body.overall_budget || '').trim();
    if (overallRaw === '') {
      await budgetModel.setOverall(req.user.id, null);
    } else {
      const v = parseFloat(overallRaw);
      await budgetModel.setOverall(req.user.id, !isNaN(v) && v >= 0 ? v : null);
    }

    // ميزانيات الفئات: body.budget = { categoryId: amount }
    const budgets = req.body.budget || {};
    const userCats = await categoryModel.listByUser(req.user.id);
    const ownIds = new Set(userCats.map((c) => c.id));

    for (const [rawKey, amountStr] of Object.entries(budgets)) {
      // المفتاح بصيغة "c<id>" (مثال: c7) عشان qs يفسّره كـ object مش array
      const catId = parseInt(String(rawKey).replace(/^c/, ''), 10);
      if (!ownIds.has(catId)) continue; // أمان: فئة مش بتاعته

      const raw = (amountStr || '').trim();
      if (raw === '') {
        await budgetModel.removeCategoryBudget(req.user.id, catId);
        continue;
      }
      const amount = parseFloat(raw);
      if (isNaN(amount) || amount < 0) continue;
      if (amount === 0) {
        await budgetModel.removeCategoryBudget(req.user.id, catId);
      } else {
        await budgetModel.upsertCategoryBudget(req.user.id, catId, amount);
      }
    }

    req.session.flash = { type: 'success', message: 'تم حفظ الميزانية ✅' };
    res.redirect('/budget');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
