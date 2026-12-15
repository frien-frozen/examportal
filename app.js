const TZ = "Asia/Tashkent", KEY = "psa.student";
const $ = id => document.getElementById(id);
let site, DB, sample = false, examDates = [], sel = "", date = "", next = null;
let tt = { date: "", grade: "all" }, mk = { q: "", date: "all" }, rm = { date: "", session: "", room: "" };
const IC = {
  user:'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
  cal:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  clip:'<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/></svg>',
  grid:'<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
  bell:'<svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/></svg>',
  info:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.1"/></svg>',
  clock:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  flag:'<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
  search:'<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>'
};
const ROUTES = [
  { id:"", name:"My Examination", ic:IC.user }, { id:"timetable", name:"Examination Timetable", ic:IC.cal },
  { id:"makeup", name:"Make-Up Examinations", ic:IC.clip }, { id:"rooms", name:"Room & Seating Plans", ic:IC.grid }
];
const ROUTES2 = [{ id:"announcements", name:"Announcements", ic:IC.bell }, { id:"reminders", name:"Exam reminders", ic:IC.info }];

const nm = s => String(s || "").replace(/[‘’ʼʻ`´]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));
const fmt = (d, o) => new Intl.DateTimeFormat("en-US", { timeZone: TZ, ...o }).format(d);
const todayISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
const utc = iso => new Date(iso + "T12:00:00Z");
const U = (iso, o) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(utc(iso));
const dLabel = iso => U(iso, { weekday:"short", month:"short", day:"numeric", year:"numeric" });
const dLong = iso => U(iso, { weekday:"long", month:"long", day:"numeric", year:"numeric" });
const T = m => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`; };
const dur = m => { const h = Math.floor(m / 60), mi = m % 60; return h && mi ? `${h} hr ${mi} mins` : h ? `${h} hr${h > 1 ? "s" : ""}` : `${mi} mins`; };
const at = (d, m) => new Date(`${d}T${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00+05:00`);
const SPECIAL = ["104", "Indoor Gymnasium", "Room 110"], SESS_START = { "Session 1": 510, "Session 2": 690, "Session 3": 840 };
const ELECT = ["PHYSICS", "CHEMISTRY", "BIOLOGY", "COMPUTER SCIENCE", "ECONOMICS"];
function loadScript(src) {
  return new Promise((ok, no) => {
    const el = document.createElement("script"); el.src = src + "?t=" + Date.now();
    el.onload = () => { el.remove(); ok(); }; el.onerror = () => { el.remove(); no(new Error(src + " could not be loaded")); };
    document.head.append(el);
  });
}
async function load() {
  await loadScript("data/site.js"); site = window.SITE;
  try { await loadScript("data/exam-data.js"); sample = false; } catch { await loadScript("data/exam-data.sample.js"); sample = true; }
  DB = window.EXAM_DATA;
  $("dataMode").textContent = sample ? "Sample data — fictional student names" : "";
  examDates = [...new Set([...DB.timetable.map(e => e.date), ...DB.seating.map(a => a.date)])].sort();
  const saved = localStorage.getItem(KEY);
  sel = (DB.students.find(s => nm(s.name) === saved) || {}).id || "";
  const t = todayISO();
  date = date || (examDates.includes(t) ? t : examDates.find(d => d > t) || examDates[examDates.length - 1]);
  tt.date = tt.date || date; rm.date = rm.date || date;
  retarget(); gateInit(); route(); gateSync(true);
}
const student = () => DB.students.find(s => s.id == sel);

function build(e, a) {
  const room = a ? String(a.room || "") : "", seat = a ? String(a.seat || "") : "";
  const special = !!(e && e.venue) || room.toUpperCase() === "SPECIAL" || seat.toUpperCase() === "EXEMPT/SPECIAL" || SPECIAL.includes(room);
  let venue = "To Be Announced", seatOut = "—", status = "Pending assignment", code = "";
  if (special) { venue = (e && e.venue) || (room && room.toUpperCase() !== "SPECIAL" ? `Room ${room}` : "Special Venue"); seatOut = "N/A"; status = "Room assigned"; }
  else if (a) { venue = room ? `Room ${room}` : venue; seatOut = seat || "—"; status = seat ? "Assigned" : "Room assigned"; code = room; }
  const session = e ? e.session : a.session, start = e ? e.start : SESS_START[session];
  return { session, subject: a && a.subject || e.subject, paper: a && a.paper || (e && e.paper) || "Written", start, end: e ? e.end : null,
    duration: e ? e.duration : null, venue, seat: seatOut, status, code, retake: !!(e && e.retake), special };
}
function examsFor(st, d) {
  if (!st) return [];
  const gt = DB.timetable.filter(e => e.date === d && e.grade === st.grade);
  const mine = DB.seating.filter(a => a.date === d && nm(a.name) === nm(st.name));
  const subs = (st.subjects || []).map(s => s.toUpperCase()), used = new Set(), out = [];
  for (const e of gt) {
    const sa = mine.filter(a => a.session === e.session);
    if (st.grade >= 10) { const su = e.subject.toUpperCase();
      if (ELECT.some(x => su.includes(x)) && !subs.some(r => su.includes(r) || r.includes(su)) && !sa.length) continue; }
    let m = null;
    if (sa.length === 1) m = sa[0];
    else if (sa.length > 1) m = sa.find(a => a.subject.toLowerCase() === e.subject.toLowerCase()) || sa.find(a => a.paper.toLowerCase() === e.paper.toLowerCase()) || sa[0];
    if (m) used.add(m.id);
    out.push(build(e, m));
  }
  for (const a of mine) {
    if (used.has(a.id) || out.some(r => r.session === a.session)) continue;
    out.push(build(DB.timetable.find(e => e.date === d && e.session === a.session && e.grade === st.grade && e.subject.toLowerCase() === a.subject.toLowerCase()), a));
  }
  return out.sort((a, b) => a.session.localeCompare(b.session));
}
function retarget() {
  const now = new Date(), st = student(); let best = null;
  if (st) {
    for (const d of examDates) for (const x of examsFor(st, d)) { const s = at(d, x.start), f = at(d, x.end || x.start + 60);
      if (f > now && (!best || s < best.s)) best = { s, f, label: `${x.subject} — ${x.paper}`, when: `${dLong(d)} · ${T(x.start)}`, mine: true }; }
  } else {
    for (const e of DB.timetable) { const s = at(e.date, e.start), f = at(e.date, e.end);
      if (f > now && (!best || s < best.s)) best = { s, f, label: `${e.session} · all grades`, when: `${dLong(e.date)} · ${T(e.start)}`, mine: false }; }
  }
  next = best;
}
const hasExam = d => DB.timetable.some(e => e.date === d);
const myExam = d => { const st = student(); return !!st && examsFor(st, d).length > 0; };

const STATUS = { "Assigned":"Seat confirmed", "Room assigned":"Room confirmed", "Pending assignment":"Room and seat not announced yet" };
const initials = n => n.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
function nav() {
  const cur = location.hash.replace(/^#\/?/, "");
  const mkA = r => `<a href="#/${r.id}" class="${r.id === cur ? "on" : ""}">${r.ic}${r.name}</a>`;
  $("links").innerHTML = ROUTES.map(mkA).join(""); $("links2").innerHTML = ROUTES2.map(mkA).join("");
}
function statusText() { return myExam(todayISO()) ? "Exam day" : "No exam today"; }
function status() {
  const has = !!student(), live = myExam(todayISO());
  const s = $("statusText"); if (s) { s.textContent = has ? (live ? "You have exams today" : "No exams today") : "—"; }
}
function avatar() {
  const st = student(); $("topAv").textContent = st ? initials(st.name) : "?";
  $("meName").textContent = st ? st.name : ""; $("meSub").textContent = st ? `Grade ${st.grade} · Class ${st.class}` : "";
  $("meClear").parentElement.hidden = !st;
}
$("meClear").onclick = () => choose("");
function route() {
  const id = location.hash.replace(/^#\/?/, ""); nav(); avatar();
  const r = ROUTES.find(x => x.id === id) || (id === "announcements" || id === "reminders" ? { id } : null);
  $("app").innerHTML = ""; $("app").onclick = null;
  if (r && id) { ({ timetable: pageTimetable, makeup: pageMakeup, rooms: pageRooms, announcements: pageAnnouncements, reminders: pageReminders }[id])(); window.scrollTo({ top: 0 }); }
  else { home(); window.scrollTo({ top: 0 }); }
  status(); gateSync();
}

function home() {
  $("app").innerHTML = `
  <div class="ph"><h1>My Examination</h1></div>
  <div class="stats">
    <div class="stat"><div class="l">${IC.clock}Local time</div><div class="v" id="clock">—</div><div class="h" id="clockDate"></div><div class="h">Uzbekistan Local Time (Asia/Tashkent)</div></div>
    <div class="stat"><div class="l">${IC.cal}Examination status</div><div class="v t" id="statusText"></div></div>
    <div class="stat"><div class="l">${IC.flag}<span id="nextLabel">Next exam starts in</span></div><div class="v" id="nextCd">—</div><div class="h" id="nextWhen"></div></div>
  </div>
  <div class="mainrow">
    <section class="panel" id="profile" hidden></section>
    <section class="panel" id="reminders"><div class="p-h"><h2>Semester 1 Examination Reminders</h2></div><div class="rm" id="rem"></div></section>
  </div>`;
  profile(); reminders(); tick(); status();
}

function sIcon() { const b = $("sIcon"); b.classList.toggle("x", !!$("fSearch").value); b.setAttribute("aria-label", $("fSearch").value ? "Clear search" : "Search"); }
function gateInit() {
  const g = $("gate");
  g.innerHTML = `<div class="gate-card">
    <h1>Find your examination</h1>
    <p class="gate-sub">Type your name, or pick it from the list, to see your schedule, room and seat.</p>
    <div class="sbox"><input id="fSearch" type="search" placeholder="Search your name..." autocomplete="off" aria-label="Student Name"><button type="button" class="sicon" id="sIcon" aria-label="Search"><span class="i-s">${IC.search}</span><span class="i-x"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></span></button><ul class="sugg" id="sugg" hidden></ul></div>
    <form class="frow gate-row" autocomplete="off" onsubmit="return false">
      <label>Grade Level<select id="fGrade"></select></label>
      <label>Class<select id="fClass"></select></label>
      <label>Select Student<select id="fStudent"></select><span class="count" id="count"></span></label>
    </form></div>`;
  buildGrades(); buildClasses(); buildStudents();
  $("fGrade").onchange = () => { buildClasses(); buildStudents(); };
  $("fClass").onchange = buildStudents;
  $("fSearch").oninput = () => { buildStudents(); suggest(); sIcon(); };
  $("sIcon").onclick = () => { const i = $("fSearch"); if (i.value) { i.value = ""; buildStudents(); suggest(); sIcon(); } i.focus(); };
  $("fSearch").onfocus = suggest;
  $("fSearch").onkeydown = e => { if (e.key === "Escape") $("sugg").hidden = true; if (e.key === "Enter") { const f = $("sugg").querySelector("li[data-id]"); if (f) choose(f.dataset.id); } };
  $("sugg").onmousedown = e => { const li = e.target.closest("li[data-id]"); if (li) { e.preventDefault(); choose(li.dataset.id); } };
  $("fStudent").onchange = e => choose(e.target.value);
}
function gateSync(instant) {
  const g = $("gate"), want = !sel && location.hash.replace(/^#\/?/, "") === "" ;
  g.classList.toggle("instant", !!instant);
  g.classList.toggle("hide", !want);
  g.inert = !want;
  const root = document.documentElement;
  root.classList.toggle("gate-instant", !!instant);
  root.classList.toggle("gated", want);
  if (want && !instant) setTimeout(() => $("fSearch").focus({ preventScroll: true }), 700);
}
document.addEventListener("click", e => { const s = $("sugg"); if (s && !e.target.closest(".sbox")) s.hidden = true; });
function setDate(v) { date = v; profile(); }
function choose(id) {
  sel = String(id || ""); const st = student();
  st ? localStorage.setItem(KEY, nm(st.name)) : localStorage.removeItem(KEY);
  $("fSearch").value = ""; sIcon(); $("sugg").hidden = true;
  if (st) { $("fGrade").value = st.grade; buildClasses(); $("fClass").value = st.class; }
  else { $("fGrade").value = ""; buildClasses(); }
  buildStudents(); $("fStudent").value = sel; retarget(); profile(); tick(); avatar(); status(); gateSync();
}
function suggest() {
  const q = nm($("fSearch").value), box = $("sugg"); if (!q) { box.hidden = true; return; }
  const list = DB.students.filter(x => nm(x.name).includes(q)).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 6);
  box.innerHTML = list.length ? list.map(x => `<li data-id="${x.id}"><b>${esc(x.name)}</b><small>Grade ${x.grade} · Class ${esc(x.class)}</small><i aria-hidden="true">→</i></li>`).join("") : '<li class="none">No student found with that name.</li>';
  box.hidden = false;
}

function tick() {
  const c = $("clock"); if (!c) return; const n = new Date();
  c.textContent = fmt(n, { hour:"numeric", minute:"2-digit", second:"2-digit", hour12:true });
  $("clockDate").textContent = fmt(n, { weekday:"long", month:"long", day:"numeric", year:"numeric" });
  if (!next) { $("nextLabel").textContent = "Next exam"; $("nextCd").textContent = "None scheduled"; $("nextWhen").textContent = ""; return; }
  const ms = next.s - n, live = ms <= 0, t = Math.abs(ms) / 1000;
  const d = Math.floor(t / 86400), h = Math.floor(t % 86400 / 3600), m = Math.floor(t % 3600 / 60), s = Math.floor(t % 60);
  $("nextLabel").textContent = live ? "Exam in progress" : next.mine ? "Your next exam starts in" : "Next exam session starts in";
  $("nextCd").textContent = live ? "Now" : `${d ? d + "d " : ""}${h}h ${String(m).padStart(2,"0")}m ${String(s).padStart(2,"0")}s`;
  $("nextWhen").textContent = next.label + " · " + next.when;
  if (n > next.f) retarget();
}

function buildGrades() {
  const s = $("fGrade"); s.innerHTML = ""; s.append(new Option("All Grades", ""));
  [...new Set(DB.students.map(x => x.grade))].sort((a, b) => a - b).forEach(g => s.append(new Option("Grade " + g, g)));
}
function buildClasses() {
  const s = $("fClass"), g = $("fGrade").value; s.innerHTML = ""; s.append(new Option("All Classes", ""));
  const m = new Map(); DB.students.filter(x => !g || x.grade == g).forEach(x => m.set(x.class, x.className));
  [...m].sort().forEach(([c, n]) => s.append(new Option(`${c} · ${n}`, c)));
}
function buildStudents() {
  const g = $("fGrade").value, c = $("fClass").value, q = nm($("fSearch").value), s = $("fStudent");
  const list = DB.students.filter(x => (!g || x.grade == g) && (!c || x.class === c) && (!q || nm(x.name).includes(q))).sort((a, b) => a.name.localeCompare(b.name));
  s.innerHTML = ""; s.append(new Option("— Choose your name from the list —", ""));
  list.forEach(x => s.append(new Option(`${x.name} (${x.class})`, x.id)));
  s.value = list.some(x => x.id == sel) ? sel : "";
  $("count").textContent = `${list.length} students match`;
}

function seatMap(code, d, session, mySeat) {
  const cfg = DB.rooms[code]; if (!cfg) return "";
  const occ = new Set(DB.seating.filter(a => a.date === d && a.session === session && a.room === code).map(a => a.seat));
  const cells = cfg.rows.map(r => cfg.cols.map(c => { const id = r + c, me = id === mySeat;
    return `<div class="seat ${me ? "me" : occ.has(id) ? "occ" : ""}">${me ? "You" : id}</div>`; }).join("")).join("");
  return `<div class="smap"><div class="smap-h">${esc(cfg.name)} · ${esc(cfg.type)}${cfg.door ? " · door on the " + cfg.door : ""}</div>
    <div class="seats" style="grid-template-columns:repeat(${cfg.cols.length},1fr)">${cells}</div>
    <div class="inv ${cfg.invigilator || "center"}">Invigilator's table</div>
    <p class="leg"><i class="me"></i>Your seat<i class="occ"></i>Taken by another student<i></i>Empty</p></div>`;
}
function mkItem(m) {
  return `<div class="mk-i"><div class="d"><small>${U(m.date, { month:"short" })}</small>${+m.date.slice(8)}</div><div><b>${esc(m.paper)}</b><p>${esc(m.startLabel)} – ${esc(m.finish)} · Room ${esc(m.room)}${m.reminder ? " · " + esc(m.reminder) : ""}</p></div></div>`;
}
const myMakeups = (st, d) => DB.makeup.filter(m => nm(m.name) === nm(st.name) && (!d || m.date === d));
const dayCount = (st, d) => examsFor(st, d).length + myMakeups(st, d).length;
const countLabel = n => n ? n + (n > 1 ? " exams" : " exam") : "No exam";
function profile() {
  const box = $("profile"), st = student();
  if (!box) return;
  if (!st) { box.hidden = true; return; }
  const exams = examsFor(st, date), mine = myMakeups(st, date);
  const days = examDates.map(d => `<button type="button" class="${d === date ? "on" : ""}" data-d="${d}">${U(d, { weekday:"short", day:"numeric" })}<small>${countLabel(dayCount(st, d))}</small></button>`).join("");
  box.hidden = false;
  box.innerHTML = `<div class="pr-h"><div class="av lg">${esc(initials(st.name))}</div><div class="grow"><h3>${esc(st.name)}</h3><p>Grade ${st.grade} · Class ${esc(st.class)} ${esc(st.className)}</p>
      ${(st.subjects || []).length ? `<div class="tags">${st.subjects.map(s => `<span class="tg">${esc(s)}</span>`).join("")}</div>` : ""}</div><button class="ghost" id="forget" type="button">Not you? Clear</button></div>
    <p class="cap">Pick a day — the line under each date is how many exams you have</p>
    <div class="seg" id="days">${days}</div>
    <h3 class="dt">${dLong(date)}</h3>
    ${exams.length ? exams.map(x => `<article class="ex"><div>
        <div class="tm"><b>${T(x.start)}</b><span>${x.end ? `to ${T(x.end)} · ${dur(x.duration)}` : ""}</span></div>
        <h4>${esc(x.subject)}</h4><p class="pp">${esc(x.paper)}</p>
        <div class="tags"><span class="tg">${esc(x.session)}</span>${x.retake ? '<span class="tg warn">Retake exam</span>' : ""}${STATUS[x.status] ? `<span class="tg ${x.status === "Assigned" ? "ok" : ""}">${STATUS[x.status]}</span>` : ""}</div>
        <dl class="kv nospace"><div><dt>Room</dt><dd>${esc(x.special ? x.venue : x.code ? x.code : x.venue)}</dd></div><div><dt>Seat</dt><dd>${x.special ? "No individual seat" : esc(x.seat)}</dd></div><div><dt>Be in your seat by</dt><dd>${T(x.start - 15)}</dd></div></dl>
        ${x.special ? '<p class="note-s">Individual seat assignment is not applicable. Follow the instructions of your subject teacher or invigilator.</p>' : ""}
      </div>${x.code ? seatMap(x.code, date, x.session, x.seat) : ""}</article>`).join("")
      : '<div class="empty">You have no examination on this date.</div>'}
    ${mine.length ? `<h3 class="sub-h">Your make-up examinations</h3>${mine.map(mkItem).join("")}` : ""}`;
  $("days").onclick = e => { const b = e.target.closest("button[data-d]"); if (b) setDate(b.dataset.d); };
  $("forget").onclick = () => { choose(""); };
}

const LABEL = { urgent:"Urgent", warning:"Notice", info:"Update", makeup:"Make-up" }, RANK = { urgent:0, warning:1, info:2, makeup:3 };
function retakeRows() {
  return site.retakes.map(r => { const e = DB.timetable.find(x => x.date === r.date && x.grade === 10 && /physics/i.test(x.subject));
    return e ? { ...r, session: e.session, start: T(e.start), finish: T(e.end), duration: dur(e.duration) } : r; });
}
function table() {
  return `<ul class="rt">` + retakeRows().map(r => `<li><b>${esc(r.day)}</b><span>${esc(r.subject)}</span><em>${esc(r.session)} · ${esc(r.start)} – ${esc(r.finish)} · ${esc(r.duration)}</em></li>`).join("") + "</ul>";
}
function notices() {
  const box = $("notices"); box.innerHTML = "";
  const nc = innerWidth > 1100 ? 3 : innerWidth > 700 ? 2 : 1, cols = Array.from({ length: nc }, () => { const c = document.createElement("div"); c.className = "ncol"; box.append(c); return c; });
  const made = [];
  [...site.notices].sort((a, b) => RANK[a.level] - RANK[b.level] || b.posted.localeCompare(a.posted)).forEach((n, i) => {
    const d = document.createElement("details"); d.className = "nt"; d.dataset.level = n.level; d.open = false;
    d.innerHTML = `<summary><span class="lv">${LABEL[n.level]}</span><span class="chev"></span><h3>${esc(n.title)}</h3><p class="pv">${esc(n.body)}</p><time>Posted ${U(n.posted, { month:"short", day:"numeric" })}</time></summary><div class="nb"><p>${esc(n.body)}</p>${n.table ? table() : ""}${n.list ? `<ul>${n.list.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${n.after ? `<p>${esc(n.after)}</p>` : ""}${n.button ? `<a class="btn" href="#/${n.button.tab}">${esc(n.button.label)}</a>` : ""}</div>`;
    cols[i % nc].append(d); made.push(d);
  });
  accordion(made, false);
}
function pageAnnouncements() {
  $("app").innerHTML = pageHead("Announcements", "Most urgent and newest first") + `<section class="panel"><div class="p-h"><p>Tap an announcement to read it in full.</p></div><div class="nts grid" id="notices"></div></section>`;
  notices();
}
function accordion(all, single) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const run = (d, to) => {
    d.anim && d.anim.cancel();
    const sm = d.querySelector("summary").offsetHeight;
    if (to) { d.open = true; d.classList.add("open"); } else d.classList.remove("open");
    if (reduce) { d.open = to; return; }
    const full = d.scrollHeight, from = to ? sm : d.offsetHeight, end = to ? full : sm;
    const an = d.anim = d.animate({ height: [from + "px", end + "px"] }, { duration: 380, easing: "cubic-bezier(.22,1,.36,1)" });
    an.onfinish = () => { if (d.anim === an) { d.anim = null; d.open = to; } };
  };
  all.forEach(d => {
    if (d.open) d.classList.add("open");
    d.querySelector("summary").addEventListener("click", e => {
      e.preventDefault();
      const to = !d.classList.contains("open");
      if (to && single) all.forEach(o => { if (o !== d && o.classList.contains("open")) run(o, false); });
      run(d, to);
    });
  });
}
function pageReminders() {
  $("app").innerHTML = pageHead("Exam reminders", "Read before you sit your examination") + `<section class="panel remp"><div class="rm" id="rem"></div></section>`;
  reminders();
}
function reminders() {
  const R = DB.reminders, blk = (t, l, c) => `<details class="${c}"><summary>${t}<span class="chev"></span></summary><ol>${l.map(x => `<li>${esc(x.replace(/^\d+\.\s*/, ""))}</li>`).join("")}</ol></details>`;
  $("rem").innerHTML = blk("Before the exam", R.before, "b") + blk("During the exam", R.during, "d") + blk("When you finish", R.finish, "f");
  const all = [...$("rem").querySelectorAll("details")];
  if (all[0]) all[0].open = true;
  accordion(all, true);
}

const seg = (items, cur, key) => `<div class="seg">${items.map(([v, l]) => `<button class="${v == cur ? "on" : ""}" data-${key}="${v}" type="button">${l}</button>`).join("")}</div>`;
const pageHead = (t, sub) => `<div class="ph"><p class="eyebrow">${esc(sub)}</p><h1>${t}</h1></div>`;
function pageTimetable() {
  const st = student(), sub = "First Semester Exam Timetable 2026";
  if (!st) { $("app").innerHTML = pageHead("Examination Timetable", sub) + `<section class="panel"><div class="empty">Choose your name first to see your timetable.<br><br><a class="btn-s" href="#/">Choose your name</a></div></section>`; return; }
  const dates = examDates;
  if (!dates.includes(tt.date)) tt.date = dates.includes(date) ? date : dates[0];
  const rows = examsFor(st, tt.date).sort((a, b) => a.start - b.start);
  const rev = tt.date === "2026-12-16" || tt.date === "2026-12-18";
  const days = dates.map(d => [d, `${U(d, { weekday:"short", day:"numeric" })}<small>${countLabel(dayCount(st, d))}</small>`]);
  const mk = myMakeups(st, tt.date);
  $("app").innerHTML = pageHead("Examination Timetable", sub) + `<div class="pn"><section class="panel">
    <div class="p-h"><h2>${dLong(tt.date)}</h2><p>${esc(st.name)} · Class ${esc(st.class)}${tt.date === todayISO() ? " · Today" : ""}${rev ? " · This day's timetable has been revised — do not rely on older copies." : ""}</p></div>
    <div class="ctl">${seg(days, tt.date, "d")}</div>
    ${rows.length || mk.length ? `<table class="tbl" style="margin-top:14px"><thead><tr><th>Time</th><th>Subject</th><th>Paper</th><th>Duration</th><th>Room</th><th>Seat</th></tr></thead><tbody>${rows.map(e => `<tr><td data-l="Time" class="s">${T(e.start)}${e.end ? " – " + T(e.end) : ""}</td><td data-l="Subject">${esc(e.subject)}${e.retake ? ' <span class="tg warn">Retake</span>' : ""}</td><td data-l="Paper" class="m">${esc(e.paper)}</td><td data-l="Duration">${e.duration ? dur(e.duration) : "—"}</td><td data-l="Room">${esc(e.venue)}</td><td data-l="Seat">${esc(e.seat)}</td></tr>`).join("")}${mk.map(m => `<tr><td data-l="Time" class="s">${esc(m.startLabel)} – ${esc(m.finish)}</td><td data-l="Subject">${esc(m.paper)} <span class="tg">Make-up</span></td><td data-l="Paper" class="m">Make-up</td><td data-l="Duration">—</td><td data-l="Room">Room ${esc(m.room)}</td><td data-l="Seat">—</td></tr>`).join("")}</tbody></table>` : '<div class="empty" style="margin-top:14px">You have no examination on this date.</div>'}</section></div>`;
  $("app").onclick = e => { const d = e.target.closest("button[data-d]"); if (d) { tt.date = d.dataset.d; pageTimetable(); } };
}
function pageMakeup() {
  const st = student();
  if (!st) {
    $("app").innerHTML = pageHead("Make-Up Examinations", "14–18 December 2026 · Room 204") + `<section class="panel"><div class="empty">Choose your name first to see your make-up papers.<br><br><a class="btn-s" href="#/">Choose your name</a></div></section>`;
    return;
  }
  const all = DB.makeup.filter(m => nm(m.name) === nm(st.name)).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const dates = [...new Set(all.map(m => m.date))];
  if (mk.date !== "all" && !dates.includes(mk.date)) mk.date = "all";
  const list = all.filter(m => mk.date === "all" || m.date === mk.date);
  $("app").innerHTML = pageHead("Make-Up Examinations", "14–18 December 2026 · Room 204") + `<section class="panel">
    <div class="p-h"><h2>Your make-up papers</h2><p>${esc(st.name)} · Class ${esc(st.class)}. Sit every paper listed for you and arrive at least 15 minutes before the start time.</p></div>
    ${dates.length > 1 ? `<div class="ctl">${seg([["all", "All days"], ...dates.map(d => [d, U(d, { weekday:"short", day:"numeric" })])], mk.date, "d")}</div>` : ""}
    ${list.length ? `<table class="tbl" style="margin-top:8px"><thead><tr><th>Date</th><th>Time</th><th>Paper</th><th>Room</th><th>Note</th></tr></thead><tbody>${list.map(m => `<tr><td data-l="Date" class="s">${dLabel(m.date).replace(/, \d{4}$/, "")}</td><td data-l="Time">${esc(m.startLabel)} – ${esc(m.finish)}</td><td data-l="Paper">${esc(m.paper)}</td><td data-l="Room">${esc(m.room)}</td><td data-l="Note" class="m">${esc(m.reminder || "—")}</td></tr>`).join("")}</tbody></table>` : '<div class="empty" style="margin-top:12px">You have no make-up examinations.</div>'}</section>`;
  $("app").onclick = e => { const d = e.target.closest("button[data-d]"); if (d) { mk.date = d.dataset.d; pageMakeup(); } };
}
function pageRooms() {
  const dates = [...new Set(DB.seating.map(a => a.date))].sort();
  if (!dates.includes(rm.date)) rm.date = dates.includes(date) ? date : dates[0];
  const sess = [...new Set(DB.seating.filter(a => a.date === rm.date).map(a => a.session))].sort();
  if (!sess.includes(rm.session)) rm.session = sess[0] || "";
  const rooms = [...new Set(DB.seating.filter(a => a.date === rm.date && a.session === rm.session && DB.rooms[a.room]).map(a => a.room))].sort();
  if (!rooms.includes(rm.room)) rm.room = rooms[0] || "";
  const cfg = DB.rooms[rm.room], st = student();
  const A = new Map(DB.seating.filter(a => a.date === rm.date && a.session === rm.session && a.room === rm.room).map(a => [a.seat, a]));
  const spec = DB.seating.filter(a => a.date === rm.date && a.session === rm.session && a.room === "SPECIAL").length;
  $("app").innerHTML = pageHead("Room & Seating Plans", "Your room and seat may change between sessions") + `<section class="panel">
    <div class="p-h"><h2>Official seating plan</h2><p>Always check the day before each exam. Plans are also posted on the dormitory doors.</p></div>
    <div class="ctl">${seg(dates.map(d => [d, U(d, { weekday:"short", day:"numeric" })]), rm.date, "d")}
    <label>Session<select id="rms">${sess.map(s => `<option ${s === rm.session ? "selected" : ""}>${s}</option>`).join("")}</select></label>
    <label>Room<select id="rmr">${rooms.map(r => `<option value="${r}" ${r === rm.room ? "selected" : ""}>Room ${r}${DB.rooms[r] && DB.rooms[r].type !== "Classroom" ? " · " + DB.rooms[r].type : ""}</option>`).join("")}</select></label></div>
    ${cfg ? `<h3 style="margin-top:22px;font-size:20px">${esc(cfg.name)} <span style="font-weight:500;color:var(--muted);font-size:14px">${esc(cfg.type)}${cfg.door ? " · door on the " + cfg.door : ""}</span></h3>
      <div class="bar"><i style="left:${Math.min(100, A.size / cfg.capacity * 100)}%"></i></div><p class="cnt" style="margin:0 0 14px">${A.size} of ${cfg.capacity} seats assigned this session</p>
      <div class="plan" style="grid-template-columns:repeat(${cfg.cols.length},minmax(0,1fr))">${cfg.rows.map(r => cfg.cols.map(c => { const a = A.get(r + c), me = a && st && nm(a.name) === nm(st.name);
        return `<div class="ps ${a ? "" : "vac"} ${me ? "me" : ""}"><small>${r}${c}</small>${a ? `<b>${esc(a.name)}</b><span>Grade ${a.grade} · ${esc(a.class)}</span>` : "<span>Empty seat</span>"}</div>`; }).join("")).join("")}</div>
      <div class="inv ${cfg.invigilator || "center"}" style="background:var(--soft);margin-top:12px;margin-bottom:0">Invigilator's table</div>
`
      : '<div class="empty" style="margin-top:16px">No rooms are in use for this session.</div>'}
    ${spec ? `<p class="cnt" style="margin-top:16px">${spec} students this session sit in special venues (Room 104, Indoor Gymnasium or Room 110) and have no individual seat.</p>` : ""}</section>`;
  $("app").onclick = e => { const d = e.target.closest("button[data-d]"); if (d) { rm.date = d.dataset.d; pageRooms(); } };
  $("rms").onchange = e => { rm.session = e.target.value; pageRooms(); }; $("rmr").onchange = e => { rm.room = e.target.value; pageRooms(); };
}

function fail(e) {
  console.error(e);
  $("app").innerHTML = `<section class="panel"><h2>Could not load the exam data</h2><p class="cnt">Open this site through a web server (for example <code>python3 -m http.server</code> inside the site folder), not by double-clicking index.html.</p><p class="cnt"><b>Details:</b> ${esc(e && e.message || e)}</p></section>`;
}
window.addEventListener("hashchange", () => DB && route());
setInterval(tick, 1000); setInterval(() => DB && status(), 60000);
load().catch(fail);

(() => { const root = document.documentElement; let t = 0;
  const f = () => { t = 0; root.style.setProperty("--fade", Math.min(1, Math.max(0, scrollY / 160)).toFixed(3)); };
  addEventListener("scroll", () => { if (!t) t = requestAnimationFrame(f); }, { passive: true }); f(); })();

new MutationObserver(() => document.querySelectorAll(".seg").forEach(s => {
  const b = s.querySelector(".on");
  if (b && (b.offsetLeft < s.scrollLeft || b.offsetLeft + b.offsetWidth > s.scrollLeft + s.clientWidth)) s.scrollLeft = b.offsetLeft - (s.clientWidth - b.offsetWidth) / 2;
})).observe($("app"), { childList: true, subtree: true });
