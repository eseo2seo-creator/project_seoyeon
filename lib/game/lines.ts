// Fixed dugong lines and ending copy (placeholder until generative lines land).
// `*text*` marks emphasis; the dialogue box renders it highlighted.

import {
  ACTIVITIES,
  ITEMS,
  LAST_MONTH,
  STAT_INFO,
  type ActivityKey,
  type EndingKey,
  type StatDelta,
  type StatKey,
  type Tier,
} from "./data";
import { tierOf, type GameState } from "./engine";

export const won = (v: number) => `${v.toLocaleString("ko-KR")}만 원`;

export function formatEffect(effect: StatDelta): string {
  return (Object.entries(effect) as [StatKey, number][])
    .map(([k, v]) => `${STAT_INFO[k].name} ${v > 0 ? "+" : ""}${v}`)
    .join(", ");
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

export interface DugongLine {
  text: string;
  /** the dugong shakes and looks surprised */
  warn: boolean;
}

export function dugongLine(state: GameState): DugongLine {
  const n = state.notice;
  const say = (text: string, warn = false): DugongLine => ({ text, warn });
  switch (n.type) {
    case "title":
      return say("어서 오세듀공! 연구원님의 1년, 제가 꼼꼼히 챙길게요.");
    case "payday":
      return say(`*${state.month}월 월급날*이듀공! 이번 달도 힘내 봐요.`);
    case "menu":
      return say("이번 달은 무엇을 할까요듀공? 일정을 시작하면 이번 달 쇼핑은 끝나요.");
    case "shopClosed":
      return say("이번 달 쇼핑은 이미 끝났듀공. 다음 월급날에 와요!", true);
    case "insufficientFunds": {
      const item = ITEMS.find((it) => it.id === n.item)!;
      return say(`돈이 모자라듀공… *${item.name}*은(는) ${won(item.price)}이에요.`, true);
    }
    case "bought": {
      const item = ITEMS.find((it) => it.id === n.item)!;
      return say(`*${item.name}* 샀듀공! ${item.icon} ${formatEffect(item.effect)}`);
    }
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
      return say("*이번 달은 1주밖에 안 남았듀공! 휴식은 2주가 필요해요.*", true);
    case "removed":
      return say(`하나 지웠듀공. 앞으로 ${n.weeksLeft}주 남았어요.`);
    case "notFilled":
      return say(`아직 ${n.weeksLeft}주가 비어 있듀공. 4주를 다 채워 주세요!`, true);
    case "week": {
      const r = state.results[state.results.length - 1];
      if (tierOf(state.stats.hp) === "exhausted" && r.activity === "rest")
        return say("아직 체력이 바닥이듀공… 조금 더 쉬어야 해요.", true);
      if (tierOf(state.stats.hp) === "exhausted")
        return say(
          "체력이 바닥이듀공… 이대로면 일이 손에 안 잡혀요. *휴식*을 넣어 보세듀공!",
          true
        );
      if (state.stats.st >= 80) return say("스트레스가 위험 수위듀공! 쉬어 가는 것도 실력이에요.", true);
      const lines = WEEK_LINES[r.activity];
      return say(lines[(state.month + r.startWeek) % lines.length]);
    }
    case "monthEnd":
      return state.month === LAST_MONTH
        ? say("1년이 끝났듀공! 드디어 *진급 평가* 날이에요. 두근두근…")
        : say(`*${state.month}월*이 끝났듀공. 수고했어요, 연구원님!`);
    case "ending":
      return say(ENDINGS[state.ending!.ending].dugong);
  }
}

export const ENDINGS: Record<
  EndingKey,
  { name: string; promoted: boolean; story: string; dugong: string }
> = {
  success: {
    name: "평범하지만 성공한 연구원",
    promoted: true,
    story:
      '눈에 띄는 영웅담은 없었지만, 맡은 일은 끝까지 해냈다.\n평가 면담에서 팀장님이 말했다. "1년 동안 수고 많았어요. 다음 직급에서도 잘 부탁해요."',
    dugong: "진급 축하해요듀공! 꾸준함이 최고의 무기였듀공!",
  },
  stuck: {
    name: "만년 연구원",
    promoted: false,
    story:
      "바쁘게 1년을 보냈지만 평가표의 숫자는 조금 모자랐다.\n그래도 내년 이맘때엔 다를 것이다. 아마도. 아마…",
    dugong: "괜찮아요듀공. 내년엔 일정을 조금 다르게 짜 봐요!",
  },
  burnout: {
    name: "번아웃 연구원",
    promoted: false,
    story:
      "12월 마지막 주, 모니터 앞에서 멍하니 커서만 바라봤다.\n진급 평가보다 먼저 필요한 건 긴 휴가였다.",
    dugong: "연구원님!! 정신 차리세듀공!! 일단 푹 쉬어요…",
  },
};
