{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const lines = s => esc(s).replace(/\n/g, '<br>');
const seg = (root, attr, pick) => {
  root.addEventListener('click', e => {
    const b = e.target.closest(`button[${attr}]`);
    if (!b || !root.contains(b)) return;
    for (const x of $$(`button[${attr}]`, root)) x.setAttribute('aria-pressed', String(x === b));
    pick(b.getAttribute(attr));
  });
};
const trip = (el, parts) => {
  el.innerHTML = parts.map(([title, text]) => `<div><b>${esc(title)}</b>${lines(text)}</div>`).join('');
};
const listButtons = (el, items, attr) => {
  el.innerHTML = items.map((x, i) => `<button type="button" ${attr}="${i}" aria-pressed="${i === 0}">${esc(x.label)}</button>`).join('');
};

const POOL_TIMEOUT = 15000;
const RECONNECT_MS = 20;

const addTimer = (p, at, type, data = {}) => { p.timers.push({at, seq: p.seq++, type, ...data}); };
const emit = (p, kind, data) => { p.events.push({t: p.t, kind, ...data}); };
const schedulePoll = (p, now, lastSent) => addTimer(p, now + p.interval, 'poll', {lastSent});

const give = (p, conn, caller, delay) => {
  conn.caller = caller.id;
  conn.state = 'busy';
  conn.since = p.t;
  caller.conn = conn.id;
  caller.state = 'running';
  caller.waited = delay;
  caller.checkout = p.t;
  emit(p, 'checkout', {caller: caller.id, conn: conn.id, delay});
  if (caller.hold !== Infinity) addTimer(p, p.t + caller.hold, 'done', {caller: caller.id, conn: conn.id});
  if (caller.hold === Infinity || p.t + caller.hold > caller.deadline) addTimer(p, caller.deadline, 'deadline', {caller: caller.id, conn: conn.id});
};
const becomeReady = (p, conn) => {
  p.status = 'ready';
  conn.since = p.t;
  p.idle.push(conn);
};
const drop = (p, entry, delay) => {
  const caller = p.callers.get(entry.caller);
  caller.state = 'dropped';
  caller.waited = delay;
  caller.end = p.t;
  emit(p, 'drop', {caller: caller.id, delay});
};
const go = (p, conn, entry, delay) => {
  give(p, conn, p.callers.get(entry.caller), delay);
  if (delay < p.codel.delay) p.codel.delay = delay;
};
const setSlow = (p, slow) => {
  if (slow !== p.codel.slow) emit(p, slow ? 'slow-on' : 'slow-off', {});
  p.codel.slow = slow;
};
const dequeueFirst = (p, conn, slow) => {
  p.codel.next = p.t + p.interval;
  if (p.queue.length) {
    const entry = p.queue.shift();
    const delay = p.t - entry.sent;
    p.codel.delay = delay;
    setSlow(p, slow);
    go(p, conn, entry, delay);
  } else {
    p.codel.delay = 0;
    setSlow(p, slow);
    becomeReady(p, conn);
  }
};
const dequeueFast = (p, conn) => {
  if (p.queue.length) {
    const entry = p.queue.shift();
    go(p, conn, entry, p.t - entry.sent);
  } else {
    p.codel.delay = 0;
    becomeReady(p, conn);
  }
};
const dequeueSlow = (p, conn, timeout) => {
  while (p.queue.length) {
    const entry = p.queue.shift();
    const delay = p.t - entry.sent;
    if (delay > timeout) {
      drop(p, entry, delay);
    } else {
      go(p, conn, entry, delay);
      return;
    }
  }
  p.codel.delay = 0;
  becomeReady(p, conn);
};
const checkin = (p, conn) => {
  conn.caller = null;
  conn.state = 'idle';
  if (p.status === 'ready') {
    conn.since = p.t;
    p.idle.push(conn);
    return;
  }
  if (p.t >= p.codel.next) dequeueFirst(p, conn, p.codel.delay > p.target);
  else if (!p.codel.slow) dequeueFast(p, conn);
  else dequeueSlow(p, conn, p.target * 2);
};
const poolTimeout = (p, delay) => {
  const cd = p.codel;
  if (p.t >= cd.next && cd.delay > p.target) {
    setSlow(p, true);
    cd.delay = delay;
    cd.next = p.t + p.interval;
    const minSent = p.t - p.target * 2;
    const dropped = p.queue.filter(e => e.sent < minSent);
    p.queue = p.queue.filter(e => e.sent >= minSent);
    for (const entry of dropped) drop(p, entry, p.t - entry.sent);
  } else if (p.t >= cd.next) {
    setSlow(p, false);
    cd.delay = delay;
    cd.next = p.t + p.interval;
  }
};
const poll = (p, lastSent) => {
  const first = p.queue[0];
  emit(p, 'poll', {});
  if (first && first.sent <= lastSent && p.status === 'busy') {
    schedulePoll(p, p.t, first.sent);
    poolTimeout(p, p.t - first.sent);
  } else if (first) {
    schedulePoll(p, p.t, first.sent);
  } else {
    schedulePoll(p, p.t, p.t);
  }
};
const arrive = (p, caller) => {
  caller.start = p.t;
  caller.deadline = p.t + POOL_TIMEOUT;
  if (p.status === 'ready' && p.idle.length) {
    give(p, p.idle.shift(), caller, 0);
  } else {
    p.status = 'busy';
    caller.state = 'queued';
    p.queue.push({caller: caller.id, sent: p.t});
    emit(p, 'queue', {caller: caller.id});
  }
};
const release = (p, caller, state) => {
  const conn = p.conns.find(c => c.id === caller.conn);
  caller.state = state;
  caller.end = p.t;
  emit(p, state, {caller: caller.id, conn: conn.id});
  checkin(p, conn);
};
const handleTimer = (p, tm) => {
  if (tm.type === 'poll') return poll(p, tm.lastSent);
  if (tm.type === 'arrive') return arrive(p, p.callers.get(tm.caller));
  if (tm.type === 'reconnected') {
    const conn = p.conns.find(c => c.id === tm.conn);
    emit(p, 'reconnected', {conn: conn.id});
    return checkin(p, conn);
  }
  const caller = p.callers.get(tm.caller);
  if (caller.state !== 'running' || caller.conn !== tm.conn) return;
  if (tm.type === 'done') return release(p, caller, 'ok');
  const conn = p.conns.find(c => c.id === tm.conn);
  caller.state = 'failed';
  caller.end = p.t;
  conn.caller = null;
  conn.state = 'reconnect';
  emit(p, 'deadline', {caller: caller.id, conn: conn.id});
  addTimer(p, p.t + RECONNECT_MS, 'reconnected', {conn: conn.id});
};
const poolNew = ({size, target, interval}) => {
  const p = {t: 0, size, target, interval, conns: [], idle: [], status: 'busy', queue: [], codel: {delay: 0, slow: false, next: 0}, timers: [], seq: 0, callers: new Map(), nextCaller: 1, events: []};
  schedulePoll(p, 0, 0);
  for (let id = 1; id <= size; id++) {
    const conn = {id, caller: null, state: 'idle', since: 0};
    p.conns.push(conn);
    checkin(p, conn);
  }
  return p;
};
const poolRun = (p, until) => {
  for (;;) {
    let best = -1;
    for (let i = 0; i < p.timers.length; i++) {
      const a = p.timers[i];
      if (a.at > until) continue;
      if (best < 0 || a.at < p.timers[best].at || (a.at === p.timers[best].at && a.seq < p.timers[best].seq)) best = i;
    }
    if (best < 0) break;
    const tm = p.timers.splice(best, 1)[0];
    p.t = tm.at;
    handleTimer(p, tm);
  }
  p.t = until;
};
const poolCall = (p, spec, at = p.t) => {
  const caller = {id: p.nextCaller++, ...spec, state: 'scheduled', conn: null, waited: 0};
  p.callers.set(caller.id, caller);
  addTimer(p, at, 'arrive', {caller: caller.id});
  return caller;
};
const poolEnd = (p, id, state) => {
  const caller = p.callers.get(id);
  if (caller && caller.state === 'running') release(p, caller, state);
};

const PRODUCT_DEFAULTS = {name: null, sku: null, price: null, stock: 0};
const decimalText = raw => {
  const [, sign, int, frac] = raw.match(/^([+-]?)(\d*)\.?(\d*)$/);
  const whole = int.replace(/^0+(?=\d)/, '') || '0';
  return `${sign === '-' ? '-' : ''}${whole}${frac ? `.${frac}` : ''}`;
};
const castProduct = params => {
  const changes = {};
  let errors = [];
  for (const field of ['name', 'sku', 'price', 'stock']) {
    const raw = params[field];
    if (raw === undefined || raw.trim() === '') continue;
    if (field === 'price') {
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(raw)) changes.price = {text: decimalText(raw), value: Number(raw)};
      else errors.push({field, message: 'is invalid', meta: '[type: :decimal, validation: :cast]'});
    } else if (field === 'stock') {
      if (/^[+-]?\d+$/.test(raw)) {
        const n = parseInt(raw, 10);
        if (n !== PRODUCT_DEFAULTS.stock) changes.stock = n;
      } else {
        errors.push({field, message: 'is invalid', meta: '[type: :integer, validation: :cast]'});
      }
    } else {
      changes[field] = raw;
    }
  }
  const missing = ['name', 'sku', 'price'].filter(f => !errors.some(e => e.field === f) && (f in changes ? changes[f] : PRODUCT_DEFAULTS[f]) === null);
  errors = [...missing.map(field => ({field, message: "can't be blank", meta: '[validation: :required]'})), ...errors];
  if ('name' in changes) {
    const n = [...changes.name].length;
    if (n < 2) errors.unshift({field: 'name', message: 'should be at least %{count} character(s)', meta: '[count: 2, validation: :length, kind: :min, type: :string]'});
    else if (n > 100) errors.unshift({field: 'name', message: 'should be at most %{count} character(s)', meta: '[count: 100, validation: :length, kind: :max, type: :string]'});
  }
  if ('sku' in changes && !/^[A-Z]{3}-\d{4}$/.test(changes.sku)) errors.unshift({field: 'sku', message: 'has invalid format', meta: '[validation: :format]'});
  if ('price' in changes && !(changes.price.value > 0)) errors.unshift({field: 'price', message: 'must be greater than %{number}', meta: '[validation: :number, kind: :greater_than, number: Decimal.new("0")]'});
  return {changes, errors, valid: errors.length === 0};
};

