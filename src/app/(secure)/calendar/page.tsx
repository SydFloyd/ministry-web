import type { Metadata } from "next";
import { MemberComponentPlaceholder } from "@/components/member-component-placeholder";

export const metadata: Metadata = {
  title: "Calendar",
};

export default function CalendarPage() {
  return (
    <MemberComponentPlaceholder
      title="Ministry Calendar"
      summary="A shared calendar for ministry rhythms, gatherings, and discipleship opportunities."
      buildNotes={[
        "Admins create and edit recurring and one-time events.",
        "Members view events by month and week.",
        "Simple RSVP support for in-person fellowship events.",
      ]}
    />
  );
}
