{
const DATA = __DATA__;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const code = s => `<code>${esc(s)}</code>`;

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

const box = (d, pop = false) => {
  const p = pop ? ' pop' : '';
  const none = '<span class="cnone">empty</span>';
  switch (d.kind) {
    case 'list':
      return `<span class="cbox${p}"><span class="ctag">list</span>${d.items.map(i => box(i)).join('') || none}</span>`;
    case 'map':
      return `<span class="cbox${p}"><span class="ctag">map</span>${d.pairs.map(x =>
        `<span class="cpair"><span class="ckey">${esc(x.key)} =&gt;</span>${box(x.value)}</span>`).join('') || none}</span>`;
    case 'ok':
      return `<span class="cbox ok${p}"><span class="ctag">:ok</span>${box(d.items[0])}</span>`;
    case 'error':
      return `<span class="cbox error${p}"><span class="ctag">:error</span><span class="cerr">${esc(d.text)}</span></span>`;
    default:
      return `<span class="cval${p}">${esc(d.text)}</span>`;
  }
};

const lines = (text, classOf) => text.split('\n').map((line, i) => {
  const cls = classOf(line, i);
  return `<span class="ln${cls ? ` ${cls}` : ''}">${esc(line) || ' '}</span>`;
}).join('');

const arrow = label => `<span class="arr">${label}</span>`;

/* Payments.totals/2, step by step */
{
  const L = DATA.desk;
  const STAGES = [
    {
      flow: '1 · Parse',
      title: 'Parse each line',
      marks: ['|> Enum.map(&Payment.parse/1)'],
      pattern: '<b>Functor</b>: <code>Enum.map/2</code> on the list. Each call of <code>Payment.parse/1</code> is a <b>monad</b>: a <code>with</code> of three steps.',
      rule: () => 'Enum.map/2 keeps the structure of the list: each line gives one result, in the same order. Each Payment.parse/1 stops at its first error.'
    },
    {
      flow: '2 · Collect',
      title: 'Collect the results',
      marks: ['|> Result.all()'],
      pattern: '<b>Monad</b>: the first error stops the work.',
      rule: () => 'Result.all/1 goes through the results in order. It returns the first error, or one ok result with all payments.'
    },
    {
      flow: '3 · Chunks',
      title: 'Total each chunk in a process',
      marks: ['|> Result.map(', '|> Enum.chunk_every(chunk_size)', '|> Task.async_stream(&of/1)'],
      pattern: '<b>Functor</b>: <code>Result.map/2</code> on the result. Inside it, a <b>monoid</b>: the totals.',
      rule: () => 'Result.map/2 calls Totals.of/2 only on an ok result. Totals.of/1 adds up each chunk in its own process, from the identity element %{}.'
    },
    {
      flow: '4 · Combine',
      title: 'Combine the parts',
      marks: ['|> Result.map(', '|> Enum.reduce(empty()'],
      pattern: '<b>Monoid</b>: <code>Totals.combine/2</code> with the identity element <code>%{}</code>.',
      rule: () => 'Totals.combine/2 is associative, so the chunk size does not change the totals. For no lines, the result is the identity element %{}.'
    }
  ];
  const source = `${L.code}\n\n${L.totals_code}`;
  let preset = 'good', size = 2, stage = 0;

  $('#ln-in').innerHTML = L.presets.map(p =>
    `<button class="btn" type="button" data-v="${p.id}" aria-pressed="${p.id === preset}"><b>${esc(p.label)}</b><small>${p.lines.length ? esc(p.lines.join('  ')) : '[]'}</small></button>`).join('');
  $('#ln-in').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    for (const x of $$('button', $('#ln-in'))) x.setAttribute('aria-pressed', String(x === b));
    preset = b.dataset.v;
    stage = 0;
    draw();
  });
  seg($('#ln-size'), L.chunk_sizes.map(s => [String(s), String(s)]), String(size), v => { size = Number(v); draw(); });
  $('#ln-flow').innerHTML = STAGES.map(s => `<li>${s.flow}</li>`).join('');

  const view = (run, i) => {
    if (i === 0) {
      if (!run.parsed.length) return '<p class="out">The list is empty: <code>[]</code>. <code>Enum.map/2</code> returns <code>[]</code>.</p>';
      return `<div class="cbox block"><span class="ctag">list</span>${run.parsed.map(p =>
        `<div class="lnrow"><span>${esc(JSON.stringify(p.line))}</span><span class="${p.ok ? 'ok' : 'bad'}">${esc(p.result)}</span></div>`).join('')}</div>`;
    }
    if (i === 1) return `<p class="out${run.all.ok ? '' : ' bad'}">${esc(run.all.text)}</p>`;
    if (i === 2) {
      if (!run.chunks) return '<p class="out bad">The result is an error. <code>Result.map/2</code> does not call <code>Totals.of/2</code>, so no chunk starts.</p>';
      if (!run.chunks.length) return '<p class="out"><code>Enum.chunk_every/2</code> gives no chunks, so no Task process starts.</p>';
      return `<div class="lnchunks">${run.chunks.map((c, n) =>
        `<div class="lnchunk"><b>Chunk ${n + 1} · one Task process</b><ul>${c.payments.map(p => `<li>${esc(p)}</li>`).join('')}</ul><span class="tot">${esc(c.totals)}</span></div>`).join('')}</div>`;
    }
    const parts = run.chunks ? run.chunks.length : 0;
    const lead = !run.chunks
      ? 'No part to combine. The error of stage 2 is the result.'
      : parts
        ? `Enum.reduce/3 starts from %{} and combines ${parts} ${parts === 1 ? 'part' : 'parts'} with Totals.combine/2.`
        : 'No part to combine. Enum.reduce/3 returns its start value, the identity element %{}.';
    return `<p class="lnlead">${esc(lead)}</p><p class="out${run.chunks ? '' : ' bad'}">${esc(run.result)}</p>`;
  };

  function draw() {
    const run = L.runs[`${preset} ${size}`];
    const s = STAGES[stage];
    $$('#ln-flow li').forEach((li, i) => {
      li.className = i === stage ? 'on' : i < stage ? 'done' : '';
    });
    $('#ln-title').textContent = s.title;
    $('#ln-code').innerHTML = lines(source, line => s.marks.some(m => line.trim().startsWith(m)) ? 'hl' : '');
    $('#ln-view').innerHTML = view(run, stage);
    $('#ln-pattern').innerHTML = s.pattern;
    $('#ln-rule').textContent = s.rule(run);
    $('#ln-sizes').innerHTML = L.chunk_sizes.map(n =>
      `<tr${n === size ? ' class="cur"' : ''}><td>${n}</td><td>${esc(L.runs[`${preset} ${n}`].result)}</td></tr>`).join('');
    $('#ln-same').textContent = run.same_for_all_sizes
      ? 'Each chunk size gives the same result.'
      : 'The chunk sizes give different results.';
    $('#ln-count').textContent = `Stage ${stage + 1} of ${STAGES.length}`;
    $('#ln-prev').disabled = stage === 0;
    $('#ln-next').disabled = stage === STAGES.length - 1;
  }

  $('#ln-prev').addEventListener('click', () => { stage = Math.max(0, stage - 1); draw(); });
  $('#ln-next').addEventListener('click', () => { stage = Math.min(STAGES.length - 1, stage + 1); draw(); });
  draw();
}