const exValue = (field, v) => field === 'price' ? `Decimal.new("${v.text}")` : typeof v === 'string' ? JSON.stringify(v) : v === null ? 'nil' : String(v);
const changesText = changes => `%{${Object.entries(changes).map(([k, v]) => `${k}: ${exValue(k, v)}`).join(', ')}}`;
const errorsText = errors => errors.length ? `[\n${errors.map(e => `    ${e.field}: {"${e.message}", ${e.meta}}`).join(',\n')}\n  ]` : '[]';
const changesetText = (cs, action, changes = cs.changes) => `#Ecto.Changeset<\n  action: ${action},\n  changes: ${changesText(changes)},\n  errors: ${errorsText(cs.errors)},\n  data: #Shop.Catalog.Product<>,\n  valid?: ${cs.errors.length === 0},\n  ...\n>`;

if ($('#desk')) {
  const SEED_ROWS = [{id: 1, name: 'Pen', sku: 'PEN-0001', stock: 40}, {id: 2, name: 'Pencil', sku: 'PCL-0001', stock: 3}, {id: 3, name: 'Hammer', sku: 'HAM-0001', stock: 2}];
  const PRESETS = {
    ok: ['Ruler', 'RUL-0001', '2.50', '4'],
    bad: ['P', 'bad', '-1', ''],
    text: ['Ruler', 'RUL-0002', 'abc', 'five'],
    dup: ['Pen copy', 'PEN-0001', '1.50', '1'],
    neg: ['Ruler', 'RUL-0003', '2.50', '-3'],
    both: ['Pen copy', 'PEN-0001', '1.50', '-1']
  };
  const KINDS = {
    all: {label: 'Repo.all(Product)', hold: 30, sql: 'SELECT p0."id", p0."name", p0."sku", ... FROM "products" AS p0'},
    report: {label: 'a report', hold: 2000, sql: 'SELECT pg_sleep(2)'},
    tx: {label: 'Repo.transact', hold: Infinity, sql: 'begin'},
    overload: {label: 'SELECT pg_sleep(0.1)', hold: 100, sql: 'SELECT pg_sleep(0.1)'},
    insert: {label: 'Repo.insert', hold: 5, sql: ''}
  };
  const INSERT_SQL = 'INSERT INTO "products" ("name","status","sku","price","stock","lock_version","inserted_at","updated_at") VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING "id"';
  const els = {flow: new Map($$('#rd-flow li').map(li => [li.dataset.st, li])), rows: $('#rd-rows'), conns: $('#rd-conns'), queue: $('#rd-queue'), codel: $('#rd-codel'), clock: $('#rd-clock'), count: $('#rd-count'), log: $('#rd-log'), cs: $('#rd-cs'), sql: $('#rd-sql'), result: $('#rd-result')};
  let rows = SEED_ROWS.map(r => ({...r}));
  let nextId = 4;
  let pool;
  let seen = 0;
  let speed = 1;
  let inserts = new Map();
  let batch = null;
  let lastInsert = null;

  const settings = () => ({size: Number($('#rd-size').value), target: Number($('#rd-target').value), interval: Number($('#rd-interval').value)});
  const secs = t => `${(t / 1000).toFixed(3)} s`;
  const ms = t => `${Math.round(t).toLocaleString('en')} ms`;
  const log = (msg, kind = 'sys') => {
    const li = document.createElement('li');
    li.className = `k-${kind}`;
    li.innerHTML = `<span class="who">${esc(pool ? secs(pool.t) : '')}</span><span class="msg">${fmt(msg)}</span>`;
    els.log.append(li);
    while (els.log.children.length > 300) els.log.firstElementChild.remove();
    els.log.scrollTop = els.log.scrollHeight;
  };
  const stamp = () => `~U[${new Date().toISOString().slice(0, 19).replace('T', ' ')}Z]`;
  const flow = (on, bad = false) => {
    for (const [k, li] of els.flow) {
      li.classList.toggle('on', on.includes(k) && !bad);
      li.classList.toggle('bad', on.includes(k) && bad);
    }
  };
  const label = c => `caller ${c.id}`;
  const out = (el, text, bad) => {
    el.textContent = text;
    el.classList.toggle('bad', Boolean(bad));
  };

  const renderRows = (flash = null) => {
    els.rows.innerHTML = rows.map(r => `<tr class="${r.id === flash ? 'flash' : ''}"><td>${r.id}</td><td>${esc(r.name)}</td><td>${esc(r.sku)}</td><td>${r.stock}</td></tr>`).join('');
  };
  const renderPool = () => {
    const p = pool;
    els.clock.textContent = `Pool time ${secs(p.t)}. The pool is ${p.status === 'ready' ? 'ready: it has a free connection or no waiting caller' : 'busy: callers wait in the queue'}.`;
    els.conns.innerHTML = p.conns.map(c => {
      if (c.state === 'reconnect') return `<li class="cn-bad"><span>connection ${c.id}: connects again</span></li>`;
      if (c.state === 'idle') return `<li class="cn-free"><span>connection ${c.id}: free</span></li>`;
      const caller = p.callers.get(c.caller);
      const held = p.t - caller.checkout;
      const buttons = caller.kind === 'tx' ? `<span class="cn-btns"><button type="button" data-end="committed" data-id="${caller.id}">Commit</button><button type="button" data-end="rolledback" data-id="${caller.id}">Roll back</button></span>` : '';
      return `<li class="${caller.kind === 'tx' && held > POOL_TIMEOUT * 0.8 ? 'cn-warn' : ''}"><span>connection ${c.id}: ${esc(label(caller))}, ${esc(KINDS[caller.kind].label)}, held ${ms(held)}${caller.kind === 'tx' ? ` of ${ms(POOL_TIMEOUT)}` : ''}</span>${buttons}</li>`;
    }).join('');
    els.queue.innerHTML = p.queue.map(e => {
      const caller = p.callers.get(e.caller);
      const wait = p.t - e.sent;
      const cls = wait > p.target * 2 ? 'q-bad' : wait > p.target ? 'q-warn' : '';
      return `<li class="${cls}"><span>${esc(label(caller))}, ${esc(KINDS[caller.kind].label)}: waits ${ms(wait)}</span></li>`;
    }).join('') || '<li class="empty">No caller waits.</li>';
    els.codel.innerHTML = `queue_target ${ms(p.target)}, queue_interval ${ms(p.interval)}. The shortest wait that the pool recorded in this interval: ${ms(p.codel.delay)}. The next interval starts at ${secs(p.codel.next)}. Slow mode: <b class="${p.codel.slow ? 'slow-on' : ''}">${p.codel.slow ? `on, callers that wait longer than ${ms(p.target * 2)} are dropped` : 'off'}</b>.`;
    const all = [...p.callers.values()];
    els.count.textContent = `Served: ${all.filter(c => ['ok', 'committed', 'rolledback'].includes(c.state)).length}. Dropped from the queue: ${all.filter(c => c.state === 'dropped').length}. Disconnected at the timeout: ${all.filter(c => c.state === 'failed').length}.`;
  };

  const finishInsert = (caller, ins) => {
    const cs = ins.cs;
    const stock = 'stock' in cs.changes ? cs.changes.stock : 0;
    const full = {name: cs.changes.name, status: ':draft', sku: cs.changes.sku, price: cs.changes.price, stock, lock_version: 1};
    const fullText = `%{name: ${JSON.stringify(full.name)}, status: :draft, sku: ${JSON.stringify(full.sku)}, price: Decimal.new("${full.price.text}"), stock: ${stock}, lock_version: 1}`;
    let violation = null;
    if (stock < 0) violation = {name: 'stock_must_not_be_negative', type: 'check', field: 'stock', message: 'is invalid', fn: 'check_constraint', code: '23514 (check_violation)'};
    else if (rows.some(r => r.sku === full.sku)) violation = {name: 'products_sku_index', type: 'unique', field: 'sku', message: 'has already been taken', fn: 'unique_constraint', code: '23505 (unique_violation)'};
    if (!violation) {
      const id = nextId++;
      rows.push({id, name: full.name, sku: full.sku, stock});
      renderRows(id);
      flow(['constraint', 'result']);
      out(els.result, `{:ok,\n %Shop.Catalog.Product{\n   __meta__: #Ecto.Schema.Metadata<:loaded, "products">,\n   id: ${id},\n   name: ${JSON.stringify(full.name)},\n   sku: ${JSON.stringify(full.sku)},\n   price: Decimal.new("${full.price.text}"),\n   stock: ${stock},\n   status: :draft,\n   lock_version: 1,\n   ...\n }}`, false);
      log(`PostgreSQL returns the new id ${id}. \`Repo.insert/2\` returns \`{:ok, %Product{id: ${id}}}\`.`, 'ok');
      return;
    }
    log(`PostgreSQL refuses the row: ERROR ${violation.code} on the constraint "${violation.name}".`, 'err');
    if (ins.constraints) {
      const errors = [{field: violation.field, message: violation.message, meta: `[constraint: :${violation.type}, constraint_name: "${violation.name}"]`}];
      flow(['constraint', 'result'], true);
      out(els.result, `{:error,\n ${changesetText({errors}, ':insert', {}).replace(/changes: %\{\}/, `changes: ${fullText}`).replace(/\n/g, '\n ')}}`, true);
      log(`\`${violation.fn}\` in the changeset matches "${violation.name}". \`Repo.insert/2\` returns \`{:error, changeset}\` with \`${violation.field}: "${violation.message}"\`.`, 'err');
    } else {
      flow(['constraint', 'result'], true);
      out(els.result, `** (Ecto.ConstraintError) constraint error when attempting to insert struct:\n\n    * "${violation.name}" (${violation.fn})\n\nIf you would like to stop this constraint violation from raising an\nexception and instead add it as an error to your changeset, please\ncall \`${violation.fn}/3\` on your changeset with the constraint\n\`:name\` as an option.`, true);
      log(`No constraint function in the changeset matches "${violation.name}", so \`Repo.insert/2\` raises \`Ecto.ConstraintError\`.`, 'err');
    }
  };

  const handleEvents = () => {
    const p = pool;
    while (seen < p.events.length) {
      const ev = p.events[seen++];
      const caller = ev.caller ? p.callers.get(ev.caller) : null;
      const quiet = caller && caller.kind === 'overload';
      const ins = caller && inserts.get(caller.id);
      if (ev.kind === 'queue') {
        if (!quiet) log(`${label(caller)}, ${KINDS[caller.kind].label}: all connections are busy, so it waits in the queue.`);
        if (ins && ins === lastInsert) flow(['queue']);
      } else if (ev.kind === 'checkout') {
        if (!quiet) log(`${label(caller)} gets connection ${ev.conn} after ${ms(ev.delay)} in the queue and sends \`${caller.kind === 'insert' ? 'INSERT INTO "products" ...' : KINDS[caller.kind].sql}\`.`);
        if (ins && ins === lastInsert) flow(['checkout', 'sql']);
      } else if (ev.kind === 'ok') {
        if (!quiet) log(`${label(caller)} gives connection ${ev.conn} back to the pool.`);
        if (ins) finishInsert(caller, ins);
      } else if (ev.kind === 'committed' || ev.kind === 'rolledback') {
        log(`${label(caller)} sends \`${ev.kind === 'committed' ? 'commit' : 'rollback'}\` and gives connection ${ev.conn} back to the pool.`, 'ok');
      } else if (ev.kind === 'drop') {
        log(`The pool drops ${label(caller)}: \`** (DBConnection.ConnectionError) connection not available and request was dropped from queue after ${Math.round(ev.delay)}ms\`.`, 'err');
        if (ins) {
          if (ins === lastInsert) flow(['queue', 'result'], true);
          out(els.result, `** (DBConnection.ConnectionError) [Elixir.Shop.Repo] connection not available and request was dropped from queue after ${Math.round(ev.delay)}ms. This means requests are coming in and your connection pool cannot serve them fast enough.`, true);
        }
      } else if (ev.kind === 'deadline') {
        log(`${label(caller)} held connection ${ev.conn} for 15,000 ms. The pool disconnects it: \`client timed out because it queued and checked out the connection for longer than 15000ms\`. The next statement of the transaction raises \`DBConnection.ConnectionError\`.`, 'err');
      } else if (ev.kind === 'reconnected') {
        log(`Connection ${ev.conn} connects to PostgreSQL again and comes back to the pool.`);
      } else if (ev.kind === 'slow-on') {
        log(`The shortest wait of the last interval was longer than queue_target, ${ms(p.target)}. The pool goes into slow mode: it drops each caller that waits longer than ${ms(p.target * 2)}.`, 'err');
      } else if (ev.kind === 'slow-off') {
        log(`The shortest wait of the last interval was not longer than queue_target. Slow mode ends.`, 'ok');
      }
    }
    if (batch && batch.every(id => ['ok', 'dropped', 'failed'].includes(p.callers.get(id).state))) {
      const states = batch.map(id => p.callers.get(id).state);
      log(`The overload ends. ${states.filter(s => s === 'ok').length} of the 60 callers were served, and ${states.filter(s => s === 'dropped').length} were dropped. The measured run in the deep dive of section 3 had 32 and 28.`, 'ok');
      batch = null;
    }
  };

  const resetPool = why => {
    pool = poolNew(settings());
    seen = 0;
    inserts = new Map();
    batch = null;
    log(why);
    renderPool();
  };
  const start = kind => {
    const caller = poolCall(pool, {kind, hold: KINDS[kind].hold});
    poolRun(pool, pool.t);
    handleEvents();
    renderPool();
    return caller;
  };

  $('#rd-callers').addEventListener('click', e => {
    const b = e.target.closest('[data-c]');
    if (!b) return;
    const c = b.dataset.c;
    if (c === 'reset') return resetPool(`The Repo starts again: pool_size ${settings().size}, queue_target ${settings().target} ms, queue_interval ${settings().interval} ms.`);
    if (c === 'fill') {
      const free = pool.idle.length;
      for (let i = 0; i < free; i++) start('tx');
      log(free ? `${free} transactions now hold all connections. Start a caller to see the queue.` : 'No connection is free.');
      return;
    }
    if (c === 'overload') {
      $('#rd-size').value = '2';
      $('#rd-target').value = '50';
      $('#rd-interval').value = '500';
      resetPool('Overload, as in the measured run in the deep dive of section 3: pool_size 2, queue_target 50 ms, queue_interval 500 ms. Sixty callers arrive, one each 25 ms, and each query takes 100 ms. The pool can serve 20 queries each second, but 40 callers arrive each second.');
      batch = [];
      for (let i = 1; i <= 60; i++) batch.push(poolCall(pool, {kind: 'overload', hold: 100}, pool.t + 25 * i).id);
      return;
    }
    start(c);
  });
  els.conns.addEventListener('click', e => {
    const b = e.target.closest('[data-end]');
    if (!b) return;
    poolEnd(pool, Number(b.dataset.id), b.dataset.end);
    handleEvents();
    renderPool();
  });
  for (const id of ['#rd-size', '#rd-target', '#rd-interval']) {
    $(id).addEventListener('change', () => resetPool(`The Repo starts again with the new settings: pool_size ${settings().size}, queue_target ${settings().target} ms, queue_interval ${settings().interval} ms.`));
  }
  $('#rd-speed').addEventListener('change', e => { speed = Number(e.target.value); });

  const fillForm = vals => {
    ['#rd-name', '#rd-sku', '#rd-price', '#rd-stock'].forEach((id, i) => { $(id).value = vals[i]; });
  };
  const insert = () => {
    const params = {name: $('#rd-name').value, sku: $('#rd-sku').value, price: $('#rd-price').value, stock: $('#rd-stock').value};
    const cs = castProduct(params);
    out(els.cs, changesetText(cs, 'nil'), !cs.valid);
    log(`\`Product.changeset/2\` casts ${JSON.stringify(params).replace(/"(\w+)":/g, '"$1" => ')} and runs the validations: ${cs.valid ? 'valid' : `${cs.errors.length} error${cs.errors.length === 1 ? '' : 's'}`}.`, cs.valid ? 'sys' : 'err');
    if (!cs.valid) {
      flow(['cast', 'validate', 'result'], true);
      out(els.sql, 'No SQL. Repo.insert/2 returns at once, because the changeset is not valid.', true);
      out(els.result, `{:error,\n ${changesetText(cs, ':insert').replace(/\n/g, '\n ')}}`, true);
      log('`Repo.insert/2` returns `{:error, changeset}` and sends no SQL.', 'err');
      lastInsert = null;
      return;
    }
    flow(['cast', 'validate']);
    const ins = {cs, constraints: $('#rd-cons').checked};
    lastInsert = ins;
    const ts = stamp();
    const c = cs.changes;
    out(els.sql, `${INSERT_SQL}\n[${JSON.stringify(c.name)}, "draft", ${JSON.stringify(c.sku)}, Decimal.new("${c.price.text}"), ${'stock' in c ? c.stock : 0}, 1, ${ts}, ${ts}]`, false);
    out(els.result, 'Waiting for a connection ...', false);
    const caller = poolCall(pool, {kind: 'insert', hold: KINDS.insert.hold});
    inserts.set(caller.id, ins);
    poolRun(pool, pool.t);
    handleEvents();
    renderPool();
  };
  $('#rd-presets').addEventListener('click', e => {
    const b = e.target.closest('[data-p]');
    if (!b) return;
    fillForm(PRESETS[b.dataset.p]);
    insert();
  });
  $('#rd-form').addEventListener('submit', e => {
    e.preventDefault();
    insert();
  });

  let last = performance.now();
  let lastDraw = 0;
  const tick = now => {
    const dt = Math.min(now - last, 250);
    last = now;
    poolRun(pool, pool.t + dt * speed);
    const before = seen;
    handleEvents();
    if (seen !== before || now - lastDraw > 100) {
      renderPool();
      lastDraw = now;
    }
    requestAnimationFrame(tick);
  };

  renderRows();
  pool = poolNew(settings());
  log('The Repo starts: pool_size 10, queue_target 50 ms, queue_interval 2,000 ms, the defaults of Ecto and DBConnection. The table has three products.');
  renderPool();
  out(els.cs, 'Select a case, or send the form.', false);
  out(els.sql, 'No SQL yet.', false);
  out(els.result, 'No result yet.', false);
  requestAnimationFrame(tick);
}

