/* Grootboek — txnview.js
   Rendered for both /bank and /mealvoucher — same behaviour, different account key. */
(function () {
  "use strict";

  var filterState = { bank: { q: "", category: "", month: "" }, mealvoucher: { q: "", category: "", month: "" } };

  function accountTitle(account) { return account === "bank" ? "Bankrekening" : "Maaltijdcheques"; }

  function setTopbar(account, container) {
    document.getElementById("page-subtitle").textContent = account === "bank"
      ? "Uitgaven en inkomsten van je bankrekening."
      : "Uitgaven betaald met je maaltijdchequekaart.";
    var actions = document.getElementById("topbar-actions");
    actions.innerHTML =
      '<button class="btn btn-secondary" id="btn-import">' + Icon("upload") + " Importeer CSV</button>" +
      '<button class="btn btn-primary" id="btn-add">' + Icon("plus") + " Toevoegen</button>";
    actions.querySelector("#btn-import").addEventListener("click", function () {
      CSVWizard.open(account, function () { render(container, account); });
    });
    actions.querySelector("#btn-add").addEventListener("click", function () {
      TxnShared.openTxnModal(account, null, function () { render(container, account); });
    });
  }

  function render(container, account) {
    setTopbar(account, container);
    var pending = Transactions.pendingIncomeList(account);
    var f = filterState[account];
    var months = Transactions.availableMonths();

    var all = Transactions.all(account);
    var filtered = all.filter(function (t) {
      if (t.amount > 0 && t.incomeStatus === "pending") return false; // shown separately
      if (f.month && Util.monthKey(t.date) !== f.month) return false;
      if (f.category && t.category !== f.category) return false;
      if (f.q) {
        var norm = Util.normalizeText(t.description + " " + t.counterparty + " " + (t.note || ""));
        if (norm.indexOf(Util.normalizeText(f.q)) === -1) return false;
      }
      return true;
    });

    var groups = groupByMonth(filtered);

    container.innerHTML =
      (pending.length ? pendingSectionHTML(pending) : "") +
      '<div class="card">' +
      filterBarHTML(f, months) +
      (all.length === 0 ? emptyStateHTML(account) : (filtered.length === 0 ? noResultsHTML() : groups.map(groupHTML).join(""))) +
      "</div>";

    wirePendingSection(container, account);
    wireFilterBar(container, account, function () { render(container, account); });
    wireRows(container, account, function () { render(container, account); });
  }

  function groupByMonth(list) {
    var map = {};
    list.forEach(function (t) {
      var mk = Util.monthKey(t.date);
      if (!map[mk]) map[mk] = [];
      map[mk].push(t);
    });
    return Object.keys(map).sort().reverse().map(function (mk) { return { month: mk, items: map[mk] }; });
  }

  function pendingSectionHTML(pending) {
    return '<div class="card" style="border-color: var(--gold); margin-bottom: 16px;">' +
      '<div class="section-head"><div><h2>Te valideren</h2><div class="hint">Geld kwam binnen \u2014 is dit inkomen, of bijvoorbeeld een terugbetaling?</div></div></div>' +
      '<div class="txn-list">' + pending.map(function (t) {
        return '<div class="txn-row" style="grid-template-columns: 92px 1fr auto;">' +
          '<div class="txn-date">' + Util.formatDateNL(t.date) + '</div>' +
          '<div class="txn-desc"><div class="name">' + Util.escapeHtml(t.description || t.counterparty) + '</div>' +
          '<div class="sub">' + Util.formatCurrency(t.amount) + '</div></div>' +
          '<div class="flex gap-8">' +
          '<button class="btn btn-secondary btn-sm" data-decline="' + t.id + '">Geen inkomen</button>' +
          '<button class="btn btn-primary btn-sm" data-confirm="' + t.id + '">' + Icon("check") + " Is inkomen</button>" +
          "</div></div>";
      }).join("") + "</div></div>";
  }

  function wirePendingSection(container, account) {
    container.querySelectorAll("[data-confirm]").forEach(function (b) {
      b.addEventListener("click", function () {
        Transactions.setIncomeStatus(account, b.getAttribute("data-confirm"), "confirmed");
        UI.toast("Gemarkeerd als inkomen.");
        render(container, account);
      });
    });
    container.querySelectorAll("[data-decline]").forEach(function (b) {
      b.addEventListener("click", function () {
        Transactions.setIncomeStatus(account, b.getAttribute("data-decline"), "declined");
        UI.toast("Gemarkeerd als niet-inkomen (telt als negatieve uitgave).");
        render(container, account);
      });
    });
  }

  function filterBarHTML(f, months) {
    var monthOptions = '<option value="">Alle maanden</option>' + months.slice().sort().reverse().map(function (m) {
      return '<option value="' + m + '"' + (m === f.month ? " selected" : "") + '>' + Util.escapeHtml(Util.monthLabel(m)) + "</option>";
    }).join("");
    var catOptions = '<option value="">Alle categorie\u00ebn</option>' + Categories.all().map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === f.category ? " selected" : "") + '>' + Util.escapeHtml(c.name) + "</option>";
    }).join("");
    return '<div class="filter-bar">' +
      '<div class="search-input-wrap">' + Icon("search") + '<input class="input" id="filter-q" placeholder="Zoek op omschrijving\u2026" value="' + Util.escapeHtml(f.q) + '"></div>' +
      '<select class="input" id="filter-month" style="max-width:170px;">' + monthOptions + "</select>" +
      '<select class="input" id="filter-category" style="max-width:190px;">' + catOptions + "</select>" +
      "</div>";
  }

  function wireFilterBar(container, account, onChange) {
    var f = filterState[account];
    var q = container.querySelector("#filter-q");
    q.addEventListener("input", Util.debounce(function () { f.q = q.value; onChange(); }, 250));
    container.querySelector("#filter-month").addEventListener("change", function (e) { f.month = e.target.value; onChange(); });
    container.querySelector("#filter-category").addEventListener("change", function (e) { f.category = e.target.value; onChange(); });
  }

  function groupHTML(group) {
    var total = group.items.reduce(function (s, t) { return s + (t.flow === "expense" ? -t.amount : t.amount); }, 0);
    return '<div class="mt-14">' +
      '<div class="flex-between" style="padding:4px 4px 8px;">' +
      '<span class="text-sm text-soft" style="font-weight:600;text-transform:uppercase;letter-spacing:.04em;">' + Util.escapeHtml(Util.monthLabel(group.month)) + '</span>' +
      '<span class="mono text-sm ' + (total >= 0 ? "amount-pos" : "amount-neg") + '">' + Util.formatSignedCurrency(total) + '</span>' +
      "</div>" +
      '<div class="txn-list">' + group.items.map(rowHTML).join("") + "</div>" +
      "</div>";
  }

  function rowHTML(t) {
    var isExpense = t.flow === "expense";
    var declined = t.incomeStatus === "declined";
    return '<div class="txn-row" data-id="' + t.id + '" role="button" tabindex="0">' +
      '<div class="txn-date">' + Util.formatDateNL(t.date) + '</div>' +
      '<div class="txn-desc"><div class="name">' + Util.escapeHtml(t.description || t.counterparty) + '</div>' +
      '<div class="sub">' + (t.source === "manual" ? "Handmatig" : "Geïmporteerd") + (declined ? " \u00b7 gemarkeerd als niet-inkomen" : "") + (t.note ? " \u00b7 " + Util.escapeHtml(t.note) : "") + '</div></div>' +
      '<div class="txn-cat">' + TxnShared.categoryPill(t.category) + '</div>' +
      '<div class="txn-amount ' + (isExpense || declined ? "amount-neg" : "amount-pos") + '">' + Util.formatSignedCurrency(t.amount) + '</div>' +
      '<div class="txn-actions">' +
      '<button class="icon-btn" data-edit="' + t.id + '" aria-label="Bewerken">' + Icon("edit") + '</button>' +
      "</div></div>";
  }

  function wireRows(container, account, onChange) {
    container.querySelectorAll(".txn-row[data-id]").forEach(function (row) {
      function open() {
        var t = Transactions.byId(account, row.getAttribute("data-id"));
        if (t) TxnShared.openTxnModal(account, t, onChange);
      }
      row.addEventListener("click", function (e) { if (!e.target.closest("[data-edit]")) open(); });
      row.addEventListener("keydown", function (e) { if (e.key === "Enter") open(); });
    });
    container.querySelectorAll("[data-edit]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        var t = Transactions.byId(account, b.getAttribute("data-edit"));
        if (t) TxnShared.openTxnModal(account, t, onChange);
      });
    });
  }

  function emptyStateHTML(account) {
    return '<div class="empty">' +
      '<div class="empty-icon">' + Icon(account === "bank" ? "bank" : "meal") + '</div>' +
      '<h3>Nog geen ' + (account === "bank" ? "banktransacties" : "maaltijdchequetransacties") + '</h3>' +
      '<p>Importeer een CSV-export om automatisch te starten, of voeg handmatig een transactie toe.</p>' +
      "</div>";
  }

  function noResultsHTML() {
    return '<div class="empty"><div class="empty-icon">' + Icon("search") + '</div><h3>Geen resultaten</h3><p>Pas je zoekopdracht of filters aan.</p></div>';
  }

  window.TxnView = { render: render };
})();
