import { getSqlClient } from "@/lib/db/client";
import { findSeedVerse } from "@/lib/seed-verses";
import { normalizeReference } from "@/lib/verse-parser";

type VerseRow = {
  reference: string;
  translation: string;
  verse_text: string;
};

export type VerseRecord = {
  reference: string;
  translation: string;
  text: string;
  source: "database" | "public_api" | "seed";
};

type BibleApiResponse = {
  reference?: string;
  text?: string;
  translation_id?: string;
};

type ParsedReference = {
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd: number | null;
};

const defaultTranslation = "kjv";
const verseApiBaseUrl = process.env.KJV_API_BASE_URL ?? "https://bible-api.com";

function safeDecode(input: string) {
  try {
    return decodeURIComponent(input);
  } catch {
    return input;
  }
}

function cleanVerseText(input: string) {
  return input
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line, index, lines) => line.length > 0 || index < lines.length - 1)
    .join("\n")
    .trim();
}

function parseReference(reference: string): ParsedReference | null {
  const match = reference.match(/^(.+?)\s+(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?$/);
  if (!match) {
    return null;
  }

  const [, rawBook, rawChapter, rawVerseStart, rawVerseEnd] = match;
  const chapter = Number.parseInt(rawChapter, 10);
  const verseStart = Number.parseInt(rawVerseStart, 10);
  const verseEnd = rawVerseEnd ? Number.parseInt(rawVerseEnd, 10) : null;

  if (!Number.isFinite(chapter) || !Number.isFinite(verseStart)) {
    return null;
  }

  if (verseEnd !== null && !Number.isFinite(verseEnd)) {
    return null;
  }

  return {
    book: rawBook.trim(),
    chapter,
    verseStart,
    verseEnd,
  };
}

async function cacheVerseInDatabase(verse: VerseRecord) {
  const sql = getSqlClient();
  if (!sql) {
    return;
  }

  const parsed = parseReference(verse.reference);
  if (!parsed) {
    return;
  }

  try {
    await sql`
      insert into bible_verses (
        reference,
        book,
        chapter,
        verse_start,
        verse_end,
        translation,
        verse_text
      )
      values (
        ${verse.reference},
        ${parsed.book},
        ${parsed.chapter},
        ${parsed.verseStart},
        ${parsed.verseEnd},
        ${verse.translation},
        ${verse.text}
      )
      on conflict (reference) do update set
        book = excluded.book,
        chapter = excluded.chapter,
        verse_start = excluded.verse_start,
        verse_end = excluded.verse_end,
        translation = excluded.translation,
        verse_text = excluded.verse_text
    `;
  } catch {
    // If cache writes fail, verse fetch should still succeed.
  }
}

async function fetchVerseFromPublicApi(reference: string, translation: string) {
  try {
    const normalizedBaseUrl = verseApiBaseUrl.replace(/\/+$/, "");
    const endpoint = `${normalizedBaseUrl}/${encodeURIComponent(reference)}?translation=${encodeURIComponent(translation)}`;

    const response = await fetch(endpoint, {
      method: "GET",
      headers: {
        accept: "application/json",
      },
      next: {
        revalidate: 60 * 60 * 24,
      },
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as BibleApiResponse;
    const rawText = typeof payload.text === "string" ? payload.text : "";
    const verseText = cleanVerseText(rawText);
    if (!verseText) {
      return null;
    }

    return {
      reference: normalizeReference(payload.reference ?? reference),
      translation: (payload.translation_id ?? translation).toUpperCase(),
      text: verseText,
      source: "public_api" as const,
    };
  } catch {
    return null;
  }
}

export async function getVerse(
  referenceInput: string,
  translationInput: string = defaultTranslation,
): Promise<VerseRecord | null> {
  const normalizedReference = normalizeReference(safeDecode(referenceInput));
  const normalizedTranslation =
    normalizeReference(translationInput).toLowerCase() || defaultTranslation;
  const sql = getSqlClient();

  if (sql) {
    try {
      const rows = await sql<VerseRow[]>`
        select
          reference,
          translation,
          verse_text
        from bible_verses
        where lower(reference) = lower(${normalizedReference})
          and lower(translation) = lower(${normalizedTranslation})
        limit 1
      `;

      const verse = rows[0];
      if (verse) {
        return {
          reference: verse.reference,
          translation: verse.translation,
          text: verse.verse_text,
          source: "database",
        };
      }
    } catch {
      // Falls back to public API and seed verses when DB is not configured yet.
    }
  }

  const apiVerse = await fetchVerseFromPublicApi(normalizedReference, normalizedTranslation);
  if (apiVerse) {
    await cacheVerseInDatabase(apiVerse);
    return apiVerse;
  }

  const seedVerse = findSeedVerse(normalizedReference);
  if (!seedVerse) {
    return null;
  }

  return {
    ...seedVerse,
    source: "seed",
  };
}
