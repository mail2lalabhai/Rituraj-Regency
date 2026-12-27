/* ===== CONFIG – edit these lines ===== */
const SHEET_ID = '1kxkmBtF8P0JKE-ctl1lATdnSwieqT5xsckPjWfXKfW0';
const REQUIRE_PIN = true;      // flats without a PIN row in the "Access" tab are blocked
const EXCLUDED_FLATS = ['211', '503'];   // omitted from the home-page pending summary and all-flats monthly report
const isExcludedFlat = flat => EXCLUDED_FLATS.includes(String(flat));
const MAX_COLS = 'CZ', MAX_ROWS = 150;
/* ========================================= */

/* SECURITY NOTE: The API key is now injected during deployment via GitHub Actions secrets.
 * Set RR_MAIN_SHEETS_API_KEY in repository secrets → Actions secrets
 * The workflow will inject the key during the build/deploy process.
 * If building manually, replace this placeholder with your actual API key.
 */
const API_KEY = 'AIzaSyDoz4N54mx1SU7m0TZHsbxlzF5YkgNhA9c'; // Will be replaced by GitHub Actions workflow
const USE_PROXY = false;  // Set to false for faster direct API access

/* API URL for direct access */
const API = 'https://sheets.googleapis.com/v4/spreadsheets/' + SHEET_ID;

/* Expenses tab: items whose text contains any of these words get a "special" tag (still counted in totals) */
const EXP_SPECIAL = ['tank 2','tanki','tank cover','tenk cover','tenk repair','lift drive','lift painting','nagar nigam','boring','old tank'];
/* Category summary: first matching pattern wins; unmatched items go to "Other" */
const EXP_CATS = [
  ['Water tanker', /tenk[ae]r|tanker/i],
  ['Guard salary', /guard|gaurd/i],
  ['Electricity', /elec|bijli|mpbeb|light|bulb|charging/i],
  ['Garbage (kachra)', /kachra|kachara|nagar nigam/i],
  ['Lift', /lift/i],
  ['Water tank & plumbing', /tank|tenk|plumb|boring|pipe|moter|motor|water bell|dvc/i],
  ['Cleaning', /clean|safai|chamber|duct|jhadu|pocha|finayel|acid/i],
  ['Repairs & other works', /repair|work/i]
];
/* ========================================= */

const MON = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const MONFULL = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const EXPENSE_LOG_TAB = 'Expense Log';
const EXPENSE_LOG_HEADERS = ['Submission ID', 'Recorded At (IST)', 'Expense Date', 'Year', 'Month', 'Paid By', 'Manager Email', 'Paid to/for', 'Mode', 'Amount', 'Comments', 'Annual Cell'];
const PORTAL_SETTINGS_TAB = 'Portal Settings';
const $ = id => document.getElementById(id);
const app = $('app');
const waIcon = '<svg class="wa-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z"/><path fill="#fff" d="M16.4 13.6c-.2-.1-1.2-.6-1.4-.7s-.3-.1-.5.1l-.7.8c-.1.2-.3.2-.5.1-.2-.1-.9-.3-1.7-1-.6-.5-1-1.1-1.1-1.3-.1-.2 0-.3.1-.4l.3-.3c.1-.1.1-.2.2-.4.1-.1 0-.3 0-.4-.1-.1-.5-1.2-.7-1.6-.2-.4-.4-.3-.5-.3h-.4c-.1 0-.4.1-.6.3-.2.2-.8.8-.8 1.8s.8 2.1.9 2.2c.1.1 1.5 2.3 3.7 3.2.5.2.9.4 1.2.5.5.1 1 .1 1.3.1.4-.1 1.2-.5 1.4-1 .2-.5.2-.9.1-1-.1-.1-.2-.2-.4-.3z"/></svg>';
const waContent = label => `${waIcon}<span>${esc(label)}</span>`;
const setWaContent = (button, label) => { button.classList.add('wa-button'); button.innerHTML = waContent(label); };
const navIcons = {
  maint: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V4h16v17M9 8h2m2 0h2m-8 4h2m4 0h2m-8 4h2m4 0h2M10 21v-4h4v4"/></svg>',
  exp: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6m-6 4h6m-6 4h2"/></svg>',
  manager: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/></svg>'
};
function setNav(active) {
  const nav = $('nav');
  if (!nav) return;
  nav.innerHTML = `<a href="index.html" ${active === 'maint' ? 'aria-current="page"' : ''}>${navIcons.maint}<span>Maintenance</span></a><a href="expenses.html" ${active === 'exp' ? 'aria-current="page"' : ''}>${navIcons.exp}<span>Expenses</span></a><a href="manager.html" ${active === 'manager' ? 'aria-current="page"' : ''}>${navIcons.manager}<span>Manager</span></a>`;
}
const inr = n => '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num = v => { if (typeof v === 'number') return v; const n = parseFloat(String(v ?? '').replace(/[₹,\s]/g, '')); return isNaN(n) ? 0 : n; };
const norm = v => String(v ?? '').toLowerCase().replace(/[\s.]/g, '');
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const hashPin = (flat, pin) => sha('rr|' + flat + '|' + pin);

