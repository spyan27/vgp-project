"use client";

/**
 * A short, skippable scene before a high-stakes, branching or meeting challenge
 * (CLAUDE.md §14). Beats: establishing shot → the moment (a ping, someone
 * walks in, a call connects) → one line of dialogue → title card. Tap to move
 * ahead. Under reduced motion it opens on the final frame. Presentation only:
 * it shows the scenario's own people and text and never touches the answer key.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Portrait, SceneArt, Sprite } from "@/components/sprites/Sprite";
import { castFor } from "@/lib/sprites/cast";
import type { Look } from "@/lib/sprites/look";
import type { BackdropId } from "@/lib/sprites/scenes";
import type { SceneKind } from "@/lib/services/scenes";

export interface CutsceneProps {
  kind: SceneKind;
  backdrop: BackdropId;
  me: Look;
  firstName: string;
  sender: { name: string; role: string };
  others: string[];
  title: string;
  stakes: string;
  channel: string;
  body: string;
  seed: string;
  timeLimit: number;
  starting: boolean;
  onStart: (skipped: boolean) => void;
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

function clock(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const hour = 8 + (h % 9);
  const min = (h >>> 5) % 60;
  return `${DAYS[(h >>> 11) % 5]} · ${hour > 12 ? hour - 12 : hour}:${String(min).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

/** The first sentence of the message, as the line someone says out loud. */
export function teaser(body: string): string {
  const clean = body.replace(/^[“"]|[”"]$/g, "").trim();
  const first = clean.split(/(?<=[.?!])\s+/)[0] ?? clean;
  return first.length > 96 ? `${first.slice(0, 93).trimEnd()}…` : first;
}

function eventLabel(channel: string, self: boolean) {
  const c = channel.toLowerCase();
  if (self) return channel;
  if (c === "email") return "New email";
  if (c === "calendar") return "Calendar invite";
  if (c === "teams" || c === "slack") return "New message";
  if (c === "text message") return "New text";
  return channel;
}

const LOCATION: Record<SceneKind, string> = { desk: "At your desk", meeting: "Meeting room", video: "On a video call" };
/** Sprite width as a share of the 128-pixel scene, and a left edge for a center x in scene pixels. */
const SPRITE_W = `${(24 / 128) * 100}%`;
const leftFor = (cx: number) => `${((cx - 12) / 128) * 100}%`;

