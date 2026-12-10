# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development (PWA is disabled in dev mode)
pnpm dev

# Production build (uses webpack, not Turbopack - required for next-pwa)
pnpm build

# Lint
pnpm lint
```

No test suite is configured. The package manager is **pnpm** (not npm).

## Environment

Create `.env.local` with:
```
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=...
CLERK_SECRET_KEY=...
```

Server-side requests also read `API_URL` (internal network URL) with fallback to `NEXT_PUBLIC_API_URL`.

## Architecture

**Grupo Zenit** is a Next.js 16 PWA for managing daily reports on solar photovoltaic and BESS (battery storage) installation projects. The app is Spanish-language throughout (UI, variable names, comments).

### Auth & Multi-tenancy

- **Clerk** handles authentication and multi-tenancy via Organizations.
- Each user must belong to a Clerk Organization (`orgId`). The organization maps to a company in the backend.
- `OrganizationProvider` (`components/providers/organization-provider.tsx`) auto-activates the user's first organization if none is active.
- `ClerkApiConfig` (`lib/api/clerk-config.tsx`) injects `getToken` into the API client singleton at app startup.
- Onboarding is complete when the org has at least one project. `app/page.tsx` is the onboarding gate: routes to the user's role landing (see Roles & Permissions below) if ready, shows `FirstProjectModal` for org admins, or shows error states for non-admins.

### Roles & Permissions

- **Backend is the only source of truth.** The frontend never reimplements the permission matrix — it fetches `GET /me` (via `meService`, wired into `AppContext`) and exposes it through `usePermissions()`.
- `usePermissions()` (from `lib/contexts/AppContext.tsx`, re-exported via `lib/hooks`) returns `{ role, scope, projectIds, landing, can(resource, action), canAccessProject(id) }`. `can()` returns `false` for everything until `/me` has actually loaded — never assume access by default.
- **Route ↔ resource mapping** lives in one place: `lib/permissions/route-access.ts` (`isNavItemVisible` for the sidebar, `checkRouteAccess` for the layout guard). Update it there, not per-component, if a route's resource changes.
- `components/layout/sidebar.tsx` filters `navItems` through `isNavItemVisible` — a role with no read access to a resource never sees it in the menu, not even greyed out.
- `app/(dashboard)/layout.tsx` waits for permissions to load before rendering (avoids a flash of the full sidebar), redirects to `landing` when the current route isn't in the user's `can()`, and renders a dedicated "pendiente de asignación" screen for role `sin_rol` instead of an empty dashboard.
- Six roles: `tecnologia | gerente_general | gerente_proyecto | jefe_obra | compras | sin_rol`. `gerente_proyecto` and `jefe_obra` have `scope: "assigned"` — every list they see (projects, reports, machinery…) is already filtered server-side to their assigned projects; the frontend does not filter again.
- Role/project assignment UI is in `components/setup/team-management.tsx` (`AppRoleEditor`), gated behind `can('usuarios', 'update')` — only `tecnologia` sees it. Uses `teamService.changeRole` / `teamService.updateProjectAssignments`, distinct from the Clerk-identity invite flow in the same file (`organization.inviteMember`).

### Data Flow

Initial data is loaded in the **root Server Component** (`app/layout.tsx`) via `lib/api/server.ts` using Clerk's server-side `auth()`. This pre-populates `AppProvider` to avoid client-side waterfalls. `permissions` (from `GET /me`) has no server-side preload — `AppProvider` fetches it client-side unconditionally on mount, independent of whether `initialData` was provided (see the dedicated `useEffect` for it in `AppContext.tsx`).

`AppContext` (`lib/contexts/AppContext.tsx`) is the single global state store (React Context + useState). It holds company, projects, team, machinery, baselines, dashboard summary, and permissions. Convenience hooks are exported from the same file: `useProjects`, `useCompany`, `useTeam`, `useMachinery`, `useSelectedProject`, `usePermissions`.

### API Client

`lib/api/client.ts` is a singleton `ApiClient` class. All requests go through `resilientFetch` from `lib/api/resilience.ts`, which combines:
- **Circuit Breaker**: opens after 5 failures, resets after 60s
- **Retry with exponential backoff**: 3 retries for GET, 1 for mutations

The client auto-attaches Clerk Bearer tokens. POST/PUT/PATCH mutations are not retried.

Domain-specific API services are in `lib/api/`: `company.ts`, `projects.ts`, `team.ts`, `machinery.ts`, `reports.ts`, `baselines.ts`, `dashboard.ts`, `organization.ts`. All export from `lib/api/index.ts`.

### Routing (App Router)

```
app/
  page.tsx                  # Onboarding gate / redirect
  (dashboard)/              # Route group — protected layout
    layout.tsx              # Auth guard; offline Clerk bypass after 2s
    tablero/page.tsx        # Dashboard / KPI overview
    reporte/page.tsx        # Daily report form
    avances/                # Project progress
    maquinaria/             # Machinery management
    configuracion/          # Settings
  offline/page.tsx          # PWA offline fallback page
  sign-in/                  # Clerk sign-in
