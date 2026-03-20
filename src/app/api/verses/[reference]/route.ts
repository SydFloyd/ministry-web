import { NextResponse } from "next/server";
import { getVerse } from "@/lib/verse-service";
import { normalizeReference } from "@/lib/verse-parser";

type VerseRouteContext = {
  params: Promise<{ reference: string }>;
};

export async function GET(request: Request, context: VerseRouteContext) {
  const { reference } = await context.params;
  const url = new URL(request.url);
  const translation = url.searchParams.get("translation") ?? "kjv";
  const verse = await getVerse(reference, translation);

  if (!verse) {
    return NextResponse.json(
      {
        reference: normalizeReference(decodeURIComponent(reference)),
        found: false,
      },
      { status: 404 },
    );
  }

  return NextResponse.json({
    ...verse,
    found: true,
  });
}
