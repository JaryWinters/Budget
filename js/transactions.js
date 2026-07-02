/* Grootboek — transactions.js
   CRUD + queries for both ledgers ("bank" and "mealvoucher").
   Transaction shape:
   { id, date: 'YYYY-MM-DD', description, counterparty, amount (float, +in / -out),
     category, flow: 'expense' | 'income' | 'refund',
     incomeStatus: null | 'pending' | 'confirmed' | 'declined',  // only relevant when amount > 0
     source: 'import' | 'manual', note, fingerprint, importedAt } */
(function () {
  "use strict";

  function txns(account) {
    return Store.get().accounts[account].transactions;
  }

  function fingerprint(account, date, amount, description) {
    var raw = account + "|" + date + "|" + amount.toFixed(2) + "|" + Util.normalizeText(description || "");
    return Util.hashStr(raw);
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

  function addManual(account, fields) {
    var amount = fields.amount;
    var t = {
      id: Util.uuid(),
      date: fields.date,
      description: fields.description || "",
      counterparty: fields.counterparty || "",
      amount: amount,
      category: fields.category || Categories.fallbackId(),
      flow: amount >= 0 ? "income" : "expense",
      incomeStatus: amount > 0 ? "confirmed" : null,
      source: "manual",
      note: fields.note || "",
      fingerprint: fingerprint(account, fields.date, amount, fields.description),
      importedAt: null
    };
    txns(account).push(t);
    Store.save();
    return t;
  }

  function update(account, id, patch) {
    var t = byId(account, id);
    if (!t) return null;
    var prevCounterparty = t.counterparty;
    Object.assign(t, patch);
    if (patch.amount !== undefined) {
      t.flow = t.amount >= 0 ? (t.flow === "refund" ? "refund" : "income") : "expense";
      if (t.amount > 0 && !t.incomeStatus) t.incomeStatus = "pending";
      if (t.amount <= 0) t.incomeStatus = null;
    }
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

  // Mark a pending positive-amount transaction as real income, a non-income
  // adjustment (e.g. refund — nets against expenses but keeps its category), or leave pending.
  function setIncomeStatus(account, id, status, category) {
    var t = byId(account, id);
    if (!t) return null;
    t.incomeStatus = status;
    t.flow = status === "confirmed" ? "income" : "refund";
    if (category) t.category = category;
    Store.save();
    return t;
  }

  function pendingIncomeCount(account) {
    return txns(account).filter(function (t) { return t.amount > 0 && t.incomeStatus === "pending"; }).length;
  }

  function pendingIncomeList(account) {
    return txns(account).filter(function (t) { return t.amount > 0 && t.incomeStatus === "pending"; })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }

  // ---- Import ----
  // rows: [{date, description, counterparty, amount}]
  function importRows(account, rows) {
    var existing = {};
    txns(account).forEach(function (t) { existing[t.fingerprint] = true; });
    var added = 0, duplicates = 0, pendingIncome = 0;
    var now = new Date().toISOString();
    var batch = [];
    rows.forEach(function (r) {
      if (!r.date || isNaN(r.amount)) return;
      var fp = fingerprint(account, r.date, r.amount, r.description || r.counterparty);
      if (existing[fp]) { duplicates++; return; }
      existing[fp] = true;
      var t = {
        id: Util.uuid(),
        date: r.date,
        description: r.description || "",
        counterparty: r.counterparty || "",
        amount: r.amount,
        category: Categories.guessCategory(r.description, r.counterparty),
        flow: r.amount >= 0 ? "income" : "expense",
        incomeStatus: r.amount > 0 ? "pending" : null,
        source: "import",
        note: "",
        fingerprint: fp,
        importedAt: now
      };
      if (t.incomeStatus === "pending") pendingIncome++;
      batch.push(t);
      added++;
    });
    txns(account).push.apply(txns(account), batch);
    Store.save();
    return { added: added, duplicates: duplicates, pendingIncome: pendingIncome, total: rows.length };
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
      var amt = t.flow === "expense" ? -t.amount : -t.amount; // refund amount is positive -> subtract from category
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
    setIncomeStatus: setIncomeStatus,
    pendingIncomeCount: pendingIncomeCount,
    pendingIncomeList: pendingIncomeList,
    importRows: importRows,
    monthTotals: monthTotals,
    categoryBreakdown: categoryBreakdown,
    availableMonths: availableMonths,
    fingerprint: fingerprint
  };
})();
