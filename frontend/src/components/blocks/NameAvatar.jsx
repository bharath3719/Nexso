/**
 * NameAvatar.jsx: initials in a circle whose colour comes from the name, so the
 * same person or vendor is recognisable at a glance across lists. The hue is
 * computed at runtime, hence the inline style.
 */

import * as React from "react";
import { cn } from "cn";

function hue(name = "") {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return h;
}

export function initials(name = "") {
  return String(name || "").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
}

export function NameAvatar({ name, className }) {
  const h = hue(name || "");
  return (
    <span
      aria-hidden="true"
      className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold", className)}
      style={{ background: `hsl(${h} 60% 92%)`, color: `hsl(${h} 45% 30%)` }}
    >
      {initials(name) || "?"}
    </span>
  );
}
