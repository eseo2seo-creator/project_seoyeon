import {
  ACTIVITIES,
  BURNOUT_STRESS,
  EVENT_RANKS,
  EVENTS,
  FORCED_REST_PER_WEEK,
  FORCED_REST_WEEKS,
  GROWING,
  growthRate,
  ITEMS,
  ITEMS_PER_MONTH,
  LAST_MONTH,
  LIVING_COST,
  MONTH_EVENTS,
  OUTFITS,
  LEADER_SCORE,
  LEGEND_SCORE,
  PROMOTION_SCORE,
  OWN_PATH_CHARM,
  RICH_MONEY,
  SALARY,
  START_MONEY,
  START_STATS,
  TIER_INFO,
  WEEKS_PER_MONTH,
  WORK_STATS,
  type ActivityKey,
  type EndingKey,
  type EventId,
  type ItemId,
  type OutfitId,
  type StatDelta,
  type StatKey,
  type Stats,
  type Tier,
} from "./data";

export type Screen = "title" | "play" | "ending";
/** shop: picking 엘지마트(mart) or 엘지패션(closet) */
export type Phase = "menu" | "shop" | "mart" | "closet" | "plan" | "run" | "event" | "eventResult" | "monthEnd";

export interface WeekResult {
  /** "sick": forced rest after stress hit 100, replacing planned weeks */
  activity: ActivityKey | "sick";
  weeks: number;
  /** 0-based week index the activity starts on */
  startWeek: number;
  /** tier at the start of the activity */
  tier: Tier;
  rate: number;
  delta: StatDelta;
  /** money paid for the activity (negative), e.g. a rest */
  money?: number;
}

export type Notice =
  | { type: "title" }
  | { type: "payday" }
  | { type: "menu" }
  | { type: "shopClosed" }
  | { type: "insufficientFunds"; item: ItemId | OutfitId }
  | { type: "itemLimit" }
  | { type: "outfitLimit" }
  | { type: "bought"; item: ItemId }
  | { type: "outfitTried"; outfit: OutfitId }
  | { type: "outfitBought"; outfit: OutfitId }
  | { type: "outfitWorn"; outfit: OutfitId | null }
  | { type: "planOpened" }
  | { type: "added"; activity: ActivityKey; weeksLeft: number }
  | { type: "monthFull" }
  | { type: "restNeedsTwoWeeks" }
  | { type: "removed"; weeksLeft: number }
  | { type: "notFilled"; weeksLeft: number }
  | { type: "week" }
  | { type: "forcedRest" }
  | { type: "event" }
  | { type: "eventResult" }
  | { type: "monthEnd" }
  | { type: "ending" };

/** promotion bonus points from the contests (설계서 10.1) */
export interface Bonus {
  hackathon: number;
  exam: number;
}

export interface Judgement {
  dev: number;
  org: number;
  hackathon: number;
  exam: number;
  total: number;
  ending: EndingKey;
}

export interface EventState {
  id: EventId;
  /** set once a choice is picked */
  choice?: number;
  /** result label, e.g. 대상 or 대성공 */
  outcome?: string;
  /** EVENT_RANKS index, for a choice that leans on a work stat */
  rank?: number;
  delta?: StatDelta;
  /** prize money won, in 만 원 */
  money?: number;
}

export interface GameState {
  screen: Screen;
  /** researcher's name, entered on the title screen */
  name: string;
  bonus: Bonus;
  month: number;
  money: number;
  stats: Stats;
  owned: Partial<Record<ItemId, number>>;
  /** this month's purchases: 엘지마트 items and whether an outfit was bought */
  bought: { items: number; outfit: boolean };
  /** outfit being worn; null is the basic outfit */
  outfit: OutfitId | null;
  /** an unbought outfit being tried on in 엘지패션 */
  fitting: OutfitId | null;
  /** outfits bought so far, in order */
  closet: OutfitId[];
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
  /** the month event being shown, until the next payday */
  event: EventState | null;
  ending: Judgement | null;
}