```

The `(dashboard)/layout.tsx` redirects unauthenticated users and those without an org/project. When **offline**, it bypasses Clerk's auth check after a 2-second timeout to allow the cached PWA session to render.

### Offline / PWA

- `@ducanh2912/next-pwa` with Workbox. PWA is **disabled in development**.
- **Build must use `--webpack`** (`pnpm build`). The PWA plugin is incompatible with Turbopack.
- `lib/offline/db.ts`: Dexie (IndexedDB) database `ZenitOfflineDB` stores pending reports in a `pendingReports` table.
- `lib/offline/sync.ts`: syncs pending reports to the API when back online.
- `lib/hooks/useOfflineReports.ts`: wraps `useReports` with offline-aware `createReport` — queues locally when offline, syncs on reconnect.
- `lib/hooks/useOfflineStatus.ts`: tracks `navigator.onLine` and pending report count.
- `OfflineIndicator` component triggers sync with a delay (to let Clerk renew its token) after reconnection.

### Business Logic

All domain constants are in `lib/constants/`:
- `activities.ts`: `ACTIVITY_CATEGORIES` (hincas, trackers, módulos, obraElectrica, ensayos, inversores, cts, preComisionamiento, otras) and `BASELINE_ACTIVITY_MAPPING` (maps report activities to baseline variables).
- `weights.ts`: `PROJECT_TOTAL_PROGRESS_WEIGHTS` defines the 7 weighted activities for overall project progress (Hincado 15%, Trackers 20%, Módulos 10%, Cable BT/AC 25%, Cable BT/CC 20%, Cable MT 5%, Inversores 5%). Also exports `calculateTRIR` and `calculateLTIR` (safety metrics using 200,000-hour factor).

Calculation logic lives in `lib/utils/calculations.ts`.

### UI Components

Uses shadcn/ui (Radix UI primitives + Tailwind). Component config is in `components.json`. All shadcn components are in `components/ui/`. Custom app components are organized in `components/forms/`, `components/layout/`, `components/modals/`, `components/icons/`, `components/offline/`, `components/machinery/`.

The app uses Geist Sans/Mono fonts. The sidebar's height is `h-dvh` (pure CSS, handles the mobile URL bar) — don't go back to measuring `window.innerHeight` in JS: a stale measurement left the sidebar ending mid-screen.

### Backend Contract

The backend is a separate FastAPI service (not in this repo). Critical conventions:
- API responses must be **camelCase** (not snake_case)
- Dates in **ISO 8601**
- UUIDs as **strings**
- Backend docs are in `docs/API_BACKEND.md`, `docs/BACKEND_SETUP.md`, `docs/FRONTEND.md`

## Brand Colors

Two accent colors, defined once as tokens in `app/globals.css` (light and dark):

| Token | Color | Role |
|---|---|---|
| `--primary`, `--ring`, `--sidebar-primary` | `#d68f2d` | Primary emphasis: confirm, submit, main action |
| `--secondary`, `--accent`, `--sidebar-accent` | `#a1948b` | Secondary action, item hover |
| `--chart-1..5` | `#d68f2d`, `#a1948b`, `#a55b00`, `#e1c188`, `#76675e` | Chart series, alternating the two accents |

Both accents are **light** colors: white text on them lands at ~2.7:1, well below WCAG AA. That's why `--primary-foreground` / `--secondary-foreground` / `--accent-foreground` are a dark brown (`oklch(0.18 0.015 60)`, ≈7:1), not white. Never pair `bg-primary` with `text-white` — use `text-primary-foreground`.

Use the tokens, not raw hexes. The few hardcoded spots that can't (Clerk's `appearance` in `app/layout.tsx`, the PWA `theme_color` in `app/manifest.ts`, Recharts `fill`/`stroke`) carry the hex literal with a comment.

**Not** part of this palette: categorical status colors — role badges in `team-management.tsx`, machinery/equipment event colors, fleet note types, toast variants, and `CATEGORY_COLORS` for activities. Those encode meaning, so they keep their own blue/cyan/purple/green/amber scale. The backend PDFs mirror the same two accents (`BRAND_PRIMARY` in `src/services/*pdf_generator.py`).

