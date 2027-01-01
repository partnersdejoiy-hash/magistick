import type { Metadata } from "next";
import PolicyCenter from "@/components/PolicyCenter";
import { getMe } from "@/lib/auth";
import { canApprovePolicy } from "@/lib/policyApprovers";
import { policyFeed } from "@/lib/sharepoint";

export const metadata: Metadata = { title: "Policy Center — magistick" };
export const dynamic = "force-dynamic";

export default async function PoliciesPage() {
  const [feed, me] = await Promise.all([policyFeed(), getMe()]);
  return <PolicyCenter feed={feed && feed.map(({ slug, title, summary, updated }) => ({ slug, title, summary, updated }))} canEdit={!!me && canApprovePolicy(me)} />;
}
