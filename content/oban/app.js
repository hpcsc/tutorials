{
const ARGS = [{"id":"ids","label":"An id","input":"%{booking_id: 7}","stored":"{\"booking_id\": 7}","back":"%{\"booking_id\" => 7}","verdict":"The atom key comes back as a string key. Match %{\"booking_id\" => booking_id} in perform/1."},{"id":"datetime","label":"A DateTime","input":"%{starts_at: ~U[2027-01-10 18:00:00Z]}","stored":"{\"starts_at\": \"2027-01-10T18:00:00Z\"}","back":"%{\"starts_at\" => \"2027-01-10T18:00:00Z\"}","verdict":"The DateTime comes back as a string. Parse it with DateTime.from_iso8601/1."},{"id":"atom","label":"An atom value","input":"%{status: :pending}","stored":"{\"status\": \"pending\"}","back":"%{\"status\" => \"pending\"}","verdict":"The atom comes back as a string. Compare it with the string \"pending\"."},{"id":"mixed","label":"A float, a Date, nil","input":"%{price: 25.5, at: ~D[2027-01-10], id: nil}","stored":"{\"at\": \"2027-01-10\", \"id\": null, \"price\": 25.5}","back":"%{\"at\" => \"2027-01-10\", \"id\" => nil, \"price\" => 25.5}","verdict":"A number, nil, a list and a map keep their value. A Date becomes a string."},{"id":"tuple","label":"A tuple","input":"%{card: {:token, \"card_ok\"}}","error":"** (Protocol.UndefinedError) protocol JSON.Encoder not implemented for Tuple, the protocol must be explicitly implemented.","verdict":"No row goes in. A tuple, a pid and a struct without a JSON encoder have no JSON form."},{"id":"twice","label":"One key, two forms","input":"%{\"booking_id\" => 7, booking_id: 8}","stored":"{\"booking_id\": 7}","back":"%{\"booking_id\" => 7}","verdict":"The two keys become one key in JSON, and one value is lost."}];

const RESULTS = [{"id":"ok","label":":ok","first":{"state":"completed","attempt":"1 of 3","next":"none","errors":"none","meta":"%{}","event":"[:oban, :job, :stop]"},"last":{"state":"completed","attempt":"3 of 3","next":"none","errors":"none","meta":"%{}","event":"[:oban, :job, :stop]"}},{"id":"ok_value","label":"{:ok, 42}","first":{"state":"completed","attempt":"1 of 3","next":"none","errors":"none","meta":"%{}","event":"[:oban, :job, :stop]"},"last":{"state":"completed","attempt":"3 of 3","next":"none","errors":"none","meta":"%{}","event":"[:oban, :job, :stop]"}},{"id":"error","label":"{:error, :gateway_timeout}","first":{"state":"retryable","attempt":"1 of 3","next":"after 17 to 18 s","errors":"** (Oban.PerformError) Studio.Test.Probe failed with {:error, :gateway_timeout}","meta":"%{}","event":"[:oban, :job, :exception]"},"last":{"state":"discarded","attempt":"3 of 3","next":"none","errors":"** (Oban.PerformError) Studio.Test.Probe failed with {:error, :gateway_timeout}","meta":"%{}","event":"[:oban, :job, :exception]"}},{"id":"raise","label":"raise","first":{"state":"retryable","attempt":"1 of 3","next":"after 17 to 18 s","errors":"** (ArgumentError) bad card","meta":"%{}","event":"[:oban, :job, :exception]"},"last":{"state":"discarded","attempt":"3 of 3","next":"none","errors":"** (ArgumentError) bad card","meta":"%{}","event":"[:oban, :job, :exception]"}},{"id":"exit","label":"exit","first":{"state":"retryable","attempt":"1 of 3","next":"after 17 to 18 s","errors":"** (Oban.CrashError) ** (exit) :boom","meta":"%{}","event":"[:oban, :job, :exception]"},"last":{"state":"discarded","attempt":"3 of 3","next":"none","errors":"** (Oban.CrashError) ** (exit) :boom","meta":"%{}","event":"[:oban, :job, :exception]"}},{"id":"timeout","label":"too slow","first":{"state":"retryable","attempt":"1 of 3","next":"after 17 to 18 s","errors":"** (Oban.TimeoutError) Studio.Test.Probe timed out after 100ms","meta":"%{}","event":"[:oban, :job, :exception]"},"last":{"state":"discarded","attempt":"3 of 3","next":"none","errors":"** (Oban.TimeoutError) Studio.Test.Probe timed out after 100ms","meta":"%{}","event":"[:oban, :job, :exception]"}},{"id":"cancel","label":"{:cancel, :card_declined}","first":{"state":"cancelled","attempt":"1 of 3","next":"none","errors":"** (Oban.PerformError) Studio.Test.Probe failed with {:cancel, :card_declined}","meta":"%{}","event":"[:oban, :job, :stop]"},"last":{"state":"cancelled","attempt":"3 of 3","next":"none","errors":"** (Oban.PerformError) Studio.Test.Probe failed with {:cancel, :card_declined}","meta":"%{}","event":"[:oban, :job, :stop]"}},{"id":"snooze","label":"{:snooze, 30}","first":{"state":"scheduled","attempt":"0 of 3","next":"after 30 s","errors":"none","meta":"%{\"snoozed\" => 1}","event":"[:oban, :job, :stop]"},"last":{"state":"scheduled","attempt":"2 of 3","next":"after 30 s","errors":"none","meta":"%{\"snoozed\" => 1}","event":"[:oban, :job, :stop]"}},{"id":"atom_error","label":":error","first":{"state":"completed","attempt":"1 of 3","next":"none","errors":"none","meta":"%{}","event":"[:oban, :job, :stop]"},"last":{"state":"completed","attempt":"3 of 3","next":"none","errors":"none","meta":"%{}","event":"[:oban, :job, :stop]"}}];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

const seg = (root, items, current, pick) => {
  if (!root) return;
  root.innerHTML = items.map(([value, label]) =>
    `<button type="button" data-v="${esc(value)}" aria-pressed="${String(value) === String(current)}">${label}</button>`).join('');
  root.addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b || !root.contains(b)) return;
    for (const x of $$('button[data-v]', root)) x.setAttribute('aria-pressed', String(x === b));
    pick(b.dataset.v);
  });
};

