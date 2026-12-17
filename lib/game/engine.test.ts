import { describe, expect, test } from "vitest";

import type { ActivityKey, ItemId, Stats } from "./data";
import {
  createGame,
  gameReducer,
  judge,
  previewActivity,
  wornStats,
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

/** Plays a month to its end; a month event takes its first choice. */
function finishMonth(state: GameState): GameState {
  const s = apply(plan(state, ["code", "bug", "meet", "team"]), { type: "run" }, { type: "skipRest" });
  return s.phase === "event" ? apply(s, { type: "pickEvent", choice: 0 }, { type: "closeEvent" }) : s;
}

/** The month-end event of `month`, with stats set as given once it shows. */
function atEvent(month: number, stats: Partial<Stats>): GameState {
  return withStats(apply(plan(atMonth(month), ["rest", "rest"]), { type: "run" }, { type: "skipRest" }), stats);
}

/** Month `month`, payday menu, stats as given. */
function atMonth(month: number, stats: Partial<Stats> = {}): GameState {
  return withStats({ ...started(), month }, stats);
}

describe("새 게임 시작", () => {
  test("새로 시작하면 1월 월급날이고 보유금이 100만 원에서 250만 원으로 정산된다", () => {
    const s = started();

    expect(s.screen).toBe("play");
    expect(s.month).toBe(1);
    expect(s.phase).toBe("menu");
    expect(s.payday).toEqual({ before: 100, after: 250 });
    expect(s.money).toBe(250);
    expect(s.stats).toEqual({ tech: 10, prob: 10, comm: 10, collab: 10, charm: 10, hp: 70, st: 20 });
  });

  test("새로 시작할 때 입력한 이름을 쓰고, 비워 두면 신입 연구원이다", () => {
    expect(apply(createGame(), { type: "start", name: "  서연 " }).name).toBe("서연");
    expect(apply(createGame(), { type: "start", name: "   " }).name).toBe("신입 연구원");
  });
});

describe("쇼핑", () => {
  test("30만 원 기계식 키보드를 사면 보유금이 30만 원 줄고 기술력이 3 오른다", () => {
    const s = apply(started(), { type: "openShop" }, { type: "openMart" }, { type: "buy", item: "kbd" });

    expect(s.money).toBe(220);
    expect(s.stats.tech).toBe(13);
    expect(s.notice).toEqual({ type: "bought", item: "kbd" });
  });

  test.each([
    ["kbd", 30, { tech: 13 }],
    ["laptop", 150, { tech: 12, prob: 12 }],
    ["coffee", 20, { st: 17, collab: 12 }],
    ["headset", 30, { comm: 13 }],
    ["massage", 250, { st: 10 }],
  ] as const)("엘지마트 %s는 %i만 원이고 사면 능력치가 %o가 된다", (item, price, after) => {
    const s = apply({ ...started(), money: 1000 }, { type: "openShop" }, { type: "openMart" }, { type: "buy", item });

    expect(s.money).toBe(1000 - price);
    expect(s.stats).toEqual({ tech: 10, prob: 10, comm: 10, collab: 10, charm: 10, hp: 70, st: 20, ...after });
  });

  test("같은 아이템을 여러 번 살 수 있다", () => {
    const s = apply(
      started(),
      { type: "openShop" },
      { type: "openMart" },
      { type: "buy", item: "kbd" },
      { type: "buy", item: "kbd" }
    );

    expect(s.money).toBe(190);
    expect(s.stats.tech).toBe(16);
    expect(s.owned.kbd).toBe(2);
  });

  test("보유금보다 비싼 아이템은 살 수 없고 돈이 모자란다고 안내한다", () => {
    const s = apply({ ...started(), money: 10 }, { type: "openShop" }, { type: "openMart" }, { type: "buy", item: "kbd" });

    expect(s.money).toBe(10);
    expect(s.stats.tech).toBe(10);
    expect(s.notice).toEqual({ type: "insufficientFunds", item: "kbd" });
  });

  test("쇼핑 효과에는 체력 배율을 적용하지 않는다", () => {
    const s = apply(
      withStats(started(), { hp: 15 }),
      { type: "openShop" },
      { type: "openMart" },
      { type: "buy", item: "kbd" }
    );

    expect(s.stats.tech).toBe(13);
  });

  test("일정을 실행하면 그달 쇼핑은 닫히고, 다음 달 월급날에 다시 열린다", () => {
    const running = runWeek(started(), "code");
    const tried = apply(running, { type: "openShop" }, { type: "openMart" }, { type: "buy", item: "kbd" });

    expect(tried.shopOpen).toBe(false);
    expect(tried.money).toBe(running.money);
    expect(tried.notice).toEqual({ type: "shopClosed" });

    const nextMonth = finishMonth(started());
    expect(nextMonth.month).toBe(2);
    expect(nextMonth.shopOpen).toBe(true);
    expect(nextMonth.payday).toEqual({ before: 250, after: 400 });

    const bought = apply(nextMonth, { type: "openShop" }, { type: "openMart" }, { type: "buy", item: "kbd" });
    expect(bought.money).toBe(370);
  });

  test("쇼핑하기를 누르면 엘지마트와 엘지패션 중에 고르고, 매장을 나오면 다시 고르는 화면이다", () => {
    const s = apply(started(), { type: "openShop" });
    expect(s.phase).toBe("shop");

    const mart = apply(s, { type: "openMart" });
    expect(mart.phase).toBe("mart");
    expect(apply(mart, { type: "closeMart" }).phase).toBe("shop");

    const fashion = apply(s, { type: "openCloset" });
    expect(fashion.phase).toBe("closet");
    expect(apply(fashion, { type: "closeCloset" }).phase).toBe("shop");
  });

  test("엘지마트 소모품은 종류와 상관없이 한 달에 3개까지만 산다", () => {
    const mart = apply({ ...started(), money: 1000 }, { type: "openShop" }, { type: "openMart" });
    const three = apply(mart, { type: "buy", item: "kbd" }, { type: "buy", item: "coffee" }, { type: "buy", item: "kbd" });
    const fourth = apply(three, { type: "buy", item: "headset" });

    expect(fourth.money).toBe(three.money);
    expect(fourth.stats).toEqual(three.stats);
    expect(fourth.notice).toEqual({ type: "itemLimit" });

    const nextMonth = apply(finishMonth(apply(fourth, { type: "closeMart" }, { type: "closeShop" })), { type: "openShop" }, { type: "openMart" }, { type: "buy", item: "headset" });
    expect(nextMonth.owned.headset).toBe(1);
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

describe("일정 타일의 예상치", () => {
  test("지금 능력치와 체력으로 계산한다: 소통력 70·협업력 81·체력 70에서 고객사 미팅은 소통력 +3, 협업력 +1", () => {
    const s = plan(withStats(started(), { comm: 70, collab: 81 }), []);
    expect(previewActivity(s, "meet")).toEqual({ comm: 3, collab: 1, tech: -3, hp: -5, st: 7 });
  });

  test("이미 넣은 일정을 마친 뒤의 능력치와 체력으로 계산한다", () => {
    // 체력 52에서 코딩 집중 1주를 넣으면 체력 44(피곤)가 되어, 다음 코딩 집중은 효율 80%
    const s = plan(withStats(started(), { hp: 52 }), ["code"]);
    expect(previewActivity(s, "code")).toMatchObject({ tech: 10, prob: 4 });
  });

  test("예상치는 실제로 그 주에 바뀌는 값과 같다", () => {
    const s = plan(withStats(started(), { comm: 70, collab: 81 }), ["code"]);
    const expected = previewActivity(s, "meet");
    const done = apply(plan(withStats(started(), { comm: 70, collab: 81 }), ["code", "meet", "code", "code"]), { type: "run" }, { type: "nextWeek" });
    expect(done.results[1].delta).toEqual(expected);
  });
});

describe("활동 결과", () => {
  // the user asked for symmetric activities: main +12, partner +5, the opposite stat −3
  test.each([
    // stress +8 at hp 70 is ×0.88 → 7
    ["meet", { comm: 12, collab: 5, tech: -3, hp: -5, st: 7 }],
    ["team", { collab: 12, comm: 5, prob: -3, hp: -6, st: 7 }],
  ] as const)("체력 70에서 %s를 하면 주력 +12, 짝 능력치 +5, 반대쪽 −3이다", (activity, delta) => {
    const s = apply(plan(started(), [activity, "rest", "code"]), { type: "run" });
    expect(s.results[0].delta).toEqual(delta);
  });

  test("체력 70에서 코딩 집중을 하면 기술력 +12, 문제해결력 +5, 체력 −8, 스트레스 +7", () => {
    const s = runWeek(started(), "code");
    const week = s.results[0];

    expect(s.phase).toBe("run");
    expect(week.delta).toEqual({ tech: 12, prob: 5, hp: -8, st: 7, comm: -3 });
    expect(week.rate).toBe(1);
    expect(s.stats).toMatchObject({ tech: 22, prob: 15, comm: 7, hp: 62, st: 27 });
  });

  test.each([
    [100, "code", 6],
    [50, "code", 8],
    [0, "code", 10],
    [100, "bug", 8],
    [0, "bug", 16],
  ] as const)("체력 %i에서 %s를 하면 스트레스가 %i 오른다: 체력이 높을수록 덜 받는다", (hp, activity, st) => {
    const week = runWeek(withStats(started(), { hp }), activity).results[0];
    expect(week.delta.st).toBe(st);
  });

  test("스트레스가 줄어드는 효과는 체력과 상관없이 그대로다", () => {
    const week = runWeek(withStats(started(), { hp: 10, st: 50 }), "rest").results[0];
    expect(week.delta.st).toBe(-20);
  });

  test("체력 15에서 코딩 집중을 하면 효율 50%로 기술력 +6, 문제해결력 +3", () => {
    const s = runWeek(withStats(started(), { hp: 15 }), "code");
    const week = s.results[0];

    // stress +8 at hp 15 is ×1.21 → 10
    expect(week.delta).toEqual({ tech: 6, prob: 3, hp: -8, st: 10, comm: -3 });
    expect(week.tier).toBe("exhausted");
    expect(week.rate).toBe(0.5);
  });

  test("체력 40에서 코딩 집중을 하면 효율 80%로 기술력 +10, 문제해결력 +4", () => {
    const week = runWeek(withStats(started(), { hp: 40 }), "code").results[0];

    expect(week.delta).toEqual({ tech: 10, prob: 4, hp: -8, st: 8, comm: -3 });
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

  test("휴식은 보유금 20만 원이 들고, 돈이 모자라면 있는 만큼만 쓴다", () => {
    const s = runWeek(started(), "rest");
    expect(s.money).toBe(230);
    expect(s.results[0].money).toBe(-20);

    const broke = runWeek({ ...started(), money: 10 }, "rest");
    expect(broke.money).toBe(0);
    expect(broke.results[0].money).toBe(-10);
    expect(broke.results[0].delta).toMatchObject({ hp: 20, st: -20 });
  });

  test("휴식이 아닌 활동은 돈이 들지 않는다", () => {
    const s = runWeek(started(), "code");
    expect(s.money).toBe(250);
    expect(s.results[0].money).toBeUndefined();
  });

  test("휴식은 2주 한 번의 결과로 매력 +4, 기술력 −3, 체력 +20, 스트레스 −20을 적용한다", () => {
    const s = runWeek(started(), "rest");

    expect(s.results).toHaveLength(1);
    expect(s.results[0].delta).toEqual({ charm: 4, tech: -3, hp: 20, st: -20 });
    expect(s.stats).toMatchObject({ hp: 90, st: 0 });
  });

  test("능력치는 0보다 작아지거나 100보다 커지지 않는다", () => {
    const high = runWeek(withStats(started(), { tech: 100, st: 96 }), "code");
    expect(high.stats.tech).toBe(100);
    expect(high.stats.st).toBe(100);
    expect(high.results[0].delta).toMatchObject({ tech: 0, st: 4 });

    const low = runWeek(withStats(started(), { hp: 5 }), "code");
    expect(low.stats.hp).toBe(0);

    const rested = runWeek(withStats(started(), { hp: 95, st: 5 }), "rest");
    expect(rested.stats).toMatchObject({ hp: 100, st: 0 });

    const shopped = apply(
      withStats(started(), { st: 5 }),
      { type: "openShop" },
      { type: "openMart" },
      { type: "buy", item: "massage" }
    );
    expect(shopped.stats.st).toBe(0);
  });

  test("다음 주로 하나씩 넘기면 마지막 활동 뒤에 다음 달 월급날로 돌아간다", () => {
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
    expect(s.month).toBe(2);
    expect(s.phase).toBe("menu");
    expect(s.payday).toEqual({ before: 230, after: 380 }); // the rest cost 20
  });

  test("남은 주 건너뛰기는 남은 활동을 모두 순서대로 적용하고 다음 달로 넘어간다", () => {
    const s = apply(
      plan(started(), ["code", "bug", "meet", "team"]),
      { type: "run" },
      { type: "skipRest" }
    );

    expect(s.month).toBe(2);
    expect(s.phase).toBe("menu");
    expect(s.results).toHaveLength(4);
    expect(s.results[3].tier).toBe("tired");
    // worked by hand with the symmetric activities (meet: 소통 12 협업 5 기술 −3, team: 협업 12 소통 5 문제해결 −3);
    // stress by hp at each start: code 70 → 7, bug 62 → 11, meet 52 → 8, team 47 → 8
    expect(s.stats).toEqual({ tech: 24, prob: 24, comm: 23, collab: 22, charm: 10, hp: 41, st: 54 });
  });
});

describe("진급 평가와 엔딩", () => {
  const stats = (s: Partial<Stats>): Stats => ({ tech: 50, prob: 50, comm: 50, collab: 50, charm: 10, hp: 60, st: 30, ...s });

  test("매력이 70 이상이고 업무 능력치 중 하나가 0이면 점수와 상관없이 나만의 길을 찾은 연구원이다", () => {
    const top = stats({ tech: 100, prob: 100, comm: 100, collab: 100 });
    const bonus = { hackathon: 15, exam: 15 };
    expect(judge({ ...top, charm: 70, collab: 0 }, bonus).ending).toBe("ownPath");
    expect(judge({ ...top, charm: 70, tech: 0 }, bonus).ending).toBe("ownPath");
    expect(judge({ ...top, charm: 70 }, bonus).ending).not.toBe("ownPath");
    expect(judge({ ...top, charm: 69, collab: 0 }, bonus).ending).not.toBe("ownPath");
  });

  test("총점은 개발 40 + 조직 30 + 해커톤 15 + 시험 15의 100점 만점이다", () => {
    expect(judge(stats({ tech: 100, prob: 100, comm: 100, collab: 100 }), { hackathon: 15, exam: 15 })).toEqual({
      dev: 40,
      org: 30,
      hackathon: 15,
      exam: 15,
      total: 100,
      ending: "legend",
    });
  });

  test("기준 이상이고 개발 역량 비율이 더 높으면 레전드 개발자, 조직 역량이 더 높으면 리더다", () => {
    // dev 40/40 vs org 24/30
    expect(judge(stats({ tech: 100, prob: 100, comm: 80, collab: 80 }), { hackathon: 15, exam: 10 })).toMatchObject({
      total: 89,
      ending: "legend",
    });
    // dev 28/40 vs org 30/30
    expect(judge(stats({ tech: 70, prob: 70, comm: 100, collab: 100 }), { hackathon: 15, exam: 15 })).toMatchObject({
      total: 88,
      ending: "leader",
    });
  });

  // the user wants about 2 in 10 focused years to reach these; a simulated player population puts that at 74 and 72
  test("개발 쪽이 강하면 74점부터 레전드, 73점이면 평범하지만 성공한 연구원이다", () => {
    const bonus = { hackathon: 15, exam: 15 };
    // dev 32 + org 12 + 30 = 74
    expect(judge(stats({ tech: 80, prob: 80, comm: 40, collab: 40 }), bonus)).toMatchObject({ total: 74, ending: "legend" });
    // dev 32 + org 11 + 30 = 73
    expect(judge(stats({ tech: 80, prob: 80, comm: 37, collab: 37 }), bonus)).toMatchObject({ total: 73, ending: "success" });
  });

  test("조직 쪽이 강하면 72점부터 리더, 71점이면 평범하지만 성공한 연구원이다", () => {
    const bonus = { hackathon: 15, exam: 15 };
    // dev 18 + org 24 + 30 = 72
    expect(judge(stats({ tech: 45, prob: 45, comm: 80, collab: 80 }), bonus)).toMatchObject({ total: 72, ending: "leader" });
    // dev 18 + org 23 + 30 = 71
    expect(judge(stats({ tech: 45, prob: 45, comm: 77, collab: 77 }), bonus)).toMatchObject({ total: 71, ending: "success" });
  });

  test("레전드·리더 기준 아래 65점 이상이면 평범하지만 성공한 연구원, 그 아래는 만년 연구원이다", () => {
    // dev 32 + org 18 + 10 + 10 = 70
    expect(judge(stats({ tech: 80, prob: 80, comm: 60, collab: 60 }), { hackathon: 10, exam: 10 })).toMatchObject({
      total: 70,
      ending: "success",
    });
    // 40 + 21 + 3 + 0 = 64
    expect(judge(stats({ tech: 100, prob: 100, comm: 70, collab: 70 }), { hackathon: 3, exam: 0 })).toMatchObject({
      total: 64,
      ending: "stuck",
    });
  });

  test("연말에 1700만 원 이상 모았으면 다른 조건과 상관없이 투자에 성공한 부자 엔딩이다", () => {
    const top = stats({ tech: 100, prob: 100, comm: 100, collab: 0, charm: 90 });
    const bonus = { hackathon: 15, exam: 15 };
    expect(judge(top, bonus, 1700).ending).toBe("rich");
    expect(judge(top, bonus, 1699).ending).not.toBe("rich");
  });

  test("12월 보유금이 1700만 원 이상이면 부자 엔딩이고, 쇼핑으로 그 아래가 되면 아니다", () => {
    // a month's purchases, then the month played out
    const month = (s: GameState, items: ItemId[]) =>
      finishMonth(apply(s, { type: "openShop" }, { type: "openMart" }, ...items.map((item) => ({ type: "buy", item }) as const), { type: "closeMart" }, { type: "closeShop" }));
    const year = (shopping: ItemId[][]) => {
      let s = started();
      for (let m = 1; m <= 12; m++) s = month(s, shopping[m - 1] ?? []);
      return apply(s, { type: "evaluate" });
    };

    expect(year([]).ending?.ending).toBe("rich");
    const spent250 = year([["massage"]]);
    // salary 1900 + June hackathon 우수상 50 − spending
    expect(spent250.money).toBe(1700);
    expect(spent250.ending?.ending).toBe("rich");
    const spent280 = year([["massage"], ["kbd"]]);
    expect(spent280.money).toBe(1670);
    expect(spent280.ending?.ending).not.toBe("rich");
  });

  test("체력과 스트레스는 엔딩을 바꾸지 않는다", () => {
    const s = stats({ tech: 100, prob: 100, comm: 100, collab: 100, hp: 5, st: 95 });
    expect(judge(s, { hackathon: 15, exam: 15 }).ending).toBe("legend");
  });

  test("12월 월말에 진급 평가를 받으면 엔딩 화면으로 간다", () => {
    let s = started();
    for (let m = 1; m < 12; m++) s = finishMonth(s);
    expect(s.month).toBe(12);
    expect(s.phase).toBe("menu");

    s = finishMonth(s);
    expect(s.month).toBe(12);
    expect(s.phase).toBe("monthEnd");

    s = apply(s, { type: "evaluate" });
    expect(s.screen).toBe("ending");
    expect(s.ending).toEqual(judge(s.stats, s.bonus, s.money));
  });

  test("12월이 아니면 진급 평가를 받을 수 없다", () => {
    const s = apply(finishMonth(started()), { type: "evaluate" });

    expect(s.screen).toBe("play");
    expect(s.ending).toBeNull();
  });

  test("처음부터 다시 하면 시작 화면으로 돌아가고, 다시 시작하면 1월 초기 상태다", () => {
    let s = started();
    for (let m = 1; m < 12; m++) s = finishMonth(s);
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
    expect(again.stats).toEqual({ tech: 10, prob: 10, comm: 10, collab: 10, charm: 10, hp: 70, st: 20 });
  });
});

describe("옷 고르기", () => {
  function closet(): GameState {
    return apply(started(), { type: "openShop" }, { type: "openCloset" });
  }

  /** try an outfit on, then press 구매하기 */
  function buy(state: GameState, outfit: "cloth1" | "cloth2" | "cloth3" | "cloth4" | "cloth5"): GameState {
    return apply(state, { type: "pickOutfit", outfit }, { type: "buyOutfit" });
  }

  test("처음에는 기본 옷을 입고 있다", () => {
    expect(started().outfit).toBeNull();
  });

  test("쇼핑에서 새 옷을 누르면 옷 고르기가 열리고, 닫으면 쇼핑으로 돌아간다", () => {
    const s = closet();
    expect(s.phase).toBe("closet");
    expect(apply(s, { type: "closeCloset" }).phase).toBe("shop");
  });

  test("안 산 옷을 고르면 돈은 그대로 두고 입어 보기만 한다", () => {
    const s = apply(closet(), { type: "pickOutfit", outfit: "cloth4" });

    expect(s.fitting).toBe("cloth4");
    expect(s.outfit).toBeNull();
    expect(s.closet).toEqual([]);
    expect(s.money).toBe(250);
    expect(s.stats.charm).toBe(10);
  });

  test("입어 보던 옷은 구매하기를 눌러야 그 옷값에 사서 입는다", () => {
    const s = buy(closet(), "cloth1");

    expect(s.outfit).toBe("cloth1");
    expect(s.fitting).toBeNull();
    expect(s.closet).toEqual(["cloth1"]);
    expect(s.money).toBe(230);
    expect(s.notice).toEqual({ type: "outfitBought", outfit: "cloth1" });
  });

  test("입어 보기만 하고 매장을 나오면 원래 옷으로 돌아간다", () => {
    const s = apply(closet(), { type: "pickOutfit", outfit: "cloth4" }, { type: "closeCloset" });
    expect(s.fitting).toBeNull();
    expect(s.outfit).toBeNull();
  });

  test("입어 보는 옷이 없으면 구매하기는 아무것도 하지 않는다", () => {
    const s = closet();
    expect(apply(s, { type: "buyOutfit" })).toBe(s);
  });

  test.each([
    ["cloth1", 20, { collab: 60 }],
    ["cloth2", 40, { comm: 65 }],
    ["cloth3", 50, { tech: 70 }],
    ["cloth4", 200, { charm: 100, tech: 20 }],
    ["cloth5", 300, { charm: 100, collab: 20 }],
  ] as const)("%s은 %i만 원이고, 입고 있는 동안 능력치 50에 성장 둔화 없이 효과가 그대로 붙는다", (outfit, price, after) => {
    const shop = withStats({ ...closet(), money: 1000 }, { tech: 50, prob: 50, comm: 50, collab: 50, charm: 50 });
    const s = buy(shop, outfit);

    expect(s.money).toBe(1000 - price);
    expect(wornStats(s)).toMatchObject(after);
    // earned stats stay as they were; the outfit only counts while worn
    expect(s.stats).toMatchObject({ tech: 50, prob: 50, comm: 50, collab: 50, charm: 50 });
  });

  test("갈아입으면 이전 옷의 효과는 빠지고 새 옷의 효과가 붙으며, 기본 옷은 효과가 없다", () => {
    const base = { tech: 40, prob: 40, comm: 40, collab: 40, charm: 40 };
    const dressed = buy(withStats({ ...closet(), closet: ["cloth1"] }, base), "cloth3");
    expect(wornStats(dressed)).toMatchObject({ tech: 60, collab: 40 });

    const hoodie = apply(dressed, { type: "pickOutfit", outfit: "cloth1" });
    expect(wornStats(hoodie)).toMatchObject({ tech: 40, collab: 50 });
    expect(hoodie.lastDelta).toEqual({ tech: -20, collab: 10 });

    const plain = apply(hoodie, { type: "pickOutfit", outfit: null });
    expect(wornStats(plain)).toMatchObject(base);
  });

  test("능력치를 깎는 옷을 벗으면 깎였던 능력치가 그대로 돌아온다", () => {
    const dress = buy(withStats({ ...closet(), money: 1000 }, { tech: 10 }), "cloth4");
    expect(wornStats(dress).tech).toBe(0);

    const plain = apply(dress, { type: "pickOutfit", outfit: null });
    expect(wornStats(plain).tech).toBe(10);
  });

  test("해커톤 판정과 연말 엔딩은 입은 옷까지 더한 능력치로 정한다", () => {
    // two rests before the event take 기술력 −6: base 46 → 40, +20 from the check shirt → 60
    const shirt = { outfit: "cloth3" as const, closet: ["cloth3" as const] };
    const hack = apply(plan({ ...atMonth(6, { tech: 46, st: 50 }), ...shirt }, ["rest", "rest"]), { type: "run" }, { type: "skipRest" }, { type: "pickEvent", choice: 0 });
    expect(hack.event?.outcome).toBe("대상");

    // the star dress: 매력 +50 makes 70, 기술력 −30 drops to 0 → 나만의 길
    const dress = { outfit: "cloth4" as const, closet: ["cloth4" as const], money: 0 };
    const end = apply({ ...withStats(started(), { charm: 20, tech: 20 }), ...dress, month: 12, phase: "monthEnd" }, { type: "evaluate" });
    expect(end.ending?.ending).toBe("ownPath");
  });

  test("옷은 한 달에 한 벌만 사고, 다음 달에 다시 살 수 있다", () => {
    const first = buy({ ...closet(), money: 1000 }, "cloth1");
    const second = buy(first, "cloth2");

    expect(second.closet).toEqual(["cloth1"]);
    expect(second.outfit).toBe("cloth1");
    expect(second.money).toBe(first.money);
    expect(second.notice).toEqual({ type: "outfitLimit" });

    const nextMonth = buy(apply(finishMonth(apply(second, { type: "closeCloset" }, { type: "closeShop" })), { type: "openShop" }, { type: "openCloset" }), "cloth2");
    expect(nextMonth.closet).toEqual(["cloth1", "cloth2"]);
  });

  test("이미 산 옷이나 기본 옷으로 갈아입을 때는 돈이 들지 않고 한 달 한 벌 제한에도 걸리지 않는다", () => {
    const bought = buy({ ...closet(), closet: ["cloth1", "cloth2"] }, "cloth3");
    const s = apply(bought, { type: "pickOutfit", outfit: "cloth1" }, { type: "pickOutfit", outfit: null });

    expect(s.outfit).toBeNull();
    expect(s.money).toBe(bought.money);
    expect(s.stats.comm).toBe(bought.stats.comm);
    expect(s.closet).toEqual(["cloth1", "cloth2", "cloth3"]);
  });

  test("돈이 모자라면 새 옷을 살 수 없고 돈이 모자란다고 안내한다", () => {
    const s = buy({ ...closet(), money: 30 }, "cloth5");

    expect(s.outfit).toBeNull();
    expect(s.money).toBe(30);
    expect(s.notice).toEqual({ type: "insufficientFunds", item: "cloth5" });
  });

  test("입은 옷은 다음 달과 다른 일정에도 그대로 유지된다", () => {
    const dressed = apply(buy(closet(), "cloth3"), { type: "closeCloset" }, { type: "closeShop" });
    const s = finishMonth(dressed);

    expect(s.month).toBe(2);
    expect(s.outfit).toBe("cloth3");
  });

  test("다시 시작하면 기본 옷으로 돌아간다", () => {
    const s = apply(buy(closet(), "cloth3"), { type: "restart" }, { type: "start" });
    expect(s.outfit).toBeNull();
    expect(s.closet).toEqual([]);
  });
});

describe("스트레스 100 강제 휴식", () => {
  test("일정 중 스트레스가 100에 닿으면 다음 2주 일정이 취소되고 업무 보상 없이 강제 휴식한다", () => {
    let s = apply(plan(withStats(started(), { st: 95 }), ["code", "bug", "meet", "team"]), { type: "run" });
    expect(s.stats.st).toBe(100);

    s = apply(s, { type: "nextWeek" });
    const forced = s.results[1];
    expect(forced).toMatchObject({ activity: "sick", startWeek: 1, weeks: 2, delta: { hp: 20, st: -40 } });
    expect(s.stats).toMatchObject({ tech: 22, prob: 15, comm: 7, collab: 10, st: 60 });

    s = apply(s, { type: "nextWeek" });
    expect(s.results[2]).toMatchObject({ activity: "team", startWeek: 3 });

    s = apply(s, { type: "nextWeek" });
    expect(s.month).toBe(2);
  });

  test("남은 주가 1주뿐이면 그 1주만 취소하고 회복도 절반이다", () => {
    let s = apply(plan(withStats(started(), { st: 75 }), ["code", "bug", "code", "meet"]), { type: "run" });
    s = apply(s, { type: "nextWeek" }, { type: "nextWeek" });
    expect(s.stats.st).toBe(100);

    s = apply(s, { type: "nextWeek" });
    expect(s.results[3]).toMatchObject({ activity: "sick", startWeek: 3, weeks: 1, delta: { hp: 10, st: -20 } });
  });

  test("취소 범위에 걸친 2주 휴식도 함께 취소된다", () => {
    let s = apply(plan(withStats(started(), { st: 95 }), ["code", "code", "rest"]), { type: "run" });
    s = apply(s, { type: "nextWeek" }, { type: "nextWeek" });

    expect(s.results.map((r) => r.activity)).toEqual(["code", "sick"]);
    expect(s.month).toBe(2);
  });

  test("이미 스트레스 100인 채로 일정을 시작하면 첫 2주부터 강제 휴식이다", () => {
    const s = apply(plan(withStats(started(), { st: 100 }), ["code", "code", "code", "code"]), { type: "run" });
    expect(s.results[0]).toMatchObject({ activity: "sick", startWeek: 0, weeks: 2 });
  });

  test("남은 주 건너뛰기도 강제 휴식 규칙을 따른다", () => {
    const s = apply(plan(withStats(started(), { st: 95 }), ["code", "bug", "meet", "team"]), { type: "run" }, { type: "skipRest" });
    expect(s.results.map((r) => r.activity)).toEqual(["code", "sick", "team"]);
  });
});

describe("월별 이벤트", () => {
  test("이벤트가 없는 달은 한 달이 끝나면 바로 다음 달 월급날이다", () => {
    const s = finishMonth(started());
    expect(s).toMatchObject({ month: 2, phase: "menu", event: null });
  });

  test("3월이 끝나면 고객사 긴급 메일 이벤트가 나오고, 고른 선택지의 효과가 적용된 뒤 4월로 간다", () => {
    let s = atEvent(3, { tech: 30, prob: 60, comm: 20, collab: 40 });
    expect(s.phase).toBe("event");
    expect(s.event).toMatchObject({ id: "mail" });

    // 팀원들과 원인 분석 is a 협업력 move; 협업력 is the second-best stat, so ×1
    s = apply(s, { type: "pickEvent", choice: 1 });
    expect(s.phase).toBe("eventResult");
    expect(s.stats).toMatchObject({ collab: 48, prob: 65 });
    expect(s.event).toMatchObject({ id: "mail", choice: 1, outcome: "성공", delta: { collab: 8, prob: 5 } });

    s = apply(s, { type: "closeEvent" });
    expect(s).toMatchObject({ month: 4, phase: "menu", event: null });
  });

  test.each([
    // [stats, choice, outcome, delta]: 직접 해결(문제해결력), 일정 협의(소통력)
    [{ tech: 30, prob: 60, comm: 20, collab: 40, hp: 50, st: 50 }, 0, "대성공", { prob: 15, hp: -15 }],
    [{ tech: 30, prob: 60, comm: 35, collab: 40, hp: 50, st: 50 }, 2, "아쉬움", { comm: 4, st: -5 }],
    [{ tech: 30, prob: 60, comm: 20, collab: 40, hp: 50, st: 50 }, 2, "실패", { comm: -12, st: -5 }],
  ] as const)("긴급 메일에서 능력치 순위에 따라 보상이 달라진다: %o 선택 %i → %s", (stats, choice, outcome, delta) => {
    const s = apply(atEvent(3, stats), { type: "pickEvent", choice });
    expect(s.event).toMatchObject({ outcome, delta });
  });

  test("능력치와 상관없는 선택지(못 본 척 퇴근)는 효과가 그대로이고 결과 등급이 없다", () => {
    const s = apply(atEvent(3, { tech: 30, prob: 60, comm: 20, collab: 40, hp: 50, st: 50 }), { type: "pickEvent", choice: 3 });
    expect(s.event?.outcome).toBeUndefined();
    expect(s.event?.delta).toEqual({ hp: 10, st: -10, comm: -8 });
  });

  test("팀장님 호출도 능력치 순위를 따른다: 소통력이 가장 높으면 핵심 정리 보고가 대성공이다", () => {
    const s = apply(atEvent(9, { tech: 30, prob: 20, comm: 60, collab: 40 }), { type: "pickEvent", choice: 1 });
    // stress +3 at hp 100 is ×0.7 → 2
    expect(s.event).toMatchObject({ outcome: "대성공", delta: { comm: 9, prob: 5, st: 2 } });
  });

  test.each([
    [6, "hackathon"],
    [9, "call"],
    [11, "exam"],
  ])("%i월이 끝나면 %s 이벤트가 나온다", (month, id) => {
    const s = apply(plan(atMonth(month), ["rest", "rest"]), { type: "run" }, { type: "skipRest" });
    expect(s.event).toMatchObject({ id });
  });

  test("해커톤은 고른 주제의 능력치가 60 이상이면 대상, 35 이상이면 우수상, 그 아래는 참가상이다", () => {
    const at = (tech: number) =>
      apply(
        plan(atMonth(6, { tech, st: 50 }), ["rest", "rest"]),
        { type: "run" },
        { type: "skipRest" },
        { type: "pickEvent", choice: 0 }
      );

    // two rests take 기술력 −6 before the event: 66 → 60, 41 → 35, 40 → 34
    expect(at(66).event).toMatchObject({ outcome: "대상", delta: { tech: 10, hp: -10, st: -10 } });
    expect(at(41).event).toMatchObject({ outcome: "우수상", delta: { tech: 6, hp: -10 } });
    // 참가상 stress +5 at hp 100 is ×0.7 → 4
    expect(at(40).event).toMatchObject({ outcome: "참가상", delta: { tech: 3, hp: -10, st: 4 } });
  });

  test("해커톤 대상은 상금 100만 원, 우수상은 50만 원을 보유금에 더하고 참가상은 상금이 없다", () => {
    const at = (tech: number) => {
      const before = apply(plan(atMonth(6, { tech, st: 50 }), ["rest", "rest"]), { type: "run" }, { type: "skipRest" });
      const after = apply(before, { type: "pickEvent", choice: 0 });
      return { gained: after.money - before.money, prize: after.event?.money };
    };

    expect(at(66)).toEqual({ gained: 100, prize: 100 });
    expect(at(41)).toEqual({ gained: 50, prize: 50 });
    expect(at(40)).toEqual({ gained: 0, prize: undefined });
  });

  test("시험은 결과와 상관없이 상금이 없다", () => {
    const before = apply(plan(atMonth(11, { tech: 80 }), ["rest", "rest"]), { type: "run" }, { type: "skipRest" });
    const after = apply(before, { type: "pickEvent", choice: 0 });
    expect(after.event?.outcome).toBe("우수");
    expect(after.money).toBe(before.money);
  });

  test("해커톤과 시험 결과는 진급 가산점으로 남는다", () => {
    const hack = (tech: number) =>
      apply(plan(atMonth(6, { tech, st: 50 }), ["rest", "rest"]), { type: "run" }, { type: "skipRest" }, { type: "pickEvent", choice: 0 }).bonus;
    expect(hack(80)).toEqual({ hackathon: 15, exam: 0 });
    expect(hack(50)).toEqual({ hackathon: 10, exam: 0 });
    expect(hack(20)).toEqual({ hackathon: 3, exam: 0 });

    const exam = (tech: number) =>
      apply(plan(atMonth(11, { tech }), ["rest", "rest"]), { type: "run" }, { type: "skipRest" }, { type: "pickEvent", choice: 0 }).bonus.exam;
    expect([exam(80), exam(50), exam(20)]).toEqual([15, 10, 0]);
  });

  test("이벤트에서 받는 스트레스도 체력에 따라 달라진다: 시험 불합격 +10이 체력 100이면 7, 20이면 12", () => {
    const failed = (hp: number) => apply(atEvent(11, { tech: 5, hp }), { type: "pickEvent", choice: 0 }).event;
    expect(failed(100)).toMatchObject({ outcome: "불합격", delta: { st: 7 } });
    expect(failed(20)).toMatchObject({ outcome: "불합격", delta: { st: 12 } });
  });

  test("이벤트 중에는 다른 행동을 할 수 없다", () => {
    const s = apply(plan(atMonth(3), ["rest", "rest"]), { type: "run" }, { type: "skipRest" });
    expect(apply(s, { type: "closeEvent" }, { type: "openPlan" }, { type: "evaluate" }).phase).toBe("event");
  });

  test("12월이 끝나면 다음 달 대신 진급 평가를 기다린다", () => {
    const s = finishMonth(atMonth(12));
    expect(s).toMatchObject({ month: 12, phase: "monthEnd" });
  });
});

describe("능력치 성장 균형", () => {
  test.each([
    [10, 12],
    [50, 7],
    [75, 3],
    [95, 1],
  ])("기술력 %i에서 코딩 집중을 하면 기술력이 %i 오른다", (tech, gain) => {
    expect(runWeek(withStats(started(), { tech }), "code").results[0].delta.tech).toBe(gain);
  });

  test("업무 활동은 쓰지 않는 능력치를 조금씩 깎는다", () => {
    expect(runWeek(started(), "code").results[0].delta.comm).toBe(-3);
    expect(runWeek(started(), "bug").results[0].delta.collab).toBe(-3);
    expect(runWeek(started(), "meet").results[0].delta.tech).toBe(-3);
  });

  test("아이템의 능력치 효과도 높은 능력치에서는 덜 오른다", () => {
    // 기계식 키보드 +3 at 75 is ×0.25 → 1
    const s = apply(withStats(started(), { tech: 75 }), { type: "openShop" }, { type: "openMart" }, { type: "buy", item: "kbd" });
    expect(s.stats.tech).toBe(76);
  });

});
