/* Grootboek — app.js
   App shell: sidebar/tabbar nav, router, theme toggle, boot sequence. */
(function () {
  "use strict";

  var ROUTES = [
    { id: "dashboard", label: "Overzicht", icon: "dashboard", render: function (c) { Dashboard.render(c); } },
    { id: "bank", label: "Bankrekening", icon: "bank", render: function (c) { TxnView.render(c, "bank"); } },
    { id: "mealvoucher", label: "Maaltijdcheques", icon: "meal", render: function (c) { TxnView.render(c, "mealvoucher"); } },
    { id: "budget", label: "Budget", icon: "budget", render: function (c) { BudgetView.render(c); } },
    { id: "savings", label: "Sparen", icon: "savings", render: function (c) { SavingsView.render(c); } },
    { id: "categories", label: "Categorie\u00ebn", icon: "categories", render: function (c) { CategoriesView.render(c); } },
    { id: "data", label: "Gegevens", icon: "data", render: function (c) { DataView.render(c); } }
  ];

  var state = { route: "dashboard", month: Util.currentMonthKey() };

  function routeById(id) { return ROUTES.find(function (r) { return r.id === id; }) || ROUTES[0]; }

  function renderNav() {
    var sidebarList = document.getElementById("sidebar-nav");
    var tabbar = document.getElementById("tabbar");
    var pending = Transactions.pendingIncomeCount("bank");
    sidebarList.innerHTML = ROUTES.map(function (r) {
      return '<li><button class="nav-link ' + (r.id === state.route ? "active" : "") + '" data-route="' + r.id + '">' +
        Icon(r.icon) + "<span>" + r.label + "</span>" +
        (r.id === "bank" && pending ? '<span class="nav-badge">' + pending + "</span>" : "") +
        "</button></li>";
    }).join("");
    tabbar.innerHTML = ROUTES.map(function (r) {
      return '<button class="tabbar-link ' + (r.id === state.route ? "active" : "") + '" data-route="' + r.id + '">' +
        Icon(r.icon) + "<span>" + r.label.split(" ")[0] + "</span></button>";
    }).join("");
    document.querySelectorAll("[data-route]").forEach(function (btn) {
      btn.addEventListener("click", function () { navigate(btn.getAttribute("data-route")); });
    });
  }

  function navigate(routeId) {
    state.route = routeId;
    location.hash = routeId;
    renderNav();
    renderPage();
    var contentEl = document.getElementById("content");
    if (contentEl.scrollTo) contentEl.scrollTo(0, 0); else contentEl.scrollTop = 0;
    if (window.scrollTo) window.scrollTo(0, 0);
  }

  function renderPage() {
    var route = routeById(state.route);
    document.getElementById("page-title").textContent = route.label;
    var content = document.getElementById("content");
    content.innerHTML = "";
    route.render(content);
  }

  function refreshCurrentPage() {
    renderNav();
    renderPage();
  }

  function applyTheme(theme) {
    var root = document.documentElement;
    if (theme === "auto") {
      root.removeAttribute("data-theme");
    } else {
      root.setAttribute("data-theme", theme);
    }
    var isDark = theme === "dark" || (theme === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    var btn = document.getElementById("theme-toggle-icon");
    if (btn) btn.innerHTML = Icon(isDark ? "sun" : "moon");
  }

  function wireThemeToggle() {
    var btn = document.getElementById("theme-toggle");
    btn.addEventListener("click", function () {
      var d = Store.get();
      var current = d.settings.theme || "auto";
      var isDark = current === "dark" || (current === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      var next = isDark ? "light" : "dark";
      d.settings.theme = next;
      Store.save();
      applyTheme(next);
    });
  }

  var SYNC_ICONS = { syncing: "refresh", synced: "check", error: "alert", offline: "alert" };
  var SYNC_LABELS = { syncing: "Synchroniseren\u2026", synced: "Gesynchroniseerd", error: "Sync mislukt", offline: "Offline" };

  function wireSyncIndicator() {
    var btn = document.getElementById("sync-indicator");
    if (!window.SheetsSync) return;
    btn.addEventListener("click", function () { navigate("data"); });
    function refresh(status) {
      if (!SheetsSync.isEnabled()) { btn.style.display = "none"; return; }
      btn.style.display = "";
      var s = status || "synced";
      document.getElementById("sync-indicator-icon").innerHTML = Icon(SYNC_ICONS[s] || "check");
      document.getElementById("sync-indicator-label").textContent = SYNC_LABELS[s] || "Sync";
      btn.title = "Cloudsync (Google Sheets): " + (SYNC_LABELS[s] || s);
      btn.classList.toggle("sync-error", s === "error" || s === "offline");
    }
    window.addEventListener("sync:status", function (e) { refresh(e.detail && e.detail.status); });
    refresh(SheetsSync.isEnabled() ? "synced" : null);
  }

  function boot() {
    Store.load();
    var d = Store.get();
    applyTheme(d.settings.theme || "auto");
    wireThemeToggle();
    wireSyncIndicator();

    var hashRoute = location.hash.replace("#", "");
    if (hashRoute && routeById(hashRoute)) state.route = hashRoute;

    renderNav();
    renderPage();

    window.addEventListener("hashchange", function () {
      var r = location.hash.replace("#", "");
      if (r && routeById(r) && r !== state.route) { state.route = r; renderNav(); renderPage(); }
    });

    window.addEventListener("store:saveerror", function () {
      UI.toast("Opslaan mislukt \u2014 mogelijk is de opslagruimte van je browser vol.");
    });

    if (window.SheetsSync && SheetsSync.isEnabled()) {
      SheetsSync.syncOnLoad().then(function (result) {
        if (result && result.adopted === "remote") refreshCurrentPage();
      });
    }
  }

  window.App = {
    state: state,
    navigate: navigate,
    refreshCurrentPage: refreshCurrentPage,
    renderNav: renderNav
  };

  document.addEventListener("DOMContentLoaded", boot);
})();