const duration = s => {
  if (s < 60) return `${Math.round(s * 10) / 10} s`;
  if (s < 3600) return `${Math.round(s / 6) / 10} min`;
  if (s < 86400) return `${Math.round(s / 360) / 10} h`;
  return `${Math.round(s / 8640) / 10} days`;
};

const clock = t => {
  if (t < 60) return `${Math.round(t * 10) / 10} s`;
  const m = Math.floor(t / 60);
  const s = Math.round((t - m * 60) * 10) / 10;
  return s ? `${m} min ${s} s` : `${m} min`;
};

/* The default backoff of Oban.Worker, without the random part */
const clampAttempt = (attempt, max) => (max <= 20 ? attempt : Math.round(attempt / max * 20));
const backoffBase = (attempt, max) => 15 + 2 ** clampAttempt(attempt, max);
const jitterMax = base => base + Math.trunc(0.1 * base);

/* Two nodes, one table of jobs */
const OUTCOME = {
  ok: {text: 'returns :ok'},
  error: {text: 'returns {:error, :gateway_timeout}'},
  raise: {text: 'raises KeyError'},
  cancel: {text: 'returns {:cancel, :card_declined}'},
  snooze: {text: 'returns {:snooze, 30}'}
};

const CASES = [
  {
    id: 'split', title: 'Six charges on two nodes', small: 'the limit and SKIP LOCKED',
    worker: 'ChargeCard', queue: 'payments', nodes: [2, 2], rescueAfter: 1800, until: 10,
    jobs: [0.8, 1.2, 0.6, 1.0, 0.9, 0.7].map((d, i) => ({label: `booking ${i + 1}`, plan: ['ok'], durs: [d], max: 10, key: i + 1})),
    stops: []
  },
  {
    id: 'flaky', title: 'A card that times out two times', small: 'retryable, backoff, completed',
    worker: 'ChargeCard', queue: 'payments', nodes: [2, 2], rescueAfter: 1800, until: 60,
    jobs: [{label: 'card_flaky', plan: ['error', 'error', 'ok'], durs: [1], max: 10, key: 1}],
    stops: []
  },
  {
    id: 'mixed', title: 'Declined, busy and a bug', small: 'cancel, snooze, discard',
    worker: 'ChargeCard, and a worker with a bug', queue: 'payments', nodes: [2, 2], rescueAfter: 1800, until: 60,
    jobs: [
      {label: 'card_declined', plan: ['cancel'], durs: [1], max: 10, key: 1},
      {label: 'card_busy', plan: ['snooze', 'ok'], durs: [1], max: 10, key: 2},
      {label: 'card_ok', plan: ['ok'], durs: [1], max: 10, key: 3},
      {label: 'a bug', plan: ['raise'], durs: [1], max: 3}
    ],
    stops: []
  },
  {
    id: 'stop', title: 'node-b stops during a slow charge', small: 'grace period, orphan, Lifeline',
    worker: 'ChargeCard', queue: 'payments', nodes: [2, 2], rescueAfter: 1800, until: 1900,
    jobs: [
      {label: 'booking 1', plan: ['ok'], durs: [1], max: 10, key: 1},
      {label: 'booking 2', plan: ['ok'], durs: [1], max: 10, key: 2},
      {label: 'booking 3, slow', plan: ['ok'], durs: [25], max: 10, key: 3},
      {label: 'booking 4', plan: ['ok'], durs: [5], max: 10, key: 4}
    ],
    stops: [{node: 1, at: 2}]
  },
  {
    id: 'short', title: 'rescue_after shorter than the job', small: 'Lifeline runs the job again',
    worker: 'DailyReport', queue: 'reports', nodes: [1, 1], rescueAfter: 60, until: 400,
    jobs: [{label: 'a report of 150 s', plan: ['ok'], durs: [150], max: 3}],
    stops: []
  }
];

