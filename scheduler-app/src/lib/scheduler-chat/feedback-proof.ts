import { createHmac, timingSafeEqual } from "node:crypto";
import type { ChatFeedbackReference } from "../scheduler-chat";

export function chatFeedbackProof(requestId: string, accountId: string) {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) return null;
  return createHmac("sha256", secret).update(JSON.stringify(["scheduler-chat-feedback", requestId, accountId])).digest("hex");
}

export function validChatFeedbackProof({ requestId, proof }: ChatFeedbackReference, accountId: string) {
  const expected = chatFeedbackProof(requestId, accountId);
  return expected !== null && /^[0-9a-f]{64}$/.test(proof) && timingSafeEqual(Buffer.from(proof, "hex"), Buffer.from(expected, "hex"));
}
