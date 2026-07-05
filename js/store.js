/* Grootboek — store.js
   LocalStorage-backed data layer. Single source of truth for app state.
   Alles staat standaard lokaal (geen verplichte server). Optioneel kan
   sheetsSync.js deze data synchroniseren met een Google Sheet — zie
   Gegevens-pagina voor die instelling. */
(function () {
  "use strict";

  var STORAGE_KEY = "grootboek.data.v1";
  var SCHEMA_VERSION = 1;

  var DEFAULT_CATEGORIES = [
    { id: "cat-boodschappen", name: "Boodschappen", icon: "shopping-cart", color: "#3F7250", keywords: ["colruyt", "delhaize", "aldi", "lidl", "carrefour", "okay", "spar", "intermarche", "cora", "makro"] },
    { id: "cat-huur", name: "Huur & Hypotheek", icon: "home", color: "#1B4B43", keywords: ["huur", "hypotheek"] },
    { id: "cat-nuts", name: "Nutsvoorzieningen", icon: "bolt", color: "#AD7B21", keywords: ["luminus", "engie", "electrabel", "eneco", "telenet", "proximus", "orange belgium", "base ", "vivaqua", "farys", "water-link", "fluvius"] },
    { id: "cat-transport", name: "Transport & Brandstof", icon: "car", color: "#3B6E93", keywords: ["shell", "total", "esso", "q8", "lukoil", "nmbs", "sncb", "delijn", "de lijn", "uber", "cambio", "bolt.eu", "parking"] },
    { id: "cat-verzekering", name: "Verzekeringen", icon: "shield", color: "#5C4A9C", keywords: ["verzekering", "ethias", "axa", "dvv", "allianz", "baloise", "belfius insurance", "ag insurance"] },
    { id: "cat-gezondheid", name: "Gezondheid", icon: "heart", color: "#B14C7E", keywords: ["apotheek", "dokter", "huisarts", "tandarts", "mutualiteit", "ziekenfonds", "kine", "cm ", "partena"] },
    { id: "cat-vrijetijd", name: "Vrije tijd & Abonnementen", icon: "play", color: "#C08A2E", keywords: ["netflix", "spotify", "steam", "kinepolis", "cinema", "disney+", "youtube premium", "playstation", "xbox"] },
    { id: "cat-restaurant", name: "Restaurant & Take-away", icon: "utensils", color: "#A6432D", keywords: ["restaurant", "cafe", "deliveroo", "uber eats", "takeaway", "brasserie", "frituur", "bistro"] },
    { id: "cat-kleding", name: "Kleding & Verzorging", icon: "shirt", color: "#8A6A9E", keywords: ["h&m", "zara", "zalando", "jbc", "kapper", "kruidvat", "ici paris"] },
    { id: "cat-kinderen", name: "Kinderen & Onderwijs", icon: "book", color: "#3B8B7E", keywords: ["school", "crèche", "kinderopvang", "creche"] },
    { id: "cat-cadeaus", name: "Cadeaus & Giften", icon: "gift", color: "#C46A8E", keywords: ["cadeau", "bol.com", "coolblue"] },
    { id: "cat-sparen", name: "Sparen & Overschrijvingen", icon: "piggy-bank", color: "#4F7A52", keywords: ["spaarrekening", "sparen"] },
    { id: "cat-overig", name: "Overig", icon: "dot", color: "#8B9689", keywords: [] }
  ];

  function defaultData() {
    return {
      schemaVersion: SCHEMA_VERSION,
      accounts: { bank: { transactions: [] }, mealvoucher: { transactions: [] } },
      categories: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)),
      categoryRules: {},
      months: {},
      savings: { balance: 0, balanceHistory: [], jars: [] },
      csvProfiles: [],
      settings: { theme: "auto", onboarded: false },
      // Tijdstip (ISO) van de laatste lokale wijziging. Wordt gebruikt door de
      // optionele Google Sheets-synchronisatie om te bepalen of de lokale cache
      // dan wel de Sheet de nieuwste versie bevat ("laatste wijziging wint").
      lastModified: ""
    };
  }

  var data = null;

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) { data = defaultData(); return data; }
      var parsed = JSON.parse(raw);
      data = migrate(parsed);
      return data;
    } catch (e) {
      console.error("Kon opgeslagen data niet laden, start met lege data.", e);
      data = defaultData();
      return data;
    }
  }

  function migrate(parsed) {
    var d = defaultData();
    // Shallow-merge with defaults so any missing keys from older versions are backfilled.
    d.accounts = parsed.accounts || d.accounts;
    if (!d.accounts.bank) d.accounts.bank = { transactions: [] };
    if (!d.accounts.mealvoucher) d.accounts.mealvoucher = { transactions: [] };
    d.categories = parsed.categories && parsed.categories.length ? parsed.categories : d.categories;
    d.categoryRules = parsed.categoryRules || {};
    d.months = parsed.months || {};
    d.savings = parsed.savings || d.savings;
    if (!d.savings.jars) d.savings.jars = [];
    if (!d.savings.balanceHistory) d.savings.balanceHistory = [];
    d.csvProfiles = parsed.csvProfiles || [];
    d.settings = Object.assign({ theme: "auto", onboarded: false }, parsed.settings || {});
    d.lastModified = parsed.lastModified || "";
    return d;
  }

  var saveTimer = null;
  function save() {
    try {
      data.lastModified = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      window.dispatchEvent(new CustomEvent("store:changed"));
    } catch (e) {
      console.error("Opslaan mislukt", e);
      window.dispatchEvent(new CustomEvent("store:saveerror", { detail: e }));
    }
  }

  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 120);
  }

  function get() { return data; }

  function reset() {
    data = defaultData();
    save();
  }

  function replaceAll(newData) {
    data = migrate(newData);
    save();
  }

  window.Store = {
    load: load,
    get: get,
    save: save,
    saveSoon: saveSoon,
    reset: reset,
    replaceAll: replaceAll,
    defaultData: defaultData,
    DEFAULT_CATEGORIES: DEFAULT_CATEGORIES
  };
})();
