import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  doublePrecision,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// Mirrors drizzle/*.sql (plain SQL migrations are the source of truth).

export const methods = pgTable("method", {
  id: uuid("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  kind: text("kind", { enum: ["pour_over", "espresso"] }).notNull(),
  notes: text("notes").notNull().default(""),
});

export const grinders = pgTable("grinder", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull().unique(),
  settingMin: doublePrecision("setting_min").notNull(),
  settingMax: doublePrecision("setting_max").notNull(),
  settingStep: doublePrecision("setting_step").notNull().default(1),
  settingLabel: text("setting_label").notNull().default("setting"),
  notes: text("notes").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .default(sql`date_trunc('milliseconds', current_timestamp)`),
});

export const grinderMethodHints = pgTable(
  "grinder_method_hint",
  {
    grinderId: uuid("grinder_id")
      .notNull()
      .references(() => grinders.id, { onDelete: "cascade" }),
    methodId: uuid("method_id")
      .notNull()
      .references(() => methods.id, { onDelete: "cascade" }),
    rangeNote: text("range_note").notNull(),
  },
  (t) => [primaryKey({ columns: [t.grinderId, t.methodId] })],
);

export const bags = pgTable("bag", {
  id: uuid("id").primaryKey(),
  roaster: text("roaster").notNull(),
  name: text("name").notNull(),
  origin: text("origin").notNull().default(""),
  process: text("process").notNull().default(""),
  variety: text("variety").notNull().default(""),
  roastDate: date("roast_date"),
  status: text("status", { enum: ["open", "finished"] })
    .notNull()
    .default("open"),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .default(sql`current_timestamp`),
});

export const brews = pgTable("brew", {
  id: uuid("id").primaryKey(),
  bagId: uuid("bag_id")
    .notNull()
    .references(() => bags.id, { onDelete: "restrict" }),
  grinderId: uuid("grinder_id")
    .notNull()
    .references(() => grinders.id, { onDelete: "restrict" }),
  methodId: uuid("method_id")
    .notNull()
    .references(() => methods.id, { onDelete: "restrict" }),
  grindSetting: doublePrecision("grind_setting").notNull(),
  doseG: doublePrecision("dose_g").notNull(),
  waterG: doublePrecision("water_g"),
  yieldG: doublePrecision("yield_g"),
  waterTempC: doublePrecision("water_temp_c"),
  totalTimeS: integer("total_time_s"),
  rating: integer("rating"),
  tastingNotes: text("tasting_notes").notNull().default(""),
  nextTime: text("next_time").notNull().default(""),
  isBest: boolean("is_best").notNull().default(false),
  brewedAt: timestamp("brewed_at", { withTimezone: true }).notNull(),
  puckPrep: text("puck_prep").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .default(sql`date_trunc('milliseconds', current_timestamp)`),
});

export const brewPourSteps = pgTable(
  "brew_pour_step",
  {
    brewId: uuid("brew_id")
      .notNull()
      .references(() => brews.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    startS: integer("start_s").notNull(),
    targetTotalG: doublePrecision("target_total_g").notNull(),
    note: text("note").notNull().default(""),
  },
  (t) => [primaryKey({ columns: [t.brewId, t.position] })],
);
