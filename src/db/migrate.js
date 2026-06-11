/**
 * سكربت الترحيل (Migration)
 * 1) يتأكد إن قاعدة البيانات موجودة، ولو مش موجودة يعملها.
 * 2) ينفّذ ملف schema.sql لإنشاء الجداول.
 *
 * التشغيل:  npm run migrate
 */
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const config = require('../config');

// نستخرج اسم القاعدة وبيانات الاتصال (سواء من DATABASE_URL أو المتغيرات المنفصلة)
function resolveConnection() {
  if (config.db.connectionString) {
    const url = new URL(config.db.connectionString);
    return {
      host: url.hostname,
      port: url.port || 5432,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, '') || 'monye_track',
    };
  }
  return { ...config.db };
}

async function ensureDatabase(conn) {
  // نتصل بقاعدة "postgres" الإدارية عشان نقدر نعمل CREATE DATABASE
  const admin = new Client({ ...conn, database: 'postgres' });
  await admin.connect();
  try {
    const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      conn.database,
    ]);
    if (rowCount === 0) {
      // اسم القاعدة مش بيتمرر كـ parameter في CREATE DATABASE، فبنحطه بحذر
      await admin.query(`CREATE DATABASE "${conn.database}"`);
      console.log(`✅ تم إنشاء قاعدة البيانات: ${conn.database}`);
    } else {
      console.log(`ℹ️  قاعدة البيانات موجودة بالفعل: ${conn.database}`);
    }
  } finally {
    await admin.end();
  }
}

async function runSchema(conn) {
  const client = new Client(conn);
  await client.connect();
  try {
    const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await client.query(sql);
    console.log('✅ تم تنفيذ المخطط (schema) وإنشاء الجداول.');
  } finally {
    await client.end();
  }
}

(async () => {
  const conn = resolveConnection();
  console.log(`🔌 الاتصال بـ ${conn.user}@${conn.host}:${conn.port}/${conn.database}`);
  try {
    await ensureDatabase(conn);
    await runSchema(conn);
    console.log('🎉 الترحيل اكتمل بنجاح.');
    process.exit(0);
  } catch (err) {
    console.error('❌ فشل الترحيل:', err.message);
    process.exit(1);
  }
})();
