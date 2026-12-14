export const maxChatQuestionLength = 600;
export const maxSavedChatTurns = 50;
export const maxChatFeedbackLength = 1000;
export const chatFeedbackRatings = ["UP", "DOWN"] as const;
export type ChatFeedbackRating = (typeof chatFeedbackRatings)[number];
export type SavedChatFeedback = { rating: ChatFeedbackRating; comment: string | null };
export type ChatFeedbackReference = { requestId: string; proof: string };

export type MassSearchAnswer = {
  total: number;
  range: string;
  includesUnpublished: boolean;
  filters: string[];
  masses: { name: string; date: string; time: string; href: string; details: string[] }[];
};

export type ChatReport = {
  summary: string;
  context?: string;
  note?: string;
  total: number;
  rows: { key: string; label: string; href?: string; details?: string[] }[];
};

export type SchedulerChatReply = { interpretation?: string } & (
  | { kind: "masses"; answer: MassSearchAnswer }
  | { kind: "report"; answer: ChatReport }
  | { kind: "clarify"; message: string });
