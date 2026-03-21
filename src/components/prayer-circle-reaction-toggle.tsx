"use client";

import { useRef, useState, type TouchEvent } from "react";

type PrayerCircleReactionToggleProps = {
  postId: number;
  initialHasReacted: boolean;
  initialReactionCount: number;
};

type PrayerCircleReactionApiResponse = {
  result?: "added" | "removed";
  error?: string;
};

export function PrayerCircleReactionToggle({
  postId,
  initialHasReacted,
  initialReactionCount,
}: PrayerCircleReactionToggleProps) {
  const touchHandledRef = useRef(false);
  const [hasReacted, setHasReacted] = useState(initialHasReacted);
  const [reactionCount, setReactionCount] = useState(initialReactionCount);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const tooltipText = `${reactionCount} brother${reactionCount === 1 ? "" : "s"} marked in prayer`;

  async function handleToggle() {
    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const previousHasReacted = hasReacted;
    const previousReactionCount = reactionCount;

    try {
      const formData = new FormData();
      formData.set("postId", String(postId));

      const response = await fetch("/api/prayer-circle/react", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: formData,
      });

      const payload = (await response.json()) as PrayerCircleReactionApiResponse;

      if (!response.ok || (payload.result !== "added" && payload.result !== "removed")) {
        throw new Error("PRAYER_TOGGLE_FAILED");
      }

      if (payload.result === "added") {
        setHasReacted(true);
        setReactionCount(previousHasReacted ? previousReactionCount : previousReactionCount + 1);
      } else {
        setHasReacted(false);
        setReactionCount(
          previousHasReacted ? Math.max(0, previousReactionCount - 1) : previousReactionCount,
        );
      }
    } catch {
      setHasReacted(previousHasReacted);
      setReactionCount(previousReactionCount);
      setErrorMessage("Could not save. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleTouchEnd(event: TouchEvent<HTMLButtonElement>) {
    event.preventDefault();
    touchHandledRef.current = true;
    void handleToggle();
  }

  function handleClick() {
    if (touchHandledRef.current) {
      touchHandledRef.current = false;
      return;
    }

    void handleToggle();
  }

  return (
    <div className="post-reaction-toggle">
      <button
        aria-label={hasReacted ? "Unmark prayer participation" : "Mark in prayer"}
        className={`reaction-toggle-button ${hasReacted ? "is-active" : "is-idle"}`}
        disabled={isSubmitting}
        onClick={handleClick}
        onTouchEnd={handleTouchEnd}
        title={tooltipText}
        type="button"
      >
        <span aria-hidden="true" className="prayer-toggle-icon" />
      </button>
      <span className="reaction-toggle-count" title={tooltipText}>
        {reactionCount}
      </span>
      {errorMessage ? (
        <span className="reaction-toggle-error" role="status">
          {errorMessage}
        </span>
      ) : null}
    </div>
  );
}
