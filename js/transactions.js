/* Grootboek — transactions.js
   CRUD + queries for both ledgers ("bank" and "mealvoucher"). Everything is entered
   manually — you choose the type (uitgave / inkomen / terugbetaling) up front, so
   there is no import/validation step.
   Transaction shape:
   { id, date: 'YYYY-MM-DD', description, counterparty, amount (float, +in / -out),
     category, flow: 'expense' | 'income' | 'refund', note } */
(function () {
  "use strict";

  function txns(account) {
    return Store.get().accounts[account].transactions;
  }

  function all(account) {
    return txns(account).slice().sort(function (a, b) { return b.date < a.date ? -1 : b.date > a.date ? 1 : 0; });
  }

  function forMonth(account, monthKeyStr) {
    return all(account).filter(function (t) { return Util.monthKey(t.date) === monthKeyStr; });
  }

  function byId(account, id) {
    return txns(account).find(function (t) { return t.id === id; }) || null;
  }

  // fields: { date, description, counterparty, amount (signed), category, note, flow }
  function addManual(account, fields) {
    var t = {
      id: Util.uuid(),
      date: fields.date,
      description: fields.description || "",
      counterparty: fields.counterparty || "",
      amount: fields.amount,
      category: fields.category || Categories.fallbackId(),
      flow: fields.flow || (fields.amount >= 0 ? "income" : "expense"),
      note: fields.note || ""
    };
    txns(account).push(t);
    Store.save();
    return t;
  }

  function update(account, id, patch) {
    var t = byId(account, id);
    if (!t) return null;
    Object.assign(t, patch);
    if (patch.category && t.counterparty) {
      Categories.learnRule(t.counterparty, patch.category);
    }
    Store.save();
    return t;
  }

  function remove(account, id) {
    var d = Store.get();
    d.accounts[account].transactions = d.accounts[account].transactions.filter(function (t) { return t.id !== id; });
    Store.save();
  }

  // ---- Aggregation ----
  function monthTotals(account, monthKeyStr) {
    var list = forMonth(account, monthKeyStr);
    var expense = 0, income = 0, refund = 0;
    list.forEach(function (t) {
      if (t.flow === "expense") expense += -t.amount;
      else if (t.flow === "income") income += t.amount;
      else if (t.flow === "refund") refund += t.amount; // positive, reduces net expense
    });
    return { expense: expense, income: income, refund: refund, net: expense - refund };
  }

  function categoryBreakdown(account, monthKeyStr) {
    var list = forMonth(account, monthKeyStr).filter(function (t) { return t.flow === "expense" || t.flow === "refund"; });
    var map = {};
    list.forEach(function (t) {
      var amt = -t.amount; // refund amount is positive -> subtracts from category; expense amount is negative -> adds
      map[t.category] = (map[t.category] || 0) + amt;
    });
    return Object.keys(map).map(function (catId) {
      var cat = Categories.byId(catId);
      return { categoryId: catId, name: cat ? cat.name : "Onbekend", color: cat ? cat.color : "#999", amount: map[catId] };
    }).filter(function (r) { return r.amount > 0.004; })
      .sort(function (a, b) { return b.amount - a.amount; });
  }

  function availableMonths() {
    var set = {};
    ["bank", "mealvoucher"].forEach(function (acc) {
      txns(acc).forEach(function (t) { set[Util.monthKey(t.date)] = true; });
    });
    Object.keys(Store.get().months).forEach(function (m) { set[m] = true; });
    set[Util.currentMonthKey()] = true;
    return Object.keys(set).sort();
  }

  window.Transactions = {
    all: all,
    forMonth: forMonth,
    byId: byId,
    addManual: addManual,
    update: update,
    remove: remove,
    monthTotals: monthTotals,
    categoryBreakdown: categoryBreakdown,
    availableMonths: availableMonths
  };
})();