## API Client — Error Handling

`ApiError` shape: `{ message: string, code: string, details?: unknown }` where `code` is the HTTP status as a string. To check for a 404:
```typescript
} catch (error: any) {
  if (error?.code === '404') return null;
  throw error;
}
```
The resilience layer retries GETs up to 3 times but **never retries POST/PUT/PATCH**.

`apiClient.get(endpoint, params)` — second argument becomes URL query params (key-value object).

## Reports — Key Patterns

### Transport format
`reportsService.create()` and `update()` always send **multipart/form-data**: the JSON payload goes in a `data` field (`formData.append('data', JSON.stringify(...))`), images as separate `images` fields. Never send raw JSON to these endpoints.

### Getting the latest report
```typescript
const lastReport = await reportsService.getLatestByProject(projectId)
// Returns DailyReport | null — uses GET /reports/latest?projectId=...
// Returns null on 404 (no prior reports for that project)
```

### Hooks: useReports vs useOfflineReports
- **`useOfflineReports`**: use in forms that create/edit reports. Offline-aware: queues to IndexedDB when offline, syncs on reconnect.
- **`useReports`**: use in read-only views (history, dashboard). No offline queue.

## Theoretical S curve — loaded per activity

What the user loads is **one cumulative series per activity**, not a project curve: `theoretical-curve-setup.tsx` is a grid of activity (rows, from `ACTIVITY_CATEGORIES` minus `isCustom`) × week (columns). The project's S curve is **derived by the backend**, weighting each activity by its weight in the loaded scope, and arrives in `dataPoints` read-only — sending it does nothing. Post only `activities`.

- **Two ways in, both first-class**: by hand in the grid *and* by importing the Excel (same shape: a row per activity, a column per week). They store exactly the same thing, so what gets imported stays editable. Don't drop either one.
- **Surface the coverage.** `hasTotals: false` means the project has no scope yet and there is no curve to compute — the plan still saves. `coverage < 100` with `uncoveredActivities` means part of the scope has no plan, so the theoretical curve never reaches 100 and every deviation reads better than it is. Both warnings are rendered in the setup screen, and the Tablero repeats the second one under the chart.
- **Client-side validation mirrors the server's** (each activity non-decreasing and ending at 100) so the user sees the problem in the grid instead of a 422 — but it is a convenience, never the control.

`validateSpreadsheetFile()` is reused for the upload — a usability filter, not a control; the backend revalidates everything. A rejected import comes back 422 with `errors[]` (row, column, value, message); render them, because the file is all-or-nothing.

## Progress percentages

The backend does all the maths; the frontend only renders. Two different numbers travel per category and it's easy to confuse them:

- **`stage.progress`** — how far along that category is, 0-100, weighting its sub-activities with the client's ponderación. This is the bar next to the category name.
- **`stage.weight`** — how much that category counts toward the project's overall figure, after redistributing over the scope actually loaded. The weights of all the stages add up to 100.

Sub-activity rows stay a plain `reportado / total`; they are not weighted.

Never recompute a weighted percentage in the client: the weights live in `src/core/activity_weights.py` on the server, generated from the client's spreadsheet. `getAverageProgress()` in `dashboard-overview.tsx` is only a fallback for when `overallProgress` is missing, and it's deliberately a simple mean rather than a half-right reimplementation.

## Weekly report

`weekly-report-history.tsx` lists, generates, downloads and exports. The PDF and the Excel are built entirely on the server — the frontend never assembles report content, it only picks a project and a week.

- **`reportNumber` is what identifies the report**, not `weekNumber`. The first is the correlative of the informe (1, 2, 3…) and has no gaps; the second is the *project* week and does — a week with no report has no number. Show the correlative as the badge and keep the week as context.
- **`EXCEL_SECTIONS` mirrors `ALL_SECTIONS` in `weekly_excel_generator.py`.** The backend silently ignores an unknown section, so a stale key doesn't break the download — it just quietly stops producing that sheet, which is worse. Update both together.
- Manual generation posts the Monday and Sunday of the week; regenerating passes `force` and **keeps the same report number**.

## Project Totals (the work scope)

`components/setup/totals-setup.tsx` replaced the manual baseline form. It shows the **whole catalog** (`projectTotalsService.getFullCatalog()`, i.e. `?includeAll=true`), including items not in the scope yet, and loads it two ways: uploading the Excel template (replaces everything) or by hand — flip an item to SÍ, type its quantity, save (`saveItems()` → `PUT /project-totals/{id}/items`, only the changed rows). An item at SÍ needs a quantity > 0 (same rule as the backend); unconfirmed ones stay at NO. Rows are keyed by `JSON.stringify([category, subActivity, component])`, never a hyphen-joined string. It's mounted from `project-management.tsx`, gated by `can("totales", "update")`.

