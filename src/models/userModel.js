const { query } = require('../db/pool');

async function findByEmail(email) {
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
  return rows[0] || null;
}

async function findById(id) {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [id]);
  return rows[0] || null;
}

async function create({ name, email, passwordHash, currency }) {
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, currency)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, currency, created_at`,
    [name, email.toLowerCase(), passwordHash, currency]
  );
  return rows[0];
}

module.exports = { findByEmail, findById, create };
