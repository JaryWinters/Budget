/**
 * Grootboek — Google Sheets sync backend (Google Apps Script Web App)
 *
 * Wat dit doet: dit script laat een Google Sheet dienen als opslag voor je
 * Grootboek-gegevens (transacties, categorieën, budget, spaarpotjes), zodat je
 * dezelfde gegevens op meerdere toestellen (bv. ook je GSM) kan gebruiken zonder
 * telkens een JSON-bestand te moeten exporteren/importeren.
 *
 * ---- Installatie (eenmalig, ~5 minuten) ----
 * 1. Maak een nieuw, leeg Google Sheet-bestand (of gebruik een bestaand bestand
 *    dat je hiervoor wil reserveren). Geef het gerust een naam, bv. "Grootboek data".
 * 2. Ga naar Extensies (Extensions) > Apps Script.
 * 3. Verwijder de voorbeeldcode die er staat en plak in plaats daarvan de VOLLEDIGE
 *    inhoud van dit bestand.
 * 4. Verander hieronder de waarde van SYNC_TOKEN in je eigen geheime code (een
 *    willekeurige reeks tekens die alleen jij kent — dit werkt als een wachtwoord).
 * 5. Klik bovenaan op "Implementeren" (Deploy) > "Nieuwe implementatie" (New deployment).
 *    - Type: "Webtoepassing" / "Web app"
 *    - Uitvoeren als (Execute as): Ik / Me
 *    - Toegang (Who has access): Iedereen / Anyone
 *    Klik op "Implementeren" en geef toestemming wanneer Google erom vraagt.
 * 6. Kopieer de "Webtoepassing-URL" (Web app URL) die je nu krijgt — deze eindigt op
 *    "/exec". Plak die URL, samen met je SYNC_TOKEN, in Grootboek bij
 *    "Gegevens" > "Google Sheets koppelen".
 *
 * Pas je het script later aan (bv. een nieuwe versie van deze code)? Dan moet je
 * opnieuw implementeren via "Implementeren" > "Implementaties beheren" > potlood-
 * icoon > "Nieuwe versie" > Implementeren, anders gebruikt de URL nog de oude code.
 */

var SYNC_TOKEN = "verander-dit-in-een-eigen-geheime-code";

var SHEET_BANK = "Bank";
var SHEET_MEAL = "Maaltijdcheques";
var SHEET_CATS = "Categorieën";
var SHEET_BUDGET = "Budget";
var SHEET_SAVINGS = "Sparen_Saldo";
var SHEET_JARS = "Sparen_Potjes";
var SHEET_RULES = "Regels";

var TXN_HEADERS = ["id", "datum", "omschrijving", "tegenpartij", "bedrag", "categorie", "type", "notitie"];
var CAT_HEADERS = ["id", "naam", "kleur", "trefwoorden"];
var BUDGET_HEADERS = ["maand", "inkomen", "maaltijdcheques"];
var SAVINGS_HEADERS = ["saldo", "laatst_bijgewerkt"];
var JAR_HEADERS = ["id", "naam", "bedrag", "doel", "kleur"];
var RULE_HEADERS = ["tegenpartij", "categorie_id"];

