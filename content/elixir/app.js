{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const num = n => n.toLocaleString('en-US');
const seg = (root, attr, pick) => {
  root.addEventListener('click', e => {
    const b = e.target.closest(`button[${attr}]`);
    if (!b || !root.contains(b)) return;
    for (const x of $$(`button[${attr}]`, root)) x.setAttribute('aria-pressed', String(x === b));
    pick(b.getAttribute(attr));
  });
};
const trip = rows => rows.map(([t, c]) => `<div><b>${esc(t)}</b>${fmt(c).replace(/\n/g, '<br>')}</div>`).join('');

const BUDGET = 4000;
const TICK_REDS = 500;
const HEAP_SIZES = [233, 376, 610, 987, 1598, 2586, 4185, 6772];
const MAX_PROCS = 12;
const RESTART_LIMIT = 3;
const RESTART_WINDOW = 5000;
const BASE_LIVE = {sup: 40, counter: 12, worker: 20, busy: 4};
const START_COST = {sup: 0, counter: 120, worker: 60, busy: Infinity};
const JOB_GARBAGE = 30;
const MESSAGES = {
  increment: {label: ':increment', words: 0},
  get: {label: '{:get, self()}', words: 3},
  map: {label: '%{id: 7, name: "Ann", roles: [:admin, :dev]}', words: 17},
  list: {label: 'Enum.to_list(1..100)', words: 200},
  big: {label: 'big', words: 8, bin: 'big'},
  cast: {label: '{:"$gen_cast", :increment}', words: 3, gen: 'cast'},
  call: {label: '{:"$gen_call", {shell, [:alias | ref]}, :get}', words: 12, gen: 'call'}
};
const pidText = n => `#PID<0.${n}.0>`;
const procName = p => p.name ? `${p.pid} (${p.name})` : p.pid;

const deskLog = (s, text, kind = 'sys') => {
  s.log = [{n: s.logN++, tick: s.ticks, text, kind}, ...s.log].slice(0, 60);
};
const findProc = (s, pid) => s.procs.find(p => p.pid === pid);
const findCounter = s => s.procs.find(p => p.kind === 'counter');
const findSup = s => s.procs.find(p => p.kind === 'sup');
const nextHeapSize = size => HEAP_SIZES.find(h => h > size) || size * 2;

const addProc = (s, kind, name, sched) => {
  const p = {pid: pidText(s.nextPid++), name, kind, status: 'waiting', sched, mailbox: [], used: BASE_LIVE[kind], live: BASE_LIVE[kind], size: HEAP_SIZES[0], gcs: 0, reds: 0, work: 0, job: null, refs: [], count: 0};
  s.procs.push(p);
  return p;
};

const deskInit = () => {
  const s = {nextPid: 120, procs: [], scheds: [{id: 1, cur: null, used: 0, queue: []}, {id: 2, cur: null, used: 0, queue: []}], bins: [{id: 'big', bytes: 1000, refs: 1, shell: true}], restarts: [], stopped: false, log: [], logN: 0, ticks: 0};
  addProc(s, 'sup', 'Greeter.Supervisor', 1);
  addProc(s, 'counter', 'Counter', 2);
  s.nextPid = 150;
  deskLog(s, 'The application `Greeter` runs. `Greeter.Supervisor` and `Counter` wait in `receive`, so they are in no run queue.');
  return s;
};

const dropRef = (s, binId) => {
  const b = s.bins.find(x => x.id === binId);
  if (!b) return;
  b.refs -= 1;
  if (b.refs === 0) {
    s.bins = s.bins.filter(x => x !== b);
    deskLog(s, `The reference count of \`${b.id}\` is 0. The BEAM frees its ${num(b.bytes)} bytes.`, 'ok');
  }
};

const unqueue = (s, pid) => {
  for (const sc of s.scheds) {
    sc.queue = sc.queue.filter(x => x !== pid);
    if (sc.cur === pid) { sc.cur = null; sc.used = 0; }
  }
};

const wake = (s, p) => {
  if (p.status !== 'waiting') return;
  p.status = 'runnable';
  s.scheds[p.sched - 1].queue.push(p.pid);
  deskLog(s, `${procName(p)} has a message. It goes to the end of the run queue of scheduler ${p.sched}.`);
};

const exitProc = (s, p, reason) => {
  unqueue(s, p.pid);
  const lost = p.mailbox.length;
  for (const m of p.mailbox) if (m.bin) dropRef(s, m.bin);
  for (const r of p.refs) dropRef(s, r.bin);
  s.procs = s.procs.filter(x => x !== p);
  deskLog(s, `${procName(p)} exits with \`${reason}\`. The BEAM frees its heap of ${num(p.size)} words at once, without a collection.${lost ? ` ${lost} message${lost === 1 ? '' : 's'} in its mailbox ${lost === 1 ? 'is' : 'are'} lost.` : ''}`, 'err');
  return lost;
};

const collect = (s, p) => {
  const before = p.used;
  const dead = p.refs.filter(r => !r.live);
  p.refs = p.refs.filter(r => r.live);
  p.used = p.live;
  p.gcs += 1;
  let grow = '';
  if (p.live > 0.75 * p.size) {
    p.size = nextHeapSize(p.size);
    grow = ` More than 75% is live, so the heap grows to ${num(p.size)} words.`;
  }
  deskLog(s, `${procName(p)} has a full heap. It collects only its own heap: ${num(before)} words become ${num(p.used)} live words.${grow} The other processes continue to run.`);
  for (const r of dead) {
    deskLog(s, `The collection drops a dead reference to \`${r.bin}\`.`);
    dropRef(s, r.bin);
  }
};

const handleCost = (p, m) => {
  if (m.kind === 'exit') return 500;
  if (p.kind === 'counter') return m.gen === 'cast' ? 150 : m.gen === 'call' ? 200 : 300;
  return 300;
};

const receive = (s, p) => {
  const m = p.mailbox.shift();
  p.used += m.words;
  p.live += m.words;
  if (m.bin) p.refs.push({bin: m.bin, live: true});
  p.job = m;
  p.work = handleCost(p, m);
  if (p.used > p.size) collect(s, p);
};

const restartCounter = (s, sup, now) => {
  s.restarts = s.restarts.filter(t => now - t < RESTART_WINDOW);
  if (s.restarts.length >= RESTART_LIMIT) {
    s.stopped = true;
    deskLog(s, `\`Greeter.Supervisor\` had ${RESTART_LIMIT} restarts in the last 5 seconds. It does not start \`Counter\` again.`, 'err');
    exitProc(s, sup, ':shutdown');
    deskLog(s, 'The application `Greeter` stops. Select Reset to start it again.', 'err');
    return;
  }
  s.restarts.push(now);
  const c = addProc(s, 'counter', 'Counter', sup.sched);
  c.status = 'runnable';
  c.work = START_COST.counter;
  s.scheds[c.sched - 1].queue.push(c.pid);
  deskLog(s, `\`Greeter.Supervisor\` starts a new \`Counter\`: ${c.pid}, with the count 0 and an empty mailbox. Restarts in the last 5 seconds: ${s.restarts.length} of ${RESTART_LIMIT}.`, 'ok');
};

const finish = (s, p, now) => {
  const m = p.job;
  p.job = null;
  if (!m) return;
  p.live -= m.words;
  p.used += JOB_GARBAGE;
  for (const r of p.refs) r.live = false;
  if (m.kind === 'exit') {
    restartCounter(s, p, now);
  } else if (p.kind === 'counter' && m.gen === 'cast') {
    p.count += 1;
    deskLog(s, `\`Counter\`: \`handle_cast(:increment, ${p.count - 1})\` returns \`{:noreply, ${p.count}}\`.`);
  } else if (p.kind === 'counter' && m.gen === 'call') {
    deskLog(s, `\`Counter\` replies \`${p.count}\` to the alias of the shell. \`Counter.get()\` returns \`${p.count}\`.`, 'ok');
  } else if (p.kind === 'counter') {
    deskLog(s, `\`Counter\` has no \`handle_info/2\` for \`${m.label}\`. The default from \`use GenServer\` logs the message and drops it.`, 'err');
  } else {
    deskLog(s, `${procName(p)} receives \`${m.label}\` and loops.`);
  }
  if (findProc(s, p.pid) && p.used > p.size) collect(s, p);
};

const deskTick = (s0, now) => {
  const s = structuredClone(s0);
  s.ticks += 1;
  for (const sc of s.scheds) {
    let budget = TICK_REDS;
    while (budget > 0) {
      if (!sc.cur) {
        if (!sc.queue.length) {
          const other = s.scheds.find(o => o !== sc && o.queue.length);
          if (!other) break;
          const pid = other.queue.shift();
          findProc(s, pid).sched = sc.id;
          sc.queue.push(pid);
          deskLog(s, `Scheduler ${sc.id} has an empty run queue. It takes ${procName(findProc(s, pid))} from the run queue of scheduler ${other.id}.`);
        }
        sc.cur = sc.queue.shift();
        sc.used = 0;
        findProc(s, sc.cur).status = 'running';
      }
      const p = findProc(s, sc.cur);
      if (p.work === 0) {
        if (p.mailbox.length) {
          receive(s, p);
        } else {
          p.status = 'waiting';
          sc.cur = null;
          sc.used = 0;
          deskLog(s, `${procName(p)} waits in \`receive\`. It leaves the run queue and uses no CPU.`);
          continue;
        }
      }
      const step = Math.min(budget, p.work, BUDGET - sc.used);
      p.work -= step;
      p.reds += step;
      sc.used += step;
      budget -= step;
      if (p.work === 0) finish(s, p, now);
      if (sc.cur !== p.pid) continue;
      if (sc.used >= BUDGET) {
        p.status = 'runnable';
        sc.queue.push(p.pid);
        sc.cur = null;
        sc.used = 0;
        deskLog(s, `Scheduler ${sc.id} preempts ${procName(p)} after ${num(BUDGET)} reductions. It goes to the end of the run queue.`);
      }
    }
  }
  return s;
};

const liveCount = s => s.procs.length;

const deskSpawn = (s0, kind) => {
  const s = structuredClone(s0);
  if (liveCount(s) >= MAX_PROCS) {
    deskLog(s, `The desk shows a maximum of ${MAX_PROCS} processes. Kill some busy loops first.`, 'err');
    return s;
  }
  const load = sc => sc.queue.length + (sc.cur ? 1 : 0);
  const sched = load(s.scheds[1]) < load(s.scheds[0]) ? 2 : 1;
  const p = addProc(s, kind, kind === 'busy' ? 'Spin.forever/0' : '', sched);
  p.status = 'runnable';
  p.work = START_COST[kind];
  s.scheds[sched - 1].queue.push(p.pid);
  deskLog(s, `\`spawn/1\` returns ${p.pid}. The new process goes to the run queue of scheduler ${sched}.`);
  return s;
};

const deskKillBusy = s0 => {
  const s = structuredClone(s0);
  const busy = s.procs.filter(p => p.kind === 'busy');
  if (!busy.length) deskLog(s, 'No busy loop runs.');
  for (const p of busy) exitProc(s, p, ':killed');
  return s;
};

const deskSend = (s0, target, key) => {
  const s = structuredClone(s0);
  const p = target === 'Counter' ? findCounter(s) : findProc(s, target);
  const m = {...MESSAGES[key]};
  if (!p) {
    deskLog(s, target === 'Counter' ? 'No process has the name `Counter`. `send/2` to a name that nobody registered raises `ArgumentError` in the shell.' : `${target} does not exist any more. \`send/2\` to a dead pid does nothing.`, 'err');
    return s;
  }
  if (m.bin) {
    const b = s.bins.find(x => x.id === m.bin);
    if (!b) {
      deskLog(s, '`big` is `nil` now. The shell has no binary to send.', 'err');
      return s;
    }
    b.refs += 1;
    p.mailbox.push(m);
    deskLog(s, `\`send/2\` copies 8 words into the mailbox of ${procName(p)}: a new reference to \`big\`. The ${num(b.bytes)} bytes stay in the shared area. References: ${b.refs}.`, 'cmd');
  } else {
    p.mailbox.push(m);
    deskLog(s, `\`send/2\` copies ${m.words} word${m.words === 1 ? '' : 's'} of \`${m.label}\` into the mailbox of ${procName(p)}.${m.words === 0 ? ' An atom is an immediate value: it fits in the word of the message.' : ''}`, 'cmd');
  }
  if (p.kind === 'busy') deskLog(s, `${procName(p)} never runs \`receive\`. Its mailbox grows.`, 'err');
  wake(s, p);
  return s;
};

const deskGen = (s0, key) => {
  const s = structuredClone(s0);
  const c = findCounter(s);
  if (!c) {
    deskLog(s, key === 'cast'
      ? 'No process has the name `Counter`. `GenServer.cast/2` returns `:ok` and drops the message.'
      : 'No process has the name `Counter`. `GenServer.call/3` exits the shell with `{:noproc, {GenServer, :call, [Counter, :get, 5000]}}`.', 'err');
    return s;
  }
  const m = {...MESSAGES[key]};
  c.mailbox.push(m);
  deskLog(s, key === 'cast'
    ? `\`Counter.increment()\` sends \`${m.label}\`, 3 words, and returns \`:ok\` at once.`
    : `\`Counter.get()\` monitors \`Counter\` and sends \`${m.label}\`, 12 words. The shell waits for the reply.`, 'cmd');
  wake(s, c);
  return s;
};

const deskCrash = s0 => {
  const s = structuredClone(s0);
  const c = findCounter(s);
  if (!c) {
    deskLog(s, 'No process has the name `Counter`. `Process.whereis(Counter)` returns `nil`.', 'err');
    return s;
  }
  deskLog(s, `\`Process.exit(${c.pid}, :kill)\` stops \`Counter\` at once. \`:kill\` cannot be trapped.`, 'cmd');
  exitProc(s, c, ':killed');
  const sup = findSup(s);
  if (sup) {
    sup.mailbox.push({label: `{:EXIT, ${c.pid}, :killed}`, words: 4, kind: 'exit'});
    deskLog(s, `The link sends an exit signal to \`Greeter.Supervisor\`. It traps exits, so the signal becomes the message \`{:EXIT, ${c.pid}, :killed}\`.`);
    wake(s, sup);
  }
  return s;
};

const deskDropBig = s0 => {
  const s = structuredClone(s0);
  const b = s.bins.find(x => x.id === 'big');
  if (!b || !b.shell) {
    deskLog(s, 'The shell has no reference to `big`.');
    return s;
  }
  b.shell = false;
  deskLog(s, '`big = nil`: the shell drops its reference.', 'cmd');
  dropRef(s, 'big');
  return s;
};

const SLICE_REDS = {counter: 150};
const sliceTimeline = (loops, mode) => {
  const items = [];
  for (let i = 1; i <= loops; i += 1) items.push({who: `loop ${i}`, reds: BUDGET});
  if (mode === 'coop' && loops > 0) {
    return {items: [{who: 'loop 1', reds: Infinity}], waited: Infinity};
  }
  items.push({who: 'Counter', reds: SLICE_REDS.counter, counter: true});
  for (let i = 1; i <= Math.min(loops, 2); i += 1) items.push({who: `loop ${i}`, reds: BUDGET});
  return {items, waited: loops * BUDGET};
};

const COPY = {
  atom: ['`:increment`', 0, 0, 'Nothing. An atom is an immediate value: it fits in the word of the message.', 'Nothing to copy.'],
  get: ['`{:get, self()}`', 3, 3, 'Nothing. The pid of this node is an immediate value inside the tuple.', 'The BEAM copies the tuple: 3 words.'],
  map: ['`%{id: 7, name: "Ann", roles: [:admin, :dev]}`', 17, 17, 'Nothing.', 'The BEAM copies the map, the keys, the binary "Ann" and the list: 17 words.'],
  list: ['`Enum.to_list(1..100)`', 200, 200, 'Nothing.', 'The BEAM copies each cell of the list: 2 words for each of 100 elements.'],
  b64: ['`String.duplicate("a", 64)`', 10, 10, 'Nothing. A binary of up to 64 bytes is on the heap.', 'The BEAM copies the 64 bytes and 2 header words.'],
  b1000: ['`String.duplicate("a", 1000)`', 8, 8, 'The 1,000 bytes. They stay in the shared binary area, and the reference count goes from 1 to 2.', 'The BEAM copies only the reference: 8 words for 1,000 bytes.'],
  pair: ['`{list, list}`, with a list of 100 numbers', 203, 403, 'Nothing. The copy does not keep shared parts.', 'The receiver gets two separate lists: 403 words for 203 words on the sender heap.']
};

const CMP_VALUES = ['1', '1.0', ':a', '"a"', '{1}', '[1]', '%{}', 'nil', '~D[2026-02-01]', '~D[2025-12-31]'];
const CMP_RESULTS = [
  [[true, true, false], [true, false, false], [false, false, true], [false, false, true], [false, false, true], [false, false, true], [false, false, true], [false, false, true], [false, false, true], [false, false, true]],
  [[true, false, false], [true, true, false], [false, false, true], [false, false, true], [false, false, true], [false, false, true], [false, false, true], [false, false, true], [false, false, true], [false, false, true]],
  [[false, false, false], [false, false, false], [true, true, false], [false, false, true], [false, false, true], [false, false, true], [false, false, true], [false, false, true], [false, false, true], [false, false, true]],
  [[false, false, false], [false, false, false], [false, false, false], [true, true, false], [false, false, false], [false, false, false], [false, false, false], [false, false, false], [false, false, false], [false, false, false]],
  [[false, false, false], [false, false, false], [false, false, false], [false, false, true], [true, true, false], [false, false, true], [false, false, true], [false, false, false], [false, false, true], [false, false, true]],
  [[false, false, false], [false, false, false], [false, false, false], [false, false, true], [false, false, false], [true, true, false], [false, false, false], [false, false, false], [false, false, false], [false, false, false]],
  [[false, false, false], [false, false, false], [false, false, false], [false, false, true], [false, false, false], [false, false, true], [true, true, false], [false, false, false], [false, false, true], [false, false, true]],
  [[false, false, false], [false, false, false], [false, false, false], [false, false, true], [false, false, true], [false, false, true], [false, false, true], [true, true, false], [false, false, true], [false, false, true]],
  [[false, false, false], [false, false, false], [false, false, false], [false, false, true], [false, false, false], [false, false, true], [false, false, false], [false, false, false], [true, true, false], [false, false, true]],
  [[false, false, false], [false, false, false], [false, false, false], [false, false, true], [false, false, false], [false, false, true], [false, false, false], [false, false, false], [false, false, false], [true, true, false]]
];
const TYPE_ORDER = ['number', 'atom', 'reference', 'function', 'port', 'pid', 'tuple', 'map', 'list', 'bitstring'];
const CMP_TYPES = ['number', 'number', 'atom', 'bitstring', 'tuple', 'list', 'map', 'atom', 'map', 'map'];
const compareReason = (i, j) => {
  const a = CMP_VALUES[i];
  const b = CMP_VALUES[j];
  const ta = CMP_TYPES[i];
  const tb = CMP_TYPES[j];
  if (ta !== tb) {
    const [lo, hi] = TYPE_ORDER.indexOf(ta) < TYPE_ORDER.indexOf(tb) ? [ta, tb] : [tb, ta];
    return `The types are different: \`${a}\` has the type ${ta}, and \`${b}\` has the type ${tb}. In the type order, ${lo} < ${hi}, so the values do not matter.`;
  }
  if (i === j) return 'The same value on both sides.';
  if (i >= 8 && j >= 8) return 'Both are `Date` structs: maps with the same keys. Elixir compares the values in the order of the keys: `__struct__`, `calendar`, `day`, `month`, `year`. The day comes first, so `<` does not compare the dates. Use `Date.compare/2`.';
  if (ta === 'number') return '`==` compares the values, so `1 == 1.0` is true. `===` also compares the type, integer or float. Neither value is less than the other.';
  if (ta === 'atom') return 'Two atoms compare by their names as text: "a" comes before "nil".';
  return 'Two maps of different sizes compare by size: the smaller map is less.';
};

const LEN_PRESETS = {hello: 'héllo', thumb: '\u{1F44D}\u{1F3FD}', family: '\u{1F468}‍\u{1F469}‍\u{1F467}', comb: 'é', jp: '日本'};
const LEN_ELIXIR = {hello: [5, 6], thumb: [1, 8], family: [1, 18], comb: [1, 3], jp: [2, 6]};
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('en', {granularity: 'grapheme'}) : null;
const lengths = text => ({
  python: [...text].length,
  go: new TextEncoder().encode(text).length,
  csharp: text.length,
  elixir: segmenter ? [...segmenter.segment(text)].length : [...text].length,
  bytes: new TextEncoder().encode(text).length,
  exact: Boolean(segmenter)
});

const MATCH_VALUES = ['{:ok, 42}', '{:error, :timeout}', '[1, 2]', '[1, 2, 3]', '[]', '%{name: "Ann", age: 30}', '%{age: 30}', '"GET /users/7"', '"POST /users"'];
const MATCH_RESULTS = [
  ['{:ok, v}', ['v = 42', null, null, null, null, null, null, null, null]],
  ['[a, b]', [null, null, 'a = 1, b = 2', null, null, null, null, null, null]],
  ['[head | tail]', [null, null, 'head = 1, tail = [2]', 'head = 1, tail = [2, 3]', null, null, null, null, null]],
  ['%{name: name}', [null, null, null, null, null, 'name = "Ann"', null, null, null]],
  ['"GET " <> path', [null, null, null, null, null, null, null, 'path = "/users/7"', null]],
  ['{^expected, n}', ['n = 42', null, null, null, null, null, null, null, null]],
  ['_', ['', '', '', '', '', '', '', '', '']]
];
const matchResult = (pi, vi) => {
  const [pattern, row] = MATCH_RESULTS[pi];
  const r = row[vi];
  const value = MATCH_VALUES[vi];
  if (r === null) return {ok: false, text: `${pattern} = ${value}\n** (MatchError) no match of right hand side value:\n\n    ${value}`};
  return {ok: true, text: `${pattern} = ${value}\n${r === '' ? 'The match succeeds and binds nothing.' : `binds ${r}`}`};
};

const SIGN_CLAUSES = ['def describe(n) when is_integer(n) and n < 0', 'def describe(0)', 'def describe(n) when is_integer(n)'];
const SIGN_RESULTS = {'-3': '"negative"', '0': '"zero"', '5': '"positive"', '0.0': null, '2.5': null, '"7"': null};
const signClauses = arg => {
  const isInt = /^-?\d+$/.test(arg);
  const n = Number(arg);
  const tests = [
    isInt ? (n < 0 ? 'matches' : 'the guard is false: n < 0 fails') : 'the guard is false: is_integer(n) fails',
    arg === '0' ? 'matches' : arg === '0.0' ? 'the pattern 0 does not match 0.0' : `the pattern 0 does not match ${arg}`,
    isInt ? 'matches' : 'the guard is false: is_integer(n) fails'
  ];
  const hit = tests.indexOf('matches');
  return {rows: tests.map((t, i) => ({text: SIGN_CLAUSES[i], status: hit === -1 || i < hit ? 'miss' : i === hit ? 'hit' : 'skip', why: hit !== -1 && i > hit ? 'not tried' : t})), hit};
};

const streamSteps = mode => {
  if (mode === 'enum') {
    const all = Array.from({length: 10}, (_, i) => i + 1);
    const doubled = all.map(x => x * 2);
    const kept = doubled.filter(x => x % 3 === 0);
    return [
      {on: 'src', src: '1..10', mapped: '', kept: '', out: '', maps: 0, text: 'The range is ready. Nothing runs yet.'},
      {on: 'map', src: '1..10', mapped: `[${doubled.join(', ')}]`, kept: '', out: '', maps: 10, text: '`Enum.map/2` runs for all 10 elements, and builds a new list of 10 elements.'},
      {on: 'filter', src: '1..10', mapped: `[${doubled.join(', ')}]`, kept: `[${kept.join(', ')}]`, out: '', maps: 10, text: '`Enum.filter/2` reads the whole list, and builds a list of 3 elements.'},
      {on: 'take', src: '1..10', mapped: `[${doubled.join(', ')}]`, kept: `[${kept.join(', ')}]`, out: `[${kept.slice(0, 3).join(', ')}]`, maps: 10, text: '`Enum.take/2` returns the first 3 elements. With `1..1_000_000_000`, the first step makes a list of one billion elements.'}
    ];
  }
  const steps = [{on: 'src', src: '1..10', mapped: '', kept: '', out: '[]', maps: 0, text: 'The stream is a recipe. Nothing runs until `Enum.take/2` asks for elements.'}];
  const out = [];
  let maps = 0;
  for (let x = 1; out.length < 3; x += 1) {
    const y = x * 2;
    maps += 1;
    const keep = y % 3 === 0;
    if (keep) out.push(y);
    steps.push({on: keep ? 'take' : 'filter', src: String(x), mapped: String(y), kept: keep ? String(y) : 'dropped', out: `[${out.join(', ')}]`, maps, text: keep
      ? `The element ${x} becomes ${y}. \`rem(${y}, 3) == 0\`, so the filter keeps it, and \`take/2\` has ${out.length} of 3.${out.length === 3 ? ' It stops the stream. The element 10 is never read.' : ''}`
      : `The element ${x} becomes ${y}. \`rem(${y}, 3)\` is not 0, so the filter drops it.`});
  }
  return steps;
};

const ACCOUNTS = {ann: 100, bo: 0};
const BANK_ELIXIR = {
  'ann ann 30': '{:ok, %{"ann" => 130, "bo" => 0}}', 'ann ann 100': '{:ok, %{"ann" => 200, "bo" => 0}}', 'ann ann 150': '{:error, :insufficient_funds}',
  'ann bo 30': '{:ok, %{"ann" => 70, "bo" => 30}}', 'ann bo 100': '{:ok, %{"ann" => 0, "bo" => 100}}', 'ann bo 150': '{:error, :insufficient_funds}',
  'ann cy 30': '{:error, :unknown_account}', 'ann cy 100': '{:error, :unknown_account}', 'ann cy 150': '{:error, :unknown_account}',
  'bo ann 30': '{:error, :insufficient_funds}', 'bo ann 100': '{:error, :insufficient_funds}', 'bo ann 150': '{:error, :insufficient_funds}',
  'bo bo 30': '{:error, :insufficient_funds}', 'bo bo 100': '{:error, :insufficient_funds}', 'bo bo 150': '{:error, :insufficient_funds}',
  'bo cy 30': '{:error, :unknown_account}', 'bo cy 100': '{:error, :unknown_account}', 'bo cy 150': '{:error, :unknown_account}',
  'cy ann 30': '{:error, :unknown_account}', 'cy ann 100': '{:error, :unknown_account}', 'cy ann 150': '{:error, :unknown_account}',
  'cy bo 30': '{:error, :unknown_account}', 'cy bo 100': '{:error, :unknown_account}', 'cy bo 150': '{:error, :unknown_account}',
  'cy cy 30': '{:error, :unknown_account}', 'cy cy 100': '{:error, :unknown_account}', 'cy cy 150': '{:error, :unknown_account}'
};
const fetchText = key => key in ACCOUNTS ? `{:ok, ${ACCOUNTS[key]}}` : ':error';
const withChain = (from, to, amount) => {
  const rows = [
    {text: '{:ok, from_balance} <- Map.fetch(accounts, from)', value: fetchText(from), ok: from in ACCOUNTS},
    {text: '{:ok, to_balance} <- Map.fetch(accounts, to)', value: fetchText(to), ok: to in ACCOUNTS},
    {text: ':ok <- check_funds(from_balance, amount)', value: '', ok: false}
  ];
  if (rows[0].ok && rows[1].ok) {
    rows[2].ok = ACCOUNTS[from] >= amount;
    rows[2].value = rows[2].ok ? ':ok' : '{:error, :insufficient_funds}';
  }
  const stop = rows.findIndex(r => !r.ok);
  let result;
  let branch;
  if (stop === -1) {
    const after = {...ACCOUNTS};
    after[from] = ACCOUNTS[from] - amount;
    after[to] = ACCOUNTS[to] + amount;
    result = `{:ok, %{${Object.keys(after).sort().map(k => `"${k}" => ${after[k]}`).join(', ')}}}`;
    branch = 'The do block runs.';
  } else if (rows[stop].value === ':error') {
    result = '{:error, :unknown_account}';
    branch = 'else: `:error -> {:error, :unknown_account}`';
  } else {
    result = '{:error, :insufficient_funds}';
    branch = 'else: `{:error, :insufficient_funds} = error -> error`';
  }
  return {rows, stop, result, branch};
};

const MBOX_START = [['log', '{:log, "first"}', '"first"'], ['reply', '{:reply, 42}', '42'], ['tick', ':tick', ':tick'], ['reply', '{:reply, 7}', '7']];
const MBOX_NEW = {error: ['error', '{:error, :closed}', ':closed'], reply: ['reply', '{:reply, 99}', '99'], tick: ['tick', ':tick', ':tick']};
const mailboxReceive = (mailbox, tag) => {
  const at = mailbox.findIndex(m => m[0] === tag);
  return {at, skipped: at === -1 ? mailbox.length : at, rest: at === -1 ? mailbox : mailbox.filter((_, i) => i !== at)};
};

const CHILDREN = ['Repo', 'Counter', 'Mailer'];
const strategyInit = () => ({pids: [140, 141, 142], next: 143, restarts: [], stopped: false});
const strategyCrash = (s0, strategy, index, now) => {
  const s = structuredClone(s0);
  const steps = [`${CHILDREN[index]} (${pidText(s.pids[index])}) crashes.`];
  if (s.stopped) return {state: s, steps: ['The supervisor does not run. Select Reset.'], stopped: [], started: []};
  s.restarts = s.restarts.filter(t => now - t < RESTART_WINDOW);
  if (s.restarts.length >= RESTART_LIMIT) {
    s.stopped = true;
    const others = CHILDREN.map((_, i) => i).filter(i => i !== index).reverse();
    steps.push(`This is restart ${RESTART_LIMIT + 1} in 5 seconds. The supervisor stops ${others.map(i => CHILDREN[i]).join(', then ')}, and exits with \`:shutdown\`. Its own supervisor reacts.`);
    return {state: s, steps, stopped: others, started: []};
  }
  s.restarts.push(now);
  const affected = strategy === 'one_for_one' ? [index] : strategy === 'one_for_all' ? [0, 1, 2] : [0, 1, 2].filter(i => i >= index);
  const stopped = affected.filter(i => i !== index).reverse();
  if (stopped.length) steps.push(`The supervisor stops ${stopped.map(i => CHILDREN[i]).join(', then ')}, in the reverse order of the start.`);
  for (const i of affected) s.pids[i] = s.next++;
  steps.push(`It starts ${affected.map(i => `${CHILDREN[i]} (${pidText(s.pids[i])})`).join(', then ')}, in the order of the start. Restarts in the last 5 seconds: ${s.restarts.length} of ${RESTART_LIMIT}.`);
  return {state: s, steps, stopped, started: affected};
};

if ($('#beam')) {
  let desk = deskInit();
  let paused = false;
  let timer = null;
  let shownN = -1;
  const logEl = $('#b-log');
  const draw = () => {
    $('#b-scheds').innerHTML = desk.scheds.map(sc => {
      const cur = sc.cur ? findProc(desk, sc.cur) : null;
      const queue = sc.queue.map(pid => findProc(desk, pid));
      return `<div class="sched"><div class="sched-h"><b>Scheduler ${sc.id}</b><span>${cur ? `runs ${esc(procName(cur))}` : 'idle'}</span></div>
        <div class="meter"><span>Reductions in this slice</span><div class="bar"><i style="width:${(sc.used / BUDGET) * 100}%"></i></div><span>${num(sc.used)} of ${num(BUDGET)}</span></div>
        <div class="rq"><span class="rq-l">Run queue</span>${queue.length ? queue.map(p => `<span class="qchip${p.kind === 'busy' ? ' busy' : ''}">${esc(p.name || p.pid)}</span>`).join('') : '<span class="rq-e">empty</span>'}</div></div>`;
    }).join('');
    $('#b-procs').innerHTML = desk.procs.map(p => {
      const first = p.mailbox[0];
      const mbox = p.mailbox.length ? `${p.mailbox.length}: <code>${esc(first.label.length > 22 ? `${first.label.slice(0, 20)}…` : first.label)}</code>${p.mailbox.length > 1 ? ' …' : ''}` : 'empty';
      return `<tr class="st-${p.status}"><td><b>${esc(p.pid)}</b>${p.name ? `<br><small>${esc(p.name)}</small>` : ''}${p.kind === 'counter' ? `<br><small>count ${p.count}</small>` : ''}</td>
        <td><span class="pst">:${esc(p.status)}</span><br><small>${p.status === 'waiting' ? 'in receive, ' : ''}scheduler ${p.sched}</small></td>
        <td>${mbox}</td>
        <td><div class="bar hbar"><i style="width:${Math.min(100, (p.used / p.size) * 100)}%"></i></div><small>${num(p.used)} of ${num(p.size)}${p.gcs ? `, ${p.gcs} GC` : ''}</small></td>
        <td>${p.reds === Infinity ? '' : num(p.reds)}</td></tr>`;
    }).join('') || '<tr><td colspan="5">No process runs.</td></tr>';
    $('#b-bins').innerHTML = desk.bins.length
      ? desk.bins.map(b => `<li><span><code>${esc(b.id)}</code>: ${num(b.bytes)} bytes, references: ${b.refs}${b.shell ? ' (1 from the shell)' : ''}</span></li>`).join('')
      : '<li class="empty">Empty. The BEAM freed <code>big</code>.</li>';
    const to = $('#b-to');
    const targets = [['Counter', 'Counter (the registered name)'], ...desk.procs.filter(p => p.kind !== 'sup' && p.kind !== 'counter').map(p => [p.pid, `${p.pid}${p.name ? ` (${p.name})` : ' (worker)'}`])];
    const key = targets.map(([v]) => v).join('|');
    if (to.dataset.key !== key) {
      const keep = to.value;
      to.innerHTML = targets.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
      if (targets.some(([v]) => v === keep)) to.value = keep;
      to.dataset.key = key;
    }
    const top = desk.log.length ? desk.log[0].n : -1;
    if (top < shownN) {
      logEl.innerHTML = '';
      shownN = -1;
    }
    const fresh = desk.log.filter(e => e.n > shownN).reverse();
    for (const e of fresh) {
      const li = document.createElement('li');
      li.className = `k-${e.kind}`;
      li.innerHTML = `<span class="who">Step ${e.tick}</span><span class="msg">${fmt(e.text)}</span>`;
      logEl.prepend(li);
    }
    while (logEl.children.length > 60) logEl.lastElementChild.remove();
    shownN = Math.max(shownN, top);
    for (const b of ['#b-cast', '#b-call', '#b-crash']) $(b).disabled = desk.stopped;
    $('#b-pause').textContent = paused ? 'Run' : 'Pause';
  };
  const act = next => { desk = next; draw(); };
  const tick = () => {
    desk = deskTick(desk, Date.now());
    draw();
  };
  const loop = () => {
    clearTimeout(timer);
    if (!paused) tick();
    timer = setTimeout(loop, Number($('#b-speed').value));
  };
  $('#b-spawn').addEventListener('click', () => act(deskSpawn(desk, 'worker')));
  $('#b-busy').addEventListener('click', () => act(deskSpawn(desk, 'busy')));
  $('#b-kill').addEventListener('click', () => act(deskKillBusy(desk)));
  $('#b-send').addEventListener('submit', e => { e.preventDefault(); act(deskSend(desk, $('#b-to').value, $('#b-msg').value)); });
  $('#b-cast').addEventListener('click', () => act(deskGen(desk, 'cast')));
  $('#b-call').addEventListener('click', () => act(deskGen(desk, 'call')));
  $('#b-crash').addEventListener('click', () => act(deskCrash(desk)));
  $('#b-drop').addEventListener('click', () => act(deskDropBig(desk)));
  $('#b-pause').addEventListener('click', () => { paused = !paused; draw(); });
  $('#b-step').addEventListener('click', () => { paused = true; tick(); });
  $('#b-reset').addEventListener('click', () => act(deskInit()));
  draw();
  timer = setTimeout(loop, Number($('#b-speed').value));
}

if ($('#slice')) {
  let loops = 3;
  let mode = 'beam';
  const draw = () => {
    const {items, waited} = sliceTimeline(loops, mode);
    $('#slice-line').innerHTML = items.map(it => `<li class="${it.counter ? 'hit' : ''}${it.reds === Infinity ? ' inf' : ''}" style="flex-grow:${it.reds === Infinity ? 12 : Math.max(1, it.reds / 1000)}"><b>${esc(it.who)}</b><small>${it.reds === Infinity ? 'runs and never waits' : `${num(it.reds)} reductions`}</small></li>`).join('');
    const out = $('#slice-out');
    if (waited === Infinity) {
      out.innerHTML = fmt('`Counter` never runs. A cooperative scheduler switches only when a task waits, and the busy loop never waits.');
      out.classList.add('bad');
    } else {
      out.innerHTML = fmt(loops
        ? `\`Counter\` runs after ${loops} × ${num(BUDGET)} = ${num(waited)} reductions of other work. Each loop gets one slice, then goes to the end of the run queue.`
        : '`Counter` runs at once: the run queue is empty.');
      out.classList.remove('bad');
    }
  };
  seg($('#slice'), 'data-n', v => { loops = Number(v); draw(); });
  seg($('#slice'), 'data-m', v => { mode = v; draw(); });
  draw();
}

if ($('#copy')) {
  const draw = k => {
    const [value, sender, copied, shared, verdict] = COPY[k];
    $('#copy-out').innerHTML = trip([['Value', value], ['Words on the sender heap', String(sender)], ['Words copied to the receiver', String(copied)], ['Not copied', shared]]);
    $('#copy-v').innerHTML = fmt(verdict);
  };
  seg($('#copy'), 'data-c', draw);
  draw('atom');
}

if ($('#cmp')) {
  const l = $('#cmp-l');
  const r = $('#cmp-r');
  const opts = CMP_VALUES.map((v, i) => `<option value="${i}">${esc(v)}</option>`).join('');
  l.innerHTML = opts;
  r.innerHTML = opts;
  l.value = '8';
  r.value = '9';
  const draw = () => {
    const i = Number(l.value);
    const j = Number(r.value);
    const [eq, strict, lt] = CMP_RESULTS[i][j];
    const a = CMP_VALUES[i];
    const b = CMP_VALUES[j];
    $('#cmp-out').innerHTML = trip([[`${a} == ${b}`, String(eq)], [`${a} === ${b}`, String(strict)], [`${a} < ${b}`, String(lt)]]);
    $('#cmp-v').innerHTML = fmt(compareReason(i, j));
  };
  l.addEventListener('change', draw);
  r.addEventListener('change', draw);
  draw();
}

if ($('#len')) {
  const input = $('#len-in');
  const draw = () => {
    const n = lengths(input.value);
    $('#len-out').innerHTML = trip([['Python len()', `${n.python}: code points`], ['Go len()', `${n.go}: bytes`], ['C# .Length', `${n.csharp}: UTF-16 code units`], ['Elixir String.length/1', `${n.elixir}: graphemes`], ['Elixir byte_size/1', `${n.bytes}: bytes`]]);
    $('#len-note').innerHTML = fmt(n.exact
      ? 'The browser counts the graphemes with `Intl.Segmenter`, which follows the same Unicode rules as `String.length/1`. The two can differ for new characters, when the versions of Unicode differ.'
      : 'This browser has no `Intl.Segmenter`, so the count of graphemes is the count of code points here.');
  };
  seg($('#len'), 'data-s', k => { input.value = LEN_PRESETS[k]; draw(); });
  input.addEventListener('input', () => {
    for (const b of $$('button[data-s]', $('#len'))) b.setAttribute('aria-pressed', String(LEN_PRESETS[b.dataset.s] === input.value));
    draw();
  });
  draw();
}

if ($('#match')) {
  const p = $('#match-p');
  const v = $('#match-v');
  p.innerHTML = MATCH_RESULTS.map(([pattern], i) => `<option value="${i}">${esc(pattern)}</option>`).join('');
  v.innerHTML = MATCH_VALUES.map((value, i) => `<option value="${i}">${esc(value)}</option>`).join('');
  p.value = '2';
  v.value = '3';
  const draw = () => {
    const r = matchResult(Number(p.value), Number(v.value));
    const out = $('#match-out');
    out.textContent = r.text;
    out.style.whiteSpace = 'pre-wrap';
    out.classList.toggle('bad', !r.ok);
  };
  p.addEventListener('change', draw);
  v.addEventListener('change', draw);
  draw();
}

if ($('#sign')) {
  const draw = arg => {
    const {rows, hit} = signClauses(arg);
    $('#sign-list').innerHTML = rows.map((r, i) => `<li class="${r.status}"><span class="k">${i + 1}</span><span>${esc(r.text)}</span><span class="s">${esc(r.why)}</span></li>`).join('');
    const out = $('#sign-out');
    out.classList.toggle('bad', hit === -1);
    out.innerHTML = hit === -1
      ? fmt(`Sign.describe(${arg})\n** (FunctionClauseError) no function clause matching in Sign.describe/1${arg === '0.0' ? '\nA pattern compares with ===, so the pattern 0 matches only the integer 0.' : ''}`).replace(/\n/g, '<br>')
      : fmt(`Sign.describe(${arg})\nreturns ${SIGN_RESULTS[arg]}, from clause ${hit + 1}`).replace(/\n/g, '<br>');
  };
  seg($('#sign'), 'data-a', draw);
  draw('-3');
}

if ($('#stream')) {
  let mode = 'enum';
  let at = 0;
  const draw = () => {
    const steps = streamSteps(mode);
    at = Math.max(0, Math.min(at, steps.length - 1));
    const st = steps[at];
    const order = ['src', 'map', 'filter', 'take'];
    for (const li of $$('#stream-st li')) {
      li.classList.toggle('on', li.dataset.k === st.on);
      li.classList.toggle('done', order.indexOf(li.dataset.k) < order.indexOf(st.on));
    }
    $('#stream-out').innerHTML = trip([[mode === 'enum' ? 'Input' : 'Element', st.src], ['After map', st.mapped || '-'], ['After filter', st.kept || '-'], ['Result so far', st.out || '-'], ['map ran', `${st.maps} time${st.maps === 1 ? '' : 's'}`]]);
    $('#stream-text').innerHTML = fmt(st.text);
    $('#stream-count').textContent = `Step ${at + 1} of ${steps.length}`;
    $('#stream-prev').disabled = at === 0;
    $('#stream-next').disabled = at === steps.length - 1;
  };
  seg($('#stream'), 'data-st', v => { mode = v; at = 0; draw(); });
  $('#stream-prev').addEventListener('click', () => { at -= 1; draw(); });
  $('#stream-next').addEventListener('click', () => { at += 1; draw(); });
  draw();
}

if ($('#with')) {
  const draw = () => {
    const from = $('#with-from').value;
    const to = $('#with-to').value;
    const amount = Number($('#with-amt').value);
    const {rows, stop, result, branch} = withChain(from, to, amount);
    $('#with-list').innerHTML = rows.map((r, i) => {
      const status = stop === -1 || i < stop ? 'hit' : i === stop ? 'miss' : 'skip';
      const why = stop !== -1 && i > stop ? 'not run' : i === stop ? `${r.value}: stops` : r.value;
      return `<li class="${status}"><span class="k">${i + 1}</span><span>${esc(r.text)}</span><span class="s">${esc(why)}</span></li>`;
    }).join('');
    const out = $('#with-out');
    const same = from === to && stop === -1 ? `\nThe two keys are the same. The update writes "${from}" two times, and the last value wins: the transfer adds money to the account.` : '';
    out.innerHTML = fmt(`${branch}\nBank.transfer(accounts, "${from}", "${to}", ${amount})\nreturns ${result}${same}`).replace(/\n/g, '<br>');
    out.classList.toggle('bad', stop !== -1 || Boolean(same));
  };
  for (const id of ['#with-from', '#with-to', '#with-amt']) $(id).addEventListener('change', draw);
  draw();
}

if ($('#mbox')) {
  let mailbox = MBOX_START.map(m => [...m]);
  let last = null;
  const draw = () => {
    $('#mbox-list').innerHTML = mailbox.map((m, i) => `<li class="${last && (last.at === -1 || i < last.skipped) ? 'cur' : ''}">${esc(m[1])}${last && (last.at === -1 || i < last.skipped) ? ' <small>skipped, stays</small>' : ''}</li>`).join('') || '<li>The mailbox is empty.</li>';
  };
  $('#mbox-run').addEventListener('click', () => {
    const tag = $('#mbox-p').value;
    const r = mailboxReceive(mailbox, tag);
    const out = $('#mbox-out');
    if (r.at === -1) {
      last = {at: -1, skipped: r.skipped};
      out.innerHTML = fmt(`No message matches. \`receive\` checked ${r.skipped} message${r.skipped === 1 ? '' : 's'}, and they all stay. The process leaves the run queue and waits. If no message comes in 1,000 ms, the \`after\` branch runs.`);
      out.classList.add('bad');
    } else {
      const taken = mailbox[r.at];
      mailbox = r.rest;
      last = {at: r.at, skipped: r.skipped};
      out.innerHTML = fmt(`\`receive\` skips ${r.skipped} message${r.skipped === 1 ? '' : 's'}, which stay in the mailbox. It takes \`${taken[1]}\` and returns \`${taken[2]}\`.`);
      out.classList.remove('bad');
    }
    draw();
  });
  $('#mbox-send').addEventListener('click', () => {
    mailbox = [...mailbox, [...MBOX_NEW[$('#mbox-new').value]]];
    last = null;
    $('#mbox-out').innerHTML = fmt('`send/2` puts the message at the end of the mailbox.');
    $('#mbox-out').classList.remove('bad');
    draw();
  });
  $('#mbox-reset').addEventListener('click', () => {
    mailbox = MBOX_START.map(m => [...m]);
    last = null;
    $('#mbox-out').textContent = '';
    draw();
  });
  draw();
}

if ($('#strat')) {
  let state = strategyInit();
  let strategy = 'one_for_one';
  let marks = {stopped: [], started: [], crashed: -1};
  const draw = () => {
    $('#strat-st').innerHTML = CHILDREN.map((name, i) => {
      const cls = state.stopped ? 'bad' : i === marks.crashed ? 'crash' : marks.started.includes(i) ? 'on' : 'done';
      return `<li class="${cls}">${esc(name)}<br><small>${state.stopped ? 'stopped' : esc(pidText(state.pids[i]))}</small></li>`;
    }).join('');
  };
  seg($('#strat'), 'data-g', v => { strategy = v; });
  $('#strat').addEventListener('click', e => {
    const b = e.target.closest('button[data-x]');
    if (!b) return;
    const index = Number(b.dataset.x);
    const r = strategyCrash(state, strategy, index, Date.now());
    state = r.state;
    marks = {stopped: r.stopped, started: r.started, crashed: index};
    const out = $('#strat-out');
    out.innerHTML = r.steps.map(fmt).join('<br>');
    out.classList.toggle('bad', state.stopped);
    draw();
  });
  $('#strat-reset').addEventListener('click', () => {
    state = strategyInit();
    marks = {stopped: [], started: [], crashed: -1};
    $('#strat-out').textContent = '';
    $('#strat-out').classList.remove('bad');
    draw();
  });
  draw();
}
}