const PATH = {
  first: [
    [['planner'], '`Repo.all/2` runs in your process. The planner reads `Product.__schema__/2`, checks that `stock` is a field, and casts the value of `^limit` to `:integer`. A wrong field or a wrong type raises here, and no SQL goes out.'],
    [['cache'], 'The planner looks for the shape of the query in the query cache, an ETS table that `Shop.Repo` made when it started. This shape is not in the cache yet.'],
    [['planner', 'cache'], 'The Postgres adapter writes the SQL text, `SELECT ... WHERE (p0."stock" < $1)`, and the planner stores it in the cache with a number.'],
    [['pool'], 'Your process asks the pool process for a connection. The pool gives your process the state of a free connection. If no connection is free, your process waits in the queue.'],
    [['socket'], 'Your process sends the query on the socket of the connection. The connection does not know the statement yet, so Postgrex first prepares it as `ecto_<n>`. Then it binds `$1` to the value and executes the statement.'],
    [['pg'], 'PostgreSQL runs the statement and sends the rows back on the same socket. The rows go to your process. They never go through the pool process.'],
    [['decode'], 'Your process decodes the rows, and Ecto loads them into `%Product{}` structs.'],
    [['pool'], 'Your process gives the connection back to the pool. The telemetry event reports `queue_time`, `query_time` and `decode_time` for the call.']
  ],
  again: [
    [['planner'], 'The planner checks the fields and casts the new value of `^limit`, as on the first call.'],
    [['cache'], 'The planner finds the shape in the query cache and takes the SQL text from it. The adapter does not write the SQL again.'],
    [['pool'], 'Your process asks the pool for a connection. This time the pool gives it another connection.'],
    [['socket'], 'Each connection keeps its own prepared statements. This connection did not run the query before, so Postgrex prepares `ecto_<n>` on it first. The next call on this connection only binds and executes.'],
    [['pg'], 'PostgreSQL runs the statement and sends the rows to your process.'],
    [['decode'], 'Your process decodes the rows into `%Product{}` structs.'],
    [['pool'], 'Your process gives the connection back to the pool.']
  ]
};
if ($('#path')) {
  let mode = 'first';
  let step = 0;
  const draw = () => {
    const steps = PATH[mode];
    step = Math.max(0, Math.min(step, steps.length - 1));
    const [on, text] = steps[step];
    for (const li of $$('#path-st li')) li.classList.toggle('on', on.includes(li.dataset.s));
    $('#path-text').innerHTML = fmt(text);
    $('#path-count').textContent = `Step ${step + 1} of ${steps.length}`;
    $('#path-prev').disabled = step === 0;
    $('#path-next').disabled = step === steps.length - 1;
  };
  seg($('#path'), 'data-pc', v => { mode = v; step = 0; draw(); });
  $('#path-prev').addEventListener('click', () => { step -= 1; draw(); });
  $('#path-next').addEventListener('click', () => { step += 1; draw(); });
  draw();
}

