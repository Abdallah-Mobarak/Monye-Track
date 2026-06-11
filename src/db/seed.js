/**
 * سكربت اختياري لتعبئة بيانات تجريبية (مستخدم + تصنيفات + معاملات).
 * التشغيل:  npm run seed
 * بيانات الدخول التجريبية:  demo@monye.app / 123456
 */
const bcrypt = require('bcryptjs');
const { pool, query } = require('./pool');
const categoryModel = require('../models/categoryModel');

const DEMO_EMAIL = 'demo@monye.app';

async function seed() {
  // نتأكد إن المستخدم التجريبي مش موجود
  const { rows: existing } = await query('SELECT id FROM users WHERE email = $1', [DEMO_EMAIL]);
  let userId;
  if (existing.length) {
    userId = existing[0].id;
    console.log('ℹ️  المستخدم التجريبي موجود، هنعيد استخدامه.');
  } else {
    const hash = await bcrypt.hash('123456', 10);
    const { rows } = await query(
      `INSERT INTO users (name, email, password_hash, currency)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      ['مستخدم تجريبي', DEMO_EMAIL, hash, 'ج.م']
    );
    userId = rows[0].id;
    await categoryModel.createDefaults(userId);
    console.log('✅ تم إنشاء المستخدم التجريبي وتصنيفاته.');
  }

  const cats = await categoryModel.listByUser(userId);
  const expenseCats = cats.filter((c) => c.type === 'expense');
  const incomeCats = cats.filter((c) => c.type === 'income');

  // نمسح معاملات قديمة للمستخدم التجريبي عشان مايتكرروش
  await query('DELETE FROM transactions WHERE user_id = $1', [userId]);

  const today = new Date();
  const ym = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

  const sample = [
    { type: 'income', amount: 12000, cat: incomeCats[0], note: 'راتب الشهر', day: 1 },
    { type: 'expense', amount: 2560, cat: expenseCats[0], note: 'سوبر ماركت', day: 3 },
    { type: 'expense', amount: 300, cat: expenseCats[1], note: 'تاكسي', day: 4 },
    { type: 'expense', amount: 740, cat: expenseCats[2], note: 'فاتورة كهربا', day: 6 },
    { type: 'expense', amount: 500, cat: expenseCats[3], note: 'هدوم', day: 9 },
    { type: 'income', amount: 1500, cat: incomeCats[1], note: 'مشروع فريلانس', day: 12 },
    { type: 'expense', amount: 100, cat: expenseCats[5], note: 'سينما', day: 14 },
  ];

  for (const s of sample) {
    const date = `${ym}-${String(s.day).padStart(2, '0')}`;
    await query(
      `INSERT INTO transactions (user_id, category_id, type, amount, note, occurred_on)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId, s.cat ? s.cat.id : null, s.type, s.amount, s.note, date]
    );
  }

  console.log(`✅ تم إضافة ${sample.length} معاملة تجريبية لشهر ${ym}.`);
  console.log('🔑 سجّل الدخول بـ:  demo@monye.app  /  123456');
}

seed()
  .then(() => pool.end())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ فشل الـ seed:', err.message);
    process.exit(1);
  });
