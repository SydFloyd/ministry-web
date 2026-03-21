"use client";

import { useRef, useState, type TouchEvent } from "react";

type PraiseReactionToggleProps = {
  postId: number;
  initialHasReacted: boolean;
  initialReactionCount: number;
};

type PraiseReactionApiResponse = {
  result?: "added" | "removed";
  error?: string;
};

export function PraiseReactionToggle({
  postId,
  initialHasReacted,
  initialReactionCount,
}: PraiseReactionToggleProps) {
  const touchHandledRef = useRef(false);
  const [hasReacted, setHasReacted] = useState(initialHasReacted);
  const [reactionCount, setReactionCount] = useState(initialReactionCount);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const tooltipText = `${reactionCount} member${reactionCount === 1 ? "" : "s"} praising with this post`;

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

      const response = await fetch("/api/praise/react", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: formData,
      });

      const payload = (await response.json()) as PraiseReactionApiResponse;

      if (!response.ok || (payload.result !== "added" && payload.result !== "removed")) {
        throw new Error("PRAISE_TOGGLE_FAILED");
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
        aria-label={hasReacted ? "Unmark praise participation" : "Mark in praise"}
        className={`reaction-toggle-button ${hasReacted ? "is-active" : "is-idle"}`}
        disabled={isSubmitting}
        onClick={handleClick}
        onTouchEnd={handleTouchEnd}
        title={tooltipText}
        type="button"
      >
        <svg aria-hidden="true" className="praise-toggle-icon" viewBox="0 0 24 24">
          <path
            d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8M12 15a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
          />
        </svg>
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
