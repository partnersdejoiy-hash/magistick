"use client";

import { useCallback, useEffect, useState } from "react";
import type { PolicyState, PolicyStatusRow } from "./policyStatus";

type Data = { status: Record<string, PolicyStatusRow>; canApprove: boolean };
let cache: Promise<Data> | null = null;
const load = () =>
  (cache ??= fetch("/api/policies/status", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { status: {}, canApprove: false }))
    .catch(() => ({ status: {}, canApprove: false })));

/** Live Draft/Published status of each policy (the code's status until someone decides), and who may change it. */
export function usePolicyStatus() {
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => {
    let live = true;
    load().then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, []);
  const statusOf = useCallback((slug: string, fallback: PolicyState): PolicyState => data?.status[slug]?.status ?? fallback, [data]);
  const decide = useCallback(async (slug: string, status: PolicyState) => {
    const r = await fetch(`/api/policies/${slug}/status`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ?? "Couldn't save.");
    cache = null;
    setData(await load());
  }, []);
  return { ready: !!data, statusOf, detail: (slug: string) => data?.status[slug] ?? null, canApprove: !!data?.canApprove, decide };
}
