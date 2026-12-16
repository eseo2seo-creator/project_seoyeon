"use client";

import Image from "next/image";
import { Fragment, useEffect, useReducer, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  ACTIVITIES,
  ACTIVITY_ORDER,
  ITEMS,
  LAST_MONTH,
  STAT_INFO,
  STAT_ORDER,
  TIER_INFO,
  WEEKS_PER_MONTH,
  type ActivityKey,
  type StatKey,
} from "@/lib/game/data";
import {
  createGame,
  gameReducer,
  schedule,
  tierOf,
  weeksFilled,
  type GameAction,
  type GameState,
} from "@/lib/game/engine";
import { dugongLine, ENDINGS, formatEffect, MOOD_LINES, won, type Mood } from "@/lib/game/lines";

import "./game.css";
import { PRELOAD, Scene, type LookKey } from "./scene";

type Dispatch = (action: GameAction) => void;

export function EngineerMaker() {
  const [state, dispatch] = useReducer(gameReducer, undefined, createGame);

  useEffect(() => {
    for (const src of PRELOAD) new window.Image().src = src;
  }, []);

  return (
    <div className="em-page em">
      <div className="game" data-screen={state.screen}>
        <Banner />
        {state.screen === "title" && <TitleScreen state={state} dispatch={dispatch} />}
        {state.screen === "play" && <PlayScreen state={state} dispatch={dispatch} />}
        {state.screen === "ending" && <EndingScreen state={state} dispatch={dispatch} />}
      </div>
    </div>
  );
}

function Banner() {
  return (
    <div className="fr navy nodia banner">
      <div className="sky" />
      <div className="emb">☾</div>
      <h1 className="ttl">
        <i>✦</i>엔지니어 메이커<i>✦</i>
      </h1>
    </div>
  );
}

/** `*text*` → emphasis */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*[^*]+\*)/).map((part, i) =>
        part.startsWith("*") && part.endsWith("*") ? <em key={i}>{part.slice(1, -1)}</em> : part
      )}
    </>
  );
}

function Dialogue({ state, className = "" }: { state: GameState; className?: string }) {
  const line = dugongLine(state);
  return (
    <div className={`fr cream dlg ${className}`}>
      <div className="por">
        <Image
          src={line.warn ? "/art/dugong-face-surprise.png" : "/art/dugong-face.png"}
          alt=""
          width={256}
          height={256}
          unoptimized
        />
      </div>
      <div className="body">
        <span className="who">듀공</span>
        <p className="text" role="status" data-testid="dugong-line">
          <Rich text={line.text} />
        </p>
        <span className="more" aria-hidden>
          ▼
        </span>
      </div>
    </div>
  );
}

/* ───────── title ───────── */

