{
const DATA = __DATA__;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = (n, digits = 0) => Number(n).toLocaleString('en-US', {minimumFractionDigits: digits, maximumFractionDigits: digits});
const ms = n => n >= 1000 ? `${num(n / 1000, 2)} s` : `${num(n, 1)} ms`;

const seg = (root, items, current, pick) => {
  root.innerHTML = items.map(([value, label]) =>
    `<button type="button" data-v="${esc(value)}" aria-pressed="${String(value) === String(current)}">${label}</button>`).join('');
  root.addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b || !root.contains(b)) return;
    for (const x of $$('button[data-v]', root)) x.setAttribute('aria-pressed', String(x === b));
    pick(b.dataset.v);
  });
};

const press = (root, value) => {
  for (const x of $$('button[data-v]', root)) x.setAttribute('aria-pressed', String(x.dataset.v === String(value)));
};

const svgChart = ({width, height, maxX, maxY, lines, marks, xLabel, yLabel}) => {
  const left = 46, right = 12, top = 10, bottom = 34;
  const w = width - left - right, h = height - top - bottom;
  const x = v => left + (maxX ? v / maxX : 0) * w;
  const y = v => top + h - (maxY ? v / maxY : 0) * h;
  const ticks = n => {
    const raw = n / 4, pow = 10 ** Math.floor(Math.log10(raw || 1));
    const step = [1, 2, 2.5, 5, 10].map(m => m * pow).find(s => s >= raw) || raw;
    const out = [];
    for (let v = 0; v <= n + 1e-9; v += step) out.push(v);
    return out;
  };
  const grid = ticks(maxY).map(v =>
    `<line class="g" x1="${left}" x2="${left + w}" y1="${y(v)}" y2="${y(v)}"/><text class="ty" x="${left - 6}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`).join('');
  const xt = ticks(maxX).map(v =>
    `<text class="tx" x="${x(v)}" y="${top + h + 16}" text-anchor="middle">${maxX >= 2000 ? num(v / 1000, v % 1000 ? 1 : 0) : num(v)}</text>`).join('');
  const paths = lines.map(l => {
    if (!l.points.length) return '';
    const d = l.points.map(([px, py], i) => `${i ? 'L' : 'M'}${x(Math.min(px, maxX)).toFixed(1)},${y(py).toFixed(1)}`).join('');
    return `<path class="${l.cls}" d="${d}"/>`;
  }).join('');
  const vmarks = (marks || []).filter(m => m.at <= maxX).map(m =>
    `<line class="${m.cls}" x1="${x(m.at)}" x2="${x(m.at)}" y1="${top}" y2="${top + h}"/>${m.label ? `<text class="ml" x="${x(m.at) + 4}" y="${top + 12}">${esc(m.label)}</text>` : ''}`).join('');
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(yLabel)} over time">${grid}${xt}<text class="ax" x="${left + w}" y="${height - 2}" text-anchor="end">${esc(xLabel(maxX))}</text>${paths}${vmarks}</svg>`;
};

const steps = (sorted, total) => {
  const pts = [[0, 0]];
  sorted.forEach((t, i) => { pts.push([t, i]); pts.push([t, i + 1]); });
  if (total !== undefined) pts.push([total, sorted.length]);
  return pts;
};

const queueLine = (queues, idle, pick) => {
  const pts = queues.map(([t, lens]) => [t, pick(lens)]);
  pts.push([idle, 0]);
  return pts;
};

