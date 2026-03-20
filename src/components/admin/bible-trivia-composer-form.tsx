"use client";

import { useState } from "react";

const MIN_QUESTIONS = 1;
const MAX_QUESTIONS = 10;

type TriviaAnswerType = "text" | "number" | "book";

type QuestionDraft = {
  id: number;
  answerType: TriviaAnswerType;
  prompt: string;
  answersValue: string;
};

type HiddenField = {
  name: string;
  value: string | number;
};

type TriviaQuestionSeed = {
  answerType: TriviaAnswerType;
  prompt: string;
  acceptedAnswers: string[];
};

type BibleTriviaComposerFormProps = {
  actionPath?: string;
  redirectTo?: string;
  submitLabel?: string;
  initialTitle?: string;
  initialSummary?: string;
  initialQuestions?: TriviaQuestionSeed[];
  hiddenFields?: HiddenField[];
};

const bibleBooks = [
  "Genesis",
  "Exodus",
  "Leviticus",
  "Numbers",
  "Deuteronomy",
  "Joshua",
  "Judges",
  "Ruth",
  "1 Samuel",
  "2 Samuel",
  "1 Kings",
  "2 Kings",
  "1 Chronicles",
  "2 Chronicles",
  "Ezra",
  "Nehemiah",
  "Esther",
  "Job",
  "Psalms",
  "Proverbs",
  "Ecclesiastes",
  "Song of Solomon",
  "Isaiah",
  "Jeremiah",
  "Lamentations",
  "Ezekiel",
  "Daniel",
  "Hosea",
  "Joel",
  "Amos",
  "Obadiah",
  "Jonah",
  "Micah",
  "Nahum",
  "Habakkuk",
  "Zephaniah",
  "Haggai",
  "Zechariah",
  "Malachi",
  "Matthew",
  "Mark",
  "Luke",
  "John",
  "Acts",
  "Romans",
  "1 Corinthians",
  "2 Corinthians",
  "Galatians",
  "Ephesians",
  "Philippians",
  "Colossians",
  "1 Thessalonians",
  "2 Thessalonians",
  "1 Timothy",
  "2 Timothy",
  "Titus",
  "Philemon",
  "Hebrews",
  "James",
  "1 Peter",
  "2 Peter",
  "1 John",
  "2 John",
  "3 John",
  "Jude",
  "Revelation",
] as const;

function makeQuestion(id: number): QuestionDraft {
  return {
    id,
    answerType: "text",
    prompt: "",
    answersValue: "",
  };
}

function questionSeedToDraft(seed: TriviaQuestionSeed, id: number): QuestionDraft {
  const answersValue =
    seed.answerType === "text"
      ? seed.acceptedAnswers.join("\n")
      : seed.acceptedAnswers[0] ?? "";

  return {
    id,
    answerType: seed.answerType,
    prompt: seed.prompt,
    answersValue,
  };
}

