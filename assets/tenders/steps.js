/* «Как начать работать»: когда блок впервые попадает на экран, ставит .tsteps_in — карточки выезжают по очереди,
   скобка «одновременно» и стрелка прорисовываются (tenders.css). .tsteps_ready прячет их до этого момента: без JS
   и без IntersectionObserver блок просто виден сразу. */
(function () {
  "use strict";
  var el = document.querySelector(".tsteps");
  if (!el || !("IntersectionObserver" in window)) return;
  el.classList.add("tsteps_ready");
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      el.classList.add("tsteps_in");
      io.disconnect();
    });
  }, { threshold: 0.35 });
  io.observe(el);
})();