const GRACE = 15;
const LIFELINE_EVERY = 60;

const simulate = c => {
  const S = {t: 0, seq: 0, timers: [], frames: [], lines: []};
  const nodes = c.nodes.map((limit, i) => ({name: i === 0 ? 'node-a' : 'node-b', limit, leader: i === 0, up: true, stopping: false, running: []}));
  const jobs = c.jobs.map((j, i) => ({
    id: i + 1, label: j.label, plan: j.plan, durs: j.durs, max: j.max, key: j.key, priority: j.priority ?? 0,
    state: 'available', attempt: 0, scheduledAt: 0, attemptedAt: null, attemptedBy: null, snoozed: 0, starts: 0, calls: 0
  }));
  const at = (time, type, data = {}) => S.timers.push({at: time, seq: S.seq++, type, ...data});
  const say = text => S.lines.push(text);
  const nextTick = time => Math.ceil(time);

  const fetch = node => {
    if (!node.up || node.stopping) return;
    const demand = node.limit - node.running.length;
    if (demand <= 0) return;
    const taken = jobs
      .filter(j => j.state === 'available' && j.attempt < j.max)
      .sort((a, b) => a.priority - b.priority || a.scheduledAt - b.scheduledAt || a.id - b.id)
      .slice(0, demand);
    if (!taken.length) return;
    for (const j of taken) {
      j.state = 'executing';
      j.attempt += 1;
      j.attemptedAt = S.t;
      j.attemptedBy = node.name;
      j.starts += 1;
      if (j.key) j.calls += 1;
      const run = {job: j, attempt: j.attempt, n: j.starts, attemptedAt: S.t, node, killed: false};
      node.running.push(run);
      const d = j.durs[Math.min(run.n, j.durs.length) - 1];
      at(S.t + d, 'finish', {run});
    }
    say(`${node.name} fetches ${taken.length === 1 ? 'row' : 'rows'} ${taken.map(j => j.id).join(', ')} (limit ${node.limit}, ${node.running.length - taken.length} already run): executing, attempt + 1.`);
  };
  const fetchAll = () => nodes.forEach(fetch);
  const leader = () => nodes.find(n => n.leader && n.up);

  const finish = run => {
    const {job: j, node} = run;
    if (run.killed) return;
    node.running = node.running.filter(r => r !== run);
    const outcome = j.plan[Math.min(run.n, j.plan.length) - 1];
    if (j.state !== 'executing' || j.attemptedAt !== run.attemptedAt) {
      say(`Attempt ${run.attempt} of row ${j.id} ends on ${node.name}. Its UPDATE needs the attempted_at of its own start, t = ${clock(run.attemptedAt)}, so it changes nothing.`);
    } else if (outcome === 'ok') {
      j.state = 'completed';
      say(`Row ${j.id} ${OUTCOME.ok.text}: completed.`);
    } else if (outcome === 'cancel') {
      j.state = 'cancelled';
      say(`Row ${j.id} ${OUTCOME.cancel.text}: cancelled, and the error goes into errors.`);
    } else if (outcome === 'snooze') {
      j.state = 'scheduled';
      j.attempt -= 1;
      j.snoozed += 1;
      j.scheduledAt = S.t + 30;
      at(nextTick(j.scheduledAt), 'stage');
      say(`Row ${j.id} ${OUTCOME.snooze.text}: scheduled in 30 s, attempt back to ${j.attempt}, meta snoozed: ${j.snoozed}.`);
    } else if (j.attempt >= j.max) {
      j.state = 'discarded';
      say(`Row ${j.id} ${OUTCOME[outcome].text} at its last attempt (${j.attempt} of ${j.max}): discarded.`);
    } else {
      const wait = backoffBase(j.attempt, j.max);
      j.state = 'retryable';
      j.scheduledAt = S.t + wait;
      at(nextTick(j.scheduledAt), 'stage');
      say(`Row ${j.id} ${OUTCOME[outcome].text}: retryable. The backoff after attempt ${j.attempt} is ${wait} s.`);
    }
    if (node.stopping && node.up && !node.running.length) {
      node.up = false;
      say(`${node.name} runs no job now, so it stops before the end of the grace period.`);
    }
    fetch(node);
  };

  const stage = () => {
    if (!leader()) return;
    const due = jobs.filter(j => (j.state === 'scheduled' || j.state === 'retryable') && j.scheduledAt <= S.t);
    for (const j of due) j.state = 'available';
    if (due.length) say(`The stager on node-a makes ${due.length === 1 ? 'row' : 'rows'} ${due.map(j => j.id).join(', ')} available, and notifies the queue.`);
    if (jobs.some(j => j.state === 'available')) fetchAll();
  };

  const stop = node => {
    node.stopping = true;
    say(`A deploy stops ${node.name}. Its producer stops to fetch, and the watchman waits up to ${GRACE} s for ${node.running.length} ${node.running.length === 1 ? 'job that runs' : 'jobs that run'}.`);
    if (!node.running.length) node.up = false;
    else at(S.t + GRACE, 'kill', {node});
  };

  const kill = node => {
    if (!node.up) return;
    for (const run of node.running) {
      run.killed = true;
      say(`The grace period ends. ${node.name} stops the process of row ${run.job.id}, and the row stays executing with nobody to finish it.`);
    }
    node.running = [];
    node.up = false;
  };

  const lifeline = () => {
    if (S.t + LIFELINE_EVERY <= c.until) at(S.t + LIFELINE_EVERY, 'lifeline');
    if (!leader()) return;
    const old = jobs.filter(j => j.state === 'executing' && j.attemptedAt < S.t - c.rescueAfter);
    for (const j of old) {
      if (j.attempt < j.max) {
        j.state = 'available';
        say(`Lifeline on node-a: row ${j.id} is executing since t = ${clock(j.attemptedAt)}, more than rescue_after ago. It becomes available.`);
      } else {
        j.state = 'discarded';
        say(`Lifeline on node-a: row ${j.id} is executing since t = ${clock(j.attemptedAt)}, and it has no attempts left. It becomes discarded.`);
      }
    }
    if (old.length) at(Math.floor(S.t) + 1, 'stage');
  };

  const snapshot = () => ({
    t: S.t,
    lines: S.lines,
    jobs: jobs.map(j => ({id: j.id, label: j.label, state: j.state, attempt: j.attempt, max: j.max, scheduledAt: j.scheduledAt, attemptedBy: j.attemptedBy, snoozed: j.snoozed})),
    nodes: nodes.map(n => ({name: n.name, limit: n.limit, leader: n.leader, up: n.up, stopping: n.stopping, running: n.running.map(r => ({id: r.job.id, attempt: r.attempt}))})),
    work: jobs.filter(j => j.starts > 1 || (j.key && j.calls > 1)).map(j => ({id: j.id, starts: j.starts, key: j.key, calls: j.calls}))
  });

  say(`Oban.insert_all/2 commits ${jobs.length === 1 ? 'one row' : `${jobs.length} rows`} in the queue ${c.queue}. The notification reaches each producer.`);
  fetchAll();
  S.frames.push(snapshot());
  for (const s of c.stops) at(s.at, 'stop', {node: nodes[s.node]});
  at(LIFELINE_EVERY, 'lifeline');

  while (S.timers.length) {
    S.timers.sort((a, b) => a.at - b.at || a.seq - b.seq);
    const next = S.timers[0];
    if (next.at > c.until) break;
    S.t = next.at;
    S.lines = [];
    while (S.timers.length && S.timers[0].at === S.t) {
      const e = S.timers.shift();
      if (e.type === 'finish') finish(e.run);
      else if (e.type === 'stage') stage();
      else if (e.type === 'stop') stop(e.node);
      else if (e.type === 'kill') kill(e.node);
      else if (e.type === 'lifeline') lifeline();
      S.timers.sort((a, b) => a.at - b.at || a.seq - b.seq);
    }
    if (S.lines.length) S.frames.push(snapshot());
  }
  return S.frames;
};

