// Each application supplies its own PostgreSQL delivery table, eligibility checks and providers.
export type Outcome = { status: string; providerId?: string };
export type QueueItem = { id: string; attempts: number };
export async function runQueuedDelivery<T extends QueueItem>(queue: {
  next: () => Promise<T | null>;
  claim: (item: T) => Promise<boolean>;
  deliver: (item: T) => Promise<Outcome>;
  finish: (item: T, outcome: Outcome, nextAttemptAt: Date) => Promise<void>;
}) {
  const item = await queue.next();
  if (!item) return false;
  if (!await queue.claim(item)) return true;
  let outcome: Outcome;
  try { outcome = await queue.deliver(item); } catch { outcome = { status: "unknown" }; }
  if (outcome.status === "queued" && item.attempts >= 3) outcome = { status: "failed" };
  await queue.finish(item, outcome, new Date(Date.now() + 60000 * (item.attempts + 1)));
  return true;
}
