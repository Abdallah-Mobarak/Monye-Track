const { query } = require('../db/pool');

// ===== الميزانية الإجمالية (مخزّنة على المستخدم) =====
async function getOverall(userId) {
  const { rows } = await query('SELECT monthly_budget FROM users WHERE id = $1', [userId]);
  return rows[0] && rows[0].monthly_budget !== null ? Number(rows[0].monthly_budget) : null;
}

async function setOverall(userId, amount) {
  await query('UPDATE users SET monthly_budget = $1 WHERE id = $2', [amount, userId]);
}

// ===== ميزانيات الفئات =====

// بترجّع map: { [category_id]: monthly_amount }
async function listCategoryBudgets(userId) {
  const { rows } = await query(
    'SELECT category_id, monthly_amount FROM category_budgets WHERE user_id = $1',
    [userId]
  );
  const map = {};
  for (const r of rows) map[r.category_id] = Number(r.monthly_amount);
  return map;
}

async function upsertCategoryBudget(userId, categoryId, monthlyAmount) {
  await query(
    `INSERT INTO category_budgets (user_id, category_id, monthly_amount)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, category_id)
     DO UPDATE SET monthly_amount = EXCLUDED.monthly_amount`,
    [userId, categoryId, monthlyAmount]
  );
}

async function removeCategoryBudget(userId, categoryId) {
  await query('DELETE FROM category_budgets WHERE user_id = $1 AND category_id = $2', [
    userId,
    categoryId,
  ]);
}

module.exports = {
  getOverall,
  setOverall,
  listCategoryBudgets,
  upsertCategoryBudget,
  removeCategoryBudget,
};