const state = { years: {}, access: {}, accessOk: false, sel: null, exp: {}, expSel: null, monthlyBalanceVisible: false, monthlyBalanceError: '' };

/* API call cache */
const apiCache = new Map();
async function api(path) {
  // Return cached result if available
  const cacheKey = path;
  if (apiCache.has(cacheKey)) return apiCache.get(cacheKey);

  // Direct API key access (API key injected via GitHub Actions secrets)
  const r = await fetch(API + path + (path.includes('?') ? '&' : '?') + 'key=' + API_KEY);
  if (!r.ok) throw new Error('Google Sheets returned ' + r.status + '. Check the sheet ID, API key and that the sheet is shared as "Anyone with the link – Viewer".');
  const result = r.json();
  apiCache.set(cacheKey, result);
  return result;
}

/* Parse one year sheet by reading its header labels, not fixed column numbers. */
function parseYear(title, rows) {
  const h = rows.findIndex(r => norm(r[1]) === 'name');
  if (h < 0) return parseNamedYear(title, rows);
  const hdr = rows[h], grp = rows[h + 1] || [], sub = rows[h + 2] || [];
  const starts = [];
  hdr.forEach((v, c) => { const m = MON.indexOf(norm(v).slice(0, 3)); if (m >= 0 && /^[a-z]+$/.test(norm(v))) starts.push({ c, m }); });
  const dueCol = hdr.findIndex(v => norm(v) === 'totaldue');
  const blocks = [];
  starts.forEach((s, i) => {
    if (/water/i.test(grp[s.c] || '')) return;           // water blocks are empty in the sheet; skipped
    const end = i + 1 < starts.length ? starts[i + 1].c : (dueCol > 0 ? dueCol : sub.length + 4);
    const b = { m: s.m, start: s.c, end };
    for (let c = s.c; c < end; c++) {
      const l = norm(sub[c]), g = norm(grp[c]);
      if (l === 'olddue') b.old = c; else if (l === 'old+current') b.oc = c;
      else if (l === 'received') b.rec = c; else if (l === 'tenk') b.tank = c;
      if (g === 'comments') b.com = c;
    }
    if (b.oc !== undefined && b.rec !== undefined) blocks.push(b);
  });
  const flats = {}; let totalRow = null;
  for (let ri = h + 3; ri < rows.length; ri++) {
    const r = rows[ri];
    const flat = String(r[2] ?? '').trim();
    if (norm(r[1]) === 'total') { totalRow = r; break; }
    if (!flat) continue;
    const months = blocks.map(b => {
      const old = num(r[b.old]), oc = num(r[b.oc]);
      const rec = num(r[b.rec]), tank = b.tank !== undefined ? num(r[b.tank]) : 0;
      return { m: b.m, old, billed: oc - old, rec, tank, bal: oc - rec - tank, comment: String(r[b.com] ?? '').trim(), rc: b.rec, cc: b.com };
    });
    months.forEach((x, i) => { const n = months[i + 1]; if (n && Math.abs(n.old - x.bal) > 0.5) n.mismatch = x.bal; });
    const last = [...months].reverse().find(x => x.billed || x.rec || x.tank);
    flats[flat] = { row: ri, name: String(r[1] ?? '').trim(), months, due: dueCol > 0 && r[dueCol] !== undefined ? num(r[dueCol]) : (last ? last.bal : 0) };
  }
  const received = totalRow ? Object.fromEntries(blocks.map(b =>
    [b.m, num(totalRow[b.rec]) + (b.tank === undefined ? 0 : num(totalRow[b.tank]))])) : null;
  const cashRow = rows.find(r => norm(r[1]) === 'cashinhand');
  const cashInHand = cashRow ? Object.fromEntries(blocks.flatMap(b => {
    const value = cashRow.slice(b.start, b.end).find(v => v !== undefined && String(v).trim() !== '');
    return value === undefined || String(value).trim() === '' ? [] : [[b.m, num(value)]];
  })) : null;
  return { year: Number(title), tab: title, flats, received, cashInHand };
}

