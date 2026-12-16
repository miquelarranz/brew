create table method (
  id uuid primary key,
  slug text not null unique,
  name text not null,
  kind text not null check (kind in ('pour_over', 'espresso')),
  notes text not null default ''
);
--> statement-breakpoint
create table grinder (
  id uuid primary key,
  name text not null unique,
  setting_min double precision not null,
  setting_max double precision not null,
  setting_step double precision not null default 1 check (setting_step > 0),
  setting_label text not null default 'setting',
  notes text not null default '',
  check (setting_max >= setting_min)
);
--> statement-breakpoint
create table grinder_method_hint (
  grinder_id uuid not null references grinder (id) on delete cascade,
  method_id uuid not null references method (id) on delete cascade,
  range_note text not null,
  primary key (grinder_id, method_id)
);
--> statement-breakpoint
create table bag (
  id uuid primary key,
  roaster text not null,
  name text not null,
  origin text not null default '',
  process text not null default '',
  variety text not null default '',
  roast_date date,
  status text not null default 'open' check (status in ('open', 'finished')),
  notes text not null default '',
  created_at timestamp with time zone not null default current_timestamp
);
--> statement-breakpoint
create table brew (
  id uuid primary key,
  bag_id uuid not null references bag (id) on delete restrict,
  grinder_id uuid not null references grinder (id) on delete restrict,
  method_id uuid not null references method (id) on delete restrict,
  grind_setting double precision not null,
  dose_g double precision not null check (dose_g > 0),
  water_g double precision check (water_g > 0),
  yield_g double precision check (yield_g > 0),
  water_temp_c double precision,
  total_time_s integer check (total_time_s >= 0),
  rating integer check (rating between 1 and 5),
  tasting_notes text not null default '',
  next_time text not null default '',
  is_best boolean not null default false,
  brewed_at timestamp with time zone not null,
  puck_prep text not null default ''
);
--> statement-breakpoint
create index brew_bag_method_idx on brew (bag_id, method_id);
--> statement-breakpoint
create table brew_pour_step (
  brew_id uuid not null references brew (id) on delete cascade,
  position integer not null,
  start_s integer not null check (start_s >= 0),
  target_total_g double precision not null check (target_total_g > 0),
  note text not null default '',
  primary key (brew_id, position)
);
--> statement-breakpoint
insert into method (id, slug, name, kind, notes) values
  ('00000000-0000-4000-8000-000000000001', 'v60', 'V60', 'pour_over', ''),
  ('00000000-0000-4000-8000-000000000002', 'espresso', 'Espresso', 'espresso', 'Machine: Sage Bambino Plus.');
--> statement-breakpoint
insert into grinder (id, name, setting_min, setting_max, setting_step, setting_label, notes) values
  ('00000000-0000-4000-8000-000000000011', 'Baratza Encore ESP', 1, 40, 1, 'setting', 'Hint ranges are rough starting points.');
--> statement-breakpoint
insert into grinder_method_hint (grinder_id, method_id, range_note) values
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000002', '5–10'),
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', '18–25');
