import type { Metadata } from "next";
import { MemberComponentPlaceholder } from "@/components/member-component-placeholder";

export const metadata: Metadata = {
  title: "Contact",
};

export default function ContactPage() {
  return (
    <MemberComponentPlaceholder
      title="Contact Leadership"
      summary="A direct line for members to contact ministry leadership with clear follow-up tracking."
      buildNotes={[
        "Simple contact form with category and message fields.",
        "Leader-only inbox view and response tracking.",
        "Basic spam and abuse safeguards for form integrity.",
      ]}
    />
  );
}
