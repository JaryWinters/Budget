/* Grootboek — txnview.js
   Rendered for both /bank and /mealvoucher — same behaviour, different account key. */
(function () {
  "use strict";

  var filterState = { bank: { q: "", category: "", month: "" }, mealvoucher: { q: "", category: "", month: "" } };

  function setTopbar(account, container) {
    document.getElementById("page-subtitle").textContent = account === "bank"
      ? "Uitgaven en inkomsten van je bankrekening — handmatig bijgehouden."
      : "Uitgaven betaald met je maaltijdchequekaart — handmatig bijgehouden.";
    var actions = document.getElementById("topbar-actions");
    actions.innerHTML = '<button class="btn btn-primary" id="btn-add">' + Icon("plus") + " Toevoegen</button>";
    actions.querySelector("#btn-add").addEventListener("click", function () {
      TxnShared.openTxnModal(account, null, function () { render(container, account); });
    });
  }

  function render(container, account) {
    setTopbar(account, container);
    var f = filterState[account];
    var months = Transactions.availableMonths();

    var all = Transactions.all(account);
    var filtered = all.filter(function (t) {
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
      '<div class="card">' +
      filterBarHTML(f, months) +
      (all.length === 0 ? emptyStateHTML(account) : (filtered.length === 0 ? noResultsHTML() : groups.map(groupHTML).join(""))) +
      "</div>";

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
    var total = group.items.reduce(function (s, t) { return s + (t.flow === "expense" ? -t.amount : t.flow === "refund" ? -t.amount : t.amount); }, 0);
    return '<div class="mt-14">' +
      '<div class="flex-between" style="padding:4px 4px 8px;">' +
      '<span class="text-sm text-soft" style="font-weight:600;text-transform:uppercase;letter-spacing:.04em;">' + Util.escapeHtml(Util.monthLabel(group.month)) + '</span>' +
      '<span class="mono text-sm ' + (total >= 0 ? "amount-pos" : "amount-neg") + '">' + Util.formatSignedCurrency(total) + '</span>' +
      "</div>" +
      '<div class="txn-list">' + group.items.map(rowHTML).join("") + "</div>" +
      "</div>";
  }

  function rowHTML(t) {
    var amountClass = t.flow === "expense" ? "amount-neg" : t.flow === "refund" ? "amount-refund" : "amount-pos";
    var flowLabel = t.flow === "refund" ? "Terugbetaling" : "";
    return '<div class="txn-row" data-id="' + t.id + '" role="button" tabindex="0">' +
      '<div class="txn-date">' + Util.formatDateNL(t.date) + '</div>' +
      '<div class="txn-desc"><div class="name">' + Util.escapeHtml(t.description || t.counterparty) + '</div>' +
      (flowLabel || t.note ? '<div class="sub">' + [flowLabel, t.note ? Util.escapeHtml(t.note) : ""].filter(Boolean).join(" \u00b7 ") + '</div>' : "") +
      '</div>' +
      '<div class="txn-cat">' + TxnShared.categoryPill(t.category) + '</div>' +
      '<div class="txn-amount ' + amountClass + '">' + Util.formatSignedCurrency(t.amount) + '</div>' +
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
      '<p>Voeg je eerste transactie handmatig toe met de knop hierboven.</p>' +
      "</div>";
  }

  function noResultsHTML() {
    return '<div class="empty"><div class="empty-icon">' + Icon("search") + '</div><h3>Geen resultaten</h3><p>Pas je zoekopdracht of filters aan.</p></div>';
  }

  window.TxnView = { render: render };
})();
