/**
 * ResidentFields.jsx: the resident details shared by the wizard's add-resident
 * dialog (AddResidentModal) and the society page's ResidentFormDialog.
 * Values are the API's: resident_type OWNER | TENANT, preferred_contact
 * WHATSAPP | CALL | SMS | EMAIL, bhk one of BHK_OPTIONS or "".
 */

import * as React from "react";

import { Input } from "@/components/ui/input";
import { Field } from "@/components/blocks/Field";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { BHK_OPTIONS, CONTACT_PREFERENCE_OPTIONS } from "@/constants";
import { validateEmail, validatePhone } from "@/utils/validation";

export const TYPE_OPTIONS = [
  { value: "OWNER",  label: "Owner" },
  { value: "TENANT", label: "Tenant" },
];
export const CONTACT_OPTIONS = CONTACT_PREFERENCE_OPTIONS.map((o) => ({ value: o.key, label: o.text }));
const BHK_SELECT = [{ value: "", label: "Not set" }, ...BHK_OPTIONS.map((b) => ({ value: b, label: b }))];

export const EMPTY_RESIDENT = {
  name: "", phone: "", email: "", aadhar_number: "",
  preferred_contact: "WHATSAPP", bhk: "", resident_type: "OWNER", family_members: 0,
};

export function residentFormFrom(r) {
  if (!r) return { ...EMPTY_RESIDENT };
  return {
    name:              r.name              ?? "",
    phone:             r.phone             ?? "",
    email:             r.email             ?? "",
    aadhar_number:     r.aadhar_number     ?? "",
    preferred_contact: r.preferred_contact || "WHATSAPP",
    bhk:               r.bhk               ?? "",
    resident_type:     r.resident_type     || "OWNER",
    family_members:    r.family_members    ?? 0,
  };
}

/** Field errors for the shared fields; `{}` when the form is fine. */
export function validateResident(form) {
  const errs = {};
  if (!form.name.trim()) errs.name = "Name is required.";
  if (!form.phone.trim()) errs.phone = "Phone number is required.";
  else { const p = validatePhone(form.phone); if (p) errs.phone = p; }
  const e = validateEmail(form.email); if (e) errs.email = e;
  return errs;
}

/**
 * @param {(key: string, value: any) => void} set
 * @param {string[]} [takenTypes]  resident types this unit already has (disabled in the select)
 */
export function ResidentFields({ form, set, errors = {}, takenTypes = [], idPrefix = "rf" }) {
  const id = (k) => `${idPrefix}-${k}`;
  const text = (k) => (e) => set(k, e.target.value);
  const typeOptions = TYPE_OPTIONS.map((o) => ({
    ...o,
    disabled: takenTypes.includes(o.value),
    label: takenTypes.includes(o.value) ? `${o.label} (already in this unit)` : o.label,
  }));

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name" htmlFor={id("name")} required error={errors.name} className="sm:col-span-2">
        <Input id={id("name")} value={form.name} onChange={text("name")} placeholder="e.g. Ramesh Kumar" aria-invalid={!!errors.name} />
      </Field>
      <Field label="Phone" htmlFor={id("phone")} required error={errors.phone}>
        <Input id={id("phone")} type="tel" inputMode="tel" value={form.phone} onChange={text("phone")} placeholder="98765 43210" aria-invalid={!!errors.phone} />
      </Field>
      <Field label="Email" htmlFor={id("email")} error={errors.email}>
        <Input id={id("email")} type="email" value={form.email} onChange={text("email")} placeholder="email@example.com" aria-invalid={!!errors.email} />
      </Field>
      <Field label="Resident type" htmlFor={id("type")}>
        <SimpleSelect id={id("type")} value={form.resident_type} onValueChange={(v) => set("resident_type", v)} options={typeOptions} />
      </Field>
      <Field label="Preferred contact" htmlFor={id("contact")}>
        <SimpleSelect id={id("contact")} value={form.preferred_contact} onValueChange={(v) => set("preferred_contact", v)} options={CONTACT_OPTIONS} />
      </Field>
      <Field label="House size" htmlFor={id("bhk")}>
        <SimpleSelect id={id("bhk")} value={form.bhk} onValueChange={(v) => set("bhk", v)} options={BHK_SELECT} />
      </Field>
      <Field label="Family members" htmlFor={id("family")}>
        <Input
          id={id("family")}
          type="number"
          min={0}
          max={20}
          inputMode="numeric"
          value={String(form.family_members ?? 0)}
          onChange={(e) => set("family_members", Number(e.target.value) || 0)}
        />
      </Field>
      <Field label="Aadhaar" htmlFor={id("aadhar")} hint="Optional" className="sm:col-span-2">
        <Input id={id("aadhar")} value={form.aadhar_number} onChange={text("aadhar_number")} placeholder="XXXX XXXX XXXX" />
      </Field>
    </div>
  );
}
