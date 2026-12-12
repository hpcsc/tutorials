{
const DATA = __DATA__;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = n => Number(n).toLocaleString('en-AU');
const kb = bytes => `${num(Math.round(bytes / 1024))} KB`;

const seg = (root, items, current, pick) => {
  root.innerHTML = items.map(([value, label]) =>
    `<button type="button" data-v="${esc(value)}" aria-pressed="${value === current}">${label}</button>`).join('');
  root.addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b || !root.contains(b)) return;
    for (const x of $$('button[data-v]', root)) x.setAttribute('aria-pressed', String(x === b));
    pick(b.dataset.v);
  });
};

const mark = (text, words) => words.reduce(
  (html, word) => html.split(esc(word)).join(`<mark>${esc(word)}</mark>`), esc(text));

/* A live node, one command at a time */
{
  const D = DATA.desk;
  const PROMPT = 'iex(depot@127.0.0.1)';
  let problem = D.problems[0], step = 0;

  $('#lv-problem').innerHTML = D.problems.map((p, i) =>
    `<button class="btn" type="button" data-v="${p.id}" aria-pressed="${i === 0}"><b>${esc(p.title)}</b><small>${esc(p.focus)}</small></button>`).join('');
  $('#lv-problem').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    for (const x of $$('button', $('#lv-problem'))) x.setAttribute('aria-pressed', String(x === b));
    problem = D.problems.find(p => p.id === b.dataset.v);
    step = 0;
    draw();
  });

  const table = () => D.table.map(row => {
    const name = row.count > 1 ? `${row.name} × ${row.count}` : row.name;
    const on = row.name === problem.focus ? ' class="on"' : '';
    return `<tr${on}><td><code>${esc(name)}</code></td><td>${kb(row.memory)}</td><td>${num(row.reductions)}</td><td>${num(row.queue)}</td></tr>`;
  }).join('');

  const draw = () => {
    const s = problem.steps[step];
    const [input, ...rest] = s.transcript.split('\n');
    $('#lv-flow').innerHTML = problem.steps.map((x, i) =>
      `<li class="${i === step ? 'on' : ''}">${i + 1} · ${esc(x.title.split(' ').slice(0, 3).join(' '))}</li>`).join('');
    $('#lv-title').textContent = s.title;
    $('#lv-shell').innerHTML = `<span class="lvp">${esc(PROMPT)}${step + 1}&gt; </span><b>${esc(input)}</b>\n${mark(rest.join('\n'), [problem.focus])}`;
    $('#lv-found').textContent = s.found;
    $('#lv-cost').textContent = s.cost;
    $('#lv-symptom').textContent = problem.symptom;
    $('#lv-table').innerHTML = table();
    $('#lv-count').textContent = `Command ${step + 1} of ${problem.steps.length}`;
    $('#lv-prev').disabled = step === 0;
    $('#lv-next').disabled = step === problem.steps.length - 1;
  };

  $('#lv-prev').addEventListener('click', () => { if (step > 0) { step--; draw(); } });
  $('#lv-next').addEventListener('click', () => { if (step < problem.steps.length - 1) { step++; draw(); } });
  draw();
}

/* Where each line of a remote shell runs */
if ($('#rs')) {
  const R = DATA.remote;
  const STEPS = [
    {
      code: `$ ${R.command}`,
      text: `Your shell starts the node ${R.origin}. It connects to ${R.target} and starts the IEx shell there. The prompt shows the name of the target.`,
      on: ['you', 'link', 'them']
    },
    ...R.lines.map((line, i) => ({
      code: `iex(${R.target})${i + 1}> ${line.input}\n${line.output}`,
      text: [
        'node/0 returns the name of the node that runs the line: the target.',
        'System.pid/0 returns the ID of the operating system process of the target, not of your node. A test compares it with the ID that the target gave before the session.',
        'The shell process is on the target. Its pid starts with 0, and 0 means a process of the node that shows the pid.',
        'The group leader of the shell process is on your node. Each IO.puts and each result goes there, and your terminal shows it.'
      ][i],
      on: i === 3 ? ['you', 'link'] : ['them']
    })),
    {
      code: `iex(${R.target})5> ${R.eof}`,
      text: R.stopped
        ? 'The input ends, for example at the end of a pipe. The target node stops too. The tests of the example check this. Leave a remote shell in another way: section 3 shows how.'
        : 'The input ends.',
      on: ['them', 'down']
    }
  ];
  let step = 0;

  const nodes = on => `
    <div class="rsnode${on.includes('you') ? ' on' : ''}"><b>Your node</b><code>${esc(R.origin)}</code><span>reads the keys, prints the results</span></div>
    <div class="rslink${on.includes('link') ? ' on' : ''}" aria-hidden="true">distribution<br>over TCP</div>
    <div class="rsnode${on.includes('them') ? ' on' : ''}${on.includes('down') ? ' down' : ''}"><b>The target node</b><code>${esc(R.target)}</code><span>${on.includes('down') ? 'stopped' : 'runs each line'}</span></div>`;

  const draw = () => {
    const s = STEPS[step];
    $('#rs-nodes').innerHTML = nodes(s.on);
    $('#rs-code').textContent = s.code;
    $('#rs-text').textContent = s.text;
    $('#rs-count').textContent = `Step ${step + 1} of ${STEPS.length}`;
    $('#rs-prev').disabled = step === 0;
    $('#rs-next').disabled = step === STEPS.length - 1;
  };
  $('#rs-prev').addEventListener('click', () => { if (step > 0) { step--; draw(); } });
  $('#rs-next').addEventListener('click', () => { if (step < STEPS.length - 1) { step++; draw(); } });
  draw();
}

