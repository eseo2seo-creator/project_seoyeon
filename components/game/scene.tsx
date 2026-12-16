"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

import type { EndingKey, OutfitId } from "@/lib/game/data";

// Art is pre-sized in public/art; skipping the optimizer keeps scene swaps
// instant (the URLs are already cached by the preload below).
const ART = {
  bg: {
    coding: "bg-coding.jpg",
    bug: "bg-bug.jpg",
    call: "bg-call.jpg",
    meeting: "bg-meeting.jpg",
    main: "bg-main.jpg",
    shop: "bg-shop.jpg",
    mart: "bg-lge.jpg",
    fashion: "bg-lgf.jpg",
    sick: "bg-sick.jpg",
    // event and ending art already hold the researcher and the dugong
    evHackathon: "event-1.jpg",
    evExam: "event-2.jpg",
    evMail: "event-3.jpg",
    evCall: "event-4.jpg",
    endLegend: "ending-1.jpg",
    endLeader: "ending-2.jpg",
    endSuccess: "ending-3.jpg",
    endStuck: "ending-4.jpg",
    endOwnPath: "ending-5.jpg",
    endRich: "ending-6.jpg",
  },
  /** [file, width, height] */
  ch: {
    coding1: ["act-coding1.png", 512, 768],
    coding2: ["act-coding2.png", 512, 768],
    bug1: ["act-bug1.png", 512, 768],
    bug2: ["act-bug2.png", 512, 768],
    call1: ["act-call1.png", 512, 768],
    call2: ["act-call2.png", 512, 768],
    // meeting and rest art draw the dugong in
    meeting1: ["act-meeting1.png", 768, 512],
    meeting2: ["act-meeting2.png", 512, 768],
    rest1: ["act-rest1.png", 512, 768],
    rest2: ["act-rest2.png", 512, 768],
  },
  /** flip: drawn facing right, so it is mirrored to face the researcher on its left */
  dugong: {
    basic: { src: "dugong.png", flip: true },
    happy: { src: "dugong-happy.png", flip: false },
    sad: { src: "dugong-sad.png", flip: false },
    sick: { src: "dugong-sick.png", flip: false },
  },
  /** standing character by outfit, for the main and shop scenes */
  stand: {
    basic: "stand-basic.png",
    cloth1: "stand-cloth1.png",
    cloth2: "stand-cloth2.png",
    cloth3: "stand-cloth3.png",
    cloth4: "stand-cloth4.png",
    cloth5: "stand-cloth5.png",
  },
  /** the same outfits with the tired face */
  tiredStand: {
    basic: "stand-tired-basic.png",
    cloth1: "stand-tired-cloth1.png",
    cloth2: "stand-tired-cloth2.png",
    cloth3: "stand-tired-cloth3.png",
    cloth4: "stand-tired-cloth4.png",
    cloth5: "stand-tired-cloth5.png",
  },
  /** the same outfits, sick: ice bag and thermometer */
  sickStand: {
    basic: "stand-sick-basic.png",
    cloth1: "stand-sick-cloth1.png",
    cloth2: "stand-sick-cloth2.png",
    cloth3: "stand-sick-cloth3.png",
    cloth4: "stand-sick-cloth4.png",
    cloth5: "stand-sick-cloth5.png",
  },
} as const;

export const PRELOAD = [
  ...Object.values(ART.bg),
  ...Object.values(ART.ch).map(([src]) => src),
  ...Object.values(ART.stand),
  ...Object.values(ART.tiredStand),
  ...Object.values(ART.sickStand),
  ...Object.values(ART.dugong).map((d) => d.src),
  "dugong-face.png",
  "dugong-face-surprise.png",
  "dugong-face-sad.png",
  "dugong-face-sick.png",
].map((f) => `/art/${f}`);

const STANDS = { fine: ART.stand, tired: ART.tiredStand, sick: ART.sickStand };

/** "stand" picks the standing art for the current outfit */
type CharacterKey = keyof typeof ART.ch | "stand";

interface Look {
  bg: keyof typeof ART.bg;
  /** null: the background already draws the researcher */
  ch: CharacterKey | null;
  fx?: string;
  /** effects floating around the character while the activity plays */
  aura?: keyof typeof AURA;
  /** center: full-body art in the middle; wide: landscape art */
  pose?: "center" | "wide";
  /** "none": the art already draws the dugong */
  dugong?: "side" | "none";
  zzz?: boolean;
}

