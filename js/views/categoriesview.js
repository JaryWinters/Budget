/* Grootboek — categoriesview.js */
(function () {
  "use strict";

  function setTopbar(container) {
    document.getElementById("page-subtitle").textContent = "Beheer je categorie\u00ebn en de trefwoorden waarmee transacties automatisch herkend worden.";
    var actions = document.getElementById("topbar-actions");
    actions.innerHTML = '<button class="btn btn-primary" id="btn-add-cat">' + Icon("plus") + " Categorie toevoegen</button>";
    actions.querySelector("#btn-add-cat").addEventListener("click", function () { openCatModal(container, null); });
  }

  function render(container) {
    setTopbar(container);
    var cats = Categories.all();
    container.innerHTML =
      '<div class="card">' +
      '<div class="section-head"><div><h2>Categorie\u00ebn</h2><div class="hint">' + cats.length + ' categorie' + (cats.length === 1 ? "" : "\u00ebn") + ' \u00b7 nieuwe transacties worden automatisch gekoppeld op basis van trefwoorden, of leren van je correcties.</div></div></div>' +
      '<div class="txn-list">' + cats.map(catRowHTML).join("") + "</div>" +
      "</div>";

    container.querySelectorAll("[data-edit-cat]").forEach(function (b) {
      b.addEventListener("click", function () {
        var cat = Categories.byId(b.getAttribute("data-edit-cat"));
        openCatModal(container, cat);
      });
    });
  }

  function catRowHTML(cat) {
    var kwCount = (cat.keywords || []).length;
    return '<div class="txn-row" style="grid-template-columns: 1fr auto;" data-id="' + cat.id + '">' +
      '<div class="flex gap-10" style="align-items:center;">' +
      '<span class="jar-swatch" style="background:' + cat.color + '"></span>' +
      '<div><div class="name" style="font-weight:600;">' + Util.escapeHtml(cat.name) + "</div>" +
      '<div class="sub text-faint">' + (kwCount ? kwCount + " trefwoord" + (kwCount === 1 ? "" : "en") : "Geen trefwoorden \u2014 alleen handmatig") + "</div></div></div>" +
      '<button class="icon-btn" data-edit-cat="' + cat.id + '" aria-label="Bewerken">' + Icon("edit") + "</button>" +
      "</div>";
  }

  function openCatModal(container, cat) {
    var isEdit = !!cat;
    var isProtected = cat && cat.id === "cat-overig";
    var modal = UI.openModal(
      '<div class="modal-head"><h3>' + (isEdit ? "Categorie bewerken" : "Nieuwe categorie") + '</h3><button class="icon-btn" data-close-modal aria-label="Sluiten">' + Icon("x") + '</button></div>' +
      '<form id="cat-form">' +
      '<div class="field"><label>Naam</label><input class="input" name="name" value="' + Util.escapeHtml(cat ? cat.name : "") + '" required></div>' +
      '<div class="field"><label>Kleur</label>' +
      '<div class="flex gap-8" id="color-swatches" style="flex-wrap:wrap;">' +
      Categories.PALETTE.map(function (c) {
        var selected = (cat ? cat.color : Categories.PALETTE[0]) === c;
        return '<button type="button" class="icon-btn" data-color="' + c + '" style="background:' + c + '; border-color:' + (selected ? "var(--ink)" : "transparent") + '; width:28px;height:28px;"></button>';
      }).join("") + '<input type="hidden" name="color" value="' + (cat ? cat.color : Categories.PALETTE[0]) + '"></div></div>' +
      '<div class="field"><label>Trefwoorden <span class="text-faint">(komma-gescheiden \u2014 herkent transacties automatisch bij import)</span></label>' +
      '<textarea class="input" name="keywords" rows="3" placeholder="bv. colruyt, delhaize, aldi">' + Util.escapeHtml((cat && cat.keywords || []).join(", ")) + "</textarea></div>" +
      '<div class="modal-foot">' +
      (isEdit && !isProtected ? '<button type="button" class="btn btn-danger" id="cat-delete" style="margin-right:auto;">' + Icon("trash") + " Verwijderen</button>" : "") +
      '<button type="button" class="btn btn-secondary" data-close-modal>Annuleren</button>' +
      '<button type="submit" class="btn btn-primary">Opslaan</button></div></form>'
    );

    modal.querySelectorAll("[data-color]").forEach(function (sw) {
      sw.addEventListener("click", function () {
        modal.querySelectorAll("[data-color]").forEach(function (s) { s.style.borderColor = "transparent"; });
        sw.style.borderColor = "var(--ink)";
        modal.querySelector('input[name="color"]').value = sw.getAttribute("data-color");
      });
    });

    modal.querySelector("#cat-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var name = fd.get("name").trim();
      if (!name) { UI.toast("Geef de categorie een naam."); return; }
      var keywords = fd.get("keywords").split(",").map(function (k) { return k.trim(); }).filter(Boolean);
      var color = fd.get("color");
      if (isEdit) Categories.update(cat.id, { name: name, keywords: keywords, color: color });
      else Categories.add(name, color, "dot");
      UI.closeModal();
      UI.toast("Categorie opgeslagen.");
      App.refreshCurrentPage();
    });

    if (isEdit && !isProtected) {
      modal.querySelector("#cat-delete").addEventListener("click", function () {
        UI.confirmDialog({
          title: "Categorie verwijderen?",
          message: "Transacties in \u2018" + cat.name + "\u2019 worden verplaatst naar \u2018Overig\u2019.",
          danger: true, okLabel: "Verwijderen"
        }).then(function (ok) {
          if (!ok) return;
          Categories.remove(cat.id);
          UI.closeModal();
          UI.toast("Categorie verwijderd.");
          App.refreshCurrentPage();
        });
      });
    }
  }

  window.CategoriesView = { render: render };
})();
