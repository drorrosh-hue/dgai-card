(function () {
  "use strict";
  var C = window.DG_CONFIG, I = window.I18N;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var lang = "he", social = null, sb = null;

  /* ---------- language ---------- */
  function pickLang() {
    var q = new URLSearchParams(location.search).get("lang");
    if (q === "he" || q === "en") return q;
    try { var s = localStorage.getItem("dgLang"); if (s === "he" || s === "en") return s; } catch (e) {}
    var n = (navigator.language || "he").toLowerCase();
    return n.indexOf("he") === 0 || n.indexOf("iw") === 0 ? "he" : "en";
  }
  function t(k) { return (I[lang] && I[lang][k] != null) ? I[lang][k] : (I.he[k] || k); }
  function fmt(n) { return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "K" : String(n); }
  function safeUrl(u) { return /^https:\/\//.test(u || "") ? u : "#"; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function contactLinks() {
    var wa = "https://wa.me/" + C.WHATSAPP + "?text=" + encodeURIComponent(t("waMsg"));
    var mail = "mailto:" + C.EMAIL + "?subject=" + encodeURIComponent(t("mailSubject")) + "&body=" + encodeURIComponent(t("mailBody"));
    ["heroWa", "ctaWa"].forEach(function (id) { var a = $("#" + id); if (a) a.href = wa; });
    ["heroMail", "ctaMail"].forEach(function (id) { var a = $("#" + id); if (a) a.href = mail; });
  }

  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
    document.title = t("_title");
    $$("[data-i18n]").forEach(function (n) { n.textContent = t(n.getAttribute("data-i18n")); });
    $$("[data-i18n-ph]").forEach(function (n) { n.placeholder = t(n.getAttribute("data-i18n-ph")); });
    $("#langBtn").textContent = lang === "he" ? "EN" : "עב";
    $("#langBtn").setAttribute("aria-label", lang === "he" ? "Switch to English" : "מעבר לעברית");
    contactLinks(); renderServices(); renderHow(); renderSocial(); renderTimelineLang();
  }

  /* ---------- static sections ---------- */
  function renderServices() {
    var g = $("#servGrid"); g.textContent = "";
    t("services").forEach(function (s, i) {
      var c = el("div", "card glass");
      c.appendChild(el("span", "n", String(i + 1)));
      c.appendChild(el("h3", null, s[0])); c.appendChild(el("p", null, s[1])); g.appendChild(c);
    });
  }
  function renderHow() {
    var g = $("#howGrid"); g.textContent = "";
    t("how").forEach(function (s, i) {
      var c = el("div", "step");
      c.appendChild(el("div", "big", String(i + 1)));
      c.appendChild(el("h3", null, s[0])); c.appendChild(el("p", null, s[1])); g.appendChild(c);
    });
  }

  /* ---------- live socials ---------- */
  function loadSocial() {
    fetch("data/socials.json", { cache: "no-cache" }).then(function (r) { return r.json(); })
      .then(function (d) { social = d; renderSocial(); }).catch(function () {});
  }
  function tile(p, cls) {
    var a = el("a", cls); a.href = safeUrl(p.url); a.target = "_blank"; a.rel = "noopener";
    if (p.thumb) { var im = new Image(); im.src = p.thumb; im.alt = ""; im.loading = "lazy"; a.appendChild(im); }
    return a;
  }
  function renderSocial() {
    if (!social) return;
    var ig = social.instagram.followers, tt = social.tiktok.followers;
    ["igCount", "igCountHero"].forEach(function (id) { $("#" + id).textContent = fmt(ig); });
    ["ttCount", "ttCountHero"].forEach(function (id) { $("#" + id).textContent = fmt(tt); });
    $("#igCard").href = safeUrl(social.instagram.url); $("#ttCard").href = safeUrl(social.tiktok.url);
    var tiles = $("#latestTiles"); tiles.textContent = "";
    (social.latest || []).forEach(function (p) {
      var a = tile(p, "tile");
      a.appendChild(el("span", "plat", p.platform === "instagram" ? t("ig") : t("tt")));
      if (p.title) a.appendChild(el("span", "t", p.title));
      if (p.likes) a.appendChild(el("span", "likes", "♥ " + fmt(p.likes)));
      tiles.appendChild(a);
    });
    var works = $("#worksGrid"); works.textContent = "";
    (social.top || []).forEach(function (p) {
      var a = tile(p, "work"); var cap = el("span", "cap");
      cap.appendChild(el("b", null, p.title || "")); cap.appendChild(el("small", null, "♥ " + fmt(p.likes) + " · " + t("ig")));
      a.appendChild(cap); works.appendChild(a);
    });
    var top = (social.top || [])[0];
    if (top) {
      $("#heroCard").href = safeUrl(top.url);
      if (top.thumb) $("#heroCard img").src = top.thumb;
      $(".hero-cap b").textContent = top.title || t("heroCap");
      $(".hero-cap small").textContent = "♥ " + fmt(top.likes) + " · " + t("ig");
    }
    try {
      var d = new Date(social.updated);
      $("#updatedAt").textContent = t("updated") + ": " + d.toLocaleDateString(lang === "he" ? "he-IL" : "en-GB");
    } catch (e) {}
  }

  /* ---------- backend ---------- */
  function client() {
    if (sb) return sb;
    if (!window.supabase || !window.supabase.createClient) return null;
    sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    return sb;
  }
  function msg(node, text, kind) { node.textContent = text || ""; node.className = "form-msg" + (kind ? " " + kind : ""); }

  /* ---------- order form ---------- */
  var ALLOWED = ["image/png", "image/jpeg", "image/webp", "image/gif", "video/mp4", "video/quicktime", "application/pdf", "audio/mpeg", "audio/wav"];
  var picked = [];
  function renderFiles() {
    var ul = $("#fileList"); ul.textContent = "";
    picked.forEach(function (f, i) {
      var li = el("li"); var bad = f._err;
      li.appendChild(el("span", bad ? "bad" : null, f.name));
      li.appendChild(el("span", bad ? "bad" : null, bad ? t(bad) : (f.size / 1048576).toFixed(1) + "MB"));
      var rm = el("button", null, "×"); rm.type = "button"; rm.setAttribute("aria-label", "remove");
      rm.style.cssText = "background:none;border:0;color:inherit;cursor:pointer;font-size:18px";
      rm.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); picked.splice(i, 1); renderFiles(); });
      li.appendChild(rm); ul.appendChild(li);
    });
  }
  function addFiles(list) {
    Array.prototype.forEach.call(list, function (f) {
      f._err = ALLOWED.indexOf(f.type) < 0 ? "errType" : (f.size > C.MAX_FILE_BYTES ? "errSize" : (picked.length >= C.MAX_FILES ? "errCount" : null));
      picked.push(f);
    });
    renderFiles();
  }
  function validContact(v) {
    v = (v || "").trim();
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return true;
    return v.replace(/\D/g, "").length >= 7 && /^[+\d\s\-()]+$/.test(v);
  }
  function extOf(name) { var m = /\.([A-Za-z0-9]{1,5})$/.exec(name); return m ? "." + m[1].toLowerCase() : ""; }
  function uuid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2); }

  function initOrder() {
    var drop = $("#drop"), input = $("#files");
    input.addEventListener("change", function () { addFiles(input.files); input.value = ""; });
    ["dragenter", "dragover"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); }); });
    ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove("over"); }); });
    drop.addEventListener("drop", function (e) { if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });

    $("#orderForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, m = $("#formMsg"), btn = $("#submitBtn");
      if (f.website.value) return; // honeypot
      var name = f.name.value.trim(), contact = f.contact.value.trim();
      if (name.length < 2) return msg(m, t("errName"), "err");
      if (!validContact(contact)) return msg(m, t("errContact"), "err");
      if (!f.consent.checked) return msg(m, t("errConsent"), "err");
      if (picked.some(function (x) { return x._err; })) return msg(m, t("errFiles"), "err");
      var c = client(); if (!c) return msg(m, t("errNoLib"), "err");
      btn.disabled = true; btn.textContent = t("sending"); msg(m, "");
      c.rpc("submit_order", { p_name: name, p_contact: contact, p_business: f.business.value, p_message: f.message.value, p_consent: true })
        .then(function (r) {
          if (r.error || !r.data || !r.data[0]) throw r.error || new Error("no data");
          var oid = r.data[0].out_id, ono = r.data[0].out_no, failed = 0;
          return picked.reduce(function (chain, file) {
            return chain.then(function () {
              var path = oid + "/" + uuid() + extOf(file.name);
              return c.storage.from(C.BUCKET).upload(path, file, { contentType: file.type, upsert: false }).then(function (u) {
                if (u.error) { failed++; return; }
                return c.rpc("register_file", { p_order: oid, p_path: path, p_filename: file.name, p_size: file.size, p_type: file.type })
                  .then(function (rr) { if (rr.error) failed++; });
              });
            });
          }, Promise.resolve()).then(function () { return { ono: ono, failed: failed }; });
        })
        .then(function (res) {
          $("#orderForm").hidden = true; $("#success").hidden = false;
          $("#okNo").textContent = "#" + res.ono;
          $("#trackForm").no.value = res.ono;
          if (res.failed) { var w = el("p", "form-msg err", t("errUpload")); $("#success").appendChild(w); }
          $("#success").scrollIntoView({ behavior: "smooth", block: "center" });
        })
        .catch(function (err) {
          var text = (err && /busy/.test(err.message || "")) ? t("errBusy") : t("errSend");
          msg(m, text, "err"); btn.disabled = false; btn.textContent = t("submit");
        });
    });
  }

  /* ---------- tracking ---------- */
  var lastTrack = null;
  function renderTimeline(row) {
    var tl = $("#timeline"); tl.textContent = ""; tl.hidden = false;
    var order = ["new", "storyboard_review", "in_production", "video_review", "delivered"];
    if (row.out_status === "cancelled") { tl.appendChild(el("div", "cur-status", t("cancelled"))); return; }
    var idx = order.indexOf(row.out_status), steps = t("steps");
    steps.forEach(function (s, i) {
      var d = el("div", "tl" + (i < idx || row.out_status === "delivered" ? " done" : "") + (i === idx && row.out_status !== "delivered" ? " now" : ""));
      d.appendChild(el("div", "bar")); d.appendChild(el("small", null, t("stepWord") + " " + (i + 1))); d.appendChild(el("b", null, s)); tl.appendChild(d);
    });
    var cs = el("div", "cur-status", t("curStatus") + ": " + steps[idx] + " · " + t("lastUpdate") + " " + new Date(row.out_updated).toLocaleDateString(lang === "he" ? "he-IL" : "en-GB"));
    tl.appendChild(cs);
  }
  function renderTimelineLang() { if (lastTrack && !$("#timeline").hidden) renderTimeline(lastTrack); }
  function initTrack() {
    $("#trackForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, m = $("#trackMsg"); $("#timeline").hidden = true; lastTrack = null;
      var no = parseInt(String(f.no.value).replace(/\D/g, ""), 10);
      if (!no || !f.contact.value.trim()) return msg(m, t("errNoOrder"), "err");
      var c = client(); if (!c) return msg(m, t("errNoLib"), "err");
      msg(m, "…");
      c.rpc("track_order", { p_order_no: no, p_contact: f.contact.value }).then(function (r) {
        if (r.error) { msg(m, /too_many/.test(r.error.message || "") ? t("errTries") : t("errTrack"), "err"); return; }
        if (!r.data || !r.data.length) { msg(m, t("errNoOrder"), "err"); return; }
        msg(m, ""); lastTrack = r.data[0]; renderTimeline(lastTrack);
      }).catch(function () { msg(m, t("errTrack"), "err"); });
    });
  }

  /* ---------- boot ---------- */
  lang = pickLang();
  $("#langBtn").addEventListener("click", function () {
    lang = lang === "he" ? "en" : "he";
    try { localStorage.setItem("dgLang", lang); } catch (e) {}
    applyLang();
  });
  initOrder(); initTrack(); applyLang(); loadSocial();
})();
