/**
 * GuideDrawer.jsx
 * ────────────────
 * The in-app guide, opened from the header of every portal shell.
 *
 * A large dialog with a table of contents on the left and one section at a time
 * on the right. Below `md` it fills the screen and the contents become a
 * horizontal strip. Content is data, not markup — see guideContent.js.
 *
 * Search filters the table of contents by matching against a section's title
 * and its flattened text, so a secretary who types "utr" lands on the
 * verification section without knowing what it is called.
 *
 * Built on the new design system (see frontend/UI-MIGRATION.md). The admin and
 * vendor portals that open it are still on Fluent, which is fine: the dialog
 * portals into <body> and DialogContent carries its own `nx-ui` root.
 */

import * as React from "react";
import { cn } from "cn";
import {
  BadgeCheck,
  BellRing,
  BookOpen,
  Building2,
  CalendarSync,
  ChevronRight,
  CircleCheck,
  Clock,
  Contact,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Flag,
  HandCoins,
  House,
  Info,
  LifeBuoy,
  Lightbulb,
  ListChecks,
  Lock,
  LogIn,
  MapPin,
  Megaphone,
  MessageSquareText,
  OctagonAlert,
  ReceiptIndianRupee,
  ReceiptText,
  Search,
  SearchX,
  Settings,
  Store,
  Ticket,
  TriangleAlert,
  Users,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/blocks/EmptyState";
import { getGuide } from "./guideContent.js";

// ── Section icons ─────────────────────────────────────────────────────────────
// Keyed by the `icon` name a section gives in guideContent.js. Listed one by one
// so the bundle carries only these; add an entry when a section needs a new one.

const SECTION_ICONS = {
  BadgeCheck, BellRing, Building2, CalendarSync, Clock, Contact, CreditCard,
  FileSpreadsheet, FileText, Flag, HandCoins, House, LifeBuoy, ListChecks, Lock,
  LogIn, Megaphone, MessageSquareText, ReceiptIndianRupee, ReceiptText, Settings,
  Store, Ticket, TriangleAlert, Users, Wallet, Wrench,
};

const sectionIcon = (name) => SECTION_ICONS[name] || FileText;

// ── Tone tables ───────────────────────────────────────────────────────────────

// Callouts. `[&>svg]` overrides Alert's own `[&>svg]:text-current`.
const NOTE_TONES = {
  info:    { icon: Info,          className: "border-brand-navy/15 bg-secondary text-brand-navy [&>svg]:text-brand-navy" },
  tip:     { icon: Lightbulb,     className: "border-violet-200 bg-violet-50 text-violet-950 [&>svg]:text-violet-600" },
  warn:    { icon: TriangleAlert, className: "border-amber-200 bg-amber-50 text-amber-950 [&>svg]:text-amber-600" },
  danger:  { icon: OctagonAlert,  className: "border-red-200 bg-red-50 text-red-950 [&>svg]:text-red-600" },
  success: { icon: CircleCheck,   className: "border-emerald-200 bg-emerald-50 text-emerald-950 [&>svg]:text-emerald-600" },
};

// Status pills. Same shape and hues as TicketStatusBadge, so a chip in the
// guide looks like the badge it describes.
const CHIP_TONES = {
  red:    { pill: "bg-rose-50 text-rose-700 ring-rose-600/15",          dot: "bg-rose-500" },
  amber:  { pill: "bg-amber-50 text-amber-800 ring-amber-600/20",       dot: "bg-amber-500" },
  blue:   { pill: "bg-sky-50 text-sky-800 ring-sky-600/20",             dot: "bg-sky-500" },
  violet: { pill: "bg-violet-50 text-violet-800 ring-violet-600/20",    dot: "bg-violet-500" },
  green:  { pill: "bg-emerald-50 text-emerald-800 ring-emerald-600/20", dot: "bg-emerald-500" },
  slate:  { pill: "bg-slate-100 text-slate-600 ring-slate-500/15",      dot: "bg-slate-400" },
};

// ── Inline markup: **bold**, *italic* and `code` ──────────────────────────────

function RichText({ text }) {
  if (text == null) return null;
  // Bold is tried before italic, so `**x**` never reads as two empty italics.
  const parts = String(text).split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
          return <strong key={i} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
          return <em key={i}>{part.slice(1, -1)}</em>;
        }
        if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
          return (
            <code
              key={i}
              className="rounded-md border border-foreground/10 bg-foreground/5 px-1.5 py-px font-mono text-[0.85em] whitespace-nowrap text-foreground"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </>
  );
}

// ── Block renderers ───────────────────────────────────────────────────────────

