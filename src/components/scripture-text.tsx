"use client";

import { type FocusEvent, useRef, useState } from "react";
import { type VerseToken, normalizeReference, tokenizeVerseReferences } from "@/lib/verse-parser";

type ScriptureTextProps = {
  text: string;
  className?: string;
};

type RenderToken =
  | { type: "text"; value: string }
  | { type: "reference"; reference: string; label: string };

type VerseLookupResponse = {
  found: boolean;
  reference: string;
  translation?: string;
  text?: string;
};

const verseLookupCache = new Map<
  string,
  VerseLookupResponse | Promise<VerseLookupResponse>
>();

function buildLookupError(reference: string): VerseLookupResponse {
  return {
    found: false,
    reference,
  };
}

function buildRenderTokens(tokens: VerseToken[]): RenderToken[] {
  const renderTokens: RenderToken[] = tokens.map((token) =>
    token.type === "reference"
      ? {
          type: "reference",
          reference: token.value,
          label: token.value,
        }
      : token,
  );

  for (let index = 0; index < renderTokens.length; index += 1) {
    const token = renderTokens[index];
    if (token.type !== "reference") {
      continue;
    }

    const previous = renderTokens[index - 1];
    if (previous && previous.type === "text" && previous.value.endsWith("(")) {
      previous.value = previous.value.slice(0, -1);
      token.label = `(${token.label}`;
    }

    const next = renderTokens[index + 1];
    if (next && next.type === "text" && next.value.startsWith(")")) {
      next.value = next.value.slice(1);
      token.label = `${token.label})`;
    }
  }

  return renderTokens.filter((token) => token.type === "reference" || token.value.length > 0);
}

async function lookupVerse(reference: string): Promise<VerseLookupResponse> {
  const normalizedReference = normalizeReference(reference);
  const cacheKey = normalizedReference.toLowerCase();
  const cached = verseLookupCache.get(cacheKey);

  if (cached) {
    return cached instanceof Promise ? cached : cached;
  }

  const request = fetch(
    `/api/verses/${encodeURIComponent(normalizedReference)}?translation=kjv`,
    {
      method: "GET",
      headers: {
        accept: "application/json",
      },
    },
  )
    .then(async (response) => {
      const data = (await response.json().catch(() => null)) as
        | VerseLookupResponse
        | null;

      if (!data || typeof data.reference !== "string") {
        return buildLookupError(normalizedReference);
      }

      return {
        found: Boolean(data.found && typeof data.text === "string"),
        reference: normalizeReference(data.reference),
        translation: typeof data.translation === "string" ? data.translation : "KJV",
        text: typeof data.text === "string" ? data.text : "",
      };
    })
    .catch(() => buildLookupError(normalizedReference));

  verseLookupCache.set(cacheKey, request);
  const resolved = await request;
  verseLookupCache.set(cacheKey, resolved);
  return resolved;
}

function VerseHoverReference({
  reference,
  label,
}: {
  reference: string;
  label: string;
}) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [lookup, setLookup] = useState<VerseLookupResponse | null>(null);

  async function openWithLookup() {
    setIsOpen(true);

    if (lookup || isLoading) {
      return;
    }

    setIsLoading(true);
    const result = await lookupVerse(reference);
    setLookup(result);
    setIsLoading(false);
  }

  function closePopover() {
    setIsOpen(false);
  }

  function togglePopover() {
    if (isOpen) {
      closePopover();
      return;
    }

    void openWithLookup();
  }

  function handleBlur(event: FocusEvent<HTMLSpanElement>) {
    const nextTarget = event.relatedTarget;
    if (
      nextTarget instanceof Node &&
      containerRef.current &&
      containerRef.current.contains(nextTarget)
    ) {
      return;
    }

    closePopover();
  }

  return (
    <span
      ref={containerRef}
      className="verse-hover"
      onMouseEnter={() => {
        void openWithLookup();
      }}
      onMouseLeave={closePopover}
      onBlur={handleBlur}
    >
      <button
        type="button"
        className="scripture-link scripture-trigger"
        onFocus={() => {
          void openWithLookup();
        }}
        onClick={togglePopover}
        aria-expanded={isOpen}
      >
        {label}
      </button>

      {isOpen ? (
        <span className="verse-popover" role="status">
          {isLoading ? (
            <span className="verse-popover-message">Loading KJV verse...</span>
          ) : lookup?.found ? (
            <>
              <span className="verse-popover-title">
                {lookup.reference} ({lookup.translation ?? "KJV"})
              </span>
              <span className="verse-popover-text">{lookup.text}</span>
            </>
          ) : (
            <span className="verse-popover-message">
              Verse not found right now. Please try again in a moment.
            </span>
          )}
        </span>
      ) : null}
    </span>
  );
}

export function ScriptureText({ text, className }: ScriptureTextProps) {
  const tokens = buildRenderTokens(tokenizeVerseReferences(text));

  return (
    <span className={className}>
      {tokens.map((token, index) =>
        token.type === "reference" ? (
          <VerseHoverReference
            key={`${token.reference}-${index}`}
            reference={token.reference}
            label={token.label}
          />
        ) : (
          <span key={`${token.value}-${index}`}>{token.value}</span>
        ),
      )}
    </span>
  );
}
