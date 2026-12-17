import type { GameState, Phase } from "./engine";

export type Track = "main" | "shop" | "activity" | "event" | "ending";

const BY_PHASE: Record<Phase, Track> = {
  menu: "main",
  plan: "main",
  shop: "shop",
  mart: "shop",
  closet: "shop",
  run: "activity",
  event: "event",
  eventResult: "event",
  monthEnd: "ending",
};

/** The background music for what is on screen; null on the title, before sound is switched on. */
export function musicFor(state: GameState): Track | null {
  if (state.screen === "title") return null;
  if (state.screen === "ending") return "ending";
  return BY_PHASE[state.phase];
}
