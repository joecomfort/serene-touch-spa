// Shared by the booking page, the visit page and the Spa Manager.
const LIVE_URL = 'https://script.google.com/macros/s/AKfycbyvf_C2PY56GRc3QQuPU6O7QpQbEHjpXf6iz6nWCpg8SA2vRzkoL0tG9Erig-UuLTF1/exec'; // The web app address from Apps Script. It ends in /exec
const API_URL = location.hostname === 'localhost' ? '/api' : LIVE_URL;
const $ = id => document.getElementById(id);
const naira = n => (n < 0 ? '-' : '') + '₦' + Math.abs(Math.round(Number(n || 0))).toLocaleString('en-NG');
const el = (tag, props = {}, ...kids) => {
  const { attrs, ...rest } = props, e = Object.assign(document.createElement(tag), rest);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  e.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== '' && k !== false));
  return e;
};
const p = (textContent, className = '') => el('p', { textContent, className });
const h = (tag, textContent) => el(tag, { textContent, tabIndex: -1 });
const button = (textContent, onclick, className = 'main') => el('button', { type: 'button', textContent, onclick, className });
const link = (textContent, href, className = 'main') => el('a', { textContent, href, className, ...(/^https:/.test(href) ? { target: '_blank', rel: 'noopener' } : {}) });
const tell = (kind, title, text) => el('div', { className: 'tell ' + kind }, title && el('strong', { textContent: title }), text);
const field = (label, input, hint) => el('label', {}, label, hint && el('span', { className: 'small', textContent: hint }), Object.assign(input, { className: 'field' }));
const tick = (text, checked = false, extra = {}) => { const box = el('input', { type: 'checkbox', checked, ...extra }); return { box, row: el('label', { className: 'tick' }, box, el('span', { textContent: text })) }; };
const sum = (...rows) => el('dl', { className: 'sum' }, rows.filter(Boolean).map(([k, v, c]) => el('div', { className: c || '' }, el('dt', { textContent: k }), el('dd', { textContent: v }))));
const choose = (options, value) => { const s = el('select'); s.append(...options.map(o => Array.isArray(o) ? new Option(o[1], o[0]) : new Option(o, o))); if (value !== undefined) s.value = value; return s; };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Day and month only. get() gives {day, month}, zeros when left empty. */
function birthdayBox(day = 0, month = 0, label = 'Your birthday') {
  const d = choose([['0', 'Day'], ...Array.from({ length: 31 }, (_, i) => [String(i + 1), String(i + 1)])], String(day)), m = choose([['0', 'Month'], ...MONTHS.map((x, i) => [String(i + 1), x])], String(month));
  d.className = m.className = 'field'; d.setAttribute('aria-label', 'Day'); m.setAttribute('aria-label', 'Month');
  return { row: el('fieldset', { className: 'birthday' }, el('legend', { textContent: label }), el('div', {}, d, m)), get: () => { const b = { day: Number(d.value), month: Number(m.value) }; if (!b.day !== !b.month) throw new Error('Choose both the day and the month of the birthday, or leave both empty.'); return b; } };
}
const sayDay = (day, o) => new Date(day * 864e5).toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
const longDay = day => sayDay(day, { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = day => sayDay(day, { weekday: 'short', day: 'numeric', month: 'short' });
const sayTime = m => (Math.floor(m / 60) % 12 || 12) + ':' + String(m % 60).padStart(2, '0') + (m < 720 ? '\u00a0AM' : '\u00a0PM');
const isoDay = day => new Date(day * 864e5).toISOString().slice(0, 10);
const dayFrom = iso => iso ? Date.parse(iso) / 864e5 : NaN;
const clock = ms => sayTime(Math.floor(ms / 60000 + 60) % 1440);
const today = () => Math.floor((Date.now() + 3600000) / 864e5); // Lagos is always one hour ahead of GMT
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const wa = (number, text) => 'https://wa.me/' + number + (text ? '?text=' + encodeURIComponent(text) : '');
let noteTimer;
function note(text) { clearTimeout(noteTimer); $('note').textContent = text; $('note').hidden = false; noteTimer = setTimeout(() => { $('note').hidden = true; }, 6000); }

async function ask(action, args, pin) {
  let res;
  try {
    res = await fetch(API_URL, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, args, ...(pin ? { pin } : {}) }) });
    res = await res.json();
  } catch (e) { throw Object.assign(new Error('No answer. Check your network and try again.'), { lost: true }); }
  if (!res.ok) throw Object.assign(new Error(res.error), { refresh: res.refresh });
  return res.result;
}
/** Runs a job from a button: shows that it is working, stops double taps, and shows any error beside it. */
async function working(btn, error, words, job) {
  const old = btn.textContent;
  error.textContent = ''; btn.disabled = true; btn.textContent = words;
  try { return await job(); } catch (e) { error.textContent = e.message; error.scrollIntoView({ block: 'nearest' }); if (e.refresh) return e; } finally { btn.disabled = false; btn.textContent = old; }
}
const errorLine = () => el('p', { className: 'err', attrs: { role: 'alert' } });
/** Makes a picture small enough to send on a weak network. Returns base64 JPEG. */
async function shrink(file) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch (e) { throw new Error('That file is not a picture. Send a screenshot or photo.'); }
  const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height)), c = el('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .75).split(',')[1];
}
/** One ring for each half hour, out of three. */
const ripple = minutes => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 46 46'); s.setAttribute('class', 'ripple'); s.setAttribute('aria-hidden', 'true'); [6, 13, 20].forEach((r, i) => { const c = document.createElementNS(s.namespaceURI, 'circle'); c.setAttribute('cx', 23); c.setAttribute('cy', 23); c.setAttribute('r', r); if (minutes < (i + 1) * 30 - 10) c.setAttribute('class', 'off'); s.append(c); }); return s; };

