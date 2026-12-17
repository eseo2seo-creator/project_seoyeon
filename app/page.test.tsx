import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import Home from "@/app/page";
import { EVENTS } from "@/lib/game/data";

afterEach(() => {
  vi.useRealTimers();
});

test("시작 화면에서 새로 시작을 누르면 1월 월급날이 정산된 육성 화면이 나온다", () => {
  render(<Home />);

  expect(screen.getByRole("heading", { level: 1, name: /엔지니어 메이커/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /새로 시작/ }));

  expect(screen.getByTestId("calendar")).toHaveTextContent("1월 · 월급날");
  expect(screen.getByTestId("payday")).toHaveTextContent("보유금 100만 원 → 250만 원");
  expect(screen.getByTestId("money")).toHaveTextContent("250만 원");
  expect(screen.getByTestId("condition")).toHaveTextContent("정상 · 효율 100%");
});

test("3주를 채우고 휴식을 누르면 듀공이 2주가 필요하다고 안내한다", () => {
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: /새로 시작/ }));
  fireEvent.click(screen.getByRole("button", { name: /일정 짜기/ }));
  for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole("button", { name: /코딩 집중/ }));
  fireEvent.click(screen.getByRole("button", { name: /휴식/ }));

  expect(screen.getByTestId("dugong-line")).toHaveTextContent(
    "이번 달은 1주밖에 안 남았듀공! 휴식은 2주가 필요해요."
  );
  expect(screen.getByTestId("week-strip")).toHaveTextContent("4주 · 비어 있음");
});

function startMonth(activities: RegExp[]) {
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: /새로 시작/ }));
  fireEvent.click(screen.getByRole("button", { name: /일정 짜기/ }));
  for (const name of activities) fireEvent.click(screen.getByRole("button", { name }));
  fireEvent.click(screen.getByRole("button", { name: /시작 ▶/ }));
}

test("일정을 시작하면 1주마다 5초 간격으로 자동으로 다음 주로 넘어가고, 4주 뒤 다음 달 메인 화면으로 돌아온다", () => {
  vi.useFakeTimers();
  startMonth([/휴식/, /코딩 집중/, /버그 해결/]);

  expect(screen.getByTestId("calendar")).toHaveTextContent("1월 · 1–2주");
  expect(screen.queryByRole("button", { name: /다음 주/ })).not.toBeInTheDocument();
  act(() => vi.advanceTimersByTime(9_900));
  expect(screen.getByTestId("calendar")).toHaveTextContent("1월 · 1–2주");
  act(() => vi.advanceTimersByTime(100));
  expect(screen.getByTestId("calendar")).toHaveTextContent("1월 · 3주");
  act(() => vi.advanceTimersByTime(5_000));
  expect(screen.getByTestId("calendar")).toHaveTextContent("1월 · 4주");
  act(() => vi.advanceTimersByTime(5_000));
  expect(screen.getByTestId("calendar")).toHaveTextContent("2월 · 월급날");
  expect(screen.getByAltText("연구원")).toHaveAttribute("src", "/art/stand-basic.png");
});

test("한 달 일정이 진행되는 동안에는 듀공 대화창이 사라지고, 다음 달 월급날에 다시 나온다", () => {
  vi.useFakeTimers();
  startMonth([/코딩 집중/, /코딩 집중/, /코딩 집중/, /코딩 집중/]);

  expect(screen.queryByTestId("dugong-line")).not.toBeInTheDocument();
  for (let w = 0; w < 4; w++) act(() => vi.advanceTimersByTime(5_000));
  expect(screen.getByTestId("dugong-line")).toHaveTextContent("2월 월급날이듀공");
});