export type GameAction =
  | { type: "start"; name?: string }
  | { type: "openShop" }
  | { type: "closeShop" }
  | { type: "openMart" }
  | { type: "closeMart" }
  | { type: "buy"; item: ItemId }
  | { type: "openCloset" }
  | { type: "closeCloset" }
  | { type: "pickOutfit"; outfit: OutfitId | null }
  | { type: "buyOutfit" }
  | { type: "openPlan" }
  | { type: "addActivity"; activity: ActivityKey }
  | { type: "removeLast" }
  | { type: "run" }
  | { type: "nextWeek" }
  | { type: "skipRest" }
  | { type: "pickEvent"; choice: number }
  | { type: "closeEvent" }
  | { type: "evaluate" }
  | { type: "restart" };

export const DEFAULT_NAME = "신입 연구원";

export function createGame(): GameState {
  return {
    screen: "title",
    name: DEFAULT_NAME,
    bonus: { hackathon: 0, exam: 0 },
    month: 1,
    money: START_MONEY,
    stats: { ...START_STATS },
    owned: {},
    bought: { items: 0, outfit: false },
    outfit: null,
    fitting: null,
    closet: [],
    slots: [],
    shopOpen: true,
    phase: "menu",
    payday: null,
    results: [],
    lastDelta: {},
    deltaSeq: 0,
    notice: { type: "title" },
    noticeSeq: 0,
    event: null,
    ending: null,
  };
}

const clamp = (v: number) => Math.max(0, Math.min(100, v));

/** Stats as they count: earned stats plus the worn outfit's effect, clamped to 0–100. */
export function wornStats(state: GameState): Stats {
  const effect = OUTFITS.find((o) => o.id === state.outfit)?.effect;
  return effect ? addStats(state.stats, effect).stats : state.stats;
}

/** How the counted stats moved when the outfit changed, for the stat bars. */
function redressed(before: GameState, after: GameState): GameState {
  const was = wornStats(before);
  const now = wornStats(after);
  const delta: StatDelta = {};
  for (const key of Object.keys(now) as StatKey[]) if (now[key] !== was[key]) delta[key] = now[key] - was[key];
  return withDelta(after, delta);
}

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

/** Positive gains of growing stats shrink as the stat rises (rate × growth). */
function grown(stats: Stats, change: StatDelta, rate = 1): StatDelta {
  const out: StatDelta = {};
  for (const [key, value] of Object.entries(change) as [StatKey, number][]) {
    out[key] = value > 0 && GROWING.includes(key) ? Math.round(value * rate * growthRate(stats[key])) : value;
  }
  return out;
}

/** Stress gained scales with hp: ×1.3 at hp 0, ×1 at hp 50, ×0.7 at hp 100. Relief is untouched. */
function stressed(change: StatDelta, hp: number): StatDelta {
  if (!change.st || change.st <= 0) return change;
  return { ...change, st: Math.round((change.st * (650 - 3 * hp)) / 500) };
}

/** 4.1: rate from hp at the start, scales positive work-stat gains only. */
function applyActivity(stats: Stats, activity: ActivityKey, startWeek: number) {
  const a = ACTIVITIES[activity];
  const tier = tierOf(stats.hp);
  const rate = TIER_INFO[tier].rate;
  const gained = addStats(stats, grown(stats, a.gain, rate));
  const paid = addStats(gained.stats, stressed(a.cost, stats.hp));
  const result: WeekResult = {
    activity,
    weeks: a.weeks,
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

export function judge(stats: Stats, bonus: Bonus, money = 0): Judgement {
  const dev = Math.round(((stats.tech + stats.prob) / 200) * 40);
  const org = Math.round(((stats.comm + stats.collab) / 200) * 30);
  const total = dev + org + bonus.hackathon + bonus.exam;
  // which side the year leaned to, by share of each maximum
  const devSide = dev / 40 >= org / 30;
  let ending: EndingKey;
  if (money >= RICH_MONEY) ending = "rich";
  // high charm and a work stat dropped to 0: they leave for their own path
  else if (stats.charm >= OWN_PATH_CHARM && WORK_STATS.some((k) => stats[k] === 0)) ending = "ownPath";
  else if (devSide && total >= LEGEND_SCORE) ending = "legend";
  else if (!devSide && total >= LEADER_SCORE) ending = "leader";
  else ending = total >= PROMOTION_SCORE ? "success" : "stuck";
  return { dev, org, hackathon: bonus.hackathon, exam: bonus.exam, total, ending };
}

/** 0 best … 3 worst among the work stats; ties go to the better rank, best first. */
export function statRank(stats: Stats, stat: StatKey): number {
  const values = WORK_STATS.map((k) => stats[k]);
  const v = stats[stat];
  if (v >= Math.max(...values)) return 0;
  if (v <= Math.min(...values)) return 3;
  return values.filter((x) => x > v).length === 1 ? 1 : 2;
}

/** Rewards (gains of growing stats) times `rate`; hp, stress and losses stay as they are. */
function rewardsScaled(change: StatDelta, rate: number): StatDelta {
  const out: StatDelta = {};
  for (const [key, value] of Object.entries(change) as [StatKey, number][])
    out[key] = value > 0 && GROWING.includes(key) ? Math.round(value * rate) : value;
  return out;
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
      shopOpen: true,
      bought: { items: 0, outfit: false },
      lastDelta: {},
      event: null,
    },
    { type: "payday" }
  );
}

