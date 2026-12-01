-- Run in the Supabase SQL Editor as a project administrator.
-- Counts are current account records, not activity or device counts.
select
  count(*) as total_users,
  count(*) filter (where not is_anonymous) as registered_users,
  count(*) filter (
    where not is_anonymous and email_confirmed_at is not null
  ) as confirmed_email_users,
  count(*) filter (where is_anonymous) as guest_users
from auth.users;
