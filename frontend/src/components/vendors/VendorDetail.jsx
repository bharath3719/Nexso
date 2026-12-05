/**
 * VendorDetail.jsx: the vendor slide-over on the admin Vendors page.
 *
 *   Overview      contact, business details, trades; "Edit details" opens VendorFormDialog
 *   Documents     what the vendor uploaded (VendorDocuments)
 *   Verification  approve, or reject / suspend with a reason kept on the record
 *
 * Every change comes back through `onChanged(vendor)` with the saved row, and
 * the sheet stays open on the result.
 */

import * as React from "react";
import { FileText, IdCard, LoaderCircle, Pencil, ShieldCheck, Siren } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Field, FormError } from "@/components/blocks/Field";
import { api } from "@/services/api";
import { formatDateShort } from "@/utils/formatDate";
import { NameAvatar } from "@/components/blocks/NameAvatar";
import VendorDocuments from "./VendorDocuments.jsx";
import { VendorFormDialog } from "./VendorFormDialog.jsx";
import { InactiveTag, TradeChips, VendorStatusBadge, vendorStatusOf } from "./vendorStatus.jsx";

function Detail({ label, children }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-foreground">{children || <span className="text-muted-foreground">—</span>}</dd>
    </div>
  );
}

function Overview({ v, onEdit }) {
  return (
    <div className="grid gap-6">
      <section>
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Contact</h3>
        <dl className="mt-1 divide-y">
          <Detail label="Owner">{v.owner_name}</Detail>
          <Detail label="Phone">{v.phone && <a href={`tel:${v.phone}`} className="tabular-nums hover:underline">{v.phone}</a>}</Detail>
          <Detail label="Email">{v.email && <a href={`mailto:${v.email}`} className="hover:underline">{v.email}</a>}</Detail>
          <Detail label="WhatsApp"><span className="tabular-nums">{v.whatsapp_number}</span></Detail>
        </dl>
      </section>

      <section>
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Business</h3>
        <dl className="mt-1 divide-y">
          <Detail label="GST"><span className="font-mono text-xs">{v.gst}</span></Detail>
          <Detail label="Team size">{v.team_size ? `${v.team_size} ${v.team_size === 1 ? "person" : "people"}` : null}</Detail>
          <Detail label="Emergency">{v.emergency_availability ? "Takes urgent call-outs" : "No"}</Detail>
          <Detail label="Active">{v.active !== false ? "Yes" : "No, left out of the assign list"}</Detail>
          {v.created_at && <Detail label="Added">{formatDateShort(v.created_at)}</Detail>}
        </dl>
      </section>

      <section>
        <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Trades</h3>
        <TradeChips trades={v.categories || []} />
      </section>

      <div>
        <Button variant="outline" onClick={onEdit}>
          <Pencil aria-hidden="true" />
          Edit details
        </Button>
      </div>
    </div>
  );
}