/** What each situation shows. */
export const LOOK = {
  main: { bg: "main", ch: "stand", pose: "center", dugong: "side" },
  shop: { bg: "shop", ch: "stand", pose: "center", dugong: "side" },
  mart: { bg: "mart", ch: "stand", pose: "center", dugong: "side" },
  fashion: { bg: "fashion", ch: "stand", pose: "center", dugong: "side" },
  code: { bg: "coding", ch: "coding1", aura: "code" },
  code2: { bg: "coding", ch: "coding2", aura: "code" },
  bug1: { bg: "bug", ch: "bug1", aura: "bug" },
  bug2: { bg: "bug", ch: "bug2", aura: "bug" },
  meet: { bg: "call", ch: "call1", aura: "abc" },
  meet2: { bg: "call", ch: "call2", aura: "abc" },
  team: { bg: "meeting", ch: "meeting1", pose: "wide", dugong: "none", aura: "chatter" },
  team2: { bg: "meeting", ch: "meeting2", pose: "center", dugong: "none", aura: "chatter" },
  rest: { bg: "main", ch: "rest1", pose: "center", dugong: "none" },
  rest2: { bg: "main", ch: "rest2", pose: "center", dugong: "none" },
  sick: { bg: "sick", ch: null, dugong: "side", zzz: true },
  mail: { bg: "evMail", ch: null, dugong: "none" },
  hackathon: { bg: "evHackathon", ch: null, dugong: "none" },
  call: { bg: "evCall", ch: null, dugong: "none" },
  exam: { bg: "evExam", ch: null, dugong: "none" },
  legend: { bg: "endLegend", ch: null, dugong: "none" },
  leader: { bg: "endLeader", ch: null, dugong: "none" },
  success: { bg: "endSuccess", ch: null, dugong: "none" },
  stuck: { bg: "endStuck", ch: null, dugong: "none" },
  ownPath: { bg: "endOwnPath", ch: null, dugong: "none" },
  rich: { bg: "endRich", ch: null, dugong: "none" },
} satisfies Record<string, Look> & Record<EndingKey, Look>;

export type LookKey = keyof typeof LOOK;

/** Two motions repeat while a week plays: each activity look and its second frame. */
const MOTION: Partial<Record<LookKey | "bug", [LookKey, LookKey]>> = {
  code: ["code", "code2"],
  bug: ["bug1", "bug2"],
  meet: ["meet", "meet2"],
  team: ["team", "team2"],
  rest: ["rest", "rest2"],
};

/** each motion holds this long: two per 5 s week */
const MOTION_MS = 2500;

/** [text, left %, top %, delay s] around the character box, per activity */
const AURA = {
  /** 코딩 집중: bits of code rise from the keyboard */
  code: [
    ["</>", 12, 34, 0],
    ["{ }", 86, 26, 0.5],
    ["01", 22, 58, 1.0],
    ["=>", 80, 52, 1.5],
    [";", 52, 16, 0.8],
    ["if()", 6, 46, 1.9],
    ["[ ]", 94, 40, 1.3],
  ],
  /** 버그 해결: errors pop up and shiver, now and then a light bulb */
  bug: [
    // the right top is left to the floating dugong
    ["?", 84, 54, 0],
    ["ERROR", 14, 18, 0.4],
    ["🐛", 6, 48, 0.9],
    ["!?", 90, 72, 1.3],
    ["??", 46, 4, 0.7],
    ["404", 20, 72, 1.7],
    ["💡", 78, 86, 2.1],
  ],
  /** 고객사 미팅: English drifts around the headset */
  abc: [
    ["A", 14, 22, 0],
    ["B", 86, 18, 0.4],
    ["C", 8, 48, 0.9],
    ["Hi!", 90, 44, 1.3],
    ["~♪", 52, 6, 0.6],
    ["OK", 16, 70, 1.7],
    ["Yes!", 88, 68, 2.1],
  ],
  /** 팀 프로젝트: speech bubbles pop all over */
  chatter: [
    ["!", 18, 12, 0],
    ["?", 82, 10, 0.3],
    ["…", 50, 2, 0.7],
    ["좋아요!", 12, 40, 1.0],
    ["제 생각엔…", 84, 34, 1.3],
    ["ㅋㅋ", 30, 22, 1.6],
    ["오케이!", 70, 22, 1.9],
  ],
} as const;

