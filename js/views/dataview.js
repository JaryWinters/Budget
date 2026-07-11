/* Grootboek — dataview.js
   Everything in Grootboek lives locally by default. This page connects it to a
   Google Sheet (via a small Apps Script Web App you deploy once — see
   /google-sheets/Code.gs) so the same data follows you across devices, plus a
   manual JSON backup as a secondary safety net. */
(function () {
  "use strict";

  function setTopbar() {
    document.getElementById("page-subtitle").textContent = "Koppel Google Sheets om je gegevens overal te gebruiken, of maak een handmatige back-up.";
    document.getElementById("topbar-actions").innerHTML = "";
  }

  function render(container) {
    setTopbar();
    var d = Store.get();
    var bankCount = d.accounts.bank.transactions.length;
    var mvCount = d.accounts.mealvoucher.transactions.length;
    var sizeKb = Math.round((JSON.stringify(d).length / 1024) * 10) / 10;
    var sync = Sheets.getStatus();
    var configured = Sheets.isConfigured();

    container.innerHTML =
      sheetsCardHTML(sync, configured) +
      instructionsCardHTML() +
      '<div class="card mt-14">' +
      '<div class="section-head"><div><h2>Handmatige back-up (.json)</h2><div class="hint">Extra vangnet naast Google Sheets \u2014 handig vlak voor je iets groots verandert.</div></div></div>' +
      '<div class="grid-3" style="grid-template-columns:repeat(3,1fr);">' +
      statTile("Banktransacties", bankCount) + statTile("Maaltijdcheques", mvCount) + statTile("Grootte", sizeKb + " kB") +
      '</div>' +
      '<div class="flex gap-10 mt-14" style="flex-wrap:wrap;">' +
      '<button class="btn btn-secondary" id="btn-export">' + Icon("download") + ' Exporteer back-up (.json)</button>' +
      '<input type="file" id="import-file" accept=".json,application/json" style="display:none;">' +
      '<button class="btn btn-secondary" id="btn-import">' + Icon("upload") + ' Kies back-upbestand\u2026</button>' +
      '</div></div>' +

      '<div class="card mt-14" style="border-color:var(--clay);">' +
      '<div class="section-head"><div><h2 style="color:var(--clay);">Gevarenzone</h2><div class="hint">Dit kan niet ongedaan worden gemaakt.</div></div></div>' +
      '<button class="btn btn-danger" id="btn-reset">' + Icon("trash") + ' Alle lokale gegevens wissen</button>' +
      '</div>';

    wireSheetsCard(container);
    container.querySelector("#btn-export").addEventListener("click", exportBackup);
    var fileInput = container.querySelector("#import-file");
    container.querySelector("#btn-import").addEventListener("click", function () { fileInput.click(); });
    fileInput.addEventListener("change", function () {
      if (fileInput.files[0]) importBackup(fileInput.files[0], container);
    });
    container.querySelector("#btn-reset").addEventListener("click", function () {
      UI.confirmDialog({
        title: "Alle gegevens wissen?",
        message: "Alle transacties, categorie\u00ebn, budgetten en spaarpotjes worden definitief verwijderd uit deze browser. Dit heeft geen invloed op een gekoppelde Google Sheet. Maak eerst een back-up als je twijfelt.",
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

  // ---- Google Sheets sync ----
  function sheetsCardHTML(sync, configured) {
    var statusLine;
    if (!configured) {
      statusLine = '<div class="sync-status"><span class="sync-dot off"></span>Nog niet gekoppeld.</div>';
    } else if (sync.lastError) {
      statusLine = '<div class="sync-status"><span class="sync-dot err"></span>Laatste synchronisatie mislukt: ' + Util.escapeHtml(sync.lastError) + '</div>';
    } else if (sync.lastSyncedAt) {
      statusLine = '<div class="sync-status"><span class="sync-dot ok"></span>Laatst gesynchroniseerd: ' + relativeTime(sync.lastSyncedAt) + '</div>';
    } else {
      statusLine = '<div class="sync-status"><span class="sync-dot off"></span>Gekoppeld, nog niet gesynchroniseerd.</div>';
    }

    return '<div class="card" style="border-color:var(--brand);">' +
      '<div class="section-head"><div><h2>Google Sheets koppelen</h2>' +
      '<div class="hint">Zo blijven je gegevens overal beschikbaar \u2014 ook op je GSM \u2014 zonder telkens een JSON-bestand te exporteren.</div></div></div>' +
      '<form id="sheets-form">' +
      '<div class="field"><label>Web App-URL</label>' +
      '<input class="input mono" name="url" placeholder="https://script.google.com/macros/s/.../exec" value="' + Util.escapeHtml(sync.url || "") + '"></div>' +
      '<div class="field"><label>Token</label>' +
      '<input class="input mono" name="token" type="password" placeholder="je geheime code uit Code.gs" value="' + Util.escapeHtml(sync.token || "") + '"></div>' +
      '<label class="checkbox-row mt-8" style="margin-bottom:14px;"><input type="checkbox" name="autoSync" ' + (sync.autoSync !== false ? "checked" : "") + '> Automatisch synchroniseren na elke wijziging</label>' +
      '<div class="flex gap-8" style="flex-wrap:wrap;">' +
      '<button type="submit" class="btn btn-primary">' + Icon("check") + ' Opslaan</button>' +
      '<button type="button" class="btn btn-secondary" id="btn-ping">' + Icon("refresh") + ' Verbinding testen</button>' +
      (configured ? '<button type="button" class="btn btn-secondary" id="btn-push">' + Icon("download") + ' Nu opslaan naar Sheets</button>' : "") +
      (configured ? '<button type="button" class="btn btn-secondary" id="btn-pull">' + Icon("upload") + ' Nu ophalen van Sheets</button>' : "") +
      (configured ? '<button type="button" class="btn btn-ghost" id="btn-disconnect">Ontkoppelen</button>' : "") +
      '</div>' +
      '<div class="mt-14">' + statusLine + '</div>' +
      '</form></div>';
  }

  function instructionsCardHTML() {
    return '<div class="card mt-14">' +
      '<div class="section-head"><div><h2 style="font-size:15px;">Hoe stel ik dit in?</h2>' +
      '<div class="hint">Eenmalig, ongeveer 5 minuten.</div></div></div>' +
      '<ol class="text-sm text-soft" style="margin:0; padding-left:20px; display:flex; flex-direction:column; gap:6px;">' +
      '<li>Maak een nieuw, leeg Google Sheet-bestand aan.</li>' +
      '<li>Ga naar <strong>Extensies</strong> &gt; <strong>Apps Script</strong>.</li>' +
      '<li>Plak de inhoud van <code>google-sheets/Code.gs</code> (bijgeleverd bij deze app) in het script.</li>' +
      '<li>Verander <code>SYNC_TOKEN</code> bovenaan het script in je eigen geheime code.</li>' +
      '<li><strong>Implementeren</strong> &gt; <strong>Nieuwe implementatie</strong> &gt; type "Webtoepassing" \u2014 Uitvoeren als: Ik \u2014 Toegang: Iedereen.</li>' +
      '<li>Kopieer de Web App-URL (eindigt op <code>/exec</code>) en je token naar de velden hierboven.</li>' +
      '</ol></div>';
  }

  function relativeTime(iso) {
    var diffMs = Date.now() - new Date(iso).getTime();
    var mins = Math.round(diffMs / 60000);
    if (mins < 1) return "zonet";
    if (mins < 60) return mins + " min geleden";
    var hours = Math.round(mins / 60);
    if (hours < 24) return hours + " u geleden";
    var d = new Date(iso);
    return Util.formatDateNL(d.toISOString().slice(0, 10)) + " om " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  }

  function wireSheetsCard(container) {
    var form = container.querySelector("#sheets-form");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      Sheets.setConfig(fd.get("url"), fd.get("token"));
      Sheets.setAutoSync(fd.get("autoSync") === "on");
      UI.toast("Instellingen opgeslagen.");
      render(container);
    });

    var pingBtn = container.querySelector("#btn-ping");
    pingBtn.addEventListener("click", function () {
      var fd = new FormData(form);
      Sheets.setConfig(fd.get("url"), fd.get("token"));
      setBusy(pingBtn, true);
      Sheets.ping().then(function (res) {
        setBusy(pingBtn, false);
        UI.toast(res.ok ? "Verbinding gelukt \u2014 het script antwoordt." : "Verbinding gelukt, maar het script meldt een probleem.");
      }).catch(function (err) {
        setBusy(pingBtn, false);
        UI.toast("Verbinding mislukt: " + err.message);
      });
    });

    var pushBtn = container.querySelector("#btn-push");
    if (pushBtn) pushBtn.addEventListener("click", function () {
      setBusy(pushBtn, true);
      Sheets.push().then(function () {
        setBusy(pushBtn, false);
        UI.toast("Opgeslagen naar Google Sheets.");
        render(container);
      }).catch(function (err) {
        setBusy(pushBtn, false);
        UI.toast("Opslaan mislukt: " + err.message);
        render(container);
      });
    });

    var pullBtn = container.querySelector("#btn-pull");
    if (pullBtn) pullBtn.addEventListener("click", function () {
      UI.confirmDialog({
        title: "Ophalen van Google Sheets?",
        message: "Je huidige lokale gegevens in deze browser worden vervangen door wat er in de gekoppelde Google Sheet staat.",
        danger: true, okLabel: "Ophalen"
      }).then(function (ok) {
        if (!ok) return;
        setBusy(pullBtn, true);
        Sheets.pull().then(function (data) {
          setBusy(pullBtn, false);
          Store.replaceAll(data);
          UI.toast("Gegevens opgehaald van Google Sheets.");
          App.refreshCurrentPage();
        }).catch(function (err) {
          setBusy(pullBtn, false);
          UI.toast("Ophalen mislukt: " + err.message);
        });
      });
    });

    var disconnectBtn = container.querySelector("#btn-disconnect");
    if (disconnectBtn) disconnectBtn.addEventListener("click", function () {
      UI.confirmDialog({
        title: "Ontkoppelen?",
        message: "Grootboek stopt met synchroniseren. Er wordt niets gewist uit je Google Sheet of uit deze browser.",
        okLabel: "Ontkoppelen"
      }).then(function (ok) {
        if (!ok) return;
        Sheets.setConfig("", "");
        UI.toast("Ontkoppeld van Google Sheets.");
        render(container);
      });
    });
  }

  function setBusy(btn, busy) {
    btn.disabled = busy;
    btn.style.opacity = busy ? 0.6 : "";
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
