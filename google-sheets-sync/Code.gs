/* Grootboek — Code.gs
   Dit script hoort in een Apps Script-project dat gekoppeld is aan JOUW EIGEN
   Google Sheet (Extensies > Apps Script vanuit de Sheet zelf). Het draait
   volledig binnen jouw eigen Google-account — er is geen apart Google Cloud-
   project, geen OAuth-inlogscherm en geen kost aan verbonden.

   Wat het doet:
   - GET  -> stuurt de volledige inhoud van de Sheet terug als JSON.
   - POST -> ontvangt de volledige inhoud als JSON en schrijft die terug naar
     de Sheet (elk onderdeel in zijn eigen tabblad, dat automatisch wordt
     aangemaakt bij de eerste keer).
   - Beide vereisen de geheime code hieronder als ?token=... — zonder de
     juiste code krijg je gewoon een foutmelding terug.

   Installatie: zie de INSTALLATIE.md in dezelfde map.
*/

// ============================================================================
// 1. Verzin hier je eigen, lange, willekeurige geheime code (bv. via
//    https://www.uuidgenerator.net/) en vul dezelfde code in bij Grootboek
//    zelf (Gegevens-pagina). Behandel hem als een wachtwoord.
// ============================================================================
var SHARED_SECRET = "VERVANG-DIT-DOOR-EEN-EIGEN-GEHEIME-CODE";

var SHEET_NAMES = {
  bank: "Bank",
  mealvoucher: "Maaltijdcheques",
  categories: "Categorieën",
  categoryRules: "CategorieRegels",
  months: "Maandbudgetten",
  jars: "Spaarpotjes",
  savingsHistory: "SpaarSaldo",
  settings: "Instellingen",
  csvProfiles: "CsvProfielen"
};

var TXN_COLUMNS = ["id", "date", "description", "counterparty", "amount", "category", "flow", "incomeStatus", "source", "note", "fingerprint", "importedAt"];
var CATEGORY_COLUMNS = ["id", "name", "icon", "color", "keywords"];
var RULE_COLUMNS = ["key", "categoryId"];
var MONTH_COLUMNS = ["monthKey", "income", "mealVoucherBudget"];
var JAR_COLUMNS = ["id", "name", "amount", "goal", "color"];
var SAVINGS_HISTORY_COLUMNS = ["date", "balance", "note"];
var SETTINGS_COLUMNS = ["key", "value"];
var CSV_PROFILE_COLUMNS = ["id", "name", "account", "headerSignature", "mappingJson"];

// ---- Web app entry points ----------------------------------------------

function doGet(e) {
  if (!checkAuth_(e)) return jsonResponse_({ error: "Ongeldige of ontbrekende code." });
  try {
    return jsonResponse_(readState_());
  } catch (err) {
    return jsonResponse_({ error: "Lezen mislukt: " + err.message });
  }
}

function doPost(e) {
  if (!checkAuth_(e)) return jsonResponse_({ error: "Ongeldige of ontbrekende code." });
  var payload;
  try {
    payload = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonResponse_({ error: "Kon de ontvangen gegevens niet lezen (geen geldige JSON)." });
  }
  try {
    // Eén schrijfbeurt tegelijk, zodat twee toestellen die toevallig op
    // hetzelfde moment synchroniseren elkaar niet halverwege overschrijven.
    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      writeState_(payload);
    } finally {
      lock.releaseLock();
    }
    return jsonResponse_({ ok: true });
  } catch (err) {
    return jsonResponse_({ error: "Schrijven mislukt: " + err.message });
  }
}

function checkAuth_(e) {
  var token = (e && e.parameter && e.parameter.token) || "";
  return SHARED_SECRET.length > 10 && token === SHARED_SECRET;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---- Lezen: Sheet -> JSON -------------------------------------------------

function readState_() {
  var bank = readTable_(SHEET_NAMES.bank, TXN_COLUMNS).map(coerceTxnRow_);
  var meal = readTable_(SHEET_NAMES.mealvoucher, TXN_COLUMNS).map(coerceTxnRow_);

  var categories = readTable_(SHEET_NAMES.categories, CATEGORY_COLUMNS).map(function (c) {
    c.keywords = c.keywords ? String(c.keywords).split("|").map(function (s) { return s.trim(); }).filter(Boolean) : [];
    return c;
  });

  var categoryRules = {};
  readTable_(SHEET_NAMES.categoryRules, RULE_COLUMNS).forEach(function (r) {
    if (r.key) categoryRules[String(r.key)] = r.categoryId;
  });

  var months = {};
  readTable_(SHEET_NAMES.months, MONTH_COLUMNS).forEach(function (r) {
    if (r.monthKey) months[String(r.monthKey)] = { income: Number(r.income) || 0, mealVoucherBudget: Number(r.mealVoucherBudget) || 0 };
  });

  var jars = readTable_(SHEET_NAMES.jars, JAR_COLUMNS).map(function (j) {
    j.amount = Number(j.amount) || 0;
    j.goal = j.goal === "" || j.goal === null || j.goal === undefined ? null : Number(j.goal);
    return j;
  });

  var history = readTable_(SHEET_NAMES.savingsHistory, SAVINGS_HISTORY_COLUMNS).map(function (h) {
    h.date = formatDate_(h.date);
    h.balance = Number(h.balance) || 0;
    return h;
  });
  history.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }); // nieuwste eerst
  var balance = history.length ? history[0].balance : 0;

  var settingsRows = readTable_(SHEET_NAMES.settings, SETTINGS_COLUMNS);
  var settings = {};
  settingsRows.forEach(function (r) { settings[r.key] = r.value; });

  var csvProfiles = readTable_(SHEET_NAMES.csvProfiles, CSV_PROFILE_COLUMNS).map(function (p) {
    var headerSignature = [];
    var mapping = {};
    try { headerSignature = JSON.parse(p.headerSignature || "[]"); } catch (e) { /* laat leeg bij ongeldige JSON */ }
    try { mapping = JSON.parse(p.mappingJson || "{}"); } catch (e) { /* idem */ }
    return { id: p.id, name: p.name, account: p.account, headerSignature: headerSignature, mapping: mapping };
  });

  return {
    schemaVersion: 1,
    accounts: { bank: { transactions: bank }, mealvoucher: { transactions: meal } },
    categories: categories,
    categoryRules: categoryRules,
    months: months,
    savings: { balance: balance, balanceHistory: history, jars: jars },
    csvProfiles: csvProfiles,
    settings: { theme: settings.theme || "auto", onboarded: String(settings.onboarded) === "true" },
    lastModified: settings.lastModified ? String(settings.lastModified) : ""
  };
}

