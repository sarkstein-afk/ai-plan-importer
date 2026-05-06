create type plan_item_type as enum (
  'calendar_event',
  'task',
  'habit'
);

create type plan_item_status as enum (
  'pending',
  'completed',
  'cancelled'
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamp with time zone default now()
);

create table plan_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type plan_item_type not null,
  title text not null,
  description text,
  start_at timestamp with time zone,
  end_at timestamp with time zone,
  due_at timestamp with time zone,
  recurrence_rule text,
  reminder_minutes_before integer default 10,
  source_text text,
  ai_confidence numeric,
  needs_confirmation boolean default false,
  status plan_item_status default 'pending',
  external_calendar_event_id text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create table habit_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_item_id uuid not null references plan_items(id) on delete cascade,
  checkin_date date not null,
  completed boolean default true,
  created_at timestamp with time zone default now(),
  unique(user_id, plan_item_id, checkin_date)
);

alter table profiles enable row level security;
alter table plan_items enable row level security;
alter table habit_checkins enable row level security;

create policy "Users can view own profile" on profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);
create policy "Users can insert own profile" on profiles for insert with check (auth.uid() = id);

create policy "Users can view own plan items" on plan_items for select using (auth.uid() = user_id);
create policy "Users can insert own plan items" on plan_items for insert with check (auth.uid() = user_id);
create policy "Users can update own plan items" on plan_items for update using (auth.uid() = user_id);
create policy "Users can delete own plan items" on plan_items for delete using (auth.uid() = user_id);

create policy "Users can view own habit checkins" on habit_checkins for select using (auth.uid() = user_id);
create policy "Users can insert own habit checkins" on habit_checkins for insert with check (auth.uid() = user_id);
create policy "Users can update own habit checkins" on habit_checkins for update using (auth.uid() = user_id);
create policy "Users can delete own habit checkins" on habit_checkins for delete using (auth.uid() = user_id);

create or replace function handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();
