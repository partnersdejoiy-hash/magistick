/**
 * How each policy looks on a magistick card. The policy text itself lives in SharePoint
 * (Policies site), where HR edits and publishes it; see lib/sharepoint.ts.
 */

import type { PhotoKey } from "./photos";

export type IconKey = "people" | "clock" | "wallet" | "book" | "wrench" | "chat" | "video" | "award" | "bulb" | "plane" | "userplus" | "gauge" | "ticket" | "globe";

export type Policy = {
  slug: string;
  title: string;
  kicker: string;
  summary: string;
  group: "People" | "Workplace" | "Security";
  accent: string;
  photo: PhotoKey;
};

/** Looks for policies that may still be drafts in SharePoint; they show once published there. */
const NEWER: Policy[] = [
  { slug: "dejoiy-dna", title: "Dejoiy DNA: Attitude, Behaviour, Conduct", kicker: "The ABC of who we are", summary: "", group: "People", accent: "#FF5FA2", photo: "celebration" },
  { slug: "mail-and-shine", title: "Using Dejoiy Mail & Shine", kicker: "Mail it, Shine it or ticket it", summary: "", group: "Workplace", accent: "#A855F7", photo: "itUse" },
  { slug: "customer-conversations", title: "Customer Calls & Chats", kicker: "How we made them feel", summary: "", group: "Workplace", accent: "#F97316", photo: "support" },
  { slug: "quality-and-coaching", title: "Quality & Coaching", kicker: "Coach, don't catch", summary: "", group: "Workplace", accent: "#3B82F6", photo: "grievance" },
  { slug: "training-and-certification", title: "Training, Nesting & Certification", kicker: "Ready before you're live", summary: "", group: "People", accent: "#10B981", photo: "teamwork" },
];

export const POLICIES: Policy[] = [
  {
    slug: "code-of-conduct",
    title: "Code of Conduct",
    kicker: "How we work together",
    summary: "Respect, honesty and fair play: the standard every DEJOIY person, from associate to director, signs up to.",
    group: "People",
    accent: "#FF5FA2",
    photo: "conduct",
  },
  {
    slug: "attendance-and-shifts",
    title: "Attendance & Shift Adherence",
    kicker: "Being there for the queue",
    summary: "Shift timings, breaks, late marks, swaps, unplanned leave and night-shift safety — so every queue is staffed and every person is treated fairly.",
    group: "Workplace",
    accent: "#F59E0B",
    photo: "attendance",
  },
  {
    slug: "leave",
    title: "Leave Policy",
    kicker: "Rest is part of the job",
    summary: "Earned, casual, sick, parental and bereavement leave — how much you get, how it carries forward, and how to apply.",
    group: "People",
    accent: "#14B8A6",
    photo: "leave",
  },
  {
    slug: "information-security",
    title: "Information Security & Client Confidentiality",
    kicker: "Our clients trust us with their customers",
    summary: "How we protect client data and customers' personal information on the floor, at home and in every tool — in line with the DPDP Act 2023.",
    group: "Security",
    accent: "#3B82F6",
    photo: "security",
  },
  {
    slug: "posh",
    title: "Prevention of Sexual Harassment (POSH)",
    kicker: "Safe for everyone, always",
    summary: "Zero tolerance for sexual harassment. What counts, how to complain to the Internal Committee, and how complaints are handled under the POSH Act, 2013.",
    group: "People",
    accent: "#A855F7",
    photo: "posh",
  },
  {
    slug: "work-from-home",
    title: "Work From Home & Hybrid",
    kicker: "Same standards, different desk",
    summary: "Who can work from home, the set-up we need, and the security rules that come with it.",
    group: "Workplace",
    accent: "#10B981",
    photo: "wfh",
  },
  {
    slug: "it-acceptable-use",
    title: "IT Acceptable Use",
    kicker: "Company tools, used well",
    summary: "Rules for laptops, email, internet, software and AI tools at DEJOIY.",
    group: "Security",
    accent: "#0EA5E9",
    photo: "itUse",
  },
  {
    slug: "grievance-and-whistleblower",
    title: "Grievance & Whistleblower",
    kicker: "Every voice gets heard",
    summary: "How to raise a workplace concern, how fast we respond, and how to report wrongdoing safely — even anonymously.",
    group: "People",
    accent: "#F97316",
    photo: "grievance",
  },
];

export const POLICY_BY_SLUG = Object.fromEntries([...POLICIES, ...NEWER].map((p) => [p.slug, p])) as Record<string, Policy>;
