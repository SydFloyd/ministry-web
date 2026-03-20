import type { Metadata } from "next";
import { MemberComponentPlaceholder } from "@/components/member-component-placeholder";

export const metadata: Metadata = {
  title: "Prayer Circle",
};

export default function PrayerCirclePage() {
  return (
    <MemberComponentPlaceholder
      title="Prayer Circle"
      summary="A focused ministry feed for publicized prayer points so the whole brotherhood can intercede together."
      buildNotes={[
        "Admins can publish prayer focus posts for the ministry.",
        "Members can mark that they prayed and leave brief encouragement.",
        "Archive support keeps recent and past prayer focuses organized.",
      ]}
    />
  );
}
