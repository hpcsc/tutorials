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
const trip = (el, rows) => {
  el.innerHTML = rows.map(([t, c]) => `<div><b>${esc(t)}</b>${esc(c).replace(/\n/g, '<br>')}</div>`).join('');
};

const PID = '#PID<0.701.0>';
const PROC = `${PID}, the process of the connection. Its initial call is {Bandit.DelegatingHandler, :init, 1}.`;
const PROC_DB = `${PID} also runs the SQL. The pool of Shop.Repo lends it a database connection for the query, and Postgrex sends the query on that socket.`;
const PROC_OPEN = `${PID} waits for the next request on the same connection.`;
const PROC_CLOSE = `Bandit closes the connection, and the process ${PID} ends. The next request of the client gets a new process.`;
const UNF = '%Plug.Conn.Unfetched{}';
const SECURE = [['x-permitted-cross-domain-policies', 'none'], ['x-content-type-options', 'nosniff'], ['content-security-policy', "base-uri 'self'; frame-ancestors 'self';"], ['referrer-policy', 'strict-origin-when-cross-origin']];
const HTML_TYPE = ['content-type', 'text/html; charset=utf-8'];
const JSON_TYPE = ['content-type', 'application/json; charset=utf-8'];
const STATIC_PATHS = 'assets, fonts, images, favicon.ico and robots.txt';

const RP_REQS = {
  html: {label: 'GET an HTML page', sub: 'GET /suppliers/7, accept: text/html', method: 'GET', path: ['suppliers', '7'], status: 200},
  json: {label: 'POST valid JSON', sub: 'POST /api/orders with the API key', method: 'POST', path: ['api', 'orders'], status: 201},
  invalid: {label: 'POST JSON with an invalid body', sub: 'reference is empty, total is "abc"', method: 'POST', path: ['api', 'orders'], status: 422},
  nokey: {label: 'POST JSON without the key', sub: 'no authorization header', method: 'POST', path: ['api', 'orders'], status: 401},
  noroute: {label: 'GET a path with no route', sub: 'GET /nope', method: 'GET', path: ['nope'], status: 404},
  raise: {label: 'GET a supplier that does not exist', sub: 'GET /suppliers/999999: the handler raises', method: 'GET', path: ['suppliers', '999999'], status: 404},
  csrf: {label: 'POST a form without the CSRF token', sub: 'POST /suppliers from another page', method: 'POST', path: ['suppliers'], status: 403}
};

const conn0 = r => ({
  method: `"${r.method}"`,
  path_info: `[${r.path.map(p => `"${p}"`).join(', ')}]`,
  scheme: ':http',
  query_params: UNF,
  body_params: UNF,
  path_params: '%{}',
  params: UNF,
  req_cookies: UNF,
  assigns: [],
  private: [],
  status: 'nil',
  resp_headers: [['cache-control', 'max-age=0, private, must-revalidate']],
  halted: 'false',
  state: ':unset',
  secret_key_base: 'nil'
});
const CONN_FIELDS = ['method', 'path_info', 'scheme', 'query_params', 'body_params', 'path_params', 'params', 'req_cookies', 'assigns', 'private', 'status', 'resp_headers', 'halted', 'state', 'secret_key_base'];
const showField = (k, v) => {
  if (typeof v === 'string') return v;
  if (k === 'assigns') return v.length ? `%{${v.map(([a, b]) => `${a}: ${b}`).join(', ')}}` : '%{}';
  if (k === 'private') return v.length ? `keys: ${v.map(x => /^[A-Z]/.test(x) ? x : `:${x}`).join(', ')}` : '%{}';
  if (k === 'resp_headers') return v.map(([a, b]) => `{"${a}", "${b}"}`).join('\n');
  return v;
};
const addH = (c, ...pairs) => ({...c, resp_headers: [...c.resp_headers, ...pairs]});
const addP = (c, ...keys) => ({...c, private: [...c.private, ...keys.filter(k => !c.private.includes(k))]});
const addA = (c, ...pairs) => ({...c, assigns: [...c.assigns.filter(([k]) => !pairs.some(([p]) => p === k)), ...pairs]});

