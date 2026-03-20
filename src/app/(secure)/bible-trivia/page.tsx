import type { Metadata } from "next";
import { MemberComponentPlaceholder } from "@/components/member-component-placeholder";

export const metadata: Metadata = {
  title: "Bible Trivia",
};

export default function BibleTriviaPage() {
  return (
    <MemberComponentPlaceholder
      title="Weekly Bible Trivia"
      summary="A weekly five-question challenge that helps brothers grow in Scripture together."
      buildNotes={[
        "Admins can publish one trivia set per week.",
        "Members submit answers once per trivia week.",
        "Dashboard shows total submissions and correct answer counts.",
      ]}
    />
  );
}
