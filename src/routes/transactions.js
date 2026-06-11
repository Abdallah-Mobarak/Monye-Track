const express = require('express');
const txnModel = require('../models/transactionModel');
const categoryModel = require('../models/categoryModel');
const { currentMonth, formatDate } = require('../utils/helpers');

const router = express.Router();

const VALID_TYPES = ['expense', 'income'];

// ===== قائمة المعاملات + الفلترة =====
router.get('/', async (req, res, next) => {
  try {
    const filters = {
      month: req.query.month || '',
      type: VALID_TYPES.includes(req.query.type) ? req.query.type : '',
      categoryId: req.query.category ? parseInt(req.query.category, 10) : null,
      search: (req.query.search || '').trim(),
    };

    const [transactions, categories] = await Promise.all([
      txnModel.list(req.user.id, filters),
      categoryModel.listByUser(req.user.id),
    ]);

    // إجمالي النتائج المعروضة
    const totals = transactions.reduce(
      (acc, t) => {
        if (t.type === 'income') acc.income += Number(t.amount);
        else acc.expense += Number(t.amount);
        return acc;
      },
      { income: 0, expense: 0 }
    );

    res.render('transactions/index', {
      title: 'المعاملات',
      transactions,
      categories,
      filters,
      totals,
      todayStr: formatDate(new Date()),
    });
  } catch (err) {
    next(err);
  }
});

// ===== إنشاء معاملة جديدة =====
router.post('/', async (req, res, next) => {
  try {
    const type = VALID_TYPES.includes(req.body.type) ? req.body.type : 'expense';
    const amount = parseFloat(req.body.amount);
    const categoryId = req.body.category_id ? parseInt(req.body.category_id, 10) : null;
    const note = (req.body.note || '').trim();
    const occurredOn = req.body.occurred_on || formatDate(new Date());

    if (!amount || amount <= 0) {
      req.session.flash = { type: 'error', message: 'لازم تدخل مبلغ صحيح أكبر من صفر.' };
      return res.redirect(req.get('referer') || '/transactions');
    }

    // نتأكد إن التصنيف بتاع المستخدم نفسه (لو متحدد)
    let validCategoryId = null;
    if (categoryId) {
      const cat = await categoryModel.findById(categoryId, req.user.id);
      if (cat) validCategoryId = cat.id;
    }

    await txnModel.create({
      userId: req.user.id,
      categoryId: validCategoryId,
      type,
      amount,
      note,
      occurredOn,
    });

    req.session.flash = { type: 'success', message: 'تمت إضافة المعاملة بنجاح.' };
    res.redirect(req.get('referer') || '/transactions');
  } catch (err) {
    next(err);
  }
});

// ===== صفحة تعديل معاملة =====
router.get('/:id/edit', async (req, res, next) => {
  try {
    const txn = await txnModel.findById(parseInt(req.params.id, 10), req.user.id);
    if (!txn) {
      req.session.flash = { type: 'error', message: 'المعاملة غير موجودة.' };
      return res.redirect('/transactions');
    }
    const categories = await categoryModel.listByUser(req.user.id);
    res.render('transactions/edit', {
      title: 'تعديل معاملة',
      txn,
      categories,
    });
  } catch (err) {
    next(err);
  }
});

// ===== تحديث معاملة =====
router.put('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const type = VALID_TYPES.includes(req.body.type) ? req.body.type : 'expense';
    const amount = parseFloat(req.body.amount);
    const categoryId = req.body.category_id ? parseInt(req.body.category_id, 10) : null;
    const note = (req.body.note || '').trim();
    const occurredOn = req.body.occurred_on || formatDate(new Date());

    if (!amount || amount <= 0) {
      req.session.flash = { type: 'error', message: 'لازم تدخل مبلغ صحيح أكبر من صفر.' };
      return res.redirect(`/transactions/${id}/edit`);
    }

    let validCategoryId = null;
    if (categoryId) {
      const cat = await categoryModel.findById(categoryId, req.user.id);
      if (cat) validCategoryId = cat.id;
    }

    const updated = await txnModel.update(id, req.user.id, {
      categoryId: validCategoryId,
      type,
      amount,
      note,
      occurredOn,
    });

    if (!updated) {
      req.session.flash = { type: 'error', message: 'المعاملة غير موجودة.' };
    } else {
      req.session.flash = { type: 'success', message: 'تم تحديث المعاملة.' };
    }
    res.redirect('/transactions');
  } catch (err) {
    next(err);
  }
});

// ===== حذف معاملة =====
router.delete('/:id', async (req, res, next) => {
  try {
    await txnModel.remove(parseInt(req.params.id, 10), req.user.id);
    req.session.flash = { type: 'success', message: 'تم حذف المعاملة.' };
    res.redirect(req.get('referer') || '/transactions');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