{
  const root = $('#model');
  if (root) {
    let c = CASES[0];
    let frames = simulate(c);
    let i = 0;

    $('#dk-case').innerHTML = CASES.map((x, k) =>
      `<button class="btn" type="button" data-v="${x.id}" aria-pressed="${k === 0}"><b>${esc(x.title)}</b><small>${esc(x.small)}</small></button>`).join('');
    $('#dk-case').addEventListener('click', e => {
      const b = e.target.closest('button[data-v]');
      if (!b) return;
      for (const x of $$('button', $('#dk-case'))) x.setAttribute('aria-pressed', String(x === b));
      c = CASES.find(x => x.id === b.dataset.v);
      frames = simulate(c);
      i = 0;
      draw();
    });

    const conf = () => [
      `worker ${esc(c.worker)}`,
      `queue <code>${c.queue}</code>, limit ${c.nodes[0]} on each node`,
      `<code>max_attempts</code>: ${[...new Set(c.jobs.map(j => j.max))].join(' and ')}`,
      `<code>rescue_after</code>: ${duration(c.rescueAfter)}, Lifeline each 60 s`,
      `<code>shutdown_grace_period</code>: ${GRACE} s`,
      'node-a is the leader: its stager and its Lifeline run'
    ].map(x => `<li>${x}</li>`).join('');

    const when = (j, t) => {
      if (j.state === 'scheduled' || j.state === 'retryable') return `${clock(j.scheduledAt)} <span class="dkin">(in ${clock(j.scheduledAt - t)})</span>`;
      return clock(j.scheduledAt);
    };

    const draw = () => {
      const f = frames[i];
      $('#dk-conf').innerHTML = conf();
      $('#dk-time').textContent = `t = ${clock(f.t)}`;
      $('#dk-count').textContent = `Step ${i + 1} of ${frames.length}`;
      $('#dk-log').innerHTML = f.lines.map(l => `<li class="cur">${esc(l)}</li>`).join('');
      $('#dk-rows').innerHTML = f.jobs.map(j =>
        `<tr><td>${j.id}</td><td>${esc(j.label)}</td><td><span class="dkst st-${j.state}">${j.state}</span></td><td>${j.attempt} of ${j.max}</td><td>${when(j, f.t)}</td><td>${j.attemptedBy ? `<code>${j.attemptedBy}</code>` : '<code>nil</code>'}</td></tr>`).join('');
      $('#dk-nodes').innerHTML = f.nodes.map(n => {
        const status = !n.up ? 'down' : n.stopping ? 'stopping' : 'up';
        const slots = Array.from({length: n.limit}, (_, k) => {
          const r = n.running[k];
          return r ? `<span class="dkslot on">row ${r.id} · attempt ${r.attempt}</span>` : '<span class="dkslot">free</span>';
        }).join('');
        return `<div class="dknode ${status}"><b>${n.name}</b><span>${n.leader ? 'leader · ' : ''}${status}</span><div class="dkslots">${n.up ? slots : '<span class="dkslot">no producer</span>'}</div></div>`;
      }).join('');
      $('#dk-work').innerHTML = f.work.length
        ? f.work.map(w => w.key
          ? `Row ${w.id} started ${w.starts} times. The gateway got ${w.calls} calls with the key <code>booking-${w.key}</code>, and made one charge.`
          : `Row ${w.id} started ${w.starts} times. Each start ran perform/1 from the beginning.`).join('<br>')
        : 'Each row started its work one time so far.';
      $('#dk-first').disabled = $('#dk-prev').disabled = i === 0;
      $('#dk-last').disabled = $('#dk-next').disabled = i === frames.length - 1;
    };

    $('#dk-first').addEventListener('click', () => { i = 0; draw(); });
    $('#dk-prev').addEventListener('click', () => { if (i > 0) i -= 1; draw(); });
    $('#dk-next').addEventListener('click', () => { if (i < frames.length - 1) i += 1; draw(); });
    $('#dk-last').addEventListener('click', () => { i = frames.length - 1; draw(); });
    draw();
  }
}

