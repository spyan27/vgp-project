import type { ModelCaller, ModelRequest, ModelResponse } from "@/lib/ai/model";
import { ModelUnavailableError } from "@/lib/ai/model";

export const reply = (text: string, latencyMs = 5): ModelResponse => ({ text, model: "mock", latencyMs, inputTokens: 100, outputTokens: 20, stopReason: "end_turn" });

/** A mock model that records every request it receives. */
export function recordingModel(respond: (req: ModelRequest, n: number) => Promise<ModelResponse> | ModelResponse) {
  const requests: ModelRequest[] = [];
  const model: ModelCaller = async (req) => {
    requests.push(req);
    return respond(req, requests.length);
  };
  return { model, requests };
}

/** The allowed-values JSON block from a step-4b request. */
export function allowedFromRequest(user: string): Record<string, string[]> {
  const start = user.indexOf("{", user.indexOf("Allowed values"));
  const end = user.lastIndexOf("}", user.indexOf("Previous combination"));
  return JSON.parse(user.slice(start, end + 1));
}

/** Picks valid values from the "Allowed values" JSON in the request, like a well-behaved model. */
export function validValuesModel(random = Math.random) {
  return recordingModel((req) => {
    const allowed = allowedFromRequest(req.user);
    const out = Object.fromEntries(Object.entries(allowed).map(([k, v]) => [k, v[Math.floor(random() * v.length)]]));
    return reply(JSON.stringify(out));
  });
}

export const slowModel = (ms: number): ModelCaller => () => new Promise((r) => setTimeout(() => r(reply("{}", ms)), ms));
export const failingModel: ModelCaller = async () => {
  throw new ModelUnavailableError("api-error", "500 InternalServerError");
};
export const noLog = async () => {};
