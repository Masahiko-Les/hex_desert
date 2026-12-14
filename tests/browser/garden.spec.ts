import { expect, test, type Page } from "@playwright/test";

async function enter(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "砂漠へ向かう" }).click();
  await expect(page.getByRole("navigation")).toBeVisible();
}

test("first-visit story, exact sample statistics, overview, zoom and settings replay", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await enter(page);
  await expect(page.locator(".hex-tile")).toHaveCount(100);
  await expect(page.locator(".stat-number")).toHaveText(["10粒", "6通", "4か所"]);
  await page.screenshot({ path: `test-results/garden-${test.info().project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: "マップを拡大", exact: true }).click();
  await expect(page.locator(".hex-map")).toHaveAttribute("style", "width: 150%;");
  await page.getByRole("button", { name: "マップを全体表示" }).click();
  await expect(page.locator(".hex-map")).toHaveAttribute("style", "width: 100%;");
  await page.reload();
  await expect(page.getByRole("navigation")).toBeVisible();
  await expect(page.getByRole("button", { name: "砂漠へ向かう" })).toHaveCount(0);
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await page.getByRole("button", { name: "オープニングをもう一度見る" }).click();
  await expect(page.getByText("ここには、広大な砂漠があります。")).toBeVisible();
  expect(errors).toEqual([]);
});

test("two roles grow a seed into a bloom, and extra support preserves the flowers", async ({ page }) => {
  await enter(page);
  await page.getByRole("button", { name: /^土地 No\.001/ }).click();
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("textbox");
  await expect(dialog).toBeVisible();
  await input.fill("　 \n");
  await expect(dialog.getByRole("button", { name: "種をまく", exact: false })).toBeDisabled();
  await expect(input).toHaveAttribute("maxlength", "500");
  await input.fill("いつか、小さな庭をつくりたいです。");
  await dialog.getByRole("button", { name: "種をまく", exact: false }).click();
  await expect(dialog.locator(".stage-label")).toHaveText("種");
  await page.reload();
  await page.getByRole("button", { name: /^土地 No\.001/ }).click();
  await expect(dialog.locator(".stage-label")).toHaveText("種");
  await expect(dialog.getByRole("textbox")).toHaveCount(0);
  await dialog.getByRole("button", { name: "応援する人", exact: true }).click();
  await dialog.getByRole("textbox").fill("その小さな一歩を応援しています。");
  await dialog.getByRole("button", { name: "優しい言葉を届ける", exact: false }).click();
  await expect(dialog.locator(".stage-label")).toHaveText("つぼみ");
  await dialog.getByRole("textbox").fill("ゆっくり育てていきましょう。");
  await dialog.getByRole("button", { name: "優しい言葉を届ける", exact: false }).click();
  await expect(dialog.locator(".message-card")).toHaveCount(2);
  await expect(dialog.getByRole("button", { name: /ありがとうを返す/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: "種をまいた人", exact: true }).click();
  await dialog.getByRole("button", { name: /ありがとうを返す/ }).first().click();
  await expect(dialog.getByRole("textbox")).toHaveAttribute("maxlength", "300");
  await dialog.getByRole("textbox").fill("ありがとう。少し勇気が出ました。");
  await dialog.getByRole("button", { name: "ありがとうを返す", exact: false }).last().click();
  await expect(dialog.locator(".stage-label")).toHaveText("花畑");
  await expect(dialog.locator(".thanks-card")).toHaveCount(1);
  await expect(dialog.locator(".bloom-note")).toContainText("この土地に花が咲きました。");
  await dialog.getByRole("button", { name: "応援する人", exact: true }).click();
  await dialog.getByRole("textbox").fill("すてきな花が咲きましたね。");
  await dialog.getByRole("button", { name: "優しい言葉を届ける", exact: false }).click();
  await expect(dialog.locator(".stage-label")).toHaveText("花畑");
  await expect(dialog.locator(".message-card")).toHaveCount(3);
  await dialog.getByRole("button", { name: "種をまいた人", exact: true }).click();
  await dialog.getByRole("button", { name: "モーダルを閉じる" }).click();
  await expect(page.locator(".stat-number")).toHaveText(["11粒", "9通", "5か所"]);
  await page.getByRole("button", { name: /^届いた言葉/ }).click();
  await expect(page.locator(".tile-list-item")).toHaveCount(3);
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await page.getByRole("button", { name: "デモをリセットする" }).click();
  await page.getByRole("button", { name: "最初の大地に戻す", exact: true }).click();
  await page.getByRole("button", { name: "大地", exact: true }).click();
  await expect(page.locator(".stat-number")).toHaveText(["10粒", "6通", "4か所"]);
});

test("keyboard selection, modal focus containment and Escape restoration", async ({ page }) => {
  await enter(page);
  const tile = page.locator("#map-tile-045");
  await tile.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#map-tile-046")).toBeFocused();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  }
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Shift+Tab");
    expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("#map-tile-046")).toBeFocused();
});

test("all 100 tiles fit narrow screens and backdrop closes a tile", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await enter(page);
  const geometry = await page.locator(".hex-map").evaluate(svg => {
    const box = svg.getBoundingClientRect();
    return { left: box.left, right: box.right, width: window.innerWidth, overflow: document.documentElement.scrollWidth > window.innerWidth,
      allInside: [...svg.querySelectorAll("polygon")].every(polygon => { const tile = polygon.getBoundingClientRect(); return tile.left >= box.left && tile.right <= box.right && tile.top >= box.top && tile.bottom <= box.bottom; }) };
  });
  expect(geometry.overflow).toBe(false); expect(geometry.allInside).toBe(true);
  expect(geometry.left).toBeGreaterThanOrEqual(0); expect(geometry.right).toBeLessThanOrEqual(geometry.width);
  await page.getByRole("button", { name: /^土地 No\.100/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.mouse.click(2, 2);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
