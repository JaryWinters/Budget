/* Grootboek — dataview.js
   Grootboek werkt standaard volledig lokaal in je browser (geen server).
   Deze pagina is het vangnet: een back-up maken/terugzetten, en optioneel
   cloudsynchronisatie via je eigen Google Sheet inschakelen. */
(function () {
  "use strict";

  function setTopbar() {
    document.getElementById("page-subtitle").textContent = SheetsSync.isEnabled()
      ? "Je gegevens synchroniseren via je eigen Google Sheet \u2014 beheer dat hier."
      : "Al je gegevens staan enkel lokaal in deze browser \u2014 maak hier een back-up.";
    document.getElementById("topbar-actions").innerHTML = "";
  }

  function render(container) {
    setTopbar();
    var d = Store.get();
    var bankCount = d.accounts.bank.transactions.length;
    var mvCount = d.accounts.mealvoucher.transactions.length;
    var sizeKb = Math.round((JSON.stringify(d).length / 1024) * 10) / 10;
    var syncEnabled = SheetsSync.isEnabled();
    var cfg = SheetsSync.getConfig() || {};

    container.innerHTML =
      '<div class="card" style="border-color:var(--forest);">' +
      '<div class="flex gap-10" style="align-items:flex-start;">' + Icon("info") +
      '<p class="text-sm" style="margin:0;">' + (syncEnabled
        ? "Cloudsync staat aan: je gegevens worden bewaard in je eigen Google Sheet en automatisch bijgewerkt op elk toestel waar je inlogt met dezelfde Sheet-koppeling. Maak voor de zekerheid toch af en toe een lokale back-up."
        : "Grootboek draait standaard volledig in je browser: er is geen verplichte server en niets wordt ergens geüpload, tenzij je hieronder zelf cloudsync inschakelt. Zonder sync verlaten je gegevens dit apparaat niet vanzelf \u2014 maak dus regelmatig een back-up, zeker voor je van toestel wisselt of je browsergegevens wist.") +
      "</p></div></div>" +

      '<div class="card mt-14" id="sync-card">' +
      '<div class="section-head"><div><h2>Cloudsynchronisatie (Google Sheets)</h2>' +
      '<div class="hint">Optioneel \u2014 synchroniseer over meerdere toestellen via een Google Sheet die van jou blijft.</div></div>' +
      '<span class="badge" id="sync-status-badge" style="' + (syncEnabled ? "" : "display:none;") + '"></span>' +
      "</div>" +
      (syncEnabled ? syncEnabledHTML(cfg) : syncSetupHTML(cfg)) +
      "</div>" +

      '<div class="grid-2 mt-14">' +
      '<div class="card">' +
      '<div class="section-head"><h2>Back-up maken</h2></div>' +
      '<div class="grid-3" style="grid-template-columns:repeat(3,1fr);">' +
      statTile("Banktransacties", bankCount) + statTile("Maaltijdcheques", mvCount) + statTile("Grootte", sizeKb + " kB") +
      '</div>' +
      '<button class="btn btn-primary btn-block mt-14" id="btn-export">' + Icon("download") + ' Exporteer back-up (.json)</button>' +
      '</div>' +
      '<div class="card">' +
      '<div class="section-head"><h2>Back-up terugzetten</h2></div>' +
      '<p class="text-sm text-soft">Kies een eerder geëxporteerd back-upbestand. Dit vervangt al je huidige gegevens in deze browser' + (syncEnabled ? " \u00e9n bij de volgende synchronisatie ook in je Google Sheet" : "") + '.</p>' +
      '<input type="file" id="import-file" accept=".json,application/json" style="display:none;">' +
      '<button class="btn btn-secondary btn-block mt-8" id="btn-import">' + Icon("upload") + ' Kies back-upbestand\u2026</button>' +
      '</div></div>' +

      '<div class="card mt-14" style="border-color:var(--clay);">' +
      '<div class="section-head"><div><h2 style="color:var(--clay);">Gevarenzone</h2><div class="hint">Dit kan niet ongedaan worden gemaakt.</div></div></div>' +
      '<button class="btn btn-danger" id="btn-reset">' + Icon("trash") + ' Alle gegevens wissen</button>' +
      '</div>';

    wireBackupButtons(container);
    wireSyncCard(container);
  }

  function syncSetupHTML(cfg) {
    return (
      '<p class="text-sm text-soft mt-8">Maak een kopie van een Google Sheet met een klein "Apps Script" erin (zie README \u2014 kopieer/plak-klaar, geen Google Cloud-account nodig), en vul hier de web-app-URL en je geheime code in.</p>' +
      '<div class="field mt-8"><label>Web-app-URL</label><input class="input" id="sync-url" placeholder="https://script.google.com/macros/s/.../exec" value="' + Util.escapeHtml(cfg.url || "") + '"></div>' +
      '<div class="field mt-8"><label>Geheime code</label><input class="input" id="sync-token" type="password" placeholder="dezelfde code als SHARED_SECRET in Code.gs" value="' + Util.escapeHtml(cfg.token || "") + '"></div>' +
      '<div class="flex gap-10 mt-8">' +
      '<button type="button" class="btn btn-secondary" id="btn-sync-test">' + Icon("refresh") + " Verbinding testen</button>" +
      '<button type="button" class="btn btn-primary" id="btn-sync-enable">' + Icon("check") + " Sync inschakelen</button>" +
      "</div>" +
      '<div class="text-sm mt-8" id="sync-test-result"></div>'
    );
  }

  function syncEnabledHTML(cfg) {
    return (
      '<div class="text-sm mt-8" id="sync-test-result"></div>' +
      '<div class="flex gap-10 mt-8">' +
      '<button type="button" class="btn btn-secondary" id="btn-sync-now">' + Icon("refresh") + " Nu synchroniseren</button>" +
      '<button type="button" class="btn btn-ghost" id="btn-sync-disable">Sync loskoppelen</button>' +
      "</div>" +
      '<p class="help-text mt-8">Web-app-URL: <code style="word-break:break-all;">' + Util.escapeHtml(cfg.url || "") + "</code></p>"
    );
  }

  function wireSyncCard(container) {
    var badge = container.querySelector("#sync-status-badge");
    function paintBadge(status) {
      if (!badge) return;
      var map = { syncing: ["Synchroniseren\u2026", ""], synced: ["Gesynchroniseerd", "badge-green"], error: ["Sync mislukt", "badge-red"], offline: ["Offline", "badge-red"] };
      var m = map[status] || ["", ""];
      badge.textContent = m[0];
      badge.className = "badge " + m[1];
      badge.style.display = m[0] ? "" : "none";
    }
    window.addEventListener("sync:status", function (e) { paintBadge(e.detail && e.detail.status); });
    if (SheetsSync.isEnabled()) paintBadge("synced");

    var testBtn = container.querySelector("#btn-sync-test");
    if (testBtn) {
      testBtn.addEventListener("click", function () {
        var url = container.querySelector("#sync-url").value.trim();
        var token = container.querySelector("#sync-token").value.trim();
        var resultEl = container.querySelector("#sync-test-result");
        if (!url || !token) { resultEl.textContent = "Vul eerst een URL en een code in."; return; }
        resultEl.textContent = "Bezig met testen\u2026";
        SheetsSync.testConnection({ url: url, token: token }).then(function () {
          resultEl.innerHTML = "\u2713 Verbinding gelukt.";
        }).catch(function (e) {
          resultEl.textContent = "Mislukt: " + e.message;
        });
      });
    }

    var enableBtn = container.querySelector("#btn-sync-enable");
    if (enableBtn) {
      enableBtn.addEventListener("click", function () {
        var url = container.querySelector("#sync-url").value.trim();
        var token = container.querySelector("#sync-token").value.trim();
        if (!url || !token) { UI.toast("Vul eerst een URL en een code in."); return; }
        SheetsSync.setConfig({ url: url, token: token, enabled: true });
        UI.toast("Sync ingeschakeld, eerste synchronisatie loopt\u2026");
        SheetsSync.syncOnLoad().then(function () {
          App.refreshCurrentPage();
          App.renderNav();
        });
      });
    }

    var nowBtn = container.querySelector("#btn-sync-now");
    if (nowBtn) {
      nowBtn.addEventListener("click", function () {
        var resultEl = container.querySelector("#sync-test-result");
        resultEl.textContent = "Bezig\u2026";
        SheetsSync.forcePush().then(function () { resultEl.textContent = "\u2713 Gesynchroniseerd."; });
      });
    }

    var disableBtn = container.querySelector("#btn-sync-disable");
    if (disableBtn) {
      disableBtn.addEventListener("click", function () {
        UI.confirmDialog({
          title: "Sync loskoppelen?",
          message: "Grootboek stopt met synchroniseren naar je Google Sheet. Je lokale gegevens in deze browser blijven gewoon staan; de Sheet zelf wordt niet gewist.",
          okLabel: "Loskoppelen"
        }).then(function (ok) {
          if (!ok) return;
          SheetsSync.clearConfig();
          UI.toast("Sync losgekoppeld.");
          App.refreshCurrentPage();
          App.renderNav();
        });
      });
    }
  }

  function wireBackupButtons(container) {
    container.querySelector("#btn-export").addEventListener("click", exportBackup);
    var fileInput = container.querySelector("#import-file");
    container.querySelector("#btn-import").addEventListener("click", function () { fileInput.click(); });
    fileInput.addEventListener("change", function () {
      if (fileInput.files[0]) importBackup(fileInput.files[0], container);
    });
    container.querySelector("#btn-reset").addEventListener("click", function () {
      UI.confirmDialog({
        title: "Alle gegevens wissen?",
        message: "Alle transacties, categorie\u00ebn, budgetten en spaarpotjes worden definitief verwijderd uit deze browser" + (SheetsSync.isEnabled() ? " \u00e9n, bij de volgende synchronisatie, ook uit je Google Sheet" : "") + ". Maak eerst een back-up als je twijfelt.",
        danger: true, okLabel: "Ja, alles wissen"
      }).then(function (ok) {
        if (!ok) return;
        Store.reset();
        UI.toast("Alle gegevens gewist.");
        App.state.month = Util.currentMonthKey();
        App.navigate("dashboard");
      });
    });
  }

  function statTile(label, value) {
    return '<div class="stat-tile"><div class="stat-label">' + label + '</div><div class="stat-value" style="font-size:17px;">' + value + "</div></div>";
  }

  function exportBackup() {
    var d = Store.get();
    var blob = new Blob([JSON.stringify(d, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    var stamp = Util.todayISO();
    a.href = url;
    a.download = "grootboek-backup-" + stamp + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    UI.toast("Back-up gedownload.");
  }

  function importBackup(file, container) {
    var reader = new FileReader();
    reader.onload = function () {
      var parsed;
      try {
        parsed = JSON.parse(reader.result);
      } catch (e) {
        UI.toast("Dit bestand is geen geldige back-up.");
        return;
      }
      UI.confirmDialog({
        title: "Back-up terugzetten?",
        message: "Je huidige gegevens in deze browser worden overschreven met de inhoud van dit back-upbestand.",
        danger: true, okLabel: "Terugzetten"
      }).then(function (ok) {
        if (!ok) return;
        Store.replaceAll(parsed);
        UI.toast("Back-up teruggezet.");
        App.refreshCurrentPage();
      });
    };
    reader.readAsText(file);
  }

  window.DataView = { render: render };
})();