/* Callers and the processes in their path */
{
  const D = DATA.desk;
  const DESIGNS = [
    {id: 'one_server', label: 'One server', small: 'LimitServer.check(user)',
     what: 'All callers call Exchange.LimitServer. The server reads the plan of each new user inside handle_call/3, one read after the other.'},
    {id: 'slow_start', label: 'A process for each user, read in init/1', small: 'SlowStartUserLimit.check(user)',
     what: 'Each caller asks Exchange.UserSupervisor to start a process for its user. The supervisor waits for init/1 of each new process, and init/1 reads the plan.'},
    {id: 'user_process', label: 'A process for each user, read in handle_continue/2', small: 'UserLimit.check(user)',
     what: 'Exchange.UserSupervisor only starts each process. Each UserLimit process reads its own plan in handle_continue/2, so the reads run at the same time.'},
    {id: 'partitions', label: 'Eight partitions', small: 'LimitServer.check({:via, PartitionSupervisor, ...}, user)',
     what: 'A hash of the user selects one of eight LimitServer processes. Each partition reads the plans of its own users, one after the other.'},
    {id: 'table', label: 'ETS table', small: 'LimitTable.check(user)',
     what: 'No process is in the path. Each caller reads the plan and adds one to its counter in the table of Exchange.LimitTable, in its own process.'}
  ];
  const WATCHED = {
    one_server: ['Exchange.LimitServer'],
    slow_start: ['Exchange.UserSupervisor'],
    user_process: ['Exchange.UserSupervisor'],
    partitions: [0, 1, 2, 3, 4, 5, 6, 7].map(i => `partition ${i}`),
    table: []
  };
  const TIMEOUT = 5000;
  let design = 'one_server', callers = 500, work = 20, t = 0, frame = null;

  const run = (d = design) => D.runs.find(r => r.design === d && r.callers === callers && r.work === work);
  const lastReply = r => r.replies.length ? r.last : 0;
  const end = r => Math.max(r.idle, lastReply(r), r.exits.length ? r.exits[r.exits.length - 1] : 0) * 1.04;
  const largest = r => r.max_queue.length ? Math.max(...r.max_queue) : null;
  const countUpTo = (list, at) => { let n = 0; for (const v of list) if (v <= at) n++; return n; };

  $('#dk-design').innerHTML = DESIGNS.map(d =>
    `<button class="btn" type="button" data-v="${d.id}" aria-pressed="${d.id === design}"><b>${esc(d.label)}</b><small>${esc(d.small)}</small></button>`).join('');
  $('#dk-design').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (b) pick(b.dataset.v);
  });
  seg($('#dk-callers'), D.callers.map(c => [c, num(c)]), callers, v => { callers = Number(v); t = 0; draw(); });
  seg($('#dk-work'), D.work.map(w => [w, `${w} ms`]), work, v => { work = Number(v); t = 0; draw(); });

  const pick = id => {
    design = id;
    t = 0;
    for (const x of $$('button[data-v]', $('#dk-design'))) x.setAttribute('aria-pressed', String(x.dataset.v === id));
    draw();
  };

  const queuesAt = (r, at) => {
    if (!r.watched || at >= r.idle) return Array(r.watched).fill(0);
    let current = r.queues.length ? r.queues[0][1] : [];
    for (const [bt, lens] of r.queues) { if (bt <= at) current = lens; else break; }
    return current;
  };

  const drawTime = () => {
    const r = run(), total = end(r);
    $('#dk-now').textContent = ms(t);
    $('#dk-time').value = String(Math.round(t / total * 1000));
    const replied = countUpTo(r.replies, t), exited = countUpTo(r.exits, t), waiting = callers - replied - exited;
    const pct = n => `${(n / callers * 100).toFixed(2)}%`;
    $('#dk-state').innerHTML =
      `<div class="dkbar"><i class="ok" style="width:${pct(replied)}"></i><i class="wait" style="width:${pct(waiting)}"></i><i class="bad" style="width:${pct(exited)}"></i></div>` +
      `<p><b>${num(replied)}</b> with a reply · <b>${num(waiting)}</b> wait · <b class="badt">${num(exited)}</b> exited</p>`;
    const lens = queuesAt(r, t), names = WATCHED[design];
    $('#dk-procs').innerHTML = names.length ? names.map((name, i) =>
      `<div class="meter"><span><code>${esc(name)}</code></span><div class="bar"><i style="width:${(lens[i] || 0) / callers * 100}%"></i></div><span>${num(lens[i] || 0)}</span></div>`).join('') +
      (design === 'user_process' || design === 'slow_start' ? `<p class="hint">Each of the ${num(callers)} UserLimit processes gets one call, so its queue holds at most one message.</p>` : '')
      : '<p class="hint">No process is in the path of a request. The process Exchange.LimitTable owns the table and gets no message.</p>';
    const line = $('#dk-chart .now');
    if (line) {
      const svg = $('#dk-chart svg'), box = svg.viewBox.baseVal;
      const xpos = 46 + (t / total) * (box.width - 58);
      line.setAttribute('x1', xpos);
      line.setAttribute('x2', xpos);
    }
  };

  const draw = () => {
    stop();
    const r = run(), total = end(r), d = DESIGNS.find(x => x.id === design);
    $('#dk-title').textContent = d.label;
    $('#dk-what').textContent = d.what;
    const big = r.max_queue.length ? r.max_queue.indexOf(largest(r)) : -1;
    const lines = [
      {cls: 'ok', points: steps(r.replies, total)},
      {cls: 'bad', points: steps(r.exits, total)}
    ];
    if (big >= 0) lines.push({cls: 'q', points: queueLine(r.queues, r.idle, lens => lens[big])});
    const marks = [{cls: 'to', at: TIMEOUT, label: '5,000 ms'}, {cls: 'now', at: 0}];
    $('#dk-chart').innerHTML = svgChart({
      width: 560, height: 220, maxX: total, maxY: callers, lines, marks,
      xLabel: m => m >= 2000 ? 'time in s' : 'time in ms', yLabel: 'Callers'
    });
    $('#dk-chart .now').setAttribute('x1', 46);
    $('#dk-chart .now').setAttribute('x2', 46);
    $('#dk-table').innerHTML = DESIGNS.map(x => {
      const o = run(x.id), q = largest(o);
      return `<tr class="${x.id === design ? 'cur' : ''}" data-v="${x.id}"><td>${esc(x.label)}</td><td>${o.replies.length ? ms(lastReply(o)) : 'none'}</td><td class="${o.exits.length ? 'badt' : ''}">${num(o.exits.length)}</td><td>${q === null ? 'no process' : num(q)}</td><td>${ms(o.idle)}</td></tr>`;
    }).join('');
    const read = D.read_ms.find(x => x.work === work);
    $('#dk-read').textContent = `A read of ${work} ms took about ${num(read.ms, 1)} ms in the runs with one server, because Process.sleep/1 waits at least the time that it gets. All callers sent within ${ms(r.sent_max)}.`;
    drawTime();
  };

  $('#dk-table').addEventListener('click', e => {
    const row = e.target.closest('tr[data-v]');
    if (row) pick(row.dataset.v);
  });

  $('#dk-time').addEventListener('input', e => {
    stop();
    t = Number(e.target.value) / 1000 * end(run());
    drawTime();
  });

  const stop = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = null;
    $('#dk-play').textContent = 'Play';
  };

  $('#dk-play').addEventListener('click', () => {
    if (frame) return stop();
    const total = end(run());
    if (t >= total) t = 0;
    const startT = t, startClock = performance.now(), length = 6000 * (1 - startT / total);
    $('#dk-play').textContent = 'Pause';
    const tick = now => {
      const p = Math.min(1, (now - startClock) / length);
      t = startT + (total - startT) * p;
      drawTime();
      frame = p < 1 ? requestAnimationFrame(tick) : null;
      if (!frame) $('#dk-play').textContent = 'Play';
    };
    frame = requestAnimationFrame(tick);
  });

  draw();
}

