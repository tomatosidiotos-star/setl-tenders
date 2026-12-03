/* Футер сайта: красная кнопка «наверх» — плавная прокрутка к началу страницы (на setlgroup.ru её оживляет код сайта). */
(function () {
  "use strict";
  var btn = document.querySelector(".footer__button-to-top");
  if (!btn) return;
  btn.setAttribute("aria-label", "Наверх");
  btn.addEventListener("click", function () {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  });
})();