const CAST_INPUTS = ['"5"', '"5.0"', '" 5"', '"five"', '"1"', '"true"', '"2026-12-05"', '"2026-12-05T10:00:00+02:00"', '"active"', '5', '5.5', '""'];
const ENUM_ERROR = '{:error, [validation: :inclusion, enum: ["active", "archived", "draft"]]}';
const CAST = {
  ':integer': {'"5"': '{:ok, 5}', '"1"': '{:ok, 1}', '5': '{:ok, 5}'},
  ':decimal': {'"5"': '{:ok, Decimal.new("5")}', '"5.0"': '{:ok, Decimal.new("5.0")}', '"1"': '{:ok, Decimal.new("1")}', '5': '{:ok, Decimal.new("5")}', '5.5': '{:ok, Decimal.new("5.5")}'},
  ':boolean': {'"1"': '{:ok, true}', '"true"': '{:ok, true}'},
  ':utc_datetime': {'"2026-12-05T10:00:00+02:00"': '{:ok, ~U[2026-12-05 08:00:00Z]}'},
  ':date': {'"2026-12-05"': '{:ok, ~D[2026-12-05]}', '"2026-12-05T10:00:00+02:00"': '{:ok, ~D[2026-12-05]}'},
  'Ecto.Enum, values: [:draft, :active, :archived]': {'"active"': '{:ok, :active}'},
  ':string': Object.fromEntries(CAST_INPUTS.filter(i => i.startsWith('"')).map(i => [i, `{:ok, ${i}}`]))
};
if ($('#cast')) {
  const typeSel = $('#cast-type');
  const inSel = $('#cast-in');
  typeSel.innerHTML = Object.keys(CAST).map(t => `<option>${esc(t)}</option>`).join('');
  inSel.innerHTML = CAST_INPUTS.map(i => `<option>${esc(i)}</option>`).join('');
  inSel.value = '"5.0"';
  const draw = () => {
    const t = typeSel.value;
    const i = inSel.value;
    const result = CAST[t][i] || (t.startsWith('Ecto.Enum') ? ENUM_ERROR : ':error');
    const short = t.startsWith('Ecto.Enum') ? 'status_type' : t;
    let note = result.startsWith('{:ok') ? 'In `cast/3`, the field gets this value as a change.' : 'In `cast/3`, the field gets the error `"is invalid"`, and no change.';
    if (i === '""') note = 'In `cast/3`, an empty string never reaches the type: `cast/3` replaces it with the default of the field first.';
    else if (t === ':string' && i === '" 5"') note = 'A string keeps its spaces. Only an empty or blank string becomes the default of the field.';
    else if (t === ':utc_datetime' && result.startsWith('{:ok')) note = 'The cast converts the offset to UTC. The column stores 08:00 without a time zone.';
    else if (t === ':utc_datetime' && i === '"2026-12-05"') note = 'A date alone is not a datetime. The cast needs a time too.';
    const out = $('#cast-out');
    out.innerHTML = `${esc(`Ecto.Type.cast(${short}, ${i})`)}<br>#=&gt; ${esc(result)}<br><br>${fmt(note)}`;
    out.classList.toggle('bad', !result.startsWith('{:ok'));
  };
  typeSel.addEventListener('change', draw);
  inSel.addEventListener('change', draw);
  draw();
}