/* What perform/1 gets back from the args */
{
  const root = $('#ar');
  if (root) {
    const draw = id => {
      const a = ARGS.find(x => x.id === id);
      $('#ar-trip').innerHTML = [
        ['The args of new/2', a.input],
        ['The column args (jsonb)', a.error ? 'no row' : a.stored],
        ['What perform/1 gets', a.error ? a.error : a.back]
      ].map(([title, text]) => `<div><b>${esc(title)}</b>${esc(text)}</div>`).join('');
      $('#ar-v').textContent = a.verdict;
    };
    seg($('#ar-case'), ARGS.map(a => [a.id, esc(a.label)]), ARGS[0].id, draw);
    draw(ARGS[0].id);
  }
}

/* Where the job goes, and where the process stops */
{
  const root = $('#cm');
  if (root) {
    const DESIGNS = {
      oban: {label: 'Oban.insert/2 in the transaction', steps: ['BEGIN', 'INSERT booking', 'INSERT job', 'COMMIT', 'NOTIFY'], commit: 3, job: 2},
      after: {label: 'Oban.insert/2 after the commit', steps: ['BEGIN', 'INSERT booking', 'COMMIT', 'INSERT job', 'NOTIFY'], commit: 2, job: 3},
      broker: {label: 'A broker after the commit', steps: ['BEGIN', 'INSERT booking', 'COMMIT', 'send to Redis'], commit: 2, job: 3}
    };
    const STOPS = {none: 'no stop', before: 'before the commit', after: 'right after the commit'};
    let design = 'oban', stopAt = 'after';
    const draw = () => {
      const d = DESIGNS[design];
      const stopIndex = stopAt === 'none' ? -1 : stopAt === 'before' ? d.commit : d.commit + 1;
      const committed = stopAt !== 'before';
      const jobDone = stopIndex === -1 || d.job < stopIndex;
      const booking = committed;
      const job = design === 'oban' ? committed : committed && jobDone;
      $('#cm-steps').innerHTML = d.steps.map((s, k) => {
        const cls = k === stopIndex ? 'crash' : stopIndex === -1 || k < stopIndex ? 'done' : '';
        return `<li class="${cls}">${esc(s)}${k === stopIndex ? ' · the process stops' : ''}</li>`;
      }).join('');
      $('#cm-trip').innerHTML = [
        ['The booking', booking ? 'exists' : 'does not exist'],
        [design === 'broker' ? 'The message in Redis' : 'The job row', job ? 'exists' : 'does not exist']
      ].map(([title, text]) => `<div><b>${esc(title)}</b>${esc(text)}</div>`).join('');
      $('#cm-v').textContent = booking && !job
        ? 'A booking that nobody charges. Nothing in the system knows that a job is missing.'
        : !booking && !job
          ? 'The rollback removes the booking. No job exists, and the caller gets an error.'
          : 'The booking and its job both exist.';
    };
    seg($('#cm-design'), Object.entries(DESIGNS).map(([k, v]) => [k, esc(v.label)]), design, v => { design = v; draw(); });
    seg($('#cm-stop'), Object.entries(STOPS).map(([k, v]) => [k, esc(v)]), stopAt, v => { stopAt = v; draw(); });
    draw();
  }
}