export function Cutscene(p: CutsceneProps) {
  const self = p.sender.name === "You";
  const senderLook = self ? p.me : castFor(p.sender.name)?.look ?? null;
  const line = useMemo(() => teaser(p.body), [p.body]);
  const [beat, setBeat] = useState(0);
  const [typed, setTyped] = useState(0);
  const startRef = useRef<HTMLButtonElement>(null);
  const skipped = useRef(false);
  const finish = useCallback(() => {
    setBeat(3);
    setTyped(line.length);
  }, [line.length]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    const a = setTimeout(() => setBeat((b) => Math.max(b, 1)), 650);
    const b = setTimeout(() => setBeat((x) => Math.max(x, 2)), 1700);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [finish]);

  // Typewriter for the dialogue line.
  useEffect(() => {
    if (beat < 2 || typed >= line.length) return;
    const id = setTimeout(() => setTyped((n) => Math.min(line.length, n + 2)), 26);
    return () => clearTimeout(id);
  }, [beat, typed, line.length]);
  useEffect(() => {
    if (beat === 2 && typed >= line.length) {
      const id = setTimeout(() => setBeat(3), 450);
      return () => clearTimeout(id);
    }
  }, [beat, typed, line.length]);
  useEffect(() => {
    if (beat === 3) startRef.current?.focus();
  }, [beat]);

  const advance = () => {
    if (beat < 2) setBeat(2);
    else if (typed < line.length) setTyped(line.length);
    else setBeat(3);
  };

  const high = p.stakes === "High";
  const who = self ? "you" : p.sender.name;
  const sceneLabel =
    p.kind === "meeting" ? `Meeting room. ${who} walks in to talk to you.` : p.kind === "video" ? `Video call with ${who}.` : `Your desk. ${eventLabel(p.channel, self)} from ${who}.`;
  const otherLooks = p.others.map((n) => ({ name: n, look: castFor(n)?.look })).filter((o): o is { name: string; look: Look } => !!o.look);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0b1020] text-white" role="dialog" aria-modal="true" aria-labelledby="scene-title" aria-describedby="scene-line">
      <div className="letterbox h-3 origin-top bg-black" aria-hidden="true" />
      <div className="mx-auto flex w-full max-w-[600px] items-center justify-between px-4 pt-3">
        <p className="text-xs font-extrabold tracking-[0.2em] text-[#aab6d3] uppercase">
          {clock(p.seed)} · {p.kind === "desk" ? LOCATION.desk : LOCATION[p.kind]}
        </p>
        {beat < 3 && (
          <button type="button" onClick={() => ((skipped.current = true), finish())} className="rounded-full border-2 border-[#3a4766] px-3 py-1 text-xs font-extrabold tracking-wide text-[#dfe6f5] uppercase hover:bg-[#1a2440] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#ddf3f2]">
            Skip
          </button>
        )}
      </div>

      <main className="mx-auto flex w-full max-w-[600px] grow flex-col justify-center gap-4 px-4 pb-6">
        {/* The scene. Tap to move ahead. */}
        {/* Tapping the picture moves ahead; keyboard and screen-reader users have the Skip and Start buttons. */}
        <div
          onClick={advance}
          role="img"
          aria-label={sceneLabel}
          className="relative block aspect-[16/9] w-full cursor-pointer overflow-hidden rounded-[16px] border-4 border-[#26304d]"
        >
          <SceneArt scene={p.kind === "meeting" ? "meeting" : p.backdrop} className="absolute inset-0 h-full w-full" />

          {p.kind === "desk" && (
            <>
              <div className="absolute bottom-[3%] sprite-bob" style={{ left: leftFor(40), width: SPRITE_W }}>
                <Sprite look={p.me} pose={{ mouth: beat >= 1 ? "open" : undefined }} className="w-full" />
              </div>
              <SceneArt scene={p.backdrop} layer="desk" className="absolute inset-0 h-full w-full" />
              {beat >= 1 && (
                <div className="ping absolute flex items-center gap-[3%] rounded-md bg-white/95 px-[1.5%] py-[1%] text-[#18283f] shadow-lg" style={{ left: "52%", top: "38%", width: "26%" }}>
                  {senderLook ? <Portrait look={senderLook} size={22} className="!rounded-md !border" /> : <span className="h-5 w-5 rounded bg-[#006d73]" />}
                  <span className="min-w-0 text-[9px] leading-tight font-extrabold sm:text-[11px]">
                    {eventLabel(p.channel, self)}
                    <span className="block truncate font-bold text-[#526176]">{self ? "Reminder" : p.sender.name.split(" ")[0]}</span>
                  </span>
                </div>
              )}
            </>
          )}

          {p.kind === "meeting" && (
            <>
              <div className="absolute bottom-[3%] sprite-bob" style={{ left: leftFor(26), width: SPRITE_W }}>
                <Sprite look={p.me} className="w-full" />
              </div>
              {otherLooks.slice(0, 1).map((o) => (
                <div key={o.name} className="absolute bottom-[3%]" style={{ left: leftFor(56), width: SPRITE_W }}>
                  <Sprite look={o.look} className="w-full" />
                </div>
              ))}
              {beat >= 1 && senderLook && !self && (
                <div className="walk-in absolute bottom-[3%]" style={{ left: leftFor(98), width: SPRITE_W, ["--walk-from" as string]: "150%" }}>
                  <div className="relative">
                    <Sprite look={senderLook} pose={{ mouth: beat >= 2 ? "open" : undefined }} className="walk-a w-full" />
                    <Sprite look={senderLook} pose={{ legs: "step" }} className="walk-b absolute inset-0 w-full" />
                  </div>
                </div>
              )}
              <SceneArt scene="meeting" layer="table" className="absolute inset-0 h-full w-full" />
            </>
          )}

          {p.kind === "video" && (
            <div className="absolute inset-[6%] grid grid-cols-2 gap-[3%] rounded-xl bg-[#101828]/90 p-[3%]">
              {[
                { key: "sender", name: self ? "You" : p.sender.name.split(" ")[0], look: senderLook, speaking: beat >= 2 && !self },
                ...otherLooks.slice(0, 2).map((o) => ({ key: o.name, name: o.name.split(" ")[0], look: o.look as Look | null, speaking: false })),
                ...(self ? [] : [{ key: "me", name: "You", look: p.me as Look | null, speaking: false }]),
              ]
                .slice(0, 4)
                .map((t) => (
                  <div key={t.key} className={`relative overflow-hidden rounded-lg bg-[#22304d] ${beat >= 1 ? "fade-up" : "opacity-0"} ${t.speaking ? "speaking" : ""}`}>
                    {t.look && <Sprite look={t.look} className="absolute -bottom-[60%] left-1/2 w-[46%] -translate-x-1/2" />}
                    <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 text-[10px] font-bold">{t.name}</span>
                  </div>
                ))}
            </div>
          )}

          {beat >= 3 && high && (
            <span className="stamp-in absolute top-[6%] right-[4%] rounded-md border-[3px] border-[#ff6b6b] bg-[#0b1020]/70 px-2 py-0.5 text-xs font-black tracking-[0.18em] text-[#ff8a8a] uppercase sm:text-sm">
              High stakes
            </span>
          )}
        </div>

        {/* Dialogue box */}
        <div className={`min-h-[96px] rounded-[16px] border-4 border-[#26304d] bg-[#121a30] p-3 ${beat >= 2 ? "fade-up" : "invisible"}`}>
          <div className="flex items-start gap-3">
            {senderLook && <Portrait look={senderLook} size={44} bg="#22304d" className="!border-[#3a4766]" />}
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[#ddf3f2]">
                {self ? `${p.firstName} (you)` : p.sender.name}
                <span className="ml-2 font-bold text-[#aab6d3]">{p.sender.role}</span>
              </p>
              <p id="scene-line" className="mt-1 text-base leading-snug">
                {/* The full line is always in the DOM for screen readers; the typewriter only reveals it. */}
                <span aria-hidden={typed < line.length}>{line.slice(0, typed)}</span>
                <span className="sr-only">{typed < line.length ? line : ""}</span>
                {beat >= 2 && typed < line.length && <span className="caret" aria-hidden="true">▌</span>}
              </p>
            </div>
          </div>
        </div>

        {/* Title card */}
        <div className={beat >= 3 ? "fade-up" : "invisible"} aria-hidden={beat < 3}>
          <p className="text-xs font-extrabold tracking-[0.2em] text-[#aab6d3] uppercase">{p.channel} · stakes {p.stakes.toLowerCase()}</p>
          <h1 id="scene-title" className="mt-1 text-2xl font-extrabold">{p.title}</h1>
          <p className="mt-1 text-sm text-[#aab6d3]">Your {Math.round(p.timeLimit / 60)}:00 timer starts when you tap Start.</p>
          <button ref={startRef} type="button" className="btn btn-primary mt-4 focus-visible:outline-[#ddf3f2]" disabled={p.starting || beat < 3} onClick={() => p.onStart(skipped.current)}>
            {p.starting ? "Starting…" : "Start"}
          </button>
        </div>
      </main>
      <div className="letterbox h-3 origin-bottom bg-black" aria-hidden="true" />
    </div>
  );
}
