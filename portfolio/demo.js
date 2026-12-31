const el = (id) => document.getElementById(id);
const label = (id, text) => (el(id).textContent = text);
const places = {
  Kyoto: ["Japan", "Higashiyama House", 9600],
  Paris: ["France", "Maison Rivoli", 12800],
  Bali: ["Indonesia", "Ubud Garden", 7400],
};
const stages = ["Queued", "Acknowledged", "In progress", "Resolved"];
let city, booking, ticket, admin, job;
function clearPhoto() {
  job?.terminate();
  job = null;
  el("file").value = "";
  label("match", "");
}
function reset() {
  city = "Kyoto";
  booking = ticket = null;
  admin = false;
  el("nights").value = "2";
  el("reason").selectedIndex = 0;
  clearPhoto();
  draw();
}
function draw() {
  const [country, hotel, rate] = places[city];
  el("trip").hidden = admin;
  el("queue").hidden = !admin;
  el("desk").setAttribute("aria-pressed", admin);
  el("traveller").setAttribute("aria-pressed", !admin);
  label("city", city);
  label(
    "subtitle",
    country + " · " + (booking ? "Sample stay confirmed" : "Plan your stay"),
  );
  el("photo").src = city.toLowerCase() + ".jpg";
  for (const b of el("places").children) {
    b.disabled = !!booking;
    b.setAttribute("aria-pressed", b.textContent === city);
  }
  label("hotel", hotel);
  el("nights").disabled = !!booking;
  label(
    "bill",
    "₹" +
      (rate * Number(el("nights").value)).toLocaleString("en-IN") +
      " total · Sample rate",
  );
  label("book", booking ? "Cancel sample stay" : "Book sample stay");
  label("pass", booking ? "Demo pass active" : "No active pass");
  label(
    "receipt",
    booking
      ? "SHA-256 · " + booking.hash.slice(0, 20) + "…"
      : "Book a stay to issue a local receipt. No blockchain transaction is sent.",
  );
  el("verify").disabled = !booking;
  label("proof", "");
  const pending = ticket && ticket.step < 3;
  el("reason").disabled = !!pending;
  label(
    "status",
    ticket
      ? ticket.city + " · " + stages[ticket.step]
      : "Demo only. No emergency services are contacted.",
  );
  label("send", pending ? "Open help desk" : "Simulate request");
  label(
    "caseTitle",
    ticket ? ticket.city + " · " + ticket.reason : "No open requests",
  );
  label(
    "progress",
    ticket ? stages[ticket.step] : "Start a sample request as a traveller.",
  );
  label(
    "advance",
    pending
      ? ["Acknowledge", "Start review", "Resolve case"][ticket.step]
      : "Return to traveller",
  );
}
for (const name of Object.keys(places)) {
  const b = document.createElement("button");
  b.textContent = name;
  b.onclick = () => {
    city = name;
    draw();
  };
  el("places").append(b);
}
async function digest(id) {
  const bytes = new TextEncoder().encode(
    JSON.stringify([id, city, ...places[city], el("nights").value]),
  );
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
}
let revision = 0;
el("book").onclick = async () => {
  const rev = ++revision;
  if (booking) booking = null;
  else {
    const id = crypto.randomUUID();
    const hash = await digest(id);
    if (rev !== revision) return;
    booking = { id, hash };
  }
  draw();
};
el("verify").onclick = async () => {
  const b = booking;
  const hash = await digest(b.id);
  if (b === booking)
    label(
      "proof",
      hash === b.hash
        ? "Local receipt matches this trip."
        : "Receipt mismatch.",
    );
};
el("send").onclick = () => {
  if (ticket && ticket.step < 3) admin = true;
  else ticket = { reason: el("reason").value, city, step: 0 };
  draw();
};
el("advance").onclick = () => {
  if (ticket && ticket.step < 3) ticket.step++;
  else admin = false;
  draw();
};
el("traveller").onclick = () => {
  admin = false;
  draw();
};
el("desk").onclick = () => {
  admin = true;
  draw();
};
el("nights").onchange = draw;
el("reset").onclick = () => {
  revision++;
  reset();
};
el("theme").onclick = () =>
  label(
    "theme",
    document.body.classList.toggle("dark") ? "Light mode" : "Dark mode",
  );
el("clear").onclick = clearPhoto;
el("file").onchange = () => {
  const file = el("file").files[0];
  clearPhoto();
  if (!file) return;
  if (file.size > 3145728 || !["image/jpeg", "image/png"].includes(file.type)) {
    label("match", "Use a JPEG or PNG up to 3 MB.");
    return;
  }
  label("match", "Checking on this device… The first download is about 27 MB. Your photo stays here.");
  const worker = (job = new Worker("classifier/worker.mjs", {
    type: "module",
  }));
  function finish(text) {
    if (worker !== job) return;
    clearPhoto();
    label("match", text);
  }
  worker.onmessage = (e) => finish(e.data);
  worker.onerror = () => finish("Photo classification unavailable.");
  setTimeout(() => finish("Photo classification unavailable."), 180000);
  worker.postMessage(file);
};
reset();
