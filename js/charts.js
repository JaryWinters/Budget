/* Grootboek — charts.js
   Small hand-rolled SVG charts (donut + bars) — kept dependency-free on purpose. */
(function () {
  "use strict";

  function donutSVG(segments, size) {
    size = size || 148;
    var r = size / 2 - 10, cx = size / 2, cy = size / 2;
    var circumference = 2 * Math.PI * r;
    var total = segments.reduce(function (s, seg) { return s + seg.amount; }, 0);
    if (total <= 0) {
      return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + " " + size + '">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="var(--paper-sunk)" stroke-width="16"/></svg>';
    }
    var offset = 0;
    var circles = segments.map(function (seg) {
      var frac = seg.amount / total;
      var len = frac * circumference;
      var gap = circumference - len;
      var circle = '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + seg.color +
        '" stroke-width="16" stroke-dasharray="' + len.toFixed(1) + " " + gap.toFixed(1) + '" ' +
        'stroke-dashoffset="' + (-offset).toFixed(1) + '" transform="rotate(-90 ' + cx + " " + cy + ')" stroke-linecap="butt"></circle>';
      offset += len;
      return circle;
    }).join("");
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + " " + size + '" role="img" aria-label="Uitgaven per categorie">' +
      circles + "</svg>";
  }

  function legendHTML(segments, total) {
    return segments.map(function (seg) {
      var pct = total > 0 ? Math.round((seg.amount / total) * 100) : 0;
      return '<div class="legend-row"><span class="sw" style="background:' + seg.color + '"></span>' +
        '<span class="lbl">' + Util.escapeHtml(seg.name) + ' <span class="text-faint">' + pct + "%</span></span>" +
        '<span class="val">' + Util.formatCurrency(seg.amount) + "</span></div>";
    }).join("");
  }

  function categoryDonut(segments) {
    var total = segments.reduce(function (s, seg) { return s + seg.amount; }, 0);
    if (!segments.length) {
      return '<div class="empty" style="padding:26px 10px;"><p>Nog geen uitgaven deze maand om weer te geven.</p></div>';
    }
    var top = segments.slice(0, 7);
    var rest = segments.slice(7);
    if (rest.length) {
      var restTotal = rest.reduce(function (s, seg) { return s + seg.amount; }, 0);
      top.push({ name: "Overige categorieën", color: "#8B9689", amount: restTotal });
    }
    return '<div class="donut-wrap"><div>' + donutSVG(top) + '</div><div class="donut-legend">' + legendHTML(top, total) + "</div></div>";
  }

  function barChart(rows, opts) {
    opts = opts || {};
    var max = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.value); }).concat([1]));
    return '<div class="bar-chart">' + rows.map(function (r) {
      var pct = Math.max(2, Math.round((Math.abs(r.value) / max) * 100));
      var color = r.color || (r.value < 0 ? "var(--clay)" : "var(--moss)");
      return '<div class="bar-row"><div class="bar-label">' + Util.escapeHtml(r.label) + '</div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%;background:' + color + ';"></div></div>' +
        '<div class="bar-val">' + Util.formatCurrency(r.value) + "</div></div>";
    }).join("") + "</div>";
  }

  window.Charts = { categoryDonut: categoryDonut, barChart: barChart, donutSVG: donutSVG };
})();
