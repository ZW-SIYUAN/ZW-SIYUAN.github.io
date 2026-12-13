/* Use the site's own theme and search data without loading Bootstrap or jQuery in the paper. */
(() => {
  const header = document.querySelector("#navbar");
  const menu = header.querySelector("#navbarNav");
  const button = header.querySelector(".navbar-toggler");
  const search = document.querySelector("ninja-keys");
  const appearance = header.querySelector("#light-toggle");
  header.setAttribute("aria-label", "Personal website");
  header.querySelector(".active > a")?.setAttribute("aria-current", "location");
  const setMenu = (open) => {
    button.setAttribute("aria-expanded", String(open));
    button.classList.toggle("collapsed", !open);
    menu.classList.toggle("show", open);
  };
  button.addEventListener("click", () => setMenu(!menu.classList.contains("show")));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.classList.contains("show")) {
      setMenu(false);
      button.focus();
    }
  });
  document.addEventListener("click", (e) => {
    if (!header.contains(e.target) || e.target.closest("a")) setMenu(false);
  });
  matchMedia("(min-width: 992px)").addEventListener("change", () => setMenu(false));
  header.classList.add("menu-ready");
  if (search) {
    header.querySelector("#search-toggle")?.setAttribute("aria-label", "Search this website");
    search.classList.toggle("dark", document.documentElement.dataset.theme === "dark");
    window.openSearchModal = async () => {
      setMenu(false);
      await customElements.whenDefined("ninja-keys");
      search.open();
    };
  }
  if (appearance) {
    const syncTheme = () => {
      const theme = document.documentElement.dataset.themeSetting || "system";
      const label = "Change theme (currently " + theme + ")";
      appearance.title = label;
      appearance.setAttribute("aria-label", label);
    };
    syncTheme();
    new MutationObserver(syncTheme).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme-setting"],
    });
  }
})();