/* What one read costs */
{
  const ROWS = DATA.cost;
  const LABELS = {
    function: 'A function call on a struct',
    call: 'GenServer.call/3 to OfferServer',
    agent: 'Agent.get/3',
    ets: 'An ETS lookup',
    persistent_term: ':persistent_term.get/1',
    atomics: 'An atomic add',
    call_list: 'A call that returns 10,000 integers'
  };
  let base = 'function';
  const lo = 1, hi = 100000, scale = v => Math.log10(Math.max(v, lo) / lo) / Math.log10(hi / lo) * 100;

  const draw = () => {
    const b = ROWS.find(r => r.id === base);
    $('#cost-rows').innerHTML = ROWS.map(r => {
      const ratio = r.ns / b.ns;
      const rel = r.id === base ? 'the base' : ratio >= 1 ? `${num(ratio, ratio < 10 ? 1 : 0)} times the base` : `1/${num(1 / ratio, 1 / ratio < 10 ? 1 : 0)} of the base`;
      return `<li><button type="button" data-v="${r.id}" aria-pressed="${r.id === base}"><span class="cl"><b>${esc(LABELS[r.id])}</b><code>${esc(r.code)}</code></span><span class="cb"><i style="width:${scale(r.ns)}%"></i></span><span class="cn">${num(r.ns, 1)} ns<small>${rel}</small></span></button></li>`;
    }).join('');
    $('#cost-v').textContent = `Base: ${LABELS[base]}, ${num(b.ns, 1)} ns for each call.`;
  };

  $('#cost-rows').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    base = b.dataset.v;
    draw();
  });
  draw();
}

