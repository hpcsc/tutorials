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
const trip = (el, parts) => {
  el.innerHTML = parts.map(([t, c]) => `<div><b>${esc(t)}</b>${fmt(c).replace(/\n/g, '<br>')}</div>`).join('');
};
const elixirValue = v => typeof v === 'string' ? `"${v}"` : Array.isArray(v) ? `[${v.map(elixirValue).join(', ')}]` : String(v);
const elixirMap = obj => `%{${Object.entries(obj).map(([k, v]) => `"${k}" => ${v && typeof v === 'object' && !Array.isArray(v) ? elixirMap(v) : elixirValue(v)}`).join(', ')}}`;

/* The desk: a model of ShopWeb.StockLive and its frames. */
const START = {product: 'Green tea', stock: 3, sold: 0};
const HOLES = ['product', 'stock', 'sold'];
const STATICS = ['<h1 phx-r>', '</h1>\\n<p phx-r>In stock: ', '</p>\\n<p phx-r>Sold: ', '</p>\\n<button phx-r phx-click=\\"sell\\">Sell one</button>'];
const PAGE_IDS = ['phx-GO47_X2CeSYC5BGB', 'phx-GO48PPbGK7EbYQLG', 'phx-GO48Rk2xV1aHjQCB', 'phx-GO48TqL0dz1JsAAF'];
const W = {phase: 'none', loads: 0, topic: '', assigns: null, changed: [], pid: null, nextPid: 675, joinRef: null, ref: 10, mounts: 0, frames: [], trace: [], stage: null, root: '', timer: null};
const rendered = a => `{"0":"${a.product}","1":"${a.stock}","2":"${a.sold}","p":{"0":["${STATICS.join('","')}"]},"s":0}`;
const joinFrame = () => `["${W.joinRef}","${W.joinRef}","${W.topic}","phx_join",{"url":"http://localhost:4078/stock","params":{"_csrf_token":"…","_track_static":[…],"_mounts":${W.mounts},"_mount_attempts":0},"session":"…","static":"…","sticky":false}]`;
const replyFrame = () => `["${W.joinRef}","${W.joinRef}","${W.topic}","phx_reply",{"status":"ok","response":{"liveview_version":"1.2.15","rendered":${rendered(W.assigns)}}}]`;
const frame = (dir, text, note = '') => W.frames.push({dir, text, note, fresh: true});
const diffOf = changed => `{${HOLES.map((k, i) => changed.includes(k) ? `"${i}":"${W.assigns[k]}"` : null).filter(Boolean).join(',')}}`;
const newPid = () => `#PID<0.${W.nextPid++}.0>`;

