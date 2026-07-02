/* Grootboek — txn-shared.js
   Shared between the Bank and Maaltijdcheques pages: category chip rendering,
   category <select> options, and the add/edit transaction modal. */
(function () {
  "use strict";

  function categoryPill(catId) {
    var cat = Categories.byId(catId);
    if (!cat) return "";
    return '<span class="pill" style="background:color-mix(in srgb, ' + cat.color + ' 16%, transparent); color:' + cat.color + ';">' +
      '<span class="dot" style="background:' + cat.color + '"></span>' + Util.escapeHtml(cat.name) + "</span>";
  }

  function categorySelectOptions(selectedId) {
    return Categories.all().map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === selectedId ? " selected" : "") + '>' + Util.escapeHtml(c.name) + "</option>";
    }).join("");
  }

  function openTxnModal(account, txn, onSaved) {
    var isEdit = !!txn;
    var title = isEdit ? "Transactie bewerken" : "Transactie toevoegen";
    var accountLabel = account === "bank" ? "bankrekening" : "maaltijdcheques";
    var d = txn ? txn.date : Util.todayISO();
    var amountAbs = txn ? Math.abs(txn.amount).toFixed(2).replace(".", ",") : "";
    var isIncomeDefault = txn ? txn.amount > 0 : false;
    var modal = UI.openModal(
      '<div class="modal-head"><h3>' + title + '</h3><button class="icon-btn" data-close-modal aria-label="Sluiten">' + Icon("x") + '</button></div>' +
      '<form id="txn-form">' +
      '<div class="field"><label>Beschrijving</label>' +
      '<input class="input" name="description" placeholder="bv. Colruyt Sint-Niklaas" value="' + Util.escapeHtml(txn ? txn.description : "") + '" required></div>' +
      '<div class="field-row">' +
      '<div class="field"><label>Datum</label><input class="input" type="date" name="date" value="' + d + '" required></div>' +
      '<div class="field"><label>Bedrag (€)</label><input class="input mono" name="amount" inputmode="decimal" placeholder="0,00" value="' + amountAbs + '" required></div>' +
      '</div>' +
      '<div class="field"><label class="checkbox-row" style="display:flex;"><input type="checkbox" name="isIncome" ' + (isIncomeDefault ? "checked" : "") + '> Dit is inkomen (geld binnengekomen op mijn ' + accountLabel + ')</label></div>' +
      '<div class="field"><label>Categorie</label><select class="input" name="category">' + categorySelectOptions(txn ? txn.category : Categories.fallbackId()) + '</select></div>' +
      '<div class="field"><label>Notitie (optioneel)</label><input class="input" name="note" value="' + Util.escapeHtml(txn ? txn.note || "" : "") + '"></div>' +
      '<div class="modal-foot">' +
      (isEdit ? '<button type="button" class="btn btn-danger" id="txn-delete" style="margin-right:auto;">' + Icon("trash") + " Verwijderen</button>" : "") +
      '<button type="button" class="btn btn-secondary" data-close-modal>Annuleren</button>' +
      '<button type="submit" class="btn btn-primary">' + Icon("check") + " Opslaan</button>" +
      "</div></form>"
    );

    if (!isEdit) {
      var categoryTouched = false;
      var descInput = modal.querySelector('[name="description"]');
      var catSelect = modal.querySelector('[name="category"]');
      catSelect.addEventListener("change", function () { categoryTouched = true; });
      descInput.addEventListener("input", Util.debounce(function () {
        if (categoryTouched || !descInput.value.trim()) return;
        catSelect.value = Categories.guessCategory(descInput.value, descInput.value);
      }, 300));
    }

    modal.querySelector("#txn-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var amount = Util.parseAmount(fd.get("amount"));
      if (isNaN(amount)) { UI.toast("Vul een geldig bedrag in."); return; }
      var isIncome = fd.get("isIncome") === "on";
      amount = isIncome ? Math.abs(amount) : -Math.abs(amount);
      var fields = {
        date: fd.get("date"),
        description: fd.get("description").trim(),
        counterparty: fd.get("description").trim(),
        amount: amount,
        category: fd.get("category"),
        note: fd.get("note").trim()
      };
      if (isEdit) {
        Transactions.update(account, txn.id, fields);
        UI.toast("Transactie bijgewerkt.");
      } else {
        Transactions.addManual(account, fields);
        UI.toast("Transactie toegevoegd.");
      }
      UI.closeModal();
      if (onSaved) onSaved();
    });

    if (isEdit) {
      modal.querySelector("#txn-delete").addEventListener("click", function () {
        UI.confirmDialog({
          title: "Transactie verwijderen?",
          message: "Dit verwijdert \u2018" + txn.description + "\u2019 definitief.",
          danger: true, okLabel: "Verwijderen"
        }).then(function (ok) {
          if (!ok) return;
          Transactions.remove(account, txn.id);
          UI.closeModal();
          UI.toast("Transactie verwijderd.");
          if (onSaved) onSaved();
        });
      });
    }
  }

  window.TxnShared = { categoryPill: categoryPill, categorySelectOptions: categorySelectOptions, openTxnModal: openTxnModal };
})();