test("엘지패션에서 옷을 고르면 입어 보고, 구매하기를 눌러야 사며, 산 옷에는 가격이 보이지 않는다", () => {
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: /새로 시작/ }));
  expect(screen.getByAltText("연구원")).toHaveAttribute("src", "/art/stand-basic.png");

  fireEvent.click(screen.getByRole("button", { name: /쇼핑하기/ }));
  fireEvent.click(screen.getByRole("button", { name: /엘지패션/ }));
  expect(screen.queryByRole("button", { name: /구매하기/ })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /별자리 드레스/ })).toHaveTextContent("200만 원");
  fireEvent.click(screen.getByRole("button", { name: /별자리 드레스/ }));

  expect(screen.getByAltText("연구원")).toHaveAttribute("src", "/art/stand-cloth4.png");
  expect(screen.getByTestId("money")).toHaveTextContent("250만 원");
  fireEvent.click(screen.getByRole("button", { name: /구매하기/ }));
  expect(screen.getByTestId("money")).toHaveTextContent("50만 원");
  expect(screen.queryByRole("button", { name: /구매하기/ })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /별자리 드레스/ })).not.toHaveTextContent("200만 원");
  expect(screen.getByRole("button", { name: /별자리 드레스/ })).toHaveTextContent("입는 중");
  expect(screen.getByRole("button", { name: /기본 옷/ })).toHaveTextContent("갈아입기");
  // the dress counts while worn: 매력 10 + 50; back in the basic outfit it is gone
  const charm = () => document.querySelector("[data-stat=charm] .val")?.textContent;
  expect(charm()).toBe("60");
  fireEvent.click(screen.getByRole("button", { name: /기본 옷/ }));
  expect(charm()).toBe("10");
  fireEvent.click(screen.getByRole("button", { name: /별자리 드레스/ }));
  fireEvent.click(screen.getByRole("button", { name: /돌아가기/ }));
  fireEvent.click(screen.getByRole("button", { name: /쇼핑 마치기/ }));
  expect(screen.getByAltText("연구원")).toHaveAttribute("src", "/art/stand-cloth4.png");
});

test("엘지마트에서는 소모품만 팔고 옷은 팔지 않는다", () => {
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: /새로 시작/ }));
  fireEvent.click(screen.getByRole("button", { name: /쇼핑하기/ }));
  fireEvent.click(screen.getByRole("button", { name: /엘지마트/ }));

  expect(screen.getByRole("button", { name: /마사지 기계/ })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /후드티/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /기계식 키보드/ }));
  expect(screen.getByTestId("money")).toHaveTextContent("220만 원");
  // no bought-count next to the name
  expect(screen.getByRole("button", { name: /기계식 키보드/ })).not.toHaveTextContent("×");
});

test("일정 타일은 지금 능력치와 체력으로 계산한 예상치를 보여 주고, 듀공이 그 뜻을 안내한다", () => {
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: /새로 시작/ }));
  fireEvent.click(screen.getByRole("button", { name: /일정 짜기/ }));

  // 체력 70이면 코딩 집중의 스트레스 +8은 +7로 줄어든다
  expect(screen.getByRole("button", { name: /코딩 집중/ })).toHaveTextContent("🌀+7");
  expect(screen.getByTestId("dugong-line")).toHaveTextContent("예상치");
});

/** Jan: buy the hoodie, then play four weeks of `activity`; ends on February's payday. */
function januaryOf(activity: RegExp, ...more: RegExp[][]) {
  vi.useFakeTimers();
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: /새로 시작/ }));
  fireEvent.click(screen.getByRole("button", { name: /쇼핑하기/ }));
  fireEvent.click(screen.getByRole("button", { name: /엘지패션/ }));
  fireEvent.click(screen.getByRole("button", { name: /후드티/ }));
  fireEvent.click(screen.getByRole("button", { name: /구매하기/ }));
  fireEvent.click(screen.getByRole("button", { name: /돌아가기/ }));
  fireEvent.click(screen.getByRole("button", { name: /쇼핑 마치기/ }));
  fireEvent.click(screen.getByRole("button", { name: /일정 짜기/ }));
  for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole("button", { name: activity }));
  fireEvent.click(screen.getByRole("button", { name: /시작 ▶/ }));
  for (let w = 0; w < 4; w++) act(() => vi.advanceTimersByTime(5_000));
  // later months, each a list of four one-week activities
  for (const weeks of more) {
    fireEvent.click(screen.getByRole("button", { name: /일정 짜기/ }));
    for (const name of weeks) fireEvent.click(screen.getByRole("button", { name }));
    fireEvent.click(screen.getByRole("button", { name: /시작 ▶/ }));
    for (let w = 0; w < 4; w++) act(() => vi.advanceTimersByTime(5_000));
  }
}

