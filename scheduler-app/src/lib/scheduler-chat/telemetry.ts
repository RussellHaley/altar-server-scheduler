export type ChatFailureReason =
  | "provider_http_error"
  | "provider_connection_error"
  | "provider_connection_timeout"
  | "provider_request_failed"
  | "invalid_provider_response"
  | "model_output_truncated"
  | "model_output_filtered"
  | "invalid_tool_call"
  | "unknown_tool"
  | "invalid_tool_json";

export type ChatPhase = "request" | "history" | "inference" | "interpretation" | "scheduler_lookup" | "response";

export class SchedulerChatError extends Error {
  constructor(readonly reason: ChatFailureReason, readonly providerStatus?: number) {
    super(reason);
  }
}

export type SchedulerChatFailure = {
  reason: ChatFailureReason | "scheduler_lookup_failed" | "history_storage_failed" | "unexpected_error";
  providerStatus?: number;
};

export function schedulerChatFailureMessage({ reason, providerStatus }: SchedulerChatFailure) {
  switch (reason) {
    case "provider_http_error":
      if (providerStatus === 429) return "The language service is rate-limiting requests. Wait a moment, then resend your question.";
      if (providerStatus === 401 || providerStatus === 403) return "The language service rejected the assistant’s credentials or access. Ask the site operator to check the provider setup.";
      if (providerStatus === 402) return "The language service requires payment to continue. Ask the site operator to check the provider account.";
      if (providerStatus === 404) return "The language service couldn’t find the configured model or endpoint. Ask the site operator to check the provider setup.";
      if (providerStatus && providerStatus >= 500) return "The language service returned a server error. Try again shortly.";
      return "The language service rejected the assistant’s request. If it happens again, share the request reference with the site operator.";
    case "provider_connection_timeout":
      return "The assistant timed out connecting to the language service. Try again shortly.";
    case "provider_connection_error":
      return "The assistant couldn’t connect to the language service. Try again shortly.";
    case "provider_request_failed":
      return "The assistant couldn’t complete its request to the language service. Try again shortly.";
    case "model_output_truncated":
      return "The assistant’s interpretation was cut short. Try a shorter question or a narrower date range.";
    case "model_output_filtered":
      return "The language service filtered the response. Try rephrasing the question and leave out personal details.";
    case "invalid_provider_response":
    case "invalid_tool_call":
    case "unknown_tool":
    case "invalid_tool_json":
      return "The assistant couldn’t turn that reply into a schedule lookup. Try asking about one Mass, date range, or role at a time.";
    case "scheduler_lookup_failed":
      return "The assistant understood the question but couldn’t read the schedule. Try again, or share the request reference if it keeps happening.";
    case "history_storage_failed":
      return "The assistant couldn’t load or save this conversation. Reopen the chat and try again.";
    case "unexpected_error":
      return "The assistant encountered an unexpected error. Try again, or share the request reference if it keeps happening.";
  }
}