/* Which rows each fetch takes */
{
  const root = $('#fe');
  if (root) {
    const ROWS = [
      {id: 1, priority: 0, at: '10:00:01'}, {id: 2, priority: 1, at: '10:00:00'}, {id: 3, priority: 0, at: '10:00:02'},
      {id: 4, priority: 9, at: '09:59:00'}, {id: 5, priority: 0, at: '10:00:02'}, {id: 6, priority: 0, at: '10:00:03'}
    ];
    const order = [...ROWS].sort((a, b) => a.priority - b.priority || a.at.localeCompare(b.at) || a.id - b.id);
    const s = {al: 2, ar: 0, bl: 2, br: 0};
    const draw = () => {
      const da = Math.max(0, s.al - Math.min(s.ar, s.al));
      const db = Math.max(0, s.bl - Math.min(s.br, s.bl));
      const a = order.slice(0, da).map(r => r.id);
      const b = order.slice(da, da + db).map(r => r.id);
      $('#fe-rows').innerHTML = ROWS.map(r => {
        const who = a.includes(r.id) ? 'node-a' : b.includes(r.id) ? 'node-b' : 'waits';
        return `<tr class="${who === 'waits' ? '' : who}"><td>${r.id}</td><td>${r.priority}</td><td>${r.at}</td><td>${order.indexOf(r) + 1}</td><td>${who}</td></tr>`;
      }).join('');
      const wait = order.filter(r => !a.includes(r.id) && !b.includes(r.id)).map(r => r.id);
      const part = (node, demand, ids) => demand ? `${node} asks for ${demand} and takes ${ids.length ? ids.join(', ') : 'nothing'}.` : `${node} has no free place and does not fetch.`;
      $('#fe-v').textContent = `${part('node-a', da, a)} ${part('node-b', db, b)} ${wait.length ? `Rows ${wait.join(', ')} wait.` : 'No row waits.'}`;
    };
    const nums = n => Array.from({length: n}, (_, k) => [k + 1, String(k + 1)]);
    const zero = n => Array.from({length: n + 1}, (_, k) => [k, String(k)]);
    seg($('#fe-al'), nums(3), s.al, v => { s.al = Number(v); draw(); });
    seg($('#fe-ar'), zero(3), s.ar, v => { s.ar = Number(v); draw(); });
    seg($('#fe-bl'), nums(3), s.bl, v => { s.bl = Number(v); draw(); });
    seg($('#fe-br'), zero(3), s.br, v => { s.br = Number(v); draw(); });
    draw();
  }
}

