/**
 * jobs.ts — the shape of a vendor job and the bits of formatting both vendor
 * screens need.
 *
 * A "job" is a row from /api/vendor-portal/tickets: an ordinary ticket, joined
 * server-side to the society, the raising resident and their unit. It is not the
 * same shape as the secretary's ticket list, which carries vendor_name instead
 * and none of the unit columns — hence a type of its own rather than a shared one.
 */

export type VendorJob = {
  id: number;
  ticket_id: string | null;
  category: string;
  description: string | null;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string | null;
  society_name: string | null;
  resident_name: string | null;
  resident_whatsapp: string | null;
  /** Free-text apartment as the resident gave it over WhatsApp — the fallback. */
  resident_apartment: string | null;
  unit_number: string | null;
  floor_number: number | null;
  tower_name: string | null;
};

/**
 * Where the vendor has to go.
 *
 * Prefers the structured tower/floor/unit join, because that is the society's
 * own numbering. Falls back to users.apartment, which is whatever the resident
 * typed into WhatsApp when the ticket was raised — often right, never canonical.
 */
export function jobLocation(job: Pick<VendorJob, 'tower_name' | 'floor_number' | 'unit_number' | 'resident_apartment'>): string {
  const structured = [
    job.tower_name,
    job.floor_number != null ? `Floor ${job.floor_number}` : null,
    job.unit_number,
  ]
    .filter(Boolean)
    .join(' · ');

  return structured || job.resident_apartment || 'Location not recorded';
}