function parseNamedYear(title, rows) {
  const headerRow = rows.findIndex(row => norm(row[2]) === 'flatno' && /name$/.test(norm(row[1])));
  if (headerRow < 0) return null;
  const headers = rows[headerRow], fullMonths = MONFULL.map(norm), starts = [];
  headers.forEach((value, col) => {
    const label = norm(value);
    const month = fullMonths.findIndex(name => label.startsWith(name) && label.endsWith('olddue'));
    if (month >= 0 && /water|maint/.test(label)) starts.push({ col, month, kind: /water/.test(label) ? 'water' : 'maintenance' });
  });
  if (!starts.length) return null;
  const dueCol = headers.findIndex(value => norm(value) === 'totaldue');
  const blocks = starts.map((start, index) => {
    const end = index + 1 < starts.length ? starts[index + 1].col : (dueCol > 0 ? dueCol : headers.length);
    const block = { ...start, end };
    for (let col = start.col; col < end; col++) {
      const label = norm(headers[col]);
      if (label.endsWith('olddue')) block.old = col;
      else if (label === 'old+current') block.oc = col;
      else if (label === 'tenk') block.tank = col;
      else if (label === 'received') block.rec = col;
      else if (label === 'comments') block.com = col;
    }
    return block;
  }).filter(block => block.oc !== undefined && block.rec !== undefined);
  if (!blocks.length) return null;
  const cashRow = rows.find(row => norm(row[1]) === 'cashinhand');
  const flats = {};
  for (let rowIndex = headerRow + 1; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex], flat = String(row[2] ?? '').trim();
    if (!flat) continue;
    const months = MON.map((_, month) => {
      const group = blocks.filter(block => block.month === month);
      const maintenance = group.filter(block => block.kind === 'maintenance');
      const editable = maintenance[maintenance.length - 1] || group[group.length - 1];
      const sum = key => group.reduce((total, block) => total + num(row[block[key]]), 0);
      const old = sum('old'), oc = sum('oc'), rec = sum('rec');
      const tank = sum('tank'), comment = group.map(block => String(row[block.com] ?? '').trim()).filter(Boolean).join(' | ');
      const result = {
        m: month, old, billed: oc - old, rec, tank, bal: oc - rec - tank, comment,
        editBilled: editable ? num(row[editable.oc]) - num(row[editable.old]) : 0,
        editRec: editable ? num(row[editable.rec]) : 0,
        rc: editable && editable.rec, cc: editable && editable.com
      };
      return result;
    });
    months.forEach((month, index) => {
      const previous = months[index - 1];
      if (previous && Math.abs(month.old - previous.bal) > 0.5) month.mismatch = previous.bal;
    });
    const last = [...months].reverse().find(month => month.billed || month.rec || month.tank);
    flats[flat] = {
      row: rowIndex, name: String(row[1] ?? '').trim(), months,
      due: dueCol > 0 && row[dueCol] !== undefined ? num(row[dueCol]) : (last ? last.bal : 0)
    };
  }
  const received = Object.fromEntries(MON.map((_, month) => [
    month, Object.values(flats).reduce((total, flat) => total + flat.months[month].rec + flat.months[month].tank, 0)
  ]));
  const cashInHand = cashRow ? Object.fromEntries(MON.flatMap((_, month) => {
    const block = blocks.find(item => item.month === month && item.kind === 'maintenance') || blocks.find(item => item.month === month);
    if (!block) return [];
    const value = block.oc !== undefined ? cashRow[block.oc] : cashRow.slice(block.col, block.end).find(cell => cell !== undefined && String(cell).trim() !== '');
    return value === undefined || String(value).trim() === '' ? [] : [[month, num(value)]];
  })) : null;
  return { year: Number(title), tab: title, flats, received, cashInHand };
}