const rpSteps = key => {
  const r = RP_REQS[key];
  const s = [];
  const step = (st, title, what, f = c => c, proc = PROC) => s.push({st, title, what, f, proc});
  const api = r.path[0] === 'api';
  const browser = !api && key !== 'noroute';
  step('bandit', 'Bandit reads the request', 'Thousand Island accepted the TCP connection and started a process for it. Bandit reads the request line and the headers, and builds the conn. The body stays in the socket until a plug reads it.');
  step('endpoint', 'ShopWeb.Endpoint.call/2', 'This `call/2` comes from `use Phoenix.Endpoint`. It puts the secret key base and the script name into the conn, and stores the endpoint in `private`. Then it runs the plugs inside a `try`, which catches each exception of the next steps.',
    c => addP({...c, secret_key_base: '"..." (64 bytes from SECRET_KEY_BASE)'}, 'phoenix_endpoint'));
  step('endpoint', 'Plug.SSL.call/2', '`force_ssl` in `config/prod.exs` adds this plug. The proxy sent `x-forwarded-proto: https`, so the plug sets the scheme to `:https` and adds `strict-transport-security`. A request over plain HTTP gets a 301 to `https://` and the host of `PHX_HOST` here.',
    c => addH({...c, scheme: ':https'}, ['strict-transport-security', 'max-age=31536000']));
  step('endpoint', 'ShopWeb.Endpoint.socket_dispatch/2', 'The path is not `/live/websocket`, `/live/longpoll` or `/socket/websocket`, so the plug returns the conn unchanged. A WebSocket request stops here, before the router.');
  step('endpoint', 'Plug.Static.call/2', `The first path segment, "${r.path[0]}", is not in \`ShopWeb.static_paths/0\`: ${STATIC_PATHS}. The plug returns the conn unchanged.`);
  step('endpoint', 'Phoenix.LiveDashboard.RequestLogger.call/2', 'It looks for the `request_logger` parameter and cookie of LiveDashboard. To do that, it fetches the query parameters and the cookies.',
    c => addP({...c, query_params: '%{}', params: '%{}', req_cookies: '%{}'}, 'phoenix_request_logger'));
  step('endpoint', 'Plug.RequestId.call/2', 'It makes an ID for the request, adds the `x-request-id` header, and puts the ID into the Logger metadata of this process.',
    c => addH(c, ['x-request-id', 'GO47lcUseCeoATMAACzD']));
  step('endpoint', 'Plug.Telemetry.call/2', 'It emits `[:phoenix, :endpoint, :start]`, and registers a callback in `private`. The callback emits `[:phoenix, :endpoint, :stop]` when the response goes out.',
    c => addP(c, 'before_send'));
  if (r.method === 'GET') {
    step('endpoint', 'Plug.Parsers.call/2', 'A GET has no body, so `body_params` becomes `%{}`, and `params` keeps the query parameters.', c => ({...c, body_params: '%{}'}));
  } else if (api) {
    const order = key === 'invalid' ? '%{"reference" => "", "total" => "abc"}' : '%{"reference" => "A-1", "total" => "19.90"}';
    step('endpoint', 'Plug.Parsers.call/2', 'The content type is `application/json`. The plug reads the body from the socket, decodes it with Jason, and merges it into `params`.',
      c => ({...c, body_params: `%{"order" => ${order}}`, params: `%{"order" => ${order}}`}));
  } else {
    const supplier = '%{"supplier" => %{"email" => "b@bolt.test", "name" => "Bolt"}}';
    step('endpoint', 'Plug.Parsers.call/2', 'The content type is `application/x-www-form-urlencoded`. The plug reads the form from the socket, and merges it into `params`.',
      c => ({...c, body_params: supplier, params: supplier}));
  }
  step('endpoint', 'Plug.MethodOverride.call/2', r.method === 'POST' ? 'The body has no `_method` field, so the method stays POST.' : 'Only a POST can change its method. The conn stays unchanged.');
  step('endpoint', 'Plug.Head.call/2', 'The method is not HEAD. The conn stays unchanged.');
  step('endpoint', 'Plug.Session.call/2', 'It stores a function in `private` that reads the session cookie later. `fetch_session` in the pipeline calls it.', c => addP(c, 'plug_session_fetch'));

  if (key === 'noroute') {
    step('router', 'ShopWeb.Router.call/2', 'It stores the router in `private`, and calls `__match_route__("GET", ["nope"], host)`. No clause matches. The last clause returns `:error`, and `call/2` raises `Phoenix.Router.NoRouteError`. No pipeline runs.',
      c => addP(c, 'phoenix_router', 'ShopWeb.Router'));
    step('error', 'Phoenix.Endpoint.RenderErrors', 'The `try` in `ShopWeb.Endpoint.call/2` catches the exception. `Plug.Exception.status/1` gives 404 from `plug_status`. RenderErrors calls `accepts/2` to find the format, renders `ErrorHTML.render("404.html", assigns)`, which returns "Not Found", and sends it.',
      c => addP(addH(addA({...c, status: '404', state: ':sent'}, ['kind', ':error'], ['reason', '%Phoenix.Router.NoRouteError{}'], ['stack', '[...]'], ['status', '404']), HTML_TYPE), 'phoenix_format'));
    step('response', 'Bandit writes the response', 'Phoenix does not raise `NoRouteError` again. Bandit adds `content-length: 9`, `vary: accept-encoding` and `date`, and writes the 404. The response has no security headers, because no pipeline ran.', c => c, PROC_OPEN);
    return s;
  }

  const route = {html: '"/suppliers/:id", :show', raise: '"/suppliers/:id", :show', csrf: '"/suppliers", :create'}[key] || '"/api/orders", :create';
  const pathParams = r.path[0] === 'suppliers' && r.path[1] ? `%{"id" => "${r.path[1]}"}` : '%{}';
  step('router', 'ShopWeb.Router.call/2', `It stores the router in \`private\`, and calls \`__match_route__\`. The clause for ${route} matches. The router adds the path parameters to \`params\`, emits \`[:phoenix, :router_dispatch, :start]\`, and calls the compiled pipeline \`${api ? ':api' : ':browser'}\`.`,
    c => addP({...c, path_params: pathParams, params: pathParams === '%{}' ? c.params : pathParams}, 'phoenix_router', 'ShopWeb.Router'));

  if (browser) {
    step('pipeline', 'accepts(conn, ["html"])', 'The route accepts "html", and the `accept` header asks for `text/html`. The plug stores the format in `private`.', c => addP(c, 'phoenix_format'));
    step('pipeline', 'fetch_session(conn, [])', 'It reads the cookie `_shop_key`. The request has no cookie, so the session is empty.', c => addP(c, 'plug_session'));
    step('pipeline', 'fetch_live_flash(conn, [])', 'It reads the flash messages of the session into `assigns`.', c => addA(c, ['flash', '%{}']));
    step('pipeline', 'put_root_layout(conn, html: {ShopWeb.Layouts, :root})', 'It stores the root layout in `private`, for `render/3`.', c => addP(c, 'phoenix_root_layout'));
    if (key === 'csrf') {
      step('pipeline', 'protect_from_forgery(conn, [])', 'The method is POST. The params have no `"_csrf_token"`, the request has no `x-csrf-token` header, and the session has no token. The plug raises `Plug.CSRFProtection.InvalidCSRFTokenError`. The next plugs of the pipeline do not run.');
      step('error', 'Phoenix.Endpoint.RenderErrors', 'The `try` in the endpoint catches the exception. `Plug.Exception.status/1` gives 403 from `plug_status`. RenderErrors renders `ErrorHTML.render("403.html", assigns)`, which returns "Forbidden", and sends it. Then it raises the exception again.',
        c => addH(addA({...c, status: '403', state: ':sent'}, ['kind', ':error'], ['reason', '%Plug.CSRFProtection.InvalidCSRFTokenError{}'], ['stack', '[...]'], ['status', '403']), HTML_TYPE));
      step('response', 'Bandit handles the exception', 'Bandit catches the exception. The status 403 is not from 500 to 599, so Bandit writes no error to the log. The response is already sent, with `content-length: 9`, and without the security headers: `put_secure_browser_headers` did not run.', c => c, PROC_CLOSE);
      return s;
    }
    step('pipeline', 'protect_from_forgery(conn, [])', 'A GET needs no token. The plug loads the token state of the session into the process dictionary, and registers a `before_send` callback. The callback stores a new token in the session, if the page made one.');
    step('pipeline', 'put_secure_browser_headers(conn, [])', 'It adds four security headers.', c => addH(c, ...SECURE));
    step('pipeline', 'fetch_current_scope_for_user(conn, [])', 'The session has no user token, so `current_scope` is `nil`.', c => addA(c, ['current_scope', 'nil']));
    step('controller', 'ShopWeb.SupplierController.call(conn, :show)', 'A controller is a plug. `call/2` stores the controller, the action, the view modules and the layout in `private`, then calls `show(conn, conn.params)`.',
      c => addP(c, 'phoenix_controller', 'phoenix_action', 'phoenix_view', 'phoenix_layout'));
    if (key === 'raise') {
      step('controller', 'Inventory.get_supplier!("999999")', '`Repo.get!/2` runs `SELECT ... FROM "suppliers" AS s0 WHERE (s0."id" = $1)` with `[999999]`, and finds no row. It raises `Ecto.NoResultsError`. The controller raises it again inside a `Plug.Conn.WrapperError`, with the conn of this step.', c => c, PROC_DB);
      step('error', 'Phoenix.Endpoint.RenderErrors', 'The `try` in the endpoint catches the error, and takes the conn from the wrapper, with the headers of the pipeline. `Plug.Exception.status/1` gives 404, from `phoenix_ecto`. `ErrorHTML.render("404.html", assigns)` returns "Not Found", and RenderErrors sends it. Then it raises `Ecto.NoResultsError` again.',
        c => addH(addA({...c, status: '404', state: ':sent'}, ['kind', ':error'], ['reason', '%Ecto.NoResultsError{}'], ['stack', '[...]'], ['status', '404']), HTML_TYPE));
      step('response', 'Bandit handles the exception', 'Bandit catches the exception. The status 404 is not from 500 to 599, so Bandit writes no error to the log. The response is already sent, with `content-length: 9`. Other connections do not see the error.', c => c, PROC_CLOSE);
      return s;
    }
    step('controller', 'Inventory.get_supplier!("7")', '`Repo.get!/2` runs `SELECT ... FROM "suppliers" AS s0 WHERE (s0."id" = $1)` with `[7]`, and returns `%Shop.Inventory.Supplier{id: 7, name: "Acme", email: "sales@acme.test"}`.', c => c, PROC_DB);
    step('view', 'render(conn, :show, supplier: supplier)', '`render/3` adds the assigns, and calls `ShopWeb.SupplierHTML.show/1`. The function returns `%Phoenix.LiveView.Rendered{}`, and Phoenix turns it into iodata inside the root layout. The layout asks for a CSRF token, for its meta tag.',
      c => addP(addA(c, ['layout', 'false'], ['supplier', '%Shop.Inventory.Supplier{}']), 'phoenix_template'));
    step('response', 'send_resp/1', '`render/3` sets the status and the body, and calls `send_resp/1`. The `before_send` callbacks run first: the CSRF callback puts the token into the session, `Plug.Session` writes the cookie, and `Plug.Telemetry` emits `:stop`. Then the conn goes to Bandit.',
      c => addH({...c, status: '200', state: ':sent'}, ['set-cookie', '_shop_key=SFMyNTY.g3QAAAABbQAAAAtfY3NyZl90b2tlbm0...; path=/; HttpOnly; SameSite=Lax'], HTML_TYPE));
    step('response', 'Bandit writes the response', 'Bandit adds `content-length: 9786`, `vary: accept-encoding` and `date`, and writes the response to the socket.', c => c, PROC_OPEN);
    return s;
  }

  step('pipeline', 'accepts(conn, ["json"])', 'The route accepts only "json", so the format is "json". The plug stores it in `private`.', c => addP(c, 'phoenix_format'));
  if (key === 'nokey') {
    step('pipeline', 'ShopWeb.Plugs.RequireApiKey.call/2', 'The request has no `authorization` header, so the `with` goes to `else`. The plug sets the status 401, sends `{"error":"unauthorized"}` with `json/2`, and calls `halt/1`.',
      c => addH({...c, status: '401', state: ':sent', halted: 'true'}, JSON_TYPE));
    step('router', 'The pipeline returns a halted conn', 'The `case` after the plug sees `halted: true` and returns the conn. The router emits `[:phoenix, :router_dispatch, :stop]`, and does not call `OrderController`.');
    step('response', 'Bandit writes the response', 'Bandit adds `content-length: 24`, `vary: accept-encoding` and `date`, and writes the 401.', c => c, PROC_OPEN);
    return s;
  }
  step('pipeline', 'ShopWeb.Plugs.RequireApiKey.call/2', 'The header is `authorization: Bearer prod-key`, and `Plug.Crypto.secure_compare/2` returns `true`. The plug adds `api_client: :partner` to `assigns`.', c => addA(c, ['api_client', ':partner']));
  step('controller', 'ShopWeb.OrderController.call(conn, :create)', 'A controller is a plug. `call/2` stores the controller, the action, the view modules and the layout in `private`, then calls `create(conn, conn.params)`.',
    c => addP(c, 'phoenix_controller', 'phoenix_action', 'phoenix_view', 'phoenix_layout'));
  if (key === 'invalid') {
    step('controller', 'Orders.create_order(order_params)', 'The changeset finds two errors: `reference` is blank, and "abc" is not a decimal. `Repo.insert/1` sends no SQL, and returns `{:error, changeset}`.');
    step('controller', 'action_fallback ShopWeb.FallbackController', 'The `with` in `create/2` returns the tuple. The tuple is not a conn, so the controller calls `FallbackController.call(conn, {:error, changeset})`. It sets the status 422, and selects `ShopWeb.ChangesetJSON`.',
      c => ({...c, status: '422'}));
    step('view', 'render(conn, :error, changeset: changeset)', '`ChangesetJSON.error/1` returns `%{errors: %{reference: ["can\'t be blank"], total: ["is invalid"]}}`. Phoenix encodes it with Jason.',
      c => addP(addA(c, ['layout', 'false'], ['changeset', '#Ecto.Changeset<valid?: false>']), 'phoenix_template'));
    step('response', 'send_resp/1', 'The `before_send` callback of `Plug.Telemetry` emits `:stop`. The `:api` pipeline did not fetch the session, so no cookie goes out.', c => addH({...c, state: ':sent'}, JSON_TYPE));
    step('response', 'Bandit writes the response', 'Bandit adds `content-length: 66`, `vary: accept-encoding` and `date`, and writes the 422.', c => c, PROC_OPEN);
    return s;
  }
  step('controller', 'Orders.create_order(order_params)', 'The changeset casts "19.90" to a `Decimal`. `Repo.insert/1` runs `INSERT INTO "orders" ("total","reference","inserted_at","updated_at") VALUES ($1,$2,$3,$4) RETURNING "id"`, and returns `{:ok, %Shop.Orders.Order{id: 23}}`.', c => c, PROC_DB);
  step('controller', 'put_status(:created) and put_resp_header("location", ...)', 'The action sets the status 201 and the `location` header. Nothing is sent yet, so `state` stays `:unset`.',
    c => addH({...c, status: '201'}, ['location', '/api/orders/23']));
  step('view', 'render(conn, :show, order: order)', '`OrderJSON.show/1` returns `%{data: %{id: 23, reference: "A-1", total: Decimal.new("19.90")}}`. Phoenix encodes it with Jason: `{"data":{"id":23,"reference":"A-1","total":"19.90"}}`.',
    c => addP(addA(c, ['layout', 'false'], ['order', '%Shop.Orders.Order{}']), 'phoenix_template'));
  step('response', 'send_resp/1', 'The `before_send` callback of `Plug.Telemetry` emits `:stop`. The `:api` pipeline did not fetch the session, so no cookie goes out.', c => addH({...c, state: ':sent'}, JSON_TYPE));
  step('response', 'Bandit writes the response', 'Bandit adds `content-length: 52`, `vary: accept-encoding` and `date`, and writes the 201.', c => c, PROC_OPEN);
  return s;
};
const rpConns = (key, steps) => steps.reduce((acc, st) => [...acc, st.f(acc[acc.length - 1])], [conn0(RP_REQS[key])]);
const rpDiff = (before, after) => CONN_FIELDS.filter(k => JSON.stringify(before[k]) !== JSON.stringify(after[k]));

