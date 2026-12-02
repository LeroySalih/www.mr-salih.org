/* Project filter: buttons[data-filter] show or hide cards[data-category]. */
export function initFilters(root = document) {
  /* Inert placeholder links go nowhere. */
  for (const link of root.querySelectorAll('a[aria-disabled="true"]'))
    link.addEventListener("click", (e) => e.preventDefault());
  const group = root.querySelector("[data-filter-group]");
  if (!group) return;
  const buttons = [...group.querySelectorAll("button[data-filter]")];
  const cards = [...root.querySelectorAll("[data-category]")];
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const filter = button.dataset.filter;
      for (const b of buttons) b.setAttribute("aria-pressed", String(b === button));
      for (const card of cards) card.hidden = filter !== "all" && card.dataset.category !== filter;
    });
  }
}
if (typeof document !== "undefined") initFilters(document);
