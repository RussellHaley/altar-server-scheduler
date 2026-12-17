"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Checkbox } from "@/components/checkbox";
import { PendingButtonContent } from "@/components/pending-button-content";
import { TextField } from "@/components/text-field";
import { inputPlaceholders } from "@/lib/input-placeholders";
import { maxChatQuestionLength, maxSavedChatTurns, type ChatFeedbackReference, type ChatReport, type MassSearchAnswer, type SavedChatFeedback, type SchedulerChatReply } from "@/lib/scheduler-chat";
import { ReplyFeedback } from "./reply-feedback";
import { clearSchedulerChat, setSchedulerChatScope } from "./actions";
import styles from "./scheduling-assistant.module.css";

type Turn = { id: string; question: string; reply?: SchedulerChatReply; error?: string; errorReference?: string; feedback?: ChatFeedbackReference; savedFeedback?: SavedChatFeedback };

function MassResults({ answer }: { answer: MassSearchAnswer }) {
  const scope = answer.includesUnpublished ? "Published and unpublished rotas" : "Published rotas";
  const summary = answer.total === 0 ? "No matching Masses." : `${answer.total} ${answer.total === 1 ? "Mass" : "Masses"} found.`;
  return <>
    <p>{summary} {[answer.range, scope, ...answer.filters].join(" · ")}</p>
    {answer.masses.length > 0 && <ul className="plain-list">
      {answer.masses.map((mass) => <li key={mass.href}>
        <div>
          <a href={mass.href} target="_blank" rel="noopener noreferrer">{mass.name}<span className="visually-hidden"> (opens in a new tab)</span></a>
          <div>{mass.date} · {mass.time}</div>
          <small>{mass.details.join(" · ")}</small>
        </div>
      </li>)}
    </ul>}
    {answer.total > answer.masses.length && <p>Showing the first {answer.masses.length} Masses. Ask for a shorter date range to narrow the list.</p>}
  </>;
}

function ReportResults({ answer }: { answer: ChatReport }) {
  return <>
    <p><strong>{answer.summary}</strong>{answer.context && <> · {answer.context}</>}</p>
    {answer.rows.length > 0 && <ul className="plain-list">
      {answer.rows.map((row) => <li key={row.key}>
        <div>
          {row.href ? <a href={row.href} target="_blank" rel="noopener noreferrer">{row.label}<span className="visually-hidden"> (opens in a new tab)</span></a> : row.label}
          {row.details?.map((detail, index) => <div key={index}><small>{detail}</small></div>)}
        </div>
      </li>)}
    </ul>}
    {answer.total > answer.rows.length && <p>Showing {answer.rows.length} of {answer.total} results.</p>}
    {answer.note && <p>{answer.note}</p>}
  </>;
}

