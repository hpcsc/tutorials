{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const lines = s => esc(s).replace(/\n/g, '<br>');
const cells = rows => rows.map(([title, text, cls]) => `<div${cls ? ` class="${cls}"` : ''}><b>${esc(title)}</b>${lines(text)}</div>`).join('');
const seg = (root, attr, pick) => {
  root.addEventListener('click', e => {
    const b = e.target.closest(`button[${attr}]`);
    if (!b || !root.contains(b)) return;
    for (const x of $$(`button[${attr}]`, root)) x.setAttribute('aria-pressed', String(x === b));
    pick(b.getAttribute(attr));
  });
};

/*@DATA@*/

const tokens = s => s.match(/\s+|:[A-Za-z_][\w?!]*|[A-Za-z_][\w?!]*:(?!:)|[A-Za-z_][\w?!.]*|"(?:[^"\\]|\\.)*"|\d+|./g) || [];
const marked = (before, after) => {
  const a = tokens(before);
  const b = tokens(after);
  const table = Array.from({length: a.length + 1}, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const added = new Array(b.length).fill(true);
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) { added[j] = false; i += 1; j += 1; }
    else if (table[i + 1][j] >= table[i][j + 1]) i += 1;
    else j += 1;
  }
  let html = '';
  let open = false;
  b.forEach((t, j) => {
    const on = added[j] && !/^\s+$/.test(t);
    if (on && !open) { html += '<mark>'; open = true; }
    if (!on && open && !/^\s+$/.test(t)) { html += '</mark>'; open = false; }
    html += esc(t);
  });
  return open ? `${html}</mark>` : html;
};

let lForm = 0;
let lStep = 0;
const lDraw = () => {
  const f = FORMS[lForm];
  const last = f.steps.length;
  lStep = Math.max(0, Math.min(lStep, last));
  const names = [...f.steps.map(s => s.name), 'Tree'];
  $('#l-flow').innerHTML = names.map((n, i) => `<li class="${i === lStep ? 'on' : i < lStep ? 'done' : ''}">${esc(n)}</li>`).join('');
  const code = $('#l-code');
  if (lStep < last) {
    const s = f.steps[lStep];
    $('#l-title').textContent = lStep === 0 ? 'The written form' : `Step ${lStep}: ${s.name.replace(/^\d · /, '')}`;
    code.innerHTML = lStep === 0 ? esc(s.code) : marked(f.steps[lStep - 1].code, s.code);
    $('#l-note').innerHTML = fmt(s.note);
    $('#l-callee').hidden = true;
  } else {
    $('#l-title').textContent = 'The tree that the parser makes';
    code.textContent = f.ast;
    $('#l-note').innerHTML = fmt(f.astNote);
    const callee = $('#l-callee');
    callee.hidden = false;
    callee.innerHTML = `<p><b>After the parser:</b> ${fmt(f.callee)}</p>` +
      (f.expanded ? `<p class="lnext">The macro returns this code:</p><div class="code"><pre><code class="lang-elixir">${esc(f.expanded)}</code></pre></div>` : '');
  }
  $('#l-count').textContent = `Step ${lStep + 1} of ${last + 1}`;
  $('#l-prev').disabled = lStep === 0;
  $('#l-next').disabled = lStep === last;
};
const lPick = id => {
  const i = FORMS.findIndex(f => f.id === id);
  if (i < 0) return;
  lForm = i;
  lStep = 0;
  for (const b of $$('#l-list button')) b.setAttribute('aria-pressed', String(b.dataset.l === id));
  lDraw();
};
if ($('#explorer')) {
  const groups = [...new Set(FORMS.map(f => f.group))];
  $('#l-list').innerHTML = groups.map(g => `<p class="lgroup">${esc(g)}</p>` + FORMS.filter(f => f.group === g).map(f => `<button type="button" data-l="${esc(f.id)}" aria-pressed="${f.id === FORMS[0].id}">${esc(f.label)}</button>`).join('')).join('');
  seg($('#l-list'), 'data-l', lPick);
  $('#l-prev').addEventListener('click', () => { lStep -= 1; lDraw(); });
  $('#l-next').addEventListener('click', () => { lStep += 1; lDraw(); });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-pick]');
    if (a) lPick(a.dataset.pick);
  });
  lDraw();
}

let brKind = 'function';
let brCond = 'true';
const BR_VERDICT = {
  function: 'Both branches ran before the call. The function returned the correct value, but the other branch printed its line too.',
  macro: 'Only one branch ran. The macro put a `case` in place of the call, and the `case` ran one clause.',
  kernel: 'Only one branch ran. `if` is a macro in `Kernel`, and it works the same way as `macro_if`.'
};
const brDraw = () => {
  const d = BRANCHES[`${brKind}:${brCond === 'true' ? 'true' : ''}`];
  $('#br-code').textContent = `condition = ${brCond}\n\n${d.code}`;
  $('#br-out').innerHTML = cells([['Printed', d.printed || '(nothing)'], ['Returned', d.value]]);
  $('#br-v').innerHTML = fmt(BR_VERDICT[brKind]);
};
if ($('#br')) {
  seg($('#br'), 'data-k', v => { brKind = v; brDraw(); });
  seg($('#br'), 'data-c', v => { brCond = v; brDraw(); });
  brDraw();
}

const readingWidget = (root, rows) => {
  if (!root) return;
  const opts = $('.ropts', root);
  opts.innerHTML = rows.map((r, i) => `<button type="button" data-r="${i}" aria-pressed="${i === 0}">${esc(r.code)}</button>`).join('');
  const draw = i => {
    const r = rows[i];
    $('.rout', root).innerHTML = cells([['You write', r.code], ['The parser reads', r.reading], ['Result', r.result, r.bad ? 'bad' : '']]);
  };
  seg(opts, 'data-r', v => draw(Number(v)));
  draw(0);
};
readingWidget($('#blk'), READINGS.block);
readingWidget($('#par'), READINGS.parens);

