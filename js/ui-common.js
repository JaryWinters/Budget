/* Grootboek — ui-common.js
   Toasts, modal dialog primitive, confirm dialog, month picker widget. */
(function () {
  "use strict";

  // ---- Toasts ----
  function toast(msg) {
    var region = document.getElementById("toast-region");
    var t = Util.el('<div class="toast" role="status">' + Util.escapeHtml(msg) + "</div>");
    region.appendChild(t);
    setTimeout(function () {
      t.style.transition = "opacity .25s ease";
      t.style.opacity = "0";
      setTimeout(function () { t.remove(); }, 250);
    }, 2600);
  }

  // ---- Modal ----
  var modalStack = [];
  function openModal(innerHTML, opts) {
    opts = opts || {};
    var backdrop = Util.el('<div class="modal-backdrop"></div>');
    var modal = Util.el('<div class="modal" role="dialog" aria-modal="true"></div>');
    modal.innerHTML = innerHTML;
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);
    document.body.style.overflow = "hidden";
    if (!opts.persistent) {
      backdrop.addEventListener("mousedown", function (e) {
        if (e.target === backdrop) closeModal();
      });
    }
    modalStack.push(backdrop);
    var closeEls = modal.querySelectorAll("[data-close-modal]");
    closeEls.forEach(function (b) { b.addEventListener("click", function () { closeModal(); }); });
    var firstInput = modal.querySelector("input, select, textarea, button");
    if (firstInput) setTimeout(function () { firstInput.focus(); }, 30);
    return modal;
  }
  function closeModal() {
    var backdrop = modalStack.pop();
    if (backdrop) backdrop.remove();
    if (!modalStack.length) document.body.style.overflow = "";
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && modalStack.length) closeModal();
  });

  // ---- Confirm dialog ----
  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      var modal = openModal(
        '<div class="modal-head"><h3>' + Util.escapeHtml(opts.title || "Weet je het zeker?") + '</h3></div>' +
        '<p class="text-soft" style="font-size:14px;">' + Util.escapeHtml(opts.message || "") + '</p>' +
        '<div class="modal-foot">' +
        '<button class="btn btn-secondary" data-act="cancel">' + Util.escapeHtml(opts.cancelLabel || "Annuleren") + '</button>' +
        '<button class="btn ' + (opts.danger ? "btn-danger" : "btn-primary") + '" data-act="ok" style="' + (opts.danger ? "background:var(--clay);color:#fff;" : "") + '">' + Util.escapeHtml(opts.okLabel || "Bevestigen") + '</button>' +
        '</div>', { persistent: true }
      );
      modal.querySelector('[data-act="cancel"]').addEventListener("click", function () { closeModal(); resolve(false); });
      modal.querySelector('[data-act="ok"]').addEventListener("click", function () { closeModal(); resolve(true); });
    });
  }

  // ---- Month picker ----
  function monthPickerHTML(currentMonth) {
    var months = Transactions.availableMonths();
    if (months.indexOf(currentMonth) === -1) months.push(currentMonth);
    months.sort();
    var options = months.map(function (m) {
      return '<option value="' + m + '"' + (m === currentMonth ? " selected" : "") + '>' + Util.escapeHtml(Util.monthLabel(m)) + "</option>";
    }).join("");
    return (
      '<div class="month-picker">' +
      '<button class="icon-btn" id="month-prev" aria-label="Vorige maand" style="border:none;background:none;">' + Icon("chevronLeft") + "</button>" +
      '<select id="month-select" aria-label="Kies maand">' + options + "</select>" +
      '<button class="icon-btn" id="month-next" aria-label="Volgende maand" style="border:none;background:none;">' + Icon("chevronRight") + "</button>" +
      "</div>"
    );
  }

  function wireMonthPicker(container, onChange) {
    var sel = container.querySelector("#month-select");
    var prev = container.querySelector("#month-prev");
    var next = container.querySelector("#month-next");
    if (sel) sel.addEventListener("change", function () { onChange(sel.value); });
    if (prev) prev.addEventListener("click", function () { onChange(Util.addMonths(sel.value, -1)); });
    if (next) next.addEventListener("click", function () { onChange(Util.addMonths(sel.value, 1)); });
  }

  window.UI = {
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    confirmDialog: confirmDialog,
    monthPickerHTML: monthPickerHTML,
    wireMonthPicker: wireMonthPicker
  };
})();
