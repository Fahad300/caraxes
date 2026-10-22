-- Profile fields collected during onboarding, and the single function that
-- finishes onboarding atomically. See docs/PROFILE.md.
--
-- Current weight is deliberately not a profile column: it is the latest
-- weight_entries row, written here as the first entry. The training program
-- is the active routine, assigned through seed_default_data().

alter table public.profiles
  add column sex text check (sex in ('male', 'female')),
  add column date_of_birth date check (date_of_birth >= date '1900-01-01'),
  add column height_cm numeric(5, 1) check (height_cm between 120 and 230),
  add column goal_type text check (goal_type in ('fat_loss', 'recomp', 'bulk', 'maintain')),
  add column target_weight_kg numeric(5, 1) check (target_weight_kg between 30 and 300),
  add column target_date date,
  add column activity_level text
    check (activity_level in ('sedentary', 'light', 'moderate', 'very_active')),
  add column session_minutes integer not null default 90
    check (session_minutes between 30 and 180),
  add column calorie_target integer check (calorie_target between 800 and 10000),
  add column week_start smallint not null default 1 check (week_start between 1 and 7),
  add column default_rest_seconds integer not null default 90
    check (default_rest_seconds between 0 and 600),
  add column onboarded_at timestamptz,
  add constraint profiles_protein_range check (protein_target_high_g >= protein_target_low_g);

-- Finishes onboarding in one transaction: profile fields, first weight entry,
-- default program + supplements, then the onboarded flag. If anything fails,
-- nothing is saved and the user is still sent back to onboarding.
--
-- Age and target-date rules depend on today's date, so they are checked here
-- rather than in column constraints (which must stay immutable).
create function public.complete_onboarding(
  p jsonb,
  weight_kg numeric,
  weight_date date,
  seed jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_dob date := (p ->> 'date_of_birth')::date;
  v_target_date date := nullif(p ->> 'target_date', '')::date;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  if weight_kg is null or weight_kg < 30 or weight_kg > 300 then
    raise exception 'weight must be between 30 and 300 kg' using errcode = '22023';
  end if;
  if v_dob is null
     or v_dob > (current_date - interval '16 years')::date
     or v_dob < (current_date - interval '90 years')::date then
    raise exception 'age must be between 16 and 90' using errcode = '22023';
  end if;
  if v_target_date is not null and v_target_date <= current_date then
    raise exception 'target date must be in the future' using errcode = '22023';
  end if;

  insert into profiles (id) values (uid) on conflict do nothing;

  update profiles set
    display_name = nullif(trim(p ->> 'display_name'), ''),
    sex = p ->> 'sex',
    date_of_birth = v_dob,
    height_cm = (p ->> 'height_cm')::numeric,
    goal_type = p ->> 'goal_type',
    target_weight_kg = nullif(p ->> 'target_weight_kg', '')::numeric,
    target_date = v_target_date,
    activity_level = p ->> 'activity_level',
    session_minutes = (p ->> 'session_minutes')::integer,
    calorie_target = (p ->> 'calorie_target')::integer,
    protein_target_low_g = (p ->> 'protein_target_low_g')::integer,
    protein_target_high_g = (p ->> 'protein_target_high_g')::integer,
    water_target_ml = (p ->> 'water_target_ml')::integer,
    week_start = (p ->> 'week_start')::smallint,
    default_rest_seconds = (p ->> 'default_rest_seconds')::integer
  where id = uid;

  insert into weight_entries (user_id, logged_on, weight_kg)
  values (uid, weight_date, weight_kg)
  on conflict (user_id, logged_on) do update set weight_kg = excluded.weight_kg;

  perform seed_default_data(seed);

  update profiles set onboarded_at = now() where id = uid;
end;
$$;

revoke all on function public.complete_onboarding(jsonb, numeric, date, jsonb) from public, anon;
grant execute on function public.complete_onboarding(jsonb, numeric, date, jsonb) to authenticated;
