-- Optimistic concurrency for the grinder form: the app sets updated_at on every write.
-- Millisecond precision so the value survives a round trip through JavaScript and a hidden form field.
alter table grinder add column updated_at timestamp with time zone not null default date_trunc('milliseconds', current_timestamp);
