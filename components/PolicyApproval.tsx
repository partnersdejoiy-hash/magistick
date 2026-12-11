"use client";

import { useState } from "react";
import type { Policy } from "@/lib/policies";
import { usePolicyStatus } from "@/lib/usePolicyStatus";

/** Approve-and-publish bar for HR, Leadership, Directors, Admins and the Super admin; a quiet status line for everyone else. */
export default function PolicyApproval({ policy }: { policy: Policy }) {
  const { ready, statusOf, detail, canApprove, decide } = usePolicyStatus();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!ready) return null;
  const status = statusOf(policy.slug, policy.status);
  const d = detail(policy.slug);
  const when = d ? new Date(d.at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
  const act = async (to: "Published" | "Draft") => {
    if (to === "Published" && !window.confirm(`Publish "${policy.title}" for everyone? It stops showing as a draft.`)) return;
    setBusy(true);
    setError("");
    try {
      await decide(policy.slug, to);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save.");
    } finally {
      setBusy(false);
    }
  };
  if (!canApprove && status === "Draft") return null;
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 ${status === "Published" ? "bg-ok-tint" : "bg-gold-tint"}`}>
      <p className={`text-[13.5px] ${status === "Published" ? "text-ok" : "text-gold-ink"}`}>
        <strong className="font-semibold">{status}</strong>
        {d ? ` · ${status === "Published" ? "approved" : "moved back to draft"} by ${d.by} on ${when}` : canApprove ? " · waiting for approval" : ""}
      </p>
      {canApprove && (
        <div className="flex items-center gap-2">
          {error && <span className="text-[12.5px] font-semibold text-bad">{error}</span>}
          {status === "Draft" ? (
            <button type="button" disabled={busy} onClick={() => act("Published")} className="rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-white hover:bg-black disabled:opacity-50">
              {busy ? "Publishing…" : "Approve & publish"}
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={() => act("Draft")} className="rounded-full bg-black/5 px-4 py-2 text-[13px] font-semibold text-ink hover:bg-black/10 disabled:opacity-50">
              Move back to draft
            </button>
          )}
        </div>
      )}
    </div>
  );
}
