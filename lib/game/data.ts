// Game rules and numbers. Source of truth: 엔지니어 메이커 게임 설계서 v0.7
// (4.1 tier rates, 4.2 activity effects, 6.1 salary, 6.2 shop, 9 endings).

export type StatKey = "tech" | "prob" | "comm" | "collab" | "charm" | "hp" | "st";
export type Stats = Record<StatKey, number>;
export type StatDelta = Partial<Record<StatKey, number>>;

export type ActivityKey = "code" | "bug" | "meet" | "team" | "rest";
export type OutfitId = "cloth1" | "cloth2" | "cloth3" | "cloth4" | "cloth5";
export type ItemId = "kbd" | "laptop" | "coffee" | "headset" | "massage";

export const STAT_ORDER: StatKey[] = ["tech", "prob", "comm", "collab", "charm", "hp", "st"];

export const STAT_INFO: Record<
  StatKey,
  { name: string; icon: string; color: string; colorHi: string }
> = {
  tech: { name: "기술력", icon: "💻", color: "#7a6ad8", colorHi: "#b8acf8" },
  prob: { name: "문제해결력", icon: "💡", color: "#e0a83a", colorHi: "#ffe0a0" },
  comm: { name: "소통력", icon: "💬", color: "#5a9ad8", colorHi: "#a8d4ff" },
  collab: { name: "협업력", icon: "🤝", color: "#4aa86a", colorHi: "#a8e8b8" },
  charm: { name: "매력", icon: "🌸", color: "#d878b8", colorHi: "#ffc8ec" },
  hp: { name: "체력", icon: "💗", color: "#e06a8a", colorHi: "#ffb8c8" },
  st: { name: "스트레스", icon: "🌀", color: "#8a8aa0", colorHi: "#c8c8d8" },
};

export const START_MONEY = 100;
export const SALARY = 300;
export const LIVING_COST = 150;
export const LAST_MONTH = 12;
export const WEEKS_PER_MONTH = 4;

export const START_STATS: Stats = {
  tech: 10,
  prob: 10,
  comm: 10,
  collab: 10,
  charm: 10,
  hp: 70,
  st: 20,
};

export interface Activity {
  name: string;
  icon: string;
  weeks: 1 | 2;
  /** work stats, scaled by the hp tier rate */
  gain: StatDelta;
  /** hp, stress and the stat the activity neglects, applied as-is */
  cost: StatDelta;
  /** money it costs, in 만 원 */
  price?: number;
  verb: string;
}

export const ACTIVITY_ORDER: ActivityKey[] = ["code", "bug", "meet", "team", "rest"];

export const ACTIVITIES: Record<ActivityKey, Activity> = {
  code: {
    name: "코딩 집중",
    icon: "⌨️",
    weeks: 1,
    gain: { tech: 12, prob: 5 },
    cost: { hp: -8, st: 8, comm: -3 },
    verb: "코딩에 집중했다",
  },
  bug: {
    name: "버그 해결",
    icon: "🐛",
    weeks: 1,
    gain: { tech: 5, prob: 12 },
    cost: { hp: -10, st: 12, collab: -3 },
    verb: "버그를 붙잡고 씨름했다",
  },
  meet: {
    name: "고객사 미팅",
    icon: "🎧",
    weeks: 1,
    gain: { comm: 12, collab: 5 },
    cost: { hp: -5, st: 8, tech: -3 },
    verb: "고객사와 화상회의를 했다",
  },
  team: {
    name: "팀 프로젝트",
    icon: "📋",
    weeks: 1,
    gain: { collab: 12, comm: 5 },
    cost: { hp: -6, st: 8, prob: -3 },
    verb: "화이트보드 앞에서 팀 프로젝트를 했다",
  },
  rest: {
    name: "휴식",
    icon: "☕",
    weeks: 2,
    gain: { charm: 4 },
    cost: { hp: 20, st: -20, tech: -3 },
    price: 20,
    verb: "커피 마시고 낮잠 자며 푹 쉬었다",
  },
};

export interface Item {
  id: ItemId;
  icon: string;
  name: string;
  price: number;
  effect: StatDelta;
}