/** 0-based week the next result starts on */
function nextWeekIndex(results: WeekResult[]): number {
  const last = results[results.length - 1];
  return last ? last.startWeek + last.weeks : 0;
}

function scale(delta: StatDelta, times: number): StatDelta {
  const out: StatDelta = {};
  for (const [key, value] of Object.entries(delta) as [StatKey, number][]) out[key] = value * times;
  return out;
}

function merge(a: StatDelta, b: StatDelta): StatDelta {
  const out: StatDelta = { ...a };
  for (const [key, value] of Object.entries(b) as [StatKey, number][]) out[key] = (out[key] ?? 0) + value;
  return out;
}

/** Last month waits for the evaluation; event months show their event; others go to payday. */
function endMonth(state: GameState): GameState {
  if (state.month >= LAST_MONTH) return notify({ ...state, phase: "monthEnd" }, { type: "monthEnd" });
  const id = MONTH_EVENTS[state.month];
  if (id) return notify({ ...state, phase: "event", event: { id } }, { type: "event" });
  return payday({ ...state, month: state.month + 1 });
}

function runNext(state: GameState): GameState {
  const week = nextWeekIndex(state.results);
  // 설계서 2.4: at stress 100 the next planned weeks (up to 2) become forced rest
  if (week < WEEKS_PER_MONTH && state.stats.st >= BURNOUT_STRESS) {
    const weeks = Math.min(FORCED_REST_WEEKS, WEEKS_PER_MONTH - week);
    const tier = tierOf(state.stats.hp);
    const { stats, delta } = addStats(state.stats, scale(FORCED_REST_PER_WEEK, weeks));
    const result: WeekResult = { activity: "sick", weeks, startWeek: week, tier, rate: 1, delta };
    return notify(withDelta({ ...state, stats, results: [...state.results, result] }, delta), {
      type: "forcedRest",
    });
  }
  // planned activities overlapping a forced rest are skipped
  const next = schedule(state.slots).find((entry) => entry.startWeek >= week);
  if (!next) return endMonth(state);
  const { stats, result } = applyActivity(state.stats, next.activity, next.startWeek);
  // a rest costs money; short of it, it takes what is left
  const paid = Math.min(ACTIVITIES[next.activity].price ?? 0, state.money);
  if (paid) result.money = -paid;
  return notify(withDelta({ ...state, stats, money: state.money - paid, results: [...state.results, result] }, result.delta), {
    type: "week",
  });
}

