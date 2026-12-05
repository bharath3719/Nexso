/**
 * BrandMark.jsx: the Nexso logo, whole or as the yellow mark alone.
 *
 *   <BrandMark />            full wordmark (navy text: use on light surfaces)
 *   <BrandMark markOnly />   just the yellow mark (fine on navy)
 *
 * There is one logo file. The mark sits at its left edge and is about as wide
 * as the image is tall, so a square window crops the wordmark away, the same
 * trick AppShell's collapsed sidebar uses.
 */

import * as React from "react";
import { cn } from "cn";

import logo from "@/assets/logo.png";

export function BrandMark({ markOnly = false, className }) {
  if (!markOnly) {
    return <img src={logo} alt="Nexso" className={cn("h-9 w-auto", className)} />;
  }
  return (
    <span className={cn("block size-9 shrink-0 overflow-hidden", className)} role="img" aria-label="Nexso">
      <img src={logo} alt="" className="h-full w-auto max-w-none" />
    </span>
  );
}