/*EXP-PARSE-START*/
/* Expences_<year>: month blocks side by side (Sr No, Paid By, Paid to/for, Amount, Comments). */
function parseExp(title, rows) {
  const FULL = MONFULL.map(m => m.toLowerCase());
  const monthOf = value => {
    const label = norm(value);
    return FULL.findIndex(m => label === m || label.startsWith(m + 'srno'));
  };
  const mr = rows.findIndex(r => r.filter(v => monthOf(v) >= 0).length >= 3);
  if (mr < 0) return parseExp2024(title, rows);
  const hdr = rows[mr], sub = rows[mr + 1] || [], starts = [], months = {};
  hdr.forEach((v, c) => { const m = monthOf(v); if (m >= 0) starts.push({ c, m }); });
  const inlineHeaders = starts.some(s => norm(hdr[s.c]) !== FULL[s.m]), labels = inlineHeaders ? hdr : sub;
  const dataStart = mr + (inlineHeaders ? 1 : 2);
  starts.forEach((s, i) => {
    const end = i + 1 < starts.length ? starts[i + 1].c : Math.max(hdr.length, sub.length);
    let sr = inlineHeaders ? s.c : undefined, by, it, am, cm;
    for (let c = s.c; c < end; c++) {
      const l = norm(labels[c]);
      if (l === 'srno') sr = c;
      else if (l === 'paidby') by = c;
      else if (l === 'paidto/for') it = c;
      else if (l === 'amount') am = c;
      else if (l === 'comments') cm = c;
    }
    if (it === undefined || am === undefined) return;
    const items = []; let sheetTotal = null, totalRow = null;
    for (let ri = dataStart; ri < rows.length; ri++) {
      const r = rows[ri];
      if (norm(r[s.c]) === 'total') { sheetTotal = num(r[am]); totalRow = ri; break; }
      const name = String(r[it] ?? '').trim(), amt = num(r[am]);
      if (name && amt) items.push({ name, amt, comment: cm !== undefined ? String(r[cm] ?? '').trim() : '', paidBy: by !== undefined ? String(r[by] ?? '').trim() : '', row: ri });
    }
    months[s.m] = { items, sheetTotal, columns: { sr, by, item: it, amount: am, comment: cm, dataStart, totalRow, start: s.c, end } };
  });
  return { year: +String(title).match(/20\d\d/)[0], tab: title, months };
}
/* Old vertical layout (Expences_2024): "Aug-24" label, then Paid to / Amount rows until Total */
function parseExp2024(title, rows) {
  const months = {}; let cur = null;
  for (const r of rows) {
    let tag = r[5];
    if (typeof tag === 'number' && tag > 40000) { tag = new Date(Math.round((tag - 25569) * 864e5)); tag = MON[tag.getUTCMonth()] + '-' + String(tag.getUTCFullYear()).slice(2); }
    tag = String(tag ?? '').trim();
    const mm = tag.match(/^([A-Za-z]{3})-(\d{2})$/);
    if (mm) { const m = MON.indexOf(mm[1].toLowerCase()); cur = m >= 0 ? (months[m] = { items: [], sheetTotal: null }) : null; continue; }
    if (!cur) continue;
    const l = norm(tag);
    if (!l || l === 'paidto') continue;
    if (l === 'total') { cur.sheetTotal = num(r[6]); cur = null; continue; }
    const amt = num(r[6]);
    if (amt) cur.items.push({ name: tag, amt, comment: '' });
  }
  return { year: +String(title).match(/20\d\d/)[0], months };
}

