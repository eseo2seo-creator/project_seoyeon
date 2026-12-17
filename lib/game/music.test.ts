import { describe, expect, test } from "vitest";

import { createGame, gameReducer, type GameAction, type GameState } from "./engine";
import { musicFor } from "./music";

const go = (s: GameState, ...a: GameAction[]) => a.reduce(gameReducer, s);
const started = () => go(createGame(), { type: "start" });

describe("장면별 배경음악", () => {
  test("시작 화면은 아직 소리를 켜기 전이라 음악이 없다", () => {
    expect(musicFor(createGame())).toBeNull();
  });

  test("메인 화면과 일정 짜기는 메인 음악이다", () => {
    expect(musicFor(started())).toBe("main");
    expect(musicFor(go(started(), { type: "openPlan" }))).toBe("main");
  });

  test("쇼핑, 엘지마트, 엘지패션은 쇼핑 음악이다", () => {
    const shop = go(started(), { type: "openShop" });
    expect(musicFor(shop)).toBe("shop");
    expect(musicFor(go(shop, { type: "openMart" }))).toBe("shop");
    expect(musicFor(go(shop, { type: "openCloset" }))).toBe("shop");
  });

  test("일정이 진행되는 동안은 활동 음악이다", () => {
    const run = go(started(), { type: "openPlan" }, ...(["code", "code", "code", "code"] as const).map((activity) => ({ type: "addActivity", activity }) as const), { type: "run" });
    expect(musicFor(run)).toBe("activity");
  });

  test("이벤트와 이벤트 결과는 이벤트 음악이다", () => {
    const s = started();
    expect(musicFor({ ...s, phase: "event", event: { id: "mail" } })).toBe("event");
    expect(musicFor({ ...s, phase: "eventResult", event: { id: "mail" } })).toBe("event");
  });

  test("12월이 끝난 연말 장면과 엔딩 화면은 엔딩 음악이다", () => {
    expect(musicFor({ ...started(), phase: "monthEnd" })).toBe("ending");
    expect(musicFor({ ...started(), screen: "ending" })).toBe("ending");
  });
});