export function SchedulingAssistant({ initialTurns, initialScope, initialVersion }: { initialTurns: Turn[]; initialScope: boolean; initialVersion: number }) {
  const [question, setQuestion] = useState("");
  const [includeUnpublished, setIncludeUnpublished] = useState(initialScope);
  const [pending, setPending] = useState(false);
  const [turns, setTurns] = useState(initialTurns);
  const [version, setVersion] = useState(initialVersion);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [operationError, setOperationError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function saveScope(checked: boolean) {
    setSaving(true);
    setOperationError("");
    setIncludeUnpublished(checked);
    try {
      if (!await setSchedulerChatScope(checked)) throw new Error();
    } catch {
      setIncludeUnpublished(!checked);
      setOperationError("Your rota preference could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function clearChat() {
    setSaving(true);
    setOperationError("");
    setNotice("");
    try {
      if (!await clearSchedulerChat(version)) {
        setOperationError("The chat changed or is unavailable. Reopen the chat and try again.");
        return;
      }
      setTurns([]);
      setVersion(version + 1);
      setQuestion("");
      setNotice("Chat cleared.");
    } catch {
      setOperationError("The chat could not be cleared. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (active.current || saving || !text) return;

    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setOperationError("");
    setNotice("");
    setQuestion("");
    const pendingId = crypto.randomUUID();
    setTurns((previous) => [...previous.filter((item) => !item.error), { id: pendingId, question: text }]);

    let turn: Turn;
    let response: Response | undefined;
    try {
      response = await fetch("/api/admin/scheduler-chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, includeUnpublished, version }), signal: controller.signal,
      });
      const result: SchedulerChatReply | { error: string } = await response.json();
      const requestId = response.headers.get("X-Request-ID");
      if (result && "error" in result && typeof result.error === "string") {
        turn = { id: pendingId, question: text, error: result.error, errorReference: requestId ?? undefined };
      } else {
        if (!response.ok || !result || !("kind" in result)) throw new Error("Unexpected assistant response");
        setVersion(version + 1);
        const proof = response.headers.get("X-Scheduler-Feedback-Proof");
        turn = { id: requestId ?? pendingId, question: text, reply: result, feedback: requestId && proof ? { requestId, proof } : undefined };
      }
    } catch {
      const error = controller.signal.aborted ? "Search cancelled."
        : response ? `The scheduler returned an unreadable response (HTTP ${response.status}). Reload the chat and try again.`
          : "Your browser couldn’t reach the scheduler. Check your connection and try again.";
      turn = { id: pendingId, question: text, error, errorReference: response?.headers.get("X-Request-ID") ?? undefined };
    } finally {
      active.current = null;
      setPending(false);
    }
    if (turn.error) setQuestion((current) => current || text);
    setTurns((previous) => [...previous.slice(0, -1), turn].slice(turn.reply ? -maxSavedChatTurns : -(maxSavedChatTurns + 1)));
  }

  return <section className="serving-panel" aria-label="Scheduling chat">
    <p>Ask about Masses, staffing gaps, assignments, cover, serving coverage, rota status or roles. Your last chat is saved to your account. Keep personal details out of your question.</p>
    <p>Try “Which Masses need servers this weekend?” or “Who can cover Acolyte 1 at the 10 am Mass next Sunday?”</p>
    <div role="log" aria-label="Chat history">
      {turns.map((turn) => <div key={turn.id} className={styles.turn}>
        <p><strong>You</strong></p>
        <p className={styles.question}>{turn.question}</p>
        {(turn.reply || turn.error) && <div className={styles.answer}>
          <p><strong>Assistant response</strong></p>
          {turn.reply?.interpretation && <p className="field-help">I understood your question as: {turn.reply.interpretation}</p>}
          {turn.error && <><p className="form-error">{turn.error}</p>
            {turn.errorReference && <p className="field-help">Request reference <code>{turn.errorReference}</code></p>}</> }
          {turn.reply?.kind === "clarify" && <p>{turn.reply.message}</p>}
          {turn.reply?.kind === "masses" && <MassResults answer={turn.reply.answer} />}
          {turn.reply?.kind === "report" && <ReportResults answer={turn.reply.answer} />}
          {turn.feedback && <ReplyFeedback reference={turn.feedback} initial={turn.savedFeedback} />}
        </div>}
      </div>)}
    </div>
    <form className={`form ${styles.composer}`} noValidate onSubmit={submit}>
      <TextField multiline label={turns.length ? "Ask another question" : "Ask a question"} rows={3} maxLength={maxChatQuestionLength} value={question}
        data-tooltip="Ask a question to an LLM" hint="Shift+Enter to send." required
        placeholder={inputPlaceholders.scheduleQuestion} onChange={(event) => setQuestion(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (!event.repeat) event.currentTarget.form?.requestSubmit();
        }} />
      <label className={styles.scope}><Checkbox checked={includeUnpublished} disabled={pending || saving} onChange={(event) => void saveScope(event.target.checked)} /> Include Unpublished Rotas</label>
      <p className="field-help" role="status">{pending ? "Checking the schedule…" : notice}</p>
      {operationError && <p className="form-error" role="alert">{operationError}</p>}
      <div className={styles.actions}>
        {turns.length > 0 && <button type="button" className="quiet-button" disabled={pending || saving} onClick={() => void clearChat()}>Clear Chat</button>}
        {pending && <button type="button" className="quiet-button" onClick={() => active.current?.abort()}>Cancel</button>}
        <button type="submit" disabled={pending || saving || !question.trim()} aria-busy={pending}>
          <PendingButtonContent pending={pending} pendingLabel="Searching…">Send</PendingButtonContent>
        </button>
      </div>
    </form>
  </section>;
}
