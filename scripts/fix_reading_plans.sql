-- SQL to create missing Reading Plan tables
CREATE TABLE IF NOT EXISTS reading_plans (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name text NOT NULL UNIQUE,
  description text,
  total_days integer NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reading_plan_days (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  plan_id uuid REFERENCES reading_plans(id) ON DELETE CASCADE,
  day_number integer NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE(plan_id, day_number)
);

CREATE TABLE IF NOT EXISTS reading_plan_chapters (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  day_id uuid REFERENCES reading_plan_days(id) ON DELETE CASCADE,
  chapter_id uuid REFERENCES bible_chapters(id) ON DELETE CASCADE,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE(day_id, chapter_id)
);

CREATE TABLE IF NOT EXISTS user_plan_progress (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid DEFAULT '00000000-0000-0000-0000-000000000000',
  chapter_id uuid REFERENCES bible_chapters(id) ON DELETE CASCADE,
  completed_at timestamp with time zone DEFAULT now(),
  UNIQUE(user_id, chapter_id)
);

CREATE INDEX IF NOT EXISTS idx_reading_plan_days_plan ON reading_plan_days(plan_id);
CREATE INDEX IF NOT EXISTS idx_reading_plan_chapters_day ON reading_plan_chapters(day_id);
CREATE INDEX IF NOT EXISTS idx_user_progress_user ON user_plan_progress(user_id);
