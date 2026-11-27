// Shared sample figures and small SVG chart helpers for the mockups.
// The figures hang together: the funnel, the tiles and the board use the same numbers.
// "Today" is 27 Nov 2026.

const MOCK = {
  today: "27 Nov 2026",
  months: ["Dec 25", "Jan 26", "Feb 26", "Mar 26", "Apr 26", "May 26", "Jun 26", "Jul 26", "Aug 26", "Sep 26", "Oct 26", "Nov 26"],
  revenueWonK: [62, 48, 85, 71, 94, 58, 103, 88, 76, 112, 97, 84], // sums to 978
  wonCount: [3, 2, 4, 3, 4, 3, 5, 4, 3, 5, 4, 3], // 43
  lostCount: [2, 3, 1, 2, 2, 3, 2, 1, 3, 2, 2, 2], // 25
  stages: [
    { key: "new", name: "New", prob: 10, count: 16, valueK: 412, color: "#118AB2" },
    { key: "qualified", name: "Qualified", prob: 25, count: 15, valueK: 486, color: "#FFC145" },
    { key: "proposal", name: "Proposal", prob: 50, count: 13, valueK: 538, color: "#F78C6B" },
    { key: "negotiation", name: "Negotiation", prob: 75, count: 11, valueK: 467, color: "#073B4C" },
    { key: "won", name: "Won", prob: 100, count: 43, valueK: 978, color: "#06D6A0" },
    { key: "lost", name: "Lost", prob: 0, count: 25, valueK: 512, color: "#8AA1A8" },
  ],
  // Cumulative value reaching each stage: open deals at or past it, plus won in the last 12 months.
  funnelK: [2881, 2469, 1983, 1445, 978],
  followUps: [
    { overdue: 6, text: "Send revised proposal with volume pricing", record: "Halvorsen Freight · Fleet telematics", type: "email" },
    { overdue: 3, text: "Call back about the security questionnaire", record: "Ana Ruiz · Brightwell Clinics", type: "call" },
    { overdue: 1, text: "Chase signed order form", record: "Copperleaf Retail · POS rollout", type: "email" },
    { due: "Today", text: "Prepare demo for the operations team", record: "Marlow & Finch · Warehouse analytics", type: "note" },
    { due: "Mon 30 Nov", text: "Check in after the pilot ends", record: "Kenji Watanabe · Tidewater Logistics", type: "call" },
    { due: "Wed 2 Dec", text: "Confirm budget sign-off date", record: "Northwind Ltd · Annual renewal", type: "call" },
    { due: "Thu 3 Dec", text: "Send case study from Orchard Health", record: "Priya Nair · Lumen Software", type: "email" },
  ],
  recent: [
    { kind: "stage", text: "Moved from Proposal to Negotiation", record: "Copperleaf Retail · POS rollout", when: "Today, 10:42" },
    { kind: "call", text: "Discussed rollout timeline with IT lead", record: "Ana Ruiz", when: "Today, 09:15" },
    { kind: "stage", text: "Moved from Negotiation to Won", record: "Orchard Health · Patient portal", when: "Yesterday" },
    { kind: "email", text: "Sent pricing for 250 seats", record: "Lumen Software · Team plan", when: "Yesterday" },
    { kind: "note", text: "Procurement wants net-60 terms", record: "Halvorsen Freight", when: "25 Nov" },
    { kind: "stage", text: "Moved from New to Qualified", record: "Pinecrest Hotels · Guest wifi", when: "25 Nov" },
    { kind: "call", text: "Intro call, interested in Q1 start", record: "Tomas Lindqvist", when: "24 Nov" },
    { kind: "stage", text: "Moved from Proposal to Lost", record: "Granite Bank · Branch kiosks", when: "23 Nov" },
  ],
  // A few cards per column, in board order. late = open and past its close date.
  cards: {
    new: [
      { name: "Guest wifi upgrade", org: "Pinecrest Hotels", value: 18500, close: "12 Feb", who: "SM" },
      { name: "Clinic scheduling", org: "Brightwell Clinics", value: 42000, close: "20 Jan", who: "AR" },
      { name: "Store analytics pilot", org: "Copperleaf Retail", value: 9800, close: "5 Mar", who: "JB" },
      { name: "Data platform review", org: "Granite Bank", value: 64000, close: "28 Feb", who: "LO" },
      { name: "Driver app", org: "Tidewater Logistics", value: 27500, close: "18 Feb", who: "KW" },
    ],
    qualified: [
      { name: "Team plan, 250 seats", org: "Lumen Software", value: 56000, close: "15 Jan", who: "PN" },
      { name: "Line monitoring", org: "Ironvale Manufacturing", value: 88000, close: "22 Nov", who: "RD", late: true },
      { name: "Loyalty integration", org: "Copperleaf Retail", value: 23000, close: "30 Jan", who: "JB" },
      { name: "Booking engine", org: "Pinecrest Hotels", value: 31500, close: "10 Feb", who: "SM" },
    ],
    proposal: [
      { name: "Fleet telematics", org: "Halvorsen Freight", value: 124000, close: "18 Dec", who: "EH" },
      { name: "Warehouse analytics", org: "Marlow & Finch", value: 47500, close: "8 Jan", who: "CF" },
      { name: "Branch kiosks, phase 2", org: "Granite Bank", value: 72000, close: "14 Nov", who: "LO", late: true },
      { name: "Patient intake forms", org: "Orchard Health", value: 19000, close: "22 Dec", who: "MO" },
    ],
    negotiation: [
      { name: "POS rollout", org: "Copperleaf Retail", value: 98000, close: "11 Dec", who: "JB" },
      { name: "Annual renewal", org: "Northwind Ltd", value: 36000, close: "4 Dec", who: "TL" },
      { name: "Supplier portal", org: "Ironvale Manufacturing", value: 54500, close: "19 Nov", who: "RD", late: true },
      { name: "Route optimisation", org: "Tidewater Logistics", value: 61000, close: "16 Dec", who: "KW" },
    ],
    won: [
      { name: "Patient portal", org: "Orchard Health", value: 82000, close: "26 Nov", who: "MO" },
      { name: "Onboarding package", org: "Lumen Software", value: 14500, close: "19 Nov", who: "PN" },
      { name: "Cold-chain sensors", org: "Halvorsen Freight", value: 67000, close: "6 Nov", who: "EH" },
    ],
    lost: [
      { name: "Branch kiosks", org: "Granite Bank", value: 58000, close: "23 Nov", who: "LO" },
      { name: "Event ticketing", org: "Pinecrest Hotels", value: 12000, close: "2 Nov", who: "SM" },
    ],
  },
};

