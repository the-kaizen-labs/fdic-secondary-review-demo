export const BASE = process.env.BASE ?? "http://localhost:3100";
export const meta = (flow, persona) => ({
  app: "FDIC Deposit Insurance Determination · Secondary Review",
  flow,
  persona,
  repo: "Kaizen prototype · synthetic data",
  sha: process.env.SHA,
  date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
});
// Hide the Next.js dev badge before the app boots.
export const initScript = () => {
  const s = document.createElement("style");
  s.textContent = "nextjs-portal{display:none!important}";
  document.documentElement.appendChild(s);
};
export async function openTab(take, page, name) {
  const tab = page.getByRole("tab", { name });
  await take.click(tab, { ax: 0.5 });
  await take.pause(700);
}
export async function confirmDialog(take, page, label) {
  const dlg = page.getByRole("alertdialog").or(page.getByRole("dialog")).last();
  await dlg.waitFor();
  await take.pause(600);
  const note = dlg.locator("textarea");
  await take.spotlightOn("note", note);
  await take.pause(1600);
  take.spotlightOff();
  await take.click(dlg.getByRole("button", { name: label, exact: true }), { ax: 0.5 });
  await page.locator("[data-sonner-toast]").first().waitFor();
  await take.pause(900);
}