- `validateSpreadsheetFile()` in `lib/utils/sanitize.ts` is a **usability filter, not a control** — the backend revalidates extension, MIME, magic bytes and ZIP structure. Never treat a client-side check as the defense.
- A rejected import returns 422 with `errors[]` (row, column, value, message). Render them: the file is all-or-nothing, so the user needs to know exactly what to fix.
- Re-uploading replaces the whole scope **and discards manual quantity edits** — confirm before doing it.
- Only items with `applies: true` are shown; the rest aren't part of the project's scope.

`Baseline`, `baselinesService`, `useBaseline`, `lib/utils/calculations.ts` and `lib/constants/weights.ts` were all deleted. The last two were dead code that duplicated the backend's now-obsolete weights.

## Trabajadores (workforce)

Optional per daily report. The backend is the source of truth for everything below; see its CLAUDE.md for the rules.

- **Page `/trabajadores`** (`components/workers/workers-management.tsx`, resource `trabajadores`, sidebar between Reportes Semanales and Flota): project selector (already scope-filtered by the backend), summary by empresa and by función (stacked directo/indirecto), and the editable list. Edit/add/delete are gated per action with `can("trabajadores", …)`; delete is a soft delete (`estado: "baja"`) with "Ver bajas" / "Reactivar".
- **Import** (`components/setup/workers-setup.tsx`, from Configuración → Proyectos → "Trabajadores") is gated by `can("trabajadores","read") && can("proyectos","update")` — same pair the backend requires: Tecnología, and Gerente de Proyecto / Jefe de Obra on their assigned projects. Uploading **replaces the whole roster**, so it's confirmed when people are already loaded. The función list is defined by users in the template's FUNCIONES sheet; the manual forms only offer that list (`workersService.getFunctions()`).
- **Daily report**: "Usar listado de trabajadores" next to "Personal en Sitio" (hidden when the full day is suspended). Everyone starts present; uncheck who's absent. `components/forms/workforce-panel.tsx` holds the row model and pure helpers (tested in `__tests__/utils/workforce.test.ts`). A row's `hours: null` means "the day's shift" (net shift minus partial suspension) and follows the schedule until the user types a value. With the list on, the staff inputs are read-only counts — the backend recomputes them anyway.
- **Send only `{ workerId, hours }` for roster people.** Name/empresa/función/tipo for those come from the server; only people added for that day alone travel with their full data. Changing project drops the list (it was another site's roster).

## "Línea Base" is called "Totales" in the UI

The product name changed and so did the model. `project.hasBaseline` kept its name — it's already in the API contract and renaming it buys nothing.

## Activity Catalog

`lib/constants/activities.ts` holds `ACTIVITY_CATEGORIES` — the 18 categories, their sub-activities and the unit each sub-activity is reported in. It's the mirror of `src/core/activity_catalog.py` in the backend, which **validates against it and returns 422** on mismatch, so the two files must say exactly the same thing. The backend test `tests/test_activity_catalog.py` parses this file and fails if they drift — run the backend suite after touching it.

- `subActivityLabels()`, `unitFor()`, `componentOptions()`, `componentLabel()` and `acceptsComponent()` are the accessors; don't reach into the record directly.
- Sub-activity is required, except for `movilizacion` (no sub-activities, fixed unit `%`) and `otras` (free description + unit).
- `component` carries a **third selector**, offered only by the categories that define one: `obraElectrica` (label "Tipo de Cable", options `CABLE_TYPES`) and `estructurasMenores` (label "Componentes", options `STRUCTURE_COMPONENTS`). Read them with `componentOptions()` / `componentLabel()` / `acceptsComponent()` — never hardcode either list. It's optional, and the two lists don't cross: the backend returns 422 for a cable on a structure or vice versa.
- **Pass the sub-activity to `componentOptions(category, subActivity)`.** Some pairs don't exist (`excludedCombinations`; e.g. Cable BT/CC is never dug or covered), and the backend rejects them with "no aplica a". Reading `cat.components` directly would offer an option the server refuses. `ActivityForm` also clears the chosen component when the new sub-activity doesn't accept it.
- `ActivityForm` renders straight from the catalog — it has no local copy any more.
- `BASELINE_ACTIVITY_MAPPING` in the same file still points at the old taxonomy and is unused; it gets rewired with the progress engine.

## Daily Report — sending and validation

`reportsService.create()` and `update()` **always** send `FormData` with a `data` field, with or without photos. The endpoint reads the report from a form field, so a plain JSON body leaves it empty and the backend answers "Se requiere campo 'data'". Photos are optional; sending zero of them is normal.

Numbers are parsed with `Number()`, never `parseFloat()`. `parseFloat("45abc")` returns `45` and `parseFloat("abc")` returns `NaN`, which the old `|| 0` turned into a silent zero — a typo travelled to the backend as a quantity of zero and nobody noticed. `findNumericError()` in `daily-report-form.tsx` runs before both submit and draft, and its bounds mirror the backend's; an empty field still counts as 0, so nothing became newly required.

## Daily Report Form — Gotchas

### Local Activity type (not from lib/types)
`components/forms/daily-report-form.tsx` defines its own local `Activity` interface where **all numeric fields are strings** (`quantity`, `workers`). They are parsed to numbers only in `prepareReportData()` before submission. Do not use `ActivityEntry` from `lib/types` directly in form state.

### ActivityForm re-initialization (critical)
`ActivityForm` initializes its local state (`selectedCategory`, `selectedSubActivity`, `selectedComponent`) via a `useEffect` that watches **`activity.id`**, not the field values. When programmatically setting activity data (e.g. autocomplete from last report), always generate **new random IDs** for each activity so the effect fires and the UI re-initializes:
```typescript
const mappedActivities = lastReport.activities.map(a => ({
  id: Math.random().toString(36).substr(2, 9), // new ID = triggers useEffect in ActivityForm
  ...
}))
setActivities(mappedActivities)
```

### predefinedActivities (activity-form.tsx)
Source of truth for valid categories in the form UI: `hincas | trackers | modulos | calidad | obraElectrica | ensayos | inversores | cts | otras`. Each entry defines `subActivities`, optional `components`, and `unit` or `getUnit(subActivity)`. The description and unit fields are auto-generated from the selected category + sub-activity + component.

### Form entry point
`app/(dashboard)/reporte/page.tsx` only renders `<ReportHistory />`. The "Nuevo Reporte" form is toggled **inside** `ReportHistory` via `showNewReportForm` state. `DailyReportForm` receives `existingReport` (null = create, object = edit) and `onBack` callback.

## Offline Infrastructure

These files **must exist** or the app fails to compile:
- `lib/offline/db.ts` — Dexie DB (`ZenitOfflineDB`), `OfflinePendingReport` type, helpers `generateOfflineId`, `filesToOfflineImages`, `offlineImagesToFiles`
- `lib/offline/sync.ts` — exports `syncPendingReports()` and `getPendingCount()`; called by `useOfflineStatus` and `OfflineIndicator`
- `components/offline/OfflineIndicator.tsx` — imported in `app/(dashboard)/layout.tsx`; shows offline banner and auto-syncs after 3 s delay on reconnect (delay lets Clerk renew the auth token before making authenticated API calls)

## Date Utilities

Always use `formatDateLocal(dateStr, options?)` from `lib/utils` for displaying dates. Avoid `new Date(dateStr)` directly on `YYYY-MM-DD` strings — it parses as UTC midnight and shifts the day in negative-offset timezones.

### Proyectos Solar / BESS

`Project.projectType` (`'solar' | 'bess'`) decide el catálogo de actividades.
`lib/constants/activities.ts` tiene un bloque por tipo
(`SOLAR_ACTIVITY_CATEGORIES`, `BESS_ACTIVITY_CATEGORIES`, espejo del backend,
con test de sincronía en `drzback/tests/test_activity_catalog.py`) y
`ACTIVITY_CATEGORIES`, que los junta **solo para buscar por id** (etiquetas en
historial, vista previa, Tablero).

- Todo lo que **recorre** el catálogo usa el del proyecto:
  `activityCategoriesFor(tipo)` (selector del parte, Curva S) y
  `filterCategoriesFor(tipos)` (filtros de Avances e historial: el tipo del
  proyecto elegido, o los tipos presentes con "todos").
- El parte valida antes de enviar lo mismo que el backend
  (`categoryBelongsTo`, `requiresComponent`) y, al cambiar a un proyecto de
  otro tipo, descarta las actividades cargadas.
- Configuración → Proyectos: el tipo se elige al crear (y se puede cambiar
  mientras el proyecto esté vacío; el backend responde 409 si no). Totales y
  Curva S descargan la plantilla del tipo (`?projectType=`). Los proyectos BESS
  suman el botón **Ponderación** (`components/setup/weights-setup.tsx`,
  `projectWeightsService`), con el mismo permiso que Totales.
- Los errores de importación con filas a corregir llegan en `err.details` (el
  `ApiError` del cliente), no en `err.data`.
