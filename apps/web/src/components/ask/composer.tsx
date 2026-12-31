'use client';

import type { FormEvent } from 'react';
import { ASK_QUESTION_MAX_LENGTH } from '@resqyn/shared';
import { Plus, Send } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';

export const NEW_CONVERSATION_EVENT = 'resqyn:new-conversation';

/** Starts the conversation on the page again. */
export function NewConversationButton({ icon = false }: { icon?: boolean }) {
  const reset = () => window.dispatchEvent(new Event(NEW_CONVERSATION_EVENT));
  if (icon) {
    return (
      <button
        type="button"
        aria-label="New conversation"
        onClick={reset}
        className="flex size-11 shrink-0 items-center justify-center rounded-md text-nav-text hover:bg-white/5"
      >
        <Plus aria-hidden="true" className="size-5" />
      </button>
    );
  }
  return (
    <Button variant="outline" onClick={reset}>
      <Plus aria-hidden="true" className="size-4" />
      New conversation
    </Button>
  );
}

/** The question box. */
export function Composer({
  value,
  pending,
  onChange,
  onSend,
}: {
  value: string;
  pending: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
}) {
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    onSend();
  }

  return (
    <form onSubmit={onSubmit} className="flex items-center gap-2">
      <label htmlFor="ask-question" className="sr-only">
        Question
      </label>
      <input
        id="ask-question"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Ask about trials or publications…"
        maxLength={ASK_QUESTION_MAX_LENGTH}
        autoComplete="off"
        className="h-11 min-w-0 flex-1 rounded-md border border-line bg-surface px-3 text-[14px] text-ink placeholder:text-ink-secondary"
      />
      <Button type="submit" size="lg" disabled={pending || !value.trim()}>
        <Send aria-hidden="true" className="size-4" />
        <span className="max-md:sr-only">Send</span>
      </Button>
    </form>
  );
}
