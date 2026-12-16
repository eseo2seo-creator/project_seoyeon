import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import Home from "@/app/page";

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
