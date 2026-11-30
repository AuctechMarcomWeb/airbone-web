/* =========================================================
   AIRBORNE — API integration (one file, every dynamic section)
   ---------------------------------------------------------
   Backend : https://airbone-backend.onrender.com
   Sections: home hero banner (/api/HeroBanner) · gallery (category-wise) · service-page galleries
             blog list · blog detail · home latest blogs · enquiry / contact / payment forms
   Gallery and Blogs pages show API data only (no static fallback).
   ========================================================= */
window.AB_CONFIG = {
  API_BASE: "https://airbone-backend.onrender.com",

  /* Home hero: GET /api/HeroBanner (active banners, images and/or videos). Max slides shown: */
  // HERO_MAX: 6,

  /* RULE: a category whose name ends with "Service" / "Services" belongs to a SERVICE PAGE and is hidden from the Gallery page.
     Every other category is shown on the Gallery page.
     <div data-api-gallery="KEY"> on a service page shows the active IMAGES of the category whose name matches one of its names below
     (case, spaces, "&" vs "and" and the word "Service(s)" are ignored). Add another spelling here if needed. */
  SERVICE_CATEGORIES: {
    "holy-travels": ["Holy Travel Service", "Holy Travels Service"],
    "air-charter": ["Helicopter & Charter Services"],
    "air-ambulance": ["Air Ambulance Service"],
    "aero-sports": ["Aero Sports & Adventure Service"],
    "helipads": ["Helipads & Ground Handling Service"],
    "wedding": ["Wedding & Events Service"],
    "joyride-picnic": ["Joyride & Picnic Service"],
    "dr-nature": ["Dr Nature Service"],
  },
  SERVICE_GALLERY_MAX: 12,

  FALLBACK_BLOG_IMAGE: "images/stock/jet-cabin-dining.jpg",
  CACHE_MINUTES: 5,
};

