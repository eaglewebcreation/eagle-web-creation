/* Eagle Web Creation: home page contact form.
   Messages are emailed through FormSubmit (no account needed). The first message ever
   sent triggers a one-time "activate this form" email to the inbox below;
   nothing is delivered until that link is clicked.
   FormSubmit sometimes delivers the email but answers the page very slowly, so after
   WAIT_MS the visitor gets a thank-you (with a backup way to reach me) instead of a
   stuck, greyed-out button. The send itself is never cancelled, because a cancelled one
   may never arrive, and keepalive lets it finish if they leave the page. If FormSubmit
   turns it down after the thank-you, the note changes to say so.
   Spam trap: FormSubmit's ajax endpoint ignores its _honey field, so the check is done
   here. If the hidden field is filled (a bot), nothing is sent and the bot just sees
   the normal thank-you.
   CRM: the same fields are also posted to the Eagle Web CRM (intake.php) so every lead
   shows up there as a New business. That copy is fire-and-forget with an 8s timeout:
   FormSubmit stays the backup, and a CRM problem never changes what the visitor sees.
   EMS: the lead is also posted to the Eagle Management System (ems.eaglewebcreation.com),
   the same fire-and-forget way. It's a plain form post with no-cors, so it also works from
   the test site. The optional SMS consent box (contact and quote forms only) goes ONLY to
   the EMS, which saves text consent = yes with the date and source "Website form" on the
   contact. Unchecked sends nothing about consent. The old CRM gets no consent field. */
(function () {
  var ENDPOINT = "https://formsubmit.co/ajax/talon@eaglewebcreation.com";
  var WAIT_MS = 12000;
  var BACKUP = "<a href=\"mailto:talon@eaglewebcreation.com\">talon@eaglewebcreation.com</a> or call <a href=\"tel:+13072548972\">307-254-8972</a>";
  var CRM = "https://crm.eaglewebcreation.com/intake.php";
  var CRM_WAIT_MS = 8000;
  // Eagle Web Creation's public website-form address in the EMS (Settings > Website form)
  var EMS = "https://ems.eaglewebcreation.com/api/forms/qrgvbbkkhyzw8cmmozgdjigtdh2sydja";
  // "Ask about this" buttons on Pricing -> CRM build / plan
  var ABOUT_BUILD = { "1-5 page website": "small", "6-10 page website": "large" };
  var ABOUT_PLAN = { "Starter plan": "starter", "Growth plan": "growth", "Local SEO plan": "seo", "Regional Pro plan": "regional" };
  var form = document.getElementById("contact-form");
  if (!form) return;
  var note = document.getElementById("contact-note");
  var about = "";
  // Coming from an "Ask about this" button on Pricing: /contact?about=Growth%20plan
  try {
    about = (new URLSearchParams(location.search).get("about") || "").slice(0, 80);
    if (about && form.elements["message"] && !form.elements["message"].value) {
      form.elements["message"].value = "I'd like to know more about: " + about + ".";
    }
    if (about && form.elements["build"] && ABOUT_BUILD[about]) form.elements["build"].value = ABOUT_BUILD[about];
    if (about && form.elements["plan"] && ABOUT_PLAN[about]) form.elements["plan"].value = ABOUT_PLAN[about];
  } catch (e) {}

  function field(name) {
    var el = form.elements[name];
    if (!el) return "";
    return String(el.value || "").trim();
  }
  // Copy of the lead for the CRM. Never waits on it and never shows its errors.
  function sendToCrm() {
    try {
      if (!window.fetch) return;
      var lead = {
        name: field("name"), business: field("business"), phone: field("phone"), email: field("email"),
        website: field("website"), business_type: field("business_type"), style: field("style"),
        photos: field("photos"), message: field("message"), about: about,
        build: field("build") || ABOUT_BUILD[about] || "", plan: field("plan") || ABOUT_PLAN[about] || "",
        source: form.querySelector("input[name=style]") ? "website-quote" : "website-contact"
      };
      var c = window.AbortController ? new AbortController() : null;
      var t = setTimeout(function () { if (c) c.abort(); }, CRM_WAIT_MS);
      fetch(CRM, { method: "POST", mode: "cors", credentials: "omit", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lead), signal: c ? c.signal : undefined })
        .then(function () { clearTimeout(t); }, function () { clearTimeout(t); });
    } catch (e) {}
  }
  // Copy of the lead for the EMS, with the SMS consent box when it's ticked.
  function sendToEms() {
    try {
      if (!window.fetch || !window.URLSearchParams) return;
      var body = new URLSearchParams();
      ["name", "business", "phone", "email", "website", "business_type", "style", "photos", "message"].forEach(function (k) {
        var v = field(k); if (v) body.append(k, v);
      });
      var build = field("build") || ABOUT_BUILD[about] || "", plan = field("plan") || ABOUT_PLAN[about] || "";
      if (about) body.append("about", about);
      if (build) body.append("build", build);
      if (plan) body.append("plan", plan);
      body.append("source", form.querySelector("input[name=style]") ? "website-quote" : "website-contact");
      var box = form.elements["sms_consent"];
      if (box && box.checked) body.append("sms_consent", "yes");
      var c = window.AbortController ? new AbortController() : null;
      var t = setTimeout(function () { if (c) c.abort(); }, CRM_WAIT_MS);
      fetch(EMS, { method: "POST", mode: "no-cors", credentials: "omit", body: body, signal: c ? c.signal : undefined })
        .then(function () { clearTimeout(t); }, function () { clearTimeout(t); });
    } catch (e) {}
  }
  // Readable build / plan in the FormSubmit email instead of "small" / "starter"
  function label(name) {
    var el = form.elements[name];
    if (!el || !el.value || !el.options) return "";
    return el.options[el.selectedIndex].text;
  }
  var sending = false;

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (sending) return;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    var btn = form.querySelector("button[type=submit]");
    var trap = form.elements["_honey"];
    if (trap && trap.value) {
      form.reset();
      note.textContent = "Thanks! I'll get back to you within one business day.";
      note.hidden = false;
      return;
    }
    var data = new FormData(form);
    data.delete("_honey");
    ["build", "plan"].forEach(function (k) { if (data.has(k)) { var l = label(k); if (l) data.set(k, l); else data.delete(k); } });
    if (data.has("sms_consent")) { data.delete("sms_consent"); data.set("Text messages", "Yes, agreed to texts (checkbox)"); }
    sendToCrm();
    sendToEms();
    var settled = false;
    var slow = false;
    sending = true;
    btn.disabled = true;

    function finish(html, clear) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (clear) form.reset();
      note.innerHTML = html;
      note.hidden = false;
      btn.disabled = false;
      sending = false;
    }

    var timer = setTimeout(function () {
      slow = true;
      finish("Thanks! Your message is on its way. If you don't hear back within one business day, email " + BACKUP + ".", true);
    }, WAIT_MS);

    fetch(ENDPOINT, { method: "POST", body: data, headers: { Accept: "application/json" }, keepalive: true })
      .then(function (r) {
        if (!r.ok) throw new Error();
        finish("Thanks! I'll get back to you within one business day.", true);
      })
      .catch(function () {
        var failed = "That didn't go through. Please email " + BACKUP + ".";
        if (slow) note.innerHTML = failed; else finish(failed, false);
      });
  });
})();
