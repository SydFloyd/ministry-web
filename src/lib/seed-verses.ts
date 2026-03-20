import { normalizeReference } from "@/lib/verse-parser";

type SeedVerse = {
  reference: string;
  translation: string;
  text: string;
};

const seedVerseList: SeedVerse[] = [
  {
    reference: "Psalm 133:1",
    translation: "KJV",
    text: "Behold, how good and how pleasant it is for brethren to dwell together in unity!",
  },
  {
    reference: "Proverbs 27:17",
    translation: "KJV",
    text: "Iron sharpeneth iron; so a man sharpeneth the countenance of his friend.",
  },
  {
    reference: "Joshua 1:9",
    translation: "KJV",
    text:
      "Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed: for the Lord thy God is with thee whithersoever thou goest.",
  },
];

const seedVerseIndex = new Map(
  seedVerseList.map((verse) => [normalizeReference(verse.reference).toLowerCase(), verse]),
);

export function findSeedVerse(reference: string) {
  return seedVerseIndex.get(normalizeReference(reference).toLowerCase()) ?? null;
}
