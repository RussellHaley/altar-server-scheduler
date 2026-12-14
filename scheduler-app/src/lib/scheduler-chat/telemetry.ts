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
