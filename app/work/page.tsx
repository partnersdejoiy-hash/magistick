import type { Metadata } from "next";
import MyWork from "@/components/MyWork";

export const metadata: Metadata = { title: "My work — magistick" };

export default function WorkPage() {
  return <MyWork />;
}
