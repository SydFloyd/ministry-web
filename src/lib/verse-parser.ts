export type VerseToken =
  | { type: "text"; value: string }
  | { type: "reference"; value: string };

const REFERENCE_REGEX =
  /\b(?:[1-3]\s)?[A-Z][a-z]+(?:\s[A-Z][a-z]+)*\s\d{1,3}:\d{1,3}(?:-\d{1,3})?\b/g;

export function normalizeReference(reference: string) {
  return reference.replace(/\s+/g, " ").trim();
}

export function tokenizeVerseReferences(input: string): VerseToken[] {
  const tokens: VerseToken[] = [];
  let cursor = 0;

  for (const match of input.matchAll(REFERENCE_REGEX)) {
    const matchIndex = match.index ?? 0;
    const [referenceText] = match;

    if (matchIndex > cursor) {
      tokens.push({
        type: "text",
        value: input.slice(cursor, matchIndex),
      });
    }

    tokens.push({
      type: "reference",
      value: normalizeReference(referenceText),
    });

    cursor = matchIndex + referenceText.length;
  }

  if (cursor < input.length) {
    tokens.push({
      type: "text",
      value: input.slice(cursor),
    });
  }

  if (tokens.length === 0) {
    tokens.push({
      type: "text",
      value: input,
    });
  }

  return tokens;
}
