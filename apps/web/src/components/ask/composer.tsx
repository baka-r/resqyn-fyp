'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Send } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

export const NEW_CONVERSATION_EVENT = 'resqyn:new-conversation';
export const UNAVAILABLE_MESSAGE =
  'Ask Resqyn is not available in this release. This screen shows a sample conversation.';

/** Clears the question box of the composer on the page. */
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

/**
 * The question box. There is no AI backend in this release, so sending never produces an answer:
 * it only explains that the screen is a sample.
 */
export function Composer({ placeholder, className }: { placeholder: string; className?: string }) {
  const [text, setText] = useState('');
  const [notice, setNotice] = useState(false);

  useEffect(() => {
    function reset() {
      setText('');
      setNotice(false);
    }
    window.addEventListener(NEW_CONVERSATION_EVENT, reset);
    return () => window.removeEventListener(NEW_CONVERSATION_EVENT, reset);
  }, []);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setNotice(true);
  }

  return (
    <form onSubmit={onSubmit} className={className}>
      <div className="flex items-center gap-2">
        <label htmlFor="ask-question" className="sr-only">
          Question
        </label>
        <input
          id="ask-question"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setNotice(false);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="h-11 min-w-0 flex-1 rounded-md border border-line bg-surface px-3 text-[14px] text-ink placeholder:text-ink-secondary"
        />
        <Button type="submit" size="lg">
          <Send aria-hidden="true" className="size-4" />
          <span className="max-md:sr-only">Send</span>
        </Button>
      </div>
      <p role="status" className={cn('text-[13px] leading-5 text-ink', notice && 'mt-2')}>
        {notice ? UNAVAILABLE_MESSAGE : ''}
      </p>
    </form>
  );
}