let rpKey = 'html';
let rpAt = 0;
const rpDraw = () => {
  const steps = rpSteps(rpKey);
  const conns = rpConns(rpKey, steps);
  rpAt = Math.max(0, Math.min(rpAt, steps.length - 1));
  const st = steps[rpAt];
  const before = conns[rpAt];
  const after = conns[rpAt + 1];
  const changed = rpDiff(before, after);
  for (const li of $$('#rp-flow li')) {
    li.classList.toggle('on', li.dataset.st === st.st);
  }
  $('#rp-count').textContent = `Step ${rpAt + 1} of ${steps.length}`;
  $('#rp-title').textContent = st.title;
  $('#rp-what').innerHTML = fmt(st.what);
  $('#rp-proc').innerHTML = `<b>Process:</b> ${esc(st.proc)}`;
  $('#rp-diff').innerHTML = rpAt === 0
    ? '<tr><td colspan="3">Bandit builds a new conn. The card on the right shows all its fields.</td></tr>'
    : changed.length
    ? changed.map(k => `<tr><td><code>${k}</code></td><td>${esc(showField(k, before[k])).replace(/\n/g, '<br>')}</td><td>${esc(showField(k, after[k])).replace(/\n/g, '<br>')}</td></tr>`).join('')
    : '<tr><td colspan="3">No field changed.</td></tr>';
  $('#rp-conn').innerHTML = CONN_FIELDS.map(k => `<div class="${changed.includes(k) ? 'chg' : ''}"><dt>${k}</dt><dd>${esc(showField(k, after[k])).replace(/\n/g, '<br>')}</dd></div>`).join('');
  $('#rp-steps').innerHTML = steps.map((x, i) => `<li class="${i < rpAt ? 'done' : ''}${i === rpAt ? ' cur' : ''}${x.st === 'error' ? ' err' : ''}"><button type="button" data-step="${i}"><span class="n">${i + 1}</span>${esc(x.title)}</button></li>`).join('');
  $('#rp-prev').disabled = rpAt === 0;
  $('#rp-next').disabled = rpAt === steps.length - 1;
  $('#rp-end').disabled = rpAt === steps.length - 1;
};
if ($('#desk')) {
  $('#rp-reqs').innerHTML = Object.entries(RP_REQS).map(([k, r]) => `<button class="btn" type="button" data-req="${k}" aria-pressed="${k === rpKey}"><b>${esc(r.label)}</b><small>${esc(r.sub)}: ${r.status}</small></button>`).join('');
  seg($('#rp-reqs'), 'data-req', v => { rpKey = v; rpAt = 0; rpDraw(); });
  $('#rp-prev').addEventListener('click', () => { rpAt -= 1; rpDraw(); });
  $('#rp-next').addEventListener('click', () => { rpAt += 1; rpDraw(); });
  $('#rp-end').addEventListener('click', () => { rpAt = Infinity; rpDraw(); });
  $('#rp-steps').addEventListener('click', e => {
    const b = e.target.closest('button[data-step]');
    if (b) { rpAt = Number(b.dataset.step); rpDraw(); }
  });
  rpDraw();
}

