/* Grootboek — categories.js
   Category CRUD + auto-categorization (learned counterparty rules + keyword match). */
(function () {
  "use strict";

  var PALETTE = ["#3F7250", "#1B4B43", "#AD7B21", "#3B6E93", "#5C4A9C", "#B14C7E", "#C08A2E", "#A6432D", "#8A6A9E", "#3B8B7E", "#C46A8E", "#4F7A52", "#6B7F6D"];

  function all() {
    return Store.get().categories;
  }

  function byId(id) {
    return all().find(function (c) { return c.id === id; }) || null;
  }

  function fallbackId() {
    var overig = all().find(function (c) { return c.id === "cat-overig"; });
    return overig ? overig.id : (all()[0] ? all()[0].id : null);
  }

  function add(name, color, icon) {
    var d = Store.get();
    var cat = {
      id: "cat-" + Util.uuid().slice(0, 8),
      name: name.trim(),
      icon: icon || "dot",
      color: color || PALETTE[d.categories.length % PALETTE.length],
      keywords: []
    };
    d.categories.push(cat);
    Store.save();
    return cat;
  }

  function update(id, patch) {
    var cat = byId(id);
    if (!cat) return null;
    Object.assign(cat, patch);
    Store.save();
    return cat;
  }

  function remove(id) {
    var d = Store.get();
    if (id === "cat-overig") return false;
    var fbId = fallbackId();
    d.categories = d.categories.filter(function (c) { return c.id !== id; });
    ["bank", "mealvoucher"].forEach(function (acc) {
      d.accounts[acc].transactions.forEach(function (t) {
        if (t.category === id) t.category = fbId;
      });
    });
    Object.keys(d.categoryRules).forEach(function (k) {
      if (d.categoryRules[k] === id) delete d.categoryRules[k];
    });
    Store.save();
    return true;
  }

  // Guess a category for a given description/counterparty using learned rules first,
  // then keyword matching, falling back to "Overig".
  function guessCategory(description, counterparty) {
    var norm = Util.normalizeText((counterparty || "") + " " + (description || ""));
    var d = Store.get();
    var cpKey = Util.normalizeText(counterparty || "");
    if (cpKey && d.categoryRules[cpKey]) {
      var ruleCat = byId(d.categoryRules[cpKey]);
      if (ruleCat) return ruleCat.id;
    }
    var cats = all();
    for (var i = 0; i < cats.length; i++) {
      var kws = cats[i].keywords || [];
      for (var j = 0; j < kws.length; j++) {
        if (kws[j] && norm.indexOf(Util.normalizeText(kws[j])) !== -1) {
          return cats[i].id;
        }
      }
    }
    return fallbackId();
  }

  // Called when a user manually recategorizes a transaction — learns the mapping
  // for that counterparty so future imports auto-apply it.
  function learnRule(counterparty, categoryId) {
    if (!counterparty) return;
    var key = Util.normalizeText(counterparty);
    if (!key) return;
    Store.get().categoryRules[key] = categoryId;
    Store.saveSoon();
  }

  window.Categories = {
    all: all,
    byId: byId,
    fallbackId: fallbackId,
    add: add,
    update: update,
    remove: remove,
    guessCategory: guessCategory,
    learnRule: learnRule,
    PALETTE: PALETTE
  };
})();
