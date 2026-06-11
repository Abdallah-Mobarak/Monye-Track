const { query } = require('../db/pool');

// قائمة أهداف المستخدم مع المبلغ المُجمّع (saved) لكل هدف
async function listByUser(userId) {
  const { rows } = await query(
    `SELECT g.*,
            COALESCE(SUM(c.amount), 0) AS saved,
            COUNT(c.id) AS contributions_count
       FROM goals g
       LEFT JOIN goal_contributions c ON c.goal_id = g.id
      WHERE g.user_id = $1
      GROUP BY g.id
      ORDER BY g.deadline NULLS LAST, g.created_at DESC`,
    [userId]
  );
  return rows.map((r) => ({ ...r, saved: Number(r.saved), contributions_count: Number(r.contributions_count) }));
}

async function findById(id, userId) {
  const { rows } = await query(
    `SELECT g.*, COALESCE(SUM(c.amount), 0) AS saved
       FROM goals g
       LEFT JOIN goal_contributions c ON c.goal_id = g.id
      WHERE g.id = $1 AND g.user_id = $2
      GROUP BY g.id`,
    [id, userId]
  );
  if (!rows[0]) return null;
  return { ...rows[0], saved: Number(rows[0].saved) };
}

async function create({ userId, name, targetAmount, deadline, color }) {
  const { rows } = await query(
    `INSERT INTO goals (user_id, name, target_amount, deadline, color)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [userId, name, targetAmount, deadline || null, color]
  );
  return rows[0];
}

async function update(id, userId, { name, targetAmount, deadline, color }) {
  const { rows } = await query(
    `UPDATE goals
        SET name = $1, target_amount = $2, deadline = $3, color = $4
      WHERE id = $5 AND user_id = $6
      RETURNING *`,
    [name, targetAmount, deadline || null, color, id, userId]
  );
  return rows[0] || null;
}

async function remove(id, userId) {
  await query('DELETE FROM goals WHERE id = $1 AND user_id = $2', [id, userId]);
}

// ===== الإيداعات =====

async function listContributions(goalId, userId) {
  const { rows } = await query(
    `SELECT * FROM goal_contributions
      WHERE goal_id = $1 AND user_id = $2
      ORDER BY contributed_on DESC, id DESC`,
    [goalId, userId]
  );
  return rows;
}

// يضيف إيداع بعد التأكد إن الهدف بتاع المستخدم نفسه
async function addContribution({ goalId, userId, amount, note, contributedOn }) {
  const owner = await query('SELECT id FROM goals WHERE id = $1 AND user_id = $2', [goalId, userId]);
  if (owner.rowCount === 0) return null;

  const { rows } = await query(
    `INSERT INTO goal_contributions (goal_id, user_id, amount, note, contributed_on)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [goalId, userId, amount, note || null, contributedOn]
  );
  return rows[0];
}

async function removeContribution(contribId, userId) {
  await query('DELETE FROM goal_contributions WHERE id = $1 AND user_id = $2', [contribId, userId]);
}

// إجمالي اللي اتحوّش في كل الأهداف (لحساب الرصيد المتاح)
async function totalSaved(userId) {
  const { rows } = await query(
    'SELECT COALESCE(SUM(amount), 0) AS total FROM goal_contributions WHERE user_id = $1',
    [userId]
  );
  return Number(rows[0].total);
}

// اللي اتحوّش في شهر معيّن (YYYY-MM)
async function savedInMonth(userId, month) {
  const { rows } = await query(
    `SELECT COALESCE(SUM(amount), 0) AS total
       FROM goal_contributions
      WHERE user_id = $1 AND to_char(contributed_on, 'YYYY-MM') = $2`,
    [userId, month]
  );
  return Number(rows[0].total);
}

module.exports = {
  listByUser,
  findById,
  create,
  update,
  remove,
  listContributions,
  addContribution,
  removeContribution,
  totalSaved,
  savedInMonth,
};