function Block({ block }) {
  switch (block.type) {
    case "p":
      return <p><RichText text={block.text} /></p>;

    case "where":
      return (
        <div className="flex w-fit max-w-full flex-wrap items-center gap-x-1.5 gap-y-1 rounded-lg bg-secondary px-3 py-1.5 text-xs text-secondary-foreground">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="sr-only">Where to find it:</span>
          {block.path.map((crumb, i) => (
            <React.Fragment key={i}>
              {i > 0 && <ChevronRight className="size-3 shrink-0 opacity-50" aria-hidden="true" />}
              <span className="font-medium">{crumb}</span>
            </React.Fragment>
          ))}
        </div>
      );

    case "steps":
      return (
        <ol className="flex flex-col">
          {block.items.map((item, i) => (
            <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
              {i < block.items.length - 1 && (
                <span className="absolute top-7 bottom-1 left-3 w-px -translate-x-1/2 bg-border" aria-hidden="true" />
              )}
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-navy text-xs font-semibold text-white tabular-nums">
                {i + 1}
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="font-medium text-foreground"><RichText text={item.t} /></p>
                {item.d && <p className="mt-0.5 text-muted-foreground"><RichText text={item.d} /></p>}
              </div>
            </li>
          ))}
        </ol>
      );

    case "bullets":
      return (
        <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-muted-foreground">
          {block.items.map((item, i) => (
            <li key={i} className="pl-1"><RichText text={item} /></li>
          ))}
        </ul>
      );

    case "note": {
      const tone = NOTE_TONES[block.tone] || NOTE_TONES.info;
      const Icon = tone.icon;
      return (
        // role="note", not Alert's default "alert": these are static, and an
        // alert role would be announced every time a section opens.
        <Alert role="note" className={tone.className}>
          <Icon aria-hidden="true" />
          {block.title && <AlertTitle className="line-clamp-none font-semibold">{block.title}</AlertTitle>}
          <AlertDescription className="block text-current [&_p]:leading-relaxed">
            <RichText text={block.text} />
          </AlertDescription>
        </Alert>
      );
    }

    case "table":
      return (
        <div className="overflow-hidden rounded-xl border">
          <Table className="min-w-[30rem]">
            <TableHeader className="bg-muted/60">
              <TableRow className="hover:bg-transparent">
                {block.head.map((h, i) => (
                  <TableHead key={i} className="h-9 px-3.5 text-xs font-semibold text-muted-foreground">{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {block.rows.map((row, ri) => (
                <TableRow key={ri} className="hover:bg-transparent">
                  {row.map((cell, ci) => (
                    <TableCell
                      key={ci}
                      className="px-3.5 py-2.5 align-top whitespace-normal text-muted-foreground first:font-medium first:text-foreground"
                    >
                      <RichText text={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      );

    case "chips":
      return (
        <dl className="divide-y rounded-xl border">
          {block.items.map((item, i) => {
            const tone = CHIP_TONES[item.tone] || CHIP_TONES.slate;
            return (
              <div key={i} className="flex flex-col gap-1.5 px-4 py-2.5 sm:flex-row sm:items-baseline sm:gap-4">
                <dt className="shrink-0 sm:w-48">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
                      tone.pill,
                    )}
                  >
                    <span className={cn("size-1.5 rounded-full", tone.dot)} aria-hidden="true" />
                    {item.label}
                  </span>
                </dt>
                <dd className="text-muted-foreground"><RichText text={item.d} /></dd>
              </div>
            );
          })}
        </dl>
      );

    case "faq":
      return (
        <div className="divide-y overflow-hidden rounded-xl border">
          {block.items.map((item, i) => (
            <details key={i} className="group/faq">
              <summary className="flex cursor-pointer list-none items-start gap-2.5 px-4 py-3 font-medium text-foreground transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted/60 [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-open/faq:rotate-90"
                  aria-hidden="true"
                />
                <span>{item.q}</span>
              </summary>
              <div className="pr-4 pb-3.5 pl-10.5 text-muted-foreground"><RichText text={item.a} /></div>
            </details>
          ))}
        </div>
      );

    default:
      return null;
  }
}

// ── Search helpers ────────────────────────────────────────────────────────────

/** Flatten every string in a section so search can match anything visible. */
function sectionText(section) {
  const out = [section.title];
  const walk = (value) => {
    if (typeof value === "string") { out.push(value); return; }
    if (Array.isArray(value)) { value.forEach(walk); return; }
    if (value && typeof value === "object") { Object.values(value).forEach(walk); }
  };
  walk(section.blocks);
  return out.join(" ").toLowerCase();
}

// ── Main component ────────────────────────────────────────────────────────────

/**
 * @param role            portal role, a key of GUIDES in guideContent.js
 * @param open            controlled open state
 * @param onOpenChange    Radix-style setter
 * @param returnFocusRef  element to focus on close (the launcher), since the
 *                        launcher lives outside this lazily loaded dialog and so
 *                        can't be a DialogTrigger
 */
export function GuideDrawer({ role, open, onOpenChange, returnFocusRef }) {
  const guide = getGuide(role);

  const [query,    setQuery]    = React.useState("");
  const [activeId, setActiveId] = React.useState(guide?.sections?.[0]?.id ?? null);
  const bodyRef = React.useRef(null);
  const tocRef  = React.useRef(null);

  // Search index — built once per guide, not per keystroke.
  const searchIndex = React.useMemo(() => {
    const map = {};
    (guide?.sections || []).forEach((s) => { map[s.id] = sectionText(s); });
    return map;
  }, [guide]);

  const sections = React.useMemo(() => guide?.sections || [], [guide]);
  const q = query.trim().toLowerCase();
  const matches = React.useMemo(
    () => (q ? sections.filter((s) => searchIndex[s.id]?.includes(q)) : sections),
    [q, sections, searchIndex],
  );

  // When a search excludes the open section, jump to the first match.
  React.useEffect(() => {
    setActiveId((current) =>
      matches.length && !matches.some((s) => s.id === current) ? matches[0].id : current,
    );
  }, [matches]);

  // A new section always starts at the top, and its contents entry is brought
  // into view: centred in the narrow horizontal strip, where it can be
  // off-screen; only if needed in the vertical rail.
  React.useEffect(() => {
    if (!open) return;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    tocRef.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [activeId, open]);

  if (!guide) return null;

  const active = sections.find((s) => s.id === activeId) || sections[0];
  const activeIndex = sections.findIndex((s) => s.id === active?.id);
  const next = sections[activeIndex + 1] || null;
  const ActiveIcon = sectionIcon(active?.icon);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex h-dvh max-h-dvh max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 p-0 sm:max-w-none md:h-[min(88dvh,56rem)] md:w-[calc(100%-3rem)] md:max-w-6xl md:rounded-2xl md:border"
        // Focus the reading pane rather than the search box: arrow keys scroll
        // the text straight away, and phones don't pop the keyboard on open.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          bodyRef.current?.focus();
        }}
        // Runs once the exit animation has finished. The section is kept, so
        // reopening returns the reader to where they were; the search is not.
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          setQuery("");
          returnFocusRef?.current?.focus();
        }}
      >
        {/* Header: title row, with search wrapping below it on narrow screens */}
        <header className="flex flex-wrap items-center gap-3 border-b px-4 py-3 md:flex-nowrap md:gap-4 md:px-6 md:py-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-navy text-brand-yellow md:size-10">
            <BookOpen className="size-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-base leading-tight font-semibold tracking-tight md:text-lg">
              {guide.title}
            </DialogTitle>
            <DialogDescription className="mt-0.5 line-clamp-2 text-xs md:text-sm">
              {guide.subtitle}
            </DialogDescription>
          </div>
          <div className="relative order-last w-full md:order-none md:w-64 md:shrink-0">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the guide"
              aria-label="Search the guide"
              className="pl-8"
            />
          </div>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground" aria-label="Close guide">
              <X />
            </Button>
          </DialogClose>
        </header>

        {/* Body: contents + one section */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <nav
            ref={tocRef}
            aria-label="Guide contents"
            className="shrink-0 overflow-x-auto border-b bg-muted/50 md:w-64 md:overflow-x-hidden md:overflow-y-auto md:border-r md:border-b-0 lg:w-72"
          >
            {matches.length === 0 ? (
              <p className="px-4 py-3 text-xs text-muted-foreground md:py-4">
                No section matches “{query.trim()}”.
              </p>
            ) : (
              <ul className="flex gap-1 p-2 md:flex-col md:p-3">
                {matches.map((s) => {
                  const Icon = sectionIcon(s.icon);
                  const isActive = s.id === active?.id;
                  return (
                    <li key={s.id} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveId(s.id)}
                        aria-current={isActive ? "true" : undefined}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring md:whitespace-normal",
                          isActive && "bg-brand-navy font-medium text-white shadow-sm hover:bg-brand-navy hover:text-white",
                        )}
                      >
                        <Icon className={cn("size-4 shrink-0", isActive && "text-brand-yellow")} aria-hidden="true" />
                        <span className="leading-snug">{s.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </nav>

          <div ref={bodyRef} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto outline-none">
            {matches.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title={`Nothing in this guide mentions “${query.trim()}”`}
                action={<Button variant="outline" size="sm" onClick={() => setQuery("")}>Clear search</Button>}
              />
            ) : active && (
              // Keyed by section so FAQ open/closed state doesn't carry over.
              <article key={active.id} className="mx-auto max-w-3xl px-5 py-6 md:px-10 md:py-8">
                <div className="mb-5 flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                    <ActiveIcon className="size-[18px]" aria-hidden="true" />
                  </span>
                  <h2 className="text-xl font-semibold tracking-tight text-foreground">{active.title}</h2>
                </div>

                <div className="flex flex-col gap-4 text-sm leading-relaxed text-foreground/80">
                  {active.blocks.map((block, i) => <Block key={i} block={block} />)}
                </div>

                {next && !q && (
                  <button
                    type="button"
                    onClick={() => setActiveId(next.id)}
                    className="group/next mt-8 flex w-full items-center justify-between gap-4 rounded-xl border bg-card px-4 py-3.5 text-left shadow-xs transition-colors outline-none hover:border-brand-sky/50 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="min-w-0">
                      <span className="block text-xs text-muted-foreground">Next</span>
                      <span className="block truncate text-sm font-medium text-foreground">{next.title}</span>
                    </span>
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-hover/next:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                )}
              </article>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