const procModel = (mode, raise) => {
  const reqs = [['GET /suppliers/7', '200'], raise ? ['GET /suppliers/999999', '404, after Ecto.NoResultsError'] : ['GET /suppliers/8', '200'], ['POST /api/orders', '201']];
  if (mode === 'keep') {
    return {
      rows: reqs.map(([r, s], i) => {
        const pid = raise && i === 2 ? '#PID<0.731.0>' : '#PID<0.722.0>';
        const note = raise && i === 1 ? ' Bandit closes the connection after the error page, and the process ends.' : raise && i === 2 ? ' The client opens a new connection.' : '';
        return `${r}: ${s}. Runs in ${pid}.${note}`;
      }),
      v: raise ? 'The trace of the example saw this: six requests in #PID<0.722.0>, then a new process after the exception.' : 'One process runs the three requests, one after the other. A slow request delays the next requests of this connection only.'
    };
  }
  if (mode === 'new') {
    const pids = ['#PID<0.722.0>', '#PID<0.731.0>', '#PID<0.740.0>'];
    return {
      rows: reqs.map(([r, s], i) => `${r}: ${s}. Runs in ${pids[i]}, a new connection process.${raise && i === 1 ? ' The exception ends this process, as the end of the connection does.' : ''}`),
      v: 'Each connection has its own process. An exception in one of them does not touch the others.'
    };
  }
  const streams = ['#PID<0.725.0>', '#PID<0.726.0>', '#PID<0.727.0>'];
  return {
    rows: reqs.map(([r, s], i) => `${r}: ${s}. Runs in ${streams[i]}, a Bandit.HTTP2.StreamProcess for stream ${2 * i + 1}.${raise && i === 1 ? ' The stream process ends, and the connection stays open.' : ''}`),
    v: 'The connection process #PID<0.722.0> reads the frames and starts one process for each stream. The three requests can run at the same time.'
  };
};
let procMode = 'keep';
const procDraw = () => {
  const m = procModel(procMode, $('#proc-raise').checked);
  $('#proc-out').innerHTML = m.rows.map(r => `<li>${esc(r)}</li>`).join('');
  $('#proc-v').textContent = m.v;
};
if ($('#proc')) {
  seg($('#proc'), 'data-p', v => { procMode = v; procDraw(); });
  $('#proc-raise').addEventListener('change', procDraw);
  procDraw();
}