export const ITEMS: Item[] = [
  { id: "kbd", icon: "⌨️", name: "기계식 키보드", price: 30, effect: { tech: 3 } },
  { id: "laptop", icon: "💻", name: "개발용 노트북", price: 150, effect: { tech: 2, prob: 2 } },
  { id: "coffee", icon: "☕", name: "커피 머신", price: 20, effect: { st: -3, collab: 2 } },
  { id: "headset", icon: "🎧", name: "헤드셋", price: 30, effect: { comm: 3 } },
  { id: "massage", icon: "💆", name: "마사지 기계", price: 250, effect: { st: -10 } },
];

/** 엘지마트 items bought per month, across all kinds */
export const ITEMS_PER_MONTH = 3;

export interface Outfit {
  id: OutfitId;
  name: string;
  price: number;
  /** applied as-is, without the growth slowdown */
  effect: StatDelta;
}

/** 엘지패션 outfits: one a month, worn once bought. */
export const OUTFITS: Outfit[] = [
  { id: "cloth1", name: "후드티", price: 20, effect: { collab: 10 } },
  { id: "cloth2", name: "니트 스웨터", price: 40, effect: { comm: 15 } },
  { id: "cloth3", name: "체크 셔츠", price: 50, effect: { tech: 20 } },
  { id: "cloth4", name: "별자리 드레스", price: 200, effect: { charm: 50, tech: -30 } },
  { id: "cloth5", name: "데빌 원피스", price: 300, effect: { charm: 60, collab: -30 } },
];

export type Tier = "normal" | "tired" | "exhausted";

export const TIER_INFO: Record<Tier, { label: string; rate: number }> = {
  normal: { label: "정상", rate: 1 },
  tired: { label: "피곤", rate: 0.8 },
  exhausted: { label: "탈진", rate: 0.5 },
};

/** Growth slows as a stat rises, so a year cannot max everything: [from, rate]. */
export const GROWTH: [number, number][] = [[80, 0.1], [60, 0.25], [30, 0.55], [0, 1]];

export const growthRate = (value: number) => GROWTH.find(([from]) => value >= from)![1];

/** stats whose gains slow down with level (hp and stress do not) */
export const GROWING: StatKey[] = ["tech", "prob", "comm", "collab", "charm"];

export type EndingKey = "legend" | "leader" | "success" | "stuck" | "ownPath" | "rich";

/** savings at the year's end for the rich ending (a no-spend year ends at 1,900) */
export const RICH_MONEY = 1700;

/** stress at which the researcher looks tired and 듀공 suggests a rest */
export const TIRED_STRESS = 50;
/** stress at which the researcher looks sick (ice bag, thermometer) */
export const SICK_STRESS = 80;

/**
 * Promotion scores for 전설의 개발자 and 차세대 리더, set so that about 2 in 10 simulated players
 * who focus on one side reach it. Leader is lower because 조직 역량 tops out at 30, 개발 역량 at 40.
 */
export const LEGEND_SCORE = 74;
export const LEADER_SCORE = 72;
/** promotion score for 평범하지만 성공한 연구원 */
export const PROMOTION_SCORE = 65;

/** charm at which the researcher leaves for their own path, whatever the score */
export const OWN_PATH_CHARM = 70;

/* ───────── forced rest (설계서 2.4) ───────── */

/** stress at which the next two planned weeks turn into forced rest */
export const BURNOUT_STRESS = 100;
export const FORCED_REST_WEEKS = 2;
/** recovery per forced-rest week; no work rewards */
export const FORCED_REST_PER_WEEK: StatDelta = { hp: 10, st: -20 };

/* ───────── month events (설계서 8, 9) ───────── */

export type EventId = "mail" | "hackathon" | "call" | "exam";

/** A contest choice is judged on `stat`: the first tier whose `min` it meets. */
export interface Contest {
  stat: StatKey;
  /** applied whatever the result */
  cost: StatDelta;
  /** best first; the last one has min 0 */
  /** points: promotion bonus (설계서 10.1, up to 15) */
  /** prize: money won, in 만 원 */
  tiers: { min: number; label: string; points: number; effect: StatDelta; prize?: number }[];
}

