import {
  ACTIVITIES,
  ITEMS,
  LAST_MONTH,
  LIVING_COST,
  SALARY,
  START_MONEY,
  START_STATS,
  TIER_INFO,
  WEEKS_PER_MONTH,
  type ActivityKey,
  type EndingKey,
  type ItemId,
  type StatDelta,
  type StatKey,
  type Stats,
  type Tier,
} from "./data";

export type Screen = "title" | "play" | "ending";
export type Phase = "menu" | "shop" | "plan" | "run" | "monthEnd";

export interface WeekResult {
  activity: ActivityKey;
  /** 0-based week index the activity starts on */
  startWeek: number;
  /** tier at the start of the activity */
  tier: Tier;
  rate: number;
  delta: StatDelta;
}

export type Notice =
  | { type: "title" }
  | { type: "payday" }
  | { type: "menu" }
  | { type: "shopClosed" }
  | { type: "insufficientFunds"; item: ItemId }
  | { type: "bought"; item: ItemId }
  | { type: "planOpened" }
  | { type: "added"; activity: ActivityKey; weeksLeft: number }
  | { type: "monthFull" }
  | { type: "restNeedsTwoWeeks" }
  | { type: "removed"; weeksLeft: number }
  | { type: "notFilled"; weeksLeft: number }
  | { type: "week" }
  | { type: "monthEnd" }
  | { type: "ending" };

export interface Judgement {
  dev: number;
  org: number;
  total: number;
  ending: EndingKey;
}

export interface GameState {
  screen: Screen;
  month: number;
  money: number;
  stats: Stats;
  owned: Partial<Record<ItemId, number>>;
  slots: ActivityKey[];
  shopOpen: boolean;
  phase: Phase;
  /** set on payday, cleared once the player leaves the first menu */
  payday: { before: number; after: number } | null;
  /** results applied so far in this month's run */
  results: WeekResult[];
  /** latest stat change, for the bar animation */
  lastDelta: StatDelta;
  deltaSeq: number;
  notice: Notice;
  noticeSeq: number;
  ending: Judgement | null;
}

export type GameAction =
  | { type: "start" }
  | { type: "openShop" }
  | { type: "closeShop" }
  | { type: "buy"; item: ItemId }
  | { type: "openPlan" }
  | { type: "addActivity"; activity: ActivityKey }
  | { type: "removeLast" }
  | { type: "run" }
  | { type: "nextWeek" }
  | { type: "skipRest" }
  | { type: "nextMonth" }
  | { type: "evaluate" }
  | { type: "restart" };

export function createGame(): GameState {
  return {
    screen: "title",
    month: 1,
    money: START_MONEY,
    stats: { ...START_STATS },
    owned: {},
    slots: [],
    shopOpen: true,
    phase: "menu",
    payday: null,
    results: [],
    lastDelta: {},
    deltaSeq: 0,
    notice: { type: "title" },
    noticeSeq: 0,
    ending: null,
  };
}

const clamp = (v: number) => Math.max(0, Math.min(100, v));

export function tierOf(hp: number): Tier {
  return hp >= 51 ? "normal" : hp >= 21 ? "tired" : "exhausted";
}

export function weeksFilled(slots: ActivityKey[]): number {
  return slots.reduce((n, k) => n + ACTIVITIES[k].weeks, 0);
}

/** Each slot with the 0-based week it starts on. */
export function schedule(slots: ActivityKey[]): { activity: ActivityKey; startWeek: number }[] {
  let week = 0;
  return slots.map((activity) => {
    const entry = { activity, startWeek: week };
    week += ACTIVITIES[activity].weeks;
    return entry;
  });
}

/** Add `change` to `stats`, clamped to 0–100; returns the applied delta. */
function addStats(stats: Stats, change: StatDelta): { stats: Stats; delta: StatDelta } {
  const next = { ...stats };
  const delta: StatDelta = {};
  for (const [key, value] of Object.entries(change) as [StatKey, number][]) {
    const before = next[key];
    next[key] = clamp(before + value);
    delta[key] = (delta[key] ?? 0) + next[key] - before;
  }
  return { stats: next, delta };
}

/** 4.1: rate from hp at the start, scales positive work-stat gains only. */
function applyActivity(stats: Stats, activity: ActivityKey, startWeek: number) {
  const a = ACTIVITIES[activity];
  const tier = tierOf(stats.hp);
  const rate = TIER_INFO[tier].rate;
  const scaled: StatDelta = {};
  for (const [key, value] of Object.entries(a.gain) as [StatKey, number][]) {
    scaled[key] = value > 0 ? Math.round(value * rate) : value;
  }
  const gained = addStats(stats, scaled);
  const paid = addStats(gained.stats, a.cost);
  const result: WeekResult = {
    activity,
    startWeek,
    tier,
    rate,
    delta: { ...gained.delta, ...paid.delta },
  };
  return { stats: paid.stats, result };
}