const INIT_CODE = {
  call: 'def init(opts), do: opts\n\ndef call(conn, _opts) do\n  expected = Application.fetch_env!(:shop, :partner_api_key)\n  # compare the bearer token with expected\nend',
  init: 'def init(_opts), do: Application.fetch_env!(:shop, :partner_api_key)\n\ndef call(conn, expected) do\n  # compare the bearer token with expected\nend'
};
const initModel = (where, mode) => {
  const compiled = where === 'init' && mode === 'compile';
  const when = where === 'call'
    ? (mode === 'compile' ? 'init/1 ran when the router compiled, and returned the options []. call/2 reads the key at each request.' : 'init/1 runs at each request and returns []. call/2 reads the key at each request.')
    : (mode === 'compile' ? 'init/1 ran one time, when the router compiled. Its result is a constant in the code of the pipeline.' : 'init/1 runs at each request, inside the pipeline function.');
  return {
    when,
    key: compiled ? '"test-key", the value when the code compiled' : '"rotated-key", the value now',
    result: compiled ? '401 {"error":"unauthorized"}' : '200 {"data":[]}',
    bad: compiled,
    v: compiled ? 'The plug keeps the old key until the next build. In development and in the tests, the same code works, because they use :runtime.' : 'The plug sees the new key.'
  };
};
let initWhere = 'call';
let initMode = 'runtime';
const initDraw = () => {
  const m = initModel(initWhere, initMode);
  $('#init-code').textContent = INIT_CODE[initWhere];
  trip($('#init-out'), [['When init/1 runs', m.when], ['The key that the plug compares', m.key], ['Response to Bearer rotated-key', m.result]]);
  const v = $('#init-v');
  v.textContent = m.v;
  v.classList.toggle('bad', m.bad);
};
if ($('#init')) {
  seg($('#init'), 'data-i', v => { initWhere = v; initDraw(); });
  seg($('#init'), 'data-m', v => { initMode = v; initDraw(); });
  initDraw();
}

