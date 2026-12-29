-- Prevent authenticated clients from modifying server-owned score/stat columns on profiles
create or replace function public.guard_profile_score_columns()
returns trigger
language plpgsql
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    if new.total_points is distinct from old.total_points
      or new.wins is distinct from old.wins
      or new.matches_played is distinct from old.matches_played
      or new.win_streak is distinct from old.win_streak
      or new.best_streak is distinct from old.best_streak
      or new.last_daily_reward_ist is distinct from old.last_daily_reward_ist
      or new.achievements is distinct from old.achievements then
      raise exception 'Forbidden: score and stat columns are server-managed';
    end if;
  end if;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_score_columns on public.profiles;
create trigger trg_guard_profile_score_columns
  before update on public.profiles
  for each row
  execute function public.guard_profile_score_columns();