function coerceTxnRow_(t) {
  t.date = formatDate_(t.date);
  t.amount = Number(t.amount) || 0;
  t.importedAt = t.importedAt ? String(t.importedAt) : null;
  t.incomeStatus = t.incomeStatus === "" ? null : t.incomeStatus;
  return t;
}

// Sheets zet een cel die er als datum uitziet soms automatisch om naar een
// JS Date-object bij het lezen. Grootboek verwacht overal een platte
// "YYYY-MM-DD"-string, dus zetten we dat hier recht.
function formatDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone() || "Etc/UTC", "yyyy-MM-dd");
  return v ? String(v) : "";
}

// ---- Schrijven: JSON -> Sheet ---------------------------------------------

function writeState_(state) {
  writeTable_(SHEET_NAMES.bank, TXN_COLUMNS, (state.accounts && state.accounts.bank && state.accounts.bank.transactions) || []);
  writeTable_(SHEET_NAMES.mealvoucher, TXN_COLUMNS, (state.accounts && state.accounts.mealvoucher && state.accounts.mealvoucher.transactions) || []);

  writeTable_(SHEET_NAMES.categories, CATEGORY_COLUMNS, (state.categories || []).map(function (c) {
    return { id: c.id, name: c.name, icon: c.icon, color: c.color, keywords: (c.keywords || []).join("|") };
  }));

  var ruleRows = Object.keys(state.categoryRules || {}).map(function (k) {
    return { key: k, categoryId: state.categoryRules[k] };
  });
  writeTable_(SHEET_NAMES.categoryRules, RULE_COLUMNS, ruleRows);

  var monthRows = Object.keys(state.months || {}).map(function (k) {
    var m = state.months[k] || {};
    return { monthKey: k, income: m.income || 0, mealVoucherBudget: m.mealVoucherBudget || 0 };
  });
  writeTable_(SHEET_NAMES.months, MONTH_COLUMNS, monthRows);

  writeTable_(SHEET_NAMES.jars, JAR_COLUMNS, (state.savings && state.savings.jars) || []);
  writeTable_(SHEET_NAMES.savingsHistory, SAVINGS_HISTORY_COLUMNS, (state.savings && state.savings.balanceHistory) || []);

  var settingsRows = [
    { key: "theme", value: (state.settings && state.settings.theme) || "auto" },
    { key: "onboarded", value: !!(state.settings && state.settings.onboarded) },
    { key: "lastModified", value: state.lastModified || new Date().toISOString() }
  ];
  writeTable_(SHEET_NAMES.settings, SETTINGS_COLUMNS, settingsRows);

  var profileRows = (state.csvProfiles || []).map(function (p) {
    return { id: p.id, name: p.name, account: p.account, headerSignature: JSON.stringify(p.headerSignature || []), mappingJson: JSON.stringify(p.mapping || {}) };
  });
  writeTable_(SHEET_NAMES.csvProfiles, CSV_PROFILE_COLUMNS, profileRows);
}

// ---- Generieke tabel-helpers (1 tabblad = 1 lijst met records) -----------

function getOrCreateSheet_(name, columns) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, columns.length).setValues([columns]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readTable_(name, columns) {
  var sheet = getOrCreateSheet_(name, columns);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, columns.length).getValues();
  return values
    .filter(function (row) { return row.some(function (cell) { return cell !== "" && cell !== null; }); })
    .map(function (row) {
      var obj = {};
      columns.forEach(function (col, i) { obj[col] = row[i]; });
      return obj;
    });
}

function writeTable_(name, columns, rows) {
  var sheet = getOrCreateSheet_(name, columns);
  sheet.getRange(1, 1, 1, columns.length).setValues([columns]);
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow > 1 && lastCol > 0) sheet.getRange(2, 1, lastRow - 1, lastCol).clearContent();
  if (!rows.length) return;
  var values = rows.map(function (r) {
    return columns.map(function (col) {
      var v = r[col];
      if (v === undefined || v === null) return "";
      if (typeof v === "object") return JSON.stringify(v);
      return v;
    });
  });
  sheet.getRange(2, 1, values.length, columns.length).setValues(values);
}
