import OpenAI from "openai";
import { SchedulerChatError } from "./telemetry";

type TokenUsage = { inputTokens: number | null; outputTokens: number | null };

type InferenceRequest = {
  instructions: string;
  question: string;
  tools: { name: string; description: string; parameters: Record<string, unknown> }[];
  signal: AbortSignal;
  onTokenUsage: (usage: TokenUsage) => void;
};

export interface SchedulerInference {
  provider: string;
  model: string;
  toolCall(input: InferenceRequest): Promise<{ name: string; arguments: string } | null>;
}

function tokenCount(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function schedulerChatEnabled() {
  // Keep the pilot explicit and limited to local and trial environments.
  return (process.env.APP_ENV === "local" || process.env.APP_ENV === "trial") && process.env.SCHEDULER_CHAT_ENABLED === "true";
}

export function schedulerInference(): SchedulerInference | null {
  const apiKey = process.env.GAB_API_KEY?.trim();
  if (!apiKey) return null;
  const client = new OpenAI({ apiKey, baseURL: "https://gab.ai/v1", maxRetries: 0 });
  const model = process.env.SCHEDULER_CHAT_MODEL?.trim() || "arya";
  return {
    provider: "gab",
    model,
    async toolCall({ instructions, question, tools, signal, onTokenUsage }) {
      const body: OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming & { web_search: boolean } = {
        model,
        store: false,
        web_search: false,
        messages: [{ role: "system", content: instructions }, { role: "user", content: question }],
        tools: tools.map((tool) => ({ type: "function", function: tool })),
        tool_choice: "auto",
        parallel_tool_calls: false,
        max_tokens: 350,
      };
      let completion;
      try {
        completion = await client.chat.completions.create(body, { signal });
      } catch (error) {
        signal.throwIfAborted();
        if (error instanceof OpenAI.APIConnectionTimeoutError) throw new SchedulerChatError("provider_connection_timeout");
        if (error instanceof OpenAI.APIConnectionError) throw new SchedulerChatError("provider_connection_error");
        if (error instanceof OpenAI.APIError && typeof error.status === "number") {
          throw new SchedulerChatError("provider_http_error", error.status);
        }
        throw new SchedulerChatError("provider_request_failed");
      }
      if (!completion || !Array.isArray(completion.choices)) throw new SchedulerChatError("invalid_provider_response");
      onTokenUsage({
        inputTokens: tokenCount(completion.usage?.prompt_tokens),
        outputTokens: tokenCount(completion.usage?.completion_tokens),
      });
      const choice = completion.choices[0];
      if (!choice?.message) throw new SchedulerChatError("invalid_provider_response");
      if (choice.finish_reason === "length") throw new SchedulerChatError("model_output_truncated");
      if (choice.finish_reason === "content_filter") throw new SchedulerChatError("model_output_filtered");
      const calls = choice.message.tool_calls;
      if (calls == null || (Array.isArray(calls) && !calls.length)) {
        if (choice.finish_reason === "tool_calls") throw new SchedulerChatError("invalid_tool_call");
        return null;
      }
      if (!Array.isArray(calls) || calls.length !== 1) throw new SchedulerChatError("invalid_tool_call");
      const [call] = calls;
      if (call?.type !== "function" || typeof call.function?.name !== "string" || typeof call.function?.arguments !== "string") {
        throw new SchedulerChatError("invalid_tool_call");
      }
      return call.function;
    },
  };
}
