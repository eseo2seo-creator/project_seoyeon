// Fixed dugong lines and ending copy (placeholder until generative lines land).
// `*text*` marks emphasis; the dialogue box renders it highlighted.

import {
  ACTIVITIES,
  EVENTS,
  ITEMS,
  ITEMS_PER_MONTH,
  LAST_MONTH,
  OUTFITS,
  SICK_STRESS,
  STAT_INFO,
  TIRED_STRESS,
  type ActivityKey,
  type EndingKey,
  type OutfitId,
  type StatDelta,
  type StatKey,
  type Tier,
} from "./data";
import { tierOf, wornStats, type GameState } from "./engine";

export type Wellbeing = "fine" | "tired" | "sick";

/** How the researcher looks, by stress alone: 0–49 fine, 50–79 tired, 80+ sick. (hp shows as work efficiency.) */
export function wellbeing(state: GameState): Wellbeing {
  if (state.stats.st >= SICK_STRESS) return "sick";
  if (state.stats.st >= TIRED_STRESS) return "tired";
  return "fine";
}

export const won = (v: number) => `${v.toLocaleString("ko-KR")}만 원`;

export const outfitName = (id: OutfitId | null) =>
  id ? OUTFITS.find((o) => o.id === id)!.name : "기본 옷";

/** final consonant of the last syllable (0: none) */
function finalOf(word: string): number {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code < 11172 ? code % 28 : 0;
}

/** 으로/로: 로 after a vowel or a final ㄹ */
export function toParticle(word: string): string {
  const final = finalOf(word);
  return final === 0 || final === 8 ? "로" : "으로";
}

/** 이/가, 은/는 and the like: `withFinal` after a final consonant, else `without` */
const josa = (word: string, withFinal: string, without: string) => (finalOf(word) ? withFinal : without);

export function formatEffect(effect: StatDelta): string {
  return (Object.entries(effect) as [StatKey, number][])
    .filter(([, v]) => v !== 0)
    .map(([k, v]) => `${STAT_INFO[k].name} ${v > 0 ? "+" : ""}${v}`)
    .join(", ");
}

/** Compact form for small tiles: 💻+12 💡+5 */
export function formatEffectIcons(effect: StatDelta): string {
  return (Object.entries(effect) as [StatKey, number][])
    .filter(([, v]) => v !== 0)
    .map(([k, v]) => `${STAT_INFO[k].icon}${v > 0 ? "+" : ""}${v}`)
    .join(" ");
}

const WEEK_LINES: Record<ActivityKey, string[]> = {
  code: ["키보드 소리가 경쾌했듀공!", "오늘 커밋은 깔끔했듀공.", "리뷰어가 LGTM을 줬듀공!"],
  bug: [
    "재현 안 되는 버그가 제일 무섭듀공…",
    "드디어 원인을 찾았듀공! 전구가 반짝!",
    "로그 한 줄이 범인이었듀공.",
  ],
  meet: [
    '"마이크 꺼져 있어요"는 이번에도 나왔듀공.',
    "고객사가 만족한 눈치듀공!",
    "회의록 정리까지 완벽했듀공.",
  ],
  team: ["화이트보드가 꽉 찼듀공!", "팀 분위기가 좋아졌듀공.", "역할 분담이 착착 맞았듀공."],
  rest: ["푹 쉬었더니 얼굴이 밝아졌듀공!", "역시 휴식도 실력이듀공."],
};

export type Mood = "normal" | "happy" | Exclude<Tier, "normal">;

export const MOOD_LINES: Record<Mood, string> = {
  normal: "오늘도, 조금 더 나은 내가 되는 중이야.",
  happy: "좋아, 이 기세로 가 보자!",
  tired: "조금… 피곤한 것 같아.",
  exhausted: "머리가 하얘… 잠깐만 쉬고 싶다.",
};

/** what a week result shows: a planned activity or the forced rest */
export function activityInfo(activity: ActivityKey | "sick"): { icon: string; name: string; verb: string } {
  if (activity === "sick")
    return { icon: "🏥", name: "강제 휴식", verb: "스트레스가 한계를 넘어 쓰러졌다. 일정은 취소되고 회복에만 전념했다" };
  return ACTIVITIES[activity];
}

/** 듀공 explains an event result by the rank of the stat the choice leaned on (all stat names end in 력) */
const RANK_LINES: ((stat: string, name: string) => string)[] = [
  (stat, name) => `${name}님이 제일 잘하는 ${stat}을 살렸더니 일이 술술 풀렸듀공!`,
  (stat) => `${stat}도 꽤 자신 있는 편이라 무난하게 해결했듀공.`,
  (stat) => `${stat}이 아직 조금 부족해서 반쯤만 풀렸듀공…`,
  (stat) => `${stat}은 제일 자신 없는 분야라 잘 안 풀렸듀공 ㅠㅠ`,
];