export interface EventChoice {
  icon: string;
  label: string;
  effect?: StatDelta;
  /** the work stat this move leans on; its rank among the four scales the rewards */
  stat?: StatKey;
  contest?: Contest;
}

/** work stats a choice is ranked among */
export const WORK_STATS: StatKey[] = ["tech", "prob", "comm", "collab"];

/** By the leaned-on stat's rank: best, second, the rest, worst. A negative rate turns rewards into losses. */
export const EVENT_RANKS = [
  { label: "대성공", rate: 1.5 },
  { label: "성공", rate: 1 },
  { label: "아쉬움", rate: 0.5 },
  { label: "실패", rate: -1.5 },
] as const;

export interface MonthEvent {
  title: string;
  intro: string;
  choices: EventChoice[];
}

export const MONTH_EVENTS: Partial<Record<number, EventId>> = { 3: "mail", 6: "hackathon", 9: "call", 11: "exam" };

const hackathon = (stat: StatKey): Contest => ({
  stat,
  cost: { hp: -10 },
  tiers: [
    { min: 60, label: "대상", points: 15, effect: { [stat]: 10, st: -10 }, prize: 100 },
    { min: 35, label: "우수상", points: 10, effect: { [stat]: 6 }, prize: 50 },
    { min: 0, label: "참가상", points: 3, effect: { [stat]: 3, st: 5 } },
  ],
});

const exam = (stat: StatKey): Contest => ({
  stat,
  cost: { hp: -5 },
  tiers: [
    { min: 70, label: "우수", points: 15, effect: { tech: 5, prob: 5, st: -10 } },
    { min: 40, label: "합격", points: 10, effect: { tech: 3, prob: 3 } },
    { min: 0, label: "불합격", points: 0, effect: { st: 10 } },
  ],
});

export const EVENTS: Record<EventId, MonthEvent> = {
  mail: {
    title: "금요일 오후 5시 59분, 고객사 긴급 메일",
    intro: "퇴근 1분 전에 *고객사 긴급 메일*이 왔듀공! 어떻게 할까요?",
    choices: [
      { icon: "🔥", label: "오늘 안에 직접 해결", stat: "prob", effect: { prob: 10, hp: -15 } },
      { icon: "🤝", label: "팀원들과 원인 분석", stat: "collab", effect: { collab: 8, prob: 5 } },
      { icon: "📞", label: "고객사와 일정 협의", stat: "comm", effect: { comm: 8, st: -5 } },
      { icon: "🏃", label: "못 본 척 퇴근", effect: { hp: 10, st: -10, comm: -8 } },
    ],
  },
  hackathon: {
    title: "상반기 AI 해커톤",
    // 듀공 adds a tip naming the topic that suits the researcher best
    intro: "드디어 *AI 해커톤*이듀공!",
    choices: [
      { icon: "🤖", label: "AI 코드 자동화 도구", contest: hackathon("tech") },
      { icon: "🔍", label: "AI 버그 분석 시스템", contest: hackathon("prob") },
      { icon: "🫂", label: "AI 협업 플랫폼", contest: hackathon("collab") },
    ],
  },
  call: {
    title: "퇴근 직전, 팀장님 호출",
    intro: "가방을 들었는데 *팀장님이 부르셨듀공*… 어떻게 할까요?",
    choices: [
      { icon: "💪", label: "남아서 같이 해결", stat: "collab", effect: { collab: 8, hp: -10, st: 8 } },
      { icon: "📝", label: "핵심만 정리해 내일 보고", stat: "comm", effect: { comm: 6, prob: 3, st: 3 } },
      { icon: "🙏", label: "동료에게 부탁하고 퇴근", effect: { hp: 5, st: -5, collab: -6 } },
      { icon: "🙈", label: "이미 퇴근한 척", effect: { hp: 8, st: -8, comm: -6 } },
    ],
  },
  exam: {
    title: "하반기 역량인증 시험",
    intro: "*역량인증 시험* 날이듀공!",
    choices: [
      { icon: "💻", label: "개발 기초 위주 복습", contest: exam("tech") },
      { icon: "🐞", label: "버그 분석 위주 복습", contest: exam("prob") },
      { icon: "🗂️", label: "상황 판단 위주 복습", contest: exam("comm") },
    ],
  },
};