const ROUTES = [
  ['GET', '/', 'ShopWeb.PageController', ':home', 'browser'],
  ['GET', '/suppliers', 'ShopWeb.SupplierController', ':index', 'browser'],
  ['GET', '/suppliers/:id/edit', 'ShopWeb.SupplierController', ':edit', 'browser'],
  ['GET', '/suppliers/new', 'ShopWeb.SupplierController', ':new', 'browser'],
  ['GET', '/suppliers/:id', 'ShopWeb.SupplierController', ':show', 'browser'],
  ['POST', '/suppliers', 'ShopWeb.SupplierController', ':create', 'browser'],
  ['PATCH', '/suppliers/:id', 'ShopWeb.SupplierController', ':update', 'browser'],
  ['PUT', '/suppliers/:id', 'ShopWeb.SupplierController', ':update', 'browser'],
  ['DELETE', '/suppliers/:id', 'ShopWeb.SupplierController', ':delete', 'browser'],
  ['GET', '/api/orders', 'ShopWeb.OrderController', ':index', 'api'],
  ['GET', '/api/orders/:id', 'ShopWeb.OrderController', ':show', 'api'],
  ['POST', '/api/orders', 'ShopWeb.OrderController', ':create', 'api'],
  ['PATCH', '/api/orders/:id', 'ShopWeb.OrderController', ':update', 'api'],
  ['PUT', '/api/orders/:id', 'ShopWeb.OrderController', ':update', 'api'],
  ['DELETE', '/api/orders/:id', 'ShopWeb.OrderController', ':delete', 'api'],
  ['GET', '/products', 'ProductLive.Index', ':index', 'browser, require_authenticated_user'],
  ['GET', '/products/new', 'ProductLive.Form', ':new', 'browser, require_authenticated_user'],
  ['GET', '/products/:id', 'ProductLive.Show', ':show', 'browser, require_authenticated_user'],
  ['GET', '/products/:id/edit', 'ProductLive.Form', ':edit', 'browser, require_authenticated_user'],
  ['GET', '/users/settings', 'UserLive.Settings', ':edit', 'browser, require_authenticated_user'],
  ['GET', '/users/settings/confirm-email/:token', 'UserLive.Settings', ':confirm_email', 'browser, require_authenticated_user'],
  ['POST', '/users/update-password', 'ShopWeb.UserSessionController', ':update_password', 'browser, require_authenticated_user'],
  ['GET', '/users/register', 'UserLive.Registration', ':new', 'browser'],
  ['GET', '/users/log-in', 'UserLive.Login', ':new', 'browser'],
  ['GET', '/users/log-in/:token', 'UserLive.Confirmation', ':new', 'browser'],
  ['POST', '/users/log-in', 'ShopWeb.UserSessionController', ':create', 'browser'],
  ['DELETE', '/users/log-out', 'ShopWeb.UserSessionController', ':delete', 'browser']
];
const OWN_ROUTE = ['GET', '/suppliers/:id', 'ShopWeb.SupplierController', ':show', 'browser', true];
const splitPath = p => p.split('?')[0].split('/').filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch { return x; } });
const matchRoute = (routes, method, path) => {
  const segs = splitPath(path);
  for (let i = 0; i < routes.length; i += 1) {
    const [verb, rpath] = routes[i];
    if (verb !== method) continue;
    const parts = splitPath(rpath);
    if (parts.length !== segs.length) continue;
    const params = {};
    if (parts.every((p, j) => (p.startsWith(':') ? ((params[p.slice(1)] = segs[j]), true) : p === segs[j]))) return {i, params};
  }
  return null;
};
const routeDraw = () => {
  const method = $('#route-method').value;
  const path = $('#route-path').value.trim() || '/';
  const routes = $('#route-own').checked ? [ROUTES[0], OWN_ROUTE, ...ROUTES.slice(1)] : ROUTES;
  const hit = matchRoute(routes, method, path);
  $('#route-list').innerHTML = routes.map((r, i) => {
    const cls = hit ? (i < hit.i ? 'miss' : i === hit.i ? 'hit' : 'skip') : 'miss';
    return `<li class="${cls}${r[5] ? ' own' : ''}"><span class="k">${i + 1}</span><span>${esc(r[0])} ${esc(r[1])}</span><span class="s">${esc(r[3])}</span></li>`;
  }).join('') + `<li class="${hit ? 'skip' : 'hit'}"><span class="k">${routes.length + 1}</span><span>any other method and path</span><span class="s">:error</span></li>`;
  const out = $('#route-out');
  if (!hit) {
    out.textContent = `__match_route__("${method}", ${JSON.stringify(splitPath(path))}, host) returns :error.\ncall/2 raises Phoenix.Router.NoRouteError, and the endpoint sends 404. No pipeline runs.`;
    out.classList.add('bad');
    return;
  }
  const r = routes[hit.i];
  const pp = Object.entries(hit.params).map(([k, v]) => `"${k}" => "${v}"`).join(', ');
  let note = '';
  const id = hit.params.id;
  if (id !== undefined && !/^\d+$/.test(id) && /Supplier|Order|ProductLive\.(Show|Form)/.test(r[2])) {
    note = `\nThe action gives "${id}" to Repo.get!/2. Ecto cannot cast it to an integer, and raises Ecto.Query.CastError: the response is 400.`;
  }
  if (r[5]) note += '\nThe hand-written route comes before the resources routes, so it takes this path.';
  out.textContent = `Clause ${hit.i + 1} matches.\nplug: ${r[2].startsWith('ShopWeb') ? r[2] : `Phoenix.LiveView.Plug, for ShopWeb.${r[2]}`}\naction: ${r[3]}\npipe_through: [${r[4].split(', ').map(x => `:${x}`).join(', ')}]\npath_params: %{${pp}}${note}`;
  out.classList.toggle('bad', note.includes('400'));
};
if ($('#route')) {
  for (const id of ['#route-method', '#route-path', '#route-own']) $(id).addEventListener('input', routeDraw);
  $('#route-method').addEventListener('change', routeDraw);
  $('#route').addEventListener('click', e => {
    const b = e.target.closest('button[data-r]');
    if (!b) return;
    const [m, p] = b.dataset.r.split(' ');
    $('#route-method').value = m;
    $('#route-path').value = p;
    routeDraw();
  });
  routeDraw();
}

