import { prisma } from "@/lib/db";
import { signUp } from "@/lib/services/setup";

let n = 0;
/** Create a learner through the real sign-up service. */
export async function makeLearner(over: Record<string, string> = {}) {
  n++;
  const r = await signUp({
    firstName: "Test",
    email: `learner${n}-${Date.now()}@example.com`,
    accessCode: "test-code",
    role: "Intern",
    teamType: "Finance",
    ...over,
  } as never);
  if (!r.ok) throw new Error(r.error);
  return r.value;
}

export const eventsFor = (userId: string) => prisma.event.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
