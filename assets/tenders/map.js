/* Nearest tenders (left) and map of objects (right), which can go full screen. Needs Leaflet (L), window.TENDERS, renderCard and renderList;
   for the vector basemap also MapLibre GL, its Leaflet plugin and window.TENDERS_BASEMAP_STYLE (assets/basemap/style.js,
   made by tools/basemap.py). Without them the raster basemap is used. */
(function () {
  "use strict";

  var data = window.TENDERS || { objects: [] };
  // Basemap: Esri Light Gray Canvas as vector tiles with muted colour on water and greenery, Russian labels. MapLibre
  // GL draws it at the screen's pixel density, so it stays sharp on any display and at any zoom. The style is local;
  // tiles, sprite and fonts come from basemaps.arcgis.com (public, CORS «*», no key), so file:// works too.
  var ESRI_ATTRIBUTION =
    'Map &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a> — Esri, TomTom, Garmin, FAO, ' +
    "NOAA, USGS, &copy; OpenStreetMap contributors";
  var VECTOR_TIMEOUT = 10000; // ms for the first tile, then the raster fallback
  // Fallbacks (no WebGL, or the vector basemap fails): the same light grey as raster tiles, then OpenStreetMap.
  var ESRI_GRAY = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}";
  var ESRI_GRAY_LABELS = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}";
  var OSM = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  var OSM_ATTRIBUTION =
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

  // Petersburg only (Kaliningrad is left out by the model): the map cannot be panned far from the city.
  var DEFAULT_VIEW = [59.9343, 30.3351];
  var SPB_BOUNDS = [[59.45, 29.35], [60.35, 31.05]];
  var MIN_ZOOM = 9;
  var MAP_RATIO = 1.2; // ширина / высота карты: чуть шире, чем высота
  var MAP_SHARE = 0.5; // and at most half of the row, the rest is the list
  var PAN_PADDING = 20;
  var CARD_MAX_H = 600; // px, предел высоты карточки объекта
  var NARROW = "(max-width: 960px)"; // list and map stacked: tenders.css sizes the map

  function syncHeaderHeight() {
    var header = document.getElementById("header");
    if (header) document.documentElement.style.setProperty("--header-h", header.offsetHeight + "px");
  }

  function sizeMap(mapEl) {
    if (mapEl.classList.contains("tmap_full") || (window.matchMedia && window.matchMedia(NARROW).matches)) {
      mapEl.style.width = "";
      return;
    }
    var body = mapEl.parentNode;
    var w = Math.min(body.clientWidth * MAP_SHARE, mapEl.clientHeight * MAP_RATIO); // высоту задаёт tenders.css
    mapEl.style.width = Math.max(320, Math.round(w)) + "px";
  }

  function webglAvailable() {
    try {
      var c = document.createElement("canvas");
      return !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch (e) {
      return false;
    }
  }

  // Esri Light Gray raster with its labels; if it fails before any tile loaded, switch once to OpenStreetMap.
  function addRasterBasemap(map) {
    var base = L.tileLayer(ESRI_GRAY, { attribution: ESRI_ATTRIBUTION, maxNativeZoom: 16, maxZoom: 19 }).addTo(map);
    var labels = L.tileLayer(ESRI_GRAY_LABELS, { maxNativeZoom: 16, maxZoom: 19 }).addTo(map);
    var tilesLoaded = false;
    var switched = false;
    base.on("tileload", function () { tilesLoaded = true; });
    base.on("tileerror", function () {
      if (tilesLoaded || switched) return;
      switched = true;
      map.removeLayer(base);
      map.removeLayer(labels);
      L.tileLayer(OSM, { attribution: OSM_ATTRIBUTION, maxZoom: 19 }).addTo(map);
    });
    return "raster";
  }

  // Vector basemap when the browser can draw it; the raster one when it cannot, or when no vector tile arrives within
  // VECTOR_TIMEOUT. data-basemap on the map element tells which one is on.
  function addBasemap(map, mapEl) {
    function set(kind) { mapEl.setAttribute("data-basemap", kind); }
    var style = window.TENDERS_BASEMAP_STYLE;
    if (!(style && window.maplibregl && L.maplibreGL && webglAvailable())) return set(addRasterBasemap(map));

    var done = false;
    var layer = null;
    function fallback() {
      if (done) return;
      done = true;
      if (layer) map.removeLayer(layer);
      set(addRasterBasemap(map));
    }
    var timer = setTimeout(fallback, VECTOR_TIMEOUT);
    set("loading");

    function finish() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      set("vector");
    }

    function watch(gl) {
      var tileOk = false;
      var errors = 0;
      // «load» also fires when every tile failed, so the vector basemap counts only once a tile has arrived
      gl.on("data", function (e) {
        if (e.dataType !== "source" || !e.tile) return;
        tileOk = true;
        if (gl.loaded()) finish();
      });
      gl.once("load", function () { if (tileOk) finish(); });
      gl.on("error", function () {
        if (!tileOk && ++errors >= 3) fallback(); // single failed tiles later on are not a reason to switch
      });
    }

    // Leaflet adds layers only once the map has a view, and the plugin creates its MapLibre map only then
    map.whenReady(function () {
      if (done) return;
      try {
        layer = L.maplibreGL({ style: style, attribution: ESRI_ATTRIBUTION }).addTo(map);
        watch(layer.getMaplibreMap());
      } catch (e) {
        fallback(); // a basemap problem must not take the markers and the list down with it
      }
    });
  }

  // Tile attribution is required by the providers, so it stays, but compact (as in MapLibre / Mapbox): the full text
  // shows on load, collapses into an «i» button on the first drag or zoom, and the button toggles it back.
  function compactAttribution(map, mapEl) {
    L.control.attribution({ prefix: false, position: "bottomright" }).addTo(map); // no «Leaflet» prefix: not required
    var collapsed = false;
    var btn;
    function set(c) {
      collapsed = c;
      mapEl.classList.toggle("tattr_collapsed", c);
      btn.setAttribute("aria-expanded", String(!c));
      btn.title = c ? "Источники карты" : "Свернуть";
    }
    var Toggle = L.Control.extend({
      options: { position: "bottomright" },
      onAdd: function () {
        btn = L.DomUtil.create("button", "tattr__btn");
        btn.type = "button";
        btn.setAttribute("aria-label", "Источники карты");
        btn.textContent = "i";
        btn.addEventListener("click", function () { set(!collapsed); });
        L.DomEvent.disableClickPropagation(btn);
        return btn;
      },
    });
    map.addControl(new Toggle());
    set(false);
    return {
      armAutoCollapse: function () {
        function once() {
          map.off("dragstart zoomstart", once);
          set(true);
        }
        map.on("dragstart zoomstart", once);
      },
    };
  }

  // Full screen: the browser's own (Esc leaves it) or, where an element cannot go full screen (iPhone Safari), the map
  // covers the window. The button sits under the zoom buttons.
  var EXPAND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>';
  var COLLAPSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>';

  function fullscreenControl(map, mapEl, onChange) {
    var native = !!(mapEl.requestFullscreen && document.fullscreenEnabled !== false);
    var btn;
    function isFull() { return mapEl.classList.contains("tmap_full"); }
    function render() {
      var full = isFull();
      btn.innerHTML = full ? COLLAPSE : EXPAND;
      btn.title = full ? "Выйти из полноэкранного режима (Esc)" : "Карта на весь экран";
      btn.setAttribute("aria-label", btn.title);
      btn.setAttribute("aria-pressed", String(full));
    }
    function set(full) {
      if (full === isFull()) return;
      mapEl.classList.toggle("tmap_full", full);
      document.documentElement.classList.toggle("tmap-fullpage", full); // no page scrollbar beside the map
      render();
      onChange();
    }
    function toggle() {
      if (!native) return set(!isFull());
      if (document.fullscreenElement === mapEl) document.exitFullscreen();
      else mapEl.requestFullscreen().catch(function () { native = false; set(true); });
    }
    document.addEventListener("fullscreenchange", function () {
      if (native) set(document.fullscreenElement === mapEl);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isFull() && !document.fullscreenElement) set(false);
    });
    var Control = L.Control.extend({
      options: { position: "topleft" },
      onAdd: function () {
        var bar = L.DomUtil.create("div", "leaflet-bar tfull");
        btn = L.DomUtil.create("button", "tfull__btn", bar);
        btn.type = "button";
        btn.addEventListener("click", toggle);
        L.DomEvent.disableClickPropagation(bar);
        render();
        return bar;
      },
    });
    map.addControl(new Control());
  }

  // Щипок на тачпаде браузер присылает как колесо с ctrlKey: без перехвата он масштабировал бы всю страницу.
  // Отдаём его карте — шаг масштаба на каждые ~60 единиц прокрутки, вокруг точки под курсором.
  function pinchZoom(map, mapEl) {
    var acc = 0;
    mapEl.addEventListener("wheel", function (e) {
      if (!e.ctrlKey) return; // обычное колесо — прокрутка страницы
      e.preventDefault();
      acc += e.deltaY;
      if (Math.abs(acc) < 60) return;
      var z = map.getZoom() + (acc < 0 ? 1 : -1);
      acc = 0;
      map.setZoomAround(map.mouseEventToContainerPoint(e), z);
    }, { passive: false });
  }

  // Одна карточка за раз. На компьютере она работает как выпадающее меню: навёл на точку — открылась и сразу
  // кликабельна, увёл курсор с точки и с карточки — через CLOSE_DELAY закрылась (успеваешь перевести курсор
  // с точки на карточку). Щелчок не нужен. На телефоне и планшете (нет наведения) — открывается тапом по точке,
  // закрывается тапом по карте. Открытая из списка («показать на карте») держится, пока не щёлкнут по карте
  // или не откроют другую.
  var CLOSE_DELAY = 350; // мс
  function cardPopups(map) {
    var popup = null;
    var current = null; // объект открытой карточки
    var sticky = false;
    var timer = null;
    var canHover = !!(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches);

    function cancelClose() {
      clearTimeout(timer);
      timer = null;
    }
    function closeLater() {
      if (sticky || !popup) return;
      cancelClose();
      timer = setTimeout(close, CLOSE_DELAY);
    }

    function open(obj, latLng, markerSize) {
      cancelClose();
      if (popup && current === obj) return; // уже открыта
      if (popup) popup.remove();
      current = obj;
      // высота карточки: не больше CARD_MAX_H и не выше карты; длиннее — прокручивается середина, кнопка ЭТП внизу
      var maxH = Math.min(CARD_MAX_H, Math.max(160, map.getSize().y - 2 * PAN_PADDING));
      var holder = document.createElement("div");
      holder.innerHTML = window.renderCard(obj, { pinned: true });
      var card = holder.firstChild;
      card.style.maxHeight = maxH + "px";
      // карта под карточку НЕ сдвигается (иначе точка уезжает из-под курсора и карточка закрывается):
      // карточка сама встаёт туда, где хватает места, — см. place()
      popup = L.popup({
        className: "tenders-popup",
        closeButton: false,
        autoPan: false,
        minWidth: 300,
        maxWidth: 340,
        offset: [0, 0],
        closeOnClick: false,
        autoClose: false,
      })
        .setLatLng(latLng)
        .setContent(card)
        .openOn(map);
      popup._markerSize = markerSize;
      place();
      var el = popup.getElement();
      // только пока это открытая карточка: прежняя ещё ~0,2 с растворяется и не должна управлять новой
      var mine = popup;
      el.addEventListener("mouseenter", function () { if (popup === mine) cancelClose(); });
      el.addEventListener("mouseleave", function () { if (popup === mine) closeLater(); });
      // разделитель над кнопкой — только когда содержимое действительно прокручивается
      var scroll = card.querySelector(".card__scroll");
      if (scroll && scroll.scrollHeight > scroll.clientHeight + 1) card.classList.add("card_overflow");
    }

    // Куда поставить карточку относительно точки: сверху, если влезает, иначе снизу, иначе сбоку (справа/слева);
    // если не влезает нигде — туда, где больше места, и ниже ростом. Хвостик смотрит на точку.
    function place() {
      if (!popup || !popup.getElement()) return;
      var el = popup.getElement();
      var wrap = el.querySelector(".leaflet-popup-content-wrapper");
      var tip = el.querySelector(".leaflet-popup-tip-container");
      var card = el.querySelector(".card");
      var size = map.getSize();
      var p = map.latLngToContainerPoint(popup.getLatLng());
      var half = popup._markerSize / 2;
      var PAD = PAN_PADDING;
      // поля, куда карточке нельзя: слева колонка кнопок карты, снизу строка подписи
      var ctrl = map.getContainer();
      var leftBar = ctrl.querySelector(".leaflet-top.leaflet-left");
      var bottomBar = ctrl.querySelector(".leaflet-bottom.leaflet-right");
      var PAD_L = PAD + (leftBar ? leftBar.offsetWidth : 0);
      var PAD_B = PAD + (bottomBar ? bottomBar.offsetHeight : 0);
      var V_GAP = half + 14; // от центра точки до края карточки: радиус точки + хвостик
      var H_GAP = half + 10;

      function rect() {
        var r = wrap.getBoundingClientRect();
        var m = map.getContainer().getBoundingClientRect();
        return { left: r.left - m.left, top: r.top - m.top, w: r.width, h: r.height };
      }
      function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

      var r = rect();
      var spaceAbove = p.y - V_GAP - PAD;
      var spaceBelow = size.y - p.y - V_GAP - PAD_B;
      var fitsSide = function (side) {
        return side === "right" ? size.x - p.x - H_GAP - PAD >= r.w : p.x - H_GAP - PAD_L >= r.w;
      };
      var side;
      if (spaceAbove >= r.h) side = "above";
      else if (spaceBelow >= r.h) side = "below";
      else if (fitsSide("right")) side = "right";
      else if (fitsSide("left")) side = "left";
      else {
        side = spaceAbove >= spaceBelow ? "above" : "below";
        card.style.maxHeight = Math.max(160, Math.max(spaceAbove, spaceBelow)) + "px";
        r = rect();
      }

      var left, top;
      if (side === "above" || side === "below") {
        left = clamp(p.x - r.w / 2, PAD_L, size.x - PAD - r.w);
        top = side === "above" ? p.y - V_GAP - r.h : p.y + V_GAP;
      } else {
        left = side === "right" ? p.x + H_GAP : p.x - H_GAP - r.w;
        top = clamp(p.y - r.h / 2, PAD, size.y - PAD_B - r.h);
      }

      // сдвигаем через offset попапа: Leaflet сам держит его привязанным к точке при перемещении и масштабе
      var off = popup.options.offset;
      popup.options.offset = L.point(off[0] !== undefined ? off[0] : off.x, off[1] !== undefined ? off[1] : off.y)
        .add([left - r.left, top - r.top]);
      popup.update();

      el.classList.remove("tenders-popup_above", "tenders-popup_below", "tenders-popup_side");
      el.classList.add(side === "above" || side === "below" ? "tenders-popup_" + side : "tenders-popup_side");
      // хвостик — над точкой (в пределах скругления карточки)
      var shift = side === "above" || side === "below" ? clamp(p.x - (left + r.w / 2), -r.w / 2 + 24, r.w / 2 - 24) : 0;
      if (tip) tip.style.marginLeft = -20 + shift + "px";
    }

    map.on("zoomend", place);

    function close() {
      cancelClose();
      var p = popup;
      popup = null;
      current = null;
      sticky = false;
      if (p) p.remove();
    }

    map.on("click", close);
    return {
      // наведение на точку (только там, где есть мышь)
      enter: function (obj, latLng, size) {
        if (!canHover) return;
        if (current !== obj) sticky = false;
        open(obj, latLng, size);
      },
      leave: function () { if (canHover) closeLater(); },
      // тап/щелчок по точке: на тач-экране открывает; мышью карточка уже открыта наведением
      tap: function (obj, latLng, size) {
        if (current !== obj) sticky = false;
        open(obj, latLng, size);
      },
      // из списка: держится до щелчка по карте или другой карточки
      show: function (obj, latLng, size) {
        open(obj, latLng, size);
        sticky = true;
      },
      close: close,
    };
  }

  // Urgent objects get a bigger red dot with the count of urgent lots.
  function markerFor(obj) {
    var urgent = obj.status === "urgent";
    var size = urgent ? 26 : 18;
    var html =
      '<div class="tmark__dot tmark__dot_' + obj.status + '">' + (urgent ? String(obj.urgent_count) : "") + "</div>";
    var marker = L.marker([obj.lat, obj.lon], {
      title: obj.name,
      keyboard: false,
      icon: L.divIcon({ className: "tmark", html: html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] }),
    });
    return { marker: marker, size: size };
  }

  // All objects in view; without objects, the city centre.
  function fitObjects(map, objects) {
    var pts = objects.map(function (o) { return [o.lat, o.lon]; });
    if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 14, animate: false });
    else map.setView(DEFAULT_VIEW, 10);
  }

  function rowSlugs(row) {
    var v = row && row.getAttribute("data-slugs");
    return v ? v.split(" ") : [];
  }

  // List ↔ map: hovering a lot lights its objects; the object button flies there and pins the card;
  // hovering a marker lights its rows.
  function linkListAndMap(listEl, pins, onFocus) {
    function highlightMarkers(slugs, on) {
      slugs.forEach(function (s) {
        var el = pins[s] && pins[s].marker.getElement();
        if (el) el.classList.toggle("tmark_hl", on);
      });
    }

    function hoverRow(on) {
      return function (e) {
        var row = e.target.closest(".tlot");
        if (row && !row.contains(e.relatedTarget)) highlightMarkers(rowSlugs(row), on);
      };
    }

    listEl.addEventListener("mouseover", hoverRow(true));
    listEl.addEventListener("mouseout", hoverRow(false));
    listEl.addEventListener("click", function (e) {
      var btn = e.target.closest(".tlot__obj[data-slug]");
      if (btn) onFocus(btn.getAttribute("data-slug"));
    });

    Object.keys(pins).forEach(function (slug) {
      function highlightRows(on) {
        listEl.querySelectorAll(".tlot[data-slugs]").forEach(function (r) {
          if (rowSlugs(r).indexOf(slug) >= 0) r.classList.toggle("tlot_hl", on);
        });
      }
      pins[slug].marker.on("mouseover", function () { highlightRows(true); });
      pins[slug].marker.on("mouseout", function () { highlightRows(false); });
    });
  }

  // Served by tools/serve_tenders.py: show the refresh state and reload when fresh data is written.
  // Opened as a file there is no server: the page stays on the snapshot.
  function liveData() {
    var dateEl = document.querySelector(".tenders-page__date");
    var base = "Данные на " + data.date + (data.time ? " " + data.time : "");
    if (dateEl) dateEl.textContent = base;
    if (!/^https?:$/.test(window.location.protocol) || !window.fetch) return;
    var first = null;
    function poll() {
      fetch("api/status", { cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (st) {
          if (!st) return;
          if (first === null) first = st.stamp;
          else if (st.stamp !== first) return window.location.reload();
          if (st.state === "refreshing") {
            if (dateEl) dateEl.textContent = base + " · обновляются…";
            setTimeout(poll, 3000);
          } else {
            if (dateEl) {
              dateEl.textContent = st.error ? base + " · обновить не удалось, показан последний снимок" : base;
              dateEl.classList.toggle("tenders-page__date_error", !!st.error);
            }
            setTimeout(poll, 60000); // keeps the demo server alive while the page is open (it stops when idle)
          }
        })
        .catch(function () {});
    }
    poll();
  }

  function init() {
    syncHeaderHeight();
    var mapEl = document.getElementById("tenders-map");
    var listEl = document.getElementById("tenders-list");
    if (listEl) listEl.innerHTML = window.renderList(data.urgent_groups, { date: data.date, time: data.time });
    liveData(); // after the list: the date line is part of it
    sizeMap(mapEl);

    var map = L.map(mapEl, {
      zoomControl: true,
      attributionControl: false,
      maxBounds: SPB_BOUNDS,
      maxBoundsViscosity: 1,
      minZoom: MIN_ZOOM,
      // колесо над картой листает страницу, а не масштабирует карту: иначе прокрутка «залипает» на карте.
      // Масштаб — кнопки +/−, двойной щелчок, щипок (тачпад — ниже, сенсорный экран — сам Leaflet)
      scrollWheelZoom: false,
    });
    pinchZoom(map, mapEl);
    var attribution = compactAttribution(map, mapEl);
    fullscreenControl(map, mapEl, function () {
      sizeMap(mapEl);
      map.invalidateSize();
    });
    addBasemap(map, mapEl);
    var cards = cardPopups(map);

    var objects = data.objects.filter(function (o) { return isFinite(o.lat) && isFinite(o.lon); });
    var pins = {}; // slug → { marker, size }
    objects.forEach(function (obj) {
      var m = markerFor(obj);
      var pin = { marker: m.marker.addTo(map), size: m.size };
      var latLng = pin.marker.getLatLng();
      pin.marker.on("mouseover", function () { cards.enter(obj, latLng, pin.size); });
      pin.marker.on("mouseout", function () { cards.leave(); });
      pin.marker.on("click", function () { cards.tap(obj, latLng, pin.size); });
      pin.show = function () { cards.show(obj, latLng, pin.size); };
      pins[obj.slug] = pin;
    });

    fitObjects(map, objects);
    attribution.armAutoCollapse(); // after the initial view, so only the user's first move collapses it

    // Тег объекта в списке: одно плавное движение карты туда, где поместятся и маркер, и карточка над ним
    // (маркер — в нижней трети), карточка открывается после остановки. Раньше карта прыгала к маркеру, а потом
    // карточка ещё раз подтягивала её автопрокруткой — получался двойной рывок.
    var focusSeq = 0;
    function markTags(slug) {
      if (!listEl) return;
      listEl.querySelectorAll(".tlot__obj[data-slug]").forEach(function (b) {
        b.classList.toggle("tlot__obj_on", b.getAttribute("data-slug") === slug);
      });
    }
    map.on("popupclose", function () { markTags(null); });

    function focusObject(slug) {
      var pin = pins[slug];
      if (!pin) return;
      var seq = ++focusSeq;
      cards.close();
      markTags(slug);
      var latLng = pin.marker.getLatLng();
      var zoom = Math.max(map.getZoom(), 13);
      var size = map.getSize();
      var at = map.project(latLng, zoom).subtract([0, Math.round(size.y * 0.22)]); // маркер ниже центра
      var center = map.unproject(at, zoom);
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      function open() {
        if (seq !== focusSeq) return; // уже нажали другой объект
        pin.show();
        markTags(slug);
      }
      if (reduce) {
        map.setView(center, zoom, { animate: false });
        return open();
      }
      map.once("moveend", open);
      if (zoom !== map.getZoom() || map.getCenter().distanceTo(center) > 15000) {
        map.flyTo(center, zoom, { duration: 0.9, easeLinearity: 0.25 });
      } else {
        map.panTo(center, { animate: true, duration: 0.7, easeLinearity: 0.2 });
      }
    }

    if (listEl) linkListAndMap(listEl, pins, focusObject);

    // ?demo=<slug> opens that object's pinned card (used for screenshots)
    var demo = new URLSearchParams(window.location.search).get("demo");
    if (demo && pins[demo]) pins[demo].marker.fire("click");

    function relayout() {
      syncHeaderHeight();
      sizeMap(mapEl);
      map.invalidateSize();
    }
    window.addEventListener("resize", relayout);
    window.addEventListener("load", relayout);
  }

  init();
})();
