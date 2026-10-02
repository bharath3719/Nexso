/**
 * passes.ts — the shape of a visitor pass as the guard endpoints return it, and
 * the wording the gate screens put around it.
 *
 * The verify endpoint hands back `usable` alongside the pass, and that boolean
 * is the one the "Allow entry" button obeys — the status alone is not enough,
 * because an ACTIVE pass whose window opens this evening is still a no right
 * now. What the status IS good for is explaining the refusal, which is what
 * passUnusableReason does.
 */

import { formatDateTime } from './format';

export type GuardPass = {
  id: number;
  pass_code: string;
  visitor_name: string;
  visitor_phone: string | null;
  purpose: string | null;
  vehicle: string | null;
  valid_from: string;
  valid_until: string;
  status: string;
  created_at: string;
  updated_at: string | null;
  unit_number: string | null;
  tower_name: string | null;
  resident_name: string | null;
};

/**
 * Why this pass cannot be used, in words a guard can repeat to the person in
 * front of them. "Come back after 6pm" and "this was cancelled" are different
 * conversations, so they get different sentences.
 */
export function passUnusableReason(pass: GuardPass): string {
  switch (pass.status) {
    case 'USED':
      return 'This pass has already been used.';
    case 'EXPIRED':
      return `This pass expired on ${formatDateTime(pass.valid_until)}.`;
    case 'REVOKED':
      return 'The resident cancelled this pass.';
    case 'ACTIVE':
      // The only way an ACTIVE pass is unusable: its window has not opened. The
      // other end is impossible — the endpoints expire a lapsed pass on read.
      return `Not valid yet — this pass starts at ${formatDateTime(pass.valid_from)}.`;
    default:
      return 'This pass is not valid right now.';
  }
}

/** The one line of timing that matters for a pass in a list, given its status. */
export function passTiming(pass: GuardPass): string {
  if (pass.status === 'USED') {
    return `Entered ${formatDateTime(pass.updated_at ?? pass.valid_from)}`;
  }
  if (pass.status === 'ACTIVE' && new Date(pass.valid_from) > new Date()) {
    return `From ${formatDateTime(pass.valid_from)}`;
  }
  return `Until ${formatDateTime(pass.valid_until)}`;
}

/** True when the pass window is open right now — i.e. the visitor may walk in. */
export function isValidNow(pass: GuardPass): boolean {
  if (pass.status !== 'ACTIVE') return false;
  const now = Date.now();
  return new Date(pass.valid_from).getTime() <= now && new Date(pass.valid_until).getTime() >= now;
}