function doGet(e) {
  var params = (e && e.parameter) || {};
  if (params.action === "ping") {
    return jsonOut({ ok: true, message: "Grootboek sync actief." });
  }
  if (params.action === "pull") {
    if (params.token !== SYNC_TOKEN) return jsonOut({ ok: false, error: "Ongeldig token." });
    try {
      return jsonOut({ ok: true, data: readState() });
    } catch (err) {
      return jsonOut({ ok: false, error: String(err) });
    }
  }
  return jsonOut({ ok: false, error: "Onbekende actie. Gebruik ?action=ping of ?action=pull." });
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    if (body.token !== SYNC_TOKEN) return jsonOut({ ok: false, error: "Ongeldig token." });
    writeState(body);
    return jsonOut({ ok: true, savedAt: new Date().toISOString() });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function getSheet(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  return sheet;
}

function writeRows(sheetName, headers, rows) {
  var sheet = getSheet(sheetName);
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  if (rows.length) {
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  }
}

function readRows(sheetName) {
  var sheet = getSheet(sheetName);
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  return values.slice(1).filter(function (r) { return r.join("") !== ""; });
}

function writeState(body) {
  var d = body.data || body; // accepteert {token, data:{...}} of het platte schema zelf

  var bankTxns = (d.accounts && d.accounts.bank && d.accounts.bank.transactions) || [];
  writeRows(SHEET_BANK, TXN_HEADERS, bankTxns.map(txnToRow));

  var mealTxns = (d.accounts && d.accounts.mealvoucher && d.accounts.mealvoucher.transactions) || [];
  writeRows(SHEET_MEAL, TXN_HEADERS, mealTxns.map(txnToRow));

  var cats = d.categories || [];
  writeRows(SHEET_CATS, CAT_HEADERS, cats.map(function (c) {
    return [c.id, c.name, c.color, (c.keywords || []).join(", ")];
  }));

  var months = d.months || {};
  var budgetRows = Object.keys(months).sort().map(function (m) {
    return [m, months[m].income || 0, months[m].mealVoucherBudget || 0];
  });
  writeRows(SHEET_BUDGET, BUDGET_HEADERS, budgetRows);

  var savings = d.savings || { balance: 0, jars: [] };
  writeRows(SHEET_SAVINGS, SAVINGS_HEADERS, [[savings.balance || 0, new Date().toISOString()]]);
  writeRows(SHEET_JARS, JAR_HEADERS, (savings.jars || []).map(function (j) {
    return [j.id, j.name, j.amount, j.goal === null || j.goal === undefined ? "" : j.goal, j.color];
  }));

  var rules = d.categoryRules || {};
  var ruleRows = Object.keys(rules).map(function (k) { return [k, rules[k]]; });
  writeRows(SHEET_RULES, RULE_HEADERS, ruleRows);
}

function txnToRow(t) {
  return [t.id, t.date, t.description || "", t.counterparty || "", t.amount, t.category || "", t.flow || "", t.note || ""];
}

function readState() {
  var bankTxns = readRows(SHEET_BANK).map(rowToTxn);
  var mealTxns = readRows(SHEET_MEAL).map(rowToTxn);

  var categories = readRows(SHEET_CATS).map(function (r) {
    return {
      id: String(r[0]), name: String(r[1]), color: String(r[2]),
      keywords: String(r[3] || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean)
    };
  });

  var months = {};
  readRows(SHEET_BUDGET).forEach(function (r) {
    var key = formatMonthKey(r[0]);
    if (!key) return;
    months[key] = { income: Number(r[1]) || 0, mealVoucherBudget: Number(r[2]) || 0 };
  });

  var savingsRows = readRows(SHEET_SAVINGS);
  var balance = savingsRows.length ? Number(savingsRows[0][0]) || 0 : 0;

  var jars = readRows(SHEET_JARS).map(function (r) {
    return {
      id: String(r[0]), name: String(r[1]), amount: Number(r[2]) || 0,
      goal: r[3] === "" || r[3] === undefined ? null : Number(r[3]), color: String(r[4] || "#4F7A52")
    };
  });

  var categoryRules = {};
  readRows(SHEET_RULES).forEach(function (r) { categoryRules[String(r[0])] = String(r[1]); });

  return {
    accounts: { bank: { transactions: bankTxns }, mealvoucher: { transactions: mealTxns } },
    categories: categories.length ? categories : undefined,
    categoryRules: categoryRules,
    months: months,
    savings: { balance: balance, jars: jars, balanceHistory: [] }
  };
}

function rowToTxn(r) {
  var amount = Number(r[4]) || 0;
  return {
    id: String(r[0]),
    date: formatDateCell(r[1]),
    description: String(r[2] || ""),
    counterparty: String(r[3] || ""),
    amount: amount,
    category: String(r[5] || ""),
    flow: String(r[6] || (amount < 0 ? "expense" : "income")),
    note: String(r[7] || "")
  };
}

function formatDateCell(v) {
  if (Object.prototype.toString.call(v) === "[object Date]") {
    return Utilities.formatDate(v, Session.getScriptTimeZone() || "Etc/UTC", "yyyy-MM-dd");
  }
  var s = String(v || "");
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[0] : s;
}

function formatMonthKey(v) {
  if (Object.prototype.toString.call(v) === "[object Date]") {
    return Utilities.formatDate(v, Session.getScriptTimeZone() || "Etc/UTC", "yyyy-MM");
  }
  var s = String(v || "").trim();
  var m = s.match(/^(\d{4})-(\d{2})/);
  return m ? m[1] + "-" + m[2] : null;
}
