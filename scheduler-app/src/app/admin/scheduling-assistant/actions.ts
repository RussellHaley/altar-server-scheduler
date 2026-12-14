"use server";

import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { chatFeedbackRatings, maxChatFeedbackLength } from "@/lib/scheduler-chat";
import { validChatFeedbackProof } from "@/lib/scheduler-chat/feedback-proof";
import { clearSavedChat, saveChatScope } from "@/lib/scheduler-chat/history";
import { schedulerChatEnabled } from "@/lib/scheduler-chat/inference";

const feedbackInput = z.object({
  requestId: z.uuid(),
  proof: z.string().regex(/^[0-9a-f]{64}$/),
  rating: z.enum(chatFeedbackRatings),
  comment: z.string().trim().max(maxChatFeedbackLength),
});

type FeedbackResult = { message: string; success?: boolean };

async function chatAdminId() {
  const session = await auth();
  return schedulerChatEnabled() && session?.user?.isAdministrator ? session.user.id : null;
}

export async function clearSchedulerChat(version: number) {
  const accountId = await chatAdminId();
  if (!accountId || !Number.isSafeInteger(version) || version < 0) return false;
  return clearSavedChat(accountId, version);
}

export async function setSchedulerChatScope(includeUnpublished: boolean) {
  const accountId = await chatAdminId();
  if (!accountId || typeof includeUnpublished !== "boolean") return false;
  await saveChatScope(accountId, includeUnpublished);
  return true;
}

export async function saveSchedulerChatFeedback(_previous: FeedbackResult, form: FormData): Promise<FeedbackResult> {
  const session = await auth();
  const accountId = session?.user?.id;
  if (!schedulerChatEnabled() || !accountId || !session.user.isAdministrator) {
    return { message: "Sign in as an administrator to save feedback." };
  }
  const input = feedbackInput.safeParse({
    requestId: form.get("requestId"), proof: form.get("proof"), rating: form.get("rating"), comment: form.get("comment") ?? "",
  });
  if (!input.success) return { message: `Choose a rating and limit the comment to ${maxChatFeedbackLength} characters.` };
  if (!validChatFeedbackProof(input.data, accountId)) return { message: "This reply is unavailable for feedback." };

  const { requestId, rating, comment } = input.data;
  const values = { rating, comment: comment || null };
  try {
    await prisma.schedulerChatFeedback.upsert({
      where: { requestId },
      create: { requestId, accountId, ...values },
      update: values,
    });
    return { message: "Feedback saved.", success: true };
  } catch (error) {
    console.error("Scheduling Assistant feedback save failed", error instanceof Error ? error.constructor.name : typeof error);
    return { message: "Feedback could not be saved. Try again." };
  }
}
