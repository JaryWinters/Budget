/* Grootboek — budgetview.js */
(function () {
  "use strict";

  function setTopbar(month, container) {
    document.getElementById("page-subtitle").textContent = "Stel je maandelijks inkomen en maaltijdchequebudget in.";
    var actions = document.getElementById("topbar-actions");
    actions.innerHTML = UI.monthPickerHTML(month);
    UI.wireMonthPicker(actions, function (newMonth) {
      App.state.month = newMonth;
      render(container);
    });
  }

  function render(container) {
    var month = App.state.month;
    setTopbar(month, container);
    var s = Budget.summary(month);
    var prev = Util.addMonths(month, -1);
    var hasPrev = !!Store.get().months[prev];
    var history = Budget.allMonthsSummary().slice(0, 12);

    container.innerHTML =
      '<div class="grid-2">' +
      '<div class="card">' +
      '<div class="section-head"><div><h2>Budget \u2014 ' + Util.escapeHtml(Util.monthLabel(month)) + '</h2>' +
      '<div class="hint">Wat verwacht je binnen te krijgen deze maand?</div></div></div>' +
      '<form id="budget-form">' +
      '<div class="field"><label>Inkomen (netto, bankrekening)</label><input class="input mono" name="income" inputmode="decimal" value="' + (s.budgetIncome || "") + '" placeholder="0,00"></div>' +
      '<div class="field"><label>Maaltijdcheques</label><input class="input mono" name="mealVoucherBudget" inputmode="decimal" value="' + (s.budgetMealVoucher || "") + '" placeholder="0,00"></div>' +
      '<div class="flex gap-8">' +
      '<button type="submit" class="btn btn-primary">' + Icon("check") + " Opslaan</button>" +
      (hasPrev ? '<button type="button" class="btn btn-secondary" id="copy-prev">Kopieer van ' + Util.monthLabel(prev) + "</button>" : "") +
      "</div></form></div>" +
      '<div>' + receiptMini(s) + "</div>" +
      "</div>" +
      '<div class="card mt-14">' +
      '<div class="section-head"><h2>Geschiedenis</h2></div>' +
      historyTableHTML(history) +
      "</div>";

    container.querySelector("#budget-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var income = Util.parseAmount(fd.get("income")) || 0;
      var mv = Util.parseAmount(fd.get("mealVoucherBudget")) || 0;
      Budget.set(month, { income: income, mealVoucherBudget: mv });
      UI.toast("Budget opgeslagen.");
      render(container);
    });
    var copyBtn = container.querySelector("#copy-prev");
    if (copyBtn) copyBtn.addEventListener("click", function () {
      Budget.copyFromPrevious(month);
      UI.toast("Budget gekopieerd van " + Util.monthLabel(prev) + ".");
      render(container);
    });
    container.querySelectorAll("[data-month]").forEach(function (b) {
      b.addEventListener("click", function () { App.state.month = b.getAttribute("data-month"); render(container); });
    });
  }

  function receiptMini(s) {
    return '<div class="receipt">' +
      '<div class="receipt-title">\u2014 dit levert op \u2014</div>' +
      row("Totaal beschikbaar", Util.formatCurrency(s.totalIn)) +
      row("Totaal uitgegeven", "\u2212 " + Util.formatCurrency(s.totalOut)) +
      '<div class="receipt-row total"><span class="label">Over</span><span class="leader"></span>' +
      '<span class="value ' + (s.remaining >= 0 ? "amount-pos" : "amount-neg") + '">' + Util.formatCurrency(s.remaining) + "</span></div>" +
      '<div class="receipt-edge"></div></div>';
  }

  function row(label, value) {
    return '<div class="receipt-row"><span class="label">' + Util.escapeHtml(label) + '</span><span class="leader"></span><span class="value">' + value + "</span></div>";
  }

  function historyTableHTML(history) {
    if (!history.length) return '<div class="empty"><p>Nog geen maanden om te tonen.</p></div>';
    return '<div style="overflow-x:auto;"><table style="width:100%; border-collapse:collapse; font-size:13.5px;">' +
      '<thead><tr style="text-align:left;color:var(--ink-soft);">' +
      ["Maand", "Inkomen", "Maaltijdch.", "Uitgaven bank", "Uitgaven m.cheques", "Over"].map(function (h) {
        return '<th style="padding:8px 10px;font-weight:600;border-bottom:1px solid var(--line);">' + h + "</th>";
      }).join("") + "</tr></thead><tbody>" +
      history.map(function (h) {
        return '<tr class="mono" style="cursor:pointer;" data-month="' + h.monthKey + '">' +
          '<td style="padding:8px 10px;border-bottom:1px solid var(--line);font-family:var(--font-body);font-weight:500;">' + Util.escapeHtml(Util.monthLabel(h.monthKey)) + '</td>' +
          '<td style="padding:8px 10px;border-bottom:1px solid var(--line);">' + Util.formatCurrency(h.budgetIncome) + '</td>' +
          '<td style="padding:8px 10px;border-bottom:1px solid var(--line);">' + Util.formatCurrency(h.budgetMealVoucher) + '</td>' +
          '<td style="padding:8px 10px;border-bottom:1px solid var(--line);">' + Util.formatCurrency(h.bankNet) + '</td>' +
          '<td style="padding:8px 10px;border-bottom:1px solid var(--line);">' + Util.formatCurrency(h.mvNet) + '</td>' +
          '<td style="padding:8px 10px;border-bottom:1px solid var(--line);" class="' + (h.remaining >= 0 ? "amount-pos" : "amount-neg") + '">' + Util.formatSignedCurrency(h.remaining) + '</td>' +
          "</tr>";
      }).join("") + "</tbody></table></div>";
  }

  window.BudgetView = { render: render };
})();
