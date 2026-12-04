"use client";

/**
 * Plays the cutscene (if any), starts the timer on the server when the
 * learner taps Start (R-RESP-01), then hands over to the challenge player.
 * Also provides the learner's look to everything inside the challenge.
 */
import { useState, useTransition } from "react";
import { beginAfterSceneAction } from "@/app/actions/store";
import { Cutscene } from "@/components/sprites/Cutscene";
import { LearnerLookProvider, type LearnerLook } from "@/components/sprites/LookContext";
import type { CutscenePlan } from "@/lib/services/scenes";
import type { ScenarioView } from "@/lib/services/game";
import { ChallengePlayer } from "./ChallengePlayer";

export function CutsceneGate({ view, plan, me, firstName }: { view: ScenarioView; plan: CutscenePlan | null; me: LearnerLook; firstName: string }) {
  const [playing, setPlaying] = useState(!!plan);
  const [ready, setReady] = useState<ScenarioView>(view);
  const [pending, start] = useTransition();

  const onStart = (skipped: boolean) =>
    start(async () => {
      const r = await beginAfterSceneAction(view.scenarioId, skipped);
      // Trust the server's clock: if the timer had already started, keep its time left.
      setReady({ ...view, secondsLeft: r.secondsLeft ?? view.secondsLeft });
      setPlaying(false);
    });

  return (
    <LearnerLookProvider value={me}>
      {playing && plan ? (
        <Cutscene
          kind={plan.kind}
          others={plan.others}
          backdrop={me.backdrop}
          me={me.look}
          firstName={firstName}
          sender={view.sender}
          title={view.title}
          stakes={view.stakes}
          channel={view.channel}
          body={view.body}
          seed={view.scenarioId}
          timeLimit={view.timeLimit}
          starting={pending}
          onStart={onStart}
        />
      ) : (
        <ChallengePlayer key={playing ? "scene" : "play"} view={ready} />
      )}
    </LearnerLookProvider>
  );
}
