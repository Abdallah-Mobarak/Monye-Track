const express = require('express');
const goalModel = require('../models/goalModel');
const { availableBalance } = require('../services/balanceService');
const { formatDate, goalProgress, formatAmount } = require('../utils/helpers');

const router = express.Router();

// ===== قائمة الأهداف =====
router.get('/', async (req, res, next) => {
  try {
    const [goals, balance] = await Promise.all([
      goalModel.listByUser(req.user.id),
      availableBalance(req.user.id),
    ]);
    // نحسب التقدّم لكل هدف
    const goalsWithProgress = goals.map((g) => ({ ...g, progress: goalProgress(g) }));
    res.render('goals/index', {
      title: 'أهداف الادّخار',
      goals: goalsWithProgress,
      balance,
      todayStr: formatDate(new Date()),
    });
  } catch (err) {
    next(err);
  }
});

// ===== إنشاء هدف =====
router.post('/', async (req, res, next) => {
  try {
    const name = (req.body.name || '').trim();
    const targetAmount = parseFloat(req.body.target_amount);
    const deadline = req.body.deadline || null;
    const color = /^#[0-9a-fA-F]{6}$/.test(req.body.color) ? req.body.color : '#6c5ce7';

    if (name.length < 2) {
      req.session.flash = { type: 'error', message: 'اكتب اسم للهدف (حرفين على الأقل).' };
      return res.redirect('/goals');
    }
    if (!targetAmount || targetAmount <= 0) {
      req.session.flash = { type: 'error', message: 'لازم تدخل مبلغ مستهدف صحيح.' };
      return res.redirect('/goals');
    }

    await goalModel.create({ userId: req.user.id, name, targetAmount, deadline, color });
    req.session.flash = { type: 'success', message: 'تم إنشاء الهدف. يلا نحوّش! 🎯' };
    res.redirect('/goals');
  } catch (err) {
    next(err);
  }
});

// ===== تفاصيل هدف + سجل الإيداعات =====
router.get('/:id', async (req, res, next) => {
  try {
    const goal = await goalModel.findById(parseInt(req.params.id, 10), req.user.id);
    if (!goal) {
      req.session.flash = { type: 'error', message: 'الهدف غير موجود.' };
      return res.redirect('/goals');
    }
    const [contributions, balance] = await Promise.all([
      goalModel.listContributions(goal.id, req.user.id),
      availableBalance(req.user.id),
    ]);
    res.render('goals/show', {
      title: goal.name,
      goal,
      progress: goalProgress(goal),
      contributions,
      balance,
      todayStr: formatDate(new Date()),
    });
  } catch (err) {
    next(err);
  }
});

// ===== إضافة إيداع للهدف =====
router.post('/:id/contributions', async (req, res, next) => {
  try {
    const goalId = parseInt(req.params.id, 10);
    const amount = parseFloat(req.body.amount);
    const note = (req.body.note || '').trim();
    const contributedOn = req.body.contributed_on || formatDate(new Date());

    if (!amount || amount <= 0) {
      req.session.flash = { type: 'error', message: 'لازم تدخل مبلغ صحيح أكبر من صفر.' };
      return res.redirect(`/goals/${goalId}`);
    }

    // الادخار بيتخصم من الرصيد المتاح — فمتقدرش تحوّش أكتر من فلوسك المتاحة
    const balance = await availableBalance(req.user.id);
    if (amount > balance.available) {
      req.session.flash = {
        type: 'error',
        message: `المبلغ ده أكبر من رصيدك المتاح (${formatAmount(balance.available)}). متقدرش تحوّش أكتر من اللي معاك. 💸`,
      };
      return res.redirect(`/goals/${goalId}`);
    }

    const added = await goalModel.addContribution({
      goalId,
      userId: req.user.id,
      amount,
      note,
      contributedOn,
    });

    if (!added) {
      req.session.flash = { type: 'error', message: 'الهدف غير موجود.' };
      return res.redirect('/goals');
    }

    // نشوف لو الهدف اكتمل عشان نهنّيه
    const goal = await goalModel.findById(goalId, req.user.id);
    if (goal && goalProgress(goal).achieved) {
      req.session.flash = { type: 'success', message: `مبروك! وصلت لهدف "${goal.name}" 🎉🥳` };
    } else {
      req.session.flash = { type: 'success', message: 'تم تسجيل الإيداع. تقدّم حلو! 💪' };
    }
    res.redirect(`/goals/${goalId}`);
  } catch (err) {
    next(err);
  }
});

// ===== حذف إيداع =====
router.delete('/:id/contributions/:contribId', async (req, res, next) => {
  try {
    await goalModel.removeContribution(parseInt(req.params.contribId, 10), req.user.id);
    req.session.flash = { type: 'success', message: 'تم حذف الإيداع.' };
    res.redirect(`/goals/${parseInt(req.params.id, 10)}`);
  } catch (err) {
    next(err);
  }
});

// ===== حذف هدف =====
router.delete('/:id', async (req, res, next) => {
  try {
    await goalModel.remove(parseInt(req.params.id, 10), req.user.id);
    req.session.flash = { type: 'success', message: 'تم حذف الهدف.' };
    res.redirect('/goals');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
