// Display preferences: theme and text size. Loaded in <head> after store.js so the saved
// choice is applied before the page paints.
(function () {
  const THEMES = [
    { key: "light", label: "Light" },
    { key: "dark", label: "Dark" },
    { key: "contrast", label: "High contrast" },
  ];
  const SIZES = [
    { key: "90", label: "Small (90%)" },
    { key: "100", label: "Normal (100%)" },
    { key: "125", label: "Large (125%)" },
    { key: "150", label: "Extra large (150%)" },
  ];

  // Demo mode shows presenter tools (guided tour, reset, simulated event time). ?demo=1 or ?demo=0 sets it.
  const fromUrl = new URLSearchParams(location.search).get("demo");
  if (fromUrl === "1" || fromUrl === "0") Store.set("demoMode", fromUrl === "1");
  const demo = () => Store.get("demoMode", false);

  function apply() {
    const theme = Store.get("theme", "light");
    const size = Store.get("textSize", "100");
    document.documentElement.dataset.theme = THEMES.some((t) => t.key === theme) ? theme : "light";
    document.documentElement.dataset.text = SIZES.some((s) => s.key === size) ? size : "100";
  }

  function set(kind, value) {
    Store.set(kind === "theme" ? "theme" : "textSize", value);
    apply();
  }

  apply();
  function setDemo(on) {
    Store.set("demoMode", Boolean(on));
  }

  window.Prefs = { THEMES, SIZES, set, demo, setDemo, theme: () => document.documentElement.dataset.theme, size: () => document.documentElement.dataset.text };
})();
