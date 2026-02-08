-- Enable necessary extensions
create extension if not exists "uuid-ossp";

-- Bible Books Table
create table bible_books (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  abbreviation text,
  testament text check (testament in ('Old', 'New')),
  order_index integer not null unique,
  created_at timestamp with time zone default now()
);

-- Bible Chapters Table
create table bible_chapters (
  id uuid primary key default uuid_generate_v4(),
  book_id uuid references bible_books(id) on delete cascade,
  chapter_number integer not null,
  created_at timestamp with time zone default now(),
  unique(book_id, chapter_number)
);

-- Bible Verses Table
create table bible_verses (
  id uuid primary key default uuid_generate_v4(),
  chapter_id uuid references bible_chapters(id) on delete cascade,
  verse_number integer not null,
  verse_text text not null,
  created_at timestamp with time zone default now(),
  unique(chapter_id, verse_number)
);

-- Devotionals Table
create table devotionals (
  id uuid primary key default uuid_generate_v4(),
  publish_date date not null unique,
  title text not null,
  content text not null,
  primary_verse_id uuid references bible_verses(id),
  created_at timestamp with time zone default now()
);

-- Practical Applications Table
create table practical_applications (
  id uuid primary key default uuid_generate_v4(),
  devotional_id uuid references devotionals(id) on delete cascade,
  instruction_text text not null,
  created_at timestamp with time zone default now()
);

-- Favorites Table
create table favorites (
  id uuid primary key default uuid_generate_v4(),
  type text not null check (type in ('verse', 'devotional')),
  reference_id uuid not null, -- Can point to verse or devotional
  created_at timestamp with time zone default now()
);

-- Indexes for performance
create index idx_bible_verses_chapter on bible_verses(chapter_id);
create index idx_bible_chapters_book on bible_chapters(book_id);
create index idx_devotionals_date on devotionals(publish_date);

-- Reading Plans Tables
CREATE TABLE reading_plans (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  description text,
  total_days integer NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE reading_plan_days (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  plan_id uuid REFERENCES reading_plans(id) ON DELETE CASCADE,
  day_number integer NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE(plan_id, day_number)
);

CREATE TABLE reading_plan_chapters (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  day_id uuid REFERENCES reading_plan_days(id) ON DELETE CASCADE,
  chapter_id uuid REFERENCES bible_chapters(id) ON DELETE CASCADE,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE(day_id, chapter_id)
);

CREATE TABLE user_plan_progress (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid DEFAULT '00000000-0000-0000-0000-000000000000', -- Simplified for now
  chapter_id uuid REFERENCES bible_chapters(id) ON DELETE CASCADE,
  completed_at timestamp with time zone DEFAULT now(),
  UNIQUE(user_id, chapter_id)
);

-- Indexes for performance
CREATE INDEX idx_reading_plan_days_plan ON reading_plan_days(plan_id);
CREATE INDEX idx_reading_plan_chapters_day ON reading_plan_chapters(day_id);
CREATE INDEX idx_user_progress_user ON user_plan_progress(user_id);