const deskDraw = () => {
  for (const li of $$('#wf li')) li.classList.toggle('on', li.dataset.st === W.stage);
  const page = $('#w-page');
  if (W.phase === 'none') {
    page.innerHTML = '<p class="blank">No page yet. Select <b>Load /stock</b>.</p>';
  } else {
    const a = W.assigns || START;
    const errored = W.phase === 'crashed';
    page.innerHTML = `<div class="pg${errored ? ' err' : ''}"><h5>${esc(a.product)}</h5><p>In stock: ${esc(a.stock)}</p><p>Sold: ${esc(a.sold)}</p><button type="button" id="w-sell">Sell one</button></div>`;
    $('#w-sell').addEventListener('click', deskSell);
  }
  const socket = {none: 'none', static: 'none: the page is static HTML', joined: 'open', crashed: 'open, but the page is not joined'}[W.phase];
  $('#w-root').innerHTML = W.phase === 'none' ? '' : `WebSocket: ${esc(socket)}<br>Classes of the root element: <code>${esc(W.root || '(none)')}</code>${W.phase === 'crashed' ? '<br>The stock page has no layout, so it shows no error message.' : ''}`;
  const list = $('#w-frames');
  list.innerHTML = W.frames.map(f => `<li class="f-${f.dir}${f.fresh ? ' fresh' : ''}"><span class="dir">${{b: 'B', s: 'S', h: 'H'}[f.dir]}</span><code>${esc(f.text)}</code>${f.note ? `<small>${fmt(f.note)}</small>` : ''}</li>`).join('') || '<li class="empty">No frames yet.</li>';
  list.scrollTop = list.scrollHeight;
  const rows = [['pid', W.pid || '(no process)'], ['connected?', W.pid ? 'true' : 'false'], ['subscribed to', W.pid ? '"stock"' : '(nothing)']];
  $('#w-proc').innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd><code>${esc(v)}</code></dd>`).join('');
  $('#w-assigns').innerHTML = W.assigns
    ? HOLES.map(k => `<tr class="${W.changed.includes(k) ? 'chg' : ''}"><td><code>${k}</code></td><td><code>${elixirValue(W.assigns[k])}</code></td></tr>`).join('')
    : '<tr><td colspan="2" class="empty">No LiveView process.</td></tr>';
  $('#w-trace').innerHTML = W.trace.map(t => `<li>${fmt(t)}</li>`).join('');
  $('#w-connect').disabled = W.phase !== 'static';
  for (const f of W.frames) f.fresh = false;
};

const deskLoad = () => {
  clearTimeout(W.timer);
  W.topic = `lv:${PAGE_IDS[W.loads % PAGE_IDS.length]}`;
  W.loads += 1;
  Object.assign(W, {phase: 'static', assigns: null, changed: [], pid: null, joinRef: null, ref: 10, mounts: 0, frames: [], root: '', stage: 'http'});
  frame('h', 'GET /stock');
  frame('h', `200 OK: <div id="${W.topic.slice(3)}" data-phx-main data-phx-session="…" data-phx-static="…"> … In stock: 3 …`, 'The full HTML page, with the values of the first render.');
  W.trace = [
    'A process for the HTTP request runs `mount/3`. `connected?(socket)` is `false`, so it does not subscribe.',
    '`render/1` builds the full HTML page.',
    'The response goes out. Its assigns go away.'
  ];
  deskDraw();
};

const deskJoin = () => {
  W.assigns = {...START};
  W.changed = [];
  W.pid = newPid();
  frame('b', joinFrame(), W.mounts ? '`_mounts` counts the joins before this one.' : '');
  return replyFrame();
};

const deskConnect = () => {
  if (W.phase !== 'static') return;
  W.joinRef = '4';
  frame('b', 'CONNECT ws://localhost:4078/live/websocket?_csrf_token=…&vsn=2.0.0');
  frame('b', '[null,"10","phoenix","heartbeat",{}]', 'The first heartbeat checks the WebSocket.');
  const reply = deskJoin();
  frame('s', '[null,"10","phoenix","phx_reply",{"status":"ok","response":{}}]');
  frame('s', reply, 'The static parts are entry `0` of `"p"`. Holes `"0"`, `"1"` and `"2"` hold the values.');
  W.phase = 'joined';
  W.root = 'phx-connected';
  W.stage = 'join';
  W.trace = [
    `A new LiveView process ${W.pid} starts.`,
    '`mount/3` runs again. `connected?(socket)` is `true`, so it subscribes to `"stock"`.',
    '`render/1` runs. The reply holds the whole template.'
  ];
  deskDraw();
};

const deskRejoin = () => {
  W.ref += 1;
  W.joinRef = String(W.ref);
  W.mounts += 1;
  const reply = deskJoin();
  frame('s', reply);
  W.phase = 'joined';
  W.root = 'phx-connected';
  W.trace.push(`The client joins again with the join ref \`"${W.joinRef}"\`. A new process ${W.pid} runs \`mount/3\`.`, 'The stock is 3 and the sold count is 0 again. The sales before the crash are lost.');
  deskDraw();
};

