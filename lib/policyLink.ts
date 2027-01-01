/** Policies live in SharePoint (Dejoiy Hub), on its Policies site. Safe on server and client. */
export const SHAREPOINT = (process.env.NEXT_PUBLIC_SHAREPOINT_URL || "https://sharepoint.dejoiy.com").replace(/\/$/, "");
export const policyUrl = (slug: string) => `${SHAREPOINT}/policy/${encodeURIComponent(slug)}`;
