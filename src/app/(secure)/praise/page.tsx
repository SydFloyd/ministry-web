import type { Metadata } from "next";
import { MemberComponentPlaceholder } from "@/components/member-component-placeholder";

export const metadata: Metadata = {
  title: "Praise Reports",
};

export default function PraisePage() {
  return (
    <MemberComponentPlaceholder
      title="Praise Reports"
      summary="A testimony board for publicizing answered prayers and celebrating God's faithfulness as a ministry."
      buildNotes={[
        "Admins can publish answered-prayer praise reports.",
        "Members can react and share short testimonies of encouragement.",
        "Filter by recent, all-time, and category for easy browsing.",
      ]}
    />
  );
}