function deskSell() {
  if (W.phase === 'static') {
    W.stage = null;
    W.trace = ['The page is static HTML. No JavaScript client is connected, so `phx-click` does nothing yet.'];
    deskDraw();
    return;
  }
  if (W.phase === 'crashed') {
    W.trace = ['The process is gone, and the client did not join again yet. The click sends nothing.'];
    deskDraw();
    return;
  }
  W.ref += 1;
  const ref = String(W.ref);
  frame('b', `["${W.joinRef}","${ref}","${W.topic}","event",{"type":"click","event":"sell","value":{"value":""}}]`, 'A button sends its `value`, which is `""`.');
  if (W.assigns.stock > 0) {
    const before = {...W.assigns};
    W.assigns.stock -= 1;
    W.assigns.sold += 1;
    W.changed = ['stock', 'sold'];
    frame('s', `["${W.joinRef}","${ref}","${W.topic}","phx_reply",{"status":"ok","response":{"diff":${diffOf(W.changed)}}}]`, 'Hole `"0"`, the product, did not change.');
    W.stage = 'event';
    W.trace = [
      '`handle_event("sell", %{"value" => ""}, socket)` matches: `stock > 0`.',
      `\`update/3\` changes stock ${before.stock} → ${W.assigns.stock} and sold ${before.sold} → ${W.assigns.sold}.`,
      '`render/1` runs. Holes 1 and 2 read the changed assigns. Hole 0 does not run.',
      `The reply carries the diff ${diffOf(W.changed)}.`
    ];
    deskDraw();
    return;
  }
  const dead = W.pid;
  frame('s', `["${W.joinRef}","${W.joinRef}","${W.topic}","phx_error",{"reason":"channel_crash"}]`, `The event \`"${ref}"\` gets no reply.`);
  W.phase = 'crashed';
  W.pid = null;
  W.assigns = null;
  W.changed = [];
  W.root = 'phx-loading phx-error phx-server-error';
  W.stage = 'crash';
  W.trace = [
    'No clause of `handle_event/3` matches: the guard needs `stock > 0`.',
    `\`FunctionClauseError\`: the process ${dead} crashes, and its assigns are gone.`,
    'The server sends `phx_error`. The client waits 1 second.'
  ];
  deskDraw();
  W.timer = setTimeout(deskRejoin, 1000);
}

const deskRestock = () => {
  if (W.phase !== 'joined') {
    W.stage = null;
    W.changed = [];
    W.trace = [W.phase === 'crashed'
      ? '`Phoenix.PubSub` sends `{:restocked, 2}`, but the process of the page is gone. The message reaches no page.'
      : '`Phoenix.PubSub` sends `{:restocked, 2}`, but no process subscribes: the HTTP render did not subscribe, and no LiveView process exists yet.'];
    deskDraw();
    return;
  }
  W.assigns.stock += 2;
  W.changed = ['stock'];
  frame('s', `["${W.joinRef}",null,"${W.topic}","diff",${diffOf(W.changed)}]`, 'A push from the server has the ref `null`.');
  W.stage = 'push';
  W.trace = [
    'Another process calls `StockLive.restock(2)`. `Phoenix.PubSub` sends `{:restocked, 2}` to each subscriber.',
    '`handle_info({:restocked, 2}, socket)` adds 2 to the stock.',
    `\`render/1\` runs. Only hole 1 reads \`@stock\`, so the diff is ${diffOf(W.changed)}.`
  ];
  deskDraw();
};

if ($('#wire')) {
  $('#w-load').addEventListener('click', deskLoad);
  $('#w-connect').addEventListener('click', deskConnect);
  $('#w-restock').addEventListener('click', deskRestock);
  deskLoad();
}

/* Which callbacks run. */
const LIFE = {
  load: [[
    ['The process of the HTTP request', '`on_mount` hook, `mount/3` with `connected?` false, `handle_params/3`, `render/1`', 'a full HTML page'],
    ['A new LiveView process', '`on_mount` hook, `mount/3` with `connected?` true, `handle_params/3`, `render/1`', 'the join reply: the static parts and the dynamic values']
  ], 'The assigns are built two times. The first copy goes away with the HTTP response.'],
  click: [[
    ['The same LiveView process', '`handle_event/3`, then `render/1` if an assign changed', 'the reply to the event: a diff']
  ], 'The assigns stay. Only the holes that read a changed assign render.'],
  info: [[
    ['The same LiveView process', '`handle_info/2`, then `render/1` if an assign changed', 'a pushed `diff` frame with the ref `null`']
  ], 'The assigns stay. The browser asked for nothing.'],
  patch: [[
    ['The same LiveView process', '`handle_params/3` with the new URL, then `render/1`', 'the reply to `live_patch`: a diff']
  ], 'The process and its other assigns stay. The URL changes.'],
  navigate: [[
    ['The old LiveView process', 'gets `phx_leave` and stops', '`phx_close` for the old join'],
    ['A new LiveView process, on the same WebSocket', '`on_mount` hook, `mount/3` with `connected?` true, `handle_params/3`, `render/1`', 'the join reply. No HTTP request.']
  ], 'The assigns of the old page are lost. A navigate to another live_session becomes a full page load.'],
  crash: [[
    ['The old LiveView process', 'crashes', '`phx_error`, and no reply to the event that crashed it'],
    ['After 1 second, a new LiveView process', '`on_mount` hook, `mount/3` with `connected?` true, `handle_params/3`, `render/1`', 'the join reply, with `_mounts` one higher']
  ], 'The assigns are lost. The URL, the session and the database keep the state that survives.'],
  drop: [[
    ['The old LiveView process', 'stops with the WebSocket', 'nothing: the connection is gone'],
    ['After the reconnect, a new LiveView process', '`on_mount` hook, `mount/3` with `connected?` true, `handle_params/3`, `render/1`', 'the join reply, then a `phx-change` event for each form with an `id`']
  ], 'The assigns are lost. Forms with an `id` and `phx-change` send their values again.']
};
const lifeDraw = k => {
  const [steps, verdict] = LIFE[k];
  $('#life-out').innerHTML = steps.map(([who, what, gets]) => `<li><b>${esc(who)}</b><span>${fmt(what)}</span><span class="gets">The browser gets: ${fmt(gets)}</span></li>`).join('');
  $('#life-v').innerHTML = fmt(verdict);
};
if ($('#life')) { seg($('#life'), 'data-l', lifeDraw); lifeDraw('load'); }

