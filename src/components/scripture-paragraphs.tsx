import { ScriptureText } from "@/components/scripture-text";

type ScriptureParagraphsProps = {
  text: string;
  className?: string;
  paragraphClassName?: string;
};

function splitParagraphs(input: string) {
  return input
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}

export function ScriptureParagraphs({
  text,
  className,
  paragraphClassName,
}: ScriptureParagraphsProps) {
  const paragraphs = splitParagraphs(text);
  const paragraphList = paragraphs.length > 0 ? paragraphs : [text.trim()];

  return (
    <div className={className}>
      {paragraphList.map((paragraph, index) => (
        <p key={`${index}-${paragraph.slice(0, 32)}`} className={paragraphClassName}>
          <ScriptureText text={paragraph} />
        </p>
      ))}
    </div>
  );
}
