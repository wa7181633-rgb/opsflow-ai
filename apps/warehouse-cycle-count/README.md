# Warehouse Cycle Count

Android-first, responsive bag-level warehouse cycle-count application.

## GitHub delivery boundary
All application source, migrations, tests, and Android APK build automation are maintained in this repository under `apps/warehouse-cycle-count`. Work is isolated on `feat/warehouse-cycle-count`; existing `opsflow-ai` product code and database are not modified.

## Dedicated backend
- Supabase project: `warehouse-cycle-count`
- Project ref: `gndvqqzvudtnvronlcph`
- Region: Mumbai (`ap-south-1`)
- Dedicated PostgreSQL schema: `warehouse`

## Current app scaffold
- React + TypeScript + Vite + Capacitor Android.
- Excel/CSV bag-level preview with barcode and positive KG validation.
- Bag barcode identity preserved as text.
- Duplicate, expected, and unexpected scan classification.
- Android ML Kit camera barcode scanner integration.
- Keyboard-wedge Bluetooth scanner/manual entry.
- Local device persistence and count report export.
- Supabase email/password sign-in client scaffold.
- Unit tests for core bag-count calculations.
- GitHub Actions workflow builds a debug APK and uploads it as an artifact.

## Configuration
Copy `.env.example` to `.env` for local web development and supply the dedicated Supabase project URL and anon/publishable key. Never put service-role keys or database passwords in frontend environment variables or Git.

GitHub Actions Android build currently supports a test build without privileged backend secrets. Live sign-in and server-side inventory operations require a configured anon key and the remaining backend onboarding/API integration.

## Current limitations
The current MVP scaffold does not yet implement server-side Excel batch import, admin bootstrap, warehouse CRUD/role management, persistent server-side count sessions/scans, offline queue reconciliation, or end-to-end device validation. The local Excel import and scan list are device-local test functionality, not yet a production warehouse ledger.

## Android APK
A successful workflow run publishes `warehouse-cycle-count-debug-apk` as a downloadable GitHub Actions artifact. The APK is a debug/test build, not a Play Store release.
