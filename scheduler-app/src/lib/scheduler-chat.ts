export const maxChatQuestionLength = 600;
export const maxChatFeedbackLength = 1000;
export const chatFeedbackRatings = ["UP", "DOWN"] as const;
export type ChatFeedbackRating = (typeof chatFeedbackRatings)[number];
export type ChatFeedbackReference = { requestId: string; proof: string };

export type MassSearchAnswer = {
  total: number;
  range: string;
  cotta: string | null;
  includesUnpublished: boolean;
  masses: { name: string; date: string; time: string; href: string; state: string; cotta: string | null }[];
};

export type SchedulerChatReply =
  | { kind: "masses"; answer: MassSearchAnswer }
  | { kind: "clarify"; message: string };