/* map changes the values and keeps the structure */
{
  const F = DATA.functor;
  let container = 'list', f = 'double', g = 'add_one';

  seg($('#fn-c'), F.containers.map(c => [c.id, code(c.label)]), container, v => { container = v; draw(); });
  seg($('#fn-f'), F.firsts.map(n => [n, code(`${n}/1`)]), f, v => { f = v; draw(); });
  seg($('#fn-g'), F.seconds.map(n => [n, code(`${n}/1`)]), g, v => { g = v; draw(); });

  function draw() {
    const c = F.containers.find(x => x.id === container);
    const k = F.cases[`${container} ${f} ${g}`];
    $('#fn-rows').innerHTML = `
      <div class="fnrow"><h5>Two maps: first <code>f</code>, then <code>g</code></h5>
        <div class="fnline">${box(c.input)}${arrow(`map ${esc(f)}`)}${box(k.after_f, true)}${arrow(`map ${esc(g)}`)}${box(k.after_g, true)}</div>
        <pre>${esc(k.two)}</pre></div>
      <div class="fnrow"><h5>One map with both functions</h5>
        <div class="fnline">${box(c.input)}${arrow(`map ${esc(f)}, then ${esc(g)}`)}${box(k.after_fused, true)}</div>
        <pre>${esc(k.fused)}</pre></div>`;
    $('#fn-v').textContent = k.equal
      ? `Both rows give ${k.text}. What stays: ${c.stays}.`
      : 'The two rows give different values.';
  }
  draw();
}

