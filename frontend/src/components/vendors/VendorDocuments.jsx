/**
 * VendorDocuments.jsx: the files a vendor has uploaded (GET /api/vendors/:id/documents),
 * shown in the vendor detail sheet's Documents tab.
 */

import * as React from "react";
import { ExternalLink, FileText, FolderOpen } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/blocks/EmptyState";
import { api } from "@/services/api";
import { formatDateShort } from "@/utils/formatDate";

const titleCase = (s) => String(s || "").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function VendorDocuments({ vendorId }) {
  const [docs, setDocs] = React.useState(null);

  React.useEffect(() => {
    if (!vendorId) return undefined;
    let cancelled = false;
    setDocs(null);
    api.vendors.documents(vendorId)
      .then((data) => { if (!cancelled) setDocs(data?.documents || []); })
      .catch(() => { if (!cancelled) setDocs([]); });
    return () => { cancelled = true; };
  }, [vendorId]);

  if (!vendorId) return null;

  if (docs === null) {
    return (
      <div className="grid gap-2">
        <Skeleton className="h-14 w-full rounded-lg" />
        <Skeleton className="h-14 w-full rounded-lg" />
      </div>
    );
  }

  if (docs.length === 0) {
    return (
      <EmptyState icon={FolderOpen} title="No documents uploaded" className="py-10">
        Anything the vendor uploads (GST certificate, ID proof) appears here for checking.
      </EmptyState>
    );
  }

  return (
    <ul className="grid gap-2">
      {docs.map((d) => (
        <li key={d.id} className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
            <FileText className="size-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{d.filename || titleCase(d.doc_type) || "Document"}</p>
            <p className="truncate text-xs text-muted-foreground">
              {[d.doc_type && titleCase(d.doc_type), d.created_at && formatDateShort(d.created_at)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <a href={d.url} target="_blank" rel="noopener noreferrer">
              Open
              <ExternalLink aria-hidden="true" />
            </a>
          </Button>
        </li>
      ))}
    </ul>
  );
}