const decodeForm = s => {
  const out = {};
  for (const pair of s.split('&')) {
    if (!pair) continue;
    const [rawK, ...rest] = pair.split('=');
    const dec = x => { try { return decodeURIComponent(x.replace(/\+/g, ' ')); } catch { return x; } };
    const k = dec(rawK);
    const v = dec(rest.join('='));
    const m = k.match(/^([^[\]]+)\[([^[\]]*)\]$/);
    if (m) {
      const cur = out[m[1]];
      out[m[1]] = cur && typeof cur === 'object' ? {...cur, [m[2]]: v} : {[m[2]]: v};
    } else {
      out[k] = v;
    }
  }
  return out;
};
const exMap = o => `%{${Object.keys(o).sort().map(k => `"${k}" => ${typeof o[k] === 'object' ? exMap(o[k]) : `"${o[k]}"`}`).join(', ')}}`;
const paramsDraw = () => {
  const q = decodeForm($('#params-q').value);
  const b = decodeForm($('#params-b').value);
  const p = {id: '7'};
  const merged = {...q, ...b, ...p};
  const from = Object.keys(merged).sort().map(k => `"${k}" from the ${k in p ? 'path' : k in b ? 'body' : 'query'}`).join('\n');
  trip($('#params-out'), [['query_params', exMap(q)], ['body_params', exMap(b)], ['path_params', exMap(p)], ['params', exMap(merged)], ['Where each key of params comes from', from || '(no keys)']]);
};
if ($('#params')) {
  $('#params-q').addEventListener('input', paramsDraw);
  $('#params-b').addEventListener('input', paramsDraw);
  paramsDraw();
}

const HEEX_STATIC = {
  test: ['<p phx-r>Hello ', '</p>'],
  dev: ['<!-- <ShopWeb.Greeting.greeting> lib/shop_web/components/greeting.ex:5 (shop) --><p data-phx-loc="6" phx-r>Hello ', '</p><!-- </ShopWeb.Greeting.greeting> -->']
};
const htmlEscape = s => s.replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const exStr = s => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
let heexEnv = 'test';
const heexDraw = () => {
  const name = $('#heex-name').value;
  const st = HEEX_STATIC[heexEnv];
  const dyn = htmlEscape(name);
  trip($('#heex-out'), [
    ['rendered.static', `[${st.map(exStr).join(',\n ')}]`],
    ['rendered.dynamic.(false)', `[${exStr(dyn)}]`],
    ['The HTML that Bandit writes', st[0] + dyn + st[1]],
    ['What changed', dyn === name ? 'The value needs no escape.' : 'Phoenix.HTML escaped & < > " and \' in the value. The static parts never get an escape: they are a part of the template.']
  ]);
};
if ($('#heex')) {
  $('#heex-name').addEventListener('input', heexDraw);
  seg($('#heex'), 'data-h', v => { heexEnv = v; heexDraw(); });
  heexDraw();
}

