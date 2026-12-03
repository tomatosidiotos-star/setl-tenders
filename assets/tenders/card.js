/* Card HTML for one object. Pure function: UMD, module.exports for node and window.renderCard for the browser.
   Needs util.js (window.tendersUtil) loaded first. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./util.js"));
  else root.renderCard = factory(root.tendersUtil);
})(typeof self !== "undefined" ? self : this, function (util) {
  var esc = util.esc;
  var truncate = util.truncate;

  var ETP_ALL = "https://etp.praktis.ru/purchases?sectionOrg=37";
  var MAX_LOTS = 3;
  var MAX_NAME = 90;

  function link(href, inner) {
    return '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + inner + "</a>";
  }

  function lotHtml(lot, pinned) {
    var title = esc(truncate(lot.name, MAX_NAME));
    var linkable = pinned && util.isEtpUrl(lot.url);
    return (
      '<li class="card__lot' + (lot.urgent ? " card__lot_urgent" : "") + '">' +
      '<div class="card__lot-name" title="' + esc(lot.name) + '">' + (linkable ? link(lot.url, title) : title) + "</div>" +
      '<div class="card__lot-deadline">' + "приём заявок до " + esc(lot.deadline_label) + "</div></li>"
    );
  }

  function lotsHtml(lots, pinned) {
    if (!lots || !lots.length) {
      return '<p class="card__empty">Открытых тендеров по объекту нет. Все лоты — на ЭТП</p>';
    }
    var html = '<div class="card__section">Ближайшие тендеры</div><ul class="card__lots">';
    html += lots.slice(0, MAX_LOTS).map(function (lot) { return lotHtml(lot, pinned); }).join("");
    html += "</ul>";
    if (lots.length > MAX_LOTS) html += '<div class="card__more">и ещё ' + (lots.length - MAX_LOTS) + "</div>";
    return html;
  }

  function contactHtml(contact, pinned) {
    if (!contact) return "";
    var phone = contact.phone ? esc(contact.phone) : "";
    var email = contact.email ? esc(contact.email) : "";
    if (pinned) {
      var digits = String(contact.phone || "").replace(/[^0-9+]/g, "");
      if (contact.phone) phone = '<a href="tel:' + esc(digits) + '">' + phone + "</a>";
      if (contact.email) email = '<a href="mailto:' + esc(contact.email) + '">' + email + "</a>";
    }
    var html = '<div class="card__contact"><div class="card__section">Контакт</div>';
    html += '<div class="card__person">' + esc(contact.name) + "</div>";
    if (contact.position) html += '<div class="card__position">' + esc(contact.position) + "</div>";
    var reach = [phone, email].filter(Boolean).join(" · ");
    if (reach) html += '<div class="card__reach">' + reach + "</div>";
    if (contact.note) html += '<div class="card__note">' + esc(contact.note) + "</div>";
    return html + "</div>";
  }

  function renderCard(obj, opts) {
    var pinned = !!(opts && opts.pinned);
    var meta = [obj.class, obj.deadline_label ? "сдача " + obj.deadline_label : ""].filter(Boolean).map(esc).join(" · ");
    var etp = pinned ? link(ETP_ALL, "Все тендеры — на ЭТП") : "Все тендеры — на ЭТП";
    return (
      '<div class="card">' +
      '<div class="card__title">' + esc(obj.name) + "</div>" +
      '<div class="card__meta">' + meta + "</div>" +
      '<div class="card__address" title="' + esc(obj.address) + '">' + esc(obj.address) + "</div>" +
      lotsHtml(obj.lots, pinned) +
      contactHtml(obj.contact, pinned) +
      '<div class="card__etp">' + etp + "</div></div>"
    );
  }

  return renderCard;
});