/* The row after one attempt */
{
  const root = $('#rs');
  if (root) {
    let ret = RESULTS[0].id, att = 'first';
    const draw = () => {
      const r = RESULTS.find(x => x.id === ret)[att];
      $('#rs-trip').innerHTML = [
        ['state', r.state], ['attempt', r.attempt], ['next run', r.next], ['added to errors', r.errors], ['meta', r.meta], ['telemetry event', r.event]
      ].map(([title, text]) => `<div><b>${esc(title)}</b>${esc(text)}</div>`).join('');
      const v = {
        completed: ret === 'atom_error' ? 'Oban does not know :error, so it logs a warning and counts the job as a success. It never runs again.' : 'The job is finished. The Pruner deletes the row after max_age.',
        retryable: 'The job runs again after the backoff. The stager makes it available at its time.',
        discarded: 'No attempts are left. The job stays discarded until somebody calls Oban.retry_job/2.',
        cancelled: 'No retry. Use cancel for an error that the next attempt cannot fix.',
        scheduled: 'A snooze is not an error, and Oban gives back the attempt.'
      };
      $('#rs-v').textContent = v[r.state];
    };
    seg($('#rs-ret'), RESULTS.map(r => [r.id, `<code>${esc(r.label)}</code>`]), ret, v => { ret = v; draw(); });
    seg($('#rs-att'), [['first', 'attempt 1 of 3'], ['last', 'attempt 3 of 3']], att, v => { att = v; draw(); });
    draw();
  }
}

/* The default backoff for each attempt */
{
  const root = $('#bo');
  if (root) {
    const input = $('#bo-max');
    const draw = () => {
      const max = Number(input.value);
      $('#bo-maxv').textContent = `max_attempts: ${max}`;
      const rows = [];
      let lo = 0, hi = 0;
      for (let a = 1; a < max; a++) {
        const base = backoffBase(a, max);
        lo += base;
        hi += jitterMax(base);
        rows.push({a, base, top: jitterMax(base), lo, hi});
      }
      const scale = Math.log10(jitterMax(backoffBase(20, 20)));
      $('#bo-rows').innerHTML = rows.length
        ? rows.map(r => `<div class="meter"><span>after attempt ${r.a}</span><span class="bar"><i style="width:${Math.max(2, Math.log10(r.top) / scale * 100)}%"></i></span><span>${duration(r.base)} to ${duration(r.top)}</span></div>`).join('')
        : '<p class="steptext">No retries: the first error discards the job.</p>';
      $('#bo-v').textContent = rows.length
        ? `Attempt ${max} starts ${duration(rows.at(-1).lo)} to ${duration(rows.at(-1).hi)} after attempt 1.${max > 20 ? ' Above 20 attempts, Oban scales each attempt to the range 0 to 20, so the waits repeat.' : ''}`
        : 'With max_attempts: 1, the job has one attempt.';
    };
    input.addEventListener('input', draw);
    draw();
  }
}

/* A job that runs, and the stop of its node */
{
  const root = $('#st');
  if (root) {
    const s = {len: 40, stop: 'deploy', rescue: 1800, timeout: 'infinity'};
    const firstRescue = (startedAt, rescue) => (Math.floor((startedAt + rescue) / LIFELINE_EVERY) + 1) * LIFELINE_EVERY;
    const draw = () => {
      const steps = [['0 s', 'node-b fetches the job: executing, attempt 1.']];
      const limit = s.timeout === 'infinity' ? Infinity : 30;
      const end = Math.min(s.len, limit);
      const endText = s.len <= limit ? 'the job returns :ok: completed' : 'the timeout stops the process: Oban.TimeoutError, retryable';
      let verdict;
      if (s.stop === 'none') {
        const rescueAt = firstRescue(0, s.rescue);
        if (rescueAt < end) {
          steps.push([clock(rescueAt), 'Lifeline: the row is executing for longer than rescue_after, so it becomes available.']);
          steps.push([clock(rescueAt + 1), 'A producer fetches the row: attempt 2 starts while attempt 1 still runs.']);
          steps.push([clock(end), 'Attempt 1 ends. Its UPDATE needs its own attempted_at, so it changes nothing.']);
          verdict = 'Two attempts ran at the same time. Set rescue_after longer than the longest job, and give the worker a timeout.';
        } else {
          steps.push([clock(end), endText + '.']);
          verdict = s.len <= limit ? 'The job ends normally.' : 'The job needs more than its timeout, so each attempt fails. After max_attempts, it ends discarded.';
        }
      } else {
        const deadline = s.stop === 'deploy' ? 2 + GRACE : 2;
        steps.push(['2 s', s.stop === 'deploy' ? `A deploy stops node-b. The watchman waits up to ${GRACE} s.` : 'kill -9 stops node-b at once. No process can write the row.']);
        if (s.stop === 'deploy' && end <= deadline) {
          steps.push([clock(end), endText + ', during the grace period.']);
          verdict = 'The job ended inside the grace period, so the stop changed nothing.';
        } else {
          if (s.stop === 'deploy') steps.push([clock(deadline), 'The grace period ends. The supervisor stops the process of the job.']);
          steps.push([clock(deadline), 'The row stays executing, with attempted_by node-b: an orphan.']);
          const rescueAt = firstRescue(0, s.rescue);
          steps.push([clock(rescueAt), 'Lifeline on the leader: the row is older than rescue_after, so it becomes available.']);
          steps.push([clock(rescueAt + 1), 'node-a fetches the row: attempt 2 starts from the beginning.']);
          verdict = `The job waited ${clock(rescueAt - deadline)} as an orphan, then ran again. Each step of attempt 1 runs a second time.`;
        }
      }
      $('#st-steps').innerHTML = steps.map(([t, text]) => `<li><b>${esc(t)}</b> · ${esc(text)}</li>`).join('');
      $('#st-v').textContent = verdict;
    };
    seg($('#st-len'), [[5, '5 s'], [40, '40 s'], [2700, '45 min']], s.len, v => { s.len = Number(v); draw(); });
    seg($('#st-stop'), [['none', 'no stop'], ['deploy', 'a deploy'], ['kill', 'kill -9']], s.stop, v => { s.stop = v; draw(); });
    seg($('#st-rescue'), [[60, '1 min'], [1800, '30 min']], s.rescue, v => { s.rescue = Number(v); draw(); });
    seg($('#st-timeout'), [['infinity', ':infinity'], ['30', '30 s']], s.timeout, v => { s.timeout = v; draw(); });
    draw();
  }
}

