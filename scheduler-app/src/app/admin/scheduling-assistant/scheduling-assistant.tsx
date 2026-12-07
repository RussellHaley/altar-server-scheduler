"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Checkbox } from "@/components/checkbox";
import { LoadingLink } from "@/components/loading-link";
import { PendingButtonContent } from "@/components/pending-button-content";
import { TextField } from "@/components/text-field";
import { inputPlaceholders } from "@/lib/input-placeholders";
import { maxChatQuestionLength, type ChatFeedbackReference, type MassSearchAnswer, type SchedulerChatReply } from "@/lib/scheduler-chat";
import { ReplyFeedback } from "./reply-feedback";
import styles from "./scheduling-assistant.module.css";

type Turn = { question: string; reply?: SchedulerChatReply; error?: string; feedback?: ChatFeedbackReference };

function MassResults({ answer }: { answer: MassSearchAnswer }) {
  const scope = answer.includesUnpublished ? "Published and unpublished rotas" : "Published rotas";
  const filter = answer.cotta ? ` · ${answer.cotta} cotta` : "";
  const summary = answer.total === 0 ? "No matching Masses." : `${answer.total} ${answer.total === 1 ? "Mass" : "Masses"} found.`;
  return <>
    <p>{summary} {answer.range} · {scope}{filter}</p>
    {answer.masses.length > 0 && <ul className="plain-list">
      {answer.masses.map((mass) => <li key={mass.href}>
        <div>
          <LoadingLink href={mass.href} pendingLabel="Opening Mass…">{mass.name}</LoadingLink>
          <div>{mass.date} · {mass.time}</div>
          <small>{mass.state}{mass.cotta ? ` · ${mass.cotta} cotta` : ""}</small>
        </div>
      </li>)}
    </ul>}
    {answer.total > answer.masses.length && <p>Showing the first {answer.masses.length} Masses. Ask for a shorter date range to narrow the list.</p>}
  </>;
}

export function SchedulingAssistant() {
  const [question, setQuestion] = useState("");
  const [includeUnpublished, setIncludeUnpublished] = useState(false);
  const [pending, setPending] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (active.current || !text) return;

    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setQuestion("");
    setTurns((previous) => [...previous, { question: text }]);

    let turn: Turn;
    try {
      const response = await fetch("/api/admin/scheduler-chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, includeUnpublished }), signal: controller.signal,
      });
      const result: SchedulerChatReply | { error: string } = await response.json();
      if ("error" in result) turn = { question: text, error: result.error };
      else {
        const requestId = response.headers.get("X-Request-ID");
        const proof = response.headers.get("X-Scheduler-Feedback-Proof");
        turn = { question: text, reply: result, feedback: requestId && proof ? { requestId, proof } : undefined };
      }
    } catch {
      turn = { question: text, error: controller.signal.aborted ? "Search cancelled." : "Scheduling Assistant is temporarily unavailable." };
    } finally {
      active.current = null;
      setPending(false);
    }
    if (turn.error) setQuestion((current) => current || text);
    setTurns((previous) => [...previous.slice(0, -1), turn]);
  }

  return <section className="serving-panel" aria-label="Scheduling chat">
    <p>Ask about Mass dates or cotta styles using fictional trial data. Keep personal details out of your question. Each question starts a new search.</p>
    <div role="log" aria-label="Chat history">
      {turns.map((turn, index) => <div key={index} className={styles.turn}>
        <p><strong>You</strong></p>
        <p className={styles.question}>{turn.question}</p>
        {(turn.reply || turn.error) && <div>
          <p><strong>Assistant</strong></p>
          {turn.error && <p className="form-error">{turn.error}</p>}
          {turn.reply?.kind === "clarify" && <p>{turn.reply.message}</p>}
          {turn.reply?.kind === "masses" && <MassResults answer={turn.reply.answer} />}
          {turn.feedback && <ReplyFeedback reference={turn.feedback} />}
        </div>}
      </div>)}
    </div>
    <form className="form" onSubmit={submit}>
      <TextField multiline label="Question" rows={3} maxLength={maxChatQuestionLength} value={question}
        placeholder={inputPlaceholders.scheduleQuestion} onChange={(event) => setQuestion(event.target.value)} required />
      <label className={styles.scope}><Checkbox checked={includeUnpublished} disabled={pending} onChange={(event) => setIncludeUnpublished(event.target.checked)} /> Include Unpublished Rotas</label>
      <p className="field-help" role="status">{pending ? "Checking Mass schedule…" : ""}</p>
      <div className={styles.actions}>
        {turns.length > 0 && <button type="button" className="quiet-button" disabled={pending} onClick={() => setTurns([])}>Clear Chat</button>}
        {pending && <button type="button" className="quiet-button" onClick={() => active.current?.abort()}>Cancel</button>}
        <button type="submit" disabled={pending || !question.trim()} aria-busy={pending}>
          <PendingButtonContent pending={pending} pendingLabel="Searching…">Send</PendingButtonContent>
        </button>
      </div>
    </form>
  </section>;
}
