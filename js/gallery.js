/* Builds the gallery page from the API data set by js/api.js — no need to edit this file.
   Layout: a sticky bar (Photos / Videos switch + section chips) that stays visible while scrolling,
   photo sections in a masonry grid (photos keep their real shape), video sections in a 9:16 card grid. */
window.ABBuildGallery = function () {
  "use strict";
  var root = document.querySelector("[data-gallery-sections]");
  var bar = document.querySelector("[data-gbar]");
  if (!root || !Array.isArray(window.GALLERY)) return;

  var esc = function (s) {
    return String(s || "").replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };
  var play =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
  var zoom =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
  var icCam =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  var icVid =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/></svg>';

  var secOf = function (it) {
    return (it && (it.section || (it.cats || "").split(" ")[0])) || "more";
  };
  var typeOf = function (it) {
    return it.type === "video" ? "video" : "photo";
  };
  var items = window.GALLERY.filter(function (it) {
    return it && it.src;
  });

  var sections = Array.isArray(window.GALLERY_SECTIONS)
    ? window.GALLERY_SECTIONS.slice()
    : [];
  items.forEach(function (it) {
    var id = secOf(it);
    if (
      !sections.some(function (s) {
        return s.id === id;
      })
    )
      sections.push({
        id: id,
        title: id.charAt(0).toUpperCase() + id.slice(1),
      });
  });

  var groups = { photo: [], video: [] };
  ["photo", "video"].forEach(function (type) {
    sections.forEach(function (sec) {
      var list = items.filter(function (it) {
        return typeOf(it) === type && secOf(it) === sec.id;
      });
      if (list.length)
        groups[type].push({
          sec: sec,
          list: list,
          anchor: type + "-" + sec.id,
        });
    });
  });
  var total = { photo: 0, video: 0 };
  ["photo", "video"].forEach(function (t) {
    groups[t].forEach(function (g) {
      total[t] += g.list.length;
    });
  });

  var photoTile = function (it, group) {
    var title = esc(it.title || "Airborne photo");
    return (
      '<button class="gm-item" data-img="' +
      esc(it.src) +
      '" data-group="' +
      group +
      '" data-caption="' +
      title +
      '" aria-label="Open photo: ' +
      title +
      '">' +
      '<img src="' +
      esc(it.thumb || it.src) +
      '" alt="' +
      title +
      '" loading="lazy" decoding="async">' +
      '<span class="gm-item__zoom">' +
      zoom +
      '</span><span class="gm-item__cap">' +
      title +
      "</span></button>"
    );
  };
  var videoTile = function (it, group) {
    var title = esc(it.title || "Airborne video");
    return (
      '<button class="gv-item" data-video="' +
      esc(it.src) +
      '"' +
      (it.thumb ? ' data-poster="' + esc(it.thumb) + '"' : "") +
      ' data-group="' +
      group +
      '" data-caption="' +
      title +
      '" aria-label="Play video: ' +
      title +
      '">' +
      '<span class="gv-item__media">' +
      (it.thumb
        ? '<img src="' +
          esc(it.thumb) +
          '" alt="" loading="lazy" decoding="async">'
        : "") +
      '<span class="gv-item__play">' +
      play +
      "</span></span>" +
      '<span class="gv-item__cap">' +
      title +
      "</span></button>"
    );
  };

  var html = "";
  ["photo", "video"].forEach(function (type) {
    html +=
      '<div class="gpanel" data-panel="' +
      type +
      '"' +
      (type === "video" ? " hidden" : "") +
      ">";
    groups[type].forEach(function (g, i) {
      var n = g.list.length,
        unit =
          type === "photo"
            ? n > 1
              ? "photos"
              : "photo"
            : n > 1
              ? "videos"
              : "video";
      html +=
        '<section class="gs" id="' +
        g.anchor +
        '" data-sec="' +
        g.anchor +
        '">' +
        '<header class="gs__head"><span class="gs__no">' +
        (i + 1 < 10 ? "0" : "") +
        (i + 1) +
        "</span><h3>" +
        esc(g.sec.title) +
        '</h3><span class="gs__count">' +
        n +
        " " +
        unit +
        "</span></header>" +
        (type === "photo"
          ? '<div class="gmasonry">' +
            g.list
              .map(function (it) {
                return photoTile(it, g.anchor);
              })
              .join("") +
            "</div>"
          : '<div class="gvideos">' +
            g.list
              .map(function (it) {
                return videoTile(it, g.anchor);
              })
              .join("") +
            "</div>") +
        "</section>";
    });
    html += "</div>";
  });
  root.innerHTML = html;

  if (!bar) return;
  var chips = function (type) {
    return groups[type]
      .map(function (g) {
        return (
          '<a class="gchip" href="#' +
          g.anchor +
          '" data-chip="' +
          g.anchor +
          '">' +
          esc(g.sec.title) +
          "<small>" +
          g.list.length +
          "</small></a>"
        );
      })
      .join("");
  };
  bar.innerHTML =
    '<div class="gbar__inner">' +
    '<div class="gswitch" role="tablist" aria-label="Photos or videos">' +
    '<button type="button" role="tab" class="is-on" aria-selected="true" data-type="photo">' +
    icCam +
    "Photos<small>" +
    total.photo +
    "</small></button>" +
    '<button type="button" role="tab" aria-selected="false" data-type="video">' +
    icVid +
    "Videos<small>" +
    total.video +
    "</small></button>" +
    '<i class="gswitch__pill" aria-hidden="true"></i></div>' +
    '<nav class="gchips" aria-label="Gallery sections" data-chips>' +
    chips("photo") +
    "</nav></div>";

  var chipBox = bar.querySelector("[data-chips]");
  var current = "photo";
  var headerOffset = function () {
    var h = document.querySelector(".header");
    return (h ? h.offsetHeight : 0) + bar.offsetHeight + 14;
  };

  var setType = function (type, jump) {
    if (type === current && !jump) return;
    current = type;
    bar.querySelectorAll(".gswitch button").forEach(function (b) {
      var on = b.dataset.type === type;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    bar
      .querySelector(".gswitch")
      .classList.toggle("is-video", type === "video");
    root.querySelectorAll(".gpanel").forEach(function (p) {
      p.hidden = p.dataset.panel !== type;
    });
    chipBox.innerHTML = chips(type);
    chipBox.scrollLeft = 0;
    var top =
      root.getBoundingClientRect().top +
      window.pageYOffset -
      headerOffset() +
      4;
    if (window.pageYOffset > top)
      window.scrollTo({ top: top, behavior: "smooth" });
    spy();
  };
  bar.querySelectorAll(".gswitch button").forEach(function (b) {
    b.addEventListener("click", function () {
      setType(b.dataset.type);
    });
  });

  chipBox.addEventListener("click", function (e) {
    var a = e.target.closest("a[data-chip]");
    if (!a) return;
    e.preventDefault();
    var el = document.getElementById(a.dataset.chip);
    if (!el) return;
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.pageYOffset - headerOffset(),
      behavior: "smooth",
    });
  });

  /* highlight the section you are looking at, and keep its chip in view */
  var active = "";
  var spy = function () {
    var line = headerOffset() + 40,
      id = "";
    root
      .querySelectorAll('.gpanel[data-panel="' + current + '"] .gs')
      .forEach(function (s) {
        if (s.getBoundingClientRect().top <= line) id = s.dataset.sec;
      });
    if (!id) {
      var first = root.querySelector(
        '.gpanel[data-panel="' + current + '"] .gs',
      );
      id = first ? first.dataset.sec : "";
    }
    if (id === active && chipBox.querySelector(".is-on")) return;
    active = id;
    chipBox.querySelectorAll(".gchip").forEach(function (c) {
      var on = c.dataset.chip === id;
      c.classList.toggle("is-on", on);
      if (on)
        chipBox.scrollTo({
          left: c.offsetLeft - chipBox.clientWidth / 2 + c.offsetWidth / 2,
          behavior: "smooth",
        });
    });
  };
  var ticking = false;
  window.addEventListener(
    "scroll",
    function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(function () {
          spy();
          var h = document.querySelector(".header");
          var hh = h && !h.classList.contains("hide") ? h.offsetHeight : 0;
          bar.classList.toggle(
            "is-stuck",
            bar.getBoundingClientRect().top <= hh + 1,
          );
          ticking = false;
        });
      }
    },
    { passive: true },
  );
  spy();
};
/* js/api.js rebuilds the gallery from the API (window.AB_DYNAMIC_GALLERY); otherwise build now */
if (!window.AB_DYNAMIC_GALLERY) window.ABBuildGallery();
