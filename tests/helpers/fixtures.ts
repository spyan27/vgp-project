import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Template } from "@/lib/content/schema";

/** Copy /content to a temp dir so a test can break one file. */
export function tempContentDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "unwritten-content-"));
  fs.cpSync(path.join(process.cwd(), "content"), dir, { recursive: true });
  return dir;
}

export const mcFixture = (over: Partial<Extract<Template, { format: "mc" }>> = {}): Template => ({
  id: "T1",
  status: "approved",
  skill: "comm",
  level: 0,
  format: "mc",
  title: "Test",
  channel: "Teams",
  from: "coworker",
  stakes: "Low",
  body: "Quick q about the {project}?",
  prompt: "What do you do?",
  best: "a",
  options: [
    { id: "a", text: "Best", pts: 10, why: "Because." },
    { id: "b", text: "Okay", pts: 5, why: "Meh." },
    { id: "c", text: "Bad", pts: 0, why: "No." },
  ],
  ...over,
});
