import { test, expect } from "@playwright/test";
import { translate } from "@academy/core/content";

for (const width of [360, 1440])
  for (const theme of ["light", "dark"] as const)
    for (const locale of ["si", "en"] as const) {
      test(`${width} / ${theme} / ${locale}`, async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({
          colorScheme: theme,
          reducedMotion: "reduce",
        });
        await page.addInitScript(
          (lang) =>
            localStorage.setItem("integral.locale", JSON.stringify(lang)),
          locale,
        );
        for (const path of ["/", "/student", "/admin"]) {
          await page.goto(path);
          await expect(page.locator("html")).toHaveAttribute("lang", locale);
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          await page.evaluate(() => document.fonts.ready);
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= window.innerWidth,
            ),
          ).toBe(true);
          await page.screenshot({
            path: info.outputPath((path.slice(1) || "landing") + ".png"),
          });
        }
        await page.goto("/student");
        await page
          .getByText(translate(locale, "hint"), { exact: true })
          .click();
        await expect(
          page.getByText(translate(locale, "hintText")),
        ).toBeVisible();
        for (const key of ["pos", "neg"] as const)
          await page.getByLabel(translate(locale, key)).check();
        const answer = page.getByRole("spinbutton");
        await answer.fill("2");
        await page
          .getByRole("button", { name: translate(locale, "check") })
          .click();
        await expect(page.getByRole("status")).toHaveText(
          translate(locale, "wrong"),
        );
        await answer.fill("4");
        await page
          .getByRole("button", { name: translate(locale, "check") })
          .click();
        await expect(page.getByRole("status")).toHaveText(
          translate(locale, "right"),
        );
      });
    }
test("Review outcomes and editable brand persist", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByRole("button", { name: "Next pending request" }).click();
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await expect(page.getByText("Add a reason for the learner.")).toBeVisible();
  await page.getByLabel("Review note").fill("Sample correction");
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await page.getByRole("button", { name: "Next pending request" }).click();
  await page.getByLabel("Review note").fill("Please check reference");
  await page.getByRole("button", { name: "Request information" }).click();
  await expect(page.getByText("All sample requests reviewed")).toBeVisible();
  await page.getByLabel("Academy name").fill("Demo Academy");
  await page.getByLabel("Tagline").fill("Explore mathematics");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Academy name")).toHaveValue("Demo Academy");
  await page.getByRole("button", { name: /A02/ }).click();
  await expect(page.getByText("Sample correction")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Explore mathematics",
  );
});
test("Theme, language and mobile navigation", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: /Theme/ }).click();
  await page.getByRole("button", { name: /Theme/ }).click();
  await page.getByRole("button", { name: "සිංහල" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("lang", "si");
  await page.getByRole("button", { name: translate("si", "menu") }).click();
  await page
    .getByRole("link", { name: translate("si", "student"), exact: true })
    .click();
  await expect(page).toHaveURL(/student$/);
});