/* Change tracking. */
const ALL = '*';
const TEMPLATES = {
  tag: [
    ['{@product}', ['product'], '"Green tea"'],
    ['{@stock}', ['stock'], '"2"'],
    ['{@stock * @price}', ['stock', 'price'], '"6"'],
    ['{format_price(@price)}', ['price'], '"$3"'],
    ['{label(assigns)}', ALL, '"Green tea (2)"'],
    ['<.badge stock={@stock} />', ['stock'], 'a nested template'],
    ['<.badge {assigns} />', ALL, 'a nested template']
  ],
  var: [
    ['{@product}', ['product'], '"Green tea"'],
    ['{value}, from <% value = @stock * @price %>', ALL, '"6"']
  ]
};
let trackTemplate = 'tag';
const trackDraw = () => {
  const changed = $$('#track input[data-c]').filter(i => i.checked).map(i => i.dataset.c);
  const holes = TEMPLATES[trackTemplate];
  const none = changed.length === 0;
  const runs = holes.map(([, deps]) => !none && (deps === ALL || deps.some(d => changed.includes(d))));
  $('#track-holes').innerHTML = holes.map(([code, deps, value], i) => `<li class="${runs[i] ? 'hit' : 'miss'}"><span class="k">${i}</span><code>${esc(code)}</code><span class="s">${none ? 'no render' : runs[i] ? `renders: ${esc(value)}` : 'nil: skipped'}</span></li>`).join('');
  const out = $('#track-out');
  if (none) {
    out.textContent = 'No assign changed. LiveView does not call render/1 and sends no diff.';
    return;
  }
  const sent = holes.map(([, , value], i) => runs[i] ? `"${i}": ${value.startsWith('"') ? value : '{…}'}` : null).filter(Boolean);
  const wasted = holes.filter(([, deps], i) => runs[i] && deps === ALL).length;
  out.innerHTML = `${fmt(`The diff holds ${sent.length} of ${holes.length} holes: \`{${sent.join(', ')}}\`.`)}${wasted ? `<br>${fmt(`${wasted} of them render on every change, because the compiler cannot see which assigns they read.`)}` : ''}`;
};
if ($('#track')) {
  seg($('#track'), 'data-t', v => { trackTemplate = v; trackDraw(); });
  for (const i of $$('#track input[data-c]')) i.addEventListener('change', trackDraw);
  trackDraw();
}

/* What a click sends: the rules of extractMeta in the LiveView client. */
const ELEMENTS = {
  plain: {html: '<button phx-click="sell">Sell one</button>', event: 'sell', attrs: {}, value: ''},
  valueid: {html: '<button phx-click="delete" phx-value-id="1">Delete</button>', event: 'delete', attrs: {id: '1'}, value: ''},
  valueattr: {html: '<button phx-click="pick" value="large">Large</button>', event: 'pick', attrs: {}, value: 'large'},
  link: {html: '<a href="#" phx-click="open" phx-value-id="1">Open</a>', event: 'open', attrs: {id: '1'}, value: undefined},
  checkbox: {html: '<input type="checkbox" phx-click="toggle">', event: 'toggle', attrs: {}, value: 'on', checkable: true},
  push: {html: '<button phx-click={JS.push("delete", value: %{id: 7})}>Delete</button>', event: 'delete', attrs: {}, value: '', push: {id: 7}}
};
const extractMeta = (el, checked) => {
  const meta = {...el.attrs};
  if (el.value !== undefined) {
    meta.value = el.value;
    if (el.checkable && !checked) delete meta.value;
  }
  if (el.push) Object.assign(meta, el.push);
  return meta;
};
let paramsKey = 'plain';
const paramsDraw = () => {
  const el = ELEMENTS[paramsKey];
  $('#params-checked-l').hidden = !el.checkable;
  const meta = extractMeta(el, $('#params-checked').checked);
  trip($('#params-out'), [
    ['The element', `\`${el.html}\``],
    ['The payload of the event frame', `\`${JSON.stringify({type: 'click', event: el.event, value: meta})}\``],
    ['The params of handle_event/3', `\`${elixirMap(meta)}\``]
  ]);
  const notes = {
    plain: 'A button has the value "", so the params are never empty.',
    valueid: 'The value of a phx-value-* attribute is always a string: "1", not 1.',
    valueattr: 'The value attribute of the button becomes the "value" key.',
    link: 'A link has no value property, so only the phx-value-* keys go.',
    checkbox: 'A checked checkbox sends its value, "on" by default. An unchecked one sends no "value" key.',
    push: 'The value of JS.push keeps its JSON type: the id is the number 7.'
  };
  $('#params-v').textContent = notes[paramsKey];
};
if ($('#params')) {
  seg($('#params'), 'data-p', v => { paramsKey = v; paramsDraw(); });
  $('#params-checked').addEventListener('change', paramsDraw);
  paramsDraw();
}

