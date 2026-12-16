// Game rules and numbers. Source of truth: 엔지니어 메이커 게임 설계서 v0.7
// (4.1 tier rates, 4.2 activity effects, 6.1 salary, 6.2 shop, 9 endings).

export type StatKey = "tech" | "prob" | "comm" | "collab" | "hp" | "st";
export type Stats = Record<StatKey, number>;
export type StatDelta = Partial<Record<StatKey, number>>;

export type ActivityKey = "code" | "bug" | "meet" | "team" | "rest";
export type ItemId = "kbd" | "laptop" | "coffee" | "cloth" | "massage" | "chair";

export const STAT_ORDER: StatKey[] = ["tech", "prob", "comm", "collab", "hp", "st"];

export const STAT_INFO: Record<
  StatKey,
  { name: string; icon: string; color: string; colorHi: string }
> = {
  tech: { name: "기술력", icon: "💻", color: "#7a6ad8", colorHi: "#b8acf8" },
  prob: { name: "문제해결력", icon: "💡", color: "#e0a83a", colorHi: "#ffe0a0" },
  comm: { name: "소통력", icon: "💬", color: "#5a9ad8", colorHi: "#a8d4ff" },
  collab: { name: "협업력", icon: "🤝", color: "#4aa86a", colorHi: "#a8e8b8" },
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
  hp: 70,
  st: 20,
};

export interface Activity {
  name: string;
  icon: string;
  weeks: 1 | 2;
  /** work stats, scaled by the hp tier rate */
  gain: StatDelta;
  /** hp and stress, applied as-is */
  cost: StatDelta;
  verb: string;
}

export const ACTIVITY_ORDER: ActivityKey[] = ["code", "bug", "meet", "team", "rest"];

export const ACTIVITIES: Record<ActivityKey, Activity> = {
  code: {
    name: "코딩 집중",
    icon: "⌨️",
    weeks: 1,
    gain: { tech: 12, prob: 5 },
    cost: { hp: -8, st: 8 },
    verb: "코딩에 집중했다",
  },
  bug: {
    name: "버그 해결",
    icon: "🐛",
    weeks: 1,
    gain: { tech: 5, prob: 12 },
    cost: { hp: -10, st: 12 },
    verb: "버그를 붙잡고 씨름했다",
  },
  meet: {
    name: "고객사 미팅",
    icon: "🎧",
    weeks: 1,
    gain: { prob: 3, comm: 12, collab: 3 },
    cost: { hp: -5, st: 8 },
    verb: "고객사와 화상회의를 했다",
  },
  team: {
    name: "팀 프로젝트",
    icon: "📋",
    weeks: 1,
    gain: { tech: 3, prob: 3, comm: 5, collab: 12 },
    cost: { hp: -6, st: 5 },
    verb: "화이트보드 앞에서 팀 프로젝트를 했다",
  },
  rest: {
    name: "휴식",
    icon: "☕",
    weeks: 2,
    gain: {},
    cost: { hp: 20, st: -15 },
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
  { id: "laptop", icon: "💻", name: "개발용 노트북", price: 200, effect: { tech: 8 } },
  { id: "coffee", icon: "☕", name: "커피 머신", price: 50, effect: { st: -5 } },
  { id: "cloth", icon: "👕", name: "새 옷", price: 40, effect: { comm: 3 } },
  { id: "massage", icon: "💆", name: "마사지 이용권", price: 20, effect: { hp: 8 } },
  { id: "chair", icon: "🪑", name: "게이밍 의자", price: 100, effect: { hp: 5, st: -5 } },
];

export type Tier = "normal" | "tired" | "exhausted";

export const TIER_INFO: Record<Tier, { label: string; rate: number }> = {
  normal: { label: "정상", rate: 1 },
  tired: { label: "피곤", rate: 0.8 },
  exhausted: { label: "탈진", rate: 0.5 },
};

export type EndingKey = "success" | "stuck" | "burnout";
