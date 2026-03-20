import type { Metadata } from "next";
import { MemberComponentPlaceholder } from "@/components/member-component-placeholder";

export const metadata: Metadata = {
  title: "Encouragement Wall",
};

export default function EncouragementWallPage() {
  return (
    <MemberComponentPlaceholder
      title="Encouragement Wall"
      summary="A shared wall for uplifting messages where leaders post and members can respond."
      buildNotes={[
        "Admins publish encouragement posts with optional prompts.",
        "Members can comment in a simple threaded conversation.",
        "Optional poll block can be attached to each post.",
      ]}
    />
  );
}
