/* Grootboek — sheetsSync.js
   Optionele cloudsynchronisatie via een Google Apps Script "web app" die aan
   jouw eigen Google Sheet hangt (zie /google-sheets-sync/Code.gs). Zonder
   configuratie doet dit bestand niets en werkt Grootboek zoals voorheen, puur
   lokaal.

   Aanpak, bewust eenvoudig gehouden:
   - De lokale cache (localStorage, via store.js) blijft bestaan zodat de app
     meteen opstart en ook offline werkt — maar de Sheet is de bedoelde
     "bron van waarheid" zodra sync aanstaat.
   - Bij opstarten wordt éénmaal de Sheet opgehaald en vergeleken met de
     lokale versie via een "lastModified"-tijdstempel: de nieuwste wint.
   - Bij elke lokale wijziging (store:changed) wordt de volledige stand,
     gedebouncet, teruggeschreven naar de Sheet.
   - Dit is "laatste wijziging wint", geen samenvoeging van gelijktijdige
     wijzigingen op twee toestellen. Voor een persoonlijk/gezins-budget is
     dat een bewuste, eenvoudige keuze — geen echte multi-user database. */
(function () {
  "use strict";

  var CONFIG_KEY = "grootboek.sync.config.v1"; // { url, token, enabled }
  var PUSH_DELAY_MS = 1500;

  function getConfig() {
    try { return JSON.parse(localStorage.getItem(CONFIG_KEY)) || null; }
    catch (e) { return null; }
  }

  function setConfig(cfg) {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
  }

  function clearConfig() {
    localStorage.removeItem(CONFIG_KEY);
  }

  function isEnabled() {
    var c = getConfig();
    return !!(c && c.enabled && c.url && c.token);
  }

  function withToken(url, token) {
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "token=" + encodeURIComponent(token);
  }

  function pull(cfgOverride) {
    var c = cfgOverride || getConfig();
    if (!c || !c.url || !c.token) return Promise.reject(new Error("Sync is niet ingesteld."));
    return fetch(withToken(c.url, c.token)).then(function (res) {
      if (!res.ok) throw new Error("Netwerkfout (" + res.status + ")");
      return res.json();
    }).then(function (json) {
      if (json && json.error) throw new Error(json.error);
      return json;
    });
  }

  function push(state, cfgOverride) {
    var c = cfgOverride || getConfig();
    if (!c || !c.url || !c.token) return Promise.reject(new Error("Sync is niet ingesteld."));
    return fetch(withToken(c.url, c.token), {
      method: "POST",
      // text/plain (i.p.v. application/json) vermijdt een CORS-preflight-
      // verzoek, dat Apps Script web apps niet goed afhandelen. De body is
      // wel gewoon JSON — Code.gs parset die zelf.
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(state)
    }).then(function (res) {
      if (!res.ok) throw new Error("Netwerkfout (" + res.status + ")");
      return res.json();
    }).then(function (json) {
      if (json && json.error) throw new Error(json.error);
      return json;
    });
  }

  function testConnection(cfgOverride) {
    return pull(cfgOverride).then(function () { return true; });
  }

  var pushTimer = null;
  var syncing = false;
  var applyingRemote = false; // onderdrukt een onnodige push meteen na het overnemen van de Sheet
  var lastError = null;
  var lastSyncedAt = null;

  function setStatus(status, err) {
    lastError = err || null;
    window.dispatchEvent(new CustomEvent("sync:status", { detail: { status: status, error: lastError, lastSyncedAt: lastSyncedAt } }));
  }

  function schedulePush() {
    if (applyingRemote || !isEnabled()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(runPush, PUSH_DELAY_MS);
  }

  function runPush() {
    if (!isEnabled() || syncing) return Promise.resolve();
    syncing = true;
    setStatus("syncing");
    return push(Store.get()).then(function () {
      syncing = false;
      lastSyncedAt = new Date().toISOString();
      setStatus("synced");
    }, function (e) {
      syncing = false;
      console.error("Synchroniseren naar Sheet mislukt", e);
      setStatus("error", e);
    });
  }

  // Bij opstarten: haal de Sheet op en vergelijk met de lokale cache. Faalt
  // dit (geen internet, verkeerde URL/code, ...) dan werkt de app gewoon
  // verder met de lokale gegevens — sync is nooit een harde vereiste.
  function syncOnLoad() {
    if (!isEnabled()) return Promise.resolve();
    setStatus("syncing");
    return pull().then(function (remote) {
      var local = Store.get();
      var remoteTime = (remote && remote.lastModified) || "";
      var localTime = local.lastModified || "";
      if (remoteTime > localTime) {
        applyingRemote = true;
        Store.replaceAll(remote);
        applyingRemote = false;
        lastSyncedAt = new Date().toISOString();
        setStatus("synced");
        return { adopted: "remote" };
      }
      if (localTime > remoteTime) {
        return runPush().then(function () { return { adopted: "local" }; });
      }
      lastSyncedAt = new Date().toISOString();
      setStatus("synced");
      return { adopted: "none" };
    }, function (e) {
      console.warn("Kon niet synchroniseren met Sheet, ga verder met lokale gegevens.", e);
      setStatus("offline", e);
      return { adopted: "none", offline: true };
    });
  }

  window.addEventListener("store:changed", schedulePush);

  window.SheetsSync = {
    getConfig: getConfig,
    setConfig: setConfig,
    clearConfig: clearConfig,
    isEnabled: isEnabled,
    testConnection: testConnection,
    syncOnLoad: syncOnLoad,
    forcePush: runPush,
    pull: pull
  };
})();