/** Whether the running month has another week (planned or forced) to play. */
export function hasMoreWeeks(state: GameState): boolean {
  const week = nextWeekIndex(state.results);
  if (week >= WEEKS_PER_MONTH) return false;
  return state.stats.st >= BURNOUT_STRESS || schedule(state.slots).some((entry) => entry.startWeek >= week);
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  const left = WEEKS_PER_MONTH - weeksFilled(state.slots);

  switch (action.type) {
    case "start":
      return payday({ ...createGame(), name: action.name?.trim() || DEFAULT_NAME, screen: "play" });

    case "restart":
      return createGame();

    case "openShop":
      if (state.phase !== "menu") return state.shopOpen ? state : notify(state, { type: "shopClosed" });
      if (!state.shopOpen) return notify(state, { type: "shopClosed" });
      return { ...state, phase: "shop", payday: null };

    case "closeShop":
      if (state.phase !== "shop") return state;
      return notify({ ...state, phase: "menu" }, { type: "menu" });

    case "openMart":
      if (state.phase !== "shop") return state;
      return { ...state, phase: "mart" };

    case "closeMart":
      if (state.phase !== "mart") return state;
      return { ...state, phase: "shop" };

    case "buy": {
      if (!state.shopOpen || state.phase !== "mart") return notify(state, { type: "shopClosed" });
      const item = ITEMS.find((it) => it.id === action.item);
      if (!item) return state;
      if (state.bought.items >= ITEMS_PER_MONTH) return notify(state, { type: "itemLimit" });
      if (state.money < item.price) return notify(state, { type: "insufficientFunds", item: item.id });
      const { stats, delta } = addStats(state.stats, grown(state.stats, item.effect));
      return notify(
        withDelta(
          {
            ...state,
            stats,
            money: state.money - item.price,
            bought: { ...state.bought, items: state.bought.items + 1 },
            owned: { ...state.owned, [item.id]: (state.owned[item.id] ?? 0) + 1 },
          },
          delta
        ),
        { type: "bought", item: item.id }
      );
    }

    case "openCloset":
      if (state.phase !== "shop") return state;
      return { ...state, phase: "closet" };

    case "closeCloset":
      if (state.phase !== "closet") return state;
      return { ...state, phase: "shop", fitting: null };

    case "pickOutfit": {
      if (state.phase !== "closet") return state;
      const outfit = action.outfit;
      if (outfit === null || state.closet.includes(outfit))
        return notify(redressed(state, { ...state, outfit, fitting: null }), { type: "outfitWorn", outfit });
      return notify({ ...state, fitting: outfit }, { type: "outfitTried", outfit });
    }

    case "buyOutfit": {
      const outfit = state.fitting;
      if (state.phase !== "closet" || !outfit) return state;
      if (state.bought.outfit) return notify(state, { type: "outfitLimit" });
      const item = OUTFITS.find((it) => it.id === outfit)!;
      if (state.money < item.price) return notify(state, { type: "insufficientFunds", item: outfit });
      return notify(
        redressed(state, {
          ...state,
          money: state.money - item.price,
          bought: { ...state.bought, outfit: true },
          closet: [...state.closet, outfit],
          outfit,
          fitting: null,
        }),
        { type: "outfitBought", outfit }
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
      while (s.phase === "run") s = runNext(s);
      return withDelta(s, sumDeltas(s.results.slice(done)));
    }

    case "pickEvent": {
      if (state.phase !== "event" || !state.event) return state;
      const choice = EVENTS[state.event.id].choices[action.choice];
      if (!choice) return state;
      let change = choice.effect ?? {};
      let outcome: string | undefined;
      let rank: number | undefined;
      let bonus = state.bonus;
      let prize: number | undefined;
      if (choice.stat) {
        rank = statRank(wornStats(state), choice.stat);
        const { label, rate } = EVENT_RANKS[rank];
        change = rewardsScaled(change, rate);
        outcome = label;
      }
      if (choice.contest) {
        const { stat, cost, tiers } = choice.contest;
        const tier = tiers.find((t) => wornStats(state)[stat] >= t.min)!;
        change = merge(cost, tier.effect);
        outcome = tier.label;
        prize = tier.prize;
        if (state.event.id === "hackathon" || state.event.id === "exam")
          bonus = { ...bonus, [state.event.id]: tier.points };
      }
      const { stats, delta } = addStats(state.stats, stressed(change, state.stats.hp));
      return notify(
        withDelta(
          {
            ...state,
            stats,
            bonus,
            money: state.money + (prize ?? 0),
            phase: "eventResult",
            event: { ...state.event, choice: action.choice, outcome, rank, delta, money: prize },
          },
          delta
        ),
        { type: "eventResult" }
      );
    }

    case "closeEvent":
      if (state.phase !== "eventResult") return state;
      return payday({ ...state, month: state.month + 1 });

    case "evaluate":
      if (state.phase !== "monthEnd" || state.month !== LAST_MONTH) return state;
      return notify({ ...state, screen: "ending", ending: judge(wornStats(state), state.bonus, state.money) }, { type: "ending" });
  }
}

/** What `activity` would change if added next: worked from the stats left after the weeks already planned. */
export function previewActivity(state: GameState, activity: ActivityKey): StatDelta {
  let stats = state.stats;
  for (const entry of schedule(state.slots)) stats = applyActivity(stats, entry.activity, entry.startWeek).stats;
  return applyActivity(stats, activity, 0).result.delta;
}
