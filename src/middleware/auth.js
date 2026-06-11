// يتأكد إن المستخدم مسجّل دخول قبل ما يدخل الصفحات المحمية
function requireAuth(req, res, next) {
  if (req.session && req.session.userId) {
    return next();
  }
  req.session.flash = { type: 'error', message: 'لازم تسجّل الدخول الأول.' };
  return res.redirect('/login');
}

// يمنع المستخدم المسجّل دخوله من رؤية صفحات الدخول/التسجيل
function redirectIfAuth(req, res, next) {
  if (req.session && req.session.userId) {
    return res.redirect('/dashboard');
  }
  return next();
}

module.exports = { requireAuth, redirectIfAuth };