const LOCK_SQL = 'UPDATE "products" SET "name" = $1, "lock_version" = $2, "updated_at" = $3 WHERE "id" = $4 AND "lock_version" = $5';
const PLAIN_SQL = 'UPDATE "products" SET "name" = $1, "updated_at" = $2 WHERE "id" = $3';
const LOCK = {
  none: {a: `${PLAIN_SQL}\n["Ruler 30 cm", ~U[...], 6]\nOne row changes.\n#=> {:ok, %Product{name: "Ruler 30 cm"}}`, b: `${PLAIN_SQL}\n["Ruler 12 in", ~U[...], 6]\nOne row changes.\n#=> {:ok, %Product{name: "Ruler 12 in"}}`, row: 'name: "Ruler 12 in"', v: 'B overwrites the change of A, and neither process sees an error. This is a lost update.', bad: true},
  raise: {a: `begin\n${LOCK_SQL}\n["Ruler 30 cm", 2, ~U[...], 6, 1]\ncommit\n#=> {:ok, %Product{lock_version: 2}}`, b: `begin\n${LOCK_SQL}\n["Ruler 12 in", 2, ~U[...], 6, 1]\nNo row changes, because lock_version is 2 now.\nrollback\n** (Ecto.StaleEntryError) attempted to update a stale struct`, row: 'name: "Ruler 30 cm", lock_version: 2', v: 'The update of B finds no row, and `Repo.update/2` raises `Ecto.StaleEntryError`. The change of A stays.', bad: true},
  field: {a: `begin\n${LOCK_SQL}\n["Ruler 30 cm", 2, ~U[...], 6, 1]\ncommit\n#=> {:ok, %Product{lock_version: 2}}`, b: `begin\n${LOCK_SQL}\n["Ruler 12 in", 2, ~U[...], 6, 1]\nNo row changes, because lock_version is 2 now.\nrollback\n#=> {:error, changeset} with lock_version: ["is stale"]`, row: 'name: "Ruler 30 cm", lock_version: 2', v: 'The update of B finds no row. With `stale_error_field`, B gets a changeset error that a form can show. The change of A stays.', bad: false}
};
if ($('#lock')) {
  const draw = k => {
    const l = LOCK[k];
    trip($('#lock-out'), [['Process A renames to "Ruler 30 cm"', l.a], ['Then process B renames to "Ruler 12 in"', l.b], ['The row after both updates', l.row]]);
    $('#lock-v').innerHTML = fmt(l.v);
    $('#lock-v').classList.toggle('bad-text', l.bad);
  };
  seg($('#lock'), 'data-l', draw);
  draw('field');
}

