'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Send } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

export const NEW_CONVERSATION_EVENT = 'resqyn:new-conversation';
export const UNAVAILABLE_MESSAGE =
  'Ask Resqyn is not available in this release. This screen shows a sample conversation.';

/** Top bar button: clears the question box of the composer on the page. */
export function NewConversationButton() {
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-[26px] px-3"
      onClick={() => window.dispatchEvent(new Event(NEW_CONVERSATION_EVENT))}
    >
      New conversation
    </Button>
  );
}

/**
 * The question box. There is no AI backend in this release, so sending never produces an answer:
 * it only explains that the screen is a sample.
 */
export function Composer({
  placeholder,
  inputClassName,
  className,
  compact = false,
}: {
  placeholder: string;
  inputClassName?: string;
  className?: string;
  /** Smaller Send button (32px), as on the limit states screen. */
  compact?: boolean;
}) {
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
      <div className="flex items-center gap-[9px]">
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
          className={cn(
            'h-9 min-w-0 flex-1 rounded-[10px] border border-line bg-surface px-3 text-[12px] text-ink placeholder:text-ink-secondary/80',
            inputClassName,
          )}
        />
        <Send aria-hidden="true" className="size-[26px] shrink-0 text-ink" strokeWidth={1.4} />
        <Button
          type="submit"
          size="md"
          className={cn('px-[15px] text-[12px]', compact ? 'h-8' : 'h-[34px]')}
        >
          Send
        </Button>
      </div>
      <p role="status" className={cn('text-[12px] leading-[18px] text-ink', notice && 'mt-2')}>
        {notice ? UNAVAILABLE_MESSAGE : ''}
      </p>
    </form>
  );
}