/* The supplier form: debounce, _unused_ keys, used_input? and the changeset. */
const F = {used: {name: false, email: false}, sent: false, action: null, timer: null, log: []};
const validate = (name, email) => {
  const errors = {name: [], email: []};
  if (name.trim() === '') errors.name.push("can't be blank");
  if (email.trim() === '') errors.email.push("can't be blank");
  else if (!/^[^@\s]+@[^@\s]+$/.test(email)) errors.email.push('must have the @ sign and no spaces');
  return errors;
};
const formValues = () => ({name: $('#fw-name').value, email: $('#fw-email').value});
const formPush = (event, target) => {
  const v = formValues();
  const submit = event === 'save';
  const parts = [];
  const params = {};
  for (const f of ['name', 'email']) {
    if (!submit && !F.used[f]) {
      parts.push(`supplier%5B_unused_${f}%5D=`);
      params[`_unused_${f}`] = '';
    }
    parts.push(`supplier%5B${f}%5D=${encodeURIComponent(v[f])}`);
    params[f] = v[f];
  }
  const payload = submit
    ? {type: 'form', event, value: parts.join('&'), meta: {}}
    : {type: 'form', event, value: parts.join('&'), meta: {_target: `supplier[${target}]`}, uploads: {}};
  const elixir = submit ? {supplier: params} : {supplier: params, _target: ['supplier', target]};
  const errors = validate(v.name, v.email);
  const valid = !errors.name.length && !errors.email.length;
  let result;
  if (submit && valid) {
    result = 'create_supplier/2 returns {:ok, supplier}. The reply is a live_redirect to /suppliers with the flash "Supplier created."';
    F.action = null;
  } else {
    F.action = submit ? 'insert' : 'validate';
    result = submit ? 'create_supplier/2 returns {:error, changeset}. The form renders again with all errors.' : 'The changeset validates the params. to_form(changeset, action: :validate) shows the errors of the used fields.';
  }
  for (const f of ['name', 'email']) {
    const shown = F.action && (submit || F.used[f]) ? errors[f] : [];
    $(`#fw-${f}-err`).textContent = shown.join(', ');
  }
  trip($('#fw-out'), [
    ['The event frame', `\`${JSON.stringify(payload)}\``],
    ['The params of handle_event/3', `\`${elixirMap(elixir)}\``],
    ['The server', result]
  ]);
};
const formReset = () => {
  clearTimeout(F.timer);
  F.used = {name: false, email: false};
  F.action = null;
  $('#fw-name').value = '';
  $('#fw-email').value = '';
  $('#fw-name-err').textContent = '';
  $('#fw-email-err').textContent = '';
  trip($('#fw-out'), [['The event frame', 'No event yet. Type into Name: the client waits 300 ms after the last key. The email field sends only when you leave it.']]);
};
if ($('#formw')) {
  $('#fw-name').addEventListener('input', () => {
    clearTimeout(F.timer);
    F.timer = setTimeout(() => { F.used.name = true; formPush('validate', 'name'); }, 300);
  });
  $('#fw-email').addEventListener('change', () => { F.used.email = true; formPush('validate', 'email'); });
  $('#fw-save').addEventListener('click', () => {
    clearTimeout(F.timer);
    F.used = {name: true, email: true};
    formPush('save', null);
  });
  $('#fw-reset').addEventListener('click', formReset);
  formReset();
}

