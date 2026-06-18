-- ==========================================
-- ADAPTFIT DATABASE SCHEMA FOR SUPABASE
-- Run this in your Supabase SQL Editor to set up all tables and RLS policies.
-- ==========================================

-- 1. Profiles Table (inserted on Signup)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile" on public.profiles 
  for select using (auth.uid() = id);

create policy "Users can insert their own profile" on public.profiles 
  for insert with check (auth.uid() = id);

create policy "Users can update their own profile" on public.profiles 
  for update using (auth.uid() = id);


-- 2. Onboarding Data Table (upserted at the end of onboarding)
create table if not exists public.onboarding_data (
  user_id uuid references auth.users on delete cascade primary key,
  age integer,
  gender text,
  "heightCm" numeric,
  "weightKg" numeric,
  "bodyFatPct" numeric,
  "fitnessExperience" text,
  injuries text[],
  "gymAccess" text,
  "primaryGoal" text,
  timeline text,
  commitment integer,
  "workoutDays" text[],
  "workoutDuration" integer,
  "workoutTime" text,
  "activityLevel" text,
  "dietType" text,
  allergies text[],
  "culturalRestrictions" text,
  budget text,
  "cuisinePreferences" text[],
  "calorieTarget" text,
  "macroPreference" text,
  "mealsPerDay" integer,
  "aiPreferences" jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.onboarding_data enable row level security;

create policy "Users can view their own onboarding data" on public.onboarding_data 
  for select using (auth.uid() = user_id);

create policy "Users can upsert their own onboarding data" on public.onboarding_data 
  for all using (auth.uid() = user_id);


-- 3. AI Plans Table (caches generated AI plans)
create table if not exists public.ai_plans (
  user_id uuid references auth.users on delete cascade,
  plan_type text check (plan_type in ('workout', 'diet', 'recovery')),
  plan_data jsonb,
  generated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  expires_at timestamp with time zone not null,
  primary key (user_id, plan_type)
);

alter table public.ai_plans enable row level security;

create policy "Users can view their own AI plans" on public.ai_plans 
  for select using (auth.uid() = user_id);

create policy "Users can upsert their own AI plans" on public.ai_plans 
  for all using (auth.uid() = user_id);


-- 4. Workouts Table (stores active user workouts)
create table if not exists public.workouts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  name text not null,
  type text,
  duration integer,
  calories integer,
  exercises jsonb,
  ai_tip text,
  status text default 'in-progress',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.workouts enable row level security;

create policy "Users can view their own workouts" on public.workouts 
  for select using (auth.uid() = user_id);

create policy "Users can insert their own workouts" on public.workouts 
  for insert with check (auth.uid() = user_id);

create policy "Users can update their own workouts" on public.workouts 
  for update using (auth.uid() = user_id);


-- 5. User Stats Table (gamification features: levels, XP, streaks)
create table if not exists public.user_stats (
  user_id uuid references auth.users on delete cascade primary key,
  level integer default 1,
  xp integer default 0,
  total_workouts integer default 0,
  workout_streak integer default 0,
  longest_streak integer default 0,
  calories_burned integer default 0,
  last_workout_date date,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.user_stats enable row level security;

create policy "Users can view their own stats" on public.user_stats 
  for select using (auth.uid() = user_id);

create policy "Users can upsert their own stats" on public.user_stats 
  for all using (auth.uid() = user_id);


-- 6. Completed Workouts Table (history log of completed workouts)
create table if not exists public.completed_workouts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  workout_name text not null,
  workout_type text not null,
  duration integer default 0,
  calories integer default 0,
  exercises_completed jsonb default '[]'::jsonb,
  date date not null,
  completed_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.completed_workouts enable row level security;

create policy "Users can view their own completed workouts" on public.completed_workouts 
  for select using (auth.uid() = user_id);

create policy "Users can insert their own completed workouts" on public.completed_workouts 
  for insert with check (auth.uid() = user_id);