export interface DugongLine {
  text: string;
  /** the dugong shakes and looks surprised */
  warn: boolean;
  /** the line worries about the researcher's condition; the face follows it */
  worried?: boolean;
}

/** guiding lines that pick up a rest suggestion when stress runs high */
const REST_HINT_NOTICES = new Set(["payday", "menu", "planOpened", "added", "removed"]);

/** For a contest (해커톤, 시험): point at the choice judged on the researcher's best stat, outfit included. */
function contestTip(state: GameState): string {
  const choices = EVENTS[state.event!.id].choices.filter((c) => c.contest);
  if (!choices.length) return "";
  const stats = wornStats(state);
  const best = choices.reduce((a, b) => (stats[b.contest!.stat] > stats[a.contest!.stat] ? b : a));
  const name = STAT_INFO[best.contest!.stat].name;
  return ` 💡 지금은 ${name}이 제일 높으니 *${best.label}*${josa(best.label, "이", "가")} 유리하듀공!`;
}

export function dugongLine(state: GameState): DugongLine {
  const line = noticeLine(state);
  if (state.stats.st >= TIRED_STRESS && REST_HINT_NOTICES.has(state.notice.type))
    return { ...line, worried: true, text: `${line.text} 스트레스가 많이 쌓였듀공… 이번 달엔 *휴식*을 넣어 보는 건 어때요?` };
  return line;
}

function noticeLine(state: GameState): DugongLine {
  const n = state.notice;
  const say = (text: string, warn = false): DugongLine => ({ text, warn });
  switch (n.type) {
    case "title":
      return say("어서 오세듀공! 연구원님의 1년, 제가 꼼꼼히 챙길게요.");
    case "payday":
      return say(`*${state.month}월 월급날*이듀공! ${state.name}님, 이번 달도 힘내 봐요.`);
    case "menu":
      return say("이번 달은 무엇을 할까요듀공? 일정을 시작하면 이번 달 쇼핑은 끝나요.");
    case "shopClosed":
      return say("이번 달 쇼핑은 이미 끝났듀공. 다음 월급날에 와요!", true);
    case "insufficientFunds": {
      const item = [...ITEMS, ...OUTFITS].find((it) => it.id === n.item)!;
      return say(`돈이 모자라듀공… *${item.name}*${josa(item.name, "은", "는")} ${won(item.price)}이에요.`, true);
    }
    case "itemLimit":
      return say(`엘지마트는 한 달에 *${ITEMS_PER_MONTH}개*까지만 살 수 있듀공. 다음 월급날에 또 와요!`, true);
    case "outfitLimit":
      return say("옷은 한 달에 *한 벌*만 살 수 있듀공. 이미 산 옷으로는 얼마든지 갈아입어요!", true);
    case "bought": {
      const item = ITEMS.find((it) => it.id === n.item)!;
      return say(`*${item.name}* 샀듀공! ${item.icon} ${formatEffect(item.effect)}`);
    }
    case "outfitTried": {
      const item = OUTFITS.find((it) => it.id === n.outfit)!;
      return say(`*${item.name}* 입어 봤듀공! 마음에 들면 *구매하기*를 눌러요. ${won(item.price)}이에요.`);
    }
    case "outfitBought": {
      const item = OUTFITS.find((it) => it.id === n.outfit)!;
      return say(`*${item.name}* 샀듀공! 잘 어울려요. ${formatEffect(item.effect)}`);
    }
    case "outfitWorn":
      return say(`*${outfitName(n.outfit)}*${toParticle(outfitName(n.outfit))} 갈아입었듀공.`);
    case "planOpened":
      return say("4주를 채워 주세듀공. 휴식은 연속 2주가 필요해요.");
    case "added": {
      const a = ACTIVITIES[n.activity];
      return n.weeksLeft
        ? say(`${a.icon} ${a.name} 넣었듀공. 앞으로 ${n.weeksLeft}주 남았어요.`)
        : say("4주가 다 찼듀공! *시작 ▶*을 눌러 주세요.");
    }
    case "monthFull":
      return say("4주가 다 찼듀공! 바꾸려면 하나 지우세요.", true);
    case "restNeedsTwoWeeks":
      return say("*이번 달은 1주밖에 안 남았듀공!* *휴식은 2주가 필요해요.*", true);
    case "removed":
      return say(`하나 지웠듀공. 앞으로 ${n.weeksLeft}주 남았어요.`);
    case "notFilled":
      return say(`아직 ${n.weeksLeft}주가 비어 있듀공. 4주를 다 채워 주세요!`, true);
    case "forcedRest":
      return say(`${state.name}님이 쓰러졌듀공!! 스트레스가 한계라 *일정을 취소하고 강제 휴식*이에요…`, true);
    case "event":
      return say(`${EVENTS[state.event!.id].intro}${contestTip(state)}`);
    case "eventResult": {
      const e = state.event!;
      const choice = EVENTS[e.id].choices[e.choice!];
      const outcome = e.outcome ? ` → *${e.outcome}*` : "";
      const why = choice.stat && e.rank !== undefined ? ` ${RANK_LINES[e.rank](STAT_INFO[choice.stat].name, state.name)}` : "";
      const prize = e.money ? ` 상금 *${e.money}만 원*도 받았듀공!` : "";
      // the result panel lists the stat changes
      return say(`${choice.icon} ${choice.label}${outcome}!${why}${prize}`);
    }
    case "week": {
      const r = state.results[state.results.length - 1];
      if (r.activity === "sick") return say("푹 쉬어야 해요듀공…");
      const lines = WEEK_LINES[r.activity];
      // a finished rest is good news, whatever stress is left
      if (r.activity === "rest" && tierOf(state.stats.hp) !== "exhausted") return say(lines[(state.month + r.startWeek) % lines.length]);
      if (tierOf(state.stats.hp) === "exhausted" && r.activity === "rest")
        return say("아직 체력이 바닥이듀공… 조금 더 쉬어야 해요.", true);
      if (tierOf(state.stats.hp) === "exhausted")
        return say(
          "체력이 바닥이듀공… 이대로면 일이 손에 안 잡혀요. *휴식*을 넣어 보세듀공!",
          true
        );
      if (state.stats.st >= 80) return say("스트레스가 위험 수위듀공! 쉬어 가는 것도 실력이에요.", true);
      if (state.stats.st >= TIRED_STRESS)
        return { ...say("스트레스가 꽤 쌓였듀공… 다음 달엔 *휴식*을 취해 보는 건 어때요?"), worried: true };
      return say(lines[(state.month + r.startWeek) % lines.length]);
    }
    case "monthEnd":
      return state.month === LAST_MONTH
        ? say("1년이 끝났듀공! 드디어 *연말 평가* 날이에요. 두근두근…")
        : say(`*${state.month}월*이 끝났듀공. 수고했어요, 연구원님!`);
    case "ending": {
      const name = ENDINGS[state.ending!.ending].name;
      return say(`*${name}*${josa(name, "이", "가")} 되었듀공!`);
    }
  }
}