/* Navigation. */
const NAV = {
  patch: [
    ['The frames', '`["4","11","lv:phx-GO47ef4ih_kgXQGH","live_patch",{"url":"http://localhost:4078/suppliers?sort=email"}]`\nthen a `phx_reply` with a diff, from the same process'],
    ['The process', 'The same process. A test checks that `view.pid` does not change.'],
    ['The callbacks', '`handle_params/3`, then `render/1`. No `mount/3` and no `on_mount` hook.'],
    ['The assigns', 'They stay. `@sort` changes, and the stream gets all suppliers with `reset: true`.']
  ],
  navigate: [
    ['The frames', '`phx_leave` for the old join, then `["20","20",…,"phx_join",{"redirect":"http://localhost:4078/suppliers/new",…}]` on the same WebSocket'],
    ['The process', 'The old process stops. A new process starts for `SupplierFormLive`.'],
    ['The callbacks', 'The `on_mount` hook of the live_session, `mount/3` with `connected?` true, `handle_params/3` if defined, `render/1`. No HTTP render.'],
    ['The assigns', 'The assigns of the list are lost. The new page builds its own.']
  ],
  cross: [
    ['The frames', 'The join fails with the reason `"unauthorized"`. The client then loads the page over HTTP.'],
    ['The process', 'The old process stops. LiveView logs a warning that the navigate event failed across live_sessions.'],
    ['The callbacks', 'Both renders, as for a first page load. The `on_mount` hooks of the new live_session run with the new HTTP request.'],
    ['The assigns', 'All lost. The cost is a full page load.']
  ],
  href: [
    ['The frames', 'None. The browser sends `GET /` over HTTP and closes the WebSocket.'],
    ['The process', 'The LiveView process stops with the WebSocket.'],
    ['The callbacks', 'The home page is a controller page: `PageController.home/2` renders it. No LiveView callback runs.'],
    ['The assigns', 'All lost.']
  ]
};
const navDraw = k => trip($('#nav-out'), NAV[k]);
if ($('#nav')) { seg($('#nav'), 'data-n', navDraw); navDraw('patch'); }

/* Stream memory: the numbers that test/shop_web/live/stream_memory_test.exs measured. */
const MEM = [[0, 6032, 4048], [10, 5920, 13824], [100, 5920, 88704], [1000, 5920, 973328], [10000, 5920, 9597496]];
const kb = b => b >= 1e9 ? `${(b / 1e9).toFixed(2)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${(b / 1e3).toFixed(1)} KB`;
const streamDraw = () => {
  const [n, stream, assign] = MEM[Number($('#st-n').value)];
  const width = b => `${Math.max(2, (Math.log10(b) - 3) / (Math.log10(1e7) - 3) * 100).toFixed(1)}%`;
  $('#st-bars').innerHTML = [['A stream', stream], ['An assign', assign]].map(([t, b]) => `<div class="meter"><span>${t}</span><span class="bar"><i style="width:${width(b)}"></i></span><span>${b.toLocaleString('en')} bytes</span></div>`).join('');
  const pages = 10000;
  $('#st-out').textContent = `${n.toLocaleString('en')} suppliers on each page. With ${pages.toLocaleString('en')} open pages, the server holds ${kb(stream * pages)} for the stream pages, or ${kb(assign * pages)} for the assign pages. The browser holds the ${n.toLocaleString('en')} items in the DOM in both cases.`;
};
if ($('#stream')) {
  $('#st-n').addEventListener('input', streamDraw);
  $('#st-prev').addEventListener('click', () => { $('#st-n').value = Math.max(0, Number($('#st-n').value) - 1); streamDraw(); });
  $('#st-next').addEventListener('click', () => { $('#st-n').value = Math.min(4, Number($('#st-n').value) + 1); streamDraw(); });
  streamDraw();
}

