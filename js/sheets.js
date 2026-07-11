/* Grootboek — sheets.js
   Sync with a Google Apps Script Web App backed by a Google Sheet, so the same data
   is available on any device without manual JSON export/import. Config (URL, token)
   is kept in its own localStorage key — deliberately separate from Store's data blob,
   so it never gets wiped by "reset data", never gets pushed into the sheet itself, and
   never triggers the auto-push loop when it changes. See /google-sheets/Code.gs. */
(function () {
  "use strict";

  var CONFIG_KEY = "grootboek.sync.config.v1";

  function loadConfig() {
    try {
      var raw = localStorage.getItem(CONFIG_KEY);
      return raw ? JSON.parse(raw) : { url: "", token: "", autoSync: true, lastSyncedAt: null, lastError: null };
    } catch (e) {
      return { url: "", token: "", autoSync: true, lastSyncedAt: null, lastError: null };
    }
  }

  function saveConfig(cfg) {
    try { localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg)); } catch (e) { /* ignore */ }
  }

  function getStatus() { return loadConfig(); }

  function isConfigured() {
    var c = loadConfig();
    return !!(c.url && c.token);
  }

  function setConfig(url, token) {
    var c = loadConfig();
    c.url = (url || "").trim();
    c.token = (token || "").trim();
    saveConfig(c);
  }

  function setAutoSync(enabled) {
    var c = loadConfig();
    c.autoSync = !!enabled;
    saveConfig(c);
  }

  function markSynced(ok, error) {
    var c = loadConfig();
    if (ok) { c.lastSyncedAt = new Date().toISOString(); c.lastError = null; }
    else { c.lastError = error || "Onbekende fout"; }
    saveConfig(c);
  }

  function ping() {
    var c = loadConfig();
    if (!c.url) return Promise.reject(new Error("Er is nog geen Web App-URL ingesteld."));
    return fetch(c.url + "?action=ping").then(function (r) {
      if (!r.ok) throw new Error("Server antwoordde met status " + r.status);
      return r.json();
    });
  }

  function push() {
    var c = loadConfig();
    if (!isConfigured()) return Promise.reject(new Error("Google Sheets is nog niet gekoppeld."));
    var payload = Object.assign({ token: c.token }, Store.get());
    return fetch(c.url, { method: "POST", body: JSON.stringify(payload) })
      .then(function (r) { return r.json(); })
      .then(function (json) {
        if (!json.ok) { markSynced(false, json.error); throw new Error(json.error || "Opslaan naar Google Sheets is mislukt."); }
        markSynced(true);
        return json;
      }, function (err) {
        markSynced(false, err.message);
        throw err;
      });
  }

  function pull() {
    var c = loadConfig();
    if (!isConfigured()) return Promise.reject(new Error("Google Sheets is nog niet gekoppeld."));
    var url = c.url + "?action=pull&token=" + encodeURIComponent(c.token);
    return fetch(url).then(function (r) { return r.json(); }).then(function (json) {
      if (!json.ok) { markSynced(false, json.error); throw new Error(json.error || "Ophalen van Google Sheets is mislukt."); }
      markSynced(true);
      return json.data;
    }, function (err) {
      markSynced(false, err.message);
      throw err;
    });
  }

  var pushTimer = null;
  function scheduleAutoPush() {
    var c = loadConfig();
    if (!c.url || !c.token || !c.autoSync) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      push().catch(function (err) { console.warn("Automatische synchronisatie mislukt:", err); });
    }, 4000);
  }

  function isLocalDataEmpty() {
    var d = Store.get();
    return d.accounts.bank.transactions.length === 0 &&
      d.accounts.mealvoucher.transactions.length === 0 &&
      d.savings.jars.length === 0 &&
      Object.keys(d.months).length === 0;
  }

  // Called once on boot: if this browser has no local data yet but Sheets is
  // configured, assume this is a "new device" and pull automatically rather than
  // silently overwriting anything (which only happens when there's nothing to lose).
  function attemptSilentPullIfEmpty() {
    if (!isConfigured() || !isLocalDataEmpty()) return Promise.resolve(false);
    return pull().then(function (data) {
      Store.replaceAll(data);
      return true;
    }).catch(function (err) {
      console.warn("Automatisch ophalen bij lege data mislukt:", err);
      return false;
    });
  }

  window.Sheets = {
    isConfigured: isConfigured,
    setConfig: setConfig,
    setAutoSync: setAutoSync,
    getStatus: getStatus,
    ping: ping,
    push: push,
    pull: pull,
    scheduleAutoPush: scheduleAutoPush,
    attemptSilentPullIfEmpty: attemptSilentPullIfEmpty
  };
})();
