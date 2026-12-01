# Warehouse Cycle Count

Bag-level barcode cycle-count application for multiple warehouses.

## Project boundaries

- Supabase project: `warehouse-cycle-count`
- Project ref: `gndvqqzvudtnvronlcph`
- Region: Mumbai (`ap-south-1`)
- Existing `opsflow-ai` database is not modified.
- This app currently lives under `apps/warehouse-cycle-count` in the existing public GitHub repository.

## Core model

Each physical bag has one unique barcode and one inventory-unit record. Excel imports provide the expected bag-level barcode and weight. Cycle counts compare the snapshot with scanned bag identities; barcode presence does not independently verify measured weight.

## Migration

Initial migration: `supabase/migrations/20261201170000_initial_schema.sql`

The migration creates a dedicated `warehouse` schema, bag-level inventory tables, count-session tables, audit structures, indexes, and initial RLS policies.

Before using the Supabase Data API, expose the `warehouse` schema in Supabase API settings. Never commit project passwords, service-role keys, or other secrets.

## Development status

Milestone 2 database foundation is applied to the dedicated Supabase project. The initial schema and organization-RLS hardening migrations are committed in this repository. Verification confirmed 20 tables, RLS enabled on all 20 tables, and 22 policies. The application UI, authentication onboarding, import workflow, and end-to-end scanner tests are not implemented yet.