const dugongFace = () => document.querySelector(".dlg .por img")?.getAttribute("src");

test("스트레스가 50–79면 옷은 그대로 지친 얼굴로 서 있고, 듀공이 시무룩해져 휴식을 권하며, 2월 일정 짜기에서도 메인 화면이다", () => {
  januaryOf(/버그 해결/); // stress 20 → 68
  expect(screen.getByTestId("calendar")).toHaveTextContent("2월 · 월급날");
  expect(screen.getByAltText("연구원")).toHaveAttribute("src", "/art/stand-tired-cloth1.png");
  expect(screen.getByAltText("듀공 조력자")).toHaveAttribute("src", "/art/dugong-sad.png");
  expect(dugongFace()).toBe("/art/dugong-face-sad.png");
  expect(screen.getByTestId("dugong-line")).toHaveTextContent("휴식");

  fireEvent.click(screen.getByRole("button", { name: /일정 짜기/ }));
  expect(screen.getByAltText("연구원")).toHaveAttribute("src", "/art/stand-tired-cloth1.png");
});

test("스트레스가 80 이상이면 옷은 그대로 아픈 얼굴로 서 있고, 듀공도 아픈 모습이다", () => {
  januaryOf(/버그 해결/, [/버그 해결/, /팀 프로젝트/, /팀 프로젝트/, /팀 프로젝트/]); // stress 68 → 95
  expect(screen.getByTestId("calendar")).toHaveTextContent("3월 · 월급날");

  expect(screen.getByAltText("연구원")).toHaveAttribute("src", "/art/stand-sick-cloth1.png");
  expect(screen.getByAltText("듀공 조력자")).toHaveAttribute("src", "/art/dugong-sick.png");
  expect(dugongFace()).toBe("/art/dugong-face-sick.png");
});

test("긴급 이벤트는 상태창 없이 이벤트 배경과 선택지만 보이고, 고른 뒤 듀공이 능력치에 맞춰 결과를 설명한다", () => {
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: /새로 시작/ }));
  for (let m = 1; m <= 3; m++) {
    fireEvent.click(screen.getByRole("button", { name: /일정 짜기/ }));
    for (let i = 0; i < 2; i++) fireEvent.click(screen.getByRole("button", { name: /휴식/ }));
    fireEvent.click(screen.getByRole("button", { name: /시작 ▶/ }));
    fireEvent.click(screen.getByRole("button", { name: /남은 주 건너뛰기/ }));
  }

  expect(screen.getByTestId("curtain")).toBeInTheDocument();
  expect(screen.queryByTestId("money")).not.toBeInTheDocument();
  expect(screen.queryByTestId("condition")).not.toBeInTheDocument();
  expect(screen.queryByTestId("week-strip")).not.toBeInTheDocument();

  // after three rests 기술력 is the lowest and the others tie for best: 직접 해결 leans on 문제해결력
  fireEvent.click(screen.getByRole("button", { name: /오늘 안에 직접 해결/ }));
  expect(screen.getByTestId("dugong-line")).toHaveTextContent("대성공");
  expect(screen.getByTestId("dugong-line")).toHaveTextContent("제일 잘하는 문제해결력");
});

