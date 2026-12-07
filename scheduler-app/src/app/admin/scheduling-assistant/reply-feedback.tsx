"use client";

import { useActionState, useState } from "react";
import { submitControlledForm } from "@/components/controlled-form";
import { FormFeedback } from "@/components/form-feedback";
import { NavigationIcon } from "@/components/navigation-icon";
import { PendingButtonContent } from "@/components/pending-button-content";
import { TextField } from "@/components/text-field";
import { chatFeedbackRatings, maxChatFeedbackLength, type ChatFeedbackRating, type ChatFeedbackReference } from "@/lib/scheduler-chat";
import { saveSchedulerChatFeedback } from "./actions";
import styles from "./scheduling-assistant.module.css";

const emptyResult: Awaited<ReturnType<typeof saveSchedulerChatFeedback>> = { message: "" };

export function ReplyFeedback({ reference }: { reference: ChatFeedbackReference }) {
  const [rating, setRating] = useState<ChatFeedbackRating | null>(null);
  const [comment, setComment] = useState("");
  const [edited, setEdited] = useState(false);
  const [result, action, pending] = useActionState(saveSchedulerChatFeedback, emptyResult);

  return <form className={`form ${styles.feedback}`} method="post" onSubmit={(event) => {
    setEdited(false);
    submitControlledForm(event, action, pending || !rating);
  }}>
    <input type="hidden" name="requestId" value={reference.requestId} />
    <input type="hidden" name="proof" value={reference.proof} />
    <input type="hidden" name="rating" value={rating ?? ""} />
    <fieldset disabled={pending}>
      <legend>Was this answer helpful?</legend>
      <div className={styles.feedbackChoices}>
        {chatFeedbackRatings.map((choice) => <button key={choice} type="button" className="quiet-button quiet-button-navy"
          data-rating={choice} aria-pressed={rating === choice} onClick={() => { setRating(choice); setEdited(true); }}>
          <NavigationIcon name="thumb" />{choice === "UP" ? "Thumbs Up" : "Thumbs Down"}
        </button>)}
      </div>
      <TextField multiline label="Comment (optional)" name="comment" rows={2} maxLength={maxChatFeedbackLength} value={comment}
        hint="Keep personal details out of your feedback." onChange={(event) => { setComment(event.target.value); setEdited(true); }} />
    </fieldset>
    <div className={styles.feedbackFooter}>
      <FormFeedback result={edited || pending ? emptyResult : result} />
      <button type="submit" disabled={!rating || pending || (!edited && result.success)} aria-busy={pending}>
        <PendingButtonContent pending={pending} pendingLabel="Saving…">Save Feedback</PendingButtonContent>
      </button>
    </div>
  </form>;
}
