/**
 * The only place the app talks to the Anthropic API (CLAUDE.md §9). Server
 * only: the API key never reaches the browser. Every call has a hard timeout,
 * no SDK retries (the caller falls back instead, R-PERF-01), and returns
 * latency and token counts for the event log.
 */
import "server-only";
import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";

export interface ModelRequest {
  system: string;
  user: string;
  maxTokens: number;
  timeoutMs: number;
}

export interface ModelResponse {
  text: string;
  model: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  stopReason: string | null;
}

/** Injected into the AI steps so tests can mock the model and inspect requests. */
export type ModelCaller = (req: ModelRequest) => Promise<ModelResponse>;

export class ModelUnavailableError extends Error {
  constructor(public reason: "no-credentials" | "timeout" | "api-error" | "refusal" | "empty", message?: string) {
    super(message ?? reason);
    this.name = "ModelUnavailableError";
  }
}

export const modelName = () => process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

let client: Anthropic | null = null;

/** Real caller: Anthropic Messages API with a hard deadline. */
export const anthropicCaller: ModelCaller = async (req) => {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) throw new ModelUnavailableError("no-credentials");
  client ??= new Anthropic({ maxRetries: 0 });
  const model = modelName();
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs);
  try {
    const res = await client.messages.create(
      {
        model,
        max_tokens: req.maxTokens,
        // Short, latency-bound tasks: low effort. Sonnet 5.5 can't disable thinking;
        // `between_tools` is its no-extended-thinking mode. Other models: omit `thinking`.
        output_config: { effort: "low" },
        ...(model.startsWith("claude-sonnet-5-5") ? { thinking: { type: "between_tools" as const } } : {}),
        system: req.system,
        messages: [{ role: "user", content: req.user }],
      },
      { signal: controller.signal, timeout: req.timeoutMs },
    );
    if (res.stop_reason === "refusal") throw new ModelUnavailableError("refusal");
    const text = res.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
    if (!text) throw new ModelUnavailableError("empty");
    return {
      text,
      model: res.model,
      latencyMs: Date.now() - started,
      inputTokens: res.usage.input_tokens,
      outputTokens: res.usage.output_tokens,
      stopReason: res.stop_reason,
    };
  } catch (e) {
    if (e instanceof ModelUnavailableError) throw e;
    if (controller.signal.aborted || e instanceof Anthropic.APIConnectionTimeoutError) throw new ModelUnavailableError("timeout");
    if (e instanceof Anthropic.APIError) throw new ModelUnavailableError("api-error", `${e.status ?? ""} ${e.name}`.trim());
    throw new ModelUnavailableError("api-error", (e as Error).message);
  } finally {
    clearTimeout(timer);
  }
};

/** Read a prompt file from /prompts (the team edits these, CLAUDE.md §9). */
export function readPrompt(name: "write-scenario" | "explain-score" | "play-challenge"): string {
  return fs.readFileSync(path.join(process.cwd(), "prompts", `${name}.md`), "utf8").trim();
}
