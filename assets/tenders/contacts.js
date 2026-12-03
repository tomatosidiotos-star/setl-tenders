/* «Контакты»: every link to #contacts opens the contacts dialog; Esc, the × button or a click on the backdrop close it.
   #contacts in the address (on load or changed later) opens it too. */
(function () {
  "use strict";

  var dialog = document.getElementById("contacts");
  if (!dialog) return;
  var modal = typeof dialog.showModal === "function";
  var opener = null;

  function open(from) {
    if (dialog.open) return;
    opener = from || null;
    if (modal) dialog.showModal();
    else dialog.setAttribute("open", "");
    var close = dialog.querySelector("[data-close]");
    if (close) close.focus();
  }

  function close() {
    if (!dialog.open) return;
    if (modal) dialog.close();
    else {
      dialog.removeAttribute("open");
      onClosed();
    }
  }

  function onClosed() {
    if (window.location.hash === "#contacts" && window.history.replaceState) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    if (opener && opener.focus) opener.focus();
    opener = null;
  }

  document.addEventListener("click", function (e) {
    var link = e.target.closest && e.target.closest('a[href="#contacts"]');
    if (!link) return;
    e.preventDefault();
    open(link);
  });
  dialog.addEventListener("click", function (e) {
    if (e.target === dialog || e.target.closest("[data-close]")) close(); // the dialog itself is the backdrop area
  });
  dialog.addEventListener("close", onClosed);
  if (!modal) {
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") close();
    });
  }

  function fromHash() {
    if (window.location.hash === "#contacts") open(null);
  }
  window.addEventListener("hashchange", fromHash); // a typed or pasted #contacts on this page does not reload it
  fromHash();
})();
