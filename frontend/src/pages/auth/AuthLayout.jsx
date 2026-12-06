/**
 * AuthLayout.jsx
 * ───────────────
 * The frame every sign-in screen shares: the form on a white column, and from
 * `lg` up a navy brand panel beside it that says what this portal is for.
 * Below `lg` the panel is dropped and the form takes the whole screen.
 *
 *   <AuthLayout title subtitle aside={RESIDENT_ASIDE} footer={<links/>}>
 *     <form>…</form>
 *   </AuthLayout>
 *
 * Used by the resident / secretary, vendor and admin sign-ins, the forced
 * password change (App.jsx → AuthScreens.jsx) and the guard sign-in.
 */

import * as React from "react";
import {
  BellRing, Building2, CalendarDays, ClipboardCheck, IdCard, MapPin, MessageSquareWarning,
  ReceiptIndianRupee, Route, ScanLine, ShieldCheck, Store, Wrench,
} from "lucide-react";
import { cn } from "cn";

import { BrandMark } from "@/components/blocks/BrandMark";

// ── What each portal's panel says ───────────────────────────────────────────
// Keep these to things the portal actually does (see guide/guideContent.js).

export const RESIDENT_ASIDE = {
  eyebrow: "Residents & secretaries",
  headline: "Your society, in one place.",
  points: [
    { icon: ReceiptIndianRupee,   text: "Pay maintenance and download bills and receipts" },
    { icon: MessageSquareWarning, text: "Raise complaints and follow them to the fix" },
    { icon: IdCard,               text: "Visitor passes your guests show at the gate" },
    { icon: CalendarDays,         text: "Notices, events and polls from your committee" },
  ],
};

export const VENDOR_ASIDE = {
  eyebrow: "Vendor portal",
  headline: "Every job, from assigned to done.",
  points: [
    { icon: BellRing, text: "New jobs show up the moment they're assigned to you" },
    { icon: MapPin,   text: "Where to go, and the resident's number, on each job" },
    { icon: Wrench,   text: "Start work and mark it resolved; the resident is told" },
  ],
};

export const ADMIN_ASIDE = {
  eyebrow: "Nexso admin",
  headline: "Every society, one console.",
  points: [
    { icon: Building2,          text: "Onboard societies, their units and residents" },
    { icon: Route,              text: "Route WhatsApp complaints to the right vendor" },
    { icon: Store,              text: "Verify vendors before they get any work" },
    { icon: ReceiptIndianRupee, text: "Keep an eye on maintenance collections" },
  ],
};

export const GUARD_ASIDE = {
  eyebrow: "Gate check",
  headline: "Know who's at the gate.",
  points: [
    { icon: ScanLine,       text: "Look up a visitor's pass by its code" },
    { icon: ShieldCheck,    text: "See at a glance whether it's valid right now" },
    { icon: ClipboardCheck, text: "Record the entry, so the pass can't be used again" },
  ],
};

// ── Layout ──────────────────────────────────────────────────────────────────

function BrandPanel({ eyebrow, headline, points }) {
  return (
    <aside className="relative hidden overflow-hidden bg-brand-navy text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
      <div aria-hidden="true" className="pointer-events-none absolute -top-32 -right-24 size-[28rem] rounded-full bg-brand-yellow/20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-24 size-[30rem] rounded-full bg-brand-sky/25 blur-3xl" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]"
      />

      <BrandMark markOnly className="relative size-12" />

      <div className="relative max-w-md">
        {eyebrow && <p className="text-sm font-medium tracking-wide text-brand-yellow uppercase">{eyebrow}</p>}
        <h2 className="mt-3 text-3xl leading-tight font-semibold tracking-tight xl:text-4xl">{headline}</h2>
        {points?.length > 0 && (
          <ul className="mt-8 grid gap-4">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-[15px] text-white/85">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-brand-yellow ring-1 ring-white/15 ring-inset">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="pt-1">{text}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

export function AuthLayout({ title, subtitle, aside = RESIDENT_ASIDE, footer, children, className }) {
  return (
    <div className={cn("grid min-h-svh bg-card lg:grid-cols-2", className)}>
      <div className="flex min-w-0 flex-col px-4 py-6 sm:px-10 sm:py-8">
        <header>
          <BrandMark />
        </header>

        <main className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>}
            <div className="mt-7">{children}</div>
          </div>
        </main>

        {footer && <footer className="text-center text-sm text-muted-foreground">{footer}</footer>}
      </div>

      <BrandPanel {...aside} />
    </div>
  );
}
