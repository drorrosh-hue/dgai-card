(function () {
  "use strict";
  var C = window.DG_CONFIG;
  var $ = function (s) { return document.querySelector(s); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var STATUS = { "new": "חדשה", storyboard_review: "סטוריבורד לאישור", in_production: "בהפקה", video_review: "סרטון לאישור", delivered: "נמסרה", cancelled: "בוטלה" };
  var sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  var orders = [], contacts = [], filter = "all", selected = null;
  function msg(n, t, k) { n.textContent = t || ""; n.className = "form-msg" + (k ? " " + k : ""); }
  function fmtDate(s) { return new Date(s).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short" }); }

  /* ----- auth ----- */
  function sha256(s) {
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    });
  }
  $("#loginForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var email = e.target.email.value.trim().toLowerCase(), m = $("#loginMsg");
    $("#loginBtn").disabled = true;
    sha256(email).then(function (h) {
      if (h !== C.ADMIN_EMAIL_SHA256) { $("#loginBtn").disabled = false; return msg(m, "המייל הזה לא מורשה.", "err"); }
      return sb.auth.signInWithOtp({ email: email, options: { emailRedirectTo: location.origin + location.pathname } }).then(function (r) {
        $("#loginBtn").disabled = false;
        if (r.error) return msg(m, "לא הצלחנו לשלוח: " + r.error.message, "err");
        msg(m, "נשלח קישור למייל. פתחו אותו באותו דפדפן.", "ok");
      });
    });
  });
  $("#logout").addEventListener("click", function () { sb.auth.signOut().then(showLogin); });
  function showLogin() { $("#adm").hidden = true; $("#login").hidden = false; }
  function showAdmin() { $("#login").hidden = true; $("#adm").hidden = false; load(); }
  function check(session) {
    if (!session || !session.user) return showLogin();
    sha256((session.user.email || "").toLowerCase()).then(function (h) { if (h === C.ADMIN_EMAIL_SHA256) showAdmin(); else { sb.auth.signOut(); showLogin(); } });
  }
  sb.auth.getSession().then(function (r) { check(r.data.session); });
  sb.auth.onAuthStateChange(function (ev, s) { if (ev === "SIGNED_IN" || ev === "SIGNED_OUT") check(s); });

  /* ----- data ----- */
  function load() {
    var m = $("#admMsg"); msg(m, "טוען…");
    sb.from("orders").select("*, order_files(id)").order("created_at", { ascending: false }).then(function (r) {
      if (r.error) return msg(m, "שגיאה בטעינה: " + r.error.message, "err");
      msg(m, ""); orders = r.data || []; renderStats(); renderTable();
      if (selected && filter !== "messages") { var s = orders.filter(function (o) { return o.id === selected; })[0]; if (s) renderDetail(s); }
    });
    sb.from("contact_messages").select("*").order("created_at", { ascending: false }).then(function (r) {
      if (r.error) return msg(m, "שגיאה בטעינת הודעות: " + r.error.message, "err");
      contacts = r.data || [];
      var n = contacts.filter(function (c) { return c.status === "new"; }).length;
      $("#msgBadge").textContent = n ? "(" + n + ")" : "";
      if (filter === "messages") { renderTable(); if (selected) { var c = contacts.filter(function (x) { return x.id === selected; })[0]; if (c) renderContactDetail(c); } }
    });
  }
  function renderStats() {
    var c = function (st) { return orders.filter(function (o) { return o.status === st; }).length; };
    var now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1);
    var done = orders.filter(function (o) { return o.status === "delivered" && new Date(o.updated_at) >= m0; }).length;
    var data = [["חדשות", c("new")], ["בהפקה", c("in_production")], ["ממתינות לאישור לקוח", c("storyboard_review") + c("video_review")], ["נמסרו החודש", done]];
    var box = $("#stats"); box.textContent = "";
    data.forEach(function (d) { var s = el("div", "statc"); s.appendChild(el("b", null, String(d[1]))); s.appendChild(el("span", null, d[0])); box.appendChild(s); });
  }
  function renderContactTable() {
    var box = $("#table"); box.textContent = "";
    var head = el("div", "row head"); ["תאריך", "שם", "יצירת קשר", "סטטוס", ""].forEach(function (h, i) { head.appendChild(el("span", i === 2 ? "hide-m" : null, h)); });
    box.appendChild(head);
    if (!contacts.length) box.appendChild(el("p", "muted", "אין הודעות להצגה."));
    contacts.forEach(function (c) {
      var r = el("button", "row" + (c.id === selected ? " sel" : "")); r.type = "button";
      r.appendChild(el("span", null, fmtDate(c.created_at))); r.appendChild(el("span", null, c.first_name + " " + c.last_name));
      r.appendChild(el("span", "hide-m", c.phone || c.email || ""));
      var st = el("span"); st.appendChild(el("span", "chip-s s-" + (c.status === "new" ? "new" : "delivered"), c.status === "new" ? "חדשה" : "טופלה")); r.appendChild(st);
      r.appendChild(el("span"));
      r.addEventListener("click", function () { selected = c.id; renderTable(); renderContactDetail(c); });
      box.appendChild(r);
    });
  }
  function renderContactDetail(c) {
    var box = $("#detail"); box.textContent = "";
    box.appendChild(el("h2", null, "הודעה מ" + c.first_name + " " + c.last_name));
    box.appendChild(kv("טלפון", c.phone)); box.appendChild(kv("מייל", c.email));
    box.appendChild(kv("הודעה", c.message)); box.appendChild(kv("התקבלה", fmtDate(c.created_at)));
    var notes = el("textarea"); notes.rows = 3; notes.placeholder = "הערות פנימיות"; notes.value = c.admin_notes || "";
    box.appendChild(el("small", "muted", "הערות (רק אתה רואה)")); box.appendChild(notes);
    var m = el("p", "form-msg"); m.setAttribute("role", "status");
    function upd(patch, done) {
      sb.from("contact_messages").update(patch).eq("id", c.id).then(function (r) {
        if (r.error) return msg(m, "שגיאה: " + r.error.message, "err");
        msg(m, done, "ok"); load();
      });
    }
    var save = el("button", "btn btn-gold", "שמירת הערה"); save.type = "button";
    save.addEventListener("click", function () { upd({ admin_notes: notes.value }, "נשמר."); });
    var tog = el("button", "btn btn-ghost", c.status === "new" ? "סימון כטופלה" : "החזרה לחדשה"); tog.type = "button";
    tog.addEventListener("click", function () { upd({ status: c.status === "new" ? "handled" : "new", admin_notes: notes.value }, "עודכן."); });
    box.appendChild(save); box.appendChild(tog); box.appendChild(m);
    if (c.phone) { var w = waLink(c.phone); if (w) { var a = el("a", "btn btn-grad", "פתיחת שיחה בוואטסאפ"); a.href = w; a.target = "_blank"; a.rel = "noopener"; box.appendChild(a); } }
    if (c.email) { var b = el("a", "btn btn-grad", "מענה במייל"); b.href = "mailto:" + encodeURIComponent(c.email); box.appendChild(b); }
    var del = el("button", "btn btn-ghost danger", "מחיקת ההודעה"); del.type = "button";
    del.addEventListener("click", function () {
      if (!confirm("למחוק לצמיתות את ההודעה מ" + c.first_name + "? אי אפשר לשחזר.")) return;
      sb.from("contact_messages").delete().eq("id", c.id).then(function (d) {
        if (d.error) return msg(m, "שגיאה: " + d.error.message, "err");
        selected = null; box.textContent = ""; box.appendChild(el("p", "muted", "ההודעה נמחקה.")); load();
      });
    });
    box.appendChild(del);
  }
  function renderTable() {
    if (filter === "messages") return renderContactTable();
    var box = $("#table"); box.textContent = "";
    var head = el("div", "row head"); ["#", "לקוח", "עסק / בקשה", "סטטוס", "קבצים"].forEach(function (h, i) { head.appendChild(el("span", i === 2 ? "hide-m" : null, h)); });
    box.appendChild(head);
    var list = orders.filter(function (o) { return filter === "all" || o.status === filter; });
    if (!list.length) box.appendChild(el("p", "muted", "אין הזמנות להצגה."));
    list.forEach(function (o) {
      var r = el("button", "row" + (o.id === selected ? " sel" : "")); r.type = "button";
      r.appendChild(el("span", null, "#" + o.order_no)); r.appendChild(el("span", null, o.name));
      r.appendChild(el("span", "hide-m", o.business_type || o.message || ""));
      var st = el("span"); st.appendChild(el("span", "chip-s s-" + o.status, STATUS[o.status] || o.status)); r.appendChild(st);
      r.appendChild(el("span", null, String((o.order_files || []).length)));
      r.addEventListener("click", function () { selected = o.id; renderTable(); renderDetail(o); });
      box.appendChild(r);
    });
  }
  function kv(k, v) { var d = el("div", "kv"); d.appendChild(el("small", null, k)); d.appendChild(el("div", null, v || "-")); return d; }
  function waLink(contact) {
    var digits = contact.replace(/\D/g, "");
    if (/@/.test(contact)) return "mailto:" + encodeURIComponent(contact);
    if (digits.length < 7) return null;
    if (digits.indexOf("0") === 0) digits = "972" + digits.slice(1);
    return "https://wa.me/" + digits;
  }
  function renderDetail(o) {
    var box = $("#detail"); box.textContent = "";
    box.appendChild(el("h2", null, "הזמנה #" + o.order_no));
    box.appendChild(kv("לקוח", o.name)); box.appendChild(kv("יצירת קשר", o.contact));
    box.appendChild(kv("סוג עסק", o.business_type)); box.appendChild(kv("הבקשה", o.message));
    box.appendChild(kv("התקבלה", fmtDate(o.created_at)));
    box.appendChild(el("small", "muted", "קבצים שהועלו"));
    var files = el("div", "files"); files.appendChild(el("p", "muted", "טוען…")); box.appendChild(files);
    sb.from("order_files").select("*").eq("order_id", o.id).order("created_at").then(function (r) {
      files.textContent = "";
      if (r.error) { files.appendChild(el("p", "form-msg err", "שגיאה בטעינת קבצים")); return; }
      if (!r.data.length) files.appendChild(el("p", "muted", "אין קבצים."));
      r.data.forEach(function (f) {
        var row = el("div", "file"); row.appendChild(el("span", null, f.filename + " · " + (f.size_bytes / 1048576).toFixed(1) + "MB"));
        var b = el("button", "btn btn-ghost", "הורדה"); b.type = "button";
        b.addEventListener("click", function () {
          sb.storage.from(C.BUCKET).createSignedUrl(f.path, 300, { download: f.filename }).then(function (u) {
            if (u.error) return alert("לא ניתן להוריד: " + u.error.message);
            window.open(u.data.signedUrl, "_blank", "noopener");
          });
        });
        row.appendChild(b); files.appendChild(row);
      });
    });
    var sel = el("select"); Object.keys(STATUS).forEach(function (k) { var op = el("option", null, STATUS[k]); op.value = k; if (k === o.status) op.selected = true; sel.appendChild(op); });
    box.appendChild(el("small", "muted", "סטטוס")); box.appendChild(sel);
    var notes = el("textarea"); notes.rows = 3; notes.placeholder = "הערות פנימיות"; notes.value = o.admin_notes || "";
    box.appendChild(el("small", "muted", "הערות (רק אתה רואה)")); box.appendChild(notes);
    var m = el("p", "form-msg"); m.setAttribute("role", "status");
    var save = el("button", "btn btn-gold", "שמירה"); save.type = "button";
    save.addEventListener("click", function () {
      save.disabled = true;
      sb.from("orders").update({ status: sel.value, admin_notes: notes.value }).eq("id", o.id).then(function (r) {
        save.disabled = false;
        if (r.error) return msg(m, "שגיאה: " + r.error.message, "err");
        msg(m, "נשמר.", "ok"); load();
      });
    });
    box.appendChild(save); box.appendChild(m);
    var link = waLink(o.contact);
    if (link) { var a = el("a", "btn btn-grad", /@/.test(o.contact) ? "מענה במייל" : "פתיחת שיחה בוואטסאפ"); a.href = link; a.target = "_blank"; a.rel = "noopener"; box.appendChild(a); }
    var del = el("button", "btn btn-ghost danger", "מחיקת ההזמנה והקבצים"); del.type = "button";
    del.addEventListener("click", function () {
      if (!confirm("למחוק לצמיתות את הזמנה #" + o.order_no + " ואת כל הקבצים שלה? אי אפשר לשחזר.")) return;
      sb.from("order_files").select("path").eq("order_id", o.id).then(function (fr) {
        var paths = (fr.data || []).map(function (x) { return x.path; });
        var rm = paths.length ? sb.storage.from(C.BUCKET).remove(paths) : Promise.resolve({ error: null });
        rm.then(function (rr) {
          if (rr.error) return msg(m, "שגיאה במחיקת קבצים: " + rr.error.message, "err");
          sb.from("orders").delete().eq("id", o.id).then(function (d) {
            if (d.error) return msg(m, "שגיאה: " + d.error.message, "err");
            selected = null; box.textContent = ""; box.appendChild(el("p", "muted", "ההזמנה נמחקה.")); load();
          });
        });
      });
    });
    box.appendChild(del);
  }
  $("#filters").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    filter = b.getAttribute("data-f"); selected = null;
    if (filter === "messages") { $("#detail").textContent = ""; $("#detail").appendChild(el("p", "muted", "בחרו הודעה מהרשימה.")); }
    Array.prototype.forEach.call(document.querySelectorAll("#filters button"), function (x) { x.classList.toggle("on", x === b); });
    renderTable();
  });
  $("#refresh").addEventListener("click", load);
})();
