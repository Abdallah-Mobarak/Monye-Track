require('dotenv').config();

const config = {
  port: parseInt(process.env.PORT, 10) || 3000,
  env: process.env.NODE_ENV || 'development',
  sessionSecret: process.env.SESSION_SECRET || 'dev-insecure-secret-change-me',
  defaultCurrency: process.env.DEFAULT_CURRENCY || 'ج.م',
};

// إعدادات قاعدة البيانات: نفضّل DATABASE_URL، ولو مش موجود نستخدم المتغيرات المنفصلة
config.db = process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL }
  : {
      host: process.env.PGHOST || 'localhost',
      port: parseInt(process.env.PGPORT, 10) || 5432,
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || '',
      database: process.env.PGDATABASE || 'monye_track',
    };

module.exports = config;
