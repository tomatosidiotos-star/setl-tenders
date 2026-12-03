/* Card HTML for one object. Pure function: UMD, module.exports for node and window.renderCard for the browser.
   Needs util.js (window.tendersUtil) loaded first.
   Карточка в стиле страницы: шапка (название, класс тегом, срок сдачи и адрес строками со значками), лоты — серые
   плашки как в списке слева (метка срока + название), контакт — своя плашка, внизу закреплённая кнопка «Все тендеры — на ЭТП»;
   высота карточки не больше 600px (map.js), длинное содержимое прокручивается.
   map.js всегда передаёт pinned: true — карточка открывается наведением и сразу кликабельна (закрывается с задержкой);
   pinned: false (ссылки текстом) остаётся для статичного показа. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./util.js"));
  else root.renderCard = factory(root.tendersUtil);
})(typeof self !== "undefined" ? self : this, function (util) {
  var esc = util.esc;
  var truncate = util.truncate;

  var ETP_ALL = "https://etp.praktis.ru/purchases?sectionOrg=37";
  var MAX_LOTS = 3;
  var MAX_NAME = 90;

  // значки одной толщины (1.75 в сетке 24×24), как у кнопок карты
  function icon(d) {
    return '<svg class="card__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
  }
  var ICON = {
    calendar: icon('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    pin: icon('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.25"/>'),
    phone: icon('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>'),
    mail: icon('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>'),
    go: icon('<path d="M7 17 17 7M8 7h9v9"/>'),
  };

  function link(href, inner, cls) {
    return '<a' + (cls ? ' class="' + cls + '"' : "") + ' href="' + esc(href) + '" target="_blank" rel="noopener">' + inner + "</a>";
  }

  function lotHtml(lot, pinned) {
    var title = esc(truncate(lot.name, MAX_NAME));
    var linkable = pinned && util.isEtpUrl(lot.url);
    return (
      '<li class="card__lot">' +
      '<span class="card__lot-deadline' + (lot.urgent ? " card__lot-deadline_urgent" : "") + '">до ' + esc(lot.deadline_label) + "</span>" +
      '<div class="card__lot-name" title="' + esc(lot.name) + '">' + (linkable ? link(lot.url, title) : title) + "</div></li>"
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
    var rows = "";
    if (contact.phone) {
      var digits = String(contact.phone).replace(/[^0-9+]/g, "");
      var phone = esc(contact.phone);
      rows += '<div class="card__reach">' + ICON.phone + (pinned ? '<a href="tel:' + esc(digits) + '">' + phone + "</a>" : "<span>" + phone + "</span>") + "</div>";
    }
    if (contact.email) {
      var email = esc(contact.email);
      rows += '<div class="card__reach">' + ICON.mail + (pinned ? '<a href="mailto:' + email + '">' + email + "</a>" : "<span>" + email + "</span>") + "</div>";
    }
    var html = '<div class="card__section">Контакт</div><div class="card__contact">';
    html += '<div class="card__person">' + esc(contact.name) + "</div>";
    if (contact.position) html += '<div class="card__position">' + esc(contact.position) + "</div>";
    if (rows) html += '<div class="card__reaches">' + rows + "</div>";
    if (contact.note) html += '<div class="card__note">' + esc(contact.note) + "</div>";
    return html + "</div>";
  }

  function renderCard(obj, opts) {
    var pinned = !!(opts && opts.pinned);
    var facts = "";
    if (obj.deadline_label) facts += '<div class="card__fact">' + ICON.calendar + "<span>Сдача " + esc(obj.deadline_label) + "</span></div>";
    if (obj.address) facts += '<div class="card__fact" title="' + esc(obj.address) + '">' + ICON.pin + "<span>" + esc(obj.address) + "</span></div>";
    var etpInner = "<span>Все тендеры — на ЭТП</span>" + ICON.go;
    var etp = pinned ? link(ETP_ALL, etpInner, "card__etp") : '<span class="card__etp">' + etpInner + "</span>";
    return (
      '<div class="card' + (pinned ? " card_pinned" : "") + '">' +
      // прокручивается только содержимое, кнопка ЭТП закреплена внизу
      '<div class="card__scroll"><div class="card__head">' +
      (obj.class ? '<span class="card__class">' + esc(obj.class) + "</span>" : "") +
      '<div class="card__title">' + esc(obj.name) + "</div>" +
      (facts ? '<div class="card__facts">' + facts + "</div>" : "") +
      "</div>" +
      lotsHtml(obj.lots, pinned) +
      contactHtml(obj.contact, pinned) +
      '</div><div class="card__foot">' + etp + "</div></div>"
    );
  }

  return renderCard;
});