const kwDraw = i => {
  const k = KEYWORD[i];
  const out = $('#kw-out');
  out.innerHTML = k.ok
    ? cells([['The long form', k.long], ['Keyword.get(options, :limit)', k.get], ['Map.new(options)', k.map], ['Listing.join(~w(pen ink cap), options)', k.join, k.joinBad ? 'bad' : '']])
    : cells([['The parser', k.error, 'bad']]);
};
if ($('#kw')) {
  $('#kw-opts').innerHTML = KEYWORD.map((k, i) => `<button type="button" data-kw="${i}" aria-pressed="${i === 0}">${esc(k.code)}</button>`).join('');
  seg($('#kw-opts'), 'data-kw', v => kwDraw(Number(v)));
  kwDraw(0);
}

let dotValue = DOT.values[0].key;
let dotForm = DOT.forms[0].key;
const dotDraw = () => {
  const c = DOT.cells[`${dotValue}:${dotForm}`];
  const v = DOT.values.find(x => x.key === dotValue).text;
  const f = DOT.forms.find(x => x.key === dotForm).text;
  const out = $('#dot-out');
  out.textContent = [`x = ${v}`, f, ...c.warnings.map(w => `warning: ${w}`), c.ok ? `#=> ${c.text}` : c.text].join('\n');
  out.classList.toggle('bad', !c.ok);
};
if ($('#dot')) {
  $('#dot-v').innerHTML = DOT.values.map((x, i) => `<button type="button" data-dv="${x.key}" aria-pressed="${i === 0}">x = ${esc(x.text)}</button>`).join('');
  $('#dot-f').innerHTML = DOT.forms.map((x, i) => `<button type="button" data-df="${x.key}" aria-pressed="${i === 0}">${esc(x.text)}</button>`).join('');
  seg($('#dot-v'), 'data-dv', v => { dotValue = v; dotDraw(); });
  seg($('#dot-f'), 'data-df', v => { dotForm = v; dotDraw(); });
  dotDraw();
}

const capDraw = i => {
  const c = CAPTURE[i];
  $('#cap-out').innerHTML = c.ok
    ? cells([['The same function with fn', c.long], ['Arity', String(c.arity)], ['Function.info(f, :type)', `{:type, ${c.type}}`], ['inspect(f)', c.inspect], ['A call', `${c.call}\n#=> ${c.result}`]])
    : cells([['The compile fails', c.error, 'bad']]);
};
if ($('#cap')) {
  $('#cap-opts').innerHTML = CAPTURE.map((c, i) => `<button type="button" data-cp="${i}" aria-pressed="${i === 0}">${esc(c.code)}</button>`).join('');
  seg($('#cap-opts'), 'data-cp', v => capDraw(Number(v)));
  capDraw(0);
}

const truthyDraw = i => {
  const t = TRUTHY[i];
  const block = rows => rows.map(r => `${r.expr}\n#=> ${r.text}`).join('\n\n');
  $('#tr-out').innerHTML = cells([['Elixir', block(t.elixir)], ['Python 3.14', block(t.python)]]);
};
if ($('#tr')) {
  $('#tr-opts').innerHTML = TRUTHY.map((t, i) => `<button type="button" data-tv="${i}" aria-pressed="${i === 0}">${esc(t.value)}</button>`).join('');
  seg($('#tr-opts'), 'data-tv', v => truthyDraw(Number(v)));
  truthyDraw(0);
}

const clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const timeModel = (compile, start, call) => {
  const s = Math.max(start, compile);
  const c = Math.max(call, s);
  return {compile, start: s, call: c, compiledAt: compile, now: c, pythonNow: s};
};
const timeDraw = () => {
  const m = timeModel(Number($('#tm-compile').value), Number($('#tm-start').value), Number($('#tm-call').value));
  $('#tm-start').value = m.start;
  $('#tm-call').value = m.call;
  $('#tm-compile-v').textContent = clock(m.compile);
  $('#tm-start-v').textContent = clock(m.start);
  $('#tm-call-v').textContent = clock(m.call);
  $('#tm-out').innerHTML = cells([
    ['Stamp.compiled_at()', `${clock(m.compiledAt)}\nThe value of @compiled_at from mix compile.`],
    ['Stamp.now()', `${clock(m.now)}\nThe default argument runs at the call.`],
    ['now() in Python', `${clock(m.pythonNow)}\nThe default ran when Python ran the def statement, at the start.`]
  ]);
};
if ($('#tm')) {
  for (const id of ['#tm-compile', '#tm-start', '#tm-call']) $(id).addEventListener('input', timeDraw);
  timeDraw();
}

const matchDraw = i => {
  const v = MATCH.values[i];
  $('#mt-list').innerHTML = MATCH.clauses.map((c, j) => {
    const n = j + 1;
    const [cls, state] = n < v.clause ? ['miss', 'no match'] : n === v.clause ? ['hit', 'match'] : ['skip', 'not tried'];
    return `<li class="${cls}"><span class="k">${n}</span><span>${esc(c)}</span><span class="s">${state}</span></li>`;
  }).join('');
  $('#mt-out').textContent = `case ${v.value} do ... end runs clause ${v.clause}: ${v.binds}.`;
};
if ($('#mt')) {
  $('#mt-opts').innerHTML = MATCH.values.map((v, i) => `<button type="button" data-mv="${i}" aria-pressed="${i === 0}">${esc(v.value)}</button>`).join('');
  seg($('#mt-opts'), 'data-mv', v => matchDraw(Number(v)));
  matchDraw(0);
}
}
