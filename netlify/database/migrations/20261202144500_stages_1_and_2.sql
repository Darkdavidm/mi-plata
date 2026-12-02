ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'efectivo';

ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS goal_id TEXT;

CREATE INDEX IF NOT EXISTS idx_transactions_user_goal
  ON transactions (user_id, goal_id);

ALTER TABLE recurring_templates
  ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'efectivo';

ALTER TABLE recurring_templates
  ADD COLUMN IF NOT EXISTS goal_id TEXT;

CREATE TABLE IF NOT EXISTS category_budgets (
  user_id TEXT NOT NULL,
  category_id TEXT NOT NULL,
  monthly_limit BIGINT NOT NULL CHECK (monthly_limit > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, category_id)
);

CREATE TABLE IF NOT EXISTS goals_debts (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('debt', 'goal')),
  title TEXT NOT NULL,
  target_amount BIGINT NOT NULL CHECK (target_amount > 0),
  initial_paid BIGINT NOT NULL DEFAULT 0 CHECK (initial_paid >= 0),
  total_installments INTEGER CHECK (total_installments IS NULL OR total_installments > 0),
  completed_installments INTEGER NOT NULL DEFAULT 0 CHECK (completed_installments >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_goals_debts_user
  ON goals_debts (user_id);
