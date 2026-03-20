"use client";

import { useState } from "react";
import { ScriptureText } from "@/components/scripture-text";
import type { ContactMessage } from "@/lib/contact-messages";

type OpenContactMessagesPanelProps = {
  initialMessages: ContactMessage[];
};

type ResolveApiPayload = {
  ok: boolean;
  key: "error" | "notice";
  code: string;
};

type PanelNotice = {
  type: "error" | "notice";
  message: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function splitParagraphs(input: string) {
  return input
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}

function mapResolveCodeToNotice(code: string): PanelNotice {
  switch (code) {
    case "contact_resolved":
      return {
        type: "notice",
        message: "Contact message marked as resolved.",
      };
    case "contact_already_resolved_or_missing":
      return {
        type: "notice",
        message: "Contact message was already resolved or no longer exists.",
      };
    case "contact_invalid_message_id":
      return {
        type: "error",
        message: "Contact message ID is invalid.",
      };
    case "database_not_initialized":
      return {
        type: "error",
        message: "Database schema is not initialized yet.",
      };
    case "database_permission_denied":
      return {
        type: "error",
        message: "Database permissions are missing for this action.",
      };
    case "database_unavailable":
      return {
        type: "error",
        message: "Database is unavailable. Check DATABASE_URL.",
      };
    default:
      return {
        type: "error",
        message: "Could not resolve contact message. Please retry.",
      };
  }
}

export function OpenContactMessagesPanel({ initialMessages }: OpenContactMessagesPanelProps) {
  const [messages, setMessages] = useState(initialMessages);
  const [pendingMessageIds, setPendingMessageIds] = useState<Record<number, boolean>>({});
  const [panelNotice, setPanelNotice] = useState<PanelNotice | null>(null);

  async function handleResolve(messageId: number) {
    setPanelNotice(null);
    setPendingMessageIds((current) => ({ ...current, [messageId]: true }));

    try {
      const response = await fetch(`/api/admin/contact/${messageId}/resolve?format=json`, {
        method: "POST",
        headers: {
          accept: "application/json",
        },
      });

      const payload = (await response.json().catch(() => null)) as ResolveApiPayload | null;
      if (!payload || typeof payload.code !== "string" || typeof payload.key !== "string") {
        throw new Error("INVALID_RESPONSE");
      }

      const notice = mapResolveCodeToNotice(payload.code);
      setPanelNotice(notice);

      if (payload.key === "notice") {
        setMessages((current) => current.filter((message) => message.id !== messageId));
      }
    } catch {
      setPanelNotice({
        type: "error",
        message: "Could not resolve contact message. Please retry.",
      });
    } finally {
      setPendingMessageIds((current) => {
        const next = { ...current };
        delete next[messageId];
        return next;
      });
    }
  }

  return (
    <>
      {panelNotice ? (
        <p
          className={`inline-feedback ${panelNotice.type === "error" ? "is-error" : "is-notice"}`}
          role="status"
        >
          {panelNotice.message}
        </p>
      ) : null}

      {messages.length === 0 ? (
        <p className="muted">No open contact messages.</p>
      ) : (
        <ul className="inline-list">
          {messages.map((message) => {
            const isPending = Boolean(pendingMessageIds[message.id]);
            const paragraphs = splitParagraphs(message.messageText);

            return (
              <li key={message.id}>
                <strong>{message.subject}</strong>
                <div className="muted">
                  {message.senderName} ({message.senderEmail})
                </div>
                <div className="muted">Category: {message.category}</div>
                <div className="muted">Submitted: {formatDate(message.createdAt)}</div>

                <div className="text-block">
                  {paragraphs.map((paragraph, index) => (
                    <p className="text-block-paragraph" key={`${message.id}-${index + 1}`}>
                      <ScriptureText text={paragraph} />
                    </p>
                  ))}
                </div>

                <div className="action-row">
                  <button
                    className="button primary"
                    disabled={isPending}
                    type="button"
                    onClick={() => {
                      void handleResolve(message.id);
                    }}
                  >
                    {isPending ? "Resolving..." : "Mark Resolved"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
