-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Surveys Table
create table public.surveys (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'draft' check (status in ('draft', 'active', 'closed')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Questions Table
create table public.questions (
  id uuid primary key default uuid_generate_v4(),
  survey_id uuid references public.surveys(id) on delete cascade not null,
  text text not null,
  type text not null check (type in ('choice', 'rating', 'text', 'yes_no')),
  "order" integer not null default 1,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Options Table
create table public.options (
  id uuid primary key default uuid_generate_v4(),
  question_id uuid references public.questions(id) on delete cascade not null,
  label text not null,
  value text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Sessions Table (State machine tracking user position in survey)
create table public.sessions (
  id uuid primary key default uuid_generate_v4(),
  phone_number text not null,
  survey_id uuid references public.surveys(id) on delete cascade not null,
  current_question_index integer not null default 1,
  started_at timestamp with time zone default timezone('utc'::text, now()) not null,
  completed_at timestamp with time zone,
  -- Set when the respondent replies STOP: the number stays quiet until it
  -- sends RESTART or taps a fresh START_ link. NULL = engaged.
  opted_out_at timestamp with time zone
);

-- 5. Responses Table (Individual submission header)
create table public.responses (
  id uuid primary key default uuid_generate_v4(),
  session_id uuid references public.sessions(id) on delete cascade not null,
  survey_id uuid references public.surveys(id) on delete cascade not null,
  phone_number text not null,
  completed boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 6. Answers Table (Each recorded answer for a question)
create table public.answers (
  id uuid primary key default uuid_generate_v4(),
  response_id uuid references public.responses(id) on delete cascade not null,
  question_id uuid references public.questions(id) on delete cascade not null,
  option_id uuid references public.options(id) on delete cascade,
  text_answer text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 7. Processed Messages Table (idempotency guard for WhatsApp webhook retries —
-- Meta redelivers the same message id if it doesn't get a fast 2xx response;
-- rows here are never read back, only inserted-and-checked-for-conflict, and
-- grow unboundedly by design — cheap enough to leave unpruned at this scale)
create table if not exists public.processed_messages (
  id text primary key,
  received_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 8. Webhook Rate Limits (fixed-window counter, one row per phone number —
-- guards the webhook against a single sender, bug or abuse, hammering the
-- DB-write + outbound-WhatsApp-send path faster than a real respondent
-- ever would; not meant to be perfectly race-proof, just cheap and good
-- enough at this scale)
create table if not exists public.webhook_rate_limits (
  phone_number text primary key,
  window_start timestamp with time zone not null default timezone('utc'::text, now()),
  message_count integer not null default 1
);

-- Indexes for lightning fast lookups
create index idx_sessions_phone on public.sessions(phone_number, completed_at);
create index idx_questions_survey on public.questions(survey_id, "order");
create index idx_responses_survey on public.responses(survey_id);
create index idx_answers_response on public.answers(response_id);

-- Enable Row Level Security (RLS)
alter table public.surveys enable row level security;
alter table public.questions enable row level security;
alter table public.options enable row level security;
alter table public.sessions enable row level security;
alter table public.responses enable row level security;
alter table public.answers enable row level security;
alter table public.processed_messages enable row level security;
alter table public.webhook_rate_limits enable row level security;

-- Ownership-scoped policies. The WhatsApp bot (app/api/webhook, lib/survey-engine.ts)
-- talks to Postgres with the service-role key, which bypasses RLS entirely — these
-- policies only govern what a signed-in dashboard user (anon key + session) can see.
-- processed_messages and webhook_rate_limits get no policy at all: only the
-- service role ever touches either, so with RLS enabled and no grant, the
-- anon/authenticated roles simply can't see them.

create policy "Owners manage their surveys" on public.surveys
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Owners manage questions on their surveys" on public.questions
  for all using (
    exists (
      select 1 from public.surveys
      where surveys.id = questions.survey_id and surveys.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.surveys
      where surveys.id = questions.survey_id and surveys.user_id = auth.uid()
    )
  );

create policy "Owners manage options on their questions" on public.options
  for all using (
    exists (
      select 1 from public.questions
      join public.surveys on surveys.id = questions.survey_id
      where questions.id = options.question_id and surveys.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.questions
      join public.surveys on surveys.id = questions.survey_id
      where questions.id = options.question_id and surveys.user_id = auth.uid()
    )
  );

create policy "Owners view sessions on their surveys" on public.sessions
  for select using (
    exists (
      select 1 from public.surveys
      where surveys.id = sessions.survey_id and surveys.user_id = auth.uid()
    )
  );

create policy "Owners view responses on their surveys" on public.responses
  for select using (
    exists (
      select 1 from public.surveys
      where surveys.id = responses.survey_id and surveys.user_id = auth.uid()
    )
  );

create policy "Owners view answers on their responses" on public.answers
  for select using (
    exists (
      select 1 from public.responses
      join public.surveys on surveys.id = responses.survey_id
      where responses.id = answers.response_id and surveys.user_id = auth.uid()
    )
  );

-- ─── Additive migrations for existing projects ─────────────────────────
-- (Fresh installs get these from the CREATE TABLEs above. Do NOT re-paste
-- the full file over an existing project — apply just the new statements.)

-- Bot correctness work: respondent opt-out state on sessions.
alter table public.sessions
  add column if not exists opted_out_at timestamp with time zone;

-- Voice-note answers (migration): flags answers that came from a transcribed
-- WhatsApp voice note rather than typed text.
alter table public.answers add column if not exists is_voice boolean not null default false;
