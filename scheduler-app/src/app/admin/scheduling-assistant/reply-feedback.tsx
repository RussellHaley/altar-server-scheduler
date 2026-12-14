"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { DialogCloseButton } from "@/components/dialog-close-button";
import { busyDialogProps } from "@/components/dialog-behavior";
import { FormFeedback } from "@/components/form-feedback";
import { NavigationIcon } from "@/components/navigation-icon";
import { PendingButtonContent } from "@/components/pending-button-content";
import { TextField } from "@/components/text-field";
import { chatFeedbackRatings, maxChatFeedbackLength, type ChatFeedbackRating, type ChatFeedbackReference, type SavedChatFeedback } from "@/lib/scheduler-chat";
import { saveSchedulerChatFeedback } from "./actions";
import styles from "./scheduling-assistant.module.css";

const emptyResult: Awaited<ReturnType<typeof saveSchedulerChatFeedback>> = { message: "" };
const ratingLabels = { UP: "Thumbs up", DOWN: "Thumbs down" };

export function ReplyFeedback({ reference, initial }: { reference: ChatFeedbackReference; initial?: SavedChatFeedback }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const commentField = useRef<HTMLTextAreaElement>(null);
  const saving = useRef(false);
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(initial ? { rating: initial.rating, comment: initial.comment ?? "" } : null);
  const [draftRating, setDraftRating] = useState<ChatFeedbackRating | "">("");
  const [chooseRating, setChooseRating] = useState(true);
  const [draftComment, setDraftComment] = useState("");
  const [inlineResult, setInlineResult] = useState(emptyResult);
  const [dialogResult, setDialogResult] = useState(emptyResult);

  function save(rating: ChatFeedbackRating, comment: string, fromDialog: boolean) {
    if (saving.current) return;
    saving.current = true;
    const data = new FormData();
    data.set("requestId", reference.requestId);
    data.set("proof", reference.proof);
    data.set("rating", rating);
    data.set("comment", comment.trim());
    setInlineResult(emptyResult);
    setDialogResult(emptyResult);
    startTransition(async () => {
      let result;
      try {
        result = await saveSchedulerChatFeedback(emptyResult, data);
      } catch {
        result = { message: "Feedback could not be saved. Try again." };
      } finally {
        saving.current = false;
      }
      if (result.success) {
        setSaved({ rating, comment: comment.trim() });
        if (fromDialog) dialog.current?.close();
      }
      if (fromDialog && !result.success) setDialogResult(result);
      else setInlineResult(result);
    });
  }

  function openComment() {
    if (saving.current) return;
    setDraftRating(saved?.rating ?? "");
    setChooseRating(!saved);
    setDraftComment(saved?.comment ?? "");
    setDialogResult(emptyResult);
    dialog.current?.showModal();
    commentField.current?.focus();
  }

  function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draftRating && (draftComment.trim() || saved?.comment)) save(draftRating, draftComment, true);
  }

  return <div className={styles.feedback}>
    <div role="group" aria-label="Rate this answer" className={styles.feedbackChoices}>
      {chatFeedbackRatings.map((rating) => <button key={rating} type="button" className="quiet-button quiet-button-navy"
        data-rating={rating} aria-label={ratingLabels[rating]} data-tooltip={ratingLabels[rating]}
        aria-pressed={saved?.rating === rating} aria-disabled={pending}
        onClick={() => { if (saved?.rating !== rating) save(rating, saved?.comment ?? "", false); }}>
        <NavigationIcon name="thumb" />
      </button>)}
      <button type="button" className={`serving-text-button ${styles.commentLink}`} aria-haspopup="dialog"
        aria-controls={`${id}-dialog`} aria-disabled={pending} onClick={openComment}>
        {saved?.comment ? "Edit comment" : "Leave a comment"}
      </button>
      <span className={styles.feedbackStatus} role="status">{inlineResult.success ? "Saved" : ""}</span>
    </div>
    <div className={styles.feedbackError} role="alert">
      {!inlineResult.success && inlineResult.message}
    </div>
    <dialog ref={dialog} className="app-dialog" id={`${id}-dialog`} aria-labelledby={`${id}-title`} {...busyDialogProps(pending)}>
      <div className="dialog-heading">
        <h2 id={`${id}-title`}>Feedback on this answer</h2>
        <DialogCloseButton label="Close feedback" disabled={pending} onClick={() => dialog.current?.close()} />
      </div>
      <form className="form" method="post" onSubmit={submitComment}>
        <fieldset disabled={pending}>
          {chooseRating && <TextField select label="Rating" value={draftRating} required
            onChange={(event) => setDraftRating(event.target.value as ChatFeedbackRating | "")}>
            <option value="">Choose a rating</option>
            {chatFeedbackRatings.map((rating) => <option key={rating} value={rating}>{ratingLabels[rating]}</option>)}
          </TextField>}
          <TextField multiline ref={commentField} label="Comment about this answer" rows={3} maxLength={maxChatFeedbackLength}
            value={draftComment} hint="Keep personal details out of your feedback."
            onChange={(event) => setDraftComment(event.target.value)} />
        </fieldset>
        <FormFeedback result={dialogResult} errorOnly />
        <div className="dialog-actions">
          <button type="button" className="quiet-button" disabled={pending} onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" disabled={pending || !draftRating || (!draftComment.trim() && !saved?.comment)} aria-busy={pending}>
            <PendingButtonContent pending={pending} pendingLabel="Saving…">Save Comment</PendingButtonContent>
          </button>
        </div>
      </form>
    </dialog>
  </div>;
}
