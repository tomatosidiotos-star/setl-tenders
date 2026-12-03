/* «Ближайшие тендеры» list (deadline within 14 days, tools/tenders/model.py), grouped by work category. Pure function: UMD, module.exports for node, window.renderList for
   the browser. Groups come ready from the snapshot (tools/tenders/model.py, CATEGORIES); icons for the keys are in icons.js.
   Needs util.js (window.tendersUtil) and icons.js (window.tendersIcons) loaded first. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./util.js"), require("./icons.js"));
  else root.renderList = factory(root.tendersUtil, root.tendersIcons);
})(typeof self !== "undefined" ? self : this, function (util, icons) {
  var esc = util.esc;
  var truncate = util.truncate;

  var MAX_NAME = 120;
  var MAX_ADDRESS = 70;

  // "11.11 15:00" on snapshot date "11.11.2026" → "сегодня до 15:00"
  function deadline(label, date) {
    var today = date && String(label).slice(0, 5) === String(date).slice(0, 5);
    return today ? "сегодня до " + esc(String(label).slice(6)) : "до " + esc(label);
  }

  // теги объектов для верхней строки (рядом со сроком); пусто, если объектов нет
  function objectsHtml(lot) {
    return (lot.objects || []).map(function (o) {
      return o.slug
        ? '<button type="button" class="tlot__obj" data-slug="' + esc(o.slug) + '" title="Показать на карте">' + esc(o.name) + "</button>"
        : '<span class="tlot__obj tlot__obj_off" title="Объекта нет на карте">' + esc(o.name) + "</span>";
    }).join("");
  }

  // строка под названием: адрес, если объектов нет
  function whereHtml(lot) {
    if ((lot.objects || []).length) return "";
    if (lot.address) {
      return '<p class="tlot__where" title="' + esc(lot.address) + '">' + esc(truncate(lot.address, MAX_ADDRESS)) + "</p>";
    }
    return '<p class="tlot__where">объект не указан</p>';
  }

  function lotHtml(lot, date) {
    var title = esc(truncate(lot.name, MAX_NAME));
    var name = util.isEtpUrl(lot.url)
      ? '<a class="tlot__name" href="' + esc(lot.url) + '" target="_blank" rel="noopener" title="' + esc(lot.name) + '">' + title + "</a>"
      : '<span class="tlot__name" title="' + esc(lot.name) + '">' + title + "</span>";
    var slugs = (lot.objects || []).map(function (o) { return o.slug; }).filter(Boolean).join(" ");
    return (
      '<li class="tlot"' + (slugs ? ' data-slugs="' + esc(slugs) + '"' : "") + ">" +
      // верхняя строка: срок и объекты слева, номер лота справа; ниже название и адрес
      '<div class="tlot__head"><div class="tlot__tags"><span class="tlot__deadline">' + deadline(lot.deadline_label, date) + "</span>" +
      objectsHtml(lot) + '</div><span class="tlot__code">' + esc(lot.code) + "</span></div>" +
      name + whereHtml(lot) + "</li>"
    );
  }

  // opts.date "16.11.2026" (deadlines «сегодня»), opts.time "11:43": the snapshot stamp under the heading
  function renderList(groups, opts) {
    var date = opts && opts.date;
    var time = opts && opts.time;
    var stamp = date ? '<p class="tlist__date tenders-page__date">Данные на ' + esc(date) + (time ? " " + esc(time) : "") + "</p>" : "";
    groups = groups || [];
    var total = groups.reduce(function (n, g) { return n + g.lots.length; }, 0);
    var html =
      '<div class="tlist__head"><h2 class="tlist__title">Ближайшие тендеры</h2>' + stamp + "</div>";
    if (!total) return html + '<p class="tlist__empty">Ближайших тендеров нет. Все лоты — на ЭТП</p>';
    html += '<div class="tlist__scroll">';
    html += groups.map(function (g) {
      return (
        '<section class="tgroup tgroup_' + esc(g.key) + '">' +
        '<h3 class="tgroup__head"><span class="tgroup__icon">' + icons.icon(g.key) + "</span>" +
        '<span class="tgroup__label">' + esc(g.label) + '</span><span class="tgroup__count">' + g.lots.length + "</span></h3>" +
        '<ul class="tgroup__lots">' + g.lots.map(function (l) { return lotHtml(l, date); }).join("") + "</ul></section>"
      );
    }).join("");
    return html + "</div>";
  }

  return renderList;
});