/** [left %, top %, delay s] of the sparkles, relative to the character box */
const GLITTER = [
  [-6, 8, 0],
  [96, 14, 0.5],
  [8, 40, 1.1],
  [88, 46, 0.3],
  [-2, 70, 0.8],
  [92, 76, 1.4],
  [40, -4, 0.2],
] as const;

export function Scene({
  look,
  fatigue = "",
  tag,
  full = false,
  wiggleKey = 0,
  cutKey = 0,
  outfit = null,
  twinkle = false,
  glitter = false,
  condition = "fine",
  dugongMood = "basic",
  aside = false,
}: {
  /** "bug" plays its two cuts; activity looks with a MOTION pair repeat them */
  look: LookKey | "bug";
  /** effects added for low hp during activities */
  fatigue?: string;
  tag?: string;
  full?: boolean;
  /** changing it shakes the dugong */
  wiggleKey?: number;
  /** identifies one week result, so each week starts on its first motion */
  cutKey?: number;
  /** outfit worn by the standing character */
  outfit?: OutfitId | null;
  /** a week is playing: activity looks alternate their two motions */
  twinkle?: boolean;
  /** sparkles around the character */
  glitter?: boolean;
  /** the standing character's face: fine, tired or sick */
  condition?: "fine" | "tired" | "sick";
  dugongMood?: keyof typeof ART.dugong;
  /** step right to leave room for the planning calendar */
  aside?: boolean;
}) {
  const [tick, setTick] = useState({ cut: cutKey, n: 0 });
  const pair = twinkle || look === "bug" ? MOTION[look] : undefined;

  useEffect(() => {
    if (!pair) return;
    const t = setInterval(
      () => setTick((p) => (p.cut === cutKey ? { cut: cutKey, n: p.n + 1 } : { cut: cutKey, n: 1 })),
      MOTION_MS
    );
    return () => clearInterval(t);
  }, [pair, cutKey]);

  const frame = tick.cut === cutKey ? tick.n % 2 : 0;
  const key: LookKey = pair ? pair[frame] : look === "bug" ? "bug1" : look;
  const L: Look = LOOK[key];
  const character =
    L.ch === "stand"
      ? ([STANDS[condition][outfit ?? "basic"], 512, 768] as const)
      : L.ch
        ? ART.ch[L.ch]
        : null;
  const fx = [L.fx, fatigue].filter(Boolean).join(" ");
  const dugong = ART.dugong[dugongMood];

  return (
    <div className={`fr scene nodia ${full ? "full" : ""} ${aside ? "aside" : ""}`} data-look={key}>
      <div className="canvas">
        <Image
          className="bg"
          src={`/art/${ART.bg[L.bg]}`}
          alt=""
          width={1200}
          height={800}
          unoptimized
          loading="eager"
        />
        {character && (
          <div className={`ch ${L.pose ?? ""}`} data-ch={L.ch} data-fx={fx}>
            <Image
              key={character[0]}
              src={`/art/${character[0]}`}
              alt="연구원"
              width={character[1]}
              height={character[2]}
              unoptimized
            />
            <div className="fx" aria-hidden>
              <i className="sweat" />
              <i className="gloom" />
            </div>
            {L.aura && (
              <div className={`aura ${L.aura}`} aria-hidden>
                {AURA[L.aura].map(([text, x, y, d]) => (
                  <b key={text} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }}>
                    {text}
                  </b>
                ))}
              </div>
            )}
            {glitter && (
              <div className="glitter" aria-hidden>
                {GLITTER.map(([x, y, d], i) => (
                  <b key={i} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }}>
                    {i % 3 ? "✦" : "✨"}
                  </b>
                ))}
              </div>
            )}
          </div>
        )}
        {L.dugong !== "none" && (
          <div
            key={wiggleKey}
            className={`dgf ${L.dugong ?? ""} ${L.pose === "center" ? "by-center" : ""} ${wiggleKey ? "wiggle" : ""}`}
          >
            <Image
              className={dugong.flip ? "flip" : ""}
              src={`/art/${dugong.src}`}
              alt="듀공 조력자"
              width={495}
              height={460}
              unoptimized
            />
          </div>
        )}
        {L.zzz && (
          <b className="zzz" aria-hidden>
            Z z z
          </b>
        )}
      </div>
      {tag && <div className="scene-tag">{tag}</div>}
    </div>
  );
}
