/* Grootboek — budget.js
   One budget entry per month: expected income + expected meal-voucher amount.
   Combined with actual transactions to show what's left at month end. */
(function () {
  "use strict";

  function get(monthKeyStr) {
    var m = Store.get().months[monthKeyStr];
    return m || { income: 0, mealVoucherBudget: 0 };
  }

  function set(monthKeyStr, fields) {
    var d = Store.get();
    var current = d.months[monthKeyStr] || { income: 0, mealVoucherBudget: 0 };
    d.months[monthKeyStr] = Object.assign({}, current, fields);
    Store.save();
    return d.months[monthKeyStr];
  }

  // Copy the previous month's budget forward — handy when income is stable.
  function copyFromPrevious(monthKeyStr) {
    var prev = Util.addMonths(monthKeyStr, -1);
    var prevBudget = Store.get().months[prev];
    if (!prevBudget) return null;
    return set(monthKeyStr, { income: prevBudget.income, mealVoucherBudget: prevBudget.mealVoucherBudget });
  }

  function summary(monthKeyStr) {
    var budget = get(monthKeyStr);
    var bankTotals = Transactions.monthTotals("bank", monthKeyStr);
    var mvTotals = Transactions.monthTotals("mealvoucher", monthKeyStr);
    var totalIn = (budget.income || 0) + (budget.mealVoucherBudget || 0);
    var totalOut = bankTotals.net + mvTotals.net;
    var confirmedIncome = Transactions.forMonth("bank", monthKeyStr)
      .filter(function (t) { return t.flow === "income" && t.incomeStatus === "confirmed"; })
      .reduce(function (s, t) { return s + t.amount; }, 0);
    return {
      monthKey: monthKeyStr,
      budgetIncome: budget.income || 0,
      budgetMealVoucher: budget.mealVoucherBudget || 0,
      totalIn: totalIn,
      bankExpense: bankTotals.expense,
      bankRefund: bankTotals.refund,
      bankNet: bankTotals.net,
      mvExpense: mvTotals.expense,
      mvRefund: mvTotals.refund,
      mvNet: mvTotals.net,
      totalOut: totalOut,
      remaining: totalIn - totalOut,
      confirmedIncome: confirmedIncome,
      pendingIncomeCount: Transactions.pendingIncomeCount("bank") // global count, shown as a nudge
    };
  }

  function allMonthsSummary() {
    return Transactions.availableMonths().map(summary).sort(function (a, b) { return a.monthKey < b.monthKey ? 1 : -1; });
  }

  window.Budget = {
    get: get,
    set: set,
    copyFromPrevious: copyFromPrevious,
    summary: summary,
    allMonthsSummary: allMonthsSummary
  };
})();