/* Insert the same receipt two times */
{
  const root = $('#un');
  if (root) {
    const STATES = ['available', 'scheduled', 'executing', 'retryable', 'completed', 'cancelled', 'discarded', 'pruned'];
    const counted = ['available', 'scheduled', 'executing', 'retryable', 'completed'];
    let state = 'completed', how = 'insert';
    const draw = () => {
      let out, v;
      if (how === 'insert_all') {
        out = '[%Oban.Job{id: 42, conflict?: false}]';
        v = 'A second row. The Basic engine does not check unique in Oban.insert_all/2.';
      } else if (counted.includes(state)) {
        out = '{:ok, %Oban.Job{id: 41, conflict?: true}}';
        v = `No new row. The first job is ${state}, one of the :successful states, so Oban returns it.`;
      } else {
        out = '{:ok, %Oban.Job{id: 42, conflict?: false}}';
        v = state === 'pruned'
          ? 'A second row. The Pruner deleted the first job, and the check only sees rows that exist.'
          : `A second row. The default states leave out ${state} jobs.`;
      }
      $('#un-out').textContent = out;
      $('#un-v').textContent = `${v} The ids are examples.`;
    };
    seg($('#un-state'), STATES.map(x => [x, x === 'pruned' ? 'deleted by the Pruner' : x]), state, v => { state = v; draw(); });
    seg($('#un-how'), [['insert', 'Oban.insert/2'], ['insert_all', 'Oban.insert_all/2']], how, v => { how = v; draw(); });
    draw();
  }
}

/* Limits for each node, and the pool */
{
  const root = $('#li');
  if (root) {
    const s = {nodes: 3, pay: 2};
    const POOL = 10;
    const OTHER = 5 + 1;
    const draw = () => {
      const perNode = s.pay + OTHER;
      const rows = [
        ['Charges at the gateway at once', s.nodes * s.pay, 20, `${s.nodes} × ${s.pay}`],
        ['Jobs at once on one node', perNode, POOL, `${s.pay} + 5 + 1, with a pool of ${POOL}`],
        ['Jobs at once in the cluster', s.nodes * perNode, 4 * (5 + OTHER), `${s.nodes} × ${perNode}`]
      ];
      $('#li-rows').innerHTML = rows.map(([label, value, max, how]) =>
        `<div class="meter${label.startsWith('Jobs at once on one') && value >= POOL ? ' bad' : ''}"><span>${esc(label)}</span><span class="bar"><i style="width:${Math.min(100, value / max * 100)}%"></i></span><span>${value} <small>(${esc(how)})</small></span></div>`).join('');
      $('#li-v').textContent = perNode >= POOL
        ? `The jobs of one node can hold all ${POOL} connections. Web requests and the queries of Oban itself then wait for a connection.`
        : `The jobs of one node can hold ${perNode} of the ${POOL} connections. ${POOL - perNode} stay for web requests and for the queries of Oban itself.`;
    };
    seg($('#li-nodes'), [1, 2, 3, 4].map(n => [n, String(n)]), s.nodes, v => { s.nodes = Number(v); draw(); });
    seg($('#li-pay'), [1, 2, 3, 4, 5].map(n => [n, String(n)]), s.pay, v => { s.pay = Number(v); draw(); });
    draw();
  }
}
}
