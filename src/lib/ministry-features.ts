export type BuildStatus = "scaffolded" | "planned" | "future";
export type BuildPhase = "mvp" | "phase-2";
export type Visibility = "public" | "members" | "admin";

export type MinistryFeature = {
  id: string;
  title: string;
  summary: string;
  details: string[];
  status: BuildStatus;
  phase: BuildPhase;
  visibility: Visibility;
};

export const ministryFeatures: MinistryFeature[] = [
  {
    id: "access-approvals",
    title: "Member Approvals",
    summary:
      "Users can sign up, then wait for ministry approval before private access is granted.",
    details: [
      "Pending/approved/rejected statuses",
      "Admin-only approval queue",
      "Protected routes with proxy checks",
    ],
    status: "scaffolded",
    phase: "mvp",
    visibility: "admin",
  },
  {
    id: "prayer-requests",
    title: "Prayer Requests",
    summary:
      "Members can submit prayer needs with an anonymous option and moderated visibility.",
    details: [
      "Anonymous request toggle",
      "Admin review workflow",
      "Member and leader visibility rules",
    ],
    status: "scaffolded",
    phase: "mvp",
    visibility: "members",
  },
  {
    id: "prayer-circle",
    title: "Prayer Circle",
    summary:
      "Ministry-wide prayer focus feed where leadership can publish current intercession needs.",
    details: [
      "Admin-published prayer focus updates",
      "Member prayer acknowledgements",
      "Active and archived prayer cycles",
    ],
    status: "scaffolded",
    phase: "mvp",
    visibility: "members",
  },
  {
    id: "praise-reports",
    title: "Praise Reports",
    summary:
      "Publicized answered-prayer testimonies so members can celebrate what God has done.",
    details: [
      "Admin-published praise reports",
      "Member encouragement responses",
      "Filter by recent and category",
    ],
    status: "scaffolded",
    phase: "mvp",
    visibility: "members",
  },
  {
    id: "bible-trivia",
    title: "Weekly Bible Trivia",
    summary:
      "Open-ended Bible trivia posts with forgiving answer matching and live score analytics.",
    details: [
      "Admin composer supports 1-10 questions",
      "Case-insensitive scoring with typo forgiveness",
      "Participant totals and per-question success rates",
    ],
    status: "scaffolded",
    phase: "mvp",
    visibility: "members",
  },
  {
    id: "encouragement-wall",
    title: "Encouragement Wall",
    summary: "Admins post encouragement, members respond, and optional polls gather feedback.",
    details: [
      "Admin-authored posts",
      "Member comment threads",
      "Single-question polls",
    ],
    status: "scaffolded",
    phase: "mvp",
    visibility: "members",
  },
  {
    id: "calendar",
    title: "Calendar",
    summary:
      "A shared calendar for ministry events, podcasts, and in-person fellowship opportunities.",
    details: [
      "Chronological month-grouped event feed",
      "Shared data source with Upcoming Events",
      "Podcast and in-person category labeling",
    ],
    status: "scaffolded",
    phase: "mvp",
    visibility: "members",
  },
  {
    id: "contact-form",
    title: "Contact Form",
    summary: "Member contact flow with private routing for ministry leaders.",
    details: [
      "Member-submitted categorized messages",
      "Admin inbox with resolve workflow",
      "Member-side submission history and status tracking",
    ],
    status: "scaffolded",
    phase: "mvp",
    visibility: "members",
  },
  {
    id: "birthdays-anniversaries",
    title: "Birthdays and Anniversaries",
    summary: "Community celebration board for birthdays and anniversaries.",
    details: [
      "Next-30-days celebration highlights",
      "Month-based celebration board",
      "Admin composer plus member-profile birthday integration",
    ],
    status: "scaffolded",
    phase: "mvp",
    visibility: "members",
  },
  {
    id: "upcoming-events",
    title: "Upcoming Events",
    summary:
      "Highlight podcast releases and in-person events like fellowship, BBQ, and camping trips.",
    details: [
      "Podcast and fellowship highlight sections",
      "Shared event composer from admin portal",
      "Category-focused event cards",
    ],
    status: "scaffolded",
    phase: "mvp",
    visibility: "members",
  },
  {
    id: "scripture-reference-viewer",
    title: "Scripture Reference Viewer",
    summary:
      "Any verse reference typed in page content can show an inline KJV hover preview.",
    details: [
      "Hover or focus dropdown previews",
      "Public API lookup with database fallback",
      "Reusable API endpoint",
    ],
    status: "scaffolded",
    phase: "phase-2",
    visibility: "public",
  },
];

export const mvpFeatures = ministryFeatures.filter((feature) => feature.phase === "mvp");
