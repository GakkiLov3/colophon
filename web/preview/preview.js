(function () {
  var root = document.documentElement;
  function stored(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }
  function store(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {}
  }
  function initialLang() {
    var value = stored("colophon.locale");
    if (value === "zh" || value === "en") return value;
    return (navigator.language || "zh").toLowerCase().indexOf("zh") === 0 ? "zh" : "en";
  }
  function syncThemeColor() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    var color = getComputedStyle(root).getPropertyValue("--bg").trim();
    if (color) meta.setAttribute("content", color);
  }
  function applyLang(next) {
    root.dataset.lang = next;
    root.lang = next === "zh" ? "zh-CN" : "en";
    var title = root.getAttribute("data-title-" + next);
    if (title) document.title = title;
    var desc = root.getAttribute("data-desc-" + next);
    var meta = document.querySelector('meta[name="description"]');
    if (meta && desc) meta.setAttribute("content", desc);
    document.querySelectorAll("[data-lang-toggle]").forEach(function (button) {
      button.setAttribute("aria-label", next === "zh" ? "Switch to English" : "切换到中文");
      button.textContent = next === "zh" ? "EN" : "中文";
    });
  }
  function initialTheme() {
    var value = stored("colophon.mode");
    if (value === "light" || value === "dark") return value;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function applyTheme(next) {
    root.dataset.theme = next;
    root.style.colorScheme = next;
    document.querySelectorAll("[data-theme-toggle]").forEach(function (button) {
      button.setAttribute("aria-pressed", next === "dark" ? "true" : "false");
      button.setAttribute("aria-label", next === "dark" ? "Switch to light mode" : "Switch to dark mode");
    });
    if (next === "dark") root.dataset.theme = "dark";
    syncThemeColor();
  }

  applyLang(initialLang());
  applyTheme(initialTheme());

  document.addEventListener("click", function (event) {
    var target = event.target.closest ? event.target.closest("[data-lang-toggle],[data-theme-toggle]") : null;
    if (!target) return;
    if (target.hasAttribute("data-lang-toggle")) {
      var nextLang = root.dataset.lang === "zh" ? "en" : "zh";
      store("colophon.locale", nextLang);
      applyLang(nextLang);
    } else {
      var nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
      store("colophon.mode", nextTheme);
      applyTheme(nextTheme);
    }
  });

  // Preview tabs for the app concept pages: deep links through the URL hash.
  document.querySelectorAll("[data-tabs]").forEach(function (group) {
    var buttons = Array.prototype.slice.call(group.querySelectorAll("[data-tab]"));
    var panels = Array.prototype.slice.call(document.querySelectorAll("[data-panel]"));
    if (buttons.length === 0) return;
    function activate(name, writeHash) {
      if (!buttons.some(function (b) { return b.getAttribute("data-tab") === name; })) return;
      buttons.forEach(function (button) {
        var active = button.getAttribute("data-tab") === name;
        button.setAttribute("aria-selected", active ? "true" : "false");
        button.tabIndex = active ? 0 : -1;
      });
      panels.forEach(function (panel) {
        panel.hidden = panel.getAttribute("data-panel") !== name;
      });
      if (writeHash) {
        try {
          history.replaceState(null, "", "#" + name);
        } catch (e) {}
      }
      var currentSide = document.querySelectorAll("[data-go-tab]");
      currentSide.forEach(function (link) {
        if (link.getAttribute("data-go-tab") === name) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
    }
    buttons.forEach(function (button, index) {
      button.addEventListener("click", function () {
        activate(button.getAttribute("data-tab"), true);
      });
      button.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        var next = buttons[(index + (event.key === "ArrowRight" ? 1 : buttons.length - 1)) % buttons.length];
        next.focus();
        activate(next.getAttribute("data-tab"), true);
      });
    });
    document.querySelectorAll("[data-go-tab]").forEach(function (link) {
      link.addEventListener("click", function (event) {
        event.preventDefault();
        activate(link.getAttribute("data-go-tab"), true);
        var panel = document.querySelector('[data-panel="' + link.getAttribute("data-go-tab") + '"]');
        var tab = group.querySelector('[data-tab="' + link.getAttribute("data-go-tab") + '"]');
        (tab || panel || group).focus();
      });
    });
    var initial = (location.hash || "").replace(/^#/, "");
    activate(buttons.some(function (b) { return b.getAttribute("data-tab") === initial; }) ? initial : buttons[0].getAttribute("data-tab"), false);
  });
})();
