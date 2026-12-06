# UI migration: Fluent UI → Tailwind CSS + shadcn/ui

**Branch:** `feature/ui-modernize` · **Started:** 2026-12-01 · **Status:** Phases 1–6 done. Every screen is on the new system, Fluent is uninstalled, Tailwind loads the standard way (global preflight, automatic class detection), the app is on React 19 with shadcn's components unpatched, and each portal is its own lazy-loaded chunk. Left: optional (mobile palette, dark mode; see Cross-cutting)

## Why

Fluent UI v8 is the design language of Microsoft Office 365: Segoe UI, grey
command bars, square grids. It makes Nexso look like an internal enterprise
tool. The target is a modern consumer-grade product feel.

For reference, NoBroker's site (checked 2026-12-01) is Next.js + Tailwind CSS
with hand-built components and no component library. We keep Vite and add
**shadcn/ui** on top of Tailwind. It gives us accessible, unstyled-by-default
Radix primitives whose source lives in our repo, so we can shape them freely.

The redesign also adopts the **real brand colours from the logo**, which the
old UI ignored in favour of generic Tailwind blue:

| Token | Hex | Used for |
|---|---|---|
| `brand-navy` | `#033d68` | primary actions, active nav, hero surfaces |
| `brand-yellow` | `#ffe700` | highlight CTA on navy, active-nav icon, avatar |
| `brand-sky` | `#51a3e5` | focus rings, hover accents |

## Stack

