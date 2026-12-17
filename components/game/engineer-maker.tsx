"use client";

import Image from "next/image";
import { Fragment, useEffect, useReducer, useState, useSyncExternalStore, type ReactNode, type MouseEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  ACTIVITIES,
  ACTIVITY_ORDER,
  BURNOUT_STRESS,
  EVENTS,
  LAST_MONTH,
  ITEMS,
  ITEMS_PER_MONTH,
  MONTH_EVENTS,
  OUTFITS,
  STAT_INFO,
  STAT_ORDER,
  TIER_INFO,
  WEEKS_PER_MONTH,
  type ActivityKey,
  type StatKey,
} from "@/lib/game/data";
import {
  createGame,
  DEFAULT_NAME,
  gameReducer,
  hasMoreWeeks,
  previewActivity,
  schedule,
  tierOf,
  wornStats,
  weeksFilled,
  type GameAction,
  type GameState,
} from "@/lib/game/engine";
import {
  activityInfo,
  dugongLine,
  dugongMood,
  toParticle,
  eventMood,
  ENDINGS,
  endingLines,
  formatEffectIcons,
  MOOD_LINES,
  outfitName,
  wellbeing,
  won,
  YEAR_END_LINES,
  type DugongMood,
  type Mood,
} from "@/lib/game/lines";

import "./game.css";
import { musicFor } from "@/lib/game/music";

import { PRELOAD, Scene, type LookKey } from "./scene";
import { sound } from "./sound";

type Dispatch = (action: GameAction) => void;

export function EngineerMaker() {
  const [state, dispatch] = useReducer(gameReducer, undefined, createGame);

  useEffect(() => {
    for (const src of PRELOAD) new window.Image().src = src;
  }, []);

  const music = musicFor(state);
  useEffect(() => sound.play(music), [music]);

  // any button press switches sound on (browsers need a gesture first) and blips, except the mute button
  const onClickCapture = (e: MouseEvent) => {
    const button = (e.target as Element).closest("button");
    if (!button) return;
    sound.unlock();
    if (!button.classList.contains("mute")) sound.select();
  };

  const quake = quakeDelay(state);
  return (
    <div className="em-page em" onClickCapture={onClickCapture}>
      <div
        className={`game ${quake === null ? "" : "quake"}`}
        style={quake === null ? undefined : { animationDelay: `${quake}ms` }}
        data-screen={state.screen}
        data-music={music ?? ""}
      >
        <Banner />
        {state.screen === "title" && <TitleScreen state={state} dispatch={dispatch} />}
        {state.screen === "play" && <PlayScreen state={state} dispatch={dispatch} />}
        {state.screen === "ending" && <EndingScreen state={state} dispatch={dispatch} />}
      </div>
    </div>
  );
}

/** the screen shakes this long before a forced rest */
const QUAKE_MS = 900;

/**
 * When the screen shakes for a forced rest: at the end of the week stress reached 100,
 * or right away when the month opens on a forced rest. null: no shake.
 */
function quakeDelay(state: GameState): number | null {
  if (state.screen !== "play" || state.phase !== "run") return null;
  const r = state.results[state.results.length - 1];
  if (r.activity === "sick") return state.results.length === 1 ? 0 : null;
  return state.stats.st >= BURNOUT_STRESS && hasMoreWeeks(state) ? WEEK_MS * r.weeks - QUAKE_MS : null;
}