export function BibleTriviaComposerForm({
  actionPath = "/api/admin/bible-trivia/create",
  redirectTo = "/admin/create/bible-trivia",
  submitLabel = "Publish Bible Trivia",
  initialTitle = "",
  initialSummary = "",
  initialQuestions = [],
  hiddenFields = [],
}: BibleTriviaComposerFormProps) {
  const seededQuestions =
    initialQuestions.length > 0
      ? initialQuestions.slice(0, MAX_QUESTIONS).map((seed, index) => questionSeedToDraft(seed, index + 1))
      : [makeQuestion(1)];

  const [title, setTitle] = useState(initialTitle);
  const [summary, setSummary] = useState(initialSummary);
  const [nextQuestionId, setNextQuestionId] = useState(seededQuestions.length + 1);
  const [questions, setQuestions] = useState<QuestionDraft[]>(seededQuestions);

  function addQuestion() {
    setQuestions((current) => {
      if (current.length >= MAX_QUESTIONS) {
        return current;
      }

      return [...current, makeQuestion(nextQuestionId)];
    });

    setNextQuestionId((current) => current + 1);
  }

  function removeQuestionAt(index: number) {
    setQuestions((current) => {
      if (current.length <= MIN_QUESTIONS) {
        return current;
      }

      return current.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  function setQuestionAnswerType(index: number, answerType: TriviaAnswerType) {
    setQuestions((current) =>
      current.map((question, itemIndex) =>
        itemIndex === index
          ? {
              ...question,
              answerType,
              answersValue: "",
            }
          : question,
      ),
    );
  }

  function setQuestionPrompt(index: number, prompt: string) {
    setQuestions((current) =>
      current.map((question, itemIndex) =>
        itemIndex === index
          ? {
              ...question,
              prompt,
            }
          : question,
      ),
    );
  }

  function setQuestionAnswersValue(index: number, answersValue: string) {
    setQuestions((current) =>
      current.map((question, itemIndex) =>
        itemIndex === index
          ? {
              ...question,
              answersValue,
            }
          : question,
      ),
    );
  }

  return (
    <form className="auth-form" action={actionPath} method="post">
      <input type="hidden" name="redirectTo" value={redirectTo} />
      {hiddenFields.map((field) => (
        <input key={field.name} type="hidden" name={field.name} value={field.value} />
      ))}

      <label className="auth-label" htmlFor="trivia-title">
        Header
      </label>
      <input
        className="auth-input"
        id="trivia-title"
        name="title"
        type="text"
        maxLength={180}
        required
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />

      <label className="auth-label" htmlFor="trivia-summary">
        Summary (Optional)
      </label>
      <textarea
        className="auth-input auth-textarea"
        id="trivia-summary"
        name="summary"
        rows={3}
        maxLength={320}
        value={summary}
        onChange={(event) => setSummary(event.target.value)}
      />

      <h3>Questions</h3>
      <p className="muted">
        Questions in this post: {questions.length}/{MAX_QUESTIONS}
      </p>

      {questions.map((question, index) => {
        const slot = index + 1;
        const isOnlyQuestion = questions.length === 1;
        const isLastQuestion = index === questions.length - 1;

        return (
          <section className="panel" key={question.id}>
            <div className="action-row">
              <h3>Question {slot}</h3>
              <button
                className="button secondary"
                type="button"
                onClick={() => removeQuestionAt(index)}
                disabled={isOnlyQuestion}
                aria-disabled={isOnlyQuestion}
                title={
                  isOnlyQuestion
                    ? "At least one question is required."
                    : `Delete question ${slot}`
                }
              >
                Delete
              </button>
            </div>

            <label className="auth-label" htmlFor={`trivia-question-prompt-${slot}`}>
              Prompt
            </label>
            <textarea
              className="auth-input auth-textarea"
              id={`trivia-question-prompt-${slot}`}
              name={`questionPrompt_${slot}`}
              rows={3}
              maxLength={600}
              required
              value={question.prompt}
              onChange={(event) => setQuestionPrompt(index, event.target.value)}
            />

            <label className="auth-label" htmlFor={`trivia-question-type-${slot}`}>
              Answer Type
            </label>
            <select
              className="auth-input"
              id={`trivia-question-type-${slot}`}
              name={`questionType_${slot}`}
              value={question.answerType}
              onChange={(event) =>
                setQuestionAnswerType(index, event.target.value as TriviaAnswerType)
              }
            >
              <option value="text">Open Ended Text</option>
              <option value="number">Number</option>
              <option value="book">Book Of The Bible</option>
            </select>

            <label className="auth-label" htmlFor={`trivia-question-answers-${slot}`}>
              Accepted Answer
            </label>
            {question.answerType === "number" ? (
              <input
                className="auth-input"
                id={`trivia-question-answers-${slot}`}
                name={`questionAnswers_${slot}`}
                placeholder="Example: 153"
                required
                step="any"
                type="number"
                value={question.answersValue}
                onChange={(event) => setQuestionAnswersValue(index, event.target.value)}
              />
            ) : question.answerType === "book" ? (
              <select
                className="auth-input"
                id={`trivia-question-answers-${slot}`}
                name={`questionAnswers_${slot}`}
                required
                value={question.answersValue}
                onChange={(event) => setQuestionAnswersValue(index, event.target.value)}
              >
                <option value="">Select a Bible book</option>
                {bibleBooks.map((book) => (
                  <option key={book} value={book}>
                    {book}
                  </option>
                ))}
              </select>
            ) : (
              <textarea
                className="auth-input auth-textarea"
                id={`trivia-question-answers-${slot}`}
                name={`questionAnswers_${slot}`}
                rows={3}
                maxLength={1800}
                placeholder={"Example answer 1\nExample answer 2"}
                required
                value={question.answersValue}
                onChange={(event) => setQuestionAnswersValue(index, event.target.value)}
              />
            )}

            {question.answerType === "text" ? (
              <p className="muted">
                You can add multiple accepted text answers (one per line, commas and semicolons
                also work).
              </p>
            ) : null}

            {isLastQuestion ? (
              <div className="action-row">
                <button
                  className="button secondary"
                  type="button"
                  onClick={addQuestion}
                  disabled={questions.length >= MAX_QUESTIONS}
                >
                  + Add Question
                </button>
              </div>
            ) : null}
          </section>
        );
      })}

      <button className="button primary" type="submit">
        {submitLabel}
      </button>
    </form>
  );
}
