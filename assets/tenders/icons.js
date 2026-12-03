/* Иконки категорий работ: 3D «красное матовое стекло», assets/tenders/glass/cat-<key>.png.
   UMD: module.exports for node, window.tendersIcons for the browser.
   Keys follow CATEGORIES in tools/tenders/model.py. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.tendersIcons = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var DIR = "assets/tenders/glass/cat-";
  // ключ → что нарисовано
  var DRAWN = {
    monolith: "каркас из плит и башенный кран",
    masonry: "кирпичная кладка",
    metal: "двутавры на болтах",
    facade: "здание с сеткой окон",
    earth: "ковш экскаватора и грунт",
    precast: "пустотные плиты и стеновая панель",
    plumbing: "кран с вентилем и каплей",
    engineering: "вилка и молния",
    landscape: "дерево и куст",
    site: "конус и ограждение",
    finishing: "валик в лотке",
    other: "планшет с чек-листом",
  };
  var KEYS = Object.keys(DRAWN);

  function icon(key) {
    var k = Object.prototype.hasOwnProperty.call(DRAWN, key) ? key : "other";
    return '<img class="tgroup__img" src="' + DIR + k + '.png" width="52" height="52" alt="" decoding="async">';
  }

  return { KEYS: KEYS, DIR: DIR, icon: icon };
});