| Concern | Choice |
|---|---|
| Styling | Tailwind CSS v4 via `@tailwindcss/vite`. Entry: `src/styles/tailwind.css` |
| Components | shadcn/ui (`new-york`, plain JSX), generated into `src/components/ui/` |
| Primitives | `radix-ui` (pulled in by shadcn) |
| Class merging | `cn` package (shadcn's own replacement for `clsx` + `tailwind-merge`) |
| Icons | `lucide-react` |
| Font | Inter via `@fontsource/inter`, loaded globally in `main.jsx` |
| Responsive layout | Tailwind container queries (`@container/page`, `@xl/tickets:` …) so cards respond to their own width, which depends on whether the sidebar is open, not the viewport |

## Conventions (read before touching a page)

Tailwind loads the standard way since Phase 6: `@import "tailwindcss" source("..")`
in `src/styles/tailwind.css`, so the global preflight applies to everything and
every file under `src/` is scanned for classes. There is no `nx-ui` scope class
and no `@source` list any more.

1. **One legacy stylesheet.** `society3d.css` (the 3D scene, `s3d-*` classes)
   is the only CSS outside Tailwind. It is unlayered, so it wins any conflict
   with a utility. Everything else is Tailwind.
2. **Body text is 14px.** Set in `tailwind.css`'s base layer; text without a
   size utility inherits it. `rem` still follows the 16px root.
3. **React 19, so `ref` is a plain prop.** shadcn's components work as
   generated; no `forwardRef` wrappers. The two local patches left are marked
   `// Nexso:` (`command.jsx` was written by hand, `select.jsx` truncates its
   value). Keep marking any new patch that way so a regenerate doesn't lose it.
4. **No Fluent.** `@fluentui/react` is uninstalled and `T`, `CSS_T`,
   `cssConstants` and `theme.js` are deleted. Use Tailwind tokens.
5. **Adding a shadcn component:** run `npx shadcn@latest add <name>` from
   `frontend/`. If it depends on a component we have changed, the CLI stops at
   an overwrite prompt and can hang: answer no, or add it by hand as
   `ui/command.jsx` was.
6. **No browser-native pickers or dialogs.** No `<select>`, `<input type="date">`,
   `type="month"`, `type="datetime-local"`, `window.confirm` or `window.prompt`.
   Use the form blocks below; they keep the same value strings, so API payloads
   don't change.

### Folder layout

| Path | What |
|---|---|
| `src/components/ui/` | shadcn primitives. Generated, with patches marked `// Nexso:` |
| `src/components/shell/` | `AppShell`: sidebar, top bar, account menu, shared by all portals. A nav item can carry a `badge` count (a dot when the sidebar is collapsed) |
| `src/components/blocks/` | app-level building blocks: `PageHeader`, `StatCard`, `EmptyState`, `TicketStatusBadge`, `TicketTitle` (+ `TicketRowButton`, `ticketAge`), `TicketDetailSheet` (+ `TicketLifecycle`, which takes a `describe` function so each portal words the current step its own way), `AnnouncementCard`, `EventParts` (date tile, when / where line), `PassStatusBadge` (+ `isPassValidNow`, `passUnitLabel`; resident, guard and public pass pages), `BrandMark` (the logo, or just its yellow mark), and the form blocks below |
| `src/components/maintenance/` | migrated in place. `MaintenanceShared` is shared by the secretary and admin Maintenance pages |
| `src/hooks/useDashboardData.js` | moved out of the Fluent `DashboardShared.jsx` (deleted in Phase 3, along with `PortalStatCard`) |
| `src/pages/auth/` | `AuthLayout` (sign-in frame + per-portal brand panel) and `AuthScreens` (every sign-in form and the forced password change). The guard sign-in imports both |

## Per-page recipe

1. Give the page root `@container/page mx-auto flex w-full max-w-7xl flex-col gap-6`.
2. Swap components using the table below. Keep data fetching and behaviour as they are, so the diff is UI only.
3. Remove the page's legacy CSS classes. Delete CSS rules that nothing references any more.
4. Check at 1440px, at 1024px with the sidebar both expanded and collapsed, and at 375px (mobile sheet).
5. Tick it off below and update `guideContent.js` if any visible wording changed.

| Fluent v8 | Replacement |
|---|---|
| `Stack` | `div` + `flex` / `grid` utilities |
| `Text styles={T.*}` | semantic element + type utilities (`text-2xl font-semibold tracking-tight`) |
| `PrimaryButton` / `DefaultButton` | `Button` / `Button variant="outline"` |
| `IconButton` | `Button variant="ghost" size="icon"` |
| `TextField` | `Input` / `Textarea` + `Label` |
| `Dropdown` / `ComboBox` | `Select` / `Command` + `Popover` |
| `Dialog` / `Modal` | `Dialog` (`AlertDialog` for confirmations) |
| `Panel` | `Sheet` |
| `DetailsList` | `Table`, plus TanStack Table where sorting, selection or paging is needed |
| `Spinner` | `Skeleton` for content; `LoaderCircle className="animate-spin"` inside buttons |
| `MessageBar` | `Alert` |
| `Pivot` | `Tabs` |
| `Checkbox` / `Toggle` | `Checkbox` / `Switch` |
| `DatePicker` | `Popover` + `Calendar` |
| `Icon iconName` | `lucide-react` |
| `CommandBar` | a row of `Button`s |

### Form blocks

| Need | Block | Value |
|---|---|---|
| Labelled field with hint / error | `Field` (+ `FormError` for the whole form) | — |
| Short fixed list | `SimpleSelect` (maps `""` to a sentinel, so "All" filters keep working) | string |
| Long or searchable list (units, residents) | `Combobox` | any, returned as given |
| Date | `DatePicker` | `"YYYY-MM-DD"` |
| Date and time | `DateTimePicker` (date popover + 15-minute `TimeSelect`) | `"YYYY-MM-DDTHH:mm"` local |
| Month | `MonthPicker` | `"YYYY-MM"` |
| Yes/no setting | `Switch` in a bordered row with a description | boolean |
| Confirm a destructive action | `useConfirm()` → `await confirm({ title, description, confirmText, destructive })` | boolean |

Create and edit forms open in a `Dialog`, not inline on the page. Long forms use
`grid-rows-[auto_minmax(0,1fr)_auto]` on `DialogContent` so the body scrolls
between a fixed header and footer.

### Visual conventions

- Surfaces: shadcn `Card`, 12px radius (`--radius: 0.75rem`), hairline border plus `shadow-xs`.
- Status: rounded-full pill with a coloured dot (see `TicketStatusBadge`). Hues follow the legacy `STATUS_COLORS`.
- Actions: navy primary, yellow-on-navy for the single hero CTA, red only for destructive or emergency actions.
- Icons: lucide at 16–18px. Numbers: `tabular-nums`.
- First load shows skeletons. Background polls must not flash the page (`loading && !data`).

## Progress

### Phase 0: foundation ✅
- [x] Tailwind v4 + shadcn alongside Fluent, with scoped preflight and an explicit `@source`
- [x] Brand tokens from the logo
- [x] Inter actually loaded. It was declared in `app.css` / `theme.js` but never shipped, so every screen fell back to Segoe UI. This also refreshes the unmigrated screens.
- [x] `AppShell`: collapsible icon sidebar with tooltips, mobile sheet, account menu, breadcrumb top bar

### Phase 1: secretary portal
- [x] Shell: `SecretaryLayout` → `AppShell`
- [x] Dashboard: hero with ticket summary, KPI tiles (invites pending, resolved-awaiting-close), recent tickets (table/list by width), quick actions + emergency card
- [x] Tickets: status tabs, client-side search over the loaded page, table/list by width, read-only `TicketDetailSheet` (complaint, escalation note, lifecycle with who it's waiting on). The dashboard's recent tickets open the same sheet.
- [x] Form-control kit: `Select`, `Popover`, `Calendar`, `Dialog`, `AlertDialog`, `Command`, `Switch`, `Checkbox`, `Textarea`, `Label` + the form blocks above
- [x] Residents: table/list by width, row menu, add/edit dialog with a searchable unit picker
- [x] Announcements: card feed, create dialog (category select, urgent / pin switches)
- [x] Events: upcoming and past sections, create dialog with `DateTimePicker`
- [x] Polls: results in a side sheet, create dialog with option rows and an optional closing time
- [x] Broadcast: template and audience chips, tower select, in-app confirmations
- [x] Maintenance + `components/maintenance/*` (incl. `UpiSetupModal`): tabs, `MonthPicker`, dues table, close / reopen dialogs, reject-reason dialog instead of `window.prompt`
- [x] Finances (`SecretaryExpenses`): tabs, ledger tables, expense / income dialogs with `DatePicker`
- [x] Profile
- [x] Guide drawer (`GuideDrawer.jsx`, shared by every portal): `Dialog` with a contents rail (a horizontal strip below `md`), search, `Alert` callouts, `Table`s, status pills in `TicketStatusBadge` hues, FAQ as styled `<details>`. Section icons are lucide names, resolved through `SECTION_ICONS`. `Guide.css` is down to the launcher button the Fluent headers still use
- [x] Delete `SecretaryLayout.css` (no `sec-*` class left)
- [x] `Maintenance.css`: deleted with admin Maintenance in Phase 4; its print rule lives in `tailwind.css`

### Phase 2: resident portal ✅
- [x] `ResidentLayout` → `AppShell`. Nav in two groups (My home, Community); profile from the account menu. During the first-login profile gate (`isFirstSetup`) the nav is hidden and the top bar says "Complete your profile", since App.jsx renders only that form whatever the URL. `AppShell` gained a `pageTitle` override for this. The resident portal still has no Guide (`guideContent.js` has no `RESIDENT` entry)
- [x] Dashboard: navy hero with a dues / complaints summary and a context CTA (Pay dues when something is owed, else Create visitor pass), KPI tiles, notices card, quick actions
- [x] Announcements: the secretary's card, extracted to `blocks/AnnouncementCard` and shared (read-only here)
- [x] Billing: KPI tiles, Pending / History tabs, dues table / list by width, Pay now + Bill / Receipt PDF, toast via `MaintenanceShared`
- [x] Complaints: Open / Resolved sections, raise dialog (category select, Urgent switch), tracking sheet that opens instantly from the list row and loads the activity log behind it
- [x] Events: RSVP as a three-way toggle with live counts; past events show totals and the resident's answer
- [x] Polls: vote is pick-then-submit (radio list + Submit vote) instead of a single click, because a vote can't be changed from the UI afterwards. Closed polls show the final tally from `GET /api/resident/polls/:id/results` (403 while a poll is open). The page used to ask the secretary-only route, which always 403'd, so residents never saw results
- [x] Profile: section cards, `SimpleSelect` for contact / flat type / vehicle type, vehicle rows
- [x] Visitor passes: Active / Past sections, create dialog with two `DateTimePicker`s, share dialog, revoke via `useConfirm`
- [x] Delete `ResidentLayout.css` (no `res-*` / `ann-*` class left)

### Phase 3: vendor portal ✅
- [x] `VendorLayout` → `AppShell`. The new-ticket count (`/notifications`, polled every 30s) drives a bell in the top bar and a `SidebarMenuBadge` on My tickets, through a new `badge` field on `AppShell` nav items. The layout also re-counts at once when the vendor moves a ticket (`VENDOR_TICKETS_CHANGED` window event), instead of waiting up to 30s. My profile moved to the account menu, as in the other portals
- [x] `VendorTicketSheet` (in `pages/vendor/`, shared by Dashboard and Tickets): where to go, resident with Chat on WhatsApp / Call, `TicketLifecycle` with vendor wording, and the one action in the footer. `useAdvanceTicket` owns the PATCH, guards double taps, and asks before **Mark resolved**, since it messages the resident and can't be undone
- [x] Dashboard: navy hero with a "what's waiting" line and a context CTA, KPI tiles that open My tickets on that filter, recent tickets that open the sheet (the old rows only navigated away), and a "How a job moves" card. Polls every 30s like the secretary dashboard
- [x] Tickets: the status filter lives in `?status=`, so the bell works while you're already on the page (the old page read the param once, on mount). Tab counts come from `/stats`; the old chips counted the loaded, already-filtered page, so every other filter showed 0. Search over the loaded page, Start work / Mark resolved on each row, a page-level error instead of `alert()`
- [x] Profile: business card with a verification pill per status (the old badge was green whatever the status), details, trades, change password with `Field` + `Input`
- [x] Delete `VendorLayout.css`, `DashboardShared.jsx` / `.css`, and the unused `TicketTableHeader` / `PRIORITY_COLORS` in `TicketShared.jsx`

### Phase 4: admin (NEXSO_ADMIN) ✅
- [x] `Layout.jsx` / `LayoutShared.jsx` / `Layout.css` → `AdminLayout` on `AppShell`. Nav in groups (Operations, Societies, Money); the Open + Assigned count (`/api/tickets/stats`, every 30s) is a badge on Dashboard and re-counts at once after a ticket save (`ADMIN_TICKETS_CHANGED`). `Guide.css` deleted; `GuideLauncher` has no default class
- [x] `blocks/DataTable` (TanStack Table: sortable headers, pager, `resetKey` so polls don't reset the page) replaces `TicketsTable`, `UsersTable` and `useTableSort`'s DetailsList use. Also new blocks: `Toast` (moved out of `MaintenanceShared`, still re-exported), `SwitchRow`, `NameAvatar`; `Combobox` options take a `description`
- [x] Dashboard + Complaints share `pages/admin/AdminTicketSheet` (the `TicketDetailSheet` with admin wording and an assign / status footer). Status choices follow the backend state machine; picking a vendor for an Open ticket sets Assigned; an inactive vendor already on a ticket stays selectable so Save can't silently unassign. Complaints: status tabs in `?status=`, search, sortable / paged table
- [x] Users (society names resolved from the onboarding list), Payments (honest placeholder pointing at Maintenance)
- [x] Maintenance: society `Combobox`, `MonthPicker`, `SimpleSelect`. `MonthInput` / `StatusFilterSelect` shims removed; `MaintenanceConfigBar` calls `onToggle(checked)`. Without verify handlers the dues table says "Waiting for the secretary to confirm" instead of a dead button. `Maintenance.css` deleted; its print rule now lives in `tailwind.css`
- [x] Vendors: verification tabs (`?status=`), trade / active / emergency filters; `VendorDetail` is a sheet (Overview / Documents / Verification), `VendorFormDialog` adds and edits. `helperFunctions.tsx`, `Vendor.css` deleted
- [x] Onboarding list, `SocietyDetail` (3D or list view; residents added / edited / removed through `ResidentFormDialog` and `useConfirm`; secretary reset and a new gate-guard card), `AddResidentModal`, `StructurePreviewModal`, `SecretaryCredsDialog` (replaces `CredentialsBox`), `GuardAccountCard`
- [x] Wizard (`OnboardingNew`): same handlers; Excel rows are fixed in a dialog instead of inline native selects; drag-and-drop actually works now. `onboardingNew.css`, `onboardingNewStyles.js`, `onboardingModals.css`, `Onboarding.css`, `SocietyDetail.css` deleted
- [x] `Society3DView`: lucide icons, Tailwind toolbar and hover card; `society3d.css` keeps only the scene
- [x] `typography.js` and `cssConstants.js` deleted (nothing imports them any more)
- [x] Checked at 1024px (sidebar expanded and collapsed) and at 375px: no page scrolls sideways. One fix: `SocietyDetail`'s Towers and homes header wraps its 3D / List / Preview controls under the title instead of squeezing the description beside them. The dues table still scrolls inside its card on a phone (it is `MaintenanceShared`'s, same as the secretary's)
- [x] `guideContent.js` admin copy: Dashboard (not "Incident Dashboard") and Complaints both assign; the sidebar count re-counts after a save; vendors' queue is the Awaiting verification tab, documents and verification are tabs of the detail sheet; the gate guard login card (wizard + detail page); Reset password on the Secretary login card

### Phase 5: entry points ✅
- [x] Sign-in screens moved out of `App.jsx` into `pages/auth/`. `AuthLayout`: the form on a white column, plus from `lg` a navy panel saying what the portal is for (`RESIDENT_ASIDE`, `VENDOR_ASIDE`, `ADMIN_ASIDE`, `GUARD_ASIDE`; keep their bullets true to the portal). `AuthScreens`: `ResidentSecretarySignIn` (Resident / Secretary tabs; the OTP step has a 6-digit numeric field, Resend code, Change number, and a dev-mode Fill in), `VendorSignIn`, `AdminSignIn`, `ForcePasswordReset` (checks match and length before calling the API, and gained Sign out instead). Passwords have a show / hide toggle. App.jsx keeps the handlers; routing by URL is unchanged. `PasswordChangeFields` and the `.login-*` rules in `app.css` deleted
- [x] Guard portal: `GuardLogin` on `AuthLayout`; `GuardDashboard` rebuilt for a phone at the gate. A green / red verdict banner (allow, already used, expired, revoked, not valid until …), the pass details, and a sticky action bar so **Allow entry & mark used** stays in reach below the fold
- [x] `PublicPassPage`: navy "Valid now" pass when it admits, otherwise the status and why (used, expired, revoked, starts at …); shows the society address the API already returned; skeleton while loading
- [x] `ErrorBanner` (used on every page) moved off `app.css`'s `.nexso-error-*` rules to Tailwind; `MaintenanceShared`'s `ErrorBanner` now wraps it

### Phase 6: remove Fluent
- [x] Drop `@fluentui/react`, `initializeIcons()`, `ThemeProvider`, `theme.js` (done in Phase 5, once nothing imported Fluent). Also deleted: the unused `useTableSort.js` (DetailsList sorting)
- [x] Retire `typography.js` and `cssConstants.js` (done in Phase 4)
- [x] Switch to the full `@import "tailwindcss"` with `source("..")` (global preflight, class detection over `src/`). The scoped preflight, the `@source` list and every `nx-ui` class are gone, including the ones on shadcn content components. `app.css` deleted: its body defaults (14px, background, text colour) moved to `tailwind.css`'s base layer. `ErrorBoundary`'s fallback, which stays inline-styled so it renders without CSS, moved to the brand navy and Inter. Checked admin dashboard, ticket sheet, society detail (3D), wizard, Guide and Complaints at 375px
- [x] Remove the `// Nexso:` forwardRef patches (after React 19): `Button`, `Input`, `Textarea`, `SidebarMenuButton`, `SheetOverlay`, `DialogOverlay`, `AlertDialogOverlay` are back to shadcn's code. Checked: Combobox popover and the sidebar account menu anchor to their triggers, the collapsed sidebar's tooltips sit beside the icons, dialog and sheet overlays unmount on close, and the calendar's arrow keys move day focus
- [x] Update CLAUDE.md's design-system section to describe only the new system. CLAUDE.md is gitignored, so this lives in each checkout, not in the repo

### Cross-cutting
- [x] **React 19 upgrade.** `react` / `react-dom` 19.3. No code used `defaultProps`, legacy context or `findDOMNode`, so the only code change was dropping the `forwardRef` patches (Phase 6). react-router-dom 6, Radix, cmdk, react-day-picker and TanStack Table all accept React 19 without peer warnings
- [x] **Code-split by portal.** `App.jsx` keeps the session logic and the sign-in screens, and lazy-loads one module per portal from `src/portals/` (`AdminPortal`, `SecretaryPortal`, `ResidentPortal`, `VendorPortal`, `GuardPortal`) plus `PublicPassPage`, behind a spinner. `xlsx` loads on first use inside `parseXlsx` / `generateTemplateXlsx` (now async). `vite.config.js` keeps lucide icons in one `icons` chunk; without it, every icon two portals share became its own sub-1 kB file. Main bundle 1.53 MB → 330 kB (+47 kB icons); a portal adds 30–220 kB; `xlsx` (429 kB) only on the wizard's Excel step. Vite no longer warns. `main.jsx` reloads once on `vite:preloadError`, so a tab opened before a deploy picks up the new chunks; a second failure within 10s shows the ErrorBoundary instead of looping. Checked on a production build: each portal fetches only its own chunks, the template downloads and re-imports, no console errors
- [x] **Mobile app.** `mobile/src/theme/tokens.ts` carries the same navy / yellow / sky and surface tokens, status pills use the web's hues, and no screen hard-codes a colour outside `src/theme/`. Lives on branch `claude/mobile-brand-palette` (commit `c45c40e`, on top of the mobile line `wip/from-old-pc`), not on this branch. Still on Expo defaults: app icon and splash; avatars use generated pastels, not the web's yellow with navy initials
- [ ] Dark mode: tokens are laid out for it (`@custom-variant dark`), but it is out of scope for now.
