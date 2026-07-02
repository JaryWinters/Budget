/* Grootboek — dashboard.js */
(function () {
  "use strict";

  function setTopbar(month) {
    document.getElementById("page-subtitle").textContent = "Jouw financi\u00eble overzicht voor " + Util.monthLabel(month) + ".";
    var actions = document.getElementById("topbar-actions");
    actions.innerHTML = UI.monthPickerHTML(month);
    UI.wireMonthPicker(actions, function (newMonth) {
      App.state.month = newMonth;
      render(document.getElementById("content"));
    });
  }

  function render(container) {
    var month = App.state.month;
    setTopbar(month);
    var s = Budget.summary(month);
    var pendingBank = Transactions.pendingIncomeList("bank");
    var hasBudget = s.budgetIncome > 0 || s.budgetMealVoucher > 0;

    var bankCats = Transactions.categoryBreakdown("bank", month);
    var mvCats = Transactions.categoryBreakdown("mealvoucher", month);
    var combined = {};
    bankCats.concat(mvCats).forEach(function (r) {
      if (!combined[r.categoryId]) combined[r.categoryId] = Object.assign({}, r, { amount: 0 });
      combined[r.categoryId].amount += r.amount;
    });
    var combinedList = Object.values(combined).sort(function (a, b) { return b.amount - a.amount; });

    var recent = Transactions.all("bank").slice(0, 5).map(function (t) { return Object.assign({}, t, { account: "bank" }); })
      .concat(Transactions.all("mealvoucher").slice(0, 5).map(function (t) { return Object.assign({}, t, { account: "mealvoucher" }); }))
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 6);

    var savingsTotals = Savings.totals();

    container.innerHTML =
      (pendingBank.length ? validateBannerHTML(pendingBank.length) : "") +
      (!hasBudget ? noBudgetPromptHTML(month) : "") +
      '<div class="grid-2">' +
      '<div>' + receiptCardHTML(s) + '</div>' +
      '<div>' +
      '<div class="card">' +
      '<div class="section-head"><div><h2>Uitgaven per categorie</h2><div class="hint">Bank + maaltijdcheques samen, ' + Util.monthLabel(month) + '</div></div></div>' +
      Charts.categoryDonut(combinedList) +
      "</div>" +
      '<div class="card mt-14">' +
      '<div class="flex-between"><h2 style="font-size:15px;">Spaarrekening</h2>' +
      '<button class="btn btn-ghost btn-sm" data-nav="savings">Beheren ' + Icon("arrowRight") + '</button></div>' +
      '<div class="stat-tile mt-8" style="border:none;padding:0;"><div class="stat-label">Totaal saldo</div><div class="stat-value">' + Util.formatCurrency(savingsTotals.balance) + '</div></div>' +
      (savingsTotals.unallocated !== 0 ? '<div class="text-sm text-soft mt-8">' + Util.formatCurrency(savingsTotals.unallocated) + ' nog niet verdeeld over potjes</div>' : '') +
      "</div>" +
      "</div></div>" +
      '<div class="card mt-14">' +
      '<div class="section-head"><h2>Recente transacties</h2>' +
      '<div class="flex gap-8">' +
      '<button class="btn btn-secondary btn-sm" id="quick-add">' + Icon("plus") + " Uitgave toevoegen</button>" +
      "</div></div>" +
      recentListHTML(recent) +
      "</div>";

    container.querySelectorAll("[data-nav]").forEach(function (b) {
      b.addEventListener("click", function () { App.navigate(b.getAttribute("data-nav")); });
    });
    var goBudgetBtn = container.querySelector("#go-budget");
    if (goBudgetBtn) goBudgetBtn.addEventListener("click", function () { App.navigate("budget"); });
    var goValidateBtn = container.querySelector("#go-validate");
    if (goValidateBtn) goValidateBtn.addEventListener("click", function () { App.navigate("bank"); });
    var quickAdd = container.querySelector("#quick-add");
    if (quickAdd) quickAdd.addEventListener("click", function () {
      TxnShared.openTxnModal("bank", null, function () { render(container); });
    });
  }

  function validateBannerHTML(count) {
    return '<div class="validate-banner">' + Icon("alert") +
      '<div class="txt"><strong>' + count + '</strong> mogelijke inkomst' + (count === 1 ? "" : "en") + ' op je bankrekening wachten op bevestiging.</div>' +
      '<button class="btn btn-primary btn-sm" id="go-validate">Bekijken</button></div>';
  }

  function noBudgetPromptHTML(month) {
    return '<div class="card mt-14" style="border-color:var(--gold);">' +
      '<div class="flex-between" style="align-items:flex-start;">' +
      '<div><h2 style="font-size:15px;">Nog geen budget voor ' + Util.monthLabel(month) + '</h2>' +
      '<p class="text-sm text-soft mt-8" style="max-width:520px;">Vul je verwachte inkomen en maaltijdchequebedrag in om te zien hoeveel je overhoudt.</p></div>' +
      '<button class="btn btn-primary btn-sm" id="go-budget">Budget instellen</button>' +
      "</div></div>";
  }

  function receiptCardHTML(s) {
    return '<div class="receipt">' +
      '<div class="receipt-title">\u2014 maandoverzicht \u2014</div>' +
      row("Inkomen (budget)", Util.formatCurrency(s.budgetIncome)) +
      row("Maaltijdcheques (budget)", Util.formatCurrency(s.budgetMealVoucher)) +
      row("Uitgaven \u2014 bank", "\u2212 " + Util.formatCurrency(s.bankExpense)) +
      (s.bankRefund ? row("Terugbetalingen \u2014 bank", "+ " + Util.formatCurrency(s.bankRefund)) : "") +
      row("Uitgaven \u2014 maaltijdcheques", "\u2212 " + Util.formatCurrency(s.mvExpense)) +
      (s.mvRefund ? row("Terugbetalingen \u2014 maaltijdcheques", "+ " + Util.formatCurrency(s.mvRefund)) : "") +
      '<div class="receipt-row total"><span class="label">Over</span><span class="leader"></span>' +
      '<span class="value ' + (s.remaining >= 0 ? "amount-pos" : "amount-neg") + '">' + Util.formatCurrency(s.remaining) + "</span></div>" +
      '<div class="receipt-edge"></div>' +
      "</div>";
  }

  function row(label, value) {
    return '<div class="receipt-row"><span class="label">' + Util.escapeHtml(label) + '</span><span class="leader"></span><span class="value">' + value + "</span></div>";
  }

  function recentListHTML(list) {
    if (!list.length) {
      return '<div class="empty"><div class="empty-icon">' + Icon("inbox") + '</div><h3>Nog geen transacties</h3><p>Importeer je bankrekening of maaltijdcheques, of voeg handmatig een uitgave toe.</p></div>';
    }
    return '<div class="txn-list">' + list.map(function (t) {
      var isExpense = t.flow === "expense";
      return '<div class="txn-row">' +
        '<div class="txn-date">' + Util.formatDateNL(t.date) + '</div>' +
        '<div class="txn-desc"><div class="name">' + Util.escapeHtml(t.description || t.counterparty) + '</div><div class="sub">' + (t.account === "bank" ? "Bank" : "Maaltijdcheques") + '</div></div>' +
        '<div class="txn-cat">' + TxnShared.categoryPill(t.category) + '</div>' +
        '<div class="txn-amount ' + (isExpense ? "amount-neg" : "amount-pos") + '">' + Util.formatSignedCurrency(t.amount) + '</div>' +
        '</div>';
    }).join("") + "</div>";
  }

  window.Dashboard = { render: render };
})();
