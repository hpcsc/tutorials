{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ex = v => v === null || v === undefined ? 'nil' : typeof v === 'string' ? `"${v}"` : Array.isArray(v) ? `[${v.map(ex).join(', ')}]` : String(v);
const struct = (name, o) => `%${name}{${Object.entries(o).map(([k, v]) => `${k}: ${ex(v)}`).join(', ')}}`;
const seg = (root, attr, pick) => {
  root.addEventListener('click', e => {
    const b = e.target.closest(`button[${attr}]`);
    if (!b) return;
    for (const x of $$(`button[${attr}]`, root)) x.setAttribute('aria-pressed', String(x === b));
    pick(b.getAttribute(attr));
  });
};

const ev = (type, data) => ({type, data});
const Book = {
  mod: 'Book', prefix: 'book-', key: 'book_id',
  init: () => ({book_id: null, title: null, loan_id: null, member_id: null}),
  exec(s, c) {
    const t = c.type;
    if (s.book_id === null && t === 'AddBook') return ['clause 1', [ev('BookAdded', {book_id: c.book_id, title: c.title})]];
    if (t === 'AddBook') return ['clause 2', 'book_already_added'];
    if (s.book_id === null) return ['clause 3', 'book_not_found'];
    if (s.loan_id === null && t === 'LendBook') return ['clause 4', [ev('BookLent', {book_id: s.book_id, loan_id: c.loan_id, member_id: c.member_id})]];
    if (t === 'LendBook') return ['clause 5', 'book_already_lent'];
    if (s.loan_id === null && t === 'ReturnBook') return ['clause 6', 'book_not_lent'];
    if (t === 'ReturnBook') return ['clause 7', [ev('BookReturned', {book_id: s.book_id, loan_id: s.loan_id, member_id: s.member_id})]];
    if (t === 'CancelLoan' && s.loan_id === c.loan_id) return ['clause 8', [ev('LoanCancelled', {book_id: s.book_id, loan_id: c.loan_id})]];
    return ['clause 9', []];
  },
  apply(s, e) {
    const d = e.data;
    if (e.type === 'BookAdded') return {...s, book_id: d.book_id, title: d.title};
    if (e.type === 'BookLent') return {...s, loan_id: d.loan_id, member_id: d.member_id};
    return {...s, loan_id: null, member_id: null};
  }
};
const LIMIT = 3;
const Member = {
  mod: 'Member', prefix: 'member-', key: 'member_id',
  init: () => ({member_id: null, name: null, loan_ids: []}),
  exec(s, c) {
    const t = c.type;
    if (s.member_id === null && t === 'RegisterMember') return ['the RegisterMember clause for a new member', [ev('MemberRegistered', {member_id: c.member_id, name: c.name})]];
    if (t === 'RegisterMember') return ['the RegisterMember clause for a known member', 'member_already_registered'];
    if (s.member_id === null && t === 'RecordLoan') return ['the RecordLoan clause for an unknown member', [ev('LoanRefused', {member_id: c.member_id, loan_id: c.loan_id, reason: 'not_registered'})]];
    if (t === 'RecordLoan') {
      if (s.loan_ids.includes(c.loan_id)) return ['the cond branch for a known loan_id', []];
      if (s.loan_ids.length >= LIMIT) return ['the cond branch for the limit', [ev('LoanRefused', {member_id: s.member_id, loan_id: c.loan_id, reason: 'loan_limit'})]];
      return ['the cond branch under the limit', [ev('LoanRecorded', {member_id: s.member_id, loan_id: c.loan_id})]];
    }
    if (s.loan_ids.includes(c.loan_id)) return ['the EndLoan clause for a known loan_id', [ev('LoanEnded', {member_id: s.member_id, loan_id: c.loan_id})]];
    return ['the EndLoan clause for an unknown loan_id', []];
  },
  apply(s, e) {
    const d = e.data;
    if (e.type === 'MemberRegistered') return {...s, member_id: d.member_id, name: d.name};
    if (e.type === 'LoanRecorded') return {...s, loan_ids: [d.loan_id, ...s.loan_ids]};
    if (e.type === 'LoanEnded') return {...s, loan_ids: s.loan_ids.filter(x => x !== d.loan_id)};
    return s;
  }
};

const EVENT_TYPES = new Set(['BookAdded', 'BookLent', 'BookReturned', 'LoanCancelled', 'MemberRegistered', 'LoanRecorded', 'LoanRefused', 'LoanEnded']);
const SEQ = {
  ok: [['c', 'b', 'LendBook'], ['b', 'p', 'BookLent'], ['p', 'm', 'RecordLoan'], ['m', 'p', 'LoanRecorded'], ['Later, the member returns the book'], ['c', 'b', 'ReturnBook'], ['b', 'p', 'BookReturned'], ['p', 'm', 'EndLoan'], ['m', 'p', 'LoanEnded']],
  limit: [['c', 'b', 'LendBook'], ['b', 'p', 'BookLent'], ['p', 'm', 'RecordLoan'], ['m', 'p', 'LoanRefused'], ['p', 'b', 'CancelLoan'], ['b', 'p', 'LoanCancelled']]
};
const seqBox = $('#seq-box');
const seqSvg = $('#seq-svg');
let seqMode = 'ok';
let seqKey = '';
const drawSeq = () => {
  const W = seqBox.clientWidth;
  if (!W || seqKey === `${W}|${seqMode}`) return;
  seqKey = `${W}|${seqMode}`;
  const narrow = W < 520;
  const names = narrow ? [['Caller'], ['Book'], ['Loan', 'Process'], ['Member']] : [['Caller'], ['Book aggregate'], ['LoanProcess'], ['Member aggregate']];
  const hh = narrow ? 46 : 32;
  const col = {c: 0, b: 1, p: 2, m: 3};
  const pad = 6;
  const colW = (W - 2 * pad) / 4;
  const x = i => pad + colW * (i + 0.5);
  const top = hh + 16;
  const row = 44;
  const rows = SEQ[seqMode];
  const H = top + rows.length * row + 8;
  const fs = 13;
  let s = '<defs><marker id="ahc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ahc" d="M0 0L10 5L0 10z"/></marker><marker id="ahe" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ahe" d="M0 0L10 5L0 10z"/></marker></defs>';
  names.forEach((n, i) => {
    s += `<line class="life" x1="${x(i)}" y1="${hh + 4}" x2="${x(i)}" y2="${H - 4}"/>`;
    const y0 = 4 + hh / 2 - (n.length - 1) * 8 + 5;
    s += `<g class="head"><rect x="${x(i) - colW / 2 + 3}" y="4" width="${colW - 6}" height="${hh}" rx="3"/>${n.map((t, j) => `<text x="${x(i)}" y="${y0 + j * 16}" text-anchor="middle" font-size="${fs}">${esc(t)}</text>`).join('')}</g>`;
  });
  rows.forEach((r, k) => {
    const y = top + k * row + 26;
    if (r.length === 1) {
      s += `<rect class="nb" x="${pad + 2}" y="${y - 19}" width="${W - 2 * pad - 4}" height="28" rx="3"/><text x="${W / 2}" y="${y}" text-anchor="middle" font-size="${fs}">${esc(r[0])}</text>`;
      return;
    }
    const [a, b, label] = r;
    const isEvent = EVENT_TYPES.has(label);
    const x1 = x(col[a]);
    const x2 = x(col[b]);
    const dir = Math.sign(x2 - x1);
    s += `<line class="${isEvent ? 'ev' : 'cmd'}" x1="${x1 + dir * 3}" y1="${y}" x2="${x2 - dir * 4}" y2="${y}" marker-end="url(#${isEvent ? 'ahe' : 'ahc'})"/>`;
    s += `<text class="${isEvent ? 'le' : 'lc'}" x="${(x1 + x2) / 2}" y="${y - 8}" text-anchor="middle" font-size="${fs}">${esc(label)}</text>`;
  });
  seqSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  seqSvg.setAttribute('height', String(H));
  seqSvg.innerHTML = s;
};
if (seqBox) {
  const seqObserver = new ResizeObserver(() => requestAnimationFrame(drawSeq));
  seqObserver.observe(seqBox);
  seg($('#seq'), 'data-seq', v => { seqMode = v; drawSeq(); });
}

const JCASES = {
  atom: {before: '%LoanRefused{member_id: "m1", loan_id: "l1", reason: :loan_limit}', json: '{"reason":"loan_limit","loan_id":"l1","member_id":"m1"}', after: '%LoanRefused{member_id: "m1", loan_id: "l1", reason: "loan_limit"}', v: 'Not equal. The atom `:loan_limit` comes back as the string `"loan_limit"`, so the pattern `%LoanRefused{reason: :loan_limit}` does not match the decoded event.'},
  string: {before: '%LoanRefused{member_id: "m1", loan_id: "l1", reason: "loan_limit"}', json: '{"reason":"loan_limit","loan_id":"l1","member_id":"m1"}', after: '%LoanRefused{member_id: "m1", loan_id: "l1", reason: "loan_limit"}', v: 'Equal. A string comes back unchanged, so the example uses strings in its events.'},
  date: {before: 'lent_at: ~U[2026-12-03 09:00:00Z]', json: '"lent_at":"2026-12-03T09:00:00Z"', after: 'lent_at: "2026-12-03T09:00:00Z"', v: 'Not equal. The `DateTime` comes back as an ISO 8601 string. To get a `DateTime` again, implement `Commanded.Serialization.JsonDecoder` for the event. The example has no `lent_at` field, so this case shows one field only.'}
};
const drawJson = k => {
  const c = JCASES[k];
  $('#json-out').innerHTML = [['Before the store', c.before], ['Stored JSON', c.json], ['What a handler gets', c.after]].map(([h, t]) => `<div><b>${h}</b>${esc(t)}</div>`).join('');
  $('#json-v').innerHTML = fmt(c.v);
};
if ($('#json')) {
  seg($('#json'), 'data-j', drawJson);
  drawJson('atom');
}

const FOLD = [
  ev('BookAdded', {book_id: 'b1', title: 'Dune'}),
  ev('BookLent', {book_id: 'b1', loan_id: 'L1', member_id: 'm1'}),
  ev('BookReturned', {book_id: 'b1', loan_id: 'L1', member_id: 'm1'}),
  ev('BookLent', {book_id: 'b1', loan_id: 'L4', member_id: 'm2'})
];
const foldInput = $('#fold-n');
const drawFold = () => {
  const n = Number(foldInput.value);
  $('#fold-ev').innerHTML = FOLD.map((e, i) => `<li class="${i < n ? 'done' : ''}${i === n - 1 ? ' cur' : ''}">version ${i + 1}: ${esc(struct(e.type, e.data))}</li>`).join('');
  const state = FOLD.slice(0, n).reduce(Book.apply, Book.init());
  $('#fold-out').innerHTML = `${esc(`Enum.reduce(Enum.take(events, ${n}), %Book{}, &Book.apply(&2, &1))`)}<br>#=&gt; ${esc(struct('Book', state))}`;
  $('#fold-prev').disabled = n === 0;
  $('#fold-next').disabled = n === FOLD.length;
};
if (foldInput) {
  foldInput.addEventListener('input', drawFold);
  $('#fold-prev').addEventListener('click', () => { foldInput.value = String(Number(foldInput.value) - 1); drawFold(); });
  $('#fold-next').addEventListener('click', () => { foldInput.value = String(Number(foldInput.value) + 1); drawFold(); });
  drawFold();
}

const CLAUSES = [
  ['%__MODULE__{book_id: nil}, %AddBook{}', (s, c) => s.book_id === null && c.type === 'AddBook'],
  ['%__MODULE__{}, %AddBook{}', (s, c) => c.type === 'AddBook'],
  ['%__MODULE__{book_id: nil}, _command', s => s.book_id === null],
  ['%__MODULE__{loan_id: nil}, %LendBook{}', (s, c) => s.loan_id === null && c.type === 'LendBook'],
  ['%__MODULE__{}, %LendBook{}', (s, c) => c.type === 'LendBook'],
  ['%__MODULE__{loan_id: nil}, %ReturnBook{}', (s, c) => s.loan_id === null && c.type === 'ReturnBook'],
  ['%__MODULE__{}, %ReturnBook{}', (s, c) => c.type === 'ReturnBook'],
  ['%__MODULE__{loan_id: loan_id}, %CancelLoan{loan_id: loan_id}', (s, c) => c.type === 'CancelLoan' && s.loan_id === c.loan_id],
  ['%__MODULE__{}, %CancelLoan{}', (s, c) => c.type === 'CancelLoan']
];
const clauseResult = (k, s, c) => [
  () => struct('BookAdded', {book_id: c.book_id, title: c.title}),
  () => '{:error, :book_already_added}',
  () => '{:error, :book_not_found}',
  () => struct('BookLent', {book_id: s.book_id, loan_id: c.loan_id, member_id: c.member_id}),
  () => '{:error, :book_already_lent}',
  () => '{:error, :book_not_lent}',
  () => struct('BookReturned', {book_id: s.book_id, loan_id: s.loan_id, member_id: s.member_id}),
  () => struct('LoanCancelled', {book_id: s.book_id, loan_id: c.loan_id}),
  () => '[]'
][k]();
const CL_STATE = {
  none: Book.init(),
  free: {book_id: 'b1', title: 'Dune', loan_id: null, member_id: null},
  lent: {book_id: 'b1', title: 'Dune', loan_id: 'L1', member_id: 'm1'}
};
const CL_CMD = {
  AddBook: {type: 'AddBook', book_id: 'b1', title: 'Dune'},
  LendBook: {type: 'LendBook', book_id: 'b1', loan_id: 'L2', member_id: 'm2'},
  ReturnBook: {type: 'ReturnBook', book_id: 'b1'},
  CancelL1: {type: 'CancelLoan', book_id: 'b1', loan_id: 'L1'},
  CancelL9: {type: 'CancelLoan', book_id: 'b1', loan_id: 'L9'}
};
const firstMatch = (order, s, c) => order.findIndex(k => CLAUSES[k][1](s, c));
const drawClauses = () => {
  const s = CL_STATE[$('#cl-state').value];
  const c = CL_CMD[$('#cl-cmd').value];
  const moved = $('#cl-move').checked;
  const order = moved ? [2, 0, 1, 3, 4, 5, 6, 7, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const hit = firstMatch(order, s, c);
  $('#cl-list').innerHTML = order.map((k, i) => {
    const cls = i < hit ? 'miss' : i === hit ? 'hit' : 'skip';
    const word = i < hit ? 'no match' : i === hit ? 'match' : 'not tried';
    return `<li class="${cls}"><span class="k">${k + 1}</span><code>execute(${esc(CLAUSES[k][0])})</code><span class="s">${word}</span></li>`;
  }).join('');
  const k = order[hit];
  const result = clauseResult(k, s, c);
  let text = `Clause ${k + 1} matches. execute/2 returns ${result}`;
  if (moved) {
    const normal = firstMatch([0, 1, 2, 3, 4, 5, 6, 7, 8], s, c);
    if (normal !== k) text += `. In the correct order, clause ${normal + 1} matches and returns ${clauseResult(normal, s, c)}`;
  }
  const out = $('#cl-out');
  out.textContent = text + '.';
  out.classList.toggle('bad', result.startsWith('{:error'));
};
if ($('#clauses')) {
  for (const id of ['#cl-state', '#cl-cmd', '#cl-move']) $(id).addEventListener('change', drawClauses);
  drawClauses();
}

const DSTEPS = [
  [['caller', 'router'], 'The caller dispatches `%LendBook{book_id: "b4", loan_id: "L5", member_id: "m2"}`. The router finds the registration for `LendBook`, reads `book_id`, and adds the prefix: `"book-b4"`.'],
  [['mw'], 'The middleware runs: `ExtractAggregateIdentity`, then `ConsistencyGuarantee`, then the middleware modules of your router.'],
  [['reg'], 'Commanded looks for `{Library.App, Library.Lending.Book, "book-b4"}` in the registry. No process exists, so Commanded starts one.'],
  [['proc', 'store'], 'The new process reads the stream `"book-b4"`: one event, `BookAdded`. It folds the event with `apply/2` from `%Book{}`, then subscribes to its own stream.'],
  [['proc'], 'The process calls `execute/2`. Clause 4 matches and returns `%BookLent{}`. The process folds the event into a new state with `apply/2`.'],
  [['proc', 'store'], 'The process appends `BookLent` with the expected version 1. The store accepts it as version 2. Only now does the process keep the new state.'],
  [['proj'], 'The dispatch has `consistency: :strong`, so it waits until `CatalogProjector` handles the new event.'],
  [['caller'], 'The process replies, and `dispatch` returns `:ok` to the caller.']
];
const DCONFLICT = [
  ...DSTEPS.slice(0, 5),
  [['proc', 'store'], 'The process appends `BookLent` with the expected version 1. But another node appended its own `BookLent` as version 2 first. The store answers `{:error, :wrong_expected_version}`, and the process does not keep its new state.', true],
  [['proc', 'store'], 'The process reads version 2 and folds it. Then it calls `execute/2` again: retry 1 of 10. The book is now lent, so clause 5 returns `{:error, :book_already_lent}`.'],
  [['caller'], '`dispatch` returns `{:error, :book_already_lent}` to the caller. The retry gives the same answer that one node gives.']
];
let dStep = 0;
const drawDispatch = () => {
  const steps = $('#d-conf').checked ? DCONFLICT : DSTEPS;
  dStep = Math.min(dStep, steps.length - 1);
  const [on, text, bad] = steps[dStep];
  for (const li of $$('#d-st li')) {
    const isBad = Boolean(bad) && li.dataset.s === 'store';
    li.classList.toggle('bad', isBad);
    li.classList.toggle('on', on.includes(li.dataset.s) && !isBad);
  }
  $('#d-text').innerHTML = fmt(text);
  $('#d-count').textContent = `Step ${dStep + 1} of ${steps.length}`;
  $('#d-prev').disabled = dStep === 0;
  $('#d-next').disabled = dStep === steps.length - 1;
};
if ($('#disp')) {
  $('#d-prev').addEventListener('click', () => { dStep -= 1; drawDispatch(); });
  $('#d-next').addEventListener('click', () => { dStep += 1; drawDispatch(); });
  $('#d-conf').addEventListener('change', drawDispatch);
  drawDispatch();
}

const PM_OUT = {
  0: ['No crash. The member gets `RecordLoan` one time.', 'one time'],
  1: ['The crash comes before the dispatch, so no command left the process. After the restart, the instance handles `BookLent` again and sends `RecordLoan` one time.', 'one time'],
  2: ['`RecordLoan` reached the member, but the instance did not store its state and did not acknowledge the event. After the restart, it handles `BookLent` again and sends `RecordLoan` a second time. `Member` knows the `loan_id` and returns `[]`, so the state stays correct.', 'two times'],
  4: ['The snapshot records the number of the event. The store delivers `BookLent` again, but the instance sees that it handled this number before. It acknowledges the event and sends nothing.', 'one time']
};
const drawPm = c => {
  const point = Number(c);
  $$('#pm-st li').forEach((li, i) => {
    li.classList.toggle('done', point === 0 || i < point);
    li.classList.toggle('crash', point > 0 && i === point);
  });
  const [text, times] = PM_OUT[point];
  $('#pm-out').innerHTML = `${fmt(text)}<br>RecordLoan reaches the member: ${times}.`;
  $('#pm-out').classList.toggle('bad', times !== 'one time');
};
if ($('#pmw')) {
  seg($('#pmw'), 'data-c', drawPm);
  drawPm('0');
}

const STOP = Symbol('stop');
const ROUTES = {AddBook: Book, LendBook: Book, ReturnBook: Book, CancelLoan: Book, RegisterMember: Member, RecordLoan: Member, EndLoan: Member};
const FIELDS = {AddBook: ['book_id', 'title'], LendBook: ['book_id', 'loan_id', 'member_id'], ReturnBook: ['book_id'], CancelLoan: ['book_id', 'loan_id'], RegisterMember: ['member_id', 'name'], RecordLoan: ['member_id', 'loan_id'], EndLoan: ['member_id', 'loan_id']};
const cmdText = c => struct(c.type, Object.fromEntries(FIELDS[c.type].map(k => [k, c[k] ?? null])));
const flowEls = new Map($$('#flow li').map(li => [li.dataset.st, li]));
const streamsEl = $('#streams');
const detailEl = $('#detail');
const catEl = $('#cat');
const pvEl = $('#pv');
const procsEl = $('#procs');
const pmsEl = $('#pms');
const posEl = $('#pos');
const logEl = $('#log');

let gen = 0;
let quiet = true;
let delay = 600;
let crashOnce = false;
let store = [];
let procs = new Map();
let pmInst = new Map();
let catalog = new Map();
let H = {};
let projSeen = 0;
let loanSeq = 0;
let cmdSeq = 0;
let bookSeq = 0;
let memberSeq = 0;
let books = [];
let members = [];
let sel = null;
let shown = 0;
let flashId = null;

const newLoan = () => `L${++loanSeq}`;
const log = (who, msg, kind = 'sys') => {
  if (quiet) return;
  const li = document.createElement('li');
  li.className = `k-${kind}`;
  li.innerHTML = `<span class="who">${esc(who)}</span><span class="msg">${fmt(msg)}</span>`;
  logEl.append(li);
  while (logEl.children.length > 250) logEl.firstElementChild.remove();
  logEl.scrollTop = logEl.scrollHeight;
};
const stage = async (name, g) => {
  if (g !== gen) throw STOP;
  if (quiet || !delay) {
    await sleep(0);
  } else {
    const li = flowEls.get(name);
    li?.classList.add('on');
    await sleep(delay);
    li?.classList.remove('on');
  }
  if (g !== gen) throw STOP;
};

const renderDetail = () => {
  const e = sel && store.find(x => x.n === sel);
  if (!e) { detailEl.innerHTML = ''; return; }
  const related = store.filter(x => x.corr === e.corr).length;
  detailEl.innerHTML = `<p>${esc(struct(e.type, e.data))}</p><p>event_number: ${e.n}, stream_id: ${esc(ex(e.stream))}, stream_version: ${e.v}</p><p>causation_id: ${esc(ex(e.cause))}, correlation_id: ${esc(ex(e.corr))}</p><p>${related === 1 ? 'No other event has this correlation id.' : `${related} events have this correlation id.`}</p>`;
};
const renderStore = () => {
  const rows = new Map();
  for (const e of store) {
    if (!rows.has(e.stream)) rows.set(e.stream, []);
    rows.get(e.stream).push(e);
  }
  const picked = sel && store.find(x => x.n === sel);
  streamsEl.innerHTML = [...rows].map(([name, evs]) => `<div class="srow"><span class="sname">${esc(name)}</span><div class="chips">${evs.map(e => {
    const cls = ['chip', picked && e.corr === picked.corr ? 'rel' : '', e.n === sel ? 'sel' : '', e.n > shown ? 'new' : ''].filter(Boolean).join(' ');
    return `<button type="button" class="${cls}" data-n="${e.n}" aria-pressed="${e.n === sel}"><span class="n">${e.n}</span>${esc(e.type)}</button>`;
  }).join('')}</div></div>`).join('');
  shown = store.length;
  renderDetail();
};
const memberName = id => members.find(m => m[0] === id)?.[1] ?? id;
const renderCat = () => {
  catEl.innerHTML = [...catalog].map(([id, r]) => `<tr class="${id === flashId ? 'flash' : ''}"><td>${esc(r.title)}</td><td class="${r.status === 'lent' ? 'st-lent' : ''}">${esc(r.status)}</td><td>${r.member ? esc(memberName(r.member)) : ''}</td></tr>`).join('');
  pvEl.textContent = `projection_versions: last_seen_event_number = ${projSeen}`;
  flashId = null;
};
const renderProcs = () => {
  procsEl.innerHTML = [...procs.values()].filter(p => p.state).map(p => `<li><span>${esc(p.stream)}, version ${p.v}<br>${esc(struct(p.agg.mod, p.state))}</span><button type="button" data-stop="${esc(p.stream)}">Stop</button></li>`).join('') || '<li class="empty">No aggregate process runs. The next command starts one.</li>';
  pmsEl.innerHTML = [...pmInst].map(([id, i]) => `<li><span>${esc(ex(id))}: ${esc(struct('LoanProcess', i.state))}</span></li>`).join('') || '<li class="empty">No loan flow is open.</li>';
};
const renderPos = () => {
  posEl.innerHTML = Object.values(H).map(h => `<div class="meter"><span>${esc(h.name)}</span><span class="bar"><i style="width:${store.length ? (100 * h.pos) / store.length : 0}%"></i></span><span>${h.pos} of ${store.length}</span></div>`).join('');
};
const renderAll = () => { renderStore(); renderCat(); renderProcs(); renderPos(); };

const procFor = (stream, agg) => {
  let p = procs.get(stream);
  if (!p) {
    p = {stream, agg, state: null, v: 0, q: Promise.resolve()};
    procs.set(stream, p);
  }
  return p;
};

const pump = () => {
  for (const h of Object.values(H)) if (!h.busy) runHandler(h, gen);
};
const runHandler = async (h, g) => {
  h.busy = true;
  try {
    while (g === gen && h.pos < store.length) {
      const e = store[h.pos];
      await h.handle(e, g);
      if (g !== gen) return;
      h.pos = e.n;
      if (!quiet) renderPos();
    }
  } catch (x) {
    if (x !== STOP) throw x;
  } finally {
    h.busy = false;
  }
};

const dispatch = (c, o = {}) => {
  const g = gen;
  const agg = ROUTES[c.type];
  const stream = agg.prefix + c[agg.key];
  const id = ++cmdSeq;
  const cause = o.cause ?? `command ${id}`;
  const corr = o.corr ?? `flow ${id}`;
  const who = o.who ?? 'You';
  const started = performance.now();
  log(who, `dispatch \`${cmdText(c)}\`${o.strong ? ' with `consistency: :strong`' : ''}`, 'cmd');
  const p = procFor(stream, agg);
  const work = async () => {
    await stage(who === 'You' ? 'caller' : 'pm', g);
    await stage('router', g);
    if (p.state === null) {
      const old = store.filter(e => e.stream === stream);
      p.state = old.reduce(agg.apply, agg.init());
      p.v = old.length;
      log(`${agg.mod} process`, `A new process starts for \`"${stream}"\`. It folds ${old.length} event${old.length === 1 ? '' : 's'} with \`apply/2\`.`);
      if (!quiet) renderProcs();
    }
    await stage('agg', g);
    const [clause, result] = agg.exec(p.state, c);
    if (typeof result === 'string') {
      log(`${agg.mod} process`, `\`execute/2\`, ${clause}, returns \`{:error, :${result}}\`. Nothing goes to the store.`, 'err');
      return {err: result, events: []};
    }
    if (!result.length) {
      log(`${agg.mod} process`, `\`execute/2\`, ${clause}, returns \`[]\`. No event.`);
      return {events: []};
    }
    await stage('store', g);
    const added = result.map(e => {
      p.v += 1;
      const rec = {n: store.length + 1, stream, v: p.v, type: e.type, data: e.data, cause, corr};
      store.push(rec);
      return rec;
    });
    p.state = result.reduce(agg.apply, p.state);
    log(`${agg.mod} process`, `\`execute/2\`, ${clause}, returns \`${result.map(e => struct(e.type, e.data)).join('`, `')}\`. The store appends it as event ${added.map(e => e.n).join(', ')}.`, 'ev');
    flashId = null;
    if (!quiet) { renderStore(); renderProcs(); renderPos(); }
    pump();
    return {events: added};
  };
  const res = p.q.then(work);
  p.q = res.catch(() => {});
  return res.then(async out => {
    if (o.strong && out.events.length) {
      const last = out.events[out.events.length - 1].n;
      while (H.proj.pos < last) {
        await sleep(30);
        if (g !== gen) throw STOP;
      }
    }
    const secs = ((performance.now() - started) / 1000).toFixed(1);
    const waited = o.strong && out.events.length ? ', after CatalogProjector handled the new events' : '';
    log(who, `\`dispatch\` returns \`${out.err ? `{:error, :${out.err}}` : ':ok'}\` after ${secs} s${waited}.`, out.err ? 'err' : 'ok');
    return out;
  });
};

const PROJECT = {
  BookAdded: d => catalog.set(d.book_id, {title: d.title, status: 'available', member: null}),
  BookLent: d => Object.assign(catalog.get(d.book_id), {status: 'lent', member: d.member_id}),
  BookReturned: d => Object.assign(catalog.get(d.book_id), {status: 'available', member: null}),
  LoanCancelled: d => Object.assign(catalog.get(d.book_id), {status: 'available', member: null})
};
const projHandle = async (e, g) => {
  const f = PROJECT[e.type];
  if (!f) return;
  await stage('proj', g);
  f(e.data);
  projSeen = e.n;
  flashId = e.data.book_id;
  if (!quiet) renderCat();
  log('CatalogProjector', `Event ${e.n}, ${e.type}: the row for "${catalog.get(e.data.book_id).title}" and \`last_seen_event_number = ${e.n}\` change in one transaction.`);
};

const interested = e => {
  const id = e.data.loan_id;
  if (e.type === 'BookLent') return ['start', id];
  if (['LoanRecorded', 'LoanRefused', 'BookReturned'].includes(e.type)) return ['continue', id];
  if (['LoanCancelled', 'LoanEnded'].includes(e.type)) return ['stop', id];
  return null;
};
const pmCommands = (s, e) => {
  if (e.type === 'BookLent') return [{type: 'RecordLoan', member_id: e.data.member_id, loan_id: e.data.loan_id}];
  if (e.type === 'LoanRefused') return [{type: 'CancelLoan', book_id: s.book_id, loan_id: s.loan_id}];
  if (e.type === 'BookReturned') return [{type: 'EndLoan', member_id: s.member_id, loan_id: s.loan_id}];
  return [];
};
const pmApply = (s, e) => e.type === 'BookLent' ? {loan_id: e.data.loan_id, book_id: e.data.book_id, member_id: e.data.member_id} : s;
const pmHandle = async (e, g) => {
  const route = interested(e);
  if (!route) return;
  const [kind, id] = route;
  await stage('pm', g);
  if (kind === 'stop') {
    pmInst.delete(id);
    log('LoanProcess', `\`interested?/1\` returns \`{:stop, "${id}"}\` for event ${e.n}, ${e.type}. The instance stops, and Commanded deletes its state.`);
    if (!quiet) renderProcs();
    return;
  }
  const inst = pmInst.get(id);
  const state = inst ? inst.state : {loan_id: null, book_id: null, member_id: null};
  if (!inst) log('LoanProcess', `\`interested?/1\` returns \`{:start, "${id}"}\` for event ${e.n}, ${e.type}. A new instance starts.`);
  const cmds = pmCommands(state, e);
  const send = async () => {
    if (!cmds.length) return;
    log('LoanProcess', `\`handle/2\` for event ${e.n}, ${e.type}, returns \`${cmds.map(cmdText).join('`, `')}\`.`, 'cmd');
    for (const c of cmds) await dispatch(c, {who: 'LoanProcess', cause: `event ${e.n}`, corr: e.corr});
  };
  await send();
  if (crashOnce && cmds.length) {
    crashOnce = false;
    $('#crash').checked = false;
    log('LoanProcess', `The instance crashes after the dispatch, before it stores its state. It did not acknowledge event ${e.n}, so after the restart it handles the event again.`, 'err');
    await stage('pm', g);
    await send();
  }
  pmInst.set(id, {state: pmApply(state, e), seen: e.n});
  if (!quiet) renderProcs();
};
const noteHandle = async (e, g) => {
  if (e.type !== 'LoanRefused') return;
  await stage('note', g);
  log('LoanRefusalNotifier', `Loan ${e.data.loan_id} refused for member ${e.data.member_id}: ${e.data.reason}`);
};

const fillSelects = () => {
  const bookSel = $('#c-book');
  const memberSel = $('#c-mem');
  const b = bookSel.value || 'b4';
  const m = memberSel.value || 'm2';
  bookSel.innerHTML = books.map(([id, t]) => `<option value="${esc(id)}">${esc(t)} (${esc(id)})</option>`).join('');
  memberSel.innerHTML = members.map(([id, n]) => `<option value="${esc(id)}">${esc(n)} (${esc(id)})</option>`).join('');
  if (books.some(x => x[0] === b)) bookSel.value = b;
  if (members.some(x => x[0] === m)) memberSel.value = m;
};

const seed = async () => {
  gen += 1;
  const g = gen;
  quiet = true;
  store = [];
  procs = new Map();
  pmInst = new Map();
  catalog = new Map();
  H = {
    proj: {name: 'CatalogProjector', pos: 0, busy: false, handle: projHandle},
    pm: {name: 'LoanProcess', pos: 0, busy: false, handle: pmHandle},
    note: {name: 'LoanRefusalNotifier', pos: 0, busy: false, handle: noteHandle}
  };
  projSeen = 0;
  loanSeq = 0;
  cmdSeq = 0;
  sel = null;
  crashOnce = false;
  $('#crash').checked = false;
  books = [['b1', 'Dune'], ['b2', 'Emma'], ['b3', 'Ulysses'], ['b4', 'Middlemarch'], ['b5', 'Persuasion']];
  members = [['m1', 'Ada'], ['m2', 'Ben']];
  bookSeq = books.length;
  memberSeq = members.length;
  logEl.innerHTML = '';
  for (const [id, name] of members) await dispatch({type: 'RegisterMember', member_id: id, name});
  for (const [id, title] of books) await dispatch({type: 'AddBook', book_id: id, title});
  for (const b of ['b1', 'b2', 'b3']) await dispatch({type: 'LendBook', book_id: b, loan_id: newLoan(), member_id: 'm1'});
  while (Object.values(H).some(h => h.busy || h.pos < store.length)) {
    await sleep(5);
    if (g !== gen) return;
  }
  quiet = false;
  shown = store.length;
  flashId = null;
  fillSelects();
  renderAll();
  log('Desk', `The desk starts with ${store.length} events: two members, five books, and three loans for Ada. Ada is at the limit of three loans.`);
};

const ignoreStop = x => { if (x !== STOP) throw x; };
const send = c => dispatch(c, {strong: $('#cons-st').checked}).catch(ignoreStop);
const PRESETS = {
  ben: () => ({type: 'LendBook', book_id: 'b4', loan_id: newLoan(), member_id: 'm2'}),
  ada: () => ({type: 'LendBook', book_id: 'b5', loan_id: newLoan(), member_id: 'm1'}),
  ret: () => ({type: 'ReturnBook', book_id: 'b1'}),
  dup: () => ({type: 'LendBook', book_id: 'b2', loan_id: newLoan(), member_id: 'm2'})
};
$('#presets').addEventListener('click', e => {
  const b = e.target.closest('[data-p]');
  if (b) send(PRESETS[b.dataset.p]());
});
const typeSel = $('#c-type');
const showFields = () => {
  const t = typeSel.value;
  $('#f-book').hidden = !['LendBook', 'ReturnBook'].includes(t);
  $('#f-mem').hidden = t !== 'LendBook';
  $('#f-title').hidden = t !== 'AddBook';
  $('#f-name').hidden = t !== 'RegisterMember';
};
typeSel.addEventListener('change', showFields);
$('#cf').addEventListener('submit', e => {
  e.preventDefault();
  const t = typeSel.value;
  if (t === 'LendBook') send({type: t, book_id: $('#c-book').value, loan_id: newLoan(), member_id: $('#c-mem').value});
  if (t === 'ReturnBook') send({type: t, book_id: $('#c-book').value});
  if (t === 'AddBook') {
    const title = $('#c-title').value.trim() || 'Untitled';
    const id = `b${++bookSeq}`;
    books.push([id, title]);
    fillSelects();
    send({type: t, book_id: id, title});
  }
  if (t === 'RegisterMember') {
    const name = $('#c-name').value.trim() || 'New member';
    const id = `m${++memberSeq}`;
    members.push([id, name]);
    fillSelects();
    send({type: t, member_id: id, name});
  }
});
streamsEl.addEventListener('click', e => {
  const b = e.target.closest('.chip');
  if (!b) return;
  const n = Number(b.dataset.n);
  sel = sel === n ? null : n;
  renderStore();
});
procsEl.addEventListener('click', e => {
  const b = e.target.closest('[data-stop]');
  if (!b) return;
  procs.delete(b.dataset.stop);
  log('You', `You stop the process for \`"${b.dataset.stop}"\`. Its state leaves memory, but its events stay in the store. The next command for it starts a new process.`);
  renderProcs();
});
$('#crash').addEventListener('change', e => { crashOnce = e.target.checked; });
$('#speed').addEventListener('change', e => { delay = Number(e.target.value); });
$('#reset').addEventListener('click', () => { seed().catch(ignoreStop); });
showFields();
seed().catch(ignoreStop);
}