const fmt = {
  k(v) { return v >= 1000 ? `US$${(v / 1000).toFixed(2).replace(/0$/, "")}M` : `US$${v}K`; },
  usd(v) { return `US$${v.toLocaleString("en-US")}`; },
  short(v) { return v >= 1000000 ? `US$${(v / 1e6).toFixed(1)}M` : `US$${(v / 1000).toFixed(v % 1000 ? 1 : 0)}K`; },
};

// Line chart of monthly values. opts: width, height, color, fill, ink, muted, grid
function lineChart(values, labels, o) {
  const W = o.width, H = o.height, pl = 62, pr = 26, pt = 14, pb = 28;
  const step = Math.ceil(Math.max(...values) / 4 / 10) * 10, max = step * 4;
  const x = i => pl + (i * (W - pl - pr)) / (values.length - 1);
  const y = v => pt + (1 - v / max) * (H - pt - pb);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${o.label || "Line chart"}">`;
  for (let g = 0; g <= 4; g++) {
    const v = step * g, yy = y(v);
    s += `<line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" stroke="${o.grid}" stroke-width="1"/>`;
    s += `<text x="${pl - 8}" y="${yy + 4}" text-anchor="end" class="axis">${g ? "US$" + v + "K" : "0"}</text>`;
  }
  labels.forEach((l, i) => { if (i % (o.every || 1) === 0 || i === labels.length - 1) s += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="axis">${l}</text>`; });
  if (o.fill) s += `<path d="M${pts[0]} L${pts.join(" L")} L${x(values.length - 1)},${y(0)} L${x(0)},${y(0)} Z" fill="${o.fill}"/>`;
  s += `<polyline points="${pts.join(" ")}" fill="none" stroke="${o.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  const li = values.length - 1;
  s += `<circle cx="${x(li)}" cy="${y(values[li])}" r="4.5" fill="${o.dot || o.color}" stroke="#fff" stroke-width="2"/>`;
  return s + `</svg>`;
}

// Grouped bars: series = [{values, color, name}]
function barChart(series, labels, o) {
  const W = o.width, H = o.height, pl = 30, pr = 8, pt = 10, pb = 28;
  const max = Math.ceil(Math.max(...series.flatMap(s => s.values)) / 2) * 2;
  const n = labels.length, band = (W - pl - pr) / n, bw = Math.min(o.barWidth || 9, (band - 6) / series.length);
  const y = v => pt + (1 - v / max) * (H - pt - pb);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${o.label || "Bar chart"}">`;
  for (let g = 0; g <= max; g += max / 2) {
    s += `<line x1="${pl}" x2="${W - pr}" y1="${y(g)}" y2="${y(g)}" stroke="${o.grid}"/>`;
    s += `<text x="${pl - 8}" y="${y(g) + 4}" text-anchor="end" class="axis">${g}</text>`;
  }
  labels.forEach((l, i) => {
    const cx = pl + band * i + band / 2, start = cx - (bw * series.length + 2 * (series.length - 1)) / 2;
    series.forEach((se, j) => {
      const v = se.values[i], top = y(v);
      s += `<rect x="${start + j * (bw + 2)}" y="${top}" width="${bw}" height="${y(0) - top}" rx="2.5" fill="${se.color}"/>`;
    });
    if (i % (o.every || 1) === 0 || i === n - 1) s += `<text x="${cx}" y="${H - 8}" text-anchor="middle" class="axis">${l.split(" ")[0]}</text>`;
  });
  return s + `</svg>`;
}

// Fill helpers
function $(sel) { return document.querySelector(sel); }
function initials(n) { return n; }
function icon(kind) {
  const p = {
    call: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    stage: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    org: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M8 7h4M8 11h4M8 15h4M3 21h18"/>',
    contacts: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M17 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>',
    deals: '<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    pipeline: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
    check: '<path d="m5 12 5 5L20 7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
  }[kind];
  return `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}