/* One process, one message at a time. */
const SLOW_MS = 2000;
const M = {mode: 'slow', t0: null, busyUntil: 0, queue: [], count: 0, stats: 'not loaded', log: [], timers: [], taskRunning: false};
const mNow = () => M.t0 === null ? 0 : Math.round(performance.now() - M.t0);
const mLog = text => { M.log.push(`${String(mNow()).padStart(5, ' ')} ms  ${text}`); };
const mDraw = () => {
  const busy = M.busyUntil > mNow();
  $('#mb-state').textContent = busy ? 'busy: it waits for the slow query' : M.taskRunning ? 'free: a task runs the query' : 'free';
  $('#mb-queue').textContent = M.queue.length ? M.queue.map(q => q.label).join(', ') : '(empty)';
  $('#mb-page').textContent = `Count: ${M.count}. Stats: ${M.stats}.`;
  $('#mb-log').innerHTML = M.log.map(l => `<li>${esc(l)}</li>`).join('');
};
const mAt = (ms, fn) => { M.timers.push(setTimeout(() => { fn(); mDraw(); }, Math.max(0, ms - mNow()))); };
const mHandle = item => {
  if (item.kind === 'add') {
    M.count += 1;
    mLog(`handle_event("add") runs. The reply shows Count: ${M.count}.${item.at < mNow() - 5 ? ` The click waited ${mNow() - item.at} ms.` : ''}`);
  } else if (M.mode === 'slow') {
    mLog('handle_event("load") runs the slow query. The process can do nothing else.');
    M.busyUntil = mNow() + SLOW_MS;
    mAt(M.busyUntil, () => {
      M.stats = '2 suppliers';
      mLog('The query returns. The reply shows the stats.');
      mDrain();
    });
  } else {
    mLog('handle_event("load") calls start_async/3 and returns at once. The page shows the loading state.');
    M.stats = 'loading';
    M.taskRunning = true;
    mAt(mNow() + SLOW_MS, () => {
      M.taskRunning = false;
      M.queue.push({kind: 'result', label: 'the task result', at: mNow()});
      mDrain();
    });
  }
};
const mDrain = () => {
  while (M.queue.length && M.busyUntil <= mNow()) {
    const item = M.queue.shift();
    if (item.kind === 'result') {
      M.stats = '2 suppliers';
      mLog('handle_async/3 gets the result. The server pushes a diff with the stats.');
    } else {
      mHandle(item);
    }
  }
};
const mSend = (kind, label) => {
  if (M.t0 === null) M.t0 = performance.now();
  M.queue.push({kind, label, at: mNow()});
  mLog(`The browser sends ${label}.${M.busyUntil > mNow() ? ' It waits in the mailbox.' : ''}`);
  mDrain();
  mDraw();
};
const mReset = () => {
  for (const t of M.timers) clearTimeout(t);
  Object.assign(M, {t0: null, busyUntil: 0, queue: [], count: 0, stats: 'not loaded', log: [], timers: [], taskRunning: false});
  mDraw();
};
if ($('#mbox')) {
  seg($('#mbox'), 'data-m', v => { M.mode = v; mReset(); });
  $('#mb-load').addEventListener('click', () => mSend('load', 'the event "load"'));
  $('#mb-add').addEventListener('click', () => mSend('add', 'the event "add"'));
  $('#mb-reset').addEventListener('click', mReset);
  mReset();
}

/* A JS command or a round trip. */
const J = {open: false, log: [], pending: false};
const jDraw = () => {
  $('#js-details').hidden = !J.open;
  $('#js-log').innerHTML = J.log.map(l => `<li>${fmt(l)}</li>`).join('');
};
if ($('#jsw')) {
  $('#js-local').addEventListener('click', () => {
    J.open = !J.open;
    J.log = ['JS.toggle runs in the browser. The details change at once.', 'Frames sent: none.'];
    jDraw();
  });
  $('#js-server').addEventListener('click', () => {
    if (J.pending) return;
    const ms = Number($('#js-lat').value);
    J.pending = true;
    J.log = ['B `["4","12","lv:…","event",{"type":"click","event":"toggle_details","value":{"value":""}}]`', `The button gets \`phx-click-loading\` and waits ${ms} ms for the server.`];
    jDraw();
    setTimeout(() => {
      J.open = !J.open;
      J.pending = false;
      J.log.push(`S \`["4","12","lv:…","phx_reply",{"status":"ok","response":{"diff":{…}}}]\``, `The details change after ${ms} ms.`);
      jDraw();
    }, ms);
  });
  jDraw();
}

