"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

// Art is pre-sized in public/art; skipping the optimizer keeps scene swaps
// instant (the URLs are already cached by the preload below).
const ART = {
  bg: { coding: "bg-coding.jpg", bug: "bg-bug.jpg", call: "bg-call.jpg", meeting: "bg-meeting.jpg", break: "bg-break.jpg" },
  ch: {
    basic: ["ch-basic.png", 512, 768],
    thinking: ["ch-thinking.png", 512, 768],
    done: ["ch-done.png", 512, 768],
    call: ["ch-call.png", 512, 768],
    meeting: ["ch-meeting.png", 325, 512],
  },
} as const;

export const PRELOAD = [
  ...Object.values(ART.bg),
  ...Object.values(ART.ch).map(([src]) => src),
  "dugong.png",
  "dugong-face.png",
  "dugong-face-surprise.png",
].map((f) => `/art/${f}`);

type CharacterKey = keyof typeof ART.ch;

interface Look {
  bg: keyof typeof ART.bg;
  /** no character art for this situation yet */
  ch: CharacterKey | null;
  fx?: string;
  pose?: "stand";
  dugong?: "team" | "rest";
  zzz?: boolean;
  dim?: boolean;
}

/** What each situation shows (prototype LOOK table). */
export const LOOK = {
  idle: { bg: "coding", ch: "basic" },
  happy: { bg: "coding", ch: "done", fx: "spark" },
  tired: { bg: "coding", ch: "thinking", fx: "dark sweat" },
  exhausted: { bg: "coding", ch: "thinking", fx: "dark sweat gloom", dim: true },
  code: { bg: "coding", ch: "basic" },
  bug1: { bg: "bug", ch: "thinking", fx: "mark" },
  bug2: { bg: "bug", ch: "done", fx: "bulb spark" },
  meet: { bg: "call", ch: "call" },
  team: { bg: "meeting", ch: "meeting", pose: "stand", dugong: "team" },
  rest: { bg: "break", ch: null, dugong: "rest", zzz: true },
} satisfies Record<string, Look>;

export type LookKey = keyof typeof LOOK;

const BUG_SOLVE_MS = 1300;

export function Scene({
  look,
  fatigue = "",
  tag,
  full = false,
  ending = false,
  wiggleKey = 0,
  cutKey = 0,
}: {
  look: LookKey | "bug";
  /** effects added for low hp during activities */
  fatigue?: string;
  tag?: string;
  full?: boolean;
  /** character steps aside for the certificate */
  ending?: boolean;
  /** changing it shakes the dugong */
  wiggleKey?: number;
  /** identifies one bug-fix result, so its 2-cut plays once */
  cutKey?: number;
}) {
  const [solvedCut, setSolvedCut] = useState(-1);

  useEffect(() => {
    if (look !== "bug") return;
    const t = setTimeout(() => setSolvedCut(cutKey), BUG_SOLVE_MS);
    return () => clearTimeout(t);
  }, [look, cutKey]);

  const key: LookKey = look === "bug" ? (solvedCut === cutKey ? "bug2" : "bug1") : look;
  const L: Look = LOOK[key];
  const character = L.ch ? ART.ch[L.ch] : null;
  // dark circles are placed for the thinking pose only
  const fx = [L.fx, fatigue]
    .join(" ")
    .split(" ")
    .filter((f) => f && (f !== "dark" || L.ch === "thinking"))
    .join(" ");

  return (
    <div className={`fr scene nodia ${full ? "full" : ""} ${ending ? "ending" : ""}`} data-look={key}>
      <div className={`canvas ${L.dim ? "dim" : ""}`}>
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
          <div className={`ch ${L.pose ?? ""}`} data-fx={fx}>
            <Image
              key={character[0]}
              src={`/art/${character[0]}`}
              alt="연구원"
              width={character[1]}
              height={character[2]}
              unoptimized
            />
            <div className="fx" aria-hidden>
              <i className="dark l" />
              <i className="dark r" />
              <i className="sweat" />
              <i className="gloom" />
              <b className="mark">?</b>
              <b className="bulb">💡</b>
              <b className="spark a">✨</b>
              <b className="spark b">✨</b>
              <b className="spark c">✨</b>
            </div>
          </div>
        )}
        <div key={wiggleKey} className={`dgf ${L.dugong ?? ""} ${wiggleKey ? "wiggle" : ""}`}>
          <Image src="/art/dugong.png" alt="듀공 조력자" width={495} height={460} unoptimized />
        </div>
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
