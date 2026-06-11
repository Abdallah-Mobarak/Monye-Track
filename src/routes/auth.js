const express = require('express');
const bcrypt = require('bcryptjs');
const userModel = require('../models/userModel');
const categoryModel = require('../models/categoryModel');
const config = require('../config');
const { redirectIfAuth } = require('../middleware/auth');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ===== صفحة التسجيل =====
router.get('/register', redirectIfAuth, (req, res) => {
  res.render('auth/register', { title: 'إنشاء حساب', form: {} });
});

router.post('/register', redirectIfAuth, async (req, res) => {
  const name = (req.body.name || '').trim();
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';
  const form = { name, email };

  // تحقق من المدخلات
  if (name.length < 2) {
    req.session.flash = { type: 'error', message: 'الاسم لازم يكون حرفين على الأقل.' };
    return res.render('auth/register', { title: 'إنشاء حساب', form });
  }
  if (!EMAIL_RE.test(email)) {
    req.session.flash = { type: 'error', message: 'الإيميل غير صحيح.' };
    return res.render('auth/register', { title: 'إنشاء حساب', form });
  }
  if (password.length < 6) {
    req.session.flash = { type: 'error', message: 'كلمة السر لازم تكون 6 أحرف على الأقل.' };
    return res.render('auth/register', { title: 'إنشاء حساب', form });
  }

  try {
    const existing = await userModel.findByEmail(email);
    if (existing) {
      req.session.flash = { type: 'error', message: 'الإيميل ده مستخدم بالفعل.' };
      return res.render('auth/register', { title: 'إنشاء حساب', form });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await userModel.create({
      name,
      email,
      passwordHash,
      currency: config.defaultCurrency,
    });

    // نعمل التصنيفات الافتراضية للمستخدم الجديد
    await categoryModel.createDefaults(user.id);

    req.session.userId = user.id;
    req.session.flash = { type: 'success', message: `أهلاً ${user.name}! حسابك اتعمل بنجاح.` };
    return res.redirect('/dashboard');
  } catch (err) {
    console.error('خطأ في التسجيل:', err);
    req.session.flash = { type: 'error', message: 'حصل خطأ أثناء إنشاء الحساب.' };
    return res.render('auth/register', { title: 'إنشاء حساب', form });
  }
});

// ===== صفحة الدخول =====
router.get('/login', redirectIfAuth, (req, res) => {
  res.render('auth/login', { title: 'تسجيل الدخول', form: {} });
});

router.post('/login', redirectIfAuth, async (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';

  try {
    const user = await userModel.findByEmail(email);
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      req.session.flash = { type: 'error', message: 'الإيميل أو كلمة السر غير صحيحة.' };
      return res.render('auth/login', { title: 'تسجيل الدخول', form: { email } });
    }

    req.session.userId = user.id;
    req.session.flash = { type: 'success', message: `أهلاً بعودتك ${user.name}!` };
    return res.redirect('/dashboard');
  } catch (err) {
    console.error('خطأ في الدخول:', err);
    req.session.flash = { type: 'error', message: 'حصل خطأ أثناء تسجيل الدخول.' };
    return res.render('auth/login', { title: 'تسجيل الدخول', form: { email } });
  }
});

// ===== تسجيل الخروج =====
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.redirect('/login');
  });
});

module.exports = router;
