const path = require('path');
const express = require('express');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const expressLayouts = require('express-ejs-layouts');
const methodOverride = require('method-override');
const morgan = require('morgan');

const config = require('./config');
const { pool } = require('./db/pool');
const userModel = require('./models/userModel');
const helpers = require('./utils/helpers');
const { requireAuth } = require('./middleware/auth');

const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const transactionRoutes = require('./routes/transactions');
const categoryRoutes = require('./routes/categories');
const goalRoutes = require('./routes/goals');
const budgetRoutes = require('./routes/budget');

const app = express();

// ===== إعداد محرك العرض EJS + الـ layouts =====
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(expressLayouts);
app.set('layout', 'layout');

// ===== الـ Middlewares العامة =====
if (config.env !== 'test') app.use(morgan('dev'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method')); // عشان نقدر نعمل PUT/DELETE من الفورم
app.use(express.static(path.join(__dirname, '..', 'public')));

// ===== الجلسات (sessions) مخزّنة في PostgreSQL =====
app.use(
  session({
    store: new pgSession({ pool, tableName: 'session' }),
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 24 * 30, // 30 يوم
      httpOnly: true,
      secure: config.env === 'production',
    },
  })
);

// ===== تحميل المستخدم الحالي + رسائل الـ flash =====
app.use(async (req, res, next) => {
  // رسالة الفلاش (تظهر مرة واحدة)
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;

  // المساعدات متاحة في كل الـ views
  res.locals.h = helpers;
  res.locals.currentPath = req.path;
  res.locals.currentUser = null;

  if (req.session && req.session.userId) {
    try {
      const user = await userModel.findById(req.session.userId);
      if (user) {
        req.user = user;
        res.locals.currentUser = user;
      } else {
        // المستخدم اتمسح - ننهي الجلسة
        req.session.destroy(() => {});
      }
    } catch (err) {
      return next(err);
    }
  }
  next();
});

// ===== المسارات (Routes) =====
app.get('/', (req, res) => {
  if (req.session && req.session.userId) return res.redirect('/dashboard');
  return res.redirect('/login');
});

app.use('/', authRoutes);
app.use('/dashboard', requireAuth, dashboardRoutes);
app.use('/transactions', requireAuth, transactionRoutes);
app.use('/categories', requireAuth, categoryRoutes);
app.use('/goals', requireAuth, goalRoutes);
app.use('/budget', requireAuth, budgetRoutes);

// ===== صفحة 404 =====
app.use((req, res) => {
  res.status(404).render('error', {
    title: 'الصفحة غير موجودة',
    statusCode: 404,
    message: 'الصفحة اللي بتدور عليها مش موجودة.',
  });
});

// ===== معالج الأخطاء العام =====
app.use((err, req, res, next) => {
  console.error('💥 خطأ في السيرفر:', err);
  res.status(500).render('error', {
    title: 'خطأ في السيرفر',
    statusCode: 500,
    message: config.env === 'development' ? err.message : 'حصل خطأ غير متوقع.',
  });
});

// ===== تشغيل السيرفر =====
app.listen(config.port, () => {
  console.log(`🚀 Monye Track شغّال على http://localhost:${config.port}`);
});

module.exports = app;
