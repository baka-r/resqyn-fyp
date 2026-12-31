'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { AskReply } from '@resqyn/shared';
import { Button } from '@/components/ui/button';
import { backend, RequestError } from '@/lib/client-api';
import { Composer, NEW_CONVERSATION_EVENT } from './composer';
import { Reply } from './reply';

type Entry =
  | { id: number; kind: 'question'; text: string }
  | { id: number; kind: 'reply'; reply: AskReply }
  | { id: number; kind: 'failure'; text: string; question: string };

export interface PilotChoice {
  slug: string;
  name: string;
}

const STARTERS = ['Show me the data', 'Recruiting trials', 'Summarise recent research'];

export function AskChat({
  diseases,
  initialDisease,
}: {
  diseases: PilotChoice[];
  initialDisease: string;
}) {
  const [disease, setDisease] = useState(initialDisease);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  const conversation = useRef<string | null>(null);
  // Bumped on "New conversation" so a reply still on its way is dropped.
  const generation = useRef(0);
  const nextId = useRef(0);
  const latest = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function reset() {
      generation.current += 1;
      conversation.current = null;
      setEntries([]);
      setText('');
      setPending(false);
    }
    window.addEventListener(NEW_CONVERSATION_EVENT, reset);
    return () => window.removeEventListener(NEW_CONVERSATION_EVENT, reset);
  }, []);

  useEffect(() => {
    if (entries.length) latest.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [entries.length]);

  async function send(question: string) {
    const asked = question.trim();
    if (!asked || pending) return;
    const mine = generation.current;
    const add = (entry: Entry) => setEntries((current) => [...current, entry]);
    add({ id: nextId.current++, kind: 'question', text: asked });
    setText('');
    setPending(true);
    try {
      const reply = await backend<AskReply>('ask', {
        method: 'POST',
        body: {
          question: asked,
          ...(disease ? { disease } : {}),
          ...(conversation.current ? { conversationId: conversation.current } : {}),
        },
      });
      if (generation.current !== mine) return;
      conversation.current = reply.conversationId;
      if (reply.disease) setDisease(reply.disease.slug);
      add({ id: nextId.current++, kind: 'reply', reply });
    } catch (error) {
      if (generation.current !== mine) return;
      const message =
        error instanceof RequestError
          ? error.message
          : 'The question could not be sent. Check your connection and try again.';
      add({ id: nextId.current++, kind: 'failure', text: message, question: asked });
    } finally {
      if (generation.current === mine) setPending(false);
    }
  }

  const chosen = diseases.find((item) => item.slug === disease);

  return (
    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section
        aria-label="Conversation"
        className="flex min-w-0 flex-col rounded-xl border border-line bg-surface p-4 md:p-6 xl:min-h-[600px]"
      >
        {entries.length === 0 ? (
          <div className="pb-4">
            <h2 className="text-[17px] font-semibold leading-6 text-ink">
              What do you want to find out?
            </h2>
            <p className="mt-1 text-[14px] leading-[22px] text-ink-secondary">
              Answers come only from the publications and studies in this dataset.
            </p>
          </div>
        ) : null}
        <div aria-live="polite" className="flex flex-col gap-6">
          {entries.map((entry, index) => (
            <div key={entry.id} ref={index === entries.length - 1 ? latest : undefined}>
              {entry.kind === 'question' ? (
                <div className="flex flex-col items-end">
                  <p className="text-[12px] leading-4 text-ink-secondary">You</p>
                  <p className="mt-1.5 max-w-[480px] break-words rounded-xl bg-action px-4 py-3 text-[14px] leading-[22px] text-white">
                    {entry.text}
                  </p>
                </div>
              ) : entry.kind === 'reply' ? (
                <Reply
                  reply={entry.reply}
                  id={`reply-${entry.id}`}
                  pending={pending}
                  onSuggest={send}
                />
              ) : (
                <div role="alert" className="flex flex-wrap items-center gap-3">
                  <p className="text-[14px] leading-[22px] text-danger">{entry.text}</p>
                  <Button variant="outline" size="sm" onClick={() => send(entry.question)}>
                    Try again
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
        <p role="status" className="mt-3 min-h-5 text-[13px] leading-5 text-ink-secondary">
          {pending ? 'Searching the records…' : ''}
        </p>
        <div className="mt-auto pt-3">
          {entries.length === 0 && chosen ? (
            <div
              role="group"
              aria-label="Suggested questions"
              className="mb-3 flex flex-wrap gap-2"
            >
              {STARTERS.map((starter) => (
                <Button key={starter} variant="outline" size="sm" onClick={() => send(starter)}>
                  {starter}
                </Button>
              ))}
            </div>
          ) : null}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <label htmlFor="ask-disease" className="text-[13px] font-semibold leading-5 text-ink">
              Disease
            </label>
            <select
              id="ask-disease"
              value={disease}
              onChange={(event) => setDisease(event.target.value)}
              className="h-11 min-w-0 rounded-md border border-line bg-surface px-3 text-[13.5px] text-ink md:h-10"
            >
              <option value="">Name it in your question</option>
              {diseases.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <Composer value={text} pending={pending} onChange={setText} onSend={() => send(text)} />
          <p className="mt-2 text-[12px] leading-[18px] text-ink-secondary">
            Research information only, not medical advice. Do not type personal or health details.
          </p>
        </div>
      </section>
      <aside
        aria-label="How answers work"
        className="self-start rounded-xl border border-line bg-subtle p-4 md:p-5"
      >
        <h2 className="text-[16px] font-semibold leading-6 text-ink">How answers work</h2>
        <ul className="mt-3 flex list-disc flex-col gap-2 pl-4 text-[13px] leading-5 text-ink">
          <li>Counts, lists and charts come straight from the dataset.</li>
          <li>Written answers use the retrieved records only, and every sentence cites one.</li>
          <li>Questions and the records found for them are stored.</li>
          <li>No diagnosis, treatment or dose advice.</li>
        </ul>
        <Link
          href="/ask/limits"
          className="mt-3 inline-flex min-h-7 items-center text-[13px] font-semibold text-brand hover:underline"
        >
          What it cannot answer
        </Link>
      </aside>
    </div>
  );
}