function expenseLogColumns(rows) {
  const hdr = (rows[0] || []).map(norm);
  const prefix = EXPENSE_LOG_HEADERS.slice(0, 8).map(norm);
  const hasMode = hdr[8] === 'mode' || hdr[8] === 'paymentmode';
  const tailStart = hasMode ? 9 : 8;
  const hasAnnualCell = hdr[tailStart + 2] === 'annualcell';
  const tail = hasAnnualCell ? ['amount', 'comments', 'annualcell'] : ['amount', 'comments'];
  if (prefix.some((name, i) => hdr[i] !== name) ||
      tail.some((name, i) => hdr[tailStart + i] !== name) ||
      hdr.length !== tailStart + tail.length) {
    throw new Error('The "' + EXPENSE_LOG_TAB + '" tab must have headers in this order: Submission ID, Recorded At (IST), Expense Date, Year, Month, Paid By, Manager Email, Paid to/for, Mode (or Payment Mode), Amount, Comments, Annual Cell.');
  }
  const result = Object.fromEntries(prefix.map((name, i) => [name, i]));
  if (hasMode) result.mode = 8;
  tail.forEach((name, i) => { result[name] = tailStart + i; });
  if (!hasAnnualCell) delete result.annualcell;
  return result;
}
function parsePortalSettings(rows) {
  if (norm(rows[0] && rows[0][0]) !== 'setting' || norm(rows[0] && rows[0][1]) !== 'value' ||
      norm(rows[1] && rows[1][0]) !== 'showmonthlybalance' ||
      !['true', 'false'].includes(norm(rows[1] && rows[1][1]))) {
    throw new Error('Expected A1=Setting, B1=Value, A2=Show Monthly Balance, and B2=TRUE or FALSE in "' + PORTAL_SETTINGS_TAB + '".');
  }
  return norm(rows[1][1]) === 'true';
}
function parseExpenseLog(rows) {
  if (!rows.length) throw new Error('The "' + EXPENSE_LOG_TAB + '" tab is empty or missing its header row.');
  const c = expenseLogColumns(rows);
  const records = [], ids = new Set();
  rows.slice(1).forEach((r, i) => {
    if (!r.some(v => String(v ?? '').trim())) return;
    const rowNo = i + 2, id = String(r[c.submissionid] ?? '').trim();
    const recordedAt = String(r[c['recordedat(ist)']] ?? '').trim();
    const date = String(r[c.expensedate] ?? '').trim();
    const year = Number(r[c.year]), monthName = String(r[c.month] ?? '').trim();
    const month = MONFULL.findIndex(m => m.toLowerCase() === monthName.toLowerCase());
    const paidBy = String(r[c.paidby] ?? '').trim(), email = String(r[c.manageremail] ?? '').trim();
    const name = String(r[c['paidto/for']] ?? '').trim(), amt = Number(r[c.amount]);
    const mode = c.mode === undefined ? '' : String(r[c.mode] ?? '').trim();
    const comment = String(r[c.comments] ?? '').trim(), annualCell = String(r[c.annualcell] ?? '').trim();
    const dm = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!id || !recordedAt || !paidBy || !email || !name || !Number.isFinite(amt) || amt === 0 ||
        !Number.isInteger(year) || month < 0 || !dm) {
      throw new Error('The "' + EXPENSE_LOG_TAB + '" tab has incomplete or invalid data on row ' + rowNo + '.');
    }
    const [dateYear, dateMonth, dateDay] = dm.slice(1).map(Number);
    const parsedDate = new Date(Date.UTC(dateYear, dateMonth - 1, dateDay));
    if (parsedDate.getUTCFullYear() !== dateYear || parsedDate.getUTCMonth() !== dateMonth - 1 ||
        parsedDate.getUTCDate() !== dateDay || year !== dateYear || month !== dateMonth - 1) {
      throw new Error('The "' + EXPENSE_LOG_TAB + '" tab has an invalid date/year/month on row ' + rowNo + '.');
    }
    if (ids.has(id)) throw new Error('The "' + EXPENSE_LOG_TAB + '" tab has a duplicate submission ID on row ' + rowNo + '.');
    ids.add(id);
    records.push({ id, year, month, date, item: { name, amt, comment, paidBy, mode, date }, annualCell });
  });
  return records;
}
function formatExpenseDateShort(iso) {
  const match = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const monthIdx = Number(match[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return '';
  return match[3] + ':' + MONFULL[monthIdx].slice(0, 3);
}
function parseAnnualCellRow(ref) {
  const match = String(ref || '').trim().match(/^'?([^'!]+)'?!([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);
  if (!match) return null;
  return { tab: match[1], row: Number(match[3]) - 1 };
}
/*EXP-PARSE-END*/

async function load(need) {
  const meta = await api('?fields=sheets.properties.title');
  const titles = meta.sheets.map(s => s.properties.title);
  state.monthlyBalanceVisible = false;
  state.monthlyBalanceError = '';
  if (need.includes('exp') && titles.includes(PORTAL_SETTINGS_TAB)) {
    try {
      const settings = await api('/values/' + encodeURIComponent("'" + PORTAL_SETTINGS_TAB + "'!A1:B2") + '?valueRenderOption=UNFORMATTED_VALUE');
      state.monthlyBalanceVisible = parsePortalSettings(settings.values || []);
    } catch (e) {
      state.monthlyBalanceError = e.message;
    }
  }
  const allYears = titles.filter(t => /^20\d\d$/.test(t)).sort();
  const balanceYear = new Date(Date.now() + 19800000).getUTCFullYear();
  const yrs = need.includes('years') ? allYears :
    state.monthlyBalanceVisible ? allYears.filter(t => +t >= 2025 && +t <= balanceYear) : [];
  if (need.includes('years') || need.includes('exp')) state.years = {};
  const expByYear = new Map();
  if (need.includes('exp')) titles.forEach(t => {
    const match = t.match(/^(expences|expenses)_(20\d\d)$/i);
    if (!match) return;
    const year = Number(match[2]), previous = expByYear.get(year);
    if (!previous || /^expences_/i.test(t)) expByYear.set(year, t);
  });
  const exps = [...expByYear.entries()].sort((a, b) => a[0] - b[0]).map(([, title]) => title);
  const log = need.includes('exp') && titles.includes(EXPENSE_LOG_TAB) ? [EXPENSE_LOG_TAB] : [];
  const want = yrs.concat(exps, log, titles.includes('Access') ? ['Access'] : []);
  if (need.includes('exp')) state.exp = {};
  const q = want.map(t => 'ranges=' + encodeURIComponent(t === EXPENSE_LOG_TAB ? "'" + t + "'!A:L" : "'" + t + "'!A1:" + MAX_COLS + MAX_ROWS)).join('&');
  const data = await api('/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&' + q);
  data.valueRanges.forEach((vr, i) => {
    const t = want[i], rows = vr.values || [];
    if (t === 'Access') { state.accessOk = true; rows.forEach(r => { if (r[0] !== undefined && r[1]) state.access[String(r[0]).trim()] = String(r[1]).trim().toLowerCase(); }); }
    else if (t === EXPENSE_LOG_TAB) {
      parseExpenseLog(rows).forEach(r => {
        if (!r.annualCell) {
          const year = state.exp[r.year] || (state.exp[r.year] = { year: r.year, months: {} });
          const month = year.months[r.month] || (year.months[r.month] = { items: [], sheetTotal: null });
          month.items.push(r.item);
          return;
        }
        const ref = parseAnnualCellRow(r.annualCell);
        if (!ref) return;
        const year = state.exp[r.year];
        if (!year || (year.tab && year.tab.toLowerCase() !== ref.tab.toLowerCase())) return;
        const month = year.months[r.month];
        const target = month && month.items.find(it => it.row === ref.row);
        if (target && r.date) target.date = r.date;
      });
    }
    else if (/^expen/i.test(t)) { const e = parseExp(t, rows); if (e) state.exp[e.year] = e; }
    else { const y = parseYear(t, rows); if (y) state.years[y.year] = y; }
  });
  $('stamp').textContent = 'Loaded ' + new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

const flatKeys = () => {
  const ys = Object.keys(state.years).sort(); const set = new Set();
  ys.forEach(y => Object.keys(state.years[y].flats).forEach(f => set.add(f)));
  return [...set].sort((a, b) => (parseInt(a) || 9999) - (parseInt(b) || 9999) || a.localeCompare(b));
};
const latestYear = () => Math.max(...Object.keys(state.years).map(Number));

/* ---------- PIN gate ---------- */
function gate(flat, ok) {
  ok = ok || (() => report(flat));
  const key = 'rr_ok_' + flat, stored = state.access[flat];
  if (sessionStorage.getItem(key) === stored && stored) return ok();
  app.innerHTML = `<p class="noprint"><a class="back-link" href="${flat === 'EXPENSES' ? 'index.html' : '#'}">← ${flat === 'EXPENSES' ? 'Maintenance' : 'All flats'}</a></p><div class="card"><h2>${flat === 'EXPENSES' ? 'Expenses' : 'Flat ' + esc(flat)}</h2>
    <p class="mute">Enter the PIN the committee gave you.</p>
    <div class="row"><input id="pin" type="password" inputmode="numeric" maxlength="12" autocomplete="off" aria-label="PIN"><button class="btn main" id="go">Open</button></div>
    <label class="mute checkbox-label" style="margin-top:8px"><input type="checkbox" id="sp"> Show PIN</label>
    <p id="msg" class="err" aria-live="polite"></p>
    <p class="mute" style="margin-bottom:0">Forgot your PIN? Please contact the society committee.</p></div>`;
  if (REQUIRE_PIN && !stored) { $('msg').textContent = 'No PIN is set for this flat yet. Please ask the committee.'; return; }
  const submit = async () => {
    if ((await hashPin(flat, $('pin').value.trim())) === stored) { sessionStorage.setItem(key, stored); ok(); }
    else $('msg').textContent = 'That PIN is not correct.';
  };
  $('go').onclick = submit; $('pin').onkeydown = e => { if (e.key === 'Enter') submit(); };
  $('sp').onchange = e => { $('pin').type = e.target.checked ? 'text' : 'password'; };
  $('pin').focus();
}

/* ---------- Shared: statement PDF helpers (libraries load on demand) ---------- */
const SHARE_LIBS = ['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js', 'rr-fonts.js?v=1',
  'rr-hindi-fonts.js?v=1', 'share-pdf.js?v=29'];
const loadJs = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + src.split('/').pop())); document.head.appendChild(s); });
let shareLib = null;
const loadShareLib = () => shareLib || (shareLib = (async () => { for (const u of SHARE_LIBS) await loadJs(u); })().catch(e => { shareLib = null; throw e; }));
function reportData(flat, chosen) {
  return chosen.map(y => {
    const f = state.years[y].flats[flat];
    const rows = f.months.filter(x => x.billed || x.rec || x.tank || x.comment);
    return { year: y, name: f.name, tB: rows.reduce((s, x) => s + x.billed, 0), tR: rows.reduce((s, x) => s + x.rec + x.tank, 0),
      rows: rows.map(x => ({ m: MONFULL[x.m].slice(0, 3), old: x.old, billed: x.billed, paid: x.rec + x.tank, bal: x.bal, note: (x.tank ? 'Incl. special tank levy. ' : '') + x.comment })) };
  });
}