const QUERY_WHERE = {name: '(p0."name" ILIKE $N)', price: '(p0."price" <= $N)', status: '(p0."status" = $N)'};
const QUERY_PARAM = {name: '"%pe%"', price: 'Decimal.new("10")', status: '"active"'};
const QUERY_ARG = {name: 'name: "pe"', price: 'max_price: Decimal.new("10")', status: 'status: :active'};
const QUERY_ROWS = {
  '': ['Hammer', 'Pen', 'Pencil', 'Saw', 'Stapler'],
  name: ['Pen', 'Pencil'],
  price: ['Pen', 'Pencil', 'Stapler'],
  status: ['Hammer', 'Pen', 'Pencil'],
  'name,price': ['Pen', 'Pencil'],
  'name,status': ['Pen', 'Pencil'],
  'price,status': ['Pen', 'Pencil'],
  'name,price,status': ['Pen', 'Pencil']
};
if ($('#query')) {
  const draw = () => {
    const on = [['name', '#q-name'], ['price', '#q-price'], ['status', '#q-status']].filter(([, id]) => $(id).checked).map(([k]) => k);
    const where = on.length ? ` WHERE ${on.map((k, i) => QUERY_WHERE[k].replace('N', i + 1)).join(' AND ')}` : '';
    const code = `Catalog.search_products([${on.map(k => QUERY_ARG[k]).join(', ')}])`;
    trip($('#q-out'), [
      ['The call', code],
      ['The SQL', `SELECT p0."id", p0."name", ... FROM "products" AS p0${where} ORDER BY p0."name"`],
      ['The parameters', `[${on.map(k => QUERY_PARAM[k]).join(', ')}]`],
      ['The rows', QUERY_ROWS[on.join(',')].join(', ')]
    ]);
  };
  for (const id of ['#q-name', '#q-price', '#q-status']) $(id).addEventListener('change', draw);
  draw();
}