/* When does each call run? */
{
  const O = DATA.order;
  const count = id => O.find(x => x.id === id).calls.length;
  let form = 'enum', shown = count(form);

  seg($('#ord-f'), O.map(o => [o.id, esc(o.label)]), form, v => { form = v; shown = count(form); draw(); });

  function draw() {
    const o = O.find(x => x.id === form);
    const n = o.calls.length;
    $('#ord-code').textContent = o.code;
    let html = '<span></span>' + o.calls.map((_, i) => `<span class="oh">call ${i + 1}</span>`).join('');
    for (const element of [1, 2, 3]) {
      html += `<span class="ol">value ${element}</span>`;
      o.calls.forEach((c, i) => {
        const on = c.element === element && i < shown;
        const cls = on ? ` ${c.fun === 'double' ? 'f' : 'g'}${i === shown - 1 ? ' cur' : ''}` : '';
        html += `<span class="oc${cls}">${on ? esc(c.call) : ''}</span>`;
      });
    }
    $('#ord-grid').innerHTML = html;
    let text = 'Select Next to run the first call.';
    if (shown) {
      const c = o.calls[shown - 1];
      text = `Call ${shown} of ${n}: ${c.call} runs for value ${c.element} of the list.`;
      if (o.between && shown === 3) text += ` The first Enum.map/2 is done. It made the intermediate list ${o.between}.`;
      if (shown === n) {
        text += ` All calls ran, and the result is ${o.result}.`;
        text += o.between ? ` The code made one intermediate list: ${o.between}.` : ' The code made no intermediate list.';
      }
    }
    $('#ord-text').textContent = text;
    $('#ord-count').textContent = `${shown} of ${n} calls`;
    $('#ord-start').disabled = shown === 0;
    $('#ord-prev').disabled = shown === 0;
    $('#ord-next').disabled = shown === n;
    $('#ord-all').disabled = shown === n;
  }

  $('#ord-prev').addEventListener('click', () => { shown = Math.max(0, shown - 1); draw(); });
  $('#ord-next').addEventListener('click', () => { shown += 1; draw(); });
  $('#ord-start').addEventListener('click', () => { shown = 0; draw(); });
  $('#ord-all').addEventListener('click', () => { shown = count(form); draw(); });
  draw();
}

