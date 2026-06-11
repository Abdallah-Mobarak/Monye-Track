const express = require('express');
const categoryModel = require('../models/categoryModel');

const router = express.Router();

const VALID_TYPES = ['expense', 'income'];

// ===== قائمة التصنيفات =====
router.get('/', async (req, res, next) => {
  try {
    const categories = await categoryModel.listByUser(req.user.id);
    res.render('categories/index', {
      title: 'التصنيفات',
      expenseCategories: categories.filter((c) => c.type === 'expense'),
      incomeCategories: categories.filter((c) => c.type === 'income'),
    });
  } catch (err) {
    next(err);
  }
});

// ===== إنشاء تصنيف =====
router.post('/', async (req, res, next) => {
  try {
    const name = (req.body.name || '').trim();
    const type = VALID_TYPES.includes(req.body.type) ? req.body.type : 'expense';
    const color = /^#[0-9a-fA-F]{6}$/.test(req.body.color) ? req.body.color : '#6c5ce7';

    if (name.length < 1) {
      req.session.flash = { type: 'error', message: 'اكتب اسم التصنيف.' };
      return res.redirect('/categories');
    }

    const created = await categoryModel.create({ userId: req.user.id, name, type, color });
    if (!created) {
      req.session.flash = { type: 'error', message: 'التصنيف ده موجود بالفعل.' };
    } else {
      req.session.flash = { type: 'success', message: 'تمت إضافة التصنيف.' };
    }
    res.redirect('/categories');
  } catch (err) {
    next(err);
  }
});

// ===== حذف تصنيف =====
router.delete('/:id', async (req, res, next) => {
  try {
    await categoryModel.remove(parseInt(req.params.id, 10), req.user.id);
    req.session.flash = { type: 'success', message: 'تم حذف التصنيف (المعاملات المرتبطة بقت بدون تصنيف).' };
    res.redirect('/categories');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