const PIN = [
  {label: 'p.stock < ^limit', code: 'limit = 5', sql: 'SELECT p0."name" FROM "products" AS p0 WHERE (p0."stock" < $1)', params: '[5]', note: 'The pinned value is a parameter. The SQL text is the same for each value of `limit`.'},
  {label: 'p.stock < 5', sql: 'SELECT p0."name" FROM "products" AS p0 WHERE (p0."stock" < 5)', params: '[]', note: 'The literal is part of the code, so Ecto writes it into the SQL text.'},
  {label: 'p.status == :active', sql: 'SELECT p0."name" FROM "products" AS p0 WHERE (p0."status" = \'active\')', params: '[]', note: 'Ecto dumps the atom with the type of the field and writes the string into the SQL text.'},
  {label: 'p.status == ^status', code: 'status = :active', sql: 'SELECT p0."name" FROM "products" AS p0 WHERE (p0."status" = $1)', params: '["active"]', note: 'The planner casts the pinned atom with the `Ecto.Enum` type of the field. PostgreSQL gets the string.'},
  {label: 'p.id in ^ids', code: 'ids = [1, 2, 3]', sql: 'SELECT p0."name" FROM "products" AS p0 WHERE (p0."id" = ANY($1))', params: '[[1, 2, 3]]', note: 'The whole list is one array parameter. The SQL text is the same for 3 or 3,000 ids.'},
  {label: 'p.id in [1, 2, 3]', sql: 'SELECT p0."name" FROM "products" AS p0 WHERE (p0."id" IN (1,2,3))', params: '[]', note: 'A literal list goes into the SQL text. Each other list makes other SQL text.'},
  {label: 'fragment("lower(?)", p.name) == ^"pen"', sql: 'SELECT p0."name" FROM "products" AS p0 WHERE (lower(p0."name") = $1)', params: '["pen"]', note: '`fragment/1` puts SQL text into the query. The `?` takes the place of each argument.'},
  {label: 'p.stock < ^"five"', error: '** (Ecto.Query.CastError) value `"five"` in `where` cannot be cast to type :integer in query:\n\nfrom p0 in Shop.Catalog.Product,\n  where: p0.stock < ^"five",\n  select: p0', note: 'The planner casts the value before any SQL goes out.'},
  {label: 'p.stok < 5', error: '** (Ecto.QueryError) field `stok` in `where` does not exist in schema Shop.Catalog.Product in query:\n\nfrom p0 in Shop.Catalog.Product,\n  where: p0.stok < 5,\n  select: p0\n\nDid you mean `stock`?', note: 'The planner checks the field against `__schema__/2` when the query runs, before any SQL goes out.'},
  {label: 'p.price > String.length("abc")', error: '** (Ecto.Query.CompileError) `String.length("abc")` is not a valid query expression.\n\n* If you intended to call an Elixir function or introduce a value,\n  you need to explicitly interpolate it with ^', note: 'This error comes when the code compiles. The macro accepts only the operators and functions of `Ecto.Query.API`.'}
];
if ($('#pin')) {
  listButtons($('#pin-list'), PIN, 'data-pin');
  const draw = k => {
    const x = PIN[Number(k)];
    const outEl = $('#pin-out');
    const head = `${x.code ? `${x.code}\n` : ''}from p in Product, where: ${x.label}, select: p.name`;
    const body = x.error ? x.error : `${x.sql}\nparams: ${x.params}`;
    outEl.innerHTML = `${lines(head)}<br><br>${lines(body)}<br><br>${fmt(x.note)}`;
    outEl.classList.toggle('bad', Boolean(x.error));
  };
  seg($('#pin-list'), 'data-pin', draw);
  draw('0');
}

const PR_PRODUCTS = 'SELECT p0."id", p0."name", ... FROM "products" AS p0';
const PR_ONE = 'SELECT c0."id", c0."name", c0."inserted_at", c0."updated_at", c0."id" FROM "categories" AS c0 WHERE (c0."id" = $1)';
const PR_LIST = 'SELECT c0."id", c0."name", c0."inserted_at", c0."updated_at", c0."id" FROM "categories" AS c0 WHERE (c0."id" = ANY($1))';
const PR_JOIN = 'SELECT p0."id", ..., c1."id", c1."name", c1."inserted_at", c1."updated_at" FROM "products" AS p0 INNER JOIN "categories" AS c1 ON c1."id" = p0."category_id" WHERE (p0."status" = \'active\') ORDER BY c1."name", p0."name"';
const PR_CODE = {
  loop: 'Product |> Repo.all() |> Enum.map(fn p -> Repo.preload(p, :category).category.name end)',
  list: 'Product |> Repo.all() |> Repo.preload(:category)',
  join: 'Catalog.list_active_with_category()'
};
if ($('#preload')) {
  let mode = 'loop';
  const nEl = $('#pr-n');
  const draw = () => {
    const n = Number(nEl.value);
    $('#pr-nv').textContent = `${n} product${n === 1 ? '' : 's'}`;
    let sql;
    if (mode === 'loop') {
      sql = [PR_PRODUCTS, ...Array.from({length: Math.min(n, 4)}, (_, i) => `${PR_ONE}  [${(i % 2) + 1}]`)];
      if (n > 4) sql.push(`... ${n - 4} more queries of the same shape`);
    } else if (mode === 'list') {
      sql = [PR_PRODUCTS, `${PR_LIST}  [${n === 1 ? '[1]' : '[2, 1]'}]`];
    } else {
      sql = [PR_JOIN];
    }
    const count = mode === 'loop' ? n + 1 : mode === 'list' ? 2 : 1;
    const out = $('#pr-out');
    out.innerHTML = `${esc(PR_CODE[mode])}<br><br>Queries: <b>${count}</b>${mode === 'loop' ? '. The loop sends one query for each product, after the first query.' : mode === 'list' ? '. The second query loads the categories of all products together.' : '. Each row has the columns of the product and of its category.'}`;
    out.classList.toggle('bad', mode === 'loop' && n > 1);
    $('#pr-sql').innerHTML = sql.map(s => `<li>${esc(s)}</li>`).join('');
  };
  seg($('#preload'), 'data-pr', v => { mode = v; draw(); });
  nEl.addEventListener('input', draw);
  draw();
}

