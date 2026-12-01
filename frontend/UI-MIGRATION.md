# UI migration: Fluent UI → Tailwind CSS + shadcn/ui

**Branch:** `feature/ui-modernize` · **Started:** 2026-12-01 · **Status:** Phase 1 in progress (secretary shell, dashboard and tickets done)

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
   `DropdownMenuContent`, `DropdownMenuSubContent` and `TooltipContent`. Do the
   same for `DialogContent`, `PopoverContent`, `SelectContent` etc. as they are
   added.
5. **React 18 refs.** shadcn's current components are written for React 19,
   where `ref` is a plain prop. On React 18 a function component used as a
   Radix `asChild` child, or as a direct child of `Presence`, silently loses its
   ref: popovers anchor at (0,0) and exit animations break. Wrap those in
   `React.forwardRef` and mark the patch with a `// Nexso:` comment. Patched so
   far: `SidebarMenuButton`, `SheetOverlay`. The React 19 upgrade below removes
   the need.
6. **No Fluent in migrated files.** No `@fluentui/react` imports, and no `T`,
   `CSS_T`, `cssConstants` or `theme.js`. Use Tailwind tokens instead.
7. **Adding a shadcn component:** run `npx shadcn@latest add <name>` from
   `frontend/`, then apply rules 4 and 5 to the new file.

### Folder layout

| Path | What |
|---|---|
| `src/components/ui/` | shadcn primitives. Generated, with patches marked `// Nexso:` |
| `src/components/shell/` | `AppShell`: sidebar, top bar, account menu, shared by all portals |
| `src/components/blocks/` | app-level building blocks: `PageHeader`, `StatCard`, `TicketStatusBadge`, `TicketTitle` (+ `TicketRowButton`, `ticketAge`), `TicketDetailSheet` |
| `src/hooks/useDashboardData.js` | moved out of the Fluent `DashboardShared.jsx`, which re-exports it |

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
- [ ] Residents (559)
- [ ] Announcements (232)
- [ ] Events (186)
- [ ] Polls (263)
- [ ] Broadcast (366)
- [ ] Maintenance (458) + `components/maintenance/*`
- [ ] Finances (`SecretaryExpenses`, 990, the largest)
- [ ] Profile (290) + `PasswordChangeFields`, `UpiSetupModal`
- [ ] Guide drawer (`GuideDrawer.jsx`, shared by every portal)
- [ ] Delete `SecretaryLayout.css` once no `sec-*` class is left

### Phase 2: resident portal
- [ ] `ResidentLayout` → `AppShell`
- [ ] Dashboard, Announcements, Billing, Complaints, Events, Polls, Profile, Visitor passes (8 pages, ~1,650 lines)

### Phase 3: vendor portal
- [ ] `VendorLayout` → `AppShell` (keep the notification badge: `SidebarMenuBadge`)
- [ ] Dashboard, Tickets, Profile (~700 lines)

### Phase 4: admin (NEXSO_ADMIN)
- [ ] `Layout.jsx` → `AppShell`
- [ ] Dashboard, Users, Payments, Complaints, Maintenance, Vendors (+ `VendorDetail`, `VendorDocuments`)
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
