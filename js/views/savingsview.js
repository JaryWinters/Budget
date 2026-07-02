/* Grootboek — savingsview.js */
(function () {
  "use strict";

  function setTopbar(container) {
    document.getElementById("page-subtitle").textContent = "Je spaarrekening, onderverdeeld in eigen potjes.";
    var actions = document.getElementById("topbar-actions");
    actions.innerHTML = '<button class="btn btn-secondary" id="btn-edit-balance">' + Icon("edit") + " Saldo bijwerken</button>" +
      '<button class="btn btn-primary" id="btn-add-jar">' + Icon("plus") + " Potje toevoegen</button>";
    actions.querySelector("#btn-edit-balance").addEventListener("click", function () { openBalanceModal(container); });
    actions.querySelector("#btn-add-jar").addEventListener("click", function () { openJarModal(container, null); });
  }

  function render(container) {
    setTopbar(container);
    var t = Savings.totals();
    var jars = Savings.jars();

    container.innerHTML =
      '<div class="grid-3">' +
      statTile("Totaal saldo", Util.formatCurrency(t.balance)) +
      statTile("Verdeeld over potjes", Util.formatCurrency(t.allocated)) +
      statTile("Nog niet verdeeld", Util.formatCurrency(t.unallocated), t.unallocated < 0 ? "amount-neg" : "") +
      "</div>" +
      '<div class="card mt-14">' +
      '<div class="section-head"><div><h2>Potjes</h2><div class="hint">Verdeel je spaargeld zoals jij wil \u2014 dit hoeft niet gelijk te zijn aan het totaal.</div></div></div>' +
      (jars.length ? '<div class="grid-3">' + jars.map(jarCardHTML).join("") + "</div>" : emptyJarsHTML()) +
      "</div>" +
      (t.balance ? balanceHistoryHTML() : "");

    container.querySelectorAll("[data-edit-jar]").forEach(function (b) {
      b.addEventListener("click", function () {
        var jar = jars.find(function (j) { return j.id === b.getAttribute("data-edit-jar"); });
        openJarModal(container, jar);
      });
    });
  }

  function statTile(label, value, cls) {
    return '<div class="stat-tile"><div class="stat-label">' + label + '</div><div class="stat-value ' + (cls || "") + '">' + value + "</div></div>";
  }

  function jarCardHTML(jar) {
    var pct, subtitle;
    if (jar.goal && jar.goal > 0) {
      pct = Math.min(100, Math.round((jar.amount / jar.goal) * 100));
      subtitle = pct + "% van doel " + Util.formatCurrency(jar.goal);
    } else {
      pct = 100;
      subtitle = "Geen doelbedrag ingesteld";
    }
    return '<div class="jar-card">' +
      '<div class="jar-head"><span class="jar-swatch" style="background:' + jar.color + '"></span>' +
      '<span class="jar-name">' + Util.escapeHtml(jar.name) + '</span>' +
      '<button class="icon-btn" data-edit-jar="' + jar.id + '" aria-label="Bewerken" style="width:26px;height:26px;">' + Icon("edit") + "</button></div>" +
      '<div class="jar-amount">' + Util.formatCurrency(jar.amount) + '</div>' +
      '<div class="jar-goal">' + subtitle + '</div>' +
      '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%; background:' + jar.color + ';"></div></div>' +
      "</div>";
  }

  function emptyJarsHTML() {
    return '<div class="empty"><div class="empty-icon">' + Icon("savings") + '</div><h3>Nog geen potjes</h3><p>Verdeel je spaargeld in potjes zoals noodbudget, huwelijk of renovaties.</p></div>';
  }

  function balanceHistoryHTML() {
    var hist = Savings.state().balanceHistory.slice(0, 6);
    if (!hist.length) return "";
    return '<div class="card mt-14"><div class="section-head"><h2 style="font-size:15px;">Recente saldo-updates</h2></div>' +
      '<div class="txn-list">' + hist.map(function (h) {
        return '<div class="txn-row" style="grid-template-columns: 92px 1fr auto;">' +
          '<div class="txn-date">' + Util.formatDateNL(h.date) + '</div>' +
          '<div class="txn-desc"><div class="name">' + (h.note ? Util.escapeHtml(h.note) : "Saldo bijgewerkt") + '</div></div>' +
          '<div class="txn-amount">' + Util.formatCurrency(h.balance) + '</div></div>';
      }).join("") + "</div></div>";
  }

  function openBalanceModal(container) {
    var current = Savings.state().balance;
    var modal = UI.openModal(
      '<div class="modal-head"><h3>Saldo bijwerken</h3><button class="icon-btn" data-close-modal aria-label="Sluiten">' + Icon("x") + '</button></div>' +
      '<form id="balance-form">' +
      '<div class="field"><label>Huidig saldo spaarrekening</label><input class="input mono" name="balance" inputmode="decimal" value="' + (current || "") + '" required></div>' +
      '<div class="field"><label>Notitie (optioneel)</label><input class="input" name="note" placeholder="bv. na overschrijving van juli"></div>' +
      '<div class="modal-foot"><button type="button" class="btn btn-secondary" data-close-modal>Annuleren</button>' +
      '<button type="submit" class="btn btn-primary">Opslaan</button></div></form>'
    );
    modal.querySelector("#balance-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var amount = Util.parseAmount(fd.get("balance"));
      if (isNaN(amount)) { UI.toast("Vul een geldig bedrag in."); return; }
      Savings.setBalance(amount, fd.get("note").trim());
      UI.closeModal();
      UI.toast("Saldo bijgewerkt.");
      render(container);
    });
  }

  function openJarModal(container, jar) {
    var isEdit = !!jar;
    var modal = UI.openModal(
      '<div class="modal-head"><h3>' + (isEdit ? "Potje bewerken" : "Nieuw potje") + '</h3><button class="icon-btn" data-close-modal aria-label="Sluiten">' + Icon("x") + '</button></div>' +
      '<form id="jar-form">' +
      '<div class="field"><label>Naam</label><input class="input" name="name" value="' + Util.escapeHtml(jar ? jar.name : "") + '" placeholder="bv. Noodbudget" required></div>' +
      '<div class="field"><label>Bedrag</label><input class="input mono" name="amount" inputmode="decimal" value="' + (jar ? jar.amount : "") + '" placeholder="0,00" required></div>' +
      '<div class="field"><label>Doelbedrag (optioneel)</label><input class="input mono" name="goal" inputmode="decimal" value="' + (jar && jar.goal ? jar.goal : "") + '" placeholder="0,00"></div>' +
      '<div class="modal-foot">' +
      (isEdit ? '<button type="button" class="btn btn-danger" id="jar-delete" style="margin-right:auto;">' + Icon("trash") + " Verwijderen</button>" : "") +
      '<button type="button" class="btn btn-secondary" data-close-modal>Annuleren</button>' +
      '<button type="submit" class="btn btn-primary">Opslaan</button></div></form>'
    );
    modal.querySelector("#jar-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var amount = Util.parseAmount(fd.get("amount")) || 0;
      var goal = fd.get("goal") ? Util.parseAmount(fd.get("goal")) : null;
      var name = fd.get("name").trim();
      if (!name) { UI.toast("Geef het potje een naam."); return; }
      if (isEdit) Savings.updateJar(jar.id, { name: name, amount: amount, goal: goal });
      else Savings.addJar(name, amount, goal);
      UI.closeModal();
      UI.toast("Potje opgeslagen.");
      render(container);
    });
    if (isEdit) {
      modal.querySelector("#jar-delete").addEventListener("click", function () {
        UI.confirmDialog({ title: "Potje verwijderen?", message: "\u2018" + jar.name + "\u2019 wordt verwijderd. Het bedrag blijft deel van je totale saldo.", danger: true, okLabel: "Verwijderen" })
          .then(function (ok) {
            if (!ok) return;
            Savings.removeJar(jar.id);
            UI.closeModal();
            UI.toast("Potje verwijderd.");
            render(container);
          });
      });
    }
  }

  window.SavingsView = { render: render };
})();