const TX_INSERT = 'INSERT INTO "categories" ("name","inserted_at","updated_at") VALUES ($1,$2,$3) RETURNING "id"';
const TX = [
  {label: 'Returns {:ok, :done}', code: 'Repo.insert!(%Category{name: "Note"})\n{:ok, :done}', sql: ['begin', TX_INSERT, 'commit'], result: '{:ok, :done}', saved: true},
  {label: 'Returns {:error, :oops}', code: 'Repo.insert!(%Category{name: "Note"})\n{:error, :oops}', sql: ['begin', TX_INSERT, 'rollback'], result: '{:error, :oops}', saved: false},
  {label: 'Calls Repo.rollback(:oops)', code: 'Repo.insert!(%Category{name: "Note"})\nRepo.rollback(:oops)', sql: ['begin', TX_INSERT, 'rollback'], result: '{:error, :oops}', saved: false},
  {label: 'Raises "oops"', code: 'Repo.insert!(%Category{name: "Note"})\nraise "oops"', sql: ['begin', TX_INSERT, 'rollback'], result: '** (RuntimeError) oops', saved: false},
  {label: 'Returns :ok', code: 'Repo.insert!(%Category{name: "Note"})\n:ok', sql: ['begin', TX_INSERT, 'rollback'], result: '** (ArgumentError) expected to return {:ok, _} or {:error, _}, got: :ok', saved: false},
  {label: 'An inner Repo.transact fails', code: 'Repo.insert!(%Category{name: "Note"})\ninner = Repo.transact(fn -> {:error, :inner} end)\n{:ok, inner}', sql: ['begin', TX_INSERT, 'rollback'], result: '{:error, :rollback}', saved: false, note: 'The inner call starts no savepoint. Its failure marks the whole transaction for rollback.'},
  {label: 'A constraint error, then one more insert', code: '{:error, _} = Catalog.create_product(%{sku: "HAM-0001", ...})\nRepo.insert!(%Category{name: "Note"})\n{:ok, :noted}', sql: ['begin', 'INSERT INTO "products" ...  (fails: unique index)', `${TX_INSERT}  (fails)`, 'rollback'], result: '** (Postgrex.Error) ERROR 25P02 (in_failed_sql_transaction) current transaction is aborted, commands ignored until end of transaction block', saved: false, note: 'The first error aborts the transaction in PostgreSQL. Each later statement fails.'},
  {label: 'The same, with mode: :savepoint', code: '{:error, _} = Repo.insert(changeset, mode: :savepoint)\nRepo.insert!(%Category{name: "Note"})\n{:ok, :noted}', sql: ['begin', 'INSERT INTO "products" ...  (fails: unique index)', TX_INSERT, 'commit'], result: '{:ok, :noted}', saved: true, note: 'Postgrex sends the savepoint statements together with the INSERT, so the log does not show them. After the failure, PostgreSQL rolls back to the savepoint, and the transaction stays usable.'}
];
if ($('#tx')) {
  listButtons($('#tx-list'), TX, 'data-tx');
  const draw = k => {
    const x = TX[Number(k)];
    trip($('#tx-out'), [['The function', x.code], ['The SQL in the log', x.sql.join('\n')], ['The result', `${x.result}\n\nThe category "Note" is ${x.saved ? 'saved' : 'not saved'}.${x.note ? `\n\n${x.note}` : ''}`]]);
    $('#tx-out').lastElementChild.classList.toggle('tx-bad', !x.saved);
  };
  seg($('#tx-list'), 'data-tx', draw);
  draw('0');
}

const REV_MSG = cmd => `** (Ecto.MigrationError) cannot reverse migration command: ${cmd}. You will need to explicitly define up/0 and down/0 in your migration`;
const REV = [
  {label: 'create table(:labels) do ... end', back: 'drop table(:labels)', sql: 'DROP TABLE "labels"'},
  {label: 'create index(:labels, [:name])', back: 'drop index(:labels, [:name])', sql: 'DROP INDEX "labels_name_index"'},
  {label: 'create constraint(:labels, :name_not_empty, check: "name <> \'\'")', back: 'drop constraint(:labels, :name_not_empty)', sql: 'ALTER TABLE "labels" DROP CONSTRAINT "name_not_empty"'},
  {label: 'alter table(:labels) do add :color, :string end', back: 'alter table(:labels) do remove :color end', sql: 'ALTER TABLE "labels" DROP COLUMN "color"'},
  {label: 'alter table(:labels) do remove :name, :string end', back: 'alter table(:labels) do add :name, :string end', sql: 'ALTER TABLE "labels" ADD COLUMN "name" varchar(255)', note: 'The column comes back empty. The rollback cannot bring back the data.'},
  {label: 'alter table(:labels) do remove :color end', error: REV_MSG('alter table labels'), note: 'Without the type, Ecto does not know how to add the column again.'},
  {label: 'alter table(:products) do modify :name, :text, from: :string end', back: 'alter table(:products) do modify :name, :string, from: :text end', note: 'The `from:` option gives Ecto the old type.'},
  {label: 'alter table(:products) do modify :name, :text end', error: REV_MSG('alter table products'), note: 'Without `from:`, Ecto does not know the old type.'},
  {label: 'rename table(:labels), to: table(:stickers)', back: 'rename table(:stickers), to: table(:labels)', sql: 'ALTER TABLE "stickers" RENAME TO "labels"'},
  {label: 'execute("UPDATE products SET stock = 0 WHERE stock IS NULL")', error: REV_MSG('execute "UPDATE products SET stock = 0 WHERE stock IS NULL"'), note: 'Ecto cannot know the reverse of your SQL. Use `execute/2`, or `up/0` and `down/0`.'},
  {label: 'execute("CREATE EXTENSION IF NOT EXISTS citext", "DROP EXTENSION IF EXISTS citext")', back: 'execute("DROP EXTENSION IF EXISTS citext")', sql: 'DROP EXTENSION IF EXISTS citext'},
  {label: 'drop table(:tags_old)', error: REV_MSG('drop table tags_old'), note: 'A drop does not record the columns, so Ecto cannot create the table again.'}
];
if ($('#reverse')) {
  listButtons($('#rev-list'), REV, 'data-rev');
  const draw = k => {
    const x = REV[Number(k)];
    const outEl = $('#rev-out');
    const body = x.error ? x.error : `Ecto runs: ${x.back}${x.sql ? `\nSQL: ${x.sql}` : ''}`;
    outEl.innerHTML = `${lines(body)}${x.note ? `<br><br>${fmt(x.note)}` : ''}`;
    outEl.classList.toggle('bad', Boolean(x.error));
  };
  seg($('#rev-list'), 'data-rev', draw);
  draw('0');
}

const SANDBOX = {
  test: ['Repo.aggregate(Category, :count)', '#=> 1', '`start_owner!/2` starts an owner process, an `Agent` that checks out the connection and allows the test process.', false],
  task: ['Task.async(fn -> Repo.aggregate(Category, :count) end) |> Task.await()', '#=> 1', 'The task has the test process in `$callers`, so the sandbox gives it the connection of the test.', false],
  spawn: ['spawn(fn -> Repo.aggregate(Category, :count) end)', '** (DBConnection.OwnershipError) cannot find ownership process for #PID<...>\n(Shop.Repo) using mode :manual.', 'A process from `spawn/1` has no link to the test in the sandbox.', true],
  allow: ['pid = spawn(...)\nSandbox.allow(Repo, self(), pid)', '#=> 1', 'The allowance gives the process the connection of the test. The test can still run with `async: true`.', false],
  genserver: ['GenServer.call(MyApp.Worker, :count)', '** (DBConnection.OwnershipError) cannot find ownership process for #PID<...>\n(Shop.Repo) using mode :manual.', 'The application started the GenServer, not the test. Give it an allowance, or use shared mode. This case is not in the example.', true],
  shared: ['spawn(fn -> Repo.aggregate(Category, :count) end), with async: false', '#=> 1', 'In shared mode, each process uses the connection of the test. The module cannot run in parallel with other modules.', false]
};
if ($('#sandbox')) {
  const draw = k => {
    const [code, result, note, bad] = SANDBOX[k];
    const outEl = $('#sb-out');
    outEl.innerHTML = `${lines(code)}<br>${lines(result)}<br><br>${fmt(note)}`;
    outEl.classList.toggle('bad', bad);
  };
  seg($('#sandbox'), 'data-sb', draw);
  draw('test');
}
}
