import { describe, expect, test } from "vitest";

import { createGame, gameReducer, type GameState } from "./engine";
import { dugongLine, dugongMood, endingLines, wellbeing } from "./lines";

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

  // the user set the bands by stress alone: 0–49 기본, 50–79 지친 얼굴, 80–99 아픈 얼굴
  test("얼굴은 스트레스로만 정하고, 체력이 낮아도 스트레스가 49 이하면 기본 얼굴이다", () => {
    expect(wellbeing(menuWith(39, 50))).toBe("fine");
    expect(wellbeing(menuWith(20, 10))).toBe("fine");
  });
});

/** `month`'s event result: two rests, then `choice` picked with stats set as given. */
function eventResult(month: number, choice: number, stats: Partial<GameState["stats"]>): GameState {
  let s: GameState = { ...gameReducer(createGame(), { type: "start" }), month };
  s = gameReducer(s, { type: "openPlan" });
  s = gameReducer(s, { type: "addActivity", activity: "rest" });
  s = gameReducer(s, { type: "addActivity", activity: "rest" });
  s = gameReducer(gameReducer(s, { type: "run" }), { type: "skipRest" });
  s = { ...s, stats: { ...s.stats, ...stats } };
  return gameReducer(s, { type: "pickEvent", choice });
}

describe("듀공 얼굴은 대사 내용을 따른다", () => {
  test("스트레스가 높아도 해커톤에서 상을 받으면 기뻐한다", () => {
    const s = eventResult(6, 0, { tech: 40, st: 90 });
    expect(s.event?.outcome).toBe("우수상");
    expect(dugongMood(s)).toBe("happy");
    expect(dugongMood(eventResult(6, 0, { tech: 70, st: 90 }))).toBe("happy");
  });

  test("해커톤 참가상은 담담하고, 시험 불합격은 시무룩하다", () => {
    expect(dugongMood(eventResult(6, 0, { tech: 10, st: 90 }))).toBe("basic");
    expect(dugongMood(eventResult(11, 0, { tech: 10, st: 10 }))).toBe("sad");
  });

  test("기대는 능력치가 없는 선택지 결과는 컨디션과 상관없이 기본 얼굴이다", () => {
    expect(dugongMood(eventResult(3, 3, { st: 90 }))).toBe("basic");
  });

  test("휴식을 마친 주에는 스트레스가 남아 있어도 기뻐한다", () => {
    let s = gameReducer({ ...gameReducer(createGame(), { type: "start" }), stats: { tech: 10, prob: 10, comm: 10, collab: 10, charm: 10, hp: 70, st: 90 } }, { type: "openPlan" });
    s = gameReducer(gameReducer(s, { type: "addActivity", activity: "rest" }), { type: "addActivity", activity: "rest" });
    s = gameReducer(s, { type: "run" });
    expect(s.stats.st).toBe(70);
    expect(dugongMood(s)).toBe("happy");
  });

  test("휴식 얘기가 없는 일정 대사에서는 체력이 낮아도 기본 얼굴이다", () => {
    let s = gameReducer(menuWith(20, 40), { type: "openPlan" });
    s = gameReducer(s, { type: "addActivity", activity: "code" });
    expect(dugongMood(s)).toBe("basic");
  });
});

describe("엔딩과 안내 대사의 조사", () => {
  const ended = (ending: "legend" | "leader" | "stuck"): GameState => ({
    ...gameReducer(createGame(), { type: "start" }),
    screen: "ending",
    notice: { type: "ending" },
    ending: { dev: 30, org: 20, hackathon: 15, exam: 15, total: 80, ending },
  });

  test("받침 없는 엔딩 이름 뒤에는 '가', 받침 있는 이름 뒤에는 '이'가 붙는다", () => {
    expect(endingLines(ended("legend"))[0]).toContain("*전설의 개발자*가 되었다");
    expect(endingLines(ended("leader"))[0]).toContain("*차세대 리더*가 되었다");
    expect(endingLines(ended("stuck"))[0]).toContain("*만년 연구원*이 되었다");
    expect(dugongLine(ended("legend")).text).toContain("*전설의 개발자*가 되었듀공");
  });

  test("돈이 모자란 아이템 이름 뒤에는 받침에 맞는 '은/는'이 하나만 붙는다", () => {
    const poor = (item: "laptop" | "chair"): GameState => ({
      ...gameReducer(createGame(), { type: "start" }),
      notice: { type: "insufficientFunds", item },
    });
    expect(dugongLine(poor("laptop")).text).toContain("*개발용 노트북*은 200만 원");
    expect(dugongLine(poor("chair")).text).toContain("*게이밍 의자*는 100만 원");
  });
});

describe("해커톤과 시험에서 듀공의 팁", () => {
  /** `month`'s event screen, with stats set as given once it shows */
  function eventOf(month: number, stats: Partial<GameState["stats"]>, outfit: GameState["outfit"] = null): GameState {
    let s: GameState = { ...gameReducer(createGame(), { type: "start" }), month };
    s = gameReducer(s, { type: "openPlan" });
    s = gameReducer(s, { type: "addActivity", activity: "rest" });
    s = gameReducer(s, { type: "addActivity", activity: "rest" });
    s = gameReducer(gameReducer(s, { type: "run" }), { type: "skipRest" });
    return { ...s, stats: { ...s.stats, ...stats }, outfit, closet: outfit ? [outfit] : [] };
  }

  test("해커톤에서는 지금 가장 높은 능력치로 승부하는 주제를 추천한다", () => {
    expect(dugongLine(eventOf(6, { tech: 50, prob: 30, collab: 20 })).text).toContain("기술력이 제일 높으니 *AI 코드 자동화 도구*");
    expect(dugongLine(eventOf(6, { tech: 20, prob: 30, collab: 50 })).text).toContain("협업력이 제일 높으니 *AI 협업 플랫폼*");
  });

  test("시험에서도 가장 높은 능력치의 복습 방향을 추천하고, 입은 옷의 효과까지 따진다", () => {
    expect(dugongLine(eventOf(11, { tech: 20, prob: 40, comm: 30 })).text).toContain("문제해결력이 제일 높으니 *버그 분석 위주 복습*");
    // the knit sweater adds 소통력 +15: 30 → 45 beats 문제해결력 40
    expect(dugongLine(eventOf(11, { tech: 20, prob: 40, comm: 30 }, "cloth2")).text).toContain("소통력이 제일 높으니 *상황 판단 위주 복습*");
  });

  test("순위로 보상이 정해지는 긴급 메일에는 승부 팁을 붙이지 않는다", () => {
    expect(dugongLine(eventOf(3, { tech: 50 })).text).not.toContain("제일 높으니");
  });
});
