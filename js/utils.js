/* Grootboek — utils.js
   Small stateless helpers shared across modules. Attached to window.Util. */
(function () {
  "use strict";

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0, v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  var CURRENCY_FMT = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
  var NUMBER_FMT = new Intl.NumberFormat("nl-BE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function formatCurrency(n) {
    if (n === null || n === undefined || isNaN(n)) return "€ 0,00";
    return CURRENCY_FMT.format(n);
  }

  function formatSignedCurrency(n) {
    var sign = n > 0 ? "+" : "";
    return sign + formatCurrency(n);
  }

  function formatNumber(n) {
    return NUMBER_FMT.format(n || 0);
  }

  // Parse a "human" amount string that may use comma or dot as decimal separator,
  // and dot/space/comma as thousands separator (Belgian bank exports vary a lot).
  function parseAmount(raw) {
    if (raw === null || raw === undefined) return NaN;
    if (typeof raw === "number") return raw;
    var s = String(raw).trim();
    if (s === "") return NaN;
    s = s.replace(/[€\s]/g, "");
    var neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    if (s.indexOf("-") === 0) { neg = true; s = s.slice(1); }
    if (s.indexOf("+") === 0) { s = s.slice(1); }
    var lastComma = s.lastIndexOf(",");
    var lastDot = s.lastIndexOf(".");
    if (lastComma > -1 && lastDot > -1) {
      if (lastComma > lastDot) {
        s = s.replace(/\./g, "").replace(",", ".");
      } else {
        s = s.replace(/,/g, "");
      }
    } else if (lastComma > -1) {
      // Only comma present: decide if it's decimal (2 digits after) or thousands
      var afterComma = s.length - lastComma - 1;
      if (afterComma === 2) s = s.replace(",", ".");
      else s = s.replace(/,/g, "");
    } else if (lastDot > -1) {
      var afterDot = s.length - lastDot - 1;
      if (afterDot !== 2) s = s.replace(/\./g, "");
    }
    var n = parseFloat(s);
    if (isNaN(n)) return NaN;
    return neg ? -n : n;
  }

  // Parse a date string in many possible formats into an ISO yyyy-mm-dd string.
  // formatHint: 'DMY' | 'YMD' | 'MDY' | 'auto'
  function parseDateToISO(raw, formatHint) {
    if (!raw) return null;
    var s = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    var m = s.match(/^(\d{1,4})[\/\-.](\d{1,2})[\/\-.](\d{1,4})$/);
    if (!m) return null;
    var a = m[1], b = m[2], c = m[3];
    var year, month, day;
    if (a.length === 4) { year = a; month = b; day = c; }
    else if (c.length === 4) {
      if (formatHint === "MDY") { month = a; day = b; }
      else { day = a; month = b; }
      year = c;
    } else {
      // 2-digit year fallback
      year = "20" + c;
      if (formatHint === "MDY") { month = a; day = b; }
      else { day = a; month = b; }
    }
    month = ("0" + parseInt(month, 10)).slice(-2);
    day = ("0" + parseInt(day, 10)).slice(-2);
    if (parseInt(month, 10) > 12) { var t = month; month = day; day = t; }
    return year + "-" + month + "-" + day;
  }

  var MONTHS_NL = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
  var MONTHS_NL_SHORT = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

  function monthKey(isoDate) {
    return isoDate ? isoDate.slice(0, 7) : null;
  }

  function monthLabel(monthKeyStr) {
    if (!monthKeyStr) return "";
    var parts = monthKeyStr.split("-");
    var y = parseInt(parts[0], 10), m = parseInt(parts[1], 10);
    return MONTHS_NL[m - 1] + " " + y;
  }

  function monthLabelShort(monthKeyStr) {
    var parts = monthKeyStr.split("-");
    var y = parseInt(parts[0], 10), m = parseInt(parts[1], 10);
    return MONTHS_NL_SHORT[m - 1] + " '" + String(y).slice(2);
  }

  function formatDateNL(isoDate) {
    if (!isoDate) return "";
    var parts = isoDate.split("-");
    return parts[2] + "/" + parts[1] + "/" + parts[0];
  }

  function formatDateLong(isoDate) {
    if (!isoDate) return "";
    var parts = isoDate.split("-");
    var d = parseInt(parts[2], 10), m = parseInt(parts[1], 10);
    return d + " " + MONTHS_NL[m - 1];
  }

  function currentMonthKey() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2);
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }

  function addMonths(monthKeyStr, delta) {
    var parts = monthKeyStr.split("-");
    var y = parseInt(parts[0], 10), m = parseInt(parts[1], 10) - 1;
    m += delta;
    y += Math.floor(m / 12);
    m = ((m % 12) + 12) % 12;
    return y + "-" + ("0" + (m + 1)).slice(-2);
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function debounce(fn, wait) {
    var t;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  }

  function el(html) {
    var t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  function normalizeText(s) {
    return (s || "").toString().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ").trim();
  }

  // Simple string hash for dedupe fingerprints
  function hashStr(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) {
      h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
    }
    return (h >>> 0).toString(36);
  }

  window.Util = {
    uuid: uuid,
    formatCurrency: formatCurrency,
    formatSignedCurrency: formatSignedCurrency,
    formatNumber: formatNumber,
    parseAmount: parseAmount,
    parseDateToISO: parseDateToISO,
    monthKey: monthKey,
    monthLabel: monthLabel,
    monthLabelShort: monthLabelShort,
    formatDateNL: formatDateNL,
    formatDateLong: formatDateLong,
    currentMonthKey: currentMonthKey,
    todayISO: todayISO,
    addMonths: addMonths,
    escapeHtml: escapeHtml,
    debounce: debounce,
    el: el,
    normalizeText: normalizeText,
    hashStr: hashStr
  };
})();