function sumDeltas(results: WeekResult[]): StatDelta {
  const total: StatDelta = {};
  for (const r of results) {
    for (const [key, value] of Object.entries(r.delta) as [StatKey, number][]) {
      total[key] = (total[key] ?? 0) + value;
    }
  }
  return total;
}

export function judge(stats: Stats): Judgement {
  const dev = Math.round(((stats.tech + stats.prob) / 200) * 40);
  const org = Math.round(((stats.comm + stats.collab) / 200) * 30);
  const total = dev + org;
  const ending: EndingKey =
    stats.hp <= 20 || stats.st >= 90 ? "burnout" : total >= 65 ? "success" : "stuck";
  return { dev, org, total, ending };
}

function notify(state: GameState, notice: Notice): GameState {
  return { ...state, notice, noticeSeq: state.noticeSeq + 1 };
}

function withDelta(state: GameState, delta: StatDelta): GameState {
  return { ...state, lastDelta: delta, deltaSeq: state.deltaSeq + 1 };
}

function payday(state: GameState): GameState {
  const before = state.money;
  const after = before + SALARY - LIVING_COST;
  return notify(
    {
      ...state,
      money: after,
      payday: { before, after },
      phase: "menu",
      slots: [],
      results: [],
      shopOpen: true,
      lastDelta: {},
    },
    { type: "payday" }
  );
}

function runNext(state: GameState): GameState {
  const plan = schedule(state.slots);
  const next = plan[state.results.length];
  if (!next) return notify({ ...state, phase: "monthEnd" }, { type: "monthEnd" });
  const { stats, result } = applyActivity(state.stats, next.activity, next.startWeek);
  return notify(withDelta({ ...state, stats, results: [...state.results, result] }, result.delta), {
    type: "week",
  });
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  const left = WEEKS_PER_MONTH - weeksFilled(state.slots);

  switch (action.type) {
    case "start":
      return payday({ ...createGame(), screen: "play" });

    case "restart":
      return createGame();

    case "openShop":
      if (state.phase !== "menu") return state.shopOpen ? state : notify(state, { type: "shopClosed" });
      if (!state.shopOpen) return notify(state, { type: "shopClosed" });
      return { ...state, phase: "shop", payday: null };

    case "closeShop":
      if (state.phase !== "shop") return state;
      return notify({ ...state, phase: "menu" }, { type: "menu" });

    case "buy": {
      if (!state.shopOpen || state.phase !== "shop") return notify(state, { type: "shopClosed" });
      const item = ITEMS.find((it) => it.id === action.item);
      if (!item) return state;
      if (state.money < item.price) return notify(state, { type: "insufficientFunds", item: item.id });
      const { stats, delta } = addStats(state.stats, item.effect);
      return notify(
        withDelta(
          {
            ...state,
            stats,
            money: state.money - item.price,
            owned: { ...state.owned, [item.id]: (state.owned[item.id] ?? 0) + 1 },
          },
          delta
        ),
        { type: "bought", item: item.id }
      );
    }

    case "openPlan":
      if (state.phase !== "menu") return state;
      return notify({ ...state, phase: "plan", payday: null }, { type: "planOpened" });

    case "addActivity": {
      if (state.phase !== "plan") return state;
      if (left === 0) return notify(state, { type: "monthFull" });
      if (ACTIVITIES[action.activity].weeks > left) return notify(state, { type: "restNeedsTwoWeeks" });
      const slots = [...state.slots, action.activity];
      return notify(
        { ...state, slots },
        { type: "added", activity: action.activity, weeksLeft: WEEKS_PER_MONTH - weeksFilled(slots) }
      );
    }

    case "removeLast": {
      if (state.phase !== "plan" || state.slots.length === 0) return state;
      const slots = state.slots.slice(0, -1);
      return notify({ ...state, slots }, { type: "removed", weeksLeft: WEEKS_PER_MONTH - weeksFilled(slots) });
    }

    case "run":
      if (state.phase !== "plan") return state;
      if (left !== 0) return notify(state, { type: "notFilled", weeksLeft: left });
      return runNext({ ...state, phase: "run", shopOpen: false, results: [] });

    case "nextWeek":
      if (state.phase !== "run") return state;
      return runNext(state);

    case "skipRest": {
      if (state.phase !== "run") return state;
      const done = state.results.length;
      let s = state;
      while (s.results.length < state.slots.length) s = runNext(s);
      return notify(withDelta({ ...s, phase: "monthEnd" }, sumDeltas(s.results.slice(done))), {
        type: "monthEnd",
      });
    }

    case "nextMonth":
      if (state.phase !== "monthEnd" || state.month >= LAST_MONTH) return state;
      return payday({ ...state, month: state.month + 1 });

    case "evaluate":
      if (state.phase !== "monthEnd" || state.month !== LAST_MONTH) return state;
      return notify({ ...state, screen: "ending", ending: judge(state.stats) }, { type: "ending" });
  }
}