/** Can every person have a different free therapist who suits them? */
function canSeat(ids, wishes, staff) {
  const suits = (id, w) => w === 'Any' || w === id || staff.find(s => s.id === id)?.gender === w;
  const go = (i, used) => i === wishes.length || ids.some(id => !used.includes(id) && suits(id, wishes[i]) && go(i + 1, [...used, id]));
  return go(0, []);
}
/** People, therapist, day and time. data is {days, staff}. Calls onpick({day, minute, wishes}) or onpick(null).
    most: how many people may come together. fixed: the wishes of a booking being moved, so the number stays. desk: words for staff. start: the day to open on. */
function timePicker(data, onpick, most, fixed, desk, start = null, first = 'Any') {
  const box = el('div'), wishBox = el('div'), rest = el('div');
  const deal = (d, m) => (data.offers || []).find(o => o.day === d && o.from <= m && m < o.to)?.percent || 0;
  let day = start, minute = null, wishes = fixed ? fixed.slice() : [first];
  const drawWishes = () => wishBox.replaceChildren(...wishes.map((w, i) => { const s = choose([['Any', 'Anyone who is free'], ...(data.staff.some(x => x.gender === 'Female') ? [['Female', 'A woman']] : []), ...(data.staff.some(x => x.gender === 'Male') ? [['Male', 'A man']] : []), ...data.staff.map(x => [x.id, x.name + ', ' + x.role])], w); if (!s.value) s.value = wishes[i] = 'Any'; s.onchange = () => { wishes[i] = s.value; draw(); }; return field(wishes.length > 1 ? 'Therapist for ' + (i ? (wishes.length > 2 ? 'guest ' + i : desk ? 'the guest' : 'your guest') : desk ? 'the client' : 'you') : 'Therapist', s); }));
  const draw = () => {
    const free = t => t[2] >= wishes.length && canSeat(t[1], wishes, data.staff), days = data.days.map(d => [d[0], d[1].filter(free)]).filter(d => d[1].length);
    if (!days.length) { day = minute = null; rest.replaceChildren(tell('warn', 'No free times for that choice', 'Try "Anyone who is free"' + (desk ? '.' : ', or message us.'))); return onpick(null); }
    if (!days.some(d => d[0] === day)) { day = days[0][0]; minute = null; }
    const all = data.days.flatMap(d => d[1].map(t => t[0])), open = Math.min(...all), close = Math.max(...all) + 30, times = days.find(d => d[0] === day)[1];
    if (!times.some(t => t[0] === minute)) minute = null;
    const strip = el('div', { className: 'days', attrs: { role: 'group', 'aria-label': 'Day' } }, days.map(d => { const on = new Set(d[1].map(t => t[0]));
      return el('button', { type: 'button', className: 'day', onclick: () => { day = d[0]; minute = null; draw(); rest.querySelector('.day[aria-pressed=true]').focus({ preventScroll: true }); }, attrs: { 'aria-pressed': d[0] === day, 'aria-label': longDay(d[0]) + ', ' + plural(d[1].length, 'free time') } },
        el('span', { textContent: sayDay(d[0], { weekday: 'short' }) }), el('b', { textContent: sayDay(d[0], { day: 'numeric' }) }), el('span', { textContent: (data.offers || []).some(o => o.day === d[0]) ? 'Offer' : sayDay(d[0], { month: 'short' }) }), el('i', {}, Array.from({ length: (close - open) / 30 }, (_, i) => el('u', { className: on.has(open + i * 30) ? 'on' : '' })))); }));
    const part = (name, from, to) => { const list = times.filter(t => t[0] >= from && t[0] < to); return list.length ? [p(name, 'part'), el('div', { className: 'times' }, list.map(t => el('button', { type: 'button', className: 'time', value: t[0], onclick: () => { minute = t[0]; rest.querySelectorAll('.time').forEach(b => b.setAttribute('aria-pressed', Number(b.value) === minute)); onpick({ day, minute, off: deal(day, minute), wishes: wishes.slice() }); }, attrs: { 'aria-pressed': t[0] === minute } }, sayTime(t[0]), deal(day, t[0]) > 0 && el('small', { textContent: Math.round(deal(day, t[0]) * 100) + '% off' }))))] : []; };
    const x = rest.querySelector('.days')?.scrollLeft || 0;
    rest.replaceChildren(strip, h('h3', longDay(day)), ...part('Morning', 0, 720), ...part('Afternoon', 720, 1020), ...part('Evening', 1020, 1440));
    strip.scrollLeft = x; if (day === start) setTimeout(() => { strip.scrollLeft = strip.querySelector('[aria-pressed=true]').offsetLeft - strip.offsetLeft - 18; });
    onpick(minute === null ? null : { day, minute, off: deal(day, minute), wishes: wishes.slice() });
  };
  if (!fixed && most > 1) {
    const pick = el('div', { className: 'pick', attrs: { role: 'group', 'aria-label': 'How many people' } }, Array.from({ length: most }, (_, i) => el('button', { type: 'button', textContent: i ? i + 1 + ' together' : desk ? '1 person' : 'Just me', attrs: { 'aria-pressed': !i }, onclick: e => { pick.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); wishes = Array.from({ length: i + 1 }, (_, k) => wishes[k] || 'Any'); drawWishes(); draw(); } })));
    box.append(p('How many people?', 'part'), pick);
  }
  box.append(wishBox, rest); drawWishes(); draw();
  return box;
}
const bankBox = (bank, amount) => bank ? el('div', {}, sum(['Bank', bank.bank], ['Account number', bank.number], ['Account name', bank.name], ['Amount', naira(amount), 'all']), button('Copy account number', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(bank.number); b.textContent = 'Copied'; } catch (x) { b.textContent = bank.number; } }, 'other')) : tell('warn', 'Message us for the bank details', 'They are not on this page yet.');

/** Copies words, or shows them when the browser says no. */
async function copy(text, said) { try { await navigator.clipboard.writeText(text); note(said); } catch (e) { note(text); } }
const newKey = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
