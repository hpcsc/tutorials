{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const seg = (root, attr, pick) => {
  root.addEventListener('click', e => {
    const b = e.target.closest(`button[${attr}]`);
    if (!b || !root.contains(b)) return;
    for (const x of $$(`button[${attr}]`, root)) x.setAttribute('aria-pressed', String(x === b));
    pick(b.getAttribute(attr));
  });
};

const SNIPPETS = [
  {
    label: 'Toolkit.Debug.show(x * 21)', macro: 'The macro: `Toolkit.Debug.show/1`, from the toolkit.',
    source: 'x = 2\nToolkit.Debug.show(x * 21)',
    ast: '{{:., meta, [{:__aliases__, meta, [:Toolkit, :Debug]}, :show]}, meta,\n [{:*, meta, [{:x, meta, Elixir}, 21]}]}',
    expand: [['`show/1` gets the AST of `x * 21`, and returns this code:', 'value = x * 21\nIO.puts("x * 21" <> " = " <> inspect(value))\nvalue']],
    compiled: 'The three lines take the place of the call. The text `"x * 21"` is now a constant in the compiled code.',
    run: ['With `x = 2`:', 'prints: x * 21 = 42\nreturns: 42']
  },
  {
    label: 'use Toolkit.Router', macro: 'The macros: `Kernel.use/2`, then `Toolkit.Router.__using__/1`.',
    source: 'defmodule Lending.Router do\n  use Toolkit.Router\n  ...\nend',
    ast: '{:use, meta, [{:__aliases__, meta, [:Toolkit, :Router]}]}',
    expand: [
      ['Step 1: `Kernel.use/2` rewrites the line:', 'require Toolkit.Router\nToolkit.Router.__using__([])'],
      ['Step 2: `Toolkit.Router.__using__/1` returns this code:', 'import Toolkit.Router, only: [route: 2]\nModule.register_attribute(__MODULE__, :routes, accumulate: true)\n@before_compile Toolkit.Router']
    ],
    compiled: 'These lines change how the rest of `Lending.Router` compiles. At the end of the module, the hook writes `__routes__/0` and `dispatch/2`.',
    run: ['The compiled module has these functions:', 'Lending.Router.__info__(:functions)\n#=> [__routes__: 0, dispatch: 2]']
  },
  {
    label: 'route LendBook, to: Book', macro: 'The macro: `Toolkit.Router.route/2`, imported by `use Toolkit.Router`.',
    source: 'route LendBook, to: Book',
    ast: '{:route, meta, [{:__aliases__, meta, [:LendBook]}, [to: {:__aliases__, meta, [:Book]}]]}',
    expand: [['`route/2` returns one line:', '@routes {LendBook, Book}']],
    compiled: 'The line writes no function. It adds a tuple to `@routes`. At the end of the module, the `@before_compile` hook reads `@routes` and writes the clause of `dispatch/2` for `LendBook`.',
    run: ['The generated clause runs:', 'Lending.Router.dispatch(%Lending.LendBook{book_id: "b1", loan_id: "L1"}, Lending.Book.init())\n#=> %Lending.BookLent{book_id: "b1", loan_id: "L1"}']
  },
  {
    label: '@max_loans 3', macro: 'The macro: `Kernel.@/1`.',
    source: '@max_loans 3\ndef member_max_loans, do: @max_loans',
    ast: '{:@, meta, [{:max_loans, meta, [3]}]}',
    expand: [
      ['In the module body, `@max_loans 3` becomes a write into the ETS table of the module (7 is the line):', 'Module.__put_attribute__(__MODULE__, :max_loans, 3, 7, [])'],
      ['In the function body, `@max_loans` becomes the value itself:', 'def member_max_loans, do: 3']
    ],
    compiled: 'The write leaves no code in the module. After the compile, the ETS table is gone, and only the literal `3` in `member_max_loans/0` stays.',
    run: ['The function returns the literal:', 'Lending.Limits.member_max_loans()\n#=> 3']
  },
  {
    label: 'if ready, do: :go, else: :wait', macro: 'The macro: `Kernel.if/2`. `if` is not special syntax.',
    source: 'if ready, do: :go, else: :wait',
    ast: '{:if, meta, [{:ready, meta, Elixir}, [do: :go, else: :wait]]}',
    expand: [['`Kernel.if/2` returns a `case`:', 'case ready do\n  x when :erlang.orelse(:erlang."=:="(x, false), :erlang."=:="(x, nil)) -> :wait\n  _ -> :go\nend']],
    compiled: 'The compiler sees only the `case`. Only `false` and `nil` give `:wait`.',
    run: ['With `ready = true`:', ':go']
  },
  {
    label: '[1, 2] |> Enum.map(&(&1 * 2))', macro: 'The macro: `Kernel.|>/2`.',
    source: '[1, 2] |> Enum.map(&(&1 * 2))',
    ast: '{:|>, meta,\n [[1, 2],\n  {{:., meta, [{:__aliases__, meta, [:Enum]}, :map]}, meta,\n   [{:&, meta, [{:*, meta, [{:&, meta, [1]}, 2]}]}]}]}',
    expand: [['`Kernel.|>/2` puts the left side in as the first argument:', 'Enum.map([1, 2], &(&1 * 2))']],
    compiled: 'The pipe is gone. The compiled code is a plain call of `Enum.map/2`.',
    run: ['The call returns:', '[2, 4]']
  }
];
const xSteps = s => [
  ['source', 'The source', s.source, 'The parser reads this text.'],
  ['ast', 'The AST', s.ast, 'The parser turns the text into this tree. `quote` returns the same tree.'],
  ...s.expand.map(([note, code]) => ['expand', 'The macro returns code', code, note]),
  ['compiled', 'The compiled code', s.expand[s.expand.length - 1][1], s.compiled],
  ['run', 'At run time', s.run[1], s.run[0]]
];
let xSnippet = 0;
let xStep = 0;
const xDraw = () => {
  const s = SNIPPETS[xSnippet];
  const steps = xSteps(s);
  xStep = Math.max(0, Math.min(xStep, steps.length - 1));
  const [stage, title, code, note] = steps[xStep];
  for (const li of $$('#x-flow li')) li.classList.toggle('on', li.dataset.st === stage);
  $('#x-macro').innerHTML = fmt(s.macro);
  $('#x-title').textContent = title;
  $('#x-code').textContent = code;
  $('#x-note').innerHTML = fmt(note);
  $('#x-count').textContent = `Stage ${xStep + 1} of ${steps.length}`;
  $('#x-prev').disabled = xStep === 0;
  $('#x-next').disabled = xStep === steps.length - 1;
};
$('#x-list').innerHTML = SNIPPETS.map((s, i) => `<button type="button" data-x="${i}" aria-pressed="${i === 0}">${esc(s.label)}</button>`).join('');
seg($('#x-list'), 'data-x', v => { xSnippet = Number(v); xStep = 0; xDraw(); });
$('#x-prev').addEventListener('click', () => { xStep -= 1; xDraw(); });
$('#x-next').addEventListener('click', () => { xStep += 1; xDraw(); });
xDraw();

const LIMITS_SRC = ['defmodule Lending.Limits do', '  @moduledoc "The loan limits of the library."', '', '  Module.register_attribute(__MODULE__, :policy_version, persist: true)', '  @policy_version 2', '', '  @max_loans 3', '  def member_max_loans, do: @max_loans', '', '  @max_loans 5', '  def staff_max_loans, do: @max_loans', 'end'];
const ATTR_STEPS = [
  [5, ['{:policy_version, 2, 5, []}'], [], 'The write adds a row. The third element is the line of the write.'],
  [7, ['{:policy_version, 2, 5, []}', '{:max_loans, 3, 7, []}'], [], 'A second attribute gets its own row.'],
  [8, ['{:policy_version, 2, 5, []}', '{:max_loans, 3, :used, []}'], ['member_max_loans/0 returns the literal 3'], 'The read puts 3 into the code of the function, and the line in the row becomes :used.'],
  [10, ['{:policy_version, 2, 5, []}', '{:max_loans, 5, 10, []}'], ['member_max_loans/0 returns the literal 3'], 'The write replaces the row. member_max_loans/0 keeps its 3.'],
  [11, ['{:policy_version, 2, 5, []}', '{:max_loans, 5, :used, []}'], ['member_max_loans/0 returns the literal 3', 'staff_max_loans/0 returns the literal 5'], 'The second function gets 5.'],
  [12, ['(no table: Elixir deleted both tables)'], ['member_max_loans/0 returns the literal 3', 'staff_max_loans/0 returns the literal 5', 'Attr chunk: policy_version: [2]', 'Docs chunk: "The loan limits of the library."'], 'The compiler runs the hooks, writes the .beam file, and deletes the tables. Module.get_attribute/2 now raises.']
];
let attrStep = 0;
const attrDraw = () => {
  attrStep = Math.max(0, Math.min(attrStep, ATTR_STEPS.length - 1));
  const [line, rows, funcs, note] = ATTR_STEPS[attrStep];
  $('#attr-src').innerHTML = LIMITS_SRC.map((l, i) => `<li class="${i + 1 === line ? 'cur' : ''}">${esc(l) || ' '}</li>`).join('');
  $('#attr-out').innerHTML = [['Rows of the set table', rows.join('\n')], ['The compiled code so far', funcs.length ? funcs.join('\n') : '(no function yet)'], ['What happened', note]].map(([t, c]) => `<div><b>${esc(t)}</b>${esc(c).replace(/\n/g, '<br>')}</div>`).join('');
  $('#attr-count').textContent = `After line ${line}, step ${attrStep + 1} of ${ATTR_STEPS.length}`;
  $('#attr-prev').disabled = attrStep === 0;
  $('#attr-next').disabled = attrStep === ATTR_STEPS.length - 1;
};
if ($('#attr')) {
  $('#attr-prev').addEventListener('click', () => { attrStep -= 1; attrDraw(); });
  $('#attr-next').addEventListener('click', () => { attrStep += 1; attrDraw(); });
  attrDraw();
}

const HYG = {
  clean: {macro: 'quote do\n  value = unquote(expression)\n  IO.puts(unquote(code) <> " = " <> inspect(value))\n  value\nend', after: ':mine', v: 'The macro has its own `value`. The variable of the caller stays `:mine`.'},
  leak: {macro: 'quote do\n  var!(value) = unquote(expression)\n  IO.puts(unquote(code) <> " = " <> inspect(var!(value)))\n  var!(value)\nend', after: '2', v: '`var!/1` writes to the variable of the caller, so `value` is now `2`. Use it only when the caller expects it.'}
};
const hygDraw = k => {
  const h = HYG[k];
  $('#hyg-out').innerHTML = [['The quote block of the macro', h.macro], ['The caller', 'value = :mine\nshow(1 + 1)\nvalue'], ['The output', `prints: 1 + 1 = 2\nvalue after the call: ${h.after}`]].map(([t, c]) => `<div><b>${esc(t)}</b>${esc(c).replace(/\n/g, '<br>')}</div>`).join('');
  $('#hyg-v').innerHTML = fmt(h.v);
};
if ($('#hyg')) { seg($('#hyg'), 'data-h', hygDraw); hygDraw('clean'); }

let orderPlace = 'before';
let orderBody = 'literal';
const orderDraw = () => {
  const init = orderBody === 'literal' ? '%__MODULE__{}' : 'struct(__MODULE__)';
  const lines = orderPlace === 'before' ? ['  use Toolkit.Aggregate', '  defstruct [:book_id, :loan_id]'] : ['  defstruct [:book_id, :loan_id]', '  use Toolkit.Aggregate'];
  $('#order-code').textContent = `# in Toolkit.Aggregate.__using__/1:\ndef init, do: ${init}\n\n# in your module:\ndefmodule Lending.Book do\n${lines.join('\n')}\n  ...\nend`;
  const out = $('#order-out');
  if (orderPlace === 'before' && orderBody === 'literal') {
    out.textContent = 'error: Lending.Book.__struct__/1 is undefined, cannot expand struct Lending.Book.\nThe generated init/0 comes before defstruct, and %__MODULE__{} needs the struct when the code compiles.';
    out.classList.add('bad');
  } else {
    out.textContent = orderBody === 'literal'
      ? 'The module compiles. defstruct comes first, so the struct exists when init/0 compiles.\nLending.Book.init() returns %Lending.Book{book_id: nil, loan_id: nil}.'
      : 'The module compiles. struct(__MODULE__) builds the struct when the program runs, so the order is not important.\nLending.Book.init() returns %Lending.Book{book_id: nil, loan_id: nil}.';
    out.classList.remove('bad');
  }
  out.style.whiteSpace = 'pre-line';
};
if ($('#order')) {
  seg($('#order'), 'data-o', v => { orderPlace = v; orderDraw(); });
  seg($('#order'), 'data-b', v => { orderBody = v; orderDraw(); });
  orderDraw();
}

let routes = [['LendBook', 'Book'], ['ReturnBook', 'Book']];
const dslDraw = () => {
  $('#dsl-rows').innerHTML = routes.map(([c, a], i) => `<div class="r"><span>route ${esc(c)}, to: ${esc(a)}</span><button type="button" data-rm="${i}">Remove</button></div>`).join('') || '<div class="r">No route lines.</div>';
  const items = [['use Toolkit.Router', '@routes: []', false]];
  let acc = [];
  for (const [c, a] of routes) {
    acc = [[c, a], ...acc];
    items.push([`route ${c}, to: ${a}`, `@routes: [${acc.map(([x, y]) => `{${x}, ${y}}`).join(', ')}]`, false]);
  }
  const ordered = [...acc].reverse();
  const names = ordered.map(([c]) => c);
  const dup = names.find((n, i) => names.indexOf(n) !== i);
  if (dup) {
    items.push(['end', `__before_compile__ raises:\n** (ArgumentError) Lending.${dup} has more than one route`, true]);
  } else {
    const defs = [`def __routes__, do: [${ordered.map(([c, a]) => `{${c}, ${a}}`).join(', ')}]`, ...ordered.map(([c, a]) => `def dispatch(%${c}{} = command, state), do: ${a}.execute(state, command)`), 'def dispatch(_command, _state), do: {:error, :unregistered_command}'];
    items.push(['end', `__before_compile__ writes:\n${defs.join('\n')}`, false]);
  }
  $('#dsl-line').innerHTML = items.map(([line, what, bad]) => `<li class="${bad ? 'bad' : ''}"><span>${esc(line)}</span><span>${esc(what).replace(/\n/g, '<br>')}</span></li>`).join('');
  const call = $('#dsl-call').value;
  const out = $('#dsl-out');
  if (dup) {
    out.textContent = 'There is no Lending.Router module, because the compile failed.';
    out.classList.add('bad');
    return;
  }
  const hit = ordered.find(([c]) => c === call);
  out.textContent = hit
    ? `Lending.Router.dispatch(%${call}{}, state) runs the clause for ${call}, which calls Lending.${hit[1]}.execute(state, command).`
    : `Lending.Router.dispatch(%${call}{}, state) runs the last clause and returns {:error, :unregistered_command}.`;
  out.classList.toggle('bad', !hit);
};
if ($('#dsl')) {
  $('#dsl-add').addEventListener('click', () => { routes = [...routes, [$('#dsl-cmd').value, $('#dsl-agg').value]]; dslDraw(); });
  $('#dsl-rows').addEventListener('click', e => {
    const b = e.target.closest('[data-rm]');
    if (!b) return;
    routes = routes.filter((_, i) => i !== Number(b.dataset.rm));
    dslDraw();
  });
  $('#dsl-call').addEventListener('change', dslDraw);
  dslDraw();
}

const PROTO = {
  lent: ['defimpl Toolkit.Describe, for: Lending.BookLent', 'Toolkit.Describe.describe(%Lending.BookLent{book_id: "b1", loan_id: "L1"})\n#=> "book b1 is lent with loan L1"', false],
  returned: ['the module that @derive Toolkit.Describe made, which calls the implementation for Any', 'Toolkit.Describe.describe(%Lending.BookReturned{book_id: "b1", loan_id: "L1"})\n#=> "%Lending.BookReturned{book_id: \\"b1\\", loan_id: \\"L1\\"}"', false],
  lend: ['no implementation: impl_for/1 returns nil', 'Toolkit.Describe.describe(%Lending.LendBook{})\n** (Protocol.UndefinedError) protocol Toolkit.Describe not implemented for Lending.LendBook (a struct).', true]
};
const protoDraw = k => {
  const [impl, call, bad] = PROTO[k];
  const out = $('#proto-out');
  out.textContent = `Implementation: ${impl}\n\n${call}`;
  out.style.whiteSpace = 'pre-line';
  out.classList.toggle('bad', bad);
};
if ($('#proto')) { seg($('#proto'), 'data-p', protoDraw); protoDraw('lent'); }

const registry = new Map();
let nextPid = 150;
let regLast = 'The registry is empty. Start a process.';
const regDraw = () => {
  const table = registry.size ? [...registry].map(([k, p]) => `"${k}"  →  ${p}`).join('\n') : '(empty)';
  $('#reg-out').innerHTML = [['Lending.Registry', table], ['The last call', regLast]].map(([t, c]) => `<div><b>${esc(t)}</b>${esc(c).replace(/\n/g, '<br>')}</div>`).join('');
};
const regAct = v => {
  const [act, key] = v.split(':');
  const name = `{:via, Registry, {Lending.Registry, "${key}"}}`;
  if (act === 'start') {
    if (registry.has(key)) {
      regLast = `Agent.start_link(fun, name: ${name})\n#=> {:error, {:already_started, ${registry.get(key)}}}`;
    } else {
      const pid = `#PID<0.${nextPid++}.0>`;
      registry.set(key, pid);
      regLast = `Agent.start_link(fun, name: ${name})\n#=> {:ok, ${pid}}`;
    }
  } else if (act === 'call') {
    regLast = registry.has(key)
      ? `Agent.get(${name}, & &1)\nThe registry gives ${registry.get(key)}.\n#=> %Lending.Book{book_id: nil, loan_id: nil}`
      : `Agent.get(${name}, & &1)\nNo process has this name, so the call exits with :noproc.`;
  } else {
    if (registry.has(key)) {
      regLast = `Agent.stop(${name})\n#=> :ok\nThe registry removes "${key}".`;
      registry.delete(key);
    } else {
      regLast = `Agent.stop(${name})\nNo process has this name, so the call exits with :noproc.`;
    }
  }
  regDraw();
};
if ($('#reg')) {
  $('#reg').addEventListener('click', e => {
    const b = e.target.closest('button[data-r]');
    if (b) regAct(b.dataset.r);
  });
  regDraw();
}

let depsMode = 'name';
const depsDraw = ran => {
  const out = $('#deps-out');
  if (!ran) {
    out.textContent = depsMode === 'name'
      ? 'mix xref graph --label compile shows: lib/lending/router.ex → lib/lending/book.ex (compile)'
      : 'mix xref graph --label compile shows no edge from lib/lending/router.ex to lib/lending/book.ex.';
    out.classList.remove('bad');
  } else {
    out.textContent = depsMode === 'name'
      ? 'Compiled lib/lending/router.ex\nCompiled lib/lending/book.ex'
      : 'Compiled lib/lending/book.ex';
    out.classList.toggle('bad', depsMode === 'name');
  }
  out.style.whiteSpace = 'pre-line';
};
if ($('#deps')) {
  seg($('#deps'), 'data-d', v => { depsMode = v; depsDraw(false); });
  $('#deps-go').addEventListener('click', () => depsDraw(true));
  depsDraw(false);
}
}
