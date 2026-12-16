import { describe, expect, test } from "vitest";

import { createGame, gameReducer, type GameState } from "./engine";
import { dugongMood, wellbeing } from "./lines";

function menuWith(st: number, hp = 70): GameState {
  const s = gameReducer(createGame(), { type: "start" });
  return { ...s, stats: { ...s.stats, st, hp } };
}

describe("스트레스에 따른 연구원과 듀공 상태", () => {
  test.each([
    [49, "fine", "happy"],
    [50, "tired", "sad"],
    [79, "tired", "sad"],
    [80, "sick", "sick"],
    [99, "sick", "sick"],
  ] as const)("스트레스 %i이면 연구원은 %s, 듀공 얼굴은 %s", (st, state, mood) => {
    const s = menuWith(st);
    expect(wellbeing(s)).toBe(state);
    expect(dugongMood(s)).toBe(mood);
  });

  test("스트레스가 낮아도 체력이 피곤 구간이면 지친 상태, 탈진 구간이면 아픈 상태다", () => {
    expect(wellbeing(menuWith(20, 50))).toBe("tired");
    expect(wellbeing(menuWith(20, 20))).toBe("sick");
  });
});