export type DugongMood = "basic" | "happy" | "sad" | "sick" | "surprise";

const HAPPY_NOTICES = new Set(["payday", "bought", "outfitTried", "outfitBought", "outfitWorn"]);

/** How an event result went: the stat rank, or the contest tier (a prize is good, a 0-point tier is bad). */
export function eventMood(state: GameState): DugongMood {
  const e = state.event!;
  if (e.rank !== undefined) return e.rank <= 1 ? "happy" : e.rank === 3 ? "sad" : "basic";
  const contest = EVENTS[e.id].choices[e.choice!].contest;
  if (!contest) return "basic";
  const tier = contest.tiers.findIndex((t) => t.label === e.outcome);
  if (tier < contest.tiers.length - 1) return "happy";
  return contest.tiers[tier].points > 0 ? "basic" : "sad";
}

/**
 * The face follows what the dugong says: forced rest, a sudden event or a warning, an event result,
 * a line worrying about the researcher (sad or sick by condition), good news, otherwise calm.
 */
export function dugongMood(state: GameState): DugongMood {
  const current = state.phase === "run" ? state.results[state.results.length - 1] : undefined;
  if (current?.activity === "sick") return "sick";
  const line = dugongLine(state);
  if (state.phase === "event" || line.warn) return "surprise";
  if (state.phase === "eventResult") return eventMood(state);
  if (line.worried) return wellbeing(state) === "sick" ? "sick" : "sad";
  if (HAPPY_NOTICES.has(state.notice.type) || (state.notice.type === "week" && current?.activity === "rest")) return "happy";
  return "basic";
}

export const ENDINGS: Record<
  EndingKey,
  {
    name: string;
    seal: string;
    promoted: boolean;
    /** the researcher's own words, one per click after the opening line */
    lines: string[];
  }