test("연말 평가 엔딩은 대사를 누를 때마다 한 줄씩 넘기고, 다 읽으면 까맣게 사라졌다가 처음 화면으로 돌아간다", () => {
  vi.useFakeTimers();
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: /새로 시작/ }));
  // no rests and no shopping: nothing spent all year
  for (let m = 1; m <= 12; m++) {
    fireEvent.click(screen.getByRole("button", { name: /일정 짜기/ }));
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole("button", { name: /코딩 집중/ }));
    fireEvent.click(screen.getByRole("button", { name: /시작 ▶/ }));
    fireEvent.click(screen.getByRole("button", { name: /남은 주 건너뛰기/ }));
    const choice = Object.values(EVENTS)
      .map((e) => screen.queryByRole("button", { name: new RegExp(e.choices[0].label) }))
      .find(Boolean);
    if (choice) {
      fireEvent.click(choice);
      fireEvent.click(screen.getByRole("button", { name: /월로 ▶/ }));
    }
  }
  // December ends on a black screen with one dialogue box, then the ending fades in
  expect(screen.getByTestId("year-end")).toHaveTextContent("어느덧 1년이 지났다");
  expect(screen.queryByTestId("money")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /다음 ▶/ }));
  expect(screen.getByTestId("curtain")).toBeInTheDocument();

  const line = () => screen.getByTestId("ending-line").textContent;
  const first = line();
  // salary 1900 + June hackathon 대상 prize 100
  expect(first).toContain("2,000만 원");
  fireEvent.click(screen.getByTestId("ending-line"));
  expect(line()).not.toBe(first);
  for (let i = 0; i < 6 && !screen.getByTestId("ending-fade").classList.contains("fading"); i++)
    fireEvent.click(screen.getByTestId("ending-line"));

  expect(screen.getByTestId("ending-fade")).toHaveClass("fading");
  act(() => vi.advanceTimersByTime(2_000));
  expect(screen.getByRole("button", { name: /새로 시작/ })).toBeInTheDocument();
});

test("새로 시작할 때 입력한 이름이 프로필에 표시된다", () => {
  render(<Home />);
  fireEvent.change(screen.getByLabelText("연구원 이름"), { target: { value: "서연" } });
  fireEvent.click(screen.getByRole("button", { name: /새로 시작/ }));

  expect(screen.getByTestId("researcher-name")).toHaveTextContent("서연");
  expect(screen.getByTestId("dugong-line")).toHaveTextContent("서연님");
});

test("일정을 짤 때 달력에 고른 활동이 주마다 평일에 찍힌다", () => {
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: /새로 시작/ }));
  fireEvent.click(screen.getByRole("button", { name: /일정 짜기/ }));
  fireEvent.click(screen.getByRole("button", { name: /코딩 집중/ }));
  fireEvent.click(screen.getByRole("button", { name: /휴식/ }));

  const calendar = screen.getByTestId("calendar-grid");
  const week = (n: number) => [...calendar.querySelectorAll(`[data-week="${n}"]`)].map((d) => d.textContent);
  expect(week(1)).toEqual(["1", "2⌨️", "3⌨️", "4⌨️", "5⌨️", "6⌨️", "7"]);
  expect(week(2).every((d) => d!.endsWith("☕"))).toBe(true);
  expect(week(3).every((d) => d!.endsWith("☕"))).toBe(true);
  expect(week(4)).toEqual(["22", "23", "24", "25", "26", "27", "28"]);
});

test("제목 줄의 소리 버튼으로 배경음악과 효과음을 끄고 켜며, 고른 값은 다음 방문에도 남는다", () => {
  localStorage.removeItem("em-muted");
  render(<Home />);
  const toggle = screen.getByRole("button", { name: "소리 끄기" });
  expect(toggle).toHaveAttribute("aria-pressed", "false");

  fireEvent.click(toggle);
  expect(screen.getByRole("button", { name: "소리 켜기" })).toHaveAttribute("aria-pressed", "true");
  expect(localStorage.getItem("em-muted")).toBe("1");

  fireEvent.click(screen.getByRole("button", { name: "소리 켜기" }));
  expect(localStorage.getItem("em-muted")).toBe("0");
});

test("새로 시작하면 메인 음악, 쇼핑에 들어가면 쇼핑 음악으로 바뀐다", () => {
  render(<Home />);
  const music = () => document.querySelector(".game")?.getAttribute("data-music");
  expect(music()).toBe("");
  fireEvent.click(screen.getByRole("button", { name: /새로 시작/ }));
  expect(music()).toBe("main");
  fireEvent.click(screen.getByRole("button", { name: /쇼핑하기/ }));
  expect(music()).toBe("shop");
});
