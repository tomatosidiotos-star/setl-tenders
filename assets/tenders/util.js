/* Helpers shared by card.js and list.js. UMD: module.exports for node, window.tendersUtil for the browser. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.tendersUtil = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var ETP_PREFIX = "https://etp.praktis.ru/";

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Cuts by code points, not UTF-16 units, so emoji and surrogate pairs are never split.
  function truncate(text, max) {
    var chars = Array.from(String(text == null ? "" : text));
    return chars.length <= max ? chars.join("") : chars.slice(0, max - 1).join("") + "…";
  }

  // Only links to the ETP itself are rendered as links: lot URLs come from scraped data.
  function isEtpUrl(url) {
    return typeof url === "string" && url.indexOf(ETP_PREFIX) === 0;
  }

  return { esc: esc, truncate: truncate, isEtpUrl: isEtpUrl };
});
