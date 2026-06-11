const { Pool } = require('pg');
const config = require('../config');

const pool = new Pool(config.db);

pool.on('error', (err) => {
  console.error('خطأ غير متوقع في اتصال قاعدة البيانات:', err);
});

// helper بسيط لتنفيذ الاستعلامات
function query(text, params) {
  return pool.query(text, params);
}

module.exports = { pool, query };
