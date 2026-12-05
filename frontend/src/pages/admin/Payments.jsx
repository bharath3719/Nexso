/**
 * Payments.jsx (Nexso Admin)
 * ───────────────────────────
 * A placeholder: no gateway console is wired in yet. Says so plainly and points
 * to Maintenance, where collections and reconciliation actually live.
 */

import * as React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CreditCard } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/blocks/EmptyState";
import { PageHeader } from "@/components/blocks/PageHeader";

export function PaymentsPage() {
  const navigate = useNavigate();
  return (
    <div className="@container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader title="Payments" description="A platform-wide payments console." />
      <Card className="py-0">
        <EmptyState
          icon={CreditCard}
          title="Nothing here yet"
          action={
            <Button variant="outline" onClick={() => navigate("/maintenance")}>
              Go to Maintenance
              <ArrowRight aria-hidden="true" />
            </Button>
          }
        >
          No payment gateway console is connected to this screen. Dues, payment links and
          reconciliation for every society live in Maintenance.
        </EmptyState>
      </Card>
    </div>
  );
}