function TitleScreen({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  return (
    <>
      <Scene look="happy" full />
      <div className="fr cream title-card">
        <div className="logo-en">ENGINEER MAKER</div>
        <div className="logo-ko">엔지니어 메이커</div>
        <div className="logo-sub">
          신입 SW 연구원의 1년을 키워 진급에 도전하세요
          <br />약 20분 · 언제 멈춰도 괜찮아요
        </div>
        <Button variant="game" size="game" className="tile t-nv" onClick={() => dispatch({ type: "start" })}>
          <span className="ic">🌙</span>새로 시작
        </Button>
      </div>
      <Dialogue state={state} className="title-dlg" />
    </>
  );
}

/* ───────── play ───────── */

function PlayScreen({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const tier = tierOf(state.stats.hp);
  const current = state.phase === "run" ? state.results[state.results.length - 1] : undefined;
  const line = dugongLine(state);
  const wiggleKey = line.warn || state.notice.type === "payday" ? state.noticeSeq : 0;

  let look: LookKey | "bug" = tier === "normal" ? "idle" : tier;
  let mood: Mood = tier;
  let fatigue = "";
  let tag: string | undefined;
  if (state.phase === "menu" || state.phase === "shop") {
    look = "happy";
    mood = "happy";
  } else if (current) {
    const a = ACTIVITIES[current.activity];
    look = current.activity;
    tag = `${a.icon} ${a.name}`;
    if (current.activity === "rest") mood = "happy";
    else fatigue = tier === "exhausted" ? "sweat gloom" : tier === "tired" ? "sweat" : "";
  }

  return (
    <>
      <Scene look={look} fatigue={fatigue} tag={tag} wiggleKey={wiggleKey} cutKey={state.deltaSeq} />
      <Profile state={state} />
      <StatPanel state={state} />
      <div className="fr cream quote">
        <span className="flw">❀</span>
        <span data-testid="mood-line">{MOOD_LINES[mood]}</span>
      </div>
      <Dialogue state={state} />
      <ActionPanel state={state} dispatch={dispatch} />
      <WeekStrip state={state} />
    </>
  );
}

function weekLabel(state: GameState): string {
  if (state.phase === "monthEnd") return "월말";
  const current = state.phase === "run" ? state.results[state.results.length - 1] : undefined;
  if (!current) return "월급날";
  const w = current.startWeek + 1;
  return ACTIVITIES[current.activity].weeks === 2 ? `${w}–${w + 1}주` : `${w}주`;
}

function Profile({ state }: { state: GameState }) {
  return (
    <div className="fr cream profile">
      <div className="nm">
        <i>✧</i>신입 연구원
      </div>
      <div className="tag">버그와 친해지는 중인, 입사 1년차 SW 연구원.</div>
      <div className="row">
        <span data-testid="calendar">
          📅 {state.month}월 · {weekLabel(state)}
        </span>
        <span>
          💰 <b data-testid="money">{won(state.money)}</b>
        </span>
      </div>
    </div>
  );
}

const isGood = (k: StatKey, v: number) => (k === "st" ? v < 0 : v > 0);

function StatPanel({ state }: { state: GameState }) {
  const tier = tierOf(state.stats.hp);
  const { label, rate } = TIER_INFO[tier];
  return (
    <div className="fr cream stats">
      {STAT_ORDER.map((k) => {
        const info = STAT_INFO[k];
        const d = state.lastDelta[k];
        return (
          <div className="stat" key={k} data-stat={k}>
            <span className="ic">{info.icon}</span>
            <span className="lbl">{info.name}</span>
            <span className="bar">
              <i
                style={{
                  width: `${state.stats[k]}%`,
                  background: `linear-gradient(90deg, ${info.color}, ${info.colorHi})`,
                }}
              />
            </span>
            <span className="val">{state.stats[k]}</span>
            {d ? (
              <span key={state.deltaSeq} className={`delta ${isGood(k, d) ? "up" : "down"}`}>
                {d > 0 ? "+" : ""}
                {d}
              </span>
            ) : null}
          </div>
        );
      })}
      <div className="cond">
        <span>컨디션</span>
        <b className={tier} data-testid="condition">
          {label} · 효율 {rate * 100}%
        </b>
      </div>
    </div>
  );
}

function Panel({
  title,
  tools,
  columns = "1fr",
  rows = "1fr",
  children,
}: {
  title: string;
  tools?: ReactNode;
  columns?: string;
  rows?: string;
  children: ReactNode;
}) {
  return (
    <div className="fr cream act">
      <div className="hd">
        <span>{title}</span>
        {tools && <span className="tools">{tools}</span>}
      </div>
      <div className="act-grid" style={{ gridTemplateColumns: columns, gridTemplateRows: rows }}>
        {children}
      </div>
    </div>
  );
}

function Tile({
  tone = "",
  icon,
  label,
  small,
  disabled = false,
  row = false,
  onClick,
}: {
  tone?: string;
  icon: string;
  label: string;
  small?: string;
  disabled?: boolean;
  /** icon beside the text, for short tiles */
  row?: boolean;
  onClick: () => void;
}) {
  // aria-disabled (not disabled) so a press still reaches the dugong's warning
  return (
    <Button
      variant="game"
      size="game"
      className={`tile ${tone} ${row ? "row" : ""}`}
      aria-disabled={disabled}
      onClick={onClick}
    >
      <span className="ic">{icon}</span>
      <span className="txt">
        {label}
        {small && <small>{small}</small>}
      </span>
    </Button>
  );
}

function SmallButton({
  gold = false,
  disabled = false,
  onClick,
  children,
}: {
  gold?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="game"
      size="game"
      className={`btn ${gold ? "gold" : ""} sm`}
      aria-disabled={disabled}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function BigButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="game" size="game" className="btn gold" onClick={onClick}>
      {children}
    </Button>
  );
}

const TONE: Record<ActivityKey, string> = { code: "t-nv", bug: "t-lv", meet: "", team: "t-lv", rest: "" };

function ActionPanel({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const left = WEEKS_PER_MONTH - weeksFilled(state.slots);

  switch (state.phase) {
    case "menu":
      return (
        <Panel title={`${state.month}월, 무엇부터 할까요?`} columns="1fr 1fr" rows={state.payday ? "auto 1fr" : "1fr"}>
          {state.payday && (
            <div className="money-line" data-testid="payday">
              <span>
                월급 <span className="up">+300만</span>
              </span>
              <span>
                생활비 <span className="down">−150만</span>
              </span>
              <span>
                보유금 {won(state.payday.before)} → {won(state.payday.after)}
              </span>
            </div>
          )}
          <Tile tone="t-nv" icon="📅" label="일정 짜기" small="4주를 채워요" onClick={() => dispatch({ type: "openPlan" })} />
          <Tile
            tone="t-lv"
            icon="🛍️"
            label="쇼핑하기"
            small={state.shopOpen ? "월급날에만 열려요" : "이번 달은 끝났어요"}
            disabled={!state.shopOpen}
            onClick={() => dispatch({ type: "openShop" })}
          />
        </Panel>
      );

    case "shop":
      return (
        <Panel
          title={`월급날 쇼핑 · 보유금 ${won(state.money)}`}
          tools={<SmallButton onClick={() => dispatch({ type: "closeShop" })}>쇼핑 마치기</SmallButton>}
          columns="repeat(3, 1fr)"
          rows="1fr 1fr"
        >
          {ITEMS.map((it) => (
            <Tile
              key={it.id}
              row
              icon={it.icon}
              label={`${it.name}${state.owned[it.id] ? ` ×${state.owned[it.id]}` : ""}`}
              small={`${won(it.price)} · ${formatEffect(it.effect)}`}
              disabled={state.money < it.price}
              onClick={() => dispatch({ type: "buy", item: it.id })}
            />
          ))}
        </Panel>
      );

    case "plan":
      return (
        <Panel
          title={left ? `이번 달 일정을 골라요 · ${left}주 남음` : "4주를 다 채웠어요!"}
          tools={
            <>
              <SmallButton disabled={!state.slots.length} onClick={() => dispatch({ type: "removeLast" })}>
                하나 지우기
              </SmallButton>
              <SmallButton gold disabled={left !== 0} onClick={() => dispatch({ type: "run" })}>
                시작 ▶
              </SmallButton>
            </>
          }
          columns="repeat(5, 1fr)"
        >
          {ACTIVITY_ORDER.map((k) => {
            const a = ACTIVITIES[k];
            return (
              <Tile
                key={k}
                tone={TONE[k]}
                icon={a.icon}
                label={a.name}
                small={`${a.weeks}주 · ${formatEffect(a.gain) || formatEffect(a.cost)}`}
                disabled={left === 0 || a.weeks > left}
                onClick={() => dispatch({ type: "addActivity", activity: k })}
              />
            );
          })}
        </Panel>
      );

    case "run": {
      const r = state.results[state.results.length - 1];
      const a = ACTIVITIES[r.activity];
      const last = state.results.length === state.slots.length;
      const changes = (Object.entries(r.delta) as [StatKey, number][]).filter(([, v]) => v !== 0);
      return (
        <Panel
          title={`${state.month}월 ${weekLabel(state)} · ${a.icon} ${a.name}`}
          tools={last ? undefined : <SmallButton onClick={() => dispatch({ type: "skipRest" })}>남은 주 건너뛰기</SmallButton>}
        >
          <div className="result" data-testid="week-result">
            <div className="note">
              {a.weeks}주 동안 {a.verb}
            </div>
            <div className="chips">
              {changes.map(([k, v]) => (
                <span key={k} className={`chip ${isGood(k, v) ? "up" : "down"}`}>
                  {STAT_INFO[k].name} {v > 0 ? "+" : ""}
                  {v}
                </span>
              ))}
            </div>
            {r.rate < 1 && Object.keys(a.gain).length > 0 && (
              <div className="note" data-testid="efficiency">
                {TIER_INFO[r.tier].label} 상태라 업무 효율 {r.rate * 100}%로 일했어요
              </div>
            )}
            <BigButton onClick={() => dispatch({ type: "nextWeek" })}>{last ? "이번 달 마무리 ▶" : "다음 주 ▶"}</BigButton>
          </div>
        </Panel>
      );
    }

    case "monthEnd": {
      const final = state.month === LAST_MONTH;
      return (
        <Panel title={final ? "1년이 끝났어요" : `${state.month}월 마무리`}>
          <div className="result">
            <div className="note">
              {final ? "이제 진급 평가만 남았어요." : `다음 달 월급날에 ${won(150)}이 더 들어와요.`}
            </div>
            <BigButton onClick={() => dispatch({ type: final ? "evaluate" : "nextMonth" })}>
              {final ? "진급 평가 받기 ▶" : `${state.month + 1}월로 ▶`}
            </BigButton>
          </div>
        </Panel>
      );
    }
  }
}

function WeekStrip({ state }: { state: GameState }) {
  const cells: (ActivityKey | "cont" | undefined)[] = [];
  for (const k of state.slots) {
    cells.push(k);
    if (ACTIVITIES[k].weeks === 2) cells.push("cont");
  }
  const plan = schedule(state.slots);
  const current = state.phase === "run" ? plan[state.results.length - 1] : undefined;
  const done = state.phase === "monthEnd" ? WEEKS_PER_MONTH : (current?.startWeek ?? 0);

  return (
    <div className="fr navy nodia strip" data-testid="week-strip">
      {Array.from({ length: WEEKS_PER_MONTH }, (_, i) => {
        const c = cells[i];
        const running =
          current && i >= current.startWeek && i < current.startWeek + ACTIVITIES[current.activity].weeks;
        const status = i < done ? "done" : running ? "now" : c ? "set" : "";
        const label = !c
          ? `${i + 1}주 · 비어 있음`
          : c === "cont"
            ? `${i + 1}주 · ☕ 휴식`
            : `${i + 1}주 · ${ACTIVITIES[c].icon} ${ACTIVITIES[c].name}`;
        return (
          <Fragment key={i}>
            {i > 0 && <span className="star">✦</span>}
            <span className={`wk ${status}`}>
              <span className="moon" />
              {label}
            </span>
          </Fragment>
        );
      })}
    </div>
  );
}

/* ───────── ending ───────── */

const ENDING_LOOK = { success: "happy", stuck: "tired", burnout: "exhausted" } as const;

function EndingScreen({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const j = state.ending!;
  const e = ENDINGS[j.ending];
  return (
    <>
      <Scene look={ENDING_LOOK[j.ending]} full ending />
      <div className="fr cream cert" data-testid="ending">
        <div className={`seal ${e.promoted ? "ok" : "ng"}`}>{e.promoted ? "진급" : "보류"}</div>
        <div className="kick">1년 후 · 진급 평가 결과</div>
        <h2 className="nm">{e.name}</h2>
        <div className="score">
          <span>개발 역량 (기술력 + 문제해결력)</span>
          <span>{j.dev} / 40</span>
          <span>조직 역량 (소통력 + 협업력)</span>
          <span>{j.org} / 30</span>
          <span className="tot">진급 점수</span>
          <span className="tot">{j.total}점</span>
        </div>
        <div className="story">{e.story}</div>
        <div className="dsay">
          <Image src="/art/dugong.png" alt="" width={495} height={460} unoptimized />
          <span>{e.dugong}</span>
        </div>
        <div className="foot">
          <BigButton onClick={() => dispatch({ type: "restart" })}>처음부터 다시</BigButton>
        </div>
      </div>
    </>
  );
}
