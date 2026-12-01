# UI migration: Fluent UI → Tailwind CSS + shadcn/ui

**Branch:** `feature/ui-modernize` · **Started:** 2026-12-01 · **Status:** Phases 1–3 done (the secretary, resident and vendor portals and the shared Guide drawer are on the new system)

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

## Coexistence rules (read before touching a page)

Fluent and Tailwind run side by side until Phase 6. These rules keep the new
system from changing any unmigrated screen.

1. **`nx-ui` scopes the reset.** Tailwind's global preflight is *not* loaded.
   A copy scoped to `.nx-ui` lives in `tailwind.css`. Put `nx-ui` on the root
   element of every migrated page. The `AppShell` puts it on the sidebar and
   top bar only, never on `<main>`, because unmigrated pages render there.
2. **`@source` lists migrated files.** Automatic content detection is off
   (`source(none)`). Add each migrated file or folder to the `@source` list in
   `tailwind.css`, otherwise its classes generate no CSS. This stops a legacy
   class like `hidden` or `container` from accidentally producing a utility.
3. **Legacy wins conflicts.** Tailwind sits in cascade layers. Legacy `.css`
   files and Fluent's injected styles are unlayered, so they win where both set
   a property. If a migrated element looks wrong, check for a legacy class or
   element selector reaching it.
4. **Portals need `nx-ui` too.** Radix renders popovers in a portal at the
   end of `<body>`, outside any `.nx-ui` tree. Every shadcn *content* component
   carries `nx-ui` in its base classes: done for `SheetContent`,
   `DropdownMenuContent`, `DropdownMenuSubContent`, `TooltipContent`,
   `PopoverContent`, `SelectContent`, `DialogContent` and `AlertDialogContent`.
   Do the same for any new content component.
5. **React 18 refs.** shadcn's current components are written for React 19,
   where `ref` is a plain prop. On React 18 a function component used as a
   Radix `asChild` child, or as a direct child of `Presence`, silently loses its
   ref: popovers anchor at (0,0) and exit animations break. Wrap those in
   `React.forwardRef` and mark the patch with a `// Nexso:` comment. Patched so
   far: `Button`, `Input`, `Textarea`, `SidebarMenuButton`, `SheetOverlay`,
   `DialogOverlay`, `AlertDialogOverlay`. The React 19 upgrade below removes
   the need.
6. **No Fluent in migrated files.** No `@fluentui/react` imports, and no `T`,
   `CSS_T`, `cssConstants` or `theme.js`. Use Tailwind tokens instead.
7. **Adding a shadcn component:** run `npx shadcn@latest add <name>` from
   `frontend/`, then apply rules 4 and 5 to the new file. If the component
   depends on one we have patched (e.g. `command` → `dialog`), the CLI stops at
   an overwrite prompt and hangs: answer no, or add it by hand as
   `ui/command.jsx` was.
8. **No browser-native pickers or dialogs.** No `<select>`, `<input type="date">`,
   `type="month"`, `type="datetime-local"`, `window.confirm` or `window.prompt`
   in a migrated page. Use the form blocks below; they keep the same value
   strings, so API payloads don't change.

### Folder layout

| Path | What |
|---|---|
| `src/components/ui/` | shadcn primitives. Generated, with patches marked `// Nexso:` |
| `src/components/shell/` | `AppShell`: sidebar, top bar, account menu, shared by all portals. A nav item can carry a `badge` count (a dot when the sidebar is collapsed) |
| `src/components/blocks/` | app-level building blocks: `PageHeader`, `StatCard`, `EmptyState`, `TicketStatusBadge`, `TicketTitle` (+ `TicketRowButton`, `ticketAge`), `TicketDetailSheet` (+ `TicketLifecycle`, which takes a `describe` function so each portal words the current step its own way), `AnnouncementCard`, `EventParts` (date tile, when / where line), and the form blocks below |
| `src/components/maintenance/` | migrated in place. `MaintenanceShared` keeps its old exports and props because the Fluent admin Maintenance page still imports it; each UI piece has its own `nx-ui` root |
| `src/hooks/useDashboardData.js` | moved out of the Fluent `DashboardShared.jsx` (deleted in Phase 3, along with `PortalStatCard`) |

## Per-page recipe

1. Add the file to `@source` in `tailwind.css`.
2. Give the page root `nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6`.
3. Swap components using the table below. Keep data fetching and behaviour as they are, so the diff is UI only.
4. Remove the page's legacy CSS classes. Delete CSS rules that nothing references any more.
5. Check at 1440px, at 1024px with the sidebar both expanded and collapsed, and at 375px (mobile sheet).
6. Tick it off below and update `guideContent.js` if any visible wording changed.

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
- [ ] `Maintenance.css`: the admin page still uses `.maint-controls`, and its `@media print` rule isolates the invoice preview. Move the print rule into `tailwind.css` and delete the rest when admin Maintenance migrates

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

### Phase 4: admin (NEXSO_ADMIN)
- [ ] `Layout.jsx` → `AppShell`. With `VendorLayout` done too, nothing uses the default `guide-launch` class: delete `Guide.css` and its import in `GuideLauncher.jsx`
- [ ] Dashboard, Users, Payments, Complaints, Maintenance, Vendors (+ `VendorDetail`, `VendorDocuments`). Admin Maintenance already renders the migrated `MaintenanceShared` pieces and `UpiSetupModal`; what's left there is its own page frame and society `Dropdown`. Then drop the event-shaped `onChange` shims in `MonthInput` / `StatusFilterSelect`
- [ ] `TicketsTable`, `UsersTable` (`DetailsList` → TanStack Table)
- [ ] Onboarding list, onboarding wizard (`OnboardingNew`, 1,725 lines), `SocietyDetail` (1,113) + modals, `Society3DView`

### Phase 5: entry points
- [ ] Login screens in `App.jsx` (resident OTP / secretary, vendor, admin)
- [ ] Guard portal and `PublicPassPage` (no Fluent today, so this is restyle only)

### Phase 6: remove Fluent
- [ ] Drop `@fluentui/react`, `initializeIcons()`, `ThemeProvider`, `theme.js`
- [ ] Retire `typography.js` and `cssConstants.js` (move any values still needed into tokens)
- [ ] Switch to the full `@import "tailwindcss"` (global preflight, auto source detection) and delete the scoped preflight and `@source` list
- [ ] Remove the `// Nexso:` forwardRef patches (after React 19)
- [ ] Update CLAUDE.md's design-system section to describe only the new system

### Cross-cutting
- [ ] **React 19 upgrade.** Fluent v8's peer range allows `<20`. Do it before many more shadcn components land, and click through every Fluent screen afterwards.
- [ ] **Code-split by portal.** The bundle is 1.6 MB minified (Vite already warns). Lazy-load each portal's routes by role.
- [ ] **Mobile app.** If the navy/yellow palette is adopted, mirror it in the Expo app's colour tokens so web and mobile match.
- [ ] Dark mode: tokens are laid out for it (`@custom-variant dark`), but it is out of scope for now.
