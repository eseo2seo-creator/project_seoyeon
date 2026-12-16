import { describe, expect, test } from "vitest";

import type { ActivityKey, Stats } from "./data";
import {
  createGame,
  gameReducer,
  judge,
  type GameAction,
  type GameState,
} from "./engine";

function apply(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

function started(): GameState {
  return apply(createGame(), { type: "start" });
}

function withStats(state: GameState, stats: Partial<Stats>): GameState {
  return { ...state, stats: { ...state.stats, ...stats } };
}

function plan(state: GameState, activities: ActivityKey[]): GameState {
  return apply(
    state,
    { type: "openPlan" },
    ...activities.map((activity) => ({ type: "addActivity", activity }) as const)
  );
}

function runWeek(state: GameState, activity: ActivityKey): GameState {
  const fill: ActivityKey[] =
    activity === "rest" ? ["rest", "code", "code"] : [activity, "code", "code", "code"];
  return apply(plan(state, fill), { type: "run" });
}

function finishMonth(state: GameState): GameState {
  return apply(plan(state, ["code", "bug", "meet", "team"]), { type: "run" }, { type: "skipRest" });
}

describe("새 게임 시작", () => {
  test("새로 시작하면 1월 월급날이고 보유금이 100만 원에서 250만 원으로 정산된다", () => {
    const s = started();

    expect(s.screen).toBe("play");
    expect(s.month).toBe(1);
    expect(s.phase).toBe("menu");
    expect(s.payday).toEqual({ before: 100, after: 250 });
    expect(s.money).toBe(250);
    expect(s.stats).toEqual({ tech: 10, prob: 10, comm: 10, collab: 10, hp: 70, st: 20 });
  });
});

describe("쇼핑", () => {
  test("30만 원 기계식 키보드를 사면 보유금이 30만 원 줄고 기술력이 3 오른다", () => {
    const s = apply(started(), { type: "openShop" }, { type: "buy", item: "kbd" });

    expect(s.money).toBe(220);
    expect(s.stats.tech).toBe(13);
    expect(s.notice).toEqual({ type: "bought", item: "kbd" });
  });

  test("같은 아이템을 여러 번 살 수 있다", () => {
    const s = apply(
      started(),
      { type: "openShop" },
      { type: "buy", item: "kbd" },
      { type: "buy", item: "kbd" }
    );

    expect(s.money).toBe(190);
    expect(s.stats.tech).toBe(16);
    expect(s.owned.kbd).toBe(2);
  });

  test("보유금보다 비싼 아이템은 살 수 없고 돈이 모자란다고 안내한다", () => {
    const s = apply({ ...started(), money: 10 }, { type: "openShop" }, { type: "buy", item: "kbd" });

    expect(s.money).toBe(10);
    expect(s.stats.tech).toBe(10);
    expect(s.notice).toEqual({ type: "insufficientFunds", item: "kbd" });
  });

  test("쇼핑 효과에는 체력 배율을 적용하지 않는다", () => {
    const s = apply(
      withStats(started(), { hp: 15 }),
      { type: "openShop" },
      { type: "buy", item: "kbd" }
    );

    expect(s.stats.tech).toBe(13);
  });

  test("일정을 실행하면 그달 쇼핑은 닫히고, 다음 달 월급날에 다시 열린다", () => {
    const running = runWeek(started(), "code");
    const tried = apply(running, { type: "openShop" }, { type: "buy", item: "kbd" });

    expect(tried.shopOpen).toBe(false);
    expect(tried.money).toBe(running.money);
    expect(tried.notice).toEqual({ type: "shopClosed" });

    const nextMonth = apply(finishMonth(started()), { type: "nextMonth" });
    expect(nextMonth.month).toBe(2);
    expect(nextMonth.shopOpen).toBe(true);
    expect(nextMonth.payday).toEqual({ before: 250, after: 400 });

    const bought = apply(nextMonth, { type: "openShop" }, { type: "buy", item: "kbd" });
    expect(bought.money).toBe(370);
  });
});

describe("일정 짜기", () => {
  test("3주를 채운 상태에서 휴식을 고르면 들어가지 않고 2주가 필요하다고 안내한다", () => {
    const s = apply(plan(started(), ["code", "code", "code"]), {
      type: "addActivity",
      activity: "rest",
    });

    expect(s.slots).toEqual(["code", "code", "code"]);
    expect(s.notice).toEqual({ type: "restNeedsTwoWeeks" });
  });

  test("4주가 다 차기 전에는 실행할 수 없다", () => {
    const s = apply(plan(started(), ["code", "code", "code"]), { type: "run" });

    expect(s.phase).toBe("plan");
    expect(s.results).toEqual([]);
    expect(s.shopOpen).toBe(true);
    expect(s.notice).toEqual({ type: "notFilled", weeksLeft: 1 });
  });

  test("4주가 찬 뒤에는 활동을 더 넣을 수 없다", () => {
    const s = apply(plan(started(), ["code", "code", "rest"]), {
      type: "addActivity",
      activity: "code",
    });

    expect(s.slots).toEqual(["code", "code", "rest"]);
    expect(s.notice).toEqual({ type: "monthFull" });
  });

  test("하나 지우기는 마지막에 넣은 활동을 빼고, 휴식은 2주가 함께 빠진다", () => {
    const s = apply(plan(started(), ["code", "code", "rest"]), { type: "removeLast" });

    expect(s.slots).toEqual(["code", "code"]);
    expect(s.notice).toEqual({ type: "removed", weeksLeft: 2 });
  });
});

describe("활동 결과", () => {
  test("체력 70에서 코딩 집중을 하면 기술력 +12, 문제해결력 +5, 체력 −8, 스트레스 +8", () => {
    const s = runWeek(started(), "code");
    const week = s.results[0];

    expect(s.phase).toBe("run");
    expect(week.delta).toEqual({ tech: 12, prob: 5, hp: -8, st: 8 });
    expect(week.rate).toBe(1);
    expect(s.stats).toMatchObject({ tech: 22, prob: 15, hp: 62, st: 28 });
  });

  test("체력 15에서 코딩 집중을 하면 효율 50%로 기술력 +6, 문제해결력 +3", () => {
    const s = runWeek(withStats(started(), { hp: 15 }), "code");
    const week = s.results[0];

    expect(week.delta).toEqual({ tech: 6, prob: 3, hp: -8, st: 8 });
    expect(week.tier).toBe("exhausted");
    expect(week.rate).toBe(0.5);
  });

  test("체력 40에서 코딩 집중을 하면 효율 80%로 기술력 +10, 문제해결력 +4", () => {
    const week = runWeek(withStats(started(), { hp: 40 }), "code").results[0];

    expect(week.delta).toEqual({ tech: 10, prob: 4, hp: -8, st: 8 });
    expect(week.tier).toBe("tired");
  });

  test.each([
    [51, "normal"],
    [50, "tired"],
    [21, "tired"],
    [20, "exhausted"],
  ] as const)("활동 시작 체력 %i은(는) %s 구간이다", (hp, tier) => {
    expect(runWeek(withStats(started(), { hp }), "code").results[0].tier).toBe(tier);
  });

  test("휴식은 2주 한 번의 결과로 체력 +20, 스트레스 −15를 적용한다", () => {
    const s = runWeek(started(), "rest");

    expect(s.results).toHaveLength(1);
    expect(s.results[0].delta).toEqual({ hp: 20, st: -15 });
    expect(s.stats).toMatchObject({ hp: 90, st: 5 });
  });

  test("능력치는 0보다 작아지거나 100보다 커지지 않는다", () => {
    const high = runWeek(withStats(started(), { tech: 98, st: 96 }), "code");
    expect(high.stats.tech).toBe(100);
    expect(high.stats.st).toBe(100);
    expect(high.results[0].delta).toMatchObject({ tech: 2, st: 4 });

    const low = runWeek(withStats(started(), { hp: 5 }), "code");
    expect(low.stats.hp).toBe(0);

    const rested = runWeek(withStats(started(), { hp: 95, st: 5 }), "rest");
    expect(rested.stats).toMatchObject({ hp: 100, st: 0 });

    const shopped = apply(
      withStats(started(), { hp: 98 }),
      { type: "openShop" },
      { type: "buy", item: "massage" }
    );
    expect(shopped.stats.hp).toBe(100);
  });

  test("다음 주로 하나씩 넘기면 마지막 활동 뒤에 월말이 된다", () => {
    let s = apply(plan(started(), ["code", "rest", "code"]), { type: "run" });
    expect(s.results).toHaveLength(1);

    s = apply(s, { type: "nextWeek" });
    expect(s.results.map((r) => [r.activity, r.startWeek])).toEqual([
      ["code", 0],
      ["rest", 1],
    ]);

    s = apply(s, { type: "nextWeek" });
    expect(s.results).toHaveLength(3);
    expect(s.phase).toBe("run");

    s = apply(s, { type: "nextWeek" });
    expect(s.phase).toBe("monthEnd");
  });

  test("남은 주 건너뛰기는 남은 활동을 모두 순서대로 적용하고 월말이 된다", () => {
    const s = apply(
      plan(started(), ["code", "bug", "meet", "team"]),
      { type: "run" },
      { type: "skipRest" }
    );

    expect(s.phase).toBe("monthEnd");
    expect(s.results).toHaveLength(4);
    expect(s.results[3].tier).toBe("tired");
    expect(s.stats).toEqual({ tech: 29, prob: 32, comm: 26, collab: 23, hp: 41, st: 53 });
  });
});

describe("진급 평가와 엔딩", () => {
  const base: Stats = { tech: 100, prob: 100, comm: 100, collab: 100, hp: 60, st: 30 };

  test("체력 20 이하이면 점수와 상관없이 번아웃 연구원이다", () => {
    expect(judge({ ...base, hp: 20 })).toEqual({ dev: 40, org: 30, total: 70, ending: "burnout" });
  });

  test("스트레스 90 이상이면 번아웃 연구원이다", () => {
    expect(judge({ ...base, st: 90 }).ending).toBe("burnout");
  });

  test("점수 65 이상이면 평범하지만 성공한 연구원이다", () => {
    expect(judge({ tech: 95, prob: 95, comm: 90, collab: 90, hp: 21, st: 89 })).toEqual({
      dev: 38,
      org: 27,
      total: 65,
      ending: "success",
    });
  });

  test("그 외에는 만년 연구원이다", () => {
    expect(judge({ tech: 90, prob: 90, comm: 90, collab: 90, hp: 60, st: 30 })).toEqual({
      dev: 36,
      org: 27,
      total: 63,
      ending: "stuck",
    });
    expect(judge({ tech: 80, prob: 70, comm: 50, collab: 40, hp: 60, st: 30 })).toMatchObject({
      dev: 30,
      org: 14,
      total: 44,
    });
  });

  test("12월 월말에 진급 평가를 받으면 엔딩 화면으로 간다", () => {
    let s = started();
    for (let m = 1; m < 12; m++) s = apply(finishMonth(s), { type: "nextMonth" });
    expect(s.month).toBe(12);

    s = apply(finishMonth(s), { type: "nextMonth" });
    expect(s.month).toBe(12);
    expect(s.phase).toBe("monthEnd");

    s = apply(s, { type: "evaluate" });
    expect(s.screen).toBe("ending");
    expect(s.ending).toEqual(judge(s.stats));
  });

  test("12월이 아니면 진급 평가를 받을 수 없다", () => {
    const s = apply(finishMonth(started()), { type: "evaluate" });

    expect(s.screen).toBe("play");
    expect(s.ending).toBeNull();
  });

  test("처음부터 다시 하면 시작 화면으로 돌아가고, 다시 시작하면 1월 초기 상태다", () => {
    let s = started();
    for (let m = 1; m < 12; m++) s = apply(finishMonth(s), { type: "nextMonth" });
    s = apply(finishMonth(s), { type: "openShop" }, { type: "evaluate" }, { type: "restart" });
    expect(s.screen).toBe("title");

    const again = apply(s, { type: "start" });
    expect(again).toMatchObject({
      month: 1,
      money: 250,
      owned: {},
      slots: [],
      shopOpen: true,
      results: [],
      ending: null,
    });
    expect(again.stats).toEqual({ tech: 10, prob: 10, comm: 10, collab: 10, hp: 70, st: 20 });
  });
});