function Banner() {
  const muted = useSyncExternalStore(sound.subscribe, () => sound.muted, () => false);
  return (
    <div className="fr navy nodia banner">
      <div className="sky" />
      <div className="emb">☾</div>
      <h1 className="ttl">
        <i>✦</i>엔지니어 메이커<i>✦</i>
      </h1>
      <button
        type="button"
        className="mute"
        aria-pressed={muted}
        aria-label={muted ? "소리 켜기" : "소리 끄기"}
        onClick={() => sound.setMuted(!muted)}
      >
        {muted ? "🔇" : "🔊"}
      </button>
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

const FACE: Record<DugongMood, string> = {
  basic: "/art/dugong-face.png",
  happy: "/art/dugong-face.png",
  surprise: "/art/dugong-face-surprise.png",
  sad: "/art/dugong-face-sad.png",
  sick: "/art/dugong-face-sick.png",
};

const AWARD_ICON: Record<DugongMood, string> = { happy: "🏆", basic: "😅", sad: "💦", surprise: "😅", sick: "💦" };

/** the floating dugong has a happy and a sad pose */
const SCENE_DUGONG = { basic: "basic", happy: "happy", surprise: "sad", sad: "sad", sick: "sick" } as const;

/** one sentence per line */
const bySentence = (text: string) => text.replace(/([.!?…][*"]?)\s+/g, "$1\n");

function Dialogue({ state, className = "" }: { state: GameState; className?: string }) {
  const line = dugongLine(state);
  return (
    <div className={`fr cream dlg ${className}`}>
      <div className="por">
        <Image
          src={FACE[dugongMood(state)]}
          alt=""
          width={256}
          height={256}
          unoptimized
        />
      </div>
      <div className="body">
        <span className="who">듀공</span>
        <p className="text" role="status" data-testid="dugong-line">
          <Rich text={bySentence(line.text)} />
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
  const [name, setName] = useState("");
  return (
    <>
      <Scene look="main" full />
      <form
        className="fr cream title-card"
        onSubmit={(e) => {
          e.preventDefault();
          dispatch({ type: "start", name });
        }}
      >
        <div className="logo-en">ENGINEER MAKER</div>
        <div className="logo-ko">엔지니어 메이커</div>
        <div className="logo-sub">
          신입 SW 연구원의 1년을 키워 진급에 도전하세요
          <br />약 20분 · 언제 멈춰도 괜찮아요
        </div>
        <label className="name-field">
          <span>연구원 이름</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={DEFAULT_NAME}
            maxLength={10}
            autoComplete="off"
          />
        </label>
        <Button type="submit" variant="game" size="game" className="tile t-nv">
          <span className="ic">🌙</span>새로 시작
        </Button>
      </form>
      <Dialogue state={state} className="title-dlg" />
    </>
  );
}

/* ───────── play ───────── */

/** one week of a running month plays this long, then moves on by itself */
const WEEK_MS = 5000;

/** the fade to black before a month event */
const CURTAIN_MS = 1000;

/** the thought beside the menu follows how the researcher looks */
const MENU_MOOD = { fine: "happy", tired: "tired", sick: "exhausted" } as const;

const STORE_LOOK = { menu: "main", shop: "shop", mart: "mart", closet: "fashion" } as const;

function PlayScreen({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const tier = tierOf(state.stats.hp);
  const current = state.phase === "run" ? state.results[state.results.length - 1] : undefined;
  const line = dugongLine(state);
  const wiggleKey = line.warn || state.notice.type === "payday" ? state.noticeSeq : 0;
  // weeks advance on their own; a new result (or skipping) restarts the timer.
  // An event result also moves on to the next month after one beat.
  const autoMs = current ? WEEK_MS * current.weeks : state.phase === "eventResult" ? WEEK_MS : 0;
  const autoAction = state.phase === "eventResult" ? "closeEvent" : "nextWeek";

  useEffect(() => {
    if (!autoMs) return;
    const t = setTimeout(() => dispatch({ type: autoAction }), autoMs);
    return () => clearTimeout(t);
  }, [autoMs, autoAction, state.deltaSeq, dispatch]);

  // a month event takes the whole screen: its art, the dugong and the choices, after a fade from black
  if (state.event)
    return (
      <>
        <Scene look={state.event.id} tag={`✨ ${EVENTS[state.event.id].title}`} full />
        <Dialogue state={state} />
        <ActionPanel state={state} dispatch={dispatch} />
        <div className="curtain open" data-testid="curtain" aria-hidden />
      </>
    );

  // December closes on a black screen with one last thought before the evaluation
  if (state.phase === "monthEnd") return <YearEnd state={state} dispatch={dispatch} />;

  // the last week before an event or the year's end fades to black as it ends
  const curtainNext =
    !!current && !hasMoreWeeks(state) && (!!MONTH_EVENTS[state.month] || state.month === LAST_MONTH);

  // planning, the month's end and the menu all stand in the main scene
  let look: LookKey | "bug" = "main";
  let mood: Mood = tier;
  let fatigue = "";
  let tag: string | undefined;
  if (state.phase === "menu" || state.phase === "shop" || state.phase === "mart" || state.phase === "closet") {
    look = STORE_LOOK[state.phase];
    mood = MENU_MOOD[wellbeing(state)];
  } else if (current) {
    const a = activityInfo(current.activity);
    look = current.activity;
    tag = `${a.icon} ${a.name}`;
    if (current.activity === "rest") mood = "happy";
    else if (current.activity === "sick") mood = "exhausted";
    else fatigue = tier === "exhausted" ? "sweat gloom" : tier === "tired" ? "sweat" : "";
  }

  return (
    <>
      <Scene
        look={look}
        fatigue={fatigue}
        tag={tag}
        wiggleKey={wiggleKey}
        cutKey={state.deltaSeq}
        outfit={state.fitting ?? state.outfit}
        twinkle={!!current && current.activity !== "sick"}
        glitter={current?.activity === "rest"}
        condition={wellbeing(state)}
        aside={state.phase === "plan"}
        dugongMood={SCENE_DUGONG[dugongMood(state)]}
      />
      <Profile state={state} />
      <StatPanel state={state} />
      <div className="fr cream quote">
        <span className="flw">❀</span>
        <span data-testid="mood-line">{MOOD_LINES[mood]}</span>
      </div>
      {/* the dugong steps out while the month plays, but stays for a forced rest */}
      {(!current || current.activity === "sick") && <Dialogue state={state} />}
      <ActionPanel state={state} dispatch={dispatch} />
      {state.phase === "plan" && <Calendar state={state} />}
      <WeekStrip state={state} />
      {curtainNext && (
        <div
          key={state.deltaSeq}
          className="curtain close"
          style={{ animationDelay: `${autoMs - CURTAIN_MS}ms` }}
          aria-hidden
        />
      )}
    </>
  );
}

function weekLabel(state: GameState): string {
  if (state.phase === "monthEnd") return "월말";
  const current = state.phase === "run" ? state.results[state.results.length - 1] : undefined;
  if (state.phase === "event" || state.phase === "eventResult") return "이벤트";
  if (!current) return "월급날";
  const w = current.startWeek + 1;
  return current.weeks === 2 ? `${w}–${w + 1}주` : `${w}주`;
}

function Profile({ state }: { state: GameState }) {
  return (
    <div className="fr cream profile">
      <div className="nm">
        <i>✧</i>
        <span data-testid="researcher-name">{state.name}</span>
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
  // the worn outfit's effect counts while it is worn
  const stats = wornStats(state);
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
                  width: `${stats[k]}%`,
                  background: `linear-gradient(90deg, ${info.color}, ${info.colorHi})`,
                }}
              />
            </span>
            <span className="val">{stats[k]}</span>
            {d ? (
              <span
                key={state.deltaSeq}
                className={`delta ${isGood(k, d) ? "up" : "down"} ${state.phase === "run" ? "long" : ""}`}
              >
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

    case "shop": {
      const itemsLeft = ITEMS_PER_MONTH - state.bought.items;
      return (
        <Panel
          title={`월급날 쇼핑 · 보유금 ${won(state.money)}`}
          tools={<SmallButton onClick={() => dispatch({ type: "closeShop" })}>쇼핑 마치기</SmallButton>}
          columns="1fr 1fr"
        >
          <Tile
            tone="t-nv"
            icon="🖥️"
            label="엘지마트"
            small={itemsLeft ? `소모품 · 이번 달 ${itemsLeft}개 더 살 수 있어요` : "이번 달 소모품은 다 샀어요"}
            onClick={() => dispatch({ type: "openMart" })}
          />
          <Tile
            tone="t-lv"
            icon="👗"
            label="엘지패션"
            small={state.bought.outfit ? "이번 달 옷은 이미 샀어요" : "옷 · 한 달에 한 벌"}
            onClick={() => dispatch({ type: "openCloset" })}
          />
        </Panel>
      );
    }

    case "mart": {
      const full = state.bought.items >= ITEMS_PER_MONTH;
      return (
        <Panel
          title={`엘지마트 · 이번 달 ${state.bought.items}/${ITEMS_PER_MONTH}개`}
          tools={<SmallButton onClick={() => dispatch({ type: "closeMart" })}>돌아가기</SmallButton>}
          columns="repeat(3, 1fr)"
          rows="1fr 1fr"
        >
          {ITEMS.map((it) => (
            <Tile
              key={it.id}
              row
              icon={it.icon}
              label={it.name}
              small={`${won(it.price)} · ${formatEffectIcons(it.effect)}`}
              disabled={full || state.money < it.price}
              onClick={() => dispatch({ type: "buy", item: it.id })}
            />
          ))}
        </Panel>
      );
    }

    case "closet": {
      const fitting = OUTFITS.find((o) => o.id === state.fitting);
      return (
        <Panel
          title="엘지패션"
          tools={
            <>
              {fitting && (
                <SmallButton
                  gold
                  disabled={state.bought.outfit || state.money < fitting.price}
                  onClick={() => dispatch({ type: "buyOutfit" })}
                >
                  구매하기 · {won(fitting.price)}
                </SmallButton>
              )}
              <SmallButton onClick={() => dispatch({ type: "closeCloset" })}>돌아가기</SmallButton>
            </>
          }
          columns="repeat(6, 1fr)"
        >
          {[null, ...OUTFITS].map((o) => {
            const id = o?.id ?? null;
            const owned = !o || state.closet.includes(o.id);
            return (
              <Button
                key={id ?? "basic"}
                variant="game"
                size="game"
                className={`tile cloth ${(state.fitting ?? state.outfit) === id ? "worn" : ""}`}
                aria-pressed={(state.fitting ?? state.outfit) === id}
                onClick={() => dispatch({ type: "pickOutfit", outfit: id })}
              >
                {id ? (
                  <Image src={`/art/cloth-${id.slice(-1)}.png`} alt="" width={240} height={240} unoptimized />
                ) : (
                  <span className="ic">👚</span>
                )}
                <span className="txt">
                  {outfitName(id)}
                  <small>
                    {state.fitting && state.fitting === id
                      ? "입어 보는 중"
                      : state.outfit === id
                        ? "입는 중"
                        : owned
                          ? "갈아입기"
                          : `${won(o.price)} ${formatEffectIcons(o.effect)}`}
                  </small>
                </span>
              </Button>
            );
          })}
        </Panel>
      );
    }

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
                small={`${a.weeks}주 · ${formatEffectIcons(previewActivity(state, k))}${a.price ? ` 💰-${a.price}` : ""}`}
                disabled={left === 0 || a.weeks > left}
                onClick={() => dispatch({ type: "addActivity", activity: k })}
              />
            );
          })}
        </Panel>
      );

    case "run": {
      const r = state.results[state.results.length - 1];
      const a = activityInfo(r.activity);
      const gains = r.activity === "sick" ? {} : ACTIVITIES[r.activity].gain;
      const last = !hasMoreWeeks(state);
      const changes = (Object.entries(r.delta) as [StatKey, number][]).filter(([, v]) => v !== 0);
      return (
        <Panel
          title={`${state.month}월 ${weekLabel(state)} · ${a.icon} ${a.name}`}
          tools={last ? undefined : <SmallButton onClick={() => dispatch({ type: "skipRest" })}>남은 주 건너뛰기</SmallButton>}
        >
          <div className="result" data-testid="week-result">
            <div className="note">
              {r.weeks}주 동안 {a.verb}
            </div>
            <div className="chips">
              {changes.map(([k, v]) => (
                <span key={`${state.deltaSeq}-${k}`} className={`chip ${isGood(k, v) ? "up" : "down"}`}>
                  {STAT_INFO[k].name} {v > 0 ? "+" : ""}
                  {v}
                </span>
              ))}
              {r.money ? (
                <span key={`${state.deltaSeq}-money`} className="chip down" data-testid="week-cost">
                  보유금 {r.money}만
                </span>
              ) : null}
            </div>
            {r.rate < 1 && Object.keys(gains).length > 0 && (
              <div className="note" data-testid="efficiency">
                {TIER_INFO[r.tier].label} 상태라 업무 효율 {r.rate * 100}%로 일했어요
              </div>
            )}
            {/* restarts per result; runs as long as the auto-advance timer */}
            <div className="tick" key={state.deltaSeq} aria-hidden>
              <i style={{ animationDuration: `${WEEK_MS * r.weeks}ms` }} />
            </div>
          </div>
        </Panel>
      );
    }

    case "event": {
      const ev = EVENTS[state.event!.id];
      return (
        <Panel
          title={ev.title}
          columns={ev.choices.length === 4 ? "1fr 1fr" : "repeat(3, 1fr)"}
          rows={ev.choices.length === 4 ? "1fr 1fr" : "1fr"}
        >
          {ev.choices.map((c, i) => (
            <Tile
              key={c.label}
              tone={i % 2 ? "t-lv" : "t-nv"}
              row
              icon={c.icon}
              label={c.label}
              // effects stay hidden until picked; only the stat the move leans on shows
              small={
                c.contest
                  ? `${STAT_INFO[c.contest.stat].name}${toParticle(STAT_INFO[c.contest.stat].name)} 승부`
                  : c.stat
                    ? `${STAT_INFO[c.stat].icon} ${STAT_INFO[c.stat].name}`
                    : undefined
              }
              onClick={() => dispatch({ type: "pickEvent", choice: i })}
            />
          ))}
        </Panel>
      );
    }

    case "eventResult": {
      const e = state.event!;
      const c = EVENTS[e.id].choices[e.choice!];
      const changes = (Object.entries(e.delta ?? {}) as [StatKey, number][]).filter(([, v]) => v !== 0);
      return (
        <Panel title={`${c.icon} ${c.label}${e.outcome ? ` · ${e.outcome}` : ""}`}>
          <div className="result" data-testid="event-result">
            {e.outcome && <div className="award">{AWARD_ICON[eventMood(state)]} {e.outcome}</div>}
            <div className="chips">
              {changes.map(([k, v]) => (
                <span key={k} className={`chip ${isGood(k, v) ? "up" : "down"}`}>
                  {STAT_INFO[k].name} {v > 0 ? "+" : ""}
                  {v}
                </span>
              ))}
              {!!e.money && (
                <span className="chip up" data-testid="event-prize">
                  상금 +{e.money}만
                </span>
              )}
            </div>
            <SmallButton gold onClick={() => dispatch({ type: "closeEvent" })}>
              {state.month + 1}월로 ▶
            </SmallButton>
            <div className="tick" key={state.deltaSeq} aria-hidden>
              <i style={{ animationDuration: `${WEEK_MS}ms` }} />
            </div>
          </div>
        </Panel>
      );
    }

  }
}

/** Black screen, one dialogue box in the middle; 다음 goes on to the evaluation. */
function YearEnd({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  return (
    <>
      <div className="year-end" aria-hidden />
      <div className="fr cream dlg year-dlg" data-testid="year-end">
        <div className="body">
          <span className="who">{state.name}</span>
          <p className="text">{YEAR_END_LINES.join("\n")}</p>
          <div className="year-next">
            <BigButton onClick={() => dispatch({ type: "evaluate" })}>다음 ▶</BigButton>
          </div>
        </div>
      </div>
      <div className="curtain open" aria-hidden />
    </>
  );
}

const DOW = ["일", "월", "화", "수", "목", "금", "토"];

/** Month calendar while planning: four weeks of seven days, workdays stamped with the activity. */
function Calendar({ state }: { state: GameState }) {
  const plan = schedule(state.slots);
  const filled = weeksFilled(state.slots);
  const at = (week: number) =>
    plan.find((p) => week >= p.startWeek && week < p.startWeek + ACTIVITIES[p.activity].weeks);

  return (
    <div className="fr cream cal" data-testid="calendar-grid">
      <div className="cal-hd">
        <b>{state.month}월</b> 일정표
      </div>
      <div className="cal-grid">
        {DOW.map((d, i) => (
          <span key={d} className={`dow ${i === 0 ? "sun" : i === 6 ? "sat" : ""}`}>
            {d}
          </span>
        ))}
        {Array.from({ length: WEEKS_PER_MONTH * 7 }, (_, day) => {
          const week = Math.floor(day / 7);
          const dow = day % 7;
          const entry = at(week);
          // weekends are off, except during a rest
          const stamp = entry && (entry.activity === "rest" || (dow > 0 && dow < 6)) ? ACTIVITIES[entry.activity].icon : "";
          const cls = [
            "day",
            dow === 0 ? "sun" : dow === 6 ? "sat" : "",
            stamp ? "set" : "",
            week === filled ? "next" : "",
          ].join(" ");
          return (
            <span key={day} className={cls} data-week={week + 1}>
              <i>{day + 1}</i>
              {stamp}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function WeekStrip({ state }: { state: GameState }) {
  const plan = schedule(state.slots);
  // results belong to this month only while it plays (and in December's wrap-up)
  const results = ["run", "event", "eventResult", "monthEnd"].includes(state.phase) ? state.results : [];
  const played = results.length ? results[results.length - 1].startWeek + results[results.length - 1].weeks : 0;
  const covers = (start: number, weeks: number, i: number) => i >= start && i < start + weeks;

  return (
    <div className="fr navy nodia strip" data-testid="week-strip">
      {Array.from({ length: WEEKS_PER_MONTH }, (_, i) => {
        const r = results.find((x) => covers(x.startWeek, x.weeks, i));
        const p = plan.find((x) => covers(x.startWeek, ACTIVITIES[x.activity].weeks, i));
        let status = "";
        let label = `${i + 1}주 · 비어 있음`;
        if (r) {
          const a = activityInfo(r.activity);
          status = state.phase === "run" && r === results[results.length - 1] ? "now" : "done";
          label = `${i + 1}주 · ${a.icon} ${a.name}`;
        } else if (p) {
          const a = ACTIVITIES[p.activity];
          // planned weeks swallowed by a forced rest
          const cancelled = p.startWeek < played;
          status = cancelled ? "cancel" : "set";
          label = `${i + 1}주 · ${a.icon} ${a.name}${cancelled ? " (취소)" : ""}`;
        }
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

/** the screen fades to black this long before the title comes back */
const FADE_MS = 1600;

/** The ending art with the year told line by line; each click moves on, the last one fades out. */
function EndingScreen({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const e = ENDINGS[state.ending!.ending];
  const lines = endingLines(state);
  const [n, setN] = useState(0);
  const fading = n >= lines.length;

  useEffect(() => {
    if (!fading) return;
    const t = setTimeout(() => dispatch({ type: "restart" }), FADE_MS);
    return () => clearTimeout(t);
  }, [fading, dispatch]);

  return (
    <>
      <Scene look={state.ending!.ending} full />
      <div className="curtain open" data-testid="curtain" aria-hidden />
      <div className="fr cream end-plate" data-testid="ending">
        {e.name}
        <span className={`seal ${e.promoted ? "ok" : "ng"}`}>{e.seal}</span>
      </div>
      <button type="button" className="fr cream dlg end-dlg" onClick={() => setN((v) => v + 1)}>
        <span className="body">
          <span className="who">{state.name}</span>
          <span className="text" data-testid="ending-line">
            <Rich text={lines[Math.min(n, lines.length - 1)]} />
          </span>
          <span className="count">
            {Math.min(n + 1, lines.length)} / {lines.length}
          </span>
          <span className="more" aria-hidden>
            ▼
          </span>
        </span>
      </button>
      <div className={`end-fade ${fading ? "fading" : ""}`} data-testid="ending-fade" aria-hidden />
    </>
  );
}
