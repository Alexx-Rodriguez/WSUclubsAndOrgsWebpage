// Required WSUSA officer forms: one place for the form list, each club's submissions, and reviews.
// WSUSA admins upload the blank forms and accept or reject submissions; a club's president submits
// completed forms from the Officer Hub. Demo: saved in this browser. Other clubs get generated
// statuses so the admin view looks realistic; anything done in this browser overrides them.
(function () {
  const db = window.MockDB;

  // Placeholders until WSUSA provides the real forms.
  const DEFAULT_FORMS = [
    { id: "form-1", title: "[Form 1: name from WSUSA]", description: "[What this form is for]", due: "[due date]" },
    { id: "form-2", title: "[Form 2: name from WSUSA]", description: "[What this form is for]", due: "[due date]" },
    { id: "form-3", title: "[Form 3: name from WSUSA]", description: "[What this form is for]", due: "[due date]" },
  ];
  const MAX_INLINE = 500 * 1024; // files up to 500 KB are kept so they can be opened; bigger ones keep name and size only

  const STATUS = {
    missing: { label: "Not submitted", tone: "muted" },
    submitted: { label: "Awaiting review", tone: "warn" },
    accepted: { label: "Accepted", tone: "ok" },
    rejected: { label: "Rejected", tone: "warn" },
  };

  /** The three forms, with any blank template an admin uploaded and any edited details. */
  function list() {
    const edits = Store.get("wsusaForms", {});
    return DEFAULT_FORMS.map((f) => ({ ...f, ...(edits[f.id] || {}) }));
  }

  /** Generated demo status for clubs nobody has touched in this browser. */
  function generated(clubId, formId) {
    const n = (clubId * 31 + Number(formId.slice(-1)) * 17) % 20;
    const president = db.clubLeaders(clubId).find((l) => l.role === "president");
    const at = new Date(db.now.getTime() - ((clubId % 9) + Number(formId.slice(-1))) * 24 * 60 * 60 * 1000);
    // The demo president's club shows every state: one to submit, one rejected, one accepted.
    if (clubId === db.demoProfiles.find((p) => p.key === "officer")?.clubId) {
      if (formId === "form-1") return { status: "missing" };
      if (formId === "form-2") return { status: "rejected", at, fileName: "form-2.pdf", by: president?.user.name, note: "Missing the advisor's signature. Please resubmit.", reviewedBy: "WSUSA" };
      return { status: "accepted", at, fileName: "form-3.pdf", by: president?.user.name };
    }
    if (!president || db.clubStatus(clubId).status === "inactive") return { status: "missing" };
    // Most clubs are done by December; the rest have one form awaiting review, rejected or missing.
    const tier = (clubId * 7) % 20;
    const odd = `form-${(clubId % 3) + 1}`;
    const done = { status: "accepted", at, fileName: "completed-form.pdf", by: president.user.name };
    if (tier < 12 || formId !== odd) return tier >= 18 && formId !== odd && n < 6 ? { status: "missing" } : done;
    if (tier < 15) return { ...done, status: "submitted" };
    if (tier < 17) return { ...done, status: "rejected", note: "Missing signatures on page 2. Please resubmit." };
    return { status: "missing" };
  }

  function statusFor(clubId) {
    const saved = Store.get("formSubmissions", {})[clubId] || {};
    const out = {};
    for (const f of list()) out[f.id] = saved[f.id] || generated(clubId, f.id);
    return out;
  }

  function save(clubId, formId, record) {
    const all = Store.get("formSubmissions", {});
    all[clubId] = { ...(all[clubId] || {}), [formId]: record };
    Store.set("formSubmissions", all);
  }

  function readFile(file) {
    return new Promise((resolve) => {
      if (file.size > MAX_INLINE) return resolve(null);
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => resolve(null);
      r.readAsDataURL(file);
    });
  }

  /** A president submits a completed form. */
  async function submit(clubId, formId, file, user) {
    const dataUrl = await readFile(file);
    save(clubId, formId, { status: "submitted", at: new Date().toISOString(), fileName: file.name, size: file.size, dataUrl, by: user.name });
  }

  /** A WSUSA admin accepts or rejects a submission (rejections need a reason). */
  function review(clubId, formId, decision, note, admin) {
    const cur = statusFor(clubId)[formId];
    save(clubId, formId, { ...cur, status: decision, note: note || "", reviewedBy: admin.name, reviewedAt: new Date().toISOString() });
  }

  /** A WSUSA admin uploads (or replaces) the blank form students download. */
  async function setTemplate(formId, file) {
    const dataUrl = await readFile(file);
    const edits = Store.get("wsusaForms", {});
    edits[formId] = { ...(edits[formId] || {}), template: { name: file.name, size: file.size, dataUrl, at: new Date().toISOString() } };
    Store.set("wsusaForms", edits);
  }

  function setDetails(formId, details) {
    const edits = Store.get("wsusaForms", {});
    edits[formId] = { ...(edits[formId] || {}), ...details };
    Store.set("wsusaForms", edits);
  }

  /** Summary for one club: how many of the forms are accepted. */
  function progress(clubId) {
    const s = statusFor(clubId);
    const values = Object.values(s);
    return { accepted: values.filter((r) => r.status === "accepted").length, total: values.length, needsReview: values.some((r) => r.status === "submitted"), statuses: s };
  }

  window.Forms = { STATUS, MAX_INLINE, list, statusFor, submit, review, setTemplate, setDetails, progress };
})();