const USERS = {ann: {id: 1, own: 'Lamp', other: 'Desk'}, ben: {id: 2, own: 'Desk', other: 'Lamp'}};
const SCOPE_CODE = {
  list: 'def list_products(%Scope{} = scope) do\n  Repo.all_by(Product, user_id: scope.user.id)\nend',
  get: 'def get_product!(%Scope{} = scope, id) do\n  Repo.get_by!(Product, id: id, user_id: scope.user.id)\nend',
  update: 'def update_product(%Scope{} = scope, %Product{} = product, attrs) do\n  true = product.user_id == scope.user.id\n  # changeset, Repo.update, broadcast\nend',
  create: 'def create_product(%Scope{} = scope, attrs) do\n  # changeset with user_id from the scope, Repo.insert\n  broadcast_product(scope, {:created, product})\nend'
};
const scopeModel = (who, act) => {
  const fn = {list: 'list_products/1', get: 'get_product!/2', update: 'update_product/3', create: 'create_product/2'}[act];
  if (who === 'guest') return [`** (FunctionClauseError) no function clause matching in Shop.Catalog.${fn}\nThe pattern %Scope{} = scope does not match nil. A guest never gets here: the router sends a guest to the log-in page first.`, true];
  const u = USERS[who];
  if (act === 'list') return [`Repo.all_by(Product, user_id: ${u.id})\n#=> [%Product{name: "${u.own}", user_id: ${u.id}}]\nThe product of the other user is not in the list.`, false];
  if (act === 'get') return u.own === 'Lamp'
    ? ['Repo.get_by!(Product, id: lamp.id, user_id: 1)\n#=> %Product{name: "Lamp", user_id: 1}', false]
    : ['Repo.get_by!(Product, id: lamp.id, user_id: 2)\n** (Ecto.NoResultsError) expected at least one result but got none\nIn a controller, phoenix_ecto turns it into 404. The page does not tell Ben that Lamp exists.', true];
  if (act === 'update') return u.own === 'Lamp'
    ? ['true = 1 == 1\n#=> {:ok, %Product{name: "Lamp", user_id: 1}}\nThen broadcast on "user:1:products": {:updated, product}', false]
    : ['true = 1 == 2\n** (MatchError) no match of right hand side value: false\nThe assertion stops the request before Repo.update/1. The code does not continue with the product of another user.', true];
  return [`INSERT INTO "products" (..., "user_id") VALUES (..., ${u.id})\n#=> {:ok, %Product{user_id: ${u.id}}}\nbroadcast on "user:${u.id}:products": {:created, product}\nThe pages of ${who === 'ann' ? 'Ann' : 'Ben'} get the message. The pages of ${who === 'ann' ? 'Ben' : 'Ann'} get nothing.`, false];
};
let scopeWho = 'ann';
let scopeAct = 'list';
const scopeDraw = () => {
  const [text, bad] = scopeModel(scopeWho, scopeAct);
  $('#scope-code').textContent = SCOPE_CODE[scopeAct];
  const out = $('#scope-out');
  out.textContent = text;
  out.classList.toggle('bad', bad);
};
if ($('#scope')) {
  seg($('#scope'), 'data-c', v => { scopeWho = v; scopeDraw(); });
  seg($('#scope'), 'data-a', v => { scopeAct = v; scopeDraw(); });
  scopeDraw();
}

const CONFIG_CODE = {
  fetch: 'def value, do: Application.fetch_env!(:shop, :key)',
  attr: '@value Application.get_env(:shop, :key)\ndef value, do: @value',
  compile: '@value Application.compile_env(:shop, :key)\ndef value, do: @value'
};
const configModel = (where, how) => {
  const compileWarn = how === 'attr' ? 'warning: Application.get_env/2 is discouraged in the module body, use Application.compile_env/3 instead' : 'no warning';
  const read = how === 'fetch' ? 'When the function runs, in production' : 'When the module compiles, on the build machine';
  if (where === 'none') return [read, compileWarn, '"build"', 'Production sets no value, so each form gives the value of config/prod.exs.', false];
  if (how === 'fetch') return [read, compileWarn, '"prod"', 'The function reads the application environment that runtime.exs filled when the release started.', false];
  if (how === 'attr') return [read, compileWarn, '"build"', 'The value of the build machine is a constant in the code. The release starts, and nothing reports the wrong value.', true];
  return [read, compileWarn, 'the release does not start', 'ERROR! the application :shop has a different value set for key :key during runtime compared to compile time.', true];
};
let configWhere = 'runtime';
let configHow = 'fetch';
const configDraw = () => {
  const [read, warn, value, note, bad] = configModel(configWhere, configHow);
  $('#config-code').textContent = CONFIG_CODE[configHow];
  trip($('#config-out'), [['When the code reads the value', read], ['mix compile', warn], ['The value in the release', value], ['Why', note]]);
  $('#config-out').classList.toggle('badtrip', bad);
};
if ($('#config')) {
  seg($('#config'), 'data-w', v => { configWhere = v; configDraw(); });
  seg($('#config'), 'data-k', v => { configHow = v; configDraw(); });
  configDraw();
}

const RECYCLE_HEADERS = [['accept', 'application/json', true], ['accept-language', 'en', false], ['authorization', 'Bearer test-key', true], ['x-api-version', '2', true], ['x-request-source', 'test', false]];
const KEPT = ['accept', 'accept-language', 'authorization'];
const recycleDraw = () => {
  const on = $$('#recycle-in input').filter(x => x.checked).map(x => x.value);
  const first = RECYCLE_HEADERS.filter(([k]) => on.includes(k));
  const kept = first.filter(([k]) => KEPT.includes(k));
  const lost = first.filter(([k]) => !KEPT.includes(k));
  trip($('#recycle-out'), [
    ['Headers of the first request', first.map(([k, v]) => `${k}: ${v}`).join('\n') || '(none)'],
    ['Headers of the second request', kept.map(([k, v]) => `${k}: ${v}`).join('\n') || '(none)'],
    ['Cookies of the second request', '_shop_key, from the set-cookie of the first response']
  ]);
  $('#recycle-v').textContent = lost.length
    ? `Lost: ${lost.map(([k]) => k).join(', ')}. To send it again, call recycle(conn) and then put_req_header/3. put_req_header/3 on the used conn raises Plug.Conn.AlreadySentError.`
    : 'All headers of the first request reach the second request.';
};
if ($('#recycle')) {
  $('#recycle-in').innerHTML = RECYCLE_HEADERS.map(([k, v, c]) => `<label class="check"><input type="checkbox" value="${k}"${c ? ' checked' : ''}> ${k}: ${esc(v)}</label>`).join('');
  $('#recycle-in').addEventListener('change', recycleDraw);
  recycleDraw();
}
}
