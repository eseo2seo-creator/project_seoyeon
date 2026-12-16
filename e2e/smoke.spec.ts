import { expect, test } from "@playwright/test";

test("시작 화면에서 새로 시작하면 1월 월급날 화면이 나온다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("엔지니어 메이커");
  await page.getByRole("button", { name: /새로 시작/ }).click();
  await expect(page.getByTestId("payday")).toContainText("보유금 100만 원 → 250만 원");
});