(function () {
  "use strict";
  var C = window.AB_CONFIG;
  var BASE = C.API_BASE.replace(/\/+$/, "");
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- helpers ---------- */
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var slugify = function (s) {
    return String(s || "other").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "other";
  };
  var endsWithService = function (cat) { return /\bservices?\s*$/i.test(String(cat || "").trim()); };
  var norm = function (s) { return String(s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "").replace(/services?$/, ""); };
  var inService = function (key, cat) {
    var c = norm(cat);
    return !!c && (C.SERVICE_CATEGORIES[key] || []).some(function (n) { return norm(n) === c; });
  };
  /* hidden from the gallery page: named like a service ("... Service") or listed in SERVICE_CATEGORIES */
  var isServiceCategory = function (cat) {
    return endsWithService(cat) || Object.keys(C.SERVICE_CATEGORIES).some(function (k) { return inService(k, cat); });
  };
  var ytId = function (u) { var r = String(u || "").match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/); return r ? r[1] : ""; };
  var isVideo = function (m) { return /video/i.test(m.mediaType || "") || /\.(mp4|webm|mov)(\?.*)?$/i.test(m.mediaUrl || "") || !!ytId(m.mediaUrl); };

  /* Cloudinary: smaller, auto-format versions of images (leaves other hosts untouched) */
  var cld = function (url, t) {
    if (!url || url.indexOf("res.cloudinary.com") < 0 || url.indexOf("/upload/") < 0) return url;
    return url.replace("/upload/", "/upload/" + t + "/");
  };
  var videoPoster = function (url) {
    if (ytId(url)) return "https://img.youtube.com/vi/" + ytId(url) + "/hqdefault.jpg";
    if (!url || url.indexOf("res.cloudinary.com") < 0) return "";
    return cld(url, "so_0,f_jpg,q_auto,w_1280").replace(/\.(mp4|webm|mov)(\?.*)?$/i, ".jpg");
  };

  /* ---------- HTTP (handles Render free-tier cold start: first call can take ~30-60 s) ---------- */
  function http(path, opts, timeout) {
    opts = opts || {};
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctl && setTimeout(function () { ctl.abort(); }, timeout || 65000);
    if (ctl) opts.signal = ctl.signal;
    return fetch(BASE + path, opts)
      .then(function (r) {
        return r.text().then(function (t) {
          var j = null;
          try { j = t ? JSON.parse(t) : null; } catch (e) { j = { message: t }; }
          if (!r.ok) {
            var err = new Error((j && (j.message || j.title)) || "Request failed (" + r.status + ")");
            err.status = r.status; err.body = j;
            throw err;
          }
          return j;
        });
      })
      .finally(function () { if (timer) clearTimeout(timer); });
  }
  var ttl = C.CACHE_MINUTES * 60000;
  function getCached(path) {
    var key = "ab-api:" + path;
    try {
      var hit = JSON.parse(sessionStorage.getItem(key) || "null");
      if (hit && Date.now() - hit.t < ttl) return Promise.resolve(hit.d);
    } catch (e) {}
    return http(path).then(function (d) {
      try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {}
      return d;
    });
  }
  var asList = function (j) { return Array.isArray(j) ? j : j && Array.isArray(j.data) ? j.data : []; };

  /* wake the server up as early as possible (fire-and-forget) */
  try { fetch(BASE + "/", { mode: "no-cors" }); } catch (e) {}

  var activeMedia = null;
  var getActiveMedia = function () {
    /* GET /api/Media returns media groups: { mediaName, categoryName, isActive, files:[{ mediaType, mediaUrl }] } → flatten to one item per file */
    if (!activeMedia) activeMedia = getCached("/api/Media").then(asList).then(function (list) {
      var out = [];
      list.forEach(function (m) {
        if (m.isActive === false) return;
        if (Array.isArray(m.files)) {
          m.files.forEach(function (f) {
            out.push({ mediaName: m.mediaName, categoryName: m.categoryName, categoryId: m.categoryId, mediaType: f.mediaType, mediaUrl: f.mediaUrl });
          });
        } else if (m.mediaUrl) out.push(m);
      });
      return out;
    });
    return activeMedia;
  };

  /* =====================================================
     1. HOME HERO — videos
     ===================================================== */
  
  /* =====================================================
     2. GALLERY PAGE — category-wise photos & videos
     ===================================================== */
  function initGalleryPage() {
    var root = $("[data-gallery-sections]");
    if (!root || !window.AB_DYNAMIC_GALLERY) return;
    var build = function () { if (window.ABBuildGallery) window.ABBuildGallery(); };
    var bar = $("[data-gbar]");
    var showMsg = function (msg) { if (bar) bar.innerHTML = ""; root.innerHTML = '<p class="ab-state">' + msg + "</p>"; };
    root.innerHTML = '<p class="ab-state">Loading gallery…</p>';
    getActiveMedia().then(function (media) {
      /* categories named after a service are shown ONLY on that service page, not here */
      media = media.filter(function (m) { return m.mediaUrl && !isServiceCategory(m.categoryName); });
      if (!media.length) return showMsg("No photos or videos available yet."); /* only API data is shown */
      var sections = [], seen = {};
      var items = media.map(function (m) {
        var id = slugify(m.categoryName || "More");
        if (!seen[id]) { seen[id] = 1; sections.push({ id: id, title: m.categoryName || "More" }); }
        var vid = isVideo(m);
        return {
          type: vid ? "video" : "photo",
          src: vid ? m.mediaUrl : cld(m.mediaUrl, "f_auto,q_auto,w_1800"),
          thumb: vid ? videoPoster(m.mediaUrl) : cld(m.mediaUrl, "f_auto,q_auto,w_700"),
          title: m.mediaName || "",
          section: id,
        };
      });
      window.GALLERY_SECTIONS = sections;
      window.GALLERY = items;
      build();
    }).catch(function () { showMsg("Couldn't load the gallery right now. Please try again in a moment."); });
  }

  /* =====================================================
     3. SERVICE PAGES — image gallery by service category
     ===================================================== */
  function initServiceGalleries() {
    var boxes = $$("[data-api-gallery]");
    if (!boxes.length) return;
    getActiveMedia().then(function (media) {
      boxes.forEach(function (box) {
        var key = box.getAttribute("data-api-gallery");
        if (!C.SERVICE_CATEGORIES[key]) return;
        var imgs = media.filter(function (m) { return !isVideo(m) && m.mediaUrl && inService(key, m.categoryName); }).slice(0, C.SERVICE_GALLERY_MAX);
        if (!imgs.length) return; /* keep static photos for this service */
        box.innerHTML = imgs.map(function (m) {
          var full = cld(m.mediaUrl, "f_auto,q_auto,w_1600"), th = cld(m.mediaUrl, "f_auto,q_auto,w_700"), cap = esc(m.mediaName || "Airborne");
          return '<button class="g-item" data-img="' + esc(full) + '" data-group="dg" data-caption="' + cap + '" aria-label="Open ' + cap + '">' +
            '<div class="ph" style="background-image:url(\'' + esc(th) + '\');"></div>' +
            '<span class="g-item__cap"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg></i><b>' + cap + "</b></span></button>";
        }).join("");
      });
    }).catch(function () {});
  }

  /* =====================================================
     4. BLOGS — list, home latest, detail
     ===================================================== */
  var plain = function (html) { return String(html || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(); };
  var readMins = function (b) { return Math.max(1, Math.round(plain(b.content).split(" ").length / 200)); };
  var when = function (b) {
    var d = new Date(b.publishedAt || b.createdAt || Date.now());
    return isNaN(d) ? { d: "", m: "" } : { d: ("0" + d.getDate()).slice(-2), m: d.toLocaleString("en-US", { month: "short" }) };
  };
  var blogImg = function (b, w) { return b.imageUrl ? cld(b.imageUrl, "f_auto,q_auto,w_" + w) : C.FALLBACK_BLOG_IMAGE; };
  var blogUrl = function (b) { return "blog-detail.html?slug=" + encodeURIComponent(b.slug); };
  var getBlogs = function () {
    return getCached("/api/Blog").then(function (j) {
      return asList(j).sort(function (a, b) { return new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt); });
    });
  };
  var ICON_USER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20c0-2.5-1.5-4.5-4-5.5"/></svg>';
  var ICON_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  var ICON_DOC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>';
  var ICON_ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';

  function blogCard(b) {
    var t = when(b), cat = b.category || "General";
    var ex = b.excerpt || plain(b.content).slice(0, 150) + "…";
    return '<a class="post ab-in" href="' + blogUrl(b) + '" data-cat="' + esc(slugify(cat)) + '">' +
      '<div class="post__img"><div class="ph" style="background-image:url(\'' + esc(blogImg(b, 800)) + '\');"></div><span class="post__date"><b>' + t.d + "</b><small>" + t.m + "</small></span></div>" +
      "<h3>" + esc(b.title) + '</h3><div class="post__meta"><span>' + ICON_USER + esc(b.author || "Flight Desk") + "</span><span>" + ICON_DOC + esc(cat) + "</span></div>" +
      "<p>" + esc(ex) + '</p><span class="read-more">Read more ' + ICON_ARROW + "</span></a>";
  }
  var recentItem = function (b) {
    return '<a href="' + blogUrl(b) + '" class="ab-recent"><div class="ph" style="background-image:url(\'' + esc(blogImg(b, 200)) + '\');"></div><span><b>' + esc(b.title) + "</b></span></a>";
  };

  function renderCategories(blogs) {
    var list = $(".cat-list");
    if (!list) return;
    var cats = {}, order = [];
    blogs.forEach(function (b) {
      var name = b.category || "General", id = slugify(name);
      if (!cats[id]) { cats[id] = { name: name, n: 0 }; order.push(id); }
      cats[id].n++;
    });
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    list.innerHTML = '<li><button class="on" data-cat="all"><span>All Posts</span><span>(' + pad(blogs.length) + ")</span></button></li>" +
      order.map(function (id) { return '<li><button data-cat="' + id + '"><span>' + esc(cats[id].name) + "</span><span>(" + pad(cats[id].n) + ")</span></button></li>"; }).join("");
  }
  function renderTags(blogs) {
    var tags = $(".tags");
    if (!tags) return;
    var seen = {};
    blogs.forEach(function (b) { if (b.category) seen[b.category] = 1; });
    var names = Object.keys(seen);
    if (names.length) tags.innerHTML = names.map(function (n) { return "<span>" + esc(n) + "</span>"; }).join("");
  }

  function initBlogList() {
    var list = $("#blog-list");
    if (!list || !$(".cat-list")) return;
    list.insertAdjacentHTML("afterbegin", '<p class="ab-state" id="ab-blog-state">Loading articles…</p>');
    getBlogs().then(function (blogs) {
      var st = $("#ab-blog-state"); if (st) st.remove();
      if (!blogs.length) { list.innerHTML = '<p class="ab-state">No articles published yet.</p>'; return; } /* only API data is shown */
      list.innerHTML = blogs.map(blogCard).join("");
      renderCategories(blogs);
      renderTags(blogs);
      var rec = $(".recent");
      if (rec) rec.innerHTML = blogs.slice(0, 5).map(recentItem).join("");
    }).catch(function () { list.innerHTML = '<p class="ab-state">Couldn\'t load articles right now. Please try again in a moment.</p>'; });
  }

  function initHomeBlogs() {
    var grid = $(".blog-grid");
    if (!grid) return;
    getBlogs().then(function (blogs) {
      if (!blogs.length) return;
      grid.innerHTML = blogs.slice(0, 3).map(blogCard).join("");
    }).catch(function () {});
  }

  /* Basic HTML sanitiser for blog bodies written in the admin */
  function cleanHtml(html) {
    var raw = String(html || "");
    if (!/<[a-z][\s\S]*>/i.test(raw)) { /* plain text → paragraphs */
      raw = raw.split(/\n{2,}/).map(function (p) { return "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>"; }).join("");
    }
    var tpl = document.createElement("template");
    tpl.innerHTML = raw;
    $$("script,style,iframe,object,embed,link,meta,form,base", tpl.content).forEach(function (n) { n.remove(); });
    $$("*", tpl.content).forEach(function (n) {
      Array.prototype.slice.call(n.attributes).forEach(function (a) {
        var v = (a.value || "").trim().toLowerCase();
        if (/^on/i.test(a.name) || ((a.name === "href" || a.name === "src") && /^(javascript|data:text\/html|vbscript):/.test(v))) n.removeAttribute(a.name);
      });
      if (n.tagName === "A") { n.setAttribute("rel", "noopener noreferrer"); if (/^https?:/i.test(n.getAttribute("href") || "")) n.setAttribute("target", "_blank"); }
    });
    return tpl.innerHTML;
  }

  function initBlogDetail() {
    var host = $("#blog-detail");
    if (!host) return;
    var slug = (new URLSearchParams(location.search).get("slug") || "").trim().toLowerCase();
    var notFound = function (msg) {
      host.innerHTML = '<div class="ab-state"><h3>' + esc(msg || "Article not found") + '</h3><p>It may have been moved or unpublished.</p><a class="btn" href="blogs.html">Back to all articles</a></div>';
    };
    if (!slug) return notFound();
    host.innerHTML = '<p class="ab-state">Loading article…</p>';
    http("/api/Blog/" + encodeURIComponent(slug))
      .then(function (b) {
        document.title = b.title + " — Airborne Aviation Academy";
        var md = $('meta[name="description"]'); if (md) md.setAttribute("content", b.excerpt || plain(b.content).slice(0, 155));
        var h1 = $("#bd-title"); if (h1) h1.textContent = b.title;
        var crumb = $("#bd-crumb"); if (crumb) crumb.textContent = b.title;
        var t = when(b), date = new Date(b.publishedAt || b.createdAt);
        host.innerHTML =
          '<article class="ab-article ab-in">' +
          (b.imageUrl ? '<div class="post__img" style="aspect-ratio:16/9"><div class="ph" style="background-image:url(\'' + esc(blogImg(b, 1400)) + '\');"></div></div>' : "") +
          '<div class="post__meta" style="margin:22px 0">' +
          "<span>" + ICON_USER + esc(b.author || "Flight Desk") + "</span>" +
          "<span>" + ICON_DOC + esc(b.category || "General") + "</span>" + (t.d ? "<span>" + date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) + "</span>" : "") + "</div>" +
          (b.excerpt ? '<p class="lead">' + esc(b.excerpt) + "</p>" : "") +
          '<div class="ab-article__body">' + cleanHtml(b.content) + "</div>" +
          '<div class="ab-article__cta"><a class="btn" href="contact.html#enquiry">Plan your flight with Airborne ' + ICON_ARROW + '</a> <a class="btn btn--dark" href="blogs.html">All articles</a></div></article>';
        return getBlogs().then(function (all) {
          var others = all.filter(function (x) { return x.slug !== b.slug; });
          var rec = $("#bd-recent"); if (rec) rec.innerHTML = others.slice(0, 5).map(recentItem).join("") || "<p>No other articles yet.</p>";
          var cats = $("#bd-cats");
          if (cats) {
            var seen = {};
            all.forEach(function (x) { if (x.category) seen[x.category] = 1; });
            cats.innerHTML = Object.keys(seen).map(function (n) { return '<li><a href="blogs.html#cat=' + encodeURIComponent(slugify(n)) + '"><span>' + esc(n) + "</span></a></li>"; }).join("");
          }
        });
      })
      .catch(function (e) { notFound(e && e.status === 404 ? "Article not found" : "Couldn't load this article"); });
  }

  /* =====================================================
     5. FORMS — contact / service enquiry → POST /api/Enquiry · payment → POST /api/Payment
     ===================================================== */
  function toMobile(v) {
    var d = String(v || "").replace(/\D/g, "");
    if (d.length > 10 && /^(91|0)/.test(d)) d = d.slice(-10);
    return d;
  }
  function validationError(msg) { var e = new Error(msg); e.validation = true; return e; }

  window.ABSubmitForm = function (data, subject) {
    var mobile = toMobile(data.Phone);
    if (!/^[0-9]{10}$/.test(mobile)) return Promise.reject(validationError("Please enter a valid 10-digit mobile number."));
    if (data.Email && !/^\S+@\S+\.\S+$/.test(data.Email)) return Promise.reject(validationError("Please enter a valid email address."));

    var isPay = /payment/i.test(subject || "") || data["UPI transaction ID"] !== undefined;
    var oops = function (e) {
      if (e && e.status === 400) {
        var first = e.body && e.body.errors ? Object.keys(e.body.errors)[0] : "";
        throw validationError((first ? e.body.errors[first][0] : e.message) || "Please check the details you entered.");
      }
      throw e;
    };
    var post = function (path, body) {
      return http(path, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) })
        .then(function (j) { if (j && j.success === false) throw new Error(j.message || "Request failed"); return j; })
        .catch(oops);
    };

    /* ---- Payment form → POST /api/Payment ---- */
    if (isPay) {
      var amount = parseFloat(data.Amount);
      if (!(amount > 0)) return Promise.reject(validationError("Please enter the amount paid."));
      if (!data["UPI transaction ID"]) return Promise.reject(validationError("Please enter the UPI transaction / UTR number."));
      return post("/api/Payment", {
        fullName: String(data.Name || "").slice(0, 100),
        mobileNumber: mobile,
        email: data.Email || null,
        service: data.Service || "Other",
        bookingReference: data["Booking ref"] || null,
        amountPaid: amount,
        utrNumber: data["UPI transaction ID"],
      });
    }

    /* ---- Contact / service / package forms → POST /api/Enquiry ---- */
    var page = location.pathname.split("/").pop() || "index.html";
    var details = [];
    if (data.Trip) details.push("Trip: " + data.Trip);
    if (data.Message) details.push(data.Message);
    details.push("[Source: " + page + "]");
    return post("/api/Enquiry", {
      fullName: String(data.Name || "").slice(0, 100),
      mobile: mobile,
      email: data.Email || null,
      service: String(data.Service || "General enquiry").slice(0, 100),
      fromLocation: data.From || null,
      toLocation: data.To || null,
      travelDate: data.Date || null,
      passengers: data.Passengers || null,
      tripDetails: details.join(" | "),
    });
  };

  /* ---------- go ---------- */
  function start() {
    initGalleryPage();
    initServiceGalleries();
    initBlogList();
    initHomeBlogs();
    initBlogDetail();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();