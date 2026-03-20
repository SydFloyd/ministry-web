create extension if not exists pgcrypto;

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  full_name text,
  birth_date date,
  role text not null default 'member' check (role in ('member', 'admin')),
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected')),
  approved_by uuid references members(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table if exists members
  add column if not exists birth_date date;

create table if not exists site_settings (
  singleton_key boolean primary key default true check (singleton_key = true),
  site_name text not null,
  site_short_name text not null,
  site_tagline text not null,
  logo_path text not null,
  logo_alt text not null,
  metadata_base_url text not null,
  contact_info_email text not null,
  contact_developers_email text not null,
  updated_by uuid references members(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists member_credentials (
  member_id uuid primary key references members(id) on delete cascade,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists member_name_changes (
  id bigserial primary key,
  member_id uuid not null references members(id) on delete cascade,
  previous_full_name text,
  new_full_name text,
  changed_by uuid references members(id) on delete set null,
  change_source text not null default 'self_service' check (
    change_source in ('self_service', 'admin_update', 'system')
  ),
  changed_at timestamptz not null default now()
);

create index if not exists idx_member_name_changes_member_id_changed_at
  on member_name_changes(member_id, changed_at desc);

create table if not exists member_admin_actions (
  id bigserial primary key,
  member_id uuid not null references members(id) on delete cascade,
  changed_by uuid references members(id) on delete set null,
  action_type text not null check (action_type in ('approval_status', 'role')),
  previous_value text,
  new_value text,
  created_at timestamptz not null default now()
);

create index if not exists idx_member_admin_actions_member_id_created_at
  on member_admin_actions(member_id, created_at desc);

create index if not exists idx_member_admin_actions_created_at
  on member_admin_actions(created_at desc);

create table if not exists news_items (
  id bigserial primary key,
  title text not null,
  summary text,
  body text not null,
  is_published boolean not null default true,
  created_by uuid references members(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bible_verses (
  id bigserial primary key,
  reference text not null unique,
  book text not null,
  chapter integer not null,
  verse_start integer not null,
  verse_end integer,
  translation text not null default 'KJV',
  verse_text text not null,
  created_at timestamptz not null default now()
);

create table if not exists prayer_requests (
  id bigserial primary key,
  member_id uuid references members(id) on delete set null,
  display_name text,
  is_anonymous boolean not null default false,
  request_text text not null,
  status text not null default 'open' check (status in ('open', 'answered', 'archived')),
  reviewed_by uuid references members(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_prayer_requests_reviewed_at on prayer_requests(reviewed_at);
create index if not exists idx_prayer_requests_created_at on prayer_requests(created_at desc);

create table if not exists contact_messages (
  id bigserial primary key,
  member_id uuid references members(id) on delete set null,
  sender_name text not null,
  sender_email text not null,
  category text not null check (category in ('general', 'prayer', 'support', 'event', 'other')),
  subject text not null,
  message_text text not null,
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolved_by uuid references members(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_contact_messages_status_created_at
  on contact_messages(status, created_at asc);

create table if not exists encouragement_posts (
  id bigserial primary key,
  author_id uuid references members(id) on delete set null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  published_at timestamptz
);

create table if not exists encouragement_comments (
  id bigserial primary key,
  post_id bigint not null references encouragement_posts(id) on delete cascade,
  member_id uuid references members(id) on delete set null,
  comment_text text not null,
  created_at timestamptz not null default now()
);

create table if not exists encouragement_polls (
  id bigserial primary key,
  post_id bigint not null references encouragement_posts(id) on delete cascade,
  question text not null,
  created_at timestamptz not null default now()
);

create table if not exists encouragement_poll_options (
  id bigserial primary key,
  poll_id bigint not null references encouragement_polls(id) on delete cascade,
  label text not null
);

create table if not exists encouragement_poll_votes (
  id bigserial primary key,
  poll_id bigint not null references encouragement_polls(id) on delete cascade,
  option_id bigint not null references encouragement_poll_options(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (poll_id, member_id)
);

create table if not exists prayer_circle_posts (
  id bigserial primary key,
  created_by uuid references members(id) on delete set null,
  title text not null,
  body text not null,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_prayer_circle_posts_published_at
  on prayer_circle_posts(published_at desc);

create table if not exists prayer_circle_reactions (
  id bigserial primary key,
  post_id bigint not null references prayer_circle_posts(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, member_id)
);

create index if not exists idx_prayer_circle_reactions_post_id
  on prayer_circle_reactions(post_id);

create table if not exists praise_posts (
  id bigserial primary key,
  created_by uuid references members(id) on delete set null,
  title text not null,
  body text not null,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_praise_posts_published_at
  on praise_posts(published_at desc);

create table if not exists praise_reactions (
  id bigserial primary key,
  post_id bigint not null references praise_posts(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, member_id)
);

create index if not exists idx_praise_reactions_post_id
  on praise_reactions(post_id);

create table if not exists trivia_weeks (
  id bigserial primary key,
  week_of date not null unique,
  title text not null,
  created_by uuid references members(id) on delete set null,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists trivia_questions (
  id bigserial primary key,
  week_id bigint not null references trivia_weeks(id) on delete cascade,
  prompt text not null,
  option_a text not null,
  option_b text not null,
  option_c text not null,
  option_d text not null,
  correct_option text not null check (correct_option in ('A', 'B', 'C', 'D'))
);

create table if not exists trivia_submissions (
  id bigserial primary key,
  week_id bigint not null references trivia_weeks(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  answers jsonb not null,
  correct_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (week_id, member_id)
);

create table if not exists trivia_posts (
  id bigserial primary key,
  title text not null,
  summary text,
  created_by uuid references members(id) on delete set null,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_trivia_posts_published_at
  on trivia_posts(published_at desc);

create table if not exists trivia_post_questions (
  id bigserial primary key,
  post_id bigint not null references trivia_posts(id) on delete cascade,
  position integer not null check (position between 1 and 10),
  answer_type text not null default 'text' check (answer_type in ('text', 'number', 'book')),
  prompt text not null,
  accepted_answers jsonb not null default '[]'::jsonb
);

create index if not exists idx_trivia_post_questions_post_id
  on trivia_post_questions(post_id);

alter table if exists trivia_post_questions
  add column if not exists answer_type text not null default 'text' check (answer_type in ('text', 'number', 'book'));

create table if not exists trivia_post_submissions (
  id bigserial primary key,
  post_id bigint not null references trivia_posts(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  score integer not null default 0,
  total_questions integer not null default 0,
  created_at timestamptz not null default now(),
  unique (post_id, member_id)
);

create index if not exists idx_trivia_post_submissions_post_id
  on trivia_post_submissions(post_id);

create table if not exists trivia_post_submission_answers (
  id bigserial primary key,
  submission_id bigint not null references trivia_post_submissions(id) on delete cascade,
  question_id bigint not null references trivia_post_questions(id) on delete cascade,
  answer_text text not null,
  is_correct boolean not null default false
);

create index if not exists idx_trivia_post_submission_answers_question_id
  on trivia_post_submission_answers(question_id);

create table if not exists ministry_events (
  id bigserial primary key,
  title text not null,
  description text,
  category text not null check (category in ('podcast', 'fellowship', 'bbq', 'fishing', 'camping', 'other')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists celebrations (
  id bigserial primary key,
  member_id uuid references members(id) on delete set null,
  display_name text not null,
  celebration_type text not null check (celebration_type in ('birthday', 'anniversary')),
  month integer not null check (month between 1 and 12),
  day integer not null check (day between 1 and 31),
  year integer,
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);