/* Two processes add one to the same counter */
{
  const R = DATA.race;
  const FORMS = {
    lookup_insert: {
      label: 'lookup, then insert',
      code: 'def increment(:lookup_insert, table, user) do\n  [{^user, count}] = :ets.lookup(table, user)\n  :ets.insert(table, {user, count + 1})\nend',
      steps: [
        {who: 'A', name: 'A reads', a: 'count = 4', b: '', table: 4, text: 'A calls :ets.lookup/2 and gets 4.'},
        {who: 'B', name: 'B reads', a: 'count = 4', b: 'count = 4', table: 4, text: 'B calls :ets.lookup/2 before A writes, and also gets 4.'},
        {who: 'A', name: 'A writes', a: 'wrote 5', b: 'count = 4', table: 5, text: 'A calls :ets.insert/2 with 4 + 1. The table holds 5.'},
        {who: 'B', name: 'B writes', a: 'wrote 5', b: 'wrote 5', table: 5, bad: true, text: 'B calls :ets.insert/2 with 4 + 1. The table holds 5 after two requests: the increment of A is lost.'}
      ]
    },
    update_counter: {
      label: ':ets.update_counter/4',
      code: 'def increment(:update_counter, table, user), do: :ets.update_counter(table, user, 1)',
      steps: [
        {who: 'A', name: 'A adds', a: 'got 5', b: '', table: 5, text: 'A calls :ets.update_counter/4. The read, the add and the write are one step, and A gets 5.'},
        {who: 'B', name: 'B adds', a: 'got 5', b: 'got 6', table: 6, text: 'B calls :ets.update_counter/4 and gets 6. The table holds 6 after two requests.'}
      ]
    }
  };
  let form = 'lookup_insert', step = 0;

  seg($('#race-form'), Object.entries(FORMS).map(([id, f]) => [id, `<code>${esc(f.label)}</code>`]), form, v => { form = v; step = 0; draw(); });

  const draw = () => {
    const f = FORMS[form], s = f.steps[step];
    $('#race-code').textContent = f.code;
    $('#race-st').innerHTML = f.steps.map((x, i) =>
      `<li class="${i === step ? (x.bad ? 'bad' : 'on') : i < step ? 'done' : ''}">${esc(x.name)}</li>`).join('');
    $('#race-grid').innerHTML =
      `<div class="${s.who === 'A' ? 'act' : ''}"><b>Process A</b><span>${esc(s.a || 'waits')}</span></div>` +
      `<div class="tbl${s.bad ? ' bad' : ''}"><b>The table</b><span>{"ann", ${s.table}}</span></div>` +
      `<div class="${s.who === 'B' ? 'act' : ''}"><b>Process B</b><span>${esc(s.b || 'waits')}</span></div>`;
    $('#race-text').textContent = s.text;
    $('#race-count').textContent = `Step ${step + 1} of ${f.steps.length}`;
    $('#race-v').textContent = `In the run of the example, ${R.processes} processes did ${num(R.increments)} increments each on one key. Lookup, then insert counted ${num(R.lookup_insert)} of ${num(R.total)}. :ets.update_counter/4 counted ${num(R.update_counter)}.`;
  };

  $('#race-prev').addEventListener('click', () => { step = Math.max(0, step - 1); draw(); });
  $('#race-next').addEventListener('click', () => { step = Math.min(FORMS[form].steps.length - 1, step + 1); draw(); });
  draw();
}

/* Which partition gets each user */
{
  const P = DATA.partition;
  let users = 500, parts = 8;
  seg($('#part-users'), [...new Set(P.counts.map(c => c.users))].map(u => [u, `${num(u)} users`]), users, v => { users = Number(v); draw(); });
  seg($('#part-n'), [...new Set(P.counts.map(c => c.partitions))].map(n => [n, n === 1 ? '1 partition' : `${n} partitions`]), parts, v => { parts = Number(v); draw(); });

  const draw = () => {
    const c = P.counts.find(x => x.users === users && x.partitions === parts);
    const top = Math.max(...c.counts), even = users / parts;
    $('#part-bars').innerHTML = c.counts.map((n, i) =>
      `<div class="pb${n === top ? ' top' : ''}"><span class="pv" style="height:calc((100% - 30px) * ${(n / top).toFixed(3)})"></span><b>${n}</b><small>${i}</small></div>`).join('');
    const wait = top * P.read_ms;
    $('#part-v').textContent = `The busiest partition gets ${top} users. An equal split gives ${num(even, even % 1 ? 1 : 0)}. With a read of 40 ms, which took about ${num(P.read_ms, 1)} ms, the last caller waits about ${top} × ${num(P.read_ms, 1)} ms = ${ms(wait)}.`;
  };
  draw();
}

/* Add 1,000 entries to a log */
{
  const E = DATA.entries;
  const LABEL = e => `${e.mode === 'cast' ? 'add/2, a cast' : 'add_and_wait/2, a call'}, ${e.producers === 1 ? '1 sender' : `${e.producers} senders`}`;
  let current = 0;
  seg($('#ent-mode'), E.map((e, i) => [i, LABEL(e)]), current, v => { current = Number(v); draw(); });

  const draw = () => {
    const e = E[current];
    const maxX = Math.max(...E.map(x => x.written)) * 1.04;
    const lines = [{cls: 'q', points: queueLine(e.queues, e.written, lens => lens[0])}];
    const marks = [{cls: 'sent', at: e.sent, label: 'all sent'}, {cls: 'done', at: e.written, label: e.sent === e.written ? '' : 'all written'}];
    $('#ent-chart').innerHTML = svgChart({
      width: 560, height: 200, maxX, maxY: e.messages, lines, marks,
      xLabel: () => 'time in s', yLabel: 'Queue length'
    });
    $('#ent-facts').innerHTML =
      `<div><b>All entries sent at</b>${ms(e.sent)}</div>` +
      `<div><b>All entries written at</b>${ms(e.written)}</div>` +
      `<div><b>Largest queue</b>${num(e.max_queue)} ${e.max_queue === 1 ? 'message' : 'messages'}</div>`;
  };
  draw();
}
}
