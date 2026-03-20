import type { Metadata } from "next";
import { MemberComponentPlaceholder } from "@/components/member-component-placeholder";

export const metadata: Metadata = {
  title: "Birthdays and Anniversaries",
};

export default function BirthdaysAndAnniversariesPage() {
  return (
    <MemberComponentPlaceholder
      title="Birthdays and Anniversaries"
      summary="A celebration board so the brotherhood can honor milestones with care and prayer."
      buildNotes={[
        "Admins can maintain birthday and anniversary records.",
        "Members browse celebrations by month.",
        "Privacy-aware display controls for sensitive dates.",
      ]}
    />
  );
}
