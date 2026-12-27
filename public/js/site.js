/* Preview only: the country drop-down in the header. nginx leaves it out of the live pages and
   ignores the cookie there (nginx/conf.d/country.conf). */
export function initCountrySwitch(root = document, reload = () => location.reload()) {
  const box = root.querySelector(".country-switch");
  if (!box) return;
  const select = box.querySelector("select");
  select.value = box.dataset.country;
  select.addEventListener("change", () => {
    root.cookie = `preview_country=${select.value}; path=/; max-age=31536000; samesite=lax`;
    reload();
  });
}
if (typeof document !== "undefined") initCountrySwitch(document);
