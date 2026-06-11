const { query } = require('../db/pool');

// التصنيفات الافتراضية اللي بتتعمل لكل مستخدم جديد
const DEFAULT_CATEGORIES = [
  { name: 'أكل وشرب', type: 'expense', color: '#e17055' },
  { name: 'مواصلات', type: 'expense', color: '#0984e3' },
  { name: 'فواتير', type: 'expense', color: '#fdcb6e' },
  { name: 'تسوق', type: 'expense', color: '#e84393' },
  { name: 'صحة', type: 'expense', color: '#00b894' },
  { name: 'ترفيه', type: 'expense', color: '#6c5ce7' },
  { name: 'أخرى', type: 'expense', color: '#636e72' },
  { name: 'راتب', type: 'income', color: '#00b894' },
  { name: 'دخل إضافي', type: 'income', color: '#0984e3' },
];

async function listByUser(userId) {
  const { rows } = await query(
    `SELECT * FROM categories WHERE user_id = $1 ORDER BY type, name`,
    [userId]
  );
  return rows;
}

async function findById(id, userId) {
  const { rows } = await query('SELECT * FROM categories WHERE id = $1 AND user_id = $2', [
    id,
    userId,
  ]);
  return rows[0] || null;
}

async function create({ userId, name, type, color }) {
  const { rows } = await query(
    `INSERT INTO categories (user_id, name, type, color)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, name, type) DO NOTHING
     RETURNING *`,
    [userId, name, type, color]
  );
  return rows[0] || null;
}

async function remove(id, userId) {
  await query('DELETE FROM categories WHERE id = $1 AND user_id = $2', [id, userId]);
}

async function createDefaults(userId) {
  for (const c of DEFAULT_CATEGORIES) {
    await create({ userId, ...c });
  }
}

module.exports = { listByUser, findById, create, remove, createDefaults, DEFAULT_CATEGORIES };