function Verification({ v, status, onChanged }) {
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState("");
  const [error, setError] = React.useState("");

  const run = async (action) => {
    if (action !== "approve" && !reason.trim()) {
      setError(`Give a reason to ${action} this vendor. It's kept on their record.`);
      return;
    }
    setBusy(action);
    setError("");
    try {
      const d = action === "approve" ? await api.vendors.approve(v.id)
        : action === "reject" ? await api.vendors.reject(v.id, reason.trim())
          : await api.vendors.suspend(v.id, reason.trim());
      setReason("");
      onChanged(d.vendor);
    } catch (e) {
      setError(e.message || "That didn't save. Please try again.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="grid gap-6">
      <section className="grid gap-3">
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Current status</h3>
        <div><VendorStatusBadge status={status} /></div>
        {v.rejection_reason && (status === "REJECTED" || status === "SUSPENDED") && (
          <div className="rounded-lg border bg-muted/40 p-3 text-sm">
            <p className="text-xs font-medium text-muted-foreground">Reason on file</p>
            <p className="mt-1 whitespace-pre-wrap text-foreground">{v.rejection_reason}</p>
          </div>
        )}
      </section>

      <section className="grid gap-3">
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Change status</h3>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">Approve</p>
            <p className="text-xs text-muted-foreground">Check their documents first. Approved vendors are the ones to assign work to.</p>
          </div>
          <Button onClick={() => run("approve")} disabled={!!busy || status === "APPROVED"}>
            {busy === "approve" ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
            {status === "APPROVED" ? "Approved" : "Approve"}
          </Button>
        </div>

        <div className="grid gap-3 rounded-lg border p-4">
          <div>
            <p className="text-sm font-medium text-foreground">Reject or suspend</p>
            <p className="text-xs text-muted-foreground">
              Both need a reason. Suspend to pause a vendor while a complaint is looked into: it's reversible and keeps their ticket history.
            </p>
          </div>
          <Field label="Reason" htmlFor="vd-reason">
            <Textarea
              id="vd-reason"
              rows={3}
              value={reason}
              onChange={(e) => { setReason(e.target.value); setError(""); }}
              placeholder="e.g. GST certificate doesn't match the business name"
            />
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => run("suspend")} disabled={!!busy || status === "SUSPENDED"}>
              {busy === "suspend" && <LoaderCircle className="animate-spin" aria-hidden="true" />}
              Suspend
            </Button>
            <Button
              variant="outline"
              className="border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive"
              onClick={() => run("reject")}
              disabled={!!busy || status === "REJECTED"}
            >
              {busy === "reject" && <LoaderCircle className="animate-spin" aria-hidden="true" />}
              Reject
            </Button>
          </div>
        </div>

        <FormError message={error} />
      </section>
    </div>
  );
}

export default function VendorDetail({ vendor, isOpen, onClose, onChanged }) {
  const [tab, setTab] = React.useState("overview");
  const [editOpen, setEditOpen] = React.useState(false);

  // A different vendor opens on Overview.
  React.useEffect(() => { setTab("overview"); }, [vendor?.id]);

  const v = vendor;
  const status = vendorStatusOf(v);

  return (
    <>
      <Sheet open={isOpen} onOpenChange={(o) => { if (!o) onClose(); }}>
        <SheetContent side="right" className="w-full gap-0 sm:max-w-lg">
          {v && (
            <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col gap-0">
              <SheetHeader className="gap-4 border-b p-6 pr-12 pb-0">
                <div className="flex items-start gap-3">
                  <NameAvatar name={v.name} className="size-11 text-sm" />
                  <div className="min-w-0 flex-1">
                    <SheetTitle className="truncate text-xl font-semibold tracking-tight">{v.name}</SheetTitle>
                    <SheetDescription className="truncate">{v.business_name || "No business name"}</SheetDescription>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <VendorStatusBadge status={status} />
                      {v.active === false && status !== "INACTIVE" && <InactiveTag />}
                      {v.emergency_availability && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-rose-600/15 ring-inset">
                          <Siren className="size-3" aria-hidden="true" />
                          Emergency
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <TabsList variant="line" className="-mb-px h-10 w-full justify-start gap-4 p-0">
                  <TabsTrigger value="overview" className="flex-none px-0"><IdCard aria-hidden="true" /> Overview</TabsTrigger>
                  <TabsTrigger value="documents" className="flex-none px-0"><FileText aria-hidden="true" /> Documents</TabsTrigger>
                  <TabsTrigger value="verification" className="flex-none px-0">
                    <ShieldCheck aria-hidden="true" /> Verification
                    {status === "VERIFICATION_PENDING" && <span className="size-1.5 rounded-full bg-amber-500" aria-label="needs checking" />}
                  </TabsTrigger>
                </TabsList>
              </SheetHeader>

              <div className="min-h-0 flex-1 overflow-y-auto p-6">
                <TabsContent value="overview"><Overview v={v} onEdit={() => setEditOpen(true)} /></TabsContent>
                <TabsContent value="documents"><VendorDocuments vendorId={v.id} /></TabsContent>
                <TabsContent value="verification">
                  <Verification key={v.id} v={v} status={status} onChanged={onChanged} />
                </TabsContent>
              </div>
            </Tabs>
          )}
        </SheetContent>
      </Sheet>

      <VendorFormDialog open={editOpen} onOpenChange={setEditOpen} vendor={v} onSaved={onChanged} />
    </>
  );
}
