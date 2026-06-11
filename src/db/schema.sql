-- ============================================================
-- مخطط قاعدة البيانات لمتتبع المصروفات (Monye Track)
-- ============================================================

-- جدول المستخدمين
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  currency      VARCHAR(12)  NOT NULL DEFAULT 'ج.م',
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ميزانية شهرية إجمالية للمستخدم (اختيارية)
ALTER TABLE users ADD COLUMN IF NOT EXISTS monthly_budget NUMERIC(14,2);

-- نوع المعاملة: مصروف أو دخل
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'txn_type') THEN
    CREATE TYPE txn_type AS ENUM ('expense', 'income');
  END IF;
END$$;

-- جدول التصنيفات (لكل مستخدم تصنيفاته الخاصة)
CREATE TABLE IF NOT EXISTS categories (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       VARCHAR(80) NOT NULL,
  type       txn_type    NOT NULL DEFAULT 'expense',
  color      VARCHAR(9)  NOT NULL DEFAULT '#6c5ce7',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, name, type)
);

CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id);

-- جدول المعاملات (مصروفات + دخل)
CREATE TABLE IF NOT EXISTS transactions (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  type        txn_type      NOT NULL,
  amount      NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  note        VARCHAR(255),
  occurred_on DATE          NOT NULL DEFAULT CURRENT_DATE,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_txn_user_date ON transactions(user_id, occurred_on);
CREATE INDEX IF NOT EXISTS idx_txn_category  ON transactions(category_id);

-- جدول أهداف الادّخار (Savings Goals)
CREATE TABLE IF NOT EXISTS goals (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          VARCHAR(120)  NOT NULL,
  target_amount NUMERIC(14,2) NOT NULL CHECK (target_amount > 0),
  deadline      DATE,
  color         VARCHAR(9)    NOT NULL DEFAULT '#6c5ce7',
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_goals_user ON goals(user_id);

-- جدول الإيداعات نحو الأهداف
CREATE TABLE IF NOT EXISTS goal_contributions (
  id             SERIAL PRIMARY KEY,
  goal_id        INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount         NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  note           VARCHAR(255),
  contributed_on DATE          NOT NULL DEFAULT CURRENT_DATE,
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_goal_contrib_goal ON goal_contributions(goal_id);

-- جدول ميزانيات الفئات (ميزانية شهرية متكررة لكل فئة مصروفات)
CREATE TABLE IF NOT EXISTS category_budgets (
  id             SERIAL PRIMARY KEY,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id    INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  monthly_amount NUMERIC(14,2) NOT NULL CHECK (monthly_amount >= 0),
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, category_id)
);

CREATE INDEX IF NOT EXISTS idx_cat_budgets_user ON category_budgets(user_id);

-- جدول جلسات الدخول (لـ connect-pg-simple)
CREATE TABLE IF NOT EXISTS "session" (
  sid    VARCHAR NOT NULL COLLATE "default",
  sess   JSON NOT NULL,
  expire TIMESTAMP(6) NOT NULL,
  CONSTRAINT session_pkey PRIMARY KEY (sid) NOT DEFERRABLE INITIALLY IMMEDIATE
);

CREATE INDEX IF NOT EXISTS idx_session_expire ON "session" (expire);
