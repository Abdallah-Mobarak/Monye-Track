const { query } = require('../db/pool');

/**
 * قائمة المعاملات مع الفلترة (شهر، نوع، تصنيف، بحث في الملاحظة)
 */
async function list(userId, filters = {}) {
  const clauses = ['t.user_id = $1'];
  const params = [userId];
  let i = 2;

  if (filters.month) {
    // month بصيغة YYYY-MM
    clauses.push(`to_char(t.occurred_on, 'YYYY-MM') = $${i++}`);
    params.push(filters.month);
  }
  if (filters.type) {
    clauses.push(`t.type = $${i++}`);
    params.push(filters.type);
  }
  if (filters.categoryId) {
    clauses.push(`t.category_id = $${i++}`);
    params.push(filters.categoryId);
  }
  if (filters.search) {
    clauses.push(`t.note ILIKE $${i++}`);
    params.push(`%${filters.search}%`);
  }

  const { rows } = await query(
    `SELECT t.*, c.name AS category_name, c.color AS category_color
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
      WHERE ${clauses.join(' AND ')}
      ORDER BY t.occurred_on DESC, t.id DESC`,
    params
  );
  return rows;
}

async function findById(id, userId) {
  const { rows } = await query(
    `SELECT t.*, c.name AS category_name
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
      WHERE t.id = $1 AND t.user_id = $2`,
    [id, userId]
  );
  return rows[0] || null;
}

async function create({ userId, categoryId, type, amount, note, occurredOn }) {
  const { rows } = await query(
    `INSERT INTO transactions (user_id, category_id, type, amount, note, occurred_on)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [userId, categoryId || null, type, amount, note || null, occurredOn]
  );
  return rows[0];
}

async function update(id, userId, { categoryId, type, amount, note, occurredOn }) {
  const { rows } = await query(
    `UPDATE transactions
        SET category_id = $1, type = $2, amount = $3, note = $4, occurred_on = $5
      WHERE id = $6 AND user_id = $7
      RETURNING *`,
    [categoryId || null, type, amount, note || null, occurredOn, id, userId]
  );
  return rows[0] || null;
}

async function remove(id, userId) {
  await query('DELETE FROM transactions WHERE id = $1 AND user_id = $2', [id, userId]);
}

// ===================== استعلامات الملخص والرسوم البيانية =====================

/** إجمالي الدخل والمصروفات لشهر معيّن (YYYY-MM) */
async function monthlyTotals(userId, month) {
  const { rows } = await query(
    `SELECT
        COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)  AS income,
        COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0) AS expense,
        COUNT(*) AS count
       FROM transactions
      WHERE user_id = $1 AND to_char(occurred_on, 'YYYY-MM') = $2`,
    [userId, month]
  );
  const r = rows[0];
  return {
    income: Number(r.income),
    expense: Number(r.expense),
    balance: Number(r.income) - Number(r.expense),
    count: Number(r.count),
  };
}

/** إجمالي الدخل والمصروفات على كل الوقت (لحساب الرصيد المتاح) */
async function allTimeTotals(userId) {
  const { rows } = await query(
    `SELECT
        COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)  AS income,
        COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0) AS expense
       FROM transactions
      WHERE user_id = $1`,
    [userId]
  );
  return { income: Number(rows[0].income), expense: Number(rows[0].expense) };
}

/** توزيع المصروفات على التصنيفات لشهر معيّن (للرسم الدائري) */
async function expensesByCategory(userId, month) {
  const { rows } = await query(
    `SELECT COALESCE(c.name, 'بدون تصنيف') AS name,
            COALESCE(c.color, '#b2bec3')   AS color,
            SUM(t.amount) AS total
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
      WHERE t.user_id = $1
        AND t.type = 'expense'
        AND to_char(t.occurred_on, 'YYYY-MM') = $2
      GROUP BY c.name, c.color
      ORDER BY total DESC`,
    [userId, month]
  );
  return rows.map((r) => ({ ...r, total: Number(r.total) }));
}

/**
 * اتجاه الدخل والمصروفات لـ 6 شهور تنتهي عند شهر معيّن (anchorMonth).
 * لو anchorMonth = null بنستخدم الشهر الحالي.
 * يعني لو اخترت أغسطس → بيعرض مارس→أغسطس.
 */
async function monthlyTrend(userId, months = 6, anchorMonth = null) {
  const anchor = anchorMonth ? `${anchorMonth}-01` : null;
  const { rows } = await query(
    `WITH series AS (
        SELECT to_char(date_trunc('month', COALESCE($3::date, CURRENT_DATE)) - (n || ' month')::interval, 'YYYY-MM') AS ym
          FROM generate_series(0, $2 - 1) AS n
     )
     SELECT s.ym AS month,
            COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'income'), 0)  AS income,
            COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'expense'), 0) AS expense
       FROM series s
       LEFT JOIN transactions t
         ON t.user_id = $1 AND to_char(t.occurred_on, 'YYYY-MM') = s.ym
      GROUP BY s.ym
      ORDER BY s.ym ASC`,
    [userId, months, anchor]
  );
  return rows.map((r) => ({
    month: r.month,
    income: Number(r.income),
    expense: Number(r.expense),
  }));
}

/**
 * مصروفات كل فئة لشهر معيّن + لليوم المحدد (لتتبّع الميزانية).
 * بترجّع map: { [category_id|'null']: { month, today } }  بالإضافة للإجمالي العام.
 */
async function expenseTracking(userId, month, today) {
  const { rows } = await query(
    `SELECT category_id,
            COALESCE(SUM(amount), 0) AS month_total,
            COALESCE(SUM(amount) FILTER (WHERE occurred_on = $3), 0) AS today_total
       FROM transactions
      WHERE user_id = $1
        AND type = 'expense'
        AND to_char(occurred_on, 'YYYY-MM') = $2
      GROUP BY category_id`,
    [userId, month, today]
  );

  const byCategory = {};
  let totalMonth = 0;
  let totalToday = 0;
  for (const r of rows) {
    const key = r.category_id === null ? 'null' : String(r.category_id);
    byCategory[key] = { month: Number(r.month_total), today: Number(r.today_total) };
    totalMonth += Number(r.month_total);
    totalToday += Number(r.today_total);
  }
  return { byCategory, totalMonth, totalToday };
}

/** أحدث المعاملات (للوحة التحكم) */
async function recent(userId, limit = 8) {
  const { rows } = await query(
    `SELECT t.*, c.name AS category_name, c.color AS category_color
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
      WHERE t.user_id = $1
      ORDER BY t.occurred_on DESC, t.id DESC
      LIMIT $2`,
    [userId, limit]
  );
  return rows;
}

module.exports = {
  list,
  findById,
  create,
  update,
  remove,
  monthlyTotals,
  allTimeTotals,
  expensesByCategory,
  monthlyTrend,
  recent,
  expenseTracking,
};