> = {
  legend: {
    name: "전설의 개발자",
    seal: "진급",
    promoted: true,
    lines: [
      "수없이 마주한 에러와 끝없는 디버깅의 밤. 그 모든 시간이 결국 나를 여기까지 데려왔다.",
      "이제 내가 작성한 코드는 팀의 표준이 되었고, 후배들은 내 커밋 로그에서 답을 찾는다.",
      "한때는 버그 하나에 울고 웃던 내가 이제는 전설이라니! 좋아, 다음 목표는 세상을 바꿀 코드를 만드는 거야!",
    ],
  },
  leader: {
    name: "차세대 리더",
    seal: "진급",
    promoted: true,
    lines: [
      "처음엔 내 코드만 잘 짜면 되는 줄 알았다. 하지만 진짜 어려운 건 사람의 마음을 이해하는 일이었다.",
      "수많은 회의와 갈등을 지나, 이제 동료들은 중요한 순간마다 내게 의견을 묻는다.",
      "혼자 잘하는 개발자에서 함께 성장하는 리더로. 이제 나의 가장 큰 프로젝트는 바로 우리 팀이다!",
    ],
  },
  success: {
    name: "평범하지만 성공한 연구원",
    seal: "진급",
    promoted: true,
    lines: [
      "세상을 뒤집을 혁신도, 모두를 놀라게 할 업적도 없었다. 그저 매일 맡은 일을 묵묵히 해냈을 뿐....",
      "연말 평가가 끝난 날, 팀장님이 웃으며 말했다. \"그동안 고생 많았어요. 내년에도 잘 부탁해요!!\"",
      "드디어 진급이다! 화려하진 않아도 괜찮아. 오늘만큼은 나 자신에게 가장 큰 박수를 보내고 싶다.",
    ],
  },
  stuck: {
    name: "만년 연구원",
    seal: "보류",
    promoted: false,
    lines: [
      "야근도 했고, 주말에도 노트북을 열었다. 그런데 평가표에는 어째서인지 '조금 더 노력 필요'라는 문구가 남았다.",
      "동기들의 진급 소식에 씁쓸한 커피를 한 모금 마셨다. 그래도 지난 1년 동안 배운 것까지 사라지는 건 아니니까.",
      "진급은 다음 기회에! 일단 오늘은 칼퇴다. 회사가 내 인생의 전부는 아니잖아?",
    ],
  },
  ownPath: {
    name: "나만의 길을 찾은 연구원",
    seal: "새 길",
    promoted: false,
    lines: [
      "남들이 정해 놓은 성공을 향해 달려온 1년. 그런데 어느 순간, 내가 정말 원하는 삶은 다른 곳에 있다는 걸 깨달았다.",
      "마지막 출근 날, 사원증을 반납하고 회사 문을 나섰다. 이상하게도 불안함보다 설렘이 더 컸다.",
      "이제부터는 직급도 평가도 없는 나만의 시간! 조금 돌아가더라도 괜찮아. 드디어 내 인생의 주인공이 된 기분이니까!",
    ],
  },
  rich: {
    name: "투자에 성공한 부자",
    seal: "퇴사",
    promoted: false,
    lines: [
      "월급날마다 쇼핑을 참으며 차곡차곡 모은 돈. 남몰래 시작한 투자가 어느 날 믿을 수 없는 수익률을 기록했다!",
      "계좌 잔고를 세 번이나 확인한 뒤, 나는 조용히 사직서를 제출했다. 팀장님의 표정은 아마 평생 잊지 못할 것이다.",
      "이제 출근 대신 드라이브, 야근 대신 세계 여행! 주식은 상한가, 내 인생은 신고가! 안녕, 월요일 아침 회의!",
    ],
  },
};

/** The ending story: the year's result first, then the researcher's own words. */
export function endingLines(state: GameState): string[] {
  const j = state.ending!;
  const e = ENDINGS[j.ending];
  const opening =
    j.ending === "rich"
      ? `연말 평가 날, 통장을 열어 보니 *${won(state.money)}*이 모여 있었다!`
      : `연말 평가 결과, 총점 *${j.total}점*! 나는 *${e.name}*${josa(e.name, "이", "가")} 되었다.`;
  return [opening, ...e.lines];
}

/** the researcher's thought on the black screen after December */
export const YEAR_END_LINES = [
  "어느덧 1년이 지났다.",
  "버그와 씨름하고 회의에 쫓기고, 가끔은 쓰러지기도 했지만 나름 열심히 달려온 한 해였다.",
  "드디어 연말 평가 날. 앞으로 나는 어떻게 될까?",
];