/* ---------- Shared: print header/footer & back-to-top ---------- */
function printHeaderHtml(title, metaLine) {
  return `<div class="pr"><div class="print-report-brand"><img src="RR_logo.png" alt=""><div><b>Rituraj Regency</b><div class="mute">Plot 48, Sampat Hills, Bicholi Mardana, Indore - 452016</div><div>${esc(title)}</div></div></div>${metaLine ? `<div class="print-report-period">${esc(metaLine)}</div>` : ''}</div>`;
}
function printFooterHtml(note) {
  return `<div class="print-footer">Rituraj Regency · Plot 48, Sampat Hills, Bicholi Mardana, Indore - 452016 · ${esc(note || 'Printed ' + new Date().toLocaleDateString('en-IN'))}</div>`;
}
function initBackToTop() {
  if (document.querySelector('.back-to-top')) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'back-to-top noprint';
  btn.hidden = true;
  btn.setAttribute('aria-label', 'Back to top');
  btn.textContent = '↑ Top';
  const prefersReduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const update = () => { btn.hidden = window.scrollY <= 360; };
  btn.onclick = () => window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' });
  window.addEventListener('scroll', update, { passive: true });
  document.body.appendChild(btn);
  update();
}
if (document.readyState !== 'loading') initBackToTop();
else document.addEventListener('DOMContentLoaded', initBackToTop);
