/* Grootboek — csvwizard.js
   Multi-step import flow: kies bestand -> koppel kolommen -> importeer.
   Because every bank / maaltijdchequekaart exports a different CSV layout, the
   mapping step is the core of this feature rather than an edge case. */
(function () {
  "use strict";

  function accountLabel(account) { return account === "bank" ? "bankrekening" : "maaltijdcheques"; }

  function openImportWizard(account, onDone) {
    var wiz = { headers: [], rows: [], mapping: null, matchedProfile: null, encoding: "utf-8", rawBuffer: null };

    var modal = UI.openModal(stepUploadHTML(account), { persistent: true });
    modal.classList.add("modal-wide");
    wireUploadStep(modal, account, wiz, onDone);
  }

  function stepUploadHTML(account) {
    return (
      '<div class="modal-head"><h3>Importeer ' + accountLabel(account) + '</h3><button class="icon-btn" data-close-modal aria-label="Sluiten">' + Icon("x") + "</button></div>" +
      stepper(1) +
      '<div class="dropzone" id="dropzone" tabindex="0" role="button" aria-label="Bestand kiezen">' +
      Icon("upload") +
      "<div><strong>Sleep je CSV-bestand hierheen</strong><br><span class='text-sm'>of klik om te kiezen \u2014 export van je bank of maaltijdchequekaart</span></div>" +
      '<input type="file" id="file-input" accept=".csv,text/csv" style="display:none;">' +
      "</div>" +
      '<p class="help-text mt-14">' + (window.SheetsSync && SheetsSync.isEnabled()
        ? "Cloudsync staat aan: dit bestand wordt na import verwerkt tot transacties die (net als je andere gegevens) meesynchroniseren naar je eigen Google Sheet."
        : "Je gegevens verlaten je apparaat niet: alles wordt lokaal in je browser verwerkt.") + "</p>"
    );
  }

  function stepper(active) {
    function dot(n, label) {
      var cls = n < active ? "done" : n === active ? "active" : "";
      return '<div class="step-dot ' + cls + '" title="' + label + '">' + (n < active ? Icon("check") : n) + "</div>";
    }
    return (
      '<div class="stepper">' + dot(1, "Bestand") +
      '<div class="step-line ' + (active > 1 ? "done" : "") + '"></div>' + dot(2, "Kolommen") +
      '<div class="step-line ' + (active > 2 ? "done" : "") + '"></div>' + dot(3, "Klaar") +
      "</div>"
    );
  }

  function wireUploadStep(modal, account, wiz, onDone) {
    var dropzone = modal.querySelector("#dropzone");
    var fileInput = modal.querySelector("#file-input");
    dropzone.addEventListener("click", function () { fileInput.click(); });
    dropzone.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") fileInput.click(); });
    ["dragover", "dragenter"].forEach(function (ev) {
      dropzone.addEventListener(ev, function (e) { e.preventDefault(); dropzone.classList.add("dragover"); });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      dropzone.addEventListener(ev, function (e) { e.preventDefault(); dropzone.classList.remove("dragover"); });
    });
    dropzone.addEventListener("drop", function (e) {
      var f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleFile(f);
    });
    fileInput.addEventListener("change", function () {
      if (fileInput.files[0]) handleFile(fileInput.files[0]);
    });

    function handleFile(file) {
      if (!/\.csv$/i.test(file.name) && file.type.indexOf("csv") === -1 && file.type !== "text/plain") {
        UI.toast("Kies een CSV-bestand (.csv).");
        return;
      }
      CSVImport.readFileAsBuffer(file).then(function (buffer) {
        wiz.rawBuffer = CSVImport.stripUtf8Bom(buffer);
        wiz.encoding = CSVImport.bestEncodingGuess(wiz.rawBuffer);
        wiz.fileName = file.name;
        loadWithEncoding(wiz.encoding);
      }).catch(function () { UI.toast("Kon het bestand niet lezen."); });
    }

    function loadWithEncoding(encoding) {
      var text = CSVImport.decode(wiz.rawBuffer, encoding);
      var parsed = CSVImport.parseText(text);
      if (!parsed.headers.length || !parsed.rows.length) {
        UI.toast("Kon geen tabel herkennen in dit bestand.");
        return;
      }
      // Eerst kijken of dit een van de vaste, ingebouwde standaardformaten is
      // (bv. ING-rekeninguittreksel, Pluxee-export). Zo ja, dan verrijken we de
      // rijen met de afgeleide kolom(men) die dat formaat nodig heeft (bv. het
      // juiste teken bij Pluxee) vóórdat we verder gaan — dit gebeurt bij élke
      // import met deze kolomkoppen, dus onafhankelijk van eerder opgeslagen
      // profielen.
      wiz.knownFormat = CSVImport.detectKnownFormat(account, parsed.headers);
      if (wiz.knownFormat) parsed = CSVImport.applyKnownFormat(wiz.knownFormat, parsed);

      wiz.headers = parsed.headers;
      wiz.rows = parsed.rows;
      wiz.encoding = encoding;
      wiz.matchedProfile = CSVImport.findMatchingProfile(account, wiz.headers);
      wiz.mapping = wiz.matchedProfile ? Object.assign({}, wiz.matchedProfile.mapping)
        : wiz.knownFormat ? Object.assign({}, wiz.knownFormat.mapping)
        : CSVImport.suggestMapping(wiz.headers);
      renderMappingStep(modal, account, wiz, onDone);
    }
  }

  function renderMappingStep(modal, account, wiz, onDone) {
    var m = wiz.mapping;
    var previewRows = wiz.rows.slice(0, 5);
    modal.innerHTML =
      '<div class="modal-head"><h3>Koppel de kolommen</h3><button class="icon-btn" data-close-modal aria-label="Sluiten">' + Icon("x") + "</button></div>" +
      stepper(2) +
      (wiz.matchedProfile
        ? '<div class="summary-box mt-8" style="margin-bottom:14px;">' + Icon("check") + " Herkend als profiel \u2018" + Util.escapeHtml(wiz.matchedProfile.name) + "\u2019 \u2014 kolommen automatisch ingevuld."
        : wiz.knownFormat
        ? '<div class="summary-box mt-8" style="margin-bottom:14px;">' + Icon("check") + " Herkend als vast standaardformaat \u2018" + Util.escapeHtml(wiz.knownFormat.label) + "\u2019 \u2014 kolommen (en waar nodig het teken van het bedrag) automatisch correct ingevuld. Controleer gerust en bevestig."
        : "") +
      '<div class="preview-table-wrap mt-8" style="max-height:160px; overflow-y:auto;">' + previewTableHTML(wiz.headers, previewRows) + "</div>" +
      '<button type="button" class="btn btn-ghost btn-sm mt-8" id="try-other-encoding">' + Icon("refresh") + " Tekst ziet er vreemd uit? Probeer andere codering</button>" +
      '<form id="mapping-form" class="mt-14">' +
      '<div class="mapping-grid">' +
      selectField("dateColumn", "Datumkolom", wiz.headers, m.dateColumn, true) +
      dateFormatField(m.dateFormat) +
      selectField("descColumn", "Omschrijving / mededeling", wiz.headers, m.descColumn, true) +
      selectField("counterpartyColumn", "Naam tegenpartij (optioneel)", wiz.headers, m.counterpartyColumn, false) +
      "</div>" +
      '<div class="field mt-14"><label>Bedrag</label>' +
      '<div class="flex gap-10" style="margin-bottom:8px;">' +
      radioField("amountMode", "single", "\u00c9\u00e9n kolom (+ inkomsten / - uitgaven)", m.amountMode === "single") +
      radioField("amountMode", "debitcredit", "Twee kolommen (debet / credit)", m.amountMode === "debitcredit") +
      "</div>" +
      '<div id="amount-single" class="' + (m.amountMode === "debitcredit" ? "hidden" : "") + '">' +
      selectField("amountColumn", null, wiz.headers, m.amountColumn, true, true) +
      '<label class="checkbox-row mt-8"><input type="checkbox" name="flipSign" ' + (m.flipSign ? "checked" : "") + '> Teken omkeren (als uitgaven positief staan)</label>' +
      "</div>" +
      '<div id="amount-double" class="' + (m.amountMode === "debitcredit" ? "" : "hidden") + ' field-row">' +
      selectField("debitColumn", "Debet (af)", wiz.headers, m.debitColumn, false, true) +
      selectField("creditColumn", "Credit (bij)", wiz.headers, m.creditColumn, false, true) +
      "</div></div>" +
      '<div class="field mt-14"><label class="checkbox-row"><input type="checkbox" id="save-profile-cb" checked> Onthoud deze koppeling voor volgende imports als</label>' +
      '<input class="input mt-8" id="profile-name" value="' + Util.escapeHtml((wiz.matchedProfile && wiz.matchedProfile.name) || (wiz.knownFormat && wiz.knownFormat.label) || suggestProfileName(account)) + '"></div>' +
      '<div class="modal-foot">' +
      '<button type="button" class="btn btn-secondary" id="back-to-upload">' + Icon("arrowLeft") + " Terug</button>" +
      '<button type="submit" class="btn btn-primary">Importeer transacties</button>' +
      "</div></form>";

    modal.querySelector("#back-to-upload").addEventListener("click", function () {
      modal.innerHTML = stepUploadHTML(account);
      wireUploadStep(modal, account, wiz, onDone);
    });

    modal.querySelector("#try-other-encoding").addEventListener("click", function () {
      var next = wiz.encoding === "utf-8" ? "windows-1252" : "utf-8";
      var text = CSVImport.decode(wiz.rawBuffer, next);
      var parsed = CSVImport.parseText(text);
      wiz.knownFormat = CSVImport.detectKnownFormat(account, parsed.headers);
      if (wiz.knownFormat) parsed = CSVImport.applyKnownFormat(wiz.knownFormat, parsed);
      wiz.headers = parsed.headers;
      wiz.rows = parsed.rows;
      wiz.encoding = next;
      wiz.matchedProfile = CSVImport.findMatchingProfile(account, wiz.headers);
      wiz.mapping = wiz.matchedProfile ? Object.assign({}, wiz.matchedProfile.mapping)
        : wiz.knownFormat ? Object.assign({}, wiz.knownFormat.mapping)
        : CSVImport.suggestMapping(wiz.headers);
      UI.toast("Codering gewijzigd naar " + next + ".");
      renderMappingStep(modal, account, wiz, onDone);
    });

    modal.querySelectorAll('input[name="amountMode"]').forEach(function (r) {
      r.addEventListener("change", function () {
        modal.querySelector("#amount-single").classList.toggle("hidden", r.value !== "single" || !r.checked);
        modal.querySelector("#amount-double").classList.toggle("hidden", r.value !== "debitcredit" || !r.checked);
      });
    });

    modal.querySelector("#mapping-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var mapping = {
        dateColumn: fd.get("dateColumn"),
        dateFormat: fd.get("dateFormat") || "auto",
        descColumn: fd.get("descColumn"),
        counterpartyColumn: fd.get("counterpartyColumn") || fd.get("descColumn"),
        amountMode: fd.get("amountMode"),
        amountColumn: fd.get("amountColumn"),
        flipSign: fd.get("flipSign") === "on",
        debitColumn: fd.get("debitColumn"),
        creditColumn: fd.get("creditColumn")
      };
      if (!mapping.dateColumn || !mapping.descColumn) { UI.toast("Kies minstens een datum- en omschrijvingskolom."); return; }
      if (mapping.amountMode === "single" && !mapping.amountColumn) { UI.toast("Kies een bedragkolom."); return; }
      if (mapping.amountMode === "debitcredit" && (!mapping.debitColumn || !mapping.creditColumn)) { UI.toast("Kies zowel de debet- als creditkolom."); return; }

      var normalizedRows = CSVImport.applyMapping(wiz.rows, mapping);
      var result = Transactions.importRows(account, normalizedRows);

      if (modal.querySelector("#save-profile-cb").checked) {
        var name = modal.querySelector("#profile-name").value.trim() || suggestProfileName(account);
        CSVImport.saveProfile(account, name, wiz.headers, mapping);
      }
      renderSummaryStep(modal, account, result, onDone);
    });
  }

  function renderSummaryStep(modal, account, result, onDone) {
    modal.innerHTML =
      '<div class="modal-head"><h3>Import voltooid</h3><button class="icon-btn" data-close-modal aria-label="Sluiten">' + Icon("x") + "</button></div>" +
      stepper(3) +
      '<div class="summary-box mt-8">' +
      "<div>" + Icon("check") + " <span class='n'>" + result.added + "</span> nieuwe transacties toegevoegd</div>" +
      (result.duplicates ? "<div>" + Icon("info") + " <span class='n'>" + result.duplicates + "</span> duplicaten overgeslagen (al eerder ge\u00efmporteerd)</div>" : "") +
      (result.pendingIncome ? "<div>" + Icon("alert") + " <span class='n'>" + result.pendingIncome + "</span> mogelijke inkomsten wachten op jouw bevestiging</div>" : "") +
      "</div>" +
      '<div class="modal-foot"><button class="btn btn-primary" id="wizard-done">Bekijk transacties</button></div>';
    modal.querySelector("#wizard-done").addEventListener("click", function () {
      UI.closeModal();
      if (onDone) onDone(result);
    });
  }

  function previewTableHTML(headers, rows) {
    return '<table class="preview-table"><thead><tr>' +
      headers.map(function (h) { return "<th>" + Util.escapeHtml(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" +
      rows.map(function (r) {
        return "<tr>" + headers.map(function (h) { return "<td>" + Util.escapeHtml(r[h]) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
  }

  function selectField(name, label, headers, selected, required, bare) {
    var opts = '<option value="">\u2014 kies kolom \u2014</option>' + headers.map(function (h) {
      return '<option value="' + Util.escapeHtml(h) + '"' + (h === selected ? " selected" : "") + '>' + Util.escapeHtml(h) + "</option>";
    }).join("");
    var wrapClass = bare ? "field" : "field";
    return '<div class="' + wrapClass + '">' + (label ? "<label>" + label + (required ? "" : " <span class='text-faint'>(optioneel)</span>") + "</label>" : "") +
      '<select class="input" name="' + name + '"' + (required ? " required" : "") + ">" + opts + "</select></div>";
  }

  function dateFormatField(selected) {
    var opts = [
      ["auto", "Automatisch herkennen"],
      ["DMY", "DD/MM/JJJJ (Europees)"],
      ["MDY", "MM/DD/JJJJ (VS)"]
    ];
    return '<div class="field"><label>Datumformaat</label><select class="input" name="dateFormat">' +
      opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === selected ? " selected" : "") + '>' + o[1] + "</option>"; }).join("") +
      "</select></div>";
  }

  function radioField(name, value, label, checked) {
    return '<label class="checkbox-row" style="cursor:pointer;"><input type="radio" name="' + name + '" value="' + value + '" ' + (checked ? "checked" : "") + "> " + label + "</label>";
  }

  function suggestProfileName(account) {
    return account === "bank" ? "Mijn bank" : "Mijn maaltijdcheques";
  }

  window.CSVWizard = { open: openImportWizard };
})();
