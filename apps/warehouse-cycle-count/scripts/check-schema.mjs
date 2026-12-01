import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const sql = readFileSync(new URL("../supabase/migrations/20261201170000_initial_schema.sql", import.meta.url), "utf8");
const required = [
  "create schema if not exists warehouse",
  "create table warehouse.inventory_units",
  "unique (organization_id, barcode)",
  "create table warehouse.inventory_snapshot_units",
  "create table warehouse.cycle_count_sessions",
  "create table warehouse.cycle_count_scans",
  "create table warehouse.stock_variances",
  "enable row level security",
  "create policy inventory_units_warehouse_access",
  "create policy sessions_warehouse_access"
];
for (const fragment of required) assert.ok(sql.toLowerCase().includes(fragment), `Missing schema requirement: ${fragment}`);
assert.ok(sql.includes("bag_weight_kg numeric(12,3) not null check (bag_weight_kg > 0)"));
assert.ok(sql.includes("unique (session_id, barcode)"));
console.log(`Schema contract checks passed (${required.length + 2} assertions).`);