/* Group the values in any way */
{
  const M = DATA.monoid;
  const LABELS = {'reduce': 'Enum.reduce/3', 'foldr': 'List.foldr/3', 'chunks of 2': 'chunks of 2', 'chunks of 4': 'chunks of 4'};
  let op = 'sum', grouping = 'reduce';

  seg($('#mo-op'), M.map(o => [o.id, code(o.label)]), op, v => { op = v; draw(); });
  seg($('#mo-g'), Object.entries(LABELS).map(([id, label]) => [id, esc(label)]), grouping, v => { grouping = v; draw(); });

  const tree = root => {
    const all = [];
    const leaves = [];
    const walk = n => {
      all.push(n);
      if (n.c) { n.c.forEach(walk); n.h = 1 + Math.max(...n.c.map(c => c.h)); } else { n.h = 0; leaves.push(n); }
    };
    walk(root);
    const width = n => Math.max(30, n.v.length * 7.6 + 14);
    let x = 0;
    for (const l of leaves) { l.w = width(l); l.x = x + l.w / 2; x += l.w + 12; }
    const place = n => {
      if (!n.c) return;
      n.c.forEach(place);
      n.x = (n.c[0].x + n.c[n.c.length - 1].x) / 2;
      n.w = width(n);
    };
    place(root);
    const left = Math.min(...all.map(n => n.x - n.w / 2));
    const right = Math.max(...all.map(n => n.x + n.w / 2));
    const row = 44, top = 8, boxH = 24;
    const y = n => top + (root.h - n.h) * row;
    const shift = 8 - left;
    const W = right - left + 16, H = top + root.h * row + boxH + 8;
    const edges = all.filter(n => n.c).flatMap(n => n.c.map(c =>
      `<line class="e" x1="${c.x + shift}" y1="${y(c)}" x2="${n.x + shift}" y2="${y(n) + boxH}"/>`)).join('');
    const nodes = all.map(n => {
      const cls = n === root ? 'n rt' : n.k === 'node' ? 'n' : n.k === 'empty' ? 'em' : 'lf';
      return `<g class="${cls}"><rect x="${n.x + shift - n.w / 2}" y="${y(n)}" width="${n.w}" height="${boxH}" rx="6"/><text x="${n.x + shift}" y="${y(n) + 16.5}" text-anchor="middle">${esc(n.v)}</text></g>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="The tree of combine calls">${edges}${nodes}</svg>`;
  };

  function draw() {
    const o = M.find(x => x.id === op);
    const g = o.groupings.find(x => x.id === grouping);
    const first = o.groupings[0].result;
    $('#mo-code').textContent = g.code;
    $('#mo-tree').innerHTML = tree(g.tree);
    $('#mo-tree').classList.toggle('bad', !o.monoid);
    $('#mo-table').innerHTML = o.groupings.map(x => {
      const same = x.result === first;
      return `<tr${x.id === grouping ? ' class="cur"' : ''}><td>${esc(LABELS[x.id])}</td><td><code>${esc(x.result)}</code></td><td class="${same ? 'yes' : 'no'}">${same ? 'yes' : 'no'}</td></tr>`;
    }).join('');
    const results = new Set(o.groupings.map(x => x.result));
    let text = o.monoid
      ? `All four groupings give ${first}. The combine operation is associative, and the identity element ${o.empty} changes nothing.`
      : `The four groupings give ${results.size} different results. Subtraction is not associative, so the grouping changes the result.`;
    if (g.combined !== g.result) text += ` Mean.value/1 turns ${g.combined} into ${g.result} at the end.`;
    $('#mo-v').textContent = text;
  }
  draw();
}

/* map puts a container inside a container */
{
  const N = DATA.nest;
  const TEXT = {
    'ok map': 'Two levels: an ok result inside an ok result. The next step gets a result, not a payment.',
    'ok bind': 'One level: Result.bind/2 returns the result of Payment.parse/1. The next step gets the payment.',
    'bad map': 'Two levels: an error result inside an ok result. The outer :ok hides the error from the next step.',
    'bad bind': 'One level: the error of the step is the result. The next bind passes it to the end.',
    'error map': 'The input is an error, so Result.map/2 does not call the step. The error stays as it is.',
    'error bind': 'The input is an error, so Result.bind/2 does not call the step. The error stays as it is.',
    'list map': 'Two levels: a list of lists. Enum.map/2 gives one list for each line.',
    'list bind': 'One level: Enum.flat_map/2 joins the lists that the step returns. Two lines give three values.'
  };
  let input = 'ok', operation = 'map';

  seg($('#ne-in'), N.map(c => [c.id, code(c.label)]), input, v => { input = v; draw(); });
  seg($('#ne-op'), [['map', 'map'], ['bind', 'bind']], operation, v => { operation = v; draw(); });

  function draw() {
    const c = N.find(x => x.id === input);
    const r = c[operation];
    const step = c.id === 'list' ? 'String.split/1' : 'Payment.parse/1';
    $('#ne-code').textContent = r.code;
    $('#ne-row').innerHTML = `${box(c.input)}${arrow(`${operation} with ${step}`)}${box(r.value, true)}`;
    $('#ne-out').textContent = r.text;
    $('#ne-v').textContent = TEXT[`${input} ${operation}`];
  }
  draw();
}

/* Step through the forms of Payment.parse/1 and the check */
{
  const MN = DATA.monad;
  const GO = [
    'func Parse(line string) (Payment, error) {',
    '\tname, amount, err := split(line)',
    '\tif err != nil {',
    '\t\treturn Payment{}, err',
    '\t}',
    '\tcustomer, err := checkCustomer(name)',
    '\tif err != nil {',
    '\t\treturn Payment{}, err',
    '\t}',
    '\tcents, err := parseCents(amount)',
    '\tif err != nil {',
    '\t\treturn Payment{}, err',
    '\t}',
    '\treturn Payment{Customer: customer, Cents: cents}, nil',
    '}'
  ].join('\n');
  const STEPS = ['split', 'customer', 'cents', 'build'];
  const FORMS = {
    with: {
      label: 'with',
      code: MN.forms.with,
      names: ['Payment.split/1', 'Payment.customer/1', 'Payment.cents/1', '%Payment{}', 'Result'],
      marks: {split: ['<- split(line)'], customer: ['<- customer(name)'], cents: ['<- cents(amount)'], build: ['{:ok, %Payment{']},
      errors: {}
    },
    case: {
      label: 'nested case',
      code: MN.forms.case,
      names: ['Payment.split/1', 'Payment.customer/1', 'Payment.cents/1', '%Payment{}', 'Result'],
      marks: {split: ['case Payment.split(line)'], customer: ['case Payment.customer(name)'], cents: ['case Payment.cents(amount)'], build: ['{:ok, cents} ->']},
      errors: {split: [14, 15], customer: [10, 11], cents: [7]}
    },
    bind: {
      label: 'Result.bind/2',
      code: MN.forms.bind,
      names: ['Payment.split/1', 'Payment.customer/1', 'Payment.cents/1', '%Payment{}', 'Result'],
      marks: {split: ['|> Payment.split()'], customer: ['|> Payment.customer()'], cents: ['|> Payment.cents()'], build: ['|> Result.map(fn cents']},
      errors: {}
    },
    go: {
      label: 'Go',
      code: GO,
      names: ['split', 'checkCustomer', 'parseCents', 'Payment{}', 'return'],
      marks: {split: [':= split(line)'], customer: [':= checkCustomer(name)'], cents: [':= parseCents(amount)'], build: ['return Payment{Customer']},
      errors: {split: [2, 3, 4], customer: [6, 7, 8], cents: [10, 11, 12]}
    },
    check: {
      label: 'check: all errors',
      code: MN.forms.check,
      names: ['Payment.split/1', 'Payment.customer/1', 'Payment.cents/1', '%Payment{}', 'Result'],
      marks: {split: ['case Payment.split(line)'], customer: ['Payment.customer(name)'], cents: ['Payment.cents(amount)'], build: ['|> Result.map(fn [customer']},
      errors: {split: [7, 8], customer: [4], cents: [4]},
      independent: true
    }
  };
  let input = MN.inputs[0].line, form = 'with', at = 0;

  seg($('#mn-in'), MN.inputs.map(i => [i.line, code(JSON.stringify(i.line))]), input, v => { input = v; at = 0; draw(); });
  seg($('#mn-form'), Object.entries(FORMS).map(([id, f]) => [id, esc(f.label)]), form, v => { form = v; draw(); });

  function draw() {
    const inp = MN.inputs.find(i => i.line === input);
    const f = FORMS[form];
    const steps = f.independent ? inp.check.steps : inp.steps;
    const result = f.independent ? inp.check.result : inp.result;
    const errors = steps.filter(s => s.status === 'error');
    const failed = errors[0];
    const failedAt = failed ? STEPS.indexOf(failed.name) : -1;
    const marked = name => line => f.marks[name].some(m => line.includes(m));

    $('#mn-st').innerHTML = f.names.map((name, j) => {
      let cls = '';
      if (j < 4 && j <= at) {
        const s = steps[j];
        cls = s.status === 'error' ? 'bad' : s.status === 'skipped' ? 'skip' : j === at ? 'on' : 'done';
      }
      if (j === 4 && at === 4) cls = failed ? 'bad' : 'on';
      return `<li class="${cls}">${esc(name)}</li>`;
    }).join('');

    let classOf = () => '';
    let io;
    if (at < 4) {
      const s = steps[at];
      const name = STEPS[at];
      if (s.status === 'ok') classOf = line => marked(name)(line) ? 'hl' : '';
      if (s.status === 'error') classOf = (line, i) => marked(name)(line) || (f.errors[name] || []).includes(i) ? 'hle' : '';
      const title = `<b>Step ${at + 1}: ${esc(f.names[at])}</b>`;
      if (s.status === 'skipped') {
        io = `${title}<p>This step does not run. An earlier step returned an error.</p>`;
      } else {
        const input = s.input === null ? 'the customer and the cents of the steps before' : s.input;
        let note = s.status === 'error'
          ? 'The step returns an error. The error goes to the end, and no other step runs.'
          : name === 'build' ? 'All steps returned ok, so the code builds the payment.' : 'The value inside the ok result goes to the next step.';
        if (f.independent && name === 'split' && s.status === 'ok') note = 'The values inside the ok result go to the next two steps.';
        if (f.independent && name === 'customer') {
          note = s.status === 'error'
            ? 'The step returns an error. The cents step does not need the customer, so it still runs.'
            : 'The step returns ok. The cents step does not need the customer.';
        }
        if (f.independent && name === 'cents') note = 'Result.collect/1 gets the results of both steps.';
        io = `${title}<dl><dt>Input</dt><dd>${esc(input)}</dd><dt>Returns</dt><dd class="${s.status === 'error' ? 'bad' : ''}">${esc(s.output)}</dd></dl><p>${note}</p>`;
      }
    } else {
      if (failed) classOf = (line, i) => marked(failed.name)(line) || (f.errors[failed.name] || []).includes(i) ? 'hle' : '';
      else classOf = line => marked('build')(line) ? 'hl' : '';
      let note = form === 'go'
        ? 'The Go function returns the payment and nil, or an empty Payment and the error.'
        : 'The three forms of Payment.parse/1 return this value for this line.';
      if (failedAt >= 0) note += ` The first error came from step ${failedAt + 1}.`;
      if (f.independent) {
        note = failed
          ? `Result.collect/1 returns the reasons of ${errors.length === 1 ? 'the error' : `all ${errors.length} errors`} in a list. Payment.parse/1 returns only the first error: ${inp.result}.`
          : 'All steps returned ok, and the result is the same as the result of Payment.parse/1.';
      }
      io = `<b>Result</b><dl><dt>Returns</dt><dd class="${failed ? 'bad' : ''}">${esc(result)}</dd></dl><p>${esc(note)}</p>`;
    }
    $('#mn-code').innerHTML = lines(f.code, classOf);
    $('#mn-io').innerHTML = io;
    $('#mn-count').textContent = at < 4 ? `Step ${at + 1} of 4` : 'Result';
    $('#mn-prev').disabled = at === 0;
    $('#mn-next').disabled = at === 4;
  }

  $('#mn-prev').addEventListener('click', () => { at = Math.max(0, at - 1); draw(); });
  $('#mn-next').addEventListener('click', () => { at = Math.min(4, at + 1); draw(); });
  draw();
}
}