/* Connections and crashes: the defaults of phoenix.js and phoenix_live_view.js. */
const reconnectAfterMs = n => [10, 50, 100, 150, 200, 250, 500, 1000, 2000][n - 1] || 5000;
const rejoinAfterMs = n => [1000, 2000, 5000][n - 1] || 10000;
const CONN = {
  idle: {parts: [
    ['Classes of the root element', '`phx-connected`'],
    ['The client', 'Sends `[null,ref,"phoenix","heartbeat",{}]` every 30 seconds.'],
    ['The layout shows', 'nothing'],
    ['What survives', 'Everything. The process waits for the next message.']
  ], delay: null},
  blocked: {parts: [
    ['Classes of the root element', '`phx-loading` until the long-poll connects'],
    ['The client', 'Changes to long-poll if the WebSocket fails, or if the first heartbeat gets no answer in 2.5 seconds (`longPollFallbackMs: 2500`). It keeps long-poll in this tab.'],
    ['The layout shows', 'nothing, if long-poll works'],
    ['What survives', 'Everything. LiveView works the same over long-poll.']
  ], delay: null},
  drop: {parts: [
    ['Classes of the root element', '`phx-loading phx-error phx-client-error`'],
    ['The client', 'Connects again after a delay that grows. Then it joins again, and sends each form with an `id` and `phx-change`.'],
    ['The layout shows', '"We can\'t find the internet"'],
    ['What survives', 'The URL, the session, the database and the values of forms with an `id`. The assigns are lost.']
  ], delay: n => `Connect attempt ${n}: the socket waits ${reconnectAfterMs(n)} ms (reconnectAfterMs).`},
  crash: {parts: [
    ['Classes of the root element', '`phx-loading phx-error phx-server-error`'],
    ['The client', 'Gets `phx_error`, then joins again on the same WebSocket after a delay.'],
    ['The layout shows', '"Something went wrong!"'],
    ['What survives', 'The URL, the session, the database and the values of forms with an `id`. The assigns are lost.']
  ], delay: n => `The channel waits ${rejoinAfterMs(1)} ms (rejoinAfterMs) before the first join attempt. A join that gets no answer tries again: attempt ${n} waits ${rejoinAfterMs(n)} ms.`},
  mount: {parts: [
    ['Classes of the root element', '`phx-loading phx-error phx-server-error`'],
    ['The client', 'The join fails. The client loads the whole page again after a random delay of 5 to 10 seconds.'],
    ['The layout shows', '"Something went wrong!" until the reload'],
    ['What survives', 'Only what the URL, the session and the database hold.']
  ], delay: n => n <= 10 ? `Page load ${n} in a row: the client waits 5,000 to 10,000 ms.` : `Page load ${n} in a row: more than 10 loads, so the client waits 30,000 ms (failsafe mode).`},
  deploy: {parts: [
    ['Classes of the root element', '`phx-loading phx-error phx-client-error` while the server is down'],
    ['The client', 'Connects to the new server and joins again. `static_changed?/1` is `true` if the assets changed.'],
    ['The layout shows', '"We can\'t find the internet" while the server is down'],
    ['What survives', 'The URL, the session, the database and the values of forms with an `id`. Every page runs `mount/3` again.']
  ], delay: n => `Connect attempt ${n}: the socket waits ${reconnectAfterMs(n)} ms (reconnectAfterMs).`}
};
let connKey = 'idle';
const connDraw = () => {
  const c = CONN[connKey];
  trip($('#conn-out'), c.parts);
  $('#conn-range').hidden = !c.delay;
  $('#conn-delay').hidden = !c.delay;
  const n = Number($('#conn-try').value);
  $('#conn-n').textContent = n;
  if (c.delay) $('#conn-delay').textContent = c.delay(n);
};
if ($('#conn')) {
  seg($('#conn'), 'data-k', v => { connKey = v; connDraw(); });
  $('#conn-try').addEventListener('input', connDraw);
  connDraw();
}
}
