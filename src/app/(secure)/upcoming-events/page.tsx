import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Upcoming Events",
};

export default function UpcomingEventsPage() {
  redirect("/calendar");
}