/* Sort all processes of the node by one key */
if ($('#so')) {
  const KEYS = [
    ['memory', 'Memory', kb, 'Depot.Quotes'],
    ['reductions', 'Reductions in 1 s', num, 'Depot.RateTable'],
    ['queue', 'Messages in the mailbox', num, 'Depot.Mailer']
  ];
  const PROBLEM = {
    'Depot.Quotes': 'the memory grows',
    'Depot.RateTable': 'the CPU is busy',
    'Depot.Mailer': 'emails arrive late'
  };
  let key = 'memory';

  const draw = () => {
    const [, , format] = KEYS.find(k => k[0] === key);
    const rows = DATA.sort[key];
    const max = Math.max(1, ...rows.map(r => r[key]));
    $('#so-rows').innerHTML = rows.map(r => {
      const width = Math.max(0.5, 100 * r[key] / max);
      const hit = PROBLEM[r.name] ? ' hit' : '';
      return `<div class="meter${hit}"><code>${esc(r.name)}</code><div class="bar"><i style="width:${width}%"></i></div><span>${format(r[key])}</span></div>`;
    }).join('');
    const top = rows[0].name;
    $('#so-v').textContent = PROBLEM[top]
      ? `The first process is ${top}. This key finds the problem "${PROBLEM[top]}".`
      : `The first process is ${top}.`;
  };
  seg($('#so-key'), KEYS.map(([v, label]) => [v, label]), key, v => { key = v; draw(); });
  draw();
}

/* A request for the state waits behind the mailbox */
if ($('#mb')) {
  const M = DATA.mailbox;
  const SCALE = 6000;
  let pick = String(M.runs[0].requested);

  const draw = () => {
    const run = M.runs.find(r => String(r.requested) === pick);
    const needed = run.queue * M.reply_ms;
    const pct = ms => `${Math.min(100, 100 * ms / SCALE)}%`;
    const ok = run.outcome.kind === 'ok';
    $('#mb-line').innerHTML = `
      <div class="mbtrack">
        <i class="mbneed" style="width:${pct(needed)}"></i>
        <i class="mbgot${ok ? '' : ' bad'}" style="width:${pct(run.get_state_ms)}"></i>
        <span class="mbtimeout" style="left:${pct(M.timeout_ms)}">timeout 5 s</span>
      </div>
      <div class="mbaxis"><span>0 s</span><span>2 s</span><span>4 s</span><span>6 s</span></div>
      <p class="legend"><b>Dark bar:</b> the wait of <code>:sys.get_state/1</code>. <b>Light bar:</b> ${num(run.queue)} messages × ${M.reply_ms} ms = ${num(needed)} ms.</p>`;
    $('#mb-table').innerHTML = `
      <tr><td><code>Process.info(pid, :message_queue_len)</code></td><td>${num(run.info_us)} µs</td><td>${num(run.queue)}</td></tr>
      <tr><td><code>:sys.get_state(Depot.Mailer)</code></td><td>${num(run.get_state_ms)} ms</td><td class="${ok ? '' : 'bad'}">${esc(run.outcome.text.split('\n')[0])}${ok ? '' : ' … time out'}</td></tr>`;
    $('#mb-v').textContent = ok
      ? `The answer came after the ${num(run.queue)} messages before it: ${num(run.get_state_ms)} ms.`
      : `The ${num(run.queue)} messages need ${num(needed)} ms, so the call stopped at the timeout. The request stays in the mailbox, and the Mailer continues.`;
  };
  seg($('#mb-queue'), M.runs.map(r => [String(r.requested), `${r.requested} messages`]), pick, v => { pick = v; draw(); });
  draw();
}

/* How much output one trace makes */
if ($('#tr')) {
  const T = DATA.trace;
  let fn = T.rates[0].function;

  const draw = () => {
    const rate = T.rates.find(r => r.function === fn);
    const busy = fn === T.rates[0].function;
    const rows = [
      ['Calls in one second', rate.per_second, ''],
      [':dbg, no limit: lines in one second', busy ? T.dbg.printed : rate.per_second, 'bad'],
      [`:recon_trace, limit ${T.recon.limit}: lines in total`, Math.min(T.recon.limit, rate.per_second), 'ok']
    ];
    const max = Math.log10(Math.max(...rows.map(r => r[1])) + 1);
    $('#tr-rows').innerHTML = rows.map(([label, value, cls]) =>
      `<div class="meter ${cls}"><span>${esc(label)}</span><div class="bar"><i style="width:${Math.max(0.5, 100 * Math.log10(value + 1) / max)}%"></i></div><span>${num(value)}</span></div>`).join('') +
      '<p class="legend">The bars use a log scale.</p>';
    $('#tr-v').textContent = busy
      ? `The example printed ${num(T.dbg.printed)} lines with :dbg in one second. :recon_trace printed ${T.recon.printed} lines and stopped the trace.`
      : `:dbg prints one line for each call: about ${num(rate.per_second)} lines each second, until you stop it. :recon_trace stops after ${T.recon.limit}.`;
  };
  seg($('#tr-fn'), T.rates.map(r => [r.function, `<code>${esc(r.function)}</code>`]), fn, v => { fn = v; draw(); });
  draw();
}
}
