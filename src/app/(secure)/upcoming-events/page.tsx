import type { Metadata } from "next";
import { MemberComponentPlaceholder } from "@/components/member-component-placeholder";

export const metadata: Metadata = {
  title: "Upcoming Events",
};

export default function UpcomingEventsPage() {
  return (
    <MemberComponentPlaceholder
      title="Upcoming Events"
      summary="A highlights board for podcasts and in-person fellowship moments across the ministry."
      buildNotes={[
        "Feature cards for podcasts and special in-person gatherings.",
        "Focused highlight sections for BBQ, fishing, and camping events.",
        "Admin publishing workflow with publish and archive controls.",
      ]}
    />
  );
}
