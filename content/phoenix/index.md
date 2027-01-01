---
title: "Phoenix for Python, Go, and C# Web Developers"
linkTitle: Phoenix
deck: "Requests, Ecto, LiveView, and Deployment"
topics: [Elixir, Phoenix, Web]
accent: red
series: [Elixir from another language]
weight: 5
---
# Phoenix for Python, Go, and C# Web Developers: Requests, Ecto, LiveView, and Deployment

Phoenix is the main web framework for Elixir. A web framework does the work that is the same in each web application: it reads the HTTP request, finds the code for the URL, and sends the page back. You write the code for your own pages and your own data.

This tutorial starts with one small page and follows its request from the browser to the response. Then it explains each part of a real application: the endpoint, the router, plugs, controllers, templates, the database, LiveView, authentication, configuration, tests and deployment. Each section also compares Phoenix with Django, FastAPI, the Go `net/http` package and ASP.NET Core.

<!--more-->

To follow the text, you must be able to read simple Elixir code: modules, functions, pattern matching and tagged tuples such as `{:ok, value}`. The [Elixir tutorial](../elixir/index.md) explains them. You must also know what an HTTP request is. You do not need to know Phoenix, and you do not need to know all the frameworks in the comparisons.

The code runs with Elixir 1.20.4, Erlang/OTP 29, Phoenix 1.8.17, Phoenix LiveView 1.2.15, Ecto SQL 3.15.0, Plug 1.20.4, Bandit 1.15.0 and PostgreSQL 17.

## Contents

1. [What Phoenix Does](#1-what-phoenix-does)
2. [Create a Project](#2-create-a-project)
3. [How Phoenix Handles a Request](#3-how-phoenix-handles-a-request)
4. [Plug: Middleware Without `next`](#4-plug-middleware-without-next)
5. [The Router](#5-the-router)
6. [Controllers and JSON](#6-controllers-and-json)
7. [HEEx Templates and Components](#7-heex-templates-and-components)
8. [Ecto in a Phoenix Application](#8-ecto-in-a-phoenix-application)
9. [Contexts and Scopes](#9-contexts-and-scopes)
10. [LiveView in a Phoenix Application](#10-liveview-in-a-phoenix-application)
11. [PubSub, Channels, and Presence](#11-pubsub-channels-and-presence)
12. [Authentication](#12-authentication)
13. [Configuration](#13-configuration)
14. [Tests](#14-tests)
15. [Background Work](#15-background-work)
16. [Development and Observability Tools](#16-development-and-observability-tools)
17. [Deployment](#17-deployment)
18. [Traps for Each Background](#18-traps-for-each-background)
19. [Next Steps](#19-next-steps)

## 1. What Phoenix Does

### From a Request to a Page

A browser opens the address `http://localhost:4000/hello/ann`. It sends an HTTP request to a server: "GET the page `/hello/ann`". A program on the server must answer with HTML. For each request, this program does the same work:

1. It reads the request from the network.
2. It looks at the path, and finds the code for this page.
3. It runs that code. The code often reads a database.
4. It puts the result into HTML, and sends the HTML to the browser.

Phoenix does the parts that are the same in each application. You write the list of paths, the code for each page, and the HTML.

Each part of this work has its own module in your application. The request goes through the modules one after the other:

![A browser sends GET /hello/ann. The request goes through the endpoint, the router, the controller and the template of one Phoenix application. Each part reads or adds data in the conn, and the HTML page goes back to the browser with the status 200.](steps/first-request.svg)

### The Code of One Page

The page `/hello/ann` needs three pieces of code. The first piece is one line in the **router**:

```elixir
get "/hello/:name", HelloController, :show
```

The line means: for a GET request to `/hello/` and a name, call the function `show` of `HelloController`. The part `:name` matches any text in that place of the path.

The second piece is the **controller**, the module with the function `show`:

```elixir
defmodule ShopWeb.HelloController do
  use ShopWeb, :controller

  def show(conn, %{"name" => name}) do
    render(conn, :show, name: name)
  end
end
```

The first argument, `conn`, holds the data of the request. The second argument holds the parameters, and the pattern takes the name `"ann"` from them. A function of a controller that answers a request is an **action**. This action calls `render`, which finds the template with the name `show` and gives it the name.

The third piece is the **template**:

```elixir
defmodule ShopWeb.HelloHTML do
  use ShopWeb, :html

  def show(assigns) do
    ~H"""
    <h1>Hello, {@name}!</h1>
    """
  end
end
```

`~H` marks HTML inside Elixir code. Phoenix puts the value of `name` in the place of `{@name}`. The browser gets the heading `Hello, ann!`, inside the HTML that all pages of the application share.

The fourth part of the diagram is the **endpoint**. You do not write it, because the command that makes a new project writes it. The endpoint is a list of steps for all requests, and the router is the last step:

```elixir
plug Plug.Static, at: "/", from: :shop
plug Plug.Parsers, parsers: [:urlencoded, :multipart, :json]
plug Plug.Session, @session_options
plug ShopWeb.Router
```

These lines send the static files such as images, read the data of a form, prepare the session, and call the router. This block is shorter than the real file. Section 3 shows the whole file.

### The Words That Come Back

| Word | Meaning |
| --- | --- |
| Conn | The struct `%Plug.Conn{}`. It holds the data of one request and of its response. Data in Elixir does not change, so each part takes a conn and returns a new one |
| Plug | A function that takes a conn and returns a conn. An application is mostly a chain of plugs (Section 4) |
| Endpoint | The first module for each request. It is a list of plugs |
| Router | The module that finds the controller for a method and a path |
| Controller, action | A controller is a module, and an action is one of its functions. An action answers one kind of request |
| Template | HTML with places for values |
| Context | A module with the functions of one business area, such as the products of a shop (Section 9) |
| LiveView | A page that stays connected to the server, and changes without a reload (Section 10) |
| Process | The unit that runs code in Elixir. A process is much smaller than a thread of the operating system, and it shares no memory with other processes |

### Two Layers: `ShopWeb` and `Shop`

The page `/hello/ann` needs no data. Most pages do. This action shows one supplier of a shop:

```elixir
def show(conn, %{"id" => id}) do
  supplier = Inventory.get_supplier!(id)
  render(conn, :show, supplier: supplier)
end
```

`Inventory` is a context. Its function `get_supplier!/1` reads one row from the database. The controller does not know where the supplier comes from, and the context does not know about HTTP.

A Phoenix project keeps these two layers in two folders. For a project with the name `shop`, `ShopWeb` holds the web layer: the endpoint, the router, the controllers and the templates. `Shop` holds the business layer: the contexts and the code for the database.

### The Names in Other Frameworks

If you know another web framework, this table gives the name of each part in Phoenix:

| Concept | Django | FastAPI | Go `net/http` | ASP.NET Core | Phoenix |
| --- | --- | --- | --- | --- | --- |
| Request object | `HttpRequest` | `Request` | `*http.Request` and `http.ResponseWriter` | `HttpContext` | `%Plug.Conn{}` |
| Middleware | middleware class | middleware, `Depends` | `func(http.Handler) http.Handler` | `app.Use(...)` | plug |
| Routes | `urls.py` | decorators | `http.ServeMux` | `MapGet`, attribute routes | `router.ex` |
| Handler | view function | path operation function | `http.HandlerFunc` | controller action, minimal API | controller action |
| Templates | Django templates | Jinja2 | `html/template` | Razor | HEEx |
| Data access | Django ORM | SQLAlchemy | `database/sql`, sqlc | Entity Framework Core | Ecto |
| Validation | forms, model validators | Pydantic | your code | DataAnnotations, FluentValidation | Ecto changesets |
| Real-time | Django Channels and Redis | WebSocket endpoints | a WebSocket library | SignalR | LiveView, Channels, PubSub |
| Server-rendered interactive UI | HTMX | HTMX | templ and HTMX | Blazor Server | LiveView |

## 2. Create a Project

### Install and Start

```console
mix archive.install hex phx_new
mix phx.new shop
cd shop
mix setup
iex -S mix phx.server
```

- `mix archive.install hex phx_new` installs the generator `mix phx.new` as a Mix archive. The archive belongs to your user account, not to a project.
- `mix phx.new shop` makes a project that uses PostgreSQL and the Bandit server. A PostgreSQL server must run on your computer, with the user `postgres` and the password `postgres`. For other values, change `config/dev.exs`. Add `--database sqlite3` to use SQLite.
- `mix setup` is an alias in `mix.exs`. It gets the dependencies, creates the database, runs the migrations and the seed script, installs esbuild and Tailwind CSS, and builds the assets.
- `iex -S mix phx.server` starts the server inside the interactive shell. Open <http://localhost:4000>.

Phoenix needs no Node.js. The `esbuild` and `tailwind` packages download a standalone binary of each tool into `_build`. Mix gets daisyUI and the Heroicons from GitHub as dependencies.

### Add a Page

You can now add the page of Section 1. Put each piece in its file:

| File | What to add |
| --- | --- |
| `lib/shop_web/router.ex` | The route, below the line `get "/", PageController, :home` |
| `lib/shop_web/controllers/hello_controller.ex` | The module `ShopWeb.HelloController` |
| `lib/shop_web/controllers/hello_html.ex` | The module `ShopWeb.HelloHTML` |

Open <http://localhost:4000/hello/ann>. You do not need to start the server again, because Phoenix compiles the changed files at the next request.

### The Application of This Tutorial

The code in the next sections belongs to one small shop. Each section shows the code that it explains, so you can read the tutorial and not build the shop.

The Phoenix generators write most of the code. A generator is a Mix command that writes files into your project. These commands make the parts of the shop. Run them in the folder `shop`:

```console
mix phx.gen.auth Accounts User users --live
mix deps.get
mix phx.gen.live Catalog Product products name:string price:decimal stock:integer
mix phx.gen.html Inventory Supplier suppliers name:string email:string --no-scope
mix phx.gen.json Orders Order orders reference:string total:decimal --no-scope
mix phx.gen.channel Room
```

Section 9 explains `--no-scope`, and Section 12 explains `mix phx.gen.auth`. Each generator prints the steps that it leaves to you: the routes for the router, the socket for the endpoint, and `mix ecto.migrate`. Section 3 shows the endpoint, and Sections 5 and 10 show the router.

| Part | What it shows | Section |
| --- | --- | --- |
| Suppliers: `SupplierController` and HTML templates | a request through the `:browser` pipeline | 3, 6 |
| Orders: `OrderController` and `OrderJSON`, behind an API key | a JSON API, a plug that halts, `action_fallback` | 4, 6 |
| Products: `Catalog` and the `ProductLive` pages | contexts, scopes, LiveView, PubSub | 9, 10, 11 |
| Accounts: `Accounts` and `UserAuth` | the generated log-in | 12 |
| `RoomChannel` | channels over a WebSocket | 11 |

A generator gives its migration file a version from the clock, in seconds. Two generators that run in the same second, for example in a script, make two migrations with one version. Ecto refuses them: `migrations can't be executed, migration version 20270101023357 is duplicated`. Change the number in the name of one file, or wait one second between the generators.

### The Layout

```text
shop/
├── AGENTS.md                      # rules for coding agents, written by the generator
├── mix.exs                        # dependencies and command aliases
├── config/                        # configuration for each environment (section 13)
├── assets/                        # JavaScript and CSS
├── priv/repo/migrations/          # database migrations
├── lib/
│   ├── shop/                      # the business layer
│   │   ├── application.ex         # the supervision tree
│   │   ├── repo.ex                # the database connection pool
│   │   ├── catalog.ex             # a context
│   │   └── catalog/product.ex     # an Ecto schema
│   └── shop_web/                  # the web layer
│       ├── endpoint.ex            # the plugs for every request
│       ├── router.ex              # routes and pipelines
│       ├── user_auth.ex           # the plugs and hooks of the log-in
│       ├── plugs/                 # your own plugs
│       ├── controllers/           # controllers, and the HTML and JSON modules
│       ├── live/                  # LiveViews
│       ├── channels/              # sockets and channels
│       └── components/            # core_components.ex and layouts
└── test/
    ├── support/                   # ConnCase, DataCase, ChannelCase, fixtures
    └── shop/, shop_web/           # tests
```

| Django | ASP.NET Core | Phoenix |
| --- | --- | --- |
| a project and its apps | a project with folders for each feature | one application with `lib/shop` and `lib/shop_web` |
| `models.py` | entity classes and a `DbContext` | schemas in `lib/shop/`, and `Repo` |
| `views.py` | controllers | controllers in `lib/shop_web/controllers/` |
| `services.py`, by convention | service classes in the DI container | contexts in `lib/shop/` |
| `settings.py` | `appsettings.json`, `Program.cs` | `config/*.exs`, `application.ex` |

### Commands

| Task | Django | Go | ASP.NET Core | Phoenix |
| --- | --- | --- | --- | --- |
| Start the server | `manage.py runserver` | `go run .` | `dotnet run` | `mix phx.server` |
| Shell with the application | `manage.py shell` | none | none | `iex -S mix` |
| Create a migration | `manage.py makemigrations` | goose, migrate | `dotnet ef migrations add` | `mix ecto.gen.migration` |
| Run migrations | `manage.py migrate` | goose, migrate | `dotnet ef database update` | `mix ecto.migrate` |
| Show the routes | `show_urls` (django-extensions) | none | none | `mix phx.routes` |
| Generate code | `startapp` | none | `dotnet aspnet-codegenerator` | `mix phx.gen.html`, `.json`, `.live`, `.context`, `.auth` |
| Checks before a commit | your scripts | your scripts | your scripts | `mix precommit` |

`mix precommit` is an alias for `["compile --warnings-as-errors", "deps.unlock --unused", "format", "test"]`. It runs in the test environment, because `mix.exs` sets `preferred_envs: [precommit: :test]`. The generators do not format their output, so the first `mix precommit` after a generator changes some generated files.

## 3. How Phoenix Handles a Request

### The Path of a Request

![The path of GET /suppliers/7 in one Bandit connection process. Bandit reads the request and builds the conn. ShopWeb.Endpoint runs the plugs for every request: socket_dispatch, Plug.Static, Plug.RequestId, Plug.Telemetry, Plug.Parsers, Plug.Session and others. ShopWeb.Router matches the route and runs the browser pipeline. SupplierController.show calls Inventory.get_supplier!, which runs the SQL query in the same process with a connection from the Repo pool. SupplierHTML.show renders the template, send_resp sends the response, and Bandit writes it to the socket.](images/request-path.svg)

1. **Bandit** reads the request from the socket and builds a `%Plug.Conn{}`. All the next steps run in the process of the connection.
2. **The endpoint**, `ShopWeb.Endpoint`, puts the secret key base and the script name into the conn. Then it runs the plugs for every request.
3. **The router**, `ShopWeb.Router`, matches the method and the path. It runs the plugs of the pipeline for the route, and then calls the controller.
4. **The controller action** calls a context, and then calls `render/3`.
5. **The view module**, for example `SupplierHTML`, turns the assigns into HTML, or into a map for JSON. `render/3` sends the response.
6. **Bandit** writes the response to the socket. On a keep-alive connection, the same process then waits for the next request.

This is the endpoint of the shop:

```elixir
defmodule ShopWeb.Endpoint do
  use Phoenix.Endpoint, otp_app: :shop

  @session_options [
    store: :cookie,
    key: "_shop_key",
    signing_salt: "sTtu3lM5",
    same_site: "Lax"
  ]

  socket "/socket", ShopWeb.UserSocket,
    websocket: true,
    longpoll: false

  socket "/live", Phoenix.LiveView.Socket,
    websocket: [connect_info: [session: @session_options]],
    longpoll: [connect_info: [session: @session_options]]

  plug Plug.Static,
    at: "/",
    from: :shop,
    gzip: not code_reloading?,
    only: ShopWeb.static_paths(),
    raise_on_missing_only: code_reloading?

  if code_reloading? do
    socket "/phoenix/live_reload/socket", Phoenix.LiveReloader.Socket
    plug Phoenix.LiveReloader
    plug Phoenix.CodeReloader
    plug Phoenix.Ecto.CheckRepoStatus, otp_app: :shop
  end

  plug Phoenix.LiveDashboard.RequestLogger,
    param_key: "request_logger",
    cookie_key: "request_logger"

  plug Plug.RequestId
  plug Plug.Telemetry, event_prefix: [:phoenix, :endpoint]

  plug Plug.Parsers,
    parsers: [:urlencoded, :multipart, :json],
    pass: ["*/*"],
    json_decoder: Phoenix.json_library()

  plug Plug.MethodOverride
  plug Plug.Head
  plug Plug.Session, @session_options
  plug ShopWeb.Router
end
```

`use Phoenix.Endpoint` adds plugs before the plugs of the module body. A trace of a production build shows that the plugs run in this order:

| Plug | What it does |
| --- | --- |
| `Plug.SSL` | Only in production, because `config/prod.exs` sets `force_ssl`. It adds `strict-transport-security`, or redirects an HTTP request to HTTPS |
| `socket_dispatch` | `use Phoenix.Endpoint` adds it. A request to `/live/websocket` or `/socket/websocket` stops here and becomes a socket |
| `Plug.Static` | Sends a file from `priv/static` and halts, for the paths in `ShopWeb.static_paths/0` |
| `Phoenix.LiveDashboard.RequestLogger` | Fetches the query parameters and the cookies, to look for its own parameter and cookie |
| `Plug.RequestId` | Adds the `x-request-id` header, and puts the ID into the Logger metadata |
| `Plug.Telemetry` | Emits `[:phoenix, :endpoint, :start]`, and registers a callback that emits `:stop` when the response goes out |
| `Plug.Parsers` | Reads the body as JSON, as a form or as multipart, and fills `body_params` and `params` |
| `Plug.MethodOverride` | Changes a POST with `_method=delete` in the form into a DELETE. It also does this for PUT and PATCH |
| `Plug.Head` | Changes a HEAD request into a GET |
| `Plug.Session` | Prepares the session. `fetch_session` in the pipeline reads the cookie later |
| `ShopWeb.Router` | Matches the route, runs the pipeline and calls the controller |

In development, `code_reloading?` is `true`, and three more plugs run after `Plug.Static`. Section 16 explains them.

### One Process for Each Connection

Bandit is the HTTP server of new Phoenix applications. It is written in Elixir, on the socket server Thousand Island. Thousand Island runs 100 acceptor processes by default. Each accepted connection gets its own process, and that process runs the whole plug pipeline.

- Over HTTP/1.1, the requests of one keep-alive connection run one after the other in that process. After an exception, Bandit closes the connection, and the next request of the client gets a new process.
- Over HTTP/2, each stream gets its own process, `Bandit.HTTP2.StreamProcess`. The requests of one connection run in parallel.
- The SQL query of a request runs in the same process, with a database connection that the pool lends to it.
- A telemetry handler also runs in the process that emits the event. A slow handler makes each request slower.

This diagram shows two clients over HTTP/1.1, and an exception in the process of one of them:

![Ann and Ben each have a connection to the server, and each connection has its own process. A slow request of Ben does not delay Ann. A request of Ann raises an exception. This process sends a 404 page and ends, and the next request gets a new process. The process of Ben is not affected.](steps/connections.svg)

<details class="deep">
<summary><strong>Deep dive: how the trace found the process.</strong> The process of a Bandit connection, keep-alive in the trace, and the SQL query in the same process.</summary>

### How the Trace Found the Process

`:erlang.trace/3` records the function calls of all processes, and the process that makes each call. In a run with seven requests, it showed these facts about the process that ran the plugs:

```text
initial_call: {Bandit.DelegatingHandler, :init, 1}
label: {:thousand_island, :connection, {Bandit.DelegatingHandler, {{127, 0, 0, 1}, 56316}}}
ancestors: [#PID<0.618.0>, #PID<0.617.0>, #PID<0.409.0>, #PID<0.406.0>, ShopWeb.Endpoint, Shop.Supervisor, #PID<0.336.0>]
```

- The label names the connection: the IP address and the port of the client. The ancestors show that the process belongs to the supervision tree of `ShopWeb.Endpoint`.
- The client kept the connection open. The first six requests ran in the same process, `#PID<0.722.0>`. The sixth request raised `Ecto.NoResultsError`, Bandit closed the connection, and the seventh request got a new process, `#PID<0.731.0>`.
- The `Repo` pool gives the state of a free database connection to the process of the request with `:ets.give_away/3`. The process then sends the query on the socket itself. The trace found `Postgrex.Protocol.handle_execute/4` in the Bandit process, and the telemetry event `[:shop, :repo, :query]` came from the same process.

</details>


### Compared With the Servers That You Know

| | Django with gunicorn | FastAPI with uvicorn | Go `net/http` | ASP.NET Core with Kestrel | Phoenix with Bandit |
| --- | --- | --- | --- | --- | --- |
| Unit that runs a request | a worker process or a thread | a coroutine on an event loop | a goroutine for each connection | a work item on the thread pool | a BEAM process for each connection |
| A call that blocks, in a handler | blocks the worker | blocks the event loop and all its requests | blocks that goroutine only | holds a thread of the pool | blocks that process only |
| Option for concurrency | workers and threads | workers | none | the thread pool, automatic | none |
| An exception in a handler | a 500 response; the worker continues | a 500 response | `net/http` recovers the panic and closes the connection | a 500 response from the exception middleware | an error page with the status from `Plug.Exception`; Bandit closes the connection and its process ends |

In Phoenix, the main limit on concurrency is the database pool: the `pool_size` option of the `Repo`. The default of Ecto is 10 connections, and `config/runtime.exs` reads `POOL_SIZE` in production. When all connections are busy, a request waits in the queue of the pool.

### The Supervision Tree

`lib/shop/application.ex` starts these processes in order:

```elixir
children = [
  ShopWeb.Telemetry,
  Shop.Repo,
  {DNSCluster, query: Application.get_env(:shop, :dns_cluster_query) || :ignore},
  {Phoenix.PubSub, name: Shop.PubSub},
  ShopWeb.Endpoint
]

Supervisor.start_link(children, strategy: :one_for_one, name: Shop.Supervisor)
```

![The supervision tree of the shop. Shop.Supervisor starts ShopWeb.Telemetry, Shop.Repo, DNSCluster, Phoenix.PubSub and ShopWeb.Endpoint, in this order. Shop.Repo starts a pool of ten database connection processes. The endpoint starts Bandit, which starts Thousand Island with 100 acceptor processes and one process for each connection. The endpoint also starts the socket supervisors, which start one process for each LiveView and each channel.](images/supervision-tree.svg)

| Child | What it does |
| --- | --- |
| `ShopWeb.Telemetry` | Collects metrics from telemetry events, for LiveDashboard |
| `Shop.Repo` | The pool of database connections. Each connection is a process |
| `DNSCluster` | Finds the other nodes of the cluster through DNS, in production |
| `Phoenix.PubSub` | Sends messages to subscribers on all nodes |
| `ShopWeb.Endpoint` | The HTTP server and the sockets |

A supervisor starts its children from top to bottom. The endpoint comes last, so the database pool and PubSub are ready before the first request. At shutdown, the supervisor stops the children in the reverse order. The endpoint stops first, so no request arrives while the pool stops.

### What Happens When a Handler Raises an Exception

For `GET /suppliers/999999`, these steps run:

1. `Inventory.get_supplier!/1` raises `Ecto.NoResultsError` in the process of the connection.
2. The controller raises the error again inside a `Plug.Conn.WrapperError`, which also holds the conn at that time.
3. `ShopWeb.Endpoint.call/2` catches the error. `Phoenix.Endpoint.RenderErrors` gets the status from the `Plug.Exception` protocol: 404 for this error. It renders `ErrorHTML` or `ErrorJSON` for the format of the request, and sends the response.
4. It raises the original exception again. Bandit catches it, and writes it to the log only for a status from 500 to 599. Then Bandit closes the connection, and the process of the connection ends.

The other connections do not see the error. The status comes from the exception:

| Exception | Status | Where the status comes from |
| --- | --- | --- |
| `Phoenix.Router.NoRouteError` | 404 | `plug_status` in Phoenix |
| `Phoenix.NotAcceptableError`, from `accepts/2` | 406 | `plug_status` in Phoenix |
| `Plug.CSRFProtection.InvalidCSRFTokenError` | 403 | `plug_status` in Plug |
| `Plug.Parsers.ParseError`, for a body that is not valid JSON | 400 | `plug_status` in Plug |
| `Ecto.NoResultsError`, from `Repo.get!/2` | 404 | an implementation of `Plug.Exception` in `phoenix_ecto` |
| `Ecto.Query.CastError`, for example `/suppliers/abc` | 400 | `phoenix_ecto` |
| `Ecto.StaleEntryError` | 409 | `phoenix_ecto` |
| any other exception | 500 | the default |

- Phoenix does not raise `NoRouteError` again after the error page, so the connection stays open.
- The error page has the response headers that the plugs set before the exception. A 404 for a path with no route has no security headers, because no pipeline ran.
- In development, `debug_errors: true` in `config/dev.exs` replaces the error page with the page of `Plug.Debugger`. It shows the stack trace and the source code. For a path with no route, it also lists the routes.

Django has `get_object_or_404`, and ASP.NET Core has `NotFound()`. In Phoenix, a `get_*!` function that raises gives the 404 response.

## 4. Plug: Middleware Without `next`

### The %Plug.Conn{} Struct

| Field | Contents |
| --- | --- |
| `method`, `request_path`, `path_info` | `"GET"`, `"/suppliers/7"`, `["suppliers", "7"]` |
| `req_headers` | a list of `{name, value}` tuples, with the names in lower case |
| `query_params`, `body_params`, `path_params` | the parameters from each source |
| `params` | all parameters in one map with string keys. A body parameter wins over a query parameter with the same name, and a path parameter wins over both. The merge is shallow: a nested map from the body replaces the nested map from the query with the same key |
| `assigns` | your own data for this request, such as `current_scope` |
| `private` | the data of the libraries, such as `:phoenix_endpoint` and `:phoenix_format` |
| `status`, `resp_headers`, `resp_body` | the response |
| `halted` | `true` after `halt/1`. The next plugs do not run |
| `state` | `:unset` at the start, `:set` after a plug sets a response, `:sent` after the send. Also `:set_chunked`, `:set_file`, `:file`, `:chunked` and `:upgraded` |

For example, a client sends `POST /suppliers?supplier[name]=query&page=2` with the form body `supplier[email]=body`. The `"supplier"` map of the body replaces the whole `"supplier"` map of the query, so the name is lost:

```elixir
conn.params
#=> %{"page" => "2", "supplier" => %{"email" => "body"}}
```

`params`, `query_params`, `body_params` and `req_cookies` hold a `%Plug.Conn.Unfetched{}` struct until a plug fetches them. In the shop, `Phoenix.LiveDashboard.RequestLogger` fetches the query parameters and the cookies, and `Plug.Parsers` reads the body.

### A Plug Is a Function From Conn to Conn

A function plug takes a conn and options, and returns a conn. The authentication generator wrote this one into `lib/shop_web/user_auth.ex` (Section 12):

```elixir
def require_authenticated_user(conn, _opts) do
  if conn.assigns.current_scope && conn.assigns.current_scope.user do
    conn
  else
    conn
    |> put_flash(:error, "You must log in to access this page.")
    |> maybe_store_return_to()
    |> redirect(to: ~p"/users/log-in")
    |> halt()
  end
end
```

`maybe_store_return_to/1` stores the path in the session, so that the user comes back to the same page after the log-in.

A module plug has two functions: `init/1` prepares the options, and `call/2` does the work. This plug accepts a request only with the correct bearer token:

```elixir
defmodule ShopWeb.Plugs.RequireApiKey do
  import Plug.Conn

  def init(opts), do: opts

  def call(conn, _opts) do
    expected = Application.fetch_env!(:shop, :partner_api_key)

    with ["Bearer " <> given] <- get_req_header(conn, "authorization"),
         true <- Plug.Crypto.secure_compare(given, expected) do
      assign(conn, :api_client, :partner)
    else
      _ ->
        conn
        |> put_status(:unauthorized)
        |> Phoenix.Controller.json(%{error: "unauthorized"})
        |> halt()
    end
  end
end
```

- The correct token is in the configuration. In development, it is the line `config :shop, :partner_api_key, "dev-key"` in `config/dev.exs`. Section 13 shows how production reads it.
- `["Bearer " <> given]` is a pattern. It matches a list with exactly one header value that starts with `"Bearer "`, and binds the rest of the string to `given`.
- `Plug.Crypto.secure_compare/2` compares in constant time, so the response time does not show how much of the token was correct.
- `Phoenix.Controller.json/2` sends the response. `halt/1` then tells the pipeline to stop. A plug that sends a response and does not halt lets the next plugs run on a conn that is already sent.

### Compared With Middleware

Middleware in other frameworks wraps the next handler and calls it. These three blocks show the same check in Django, Go and ASP.NET Core:

```python
class RequireApiKey:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.headers.get("Authorization") != f"Bearer {settings.PARTNER_API_KEY}":
            return JsonResponse({"error": "unauthorized"}, status=401)
        return self.get_response(request)
```

```go
func RequireAPIKey(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer "+apiKey {
			http.Error(w, `{"error":"unauthorized"}`, http.StatusUnauthorized)
			return
		}
		next.ServeHTTP(w, r)
	})
}
```

```csharp
app.Use(async (context, next) =>
{
    if (context.Request.Headers.Authorization != $"Bearer {apiKey}")
    {
        context.Response.StatusCode = 401;
        return;
    }
    await next(context);
});
```

| | Middleware with `next` | Plug |
| --- | --- | --- |
| How the chain continues | the middleware calls `next` | the plug returns the conn |
| How the chain stops | the middleware does not call `next` | the plug calls `halt/1` |
| Code after the handler | the code after the call to `next` | a callback from `register_before_send/2`. `Plug.Telemetry` registers one to emit the `:stop` event |
| Data for one request | `request.user`, `context.Items`, `context.WithValue` | `assign(conn, :key, value)` |

A plug never sees the result of the plugs after it. In Go and ASP.NET Core, the code after `next` runs after the handler returns. In Plug, a callback from `register_before_send/2` takes that role: it runs just before the send, gets the conn with the response, and can still change it.

### What the Compiler Does

`Plug.Builder` compiles a list of plugs into nested `case` expressions when the module compiles. After each plug, a `case` checks `halted`: `halt/1` only sets the field, and the `case` stops the chain. No list of middleware exists when the program runs, so a pipeline costs no more than the function calls themselves.

The options of a module plug go through `init/1`. In production, `init/1` runs one time, when the code compiles, and the compiler puts its result into the code as a constant. `Phoenix.plug_init_mode/0` selects when `init/1` runs. Production uses `:compile`. `config/dev.exs` and `config/test.exs` set `:runtime`, and then `init/1` runs for each request. Therefore, a plug that reads a secret or the environment in `init/1` works in development and in the tests. In production, it keeps the value from the build machine. Read such a value in `call/2`, as `RequireApiKey` does. This table shows the key that a plug uses after the key changed from `test-key` to `rotated-key`:

| Where the plug reads the key | `:runtime` | `:compile` |
| --- | --- | --- |
| In `call/2` | `rotated-key` | `rotated-key` |
| In `init/1` | `rotated-key` | `test-key`, until the next build |

<details class="deep">
<summary><strong>Deep dive: the code that Plug.Builder writes.</strong> The nested <code>case</code> expressions for the <code>:api</code> pipeline, from <code>Plug.Builder.compile/3</code>.</summary>

### The Code That Plug.Builder Writes

This is the code for the two plugs of the `:api` pipeline, from `Plug.Builder.compile/3` with `init_mode: :compile`. The router also writes a debug log line in each `halted: true` branch. This block leaves the log lines out:

```elixir
case accepts(conn, ["json"]) do
  %Plug.Conn{halted: true} = conn ->
    conn
  %Plug.Conn{} = conn ->
    case ShopWeb.Plugs.RequireApiKey.call(conn, []) do
      %Plug.Conn{halted: true} = conn ->
        conn
      %Plug.Conn{} = conn ->
        conn
      other ->
        raise "expected ShopWeb.Plugs.RequireApiKey.call/2 to return a Plug.Conn, all plugs must receive a connection (conn) and return a connection" <>
                ", got: #{inspect(other)}"
    end
  other ->
    raise "expected accepts/2 to return a Plug.Conn, all plugs must receive a connection (conn) and return a connection" <>
            ", got: #{inspect(other)}"
end
```

- The first plug of the pipeline is the outer `case`. The last plug is the inner one.
- A plug that returns something other than a conn raises an error with the name of the plug.
- `RequireApiKey.call(conn, [])` has the options as a constant: `RequireApiKey.init([])` ran when the code compiled. With `init_mode: :runtime`, the code calls `RequireApiKey.init([])` at this place for each request.
- `Plug.Builder` escapes the result of `init/1` into the code. In production, a result that cannot be a literal, such as a reference or an anonymous function, stops the compile with the error `cannot escape ...`.

</details>

## 5. The Router

### Routes and Pipelines

This is the first part of `lib/shop_web/router.ex`:

```elixir
defmodule ShopWeb.Router do
  use ShopWeb, :router

  import ShopWeb.UserAuth

  pipeline :browser do
    plug :accepts, ["html"]
    plug :fetch_session
    plug :fetch_live_flash
    plug :put_root_layout, html: {ShopWeb.Layouts, :root}
    plug :protect_from_forgery
    plug :put_secure_browser_headers
    plug :fetch_current_scope_for_user
  end

  pipeline :api do
    plug :accepts, ["json"]
    plug ShopWeb.Plugs.RequireApiKey
  end

  scope "/", ShopWeb do
    pipe_through :browser

    get "/", PageController, :home
    get "/hello/:name", HelloController, :show
    resources "/suppliers", SupplierController
  end

  scope "/api", ShopWeb do
    pipe_through :api

    resources "/orders", OrderController, except: [:new, :edit]
  end
```

- A **pipeline** is a named list of plugs. A **scope** gives a path prefix, a module prefix and pipelines to a group of routes. `SupplierController` in the scope means `ShopWeb.SupplierController`.
- `import ShopWeb.UserAuth` makes `fetch_current_scope_for_user/2` and `require_authenticated_user/2` available as function plugs.
- The `:browser` pipeline adds the session, the flash messages, CSRF protection (`protect_from_forgery`), four security headers and the current user.
- `resources` makes the eight standard routes for a resource. `mix phx.routes` lists them:

```text
GET     /suppliers                             ShopWeb.SupplierController :index
GET     /suppliers/:id/edit                    ShopWeb.SupplierController :edit
GET     /suppliers/new                         ShopWeb.SupplierController :new
GET     /suppliers/:id                         ShopWeb.SupplierController :show
POST    /suppliers                             ShopWeb.SupplierController :create
PATCH   /suppliers/:id                         ShopWeb.SupplierController :update
PUT     /suppliers/:id                         ShopWeb.SupplierController :update
DELETE  /suppliers/:id                         ShopWeb.SupplierController :delete
```

| | Django | Go 1.22 `ServeMux` | ASP.NET Core | Phoenix |
| --- | --- | --- | --- | --- |
| A route | `path("suppliers/<int:id>/", views.show)` | `mux.HandleFunc("GET /suppliers/{id}", show)` | `[HttpGet("suppliers/{id}")]` | `get "/suppliers/:id", SupplierController, :show` |
| Middleware for a group | `decorator_from_middleware` on each view | wrap a sub-mux | `MapGroup(...).RequireAuthorization()` | `pipe_through` in a `scope` |
| A link to a route | `reverse("supplier-detail", args=[id])` | `fmt.Sprintf` | `Url.Action`, `LinkGenerator` | `~p"/suppliers/#{supplier}"` |
| Type of a path parameter | a converter, such as `<int:id>` | a string | a constraint, such as `{id:int}` | a string; the context casts it |

### Verified Routes

`~p"/suppliers/#{supplier}"` is a path with a check at compile time. For a struct in the path, the `Phoenix.Param` protocol gives the value, which is the `id` by default. A path that matches no route gives a warning when the code compiles. For `~p"/supplier/7"`, the compiler prints:

```text
warning: no route path for ShopWeb.Router matches "/supplier/7"
```

Django `reverse` and ASP.NET `Url.Action` find a route by its name when the program runs. `~p` uses the path itself, so the code shows the URL. `~p` is the sigil `sigil_p/2`, a macro. The [macros tutorial](../elixir-macros/index.md#syntax-that-calls-a-function-by-its-name) shows how a sigil calls a macro.

### What the Compiler Does

The router is a DSL. Each `get`, `resources` and `pipe_through` line adds a value to a module attribute. At the end of the module, a `@before_compile` hook reads the values and writes the functions. The [macros tutorial](../elixir-macros/index.md#6-a-dsl-collects-values-then-writes-functions) shows this pattern in a small router.

![Left: the route lines of ShopWeb.Router. Right: the functions that the hook writes. __match_route__/3 has one clause for each route, in the order of the router, and a last clause that returns :error. Each clause matches the method and the list of path segments, and returns the pipeline function, the controller and the action. Each different pipe_through list becomes one private function, such as __pipe_through0__/1 for the browser pipeline. call/2 decodes the path, calls __match_route__/3, runs the pipeline function and calls the controller, or raises NoRouteError.](images/router-compiled.svg)

A request selects a route with one pattern match on the method and the list of path segments. Phoenix does not loop over a list of routes when the program runs. The match is one call of `__match_route__/3`, and the compiler of the BEAM optimises its clauses as for any other function. The clauses keep the order of the router. The first clause that matches wins. `/suppliers/new` reaches `:new` only because `resources` defines `new` before `show`. A hand-written `get "/suppliers/:id"` above it takes `/suppliers/new` as an `:id`.

The routes of the orders show the same rule. They have no `:new` route, because of `except: [:new, :edit]`. `GET /api/orders/new` therefore matches `/api/orders/:id` with the ID `"new"`. Ecto cannot cast `"new"` to an integer, and the response is 400, not 404.

`Phoenix.Router.route_info/4` shows the result of the match:

```elixir
Phoenix.Router.route_info(ShopWeb.Router, "GET", "/suppliers/7", "localhost")
#=> %{
#=>   log: :debug,
#=>   plug: ShopWeb.SupplierController,
#=>   route: "/suppliers/:id",
#=>   plug_opts: :show,
#=>   pipe_through: [:browser],
#=>   path_params: %{"id" => "7"}
#=> }
```

<details class="deep">
<summary><strong>Deep dive: the functions in the compiled router.</strong> The clauses in the <code>.beam</code> file of <code>ShopWeb.Router</code>.</summary>

### The Functions in the Compiled Router

The compiled `ShopWeb.Router` of the shop holds these functions:

- `__match_route__/3` has 29 clauses: one for each of the 28 routes in the test environment, and a last clause that returns `:error`. The first five clauses match `"GET", [], _` for `/`, then `"GET", ["hello", _1], _`, `"GET", ["suppliers"], _`, `"GET", ["suppliers", _1, "edit"], _` and `"GET", ["suppliers", "new"], _`. The third argument is the host.
- Three private functions, `__pipe_through0__/1` to `__pipe_through2__/1`, hold the pipelines. Each different `pipe_through` list gets one function. `Plug.Builder` compiles it as Section 4 shows.
- `call/2` decodes the path segments and calls `__match_route__/3`. A match gives the pipeline function and the controller. `:error` raises `Phoenix.Router.NoRouteError`.

</details>

## 6. Controllers and JSON

### A JSON Controller

`mix phx.gen.json` wrote this controller. These are three of its five actions:

```elixir
defmodule ShopWeb.OrderController do
  use ShopWeb, :controller

  alias Shop.Orders
  alias Shop.Orders.Order

  action_fallback ShopWeb.FallbackController

  def index(conn, _params) do
    orders = Orders.list_orders()
    render(conn, :index, orders: orders)
  end

  def create(conn, %{"order" => order_params}) do
    with {:ok, %Order{} = order} <- Orders.create_order(order_params) do
      conn
      |> put_status(:created)
      |> put_resp_header("location", ~p"/api/orders/#{order}")
      |> render(:show, order: order)
    end
  end

  def show(conn, %{"id" => id}) do
    order = Orders.get_order!(id)
    render(conn, :show, order: order)
  end
```

- `Orders` is the context of the orders. `create_order/1` returns `{:ok, order}`, or `{:error, changeset}` for data that is not valid. A **changeset** is the Ecto struct that holds the new values and the errors of each field (Section 8).
- An action takes the conn and the params, and returns a conn. A controller is a plug: the router calls `OrderController.call(conn, :create)`, and `call/2` calls the action.
- The params have string keys. The action selects the data with a pattern such as `%{"id" => id}`. A request without an `"order"` key matches no clause, and the action raises `Phoenix.ActionClauseError`, which gives 400.
- `render(conn, :show, order: order)` calls `ShopWeb.OrderJSON.show/1`, because the `:api` pipeline accepts only JSON.
- If `create_order/1` returns `{:error, changeset}`, the `with` returns that tuple. The action then returns a value that is not a conn. `action_fallback` gives that value to `FallbackController.call/2`.

```elixir
defmodule ShopWeb.FallbackController do
  use ShopWeb, :controller

  def call(conn, {:error, %Ecto.Changeset{} = changeset}) do
    conn
    |> put_status(:unprocessable_entity)
    |> put_view(json: ShopWeb.ChangesetJSON)
    |> render(:error, changeset: changeset)
  end

  def call(conn, {:error, :not_found}) do
    conn
    |> put_status(:not_found)
    |> put_view(html: ShopWeb.ErrorHTML, json: ShopWeb.ErrorJSON)
    |> render(:"404")
  end
end
```

`ShopWeb.ChangesetJSON` also comes from the generator. It turns the errors of the changeset into a map.

The generated actions never reach the second clause. They call `get_order!/1`, which raises for an order that does not exist. A context function that returns `{:error, :not_found}` in place of a raise uses this clause.

`:unprocessable_entity` gives the status 422. Plug 1.20 uses the newer name of RFC 9110 for 422, `:unprocessable_content`, and it still accepts the old atom. This is the response to an invalid order:

```text
POST /api/orders  {"order": {"reference": "", "total": "abc"}}
422  {"errors": {"reference": ["can't be blank"], "total": ["is invalid"]}}
```

The JSON module turns data into maps. Phoenix encodes the maps with the JSON library:

```elixir
defmodule ShopWeb.OrderJSON do
  alias Shop.Orders.Order

  def index(%{orders: orders}) do
    %{data: for(order <- orders, do: data(order))}
  end

  def show(%{order: order}) do
    %{data: data(order)}
  end

  defp data(%Order{} = order) do
    %{
      id: order.id,
      reference: order.reference,
      total: order.total
    }
  end
end
```

`total` is a `Decimal`, and the JSON has it as the string `"19.90"`, not as a number. A client in JavaScript or Go must parse it.

| | FastAPI | Go | ASP.NET Core | Phoenix |
| --- | --- | --- | --- | --- |
| Typed parameters | annotations and Pydantic | your code | model binding | none; params are strings, and a changeset casts them |
| Response shape | a Pydantic response model | a struct with `json` tags | a DTO class | a function in the JSON module |
| Map an error to a status | exception handlers | your code | exception filters, `ProblemDetails` | `action_fallback`, and `Plug.Exception` for exceptions |

### An HTML Controller

`mix phx.gen.html` wrote actions that render a template or redirect:

```elixir
def create(conn, %{"supplier" => supplier_params}) do
  case Inventory.create_supplier(supplier_params) do
    {:ok, supplier} ->
      conn
      |> put_flash(:info, "Supplier created successfully.")
      |> redirect(to: ~p"/suppliers/#{supplier}")

    {:error, %Ecto.Changeset{} = changeset} ->
      render(conn, :new, changeset: changeset)
  end
end
```

`render(conn, :new, ...)` calls `ShopWeb.SupplierHTML.new/1`. The line `embed_templates "supplier_html/*"` in `SupplierHTML` compiles each file in that folder, such as `new.html.heex`, into a function with the name of the file.

### Functions That Build a Response

| Function | What it does |
| --- | --- |
| `render(conn, :show, key: value)` | Renders the template or the JSON function for the format of the request, and sends the response |
| `json(conn, map)` | Encodes the map as JSON and sends it |
| `text(conn, string)`, `html(conn, string)` | Sends text or HTML |
| `redirect(conn, to: path)` | Sends a 302 response with a `location` header |
| `put_status(conn, :created)` | Sets the status. It accepts an integer or an atom |
| `put_flash(conn, :info, message)` | Stores a message in the session, for the next page |
| `send_resp(conn, 204, "")` | Sends a response with no template |

The conn is immutable, but a send is a side effect. `send_resp/3` gives the response to Bandit and returns a conn with `state: :sent`. After that, `put_resp_header/3` and `put_status/2` raise `Plug.Conn.AlreadySentError`. `assign/3` still works, because it does not touch the response.

### Where a Request Stops

Not each request reaches the template. This table shows the last part that runs for different requests to the shop:

| Request | Where it stops | Status |
| --- | --- | --- |
| `GET /suppliers/7` | The template renders the page | 200 |
| `POST /api/orders` with a valid order | `OrderJSON.show/1` renders the order | 201 |
| `POST /api/orders` with an invalid order | `FallbackController` renders the errors | 422 |
| `POST /api/orders` without the key | `RequireApiKey` sends the response and halts. The controller does not run | 401 |
| `GET /nope` | The router finds no route and raises. No pipeline runs | 404 |
| `GET /suppliers/999999` | The context raises `Ecto.NoResultsError` inside the controller | 404 |
| `POST /suppliers` from a form without the CSRF token | `protect_from_forgery` in the `:browser` pipeline raises | 403 |

## 7. HEEx Templates and Components

### Syntax

HEEx is the template language of Phoenix. It is HTML with Elixir expressions:

| Purpose | HEEx | Django | Razor |
| --- | --- | --- | --- |
| Show a value | `{@name}` | `{{ name }}` | `@Model.Name` |
| Attribute | `class={@class}` | `class="{{ class }}"` | `class="@cls"` |
| Condition | `<p :if={@error}>...</p>` | `{% if error %}` | `@if (error) { }` |
| Loop | `<li :for={item <- @items}>` | `{% for item in items %}` | `@foreach (var item in items)` |
| Component | `<.button>Save</.button>` | `{% include %}` | `<MyButton>` (Blazor) |
| Slot | `<:empty>No items.</:empty>` | `{% block %}` | `RenderFragment` |

`@name` reads the key `:name` from the assigns. If the key is not in the assigns, the render raises `KeyError`. A Django template shows an empty string for an unknown name.

### Function Components

A function component is a function that takes assigns and returns HEEx. `attr` and `slot` declare its inputs, and the compiler checks each call against them.

```elixir
defmodule ShopWeb.ProductComponents do
  use Phoenix.Component

  attr :products, :list, required: true
  slot :empty, doc: "shown when the list is empty"

  def product_list(assigns) do
    ~H"""
    <ul :if={@products != []}>
      <li :for={product <- @products}>{product.name}: {product.stock} in stock</li>
    </ul>
    <p :if={@products == []}>{render_slot(@empty)}</p>
    """
  end
end
```

A template calls it with a dot before the name:

```heex
<.product_list products={@products}>
  <:empty>No products yet.</:empty>
</.product_list>
```

With one product in `@products`, a lamp with three items, the page shows `Lamp: 3 in stock`. With an empty list, it shows `No products yet.`

`lib/shop_web/components/core_components.ex` holds the generated components: `<.flash>`, `<.button>`, `<.input>`, `<.header>`, `<.table>`, `<.list>`, `<.icon>` and others. The file is your code, not a library. Change it as you need. The UI library shadcn/ui for React uses the same model.

Phoenix 1.8 styles the generated components with Tailwind CSS and daisyUI. Each page wraps its content in the `<Layouts.app>` component, for example `supplier_html/show.html.heex` starts with `<Layouts.app flash={@flash}>`.

### Compared With Other Template Languages

| Language | When it compiles | Checks at compile time | Escape |
| --- | --- | --- | --- |
| Django templates | parsed when the program runs | none | automatic |
| Go `html/template` | parsed when the program runs | none | automatic, depends on the context in the HTML |
| Razor | compiled to C# | C# types | automatic |
| HEEx | compiled to Elixir functions | HTML structure, component attributes | automatic |

### What the Compiler Does

The compiler splits each template into static parts and dynamic parts. The static parts are string constants in the compiled module. Only the dynamic parts run for each render:

```elixir
defmodule ShopWeb.Greeting do
  use Phoenix.Component

  def greeting(assigns) do
    ~H"<p>Hello {@name}</p>"
  end
end
```

These are the values in the test environment:

```elixir
rendered = ShopWeb.Greeting.greeting(%{name: "Ann"})

rendered.static
#=> ["<p phx-r>Hello ", "</p>"]

rendered.dynamic.(false)
#=> ["Ann"]

Phoenix.HTML.Safe.to_iodata(rendered)
#=> ["<p phx-r>Hello ", "Ann", "</p>"]

Phoenix.HTML.Safe.to_iodata(ShopWeb.Greeting.greeting(%{name: "<script>"}))
#=> ["<p phx-r>Hello ", [[[] | "&lt;"], "script" | "&gt;"], "</p>"]
```

![The template <p>Hello {@name}</p> is split when the module compiles. The static list holds two string constants: <p phx-r>Hello and </p>. The dynamic function reads @name when the template renders, and escapes it. For the name Ann, the result is the iodata list of the first static string, Ann, and the second static string. Bandit writes the list to the socket without a join into one string.](images/heex-static-dynamic.svg)

- `greeting/1` returns a `%Phoenix.LiveView.Rendered{}` struct, not HTML. The dynamic function reads the assigns later, when the template renders. Therefore, `greeting(%{})` returns a struct, and the `KeyError` for `@name` comes only from `to_iodata/1`.
- The `phx-r` attribute marks the root tag of the template for LiveView. `config/config.exs` selects its name with `root_tag_attribute: "phx-r"`.
- The result is **iodata**: a nested list of strings. Bandit writes the list to the socket and never joins the strings into one large string.
- LiveView sends the static parts to the browser one time. After that, it sends only the dynamic values that changed (Section 10).
- In development, `config/dev.exs` sets `debug_heex_annotations` and `debug_attributes`. The static parts then contain HTML comments with the source file and line, and a `data-phx-loc` attribute:

```text
["<!-- <ShopWeb.Greeting.greeting> lib/shop_web/components/greeting.ex:5 (shop) --><p data-phx-loc=\"6\" phx-r>Hello ",
 "</p><!-- </ShopWeb.Greeting.greeting> -->"]
```

## 8. Ecto in a Phoenix Application

Ecto is the database library of Phoenix. It is a separate library, not a part of Phoenix. It has four parts, and each part has one job:

| Part | Job | Does it touch the database |
| --- | --- | --- |
| Schema | Maps a table to a struct | no |
| Changeset | Casts and validates changes to a struct | no |
| Query | Builds a SQL query as data | no |
| Repo | Runs inserts, updates, deletes and queries | yes |

The [Ecto tutorial](../ecto/index.md) explains each part, with associations, transactions and migrations. This section shows only what a Phoenix project adds around Ecto.

### What the Generators Write

`mix phx.new` writes the repo module and puts it into the supervision tree (Section 3):

```elixir
defmodule Shop.Repo do
  use Ecto.Repo,
    otp_app: :shop,
    adapter: Ecto.Adapters.Postgres
end
```

`config/dev.exs` and `config/test.exs` give the database of each environment, and `config/runtime.exs` reads `DATABASE_URL` in production. `mix phx.gen.live` then wrote a migration, a schema and a context for products:

```elixir
defmodule Shop.Catalog.Product do
  use Ecto.Schema
  import Ecto.Changeset

  schema "products" do
    field :name, :string
    field :price, :decimal
    field :stock, :integer
    field :user_id, :id

    timestamps(type: :utc_datetime)
  end

  @doc false
  def changeset(product, attrs, user_scope) do
    product
    |> cast(attrs, [:name, :price, :stock])
    |> validate_required([:name, :price, :stock])
    |> put_change(:user_id, user_scope.user.id)
  end
end
```

- `user_id` is a plain field, not a `belongs_to` association. The scope sets it in the changeset (Section 9), so a form cannot set the owner.
- `cast/3` takes only the fields in its list. This blocks mass assignment, as a Django `ModelForm` with `fields = [...]` and a DTO in ASP.NET Core do.
- The struct is a plain value. No session tracks it, and it has no `save()` method. The context gives the changeset to `Repo.insert/1` or `Repo.update/1`.

### What `phoenix_ecto` Adds

The `phoenix_ecto` package connects the two libraries:

| Part | What it does |
| --- | --- |
| `Plug.Exception` for Ecto errors | `Ecto.NoResultsError` gives 404, `Ecto.CastError` and `Ecto.Query.CastError` give 400, and `Ecto.StaleEntryError` gives 409 (Section 3) |
| `Phoenix.HTML.FormData` for `Ecto.Changeset` | `to_form(changeset)` turns a changeset into a form, with the errors of each field |
| `Phoenix.Ecto.CheckRepoStatus` | In development, a page with the status 503 and a button, when the database does not exist or a migration has not run |
| `Phoenix.Ecto.SQL.Sandbox` | A plug for browser tests that share the database transaction of a test. |

### The Pool and the Request

Each request that queries the database takes a connection from the pool of `Shop.Repo` for the time of the query. The query runs in the process of the request (Section 3). A request that holds a connection in a long transaction keeps it from the other requests. With 10 connections, the eleventh concurrent query waits in the queue of the pool.

In the tests, `Shop.DataCase` gives each test its own connection inside a transaction:

```elixir
def setup_sandbox(tags) do
  pid = Ecto.Adapters.SQL.Sandbox.start_owner!(Shop.Repo, shared: not tags[:async])
  on_exit(fn -> Ecto.Adapters.SQL.Sandbox.stop_owner(pid) end)
end
```

The transaction rolls back at the end of the test. Tests with `async: true` run in parallel, each in its own transaction. `ConnCase` calls the same function, so a controller test also gets its own transaction (Section 14).

### What Is Not Like Your ORM

| | Django ORM | EF Core | Ecto |
| --- | --- | --- | --- |
| Load an association | on access, or `select_related` | on access with proxies, or `Include` | only with an explicit `preload` |
| Save a change | `p.stock = 3`, `p.save()` | `p.Stock = 3`, `db.SaveChanges()` | `Repo.update(Product.changeset(p, %{stock: 3}, scope))` |
| Migrations | `makemigrations` compares the models with the database | `migrations add` compares the model | you write each migration; the generators write the first one |

## 9. Contexts and Scopes

### Contexts

A context is a module that gives the public functions of one business area. The `Catalog` context owns the products. `mix phx.gen.live Catalog Product products ...` wrote these functions:

| Function | Returns |
| --- | --- |
| `list_products(scope)` | A list of products |
| `get_product!(scope, id)` | A product, or raises `Ecto.NoResultsError` |
| `create_product(scope, attrs)` | `{:ok, product}` or `{:error, changeset}` |
| `update_product(scope, product, attrs)` | `{:ok, product}` or `{:error, changeset}` |
| `delete_product(scope, product)` | `{:ok, product}` or `{:error, changeset}` |
| `change_product(scope, product, attrs)` | A changeset for a form |
| `subscribe_products(scope)` | `:ok`. The caller then gets a message for each change |

Controllers and LiveViews call only these functions. Only the context calls `Repo`. Compare a service class in ASP.NET Core, and a service module in a Django project. A context needs no interface and no DI container: the caller uses the module name.

### Scopes

A scope is a struct that describes the caller. Phoenix 1.8 added scopes to the generators. `mix phx.gen.auth` made `Shop.Accounts.Scope` with one field, `user`, and registered it in `config/config.exs`:

```elixir
config :shop, :scopes,
  user: [
    default: true,
    module: Shop.Accounts.Scope,
    assign_key: :current_scope,
    access_path: [:user, :id],
    schema_key: :user_id,
    schema_type: :id,
    schema_table: :users,
    test_data_fixture: Shop.AccountsFixtures,
    test_setup_helper: :register_and_log_in_user
  ]
```

The later generators read this configuration. Because of `default: true`, `mix phx.gen.live` added a `user_id` column. It also wrote each context function with the scope as its first argument:

```elixir
def list_products(%Scope{} = scope) do
  Repo.all_by(Product, user_id: scope.user.id)
end
```

```elixir
def update_product(%Scope{} = scope, %Product{} = product, attrs) do
  true = product.user_id == scope.user.id

  with {:ok, product = %Product{}} <-
         product
         |> Product.changeset(attrs, scope)
         |> Repo.update() do
    broadcast_product(scope, {:updated, product})
    {:ok, product}
  end
end
```

- Each generated function takes the scope, and no version without the scope exists. A developer cannot forget the filter for the owner.
- `true = product.user_id == scope.user.id` is an assertion. If a bug gives the product of another user, the match raises `MatchError`, and the request crashes. The code does not continue with wrong data.
- The pipeline plug `fetch_current_scope_for_user` puts the scope into `conn.assigns.current_scope`. For a guest, the value is `nil`.
- `--no-scope` turns the scope off for one generator. The suppliers and the orders of the shop have no owner, so they use it.
- EF Core global query filters and Django managers for each tenant solve the same problem. The scope makes the filter visible in each function signature.

For example, Ann owns a lamp and Ben owns a desk. Each call uses the scope of Ann:

| Call | Result |
| --- | --- |
| `list_products(ann)` | Only the lamp |
| `get_product!(ann, desk.id)` | Raises `Ecto.NoResultsError`, which gives 404. The page does not tell Ann that the desk exists |
| `update_product(ann, desk, %{stock: 0})` | Raises `MatchError` |
| `list_products(nil)`, for a guest | Raises `FunctionClauseError`, because `nil` is not a `%Scope{}` |

## 10. LiveView in a Phoenix Application

A LiveView is a page whose state lives in a process on the server. The first request is a normal HTTP GET, and the server sends a full HTML page. Then the JavaScript client of the page opens a WebSocket, and the server starts a process for the page. Each browser event goes to that process, and the process sends back only the dynamic values of the template that changed (Section 7).

The [Phoenix LiveView tutorial](../phoenix-liveview/index.md) explains the life cycle, the events, streams and the JavaScript commands. This section shows the parts that a Phoenix project adds.

### Two Connections, Two Paths

![Two paths for one LiveView page. First, the HTTP GET /products goes through the endpoint plugs, the router, the browser pipeline and require_authenticated_user, and Phoenix.LiveView.Plug renders the page with mount/3, where connected? is false. Second, the WebSocket to /live/websocket stops at socket_dispatch, the first plug of the endpoint. Phoenix.LiveView.Socket starts a LiveView process. The on_mount hook require_authenticated checks the user, and mount/3 runs again with connected? true. The router pipeline does not run for the WebSocket.](images/liveview-two-paths.svg)

- `socket "/live", Phoenix.LiveView.Socket` in the endpoint accepts the WebSocket. The `connect_info: [session: @session_options]` option gives the LiveView the session cookie.
- A `live` route is a GET route to `Phoenix.LiveView.Plug`. `mix phx.routes` shows it as a GET line, and `route_info/4` returns `plug: Phoenix.LiveView.Plug` for `/products`.
- The WebSocket request stops at `socket_dispatch`, the first plug of the endpoint (Section 3). It never reaches the router, so the `:browser` pipeline and `require_authenticated_user` do not run for it. The `on_mount` hooks of the `live_session` check the user for the WebSocket.

The products of the shop need a logged-in user. The router puts their routes in a `live_session` behind both checks:

```elixir
scope "/", ShopWeb do
  pipe_through [:browser, :require_authenticated_user]

  live_session :require_authenticated_user,
    on_mount: [{ShopWeb.UserAuth, :require_authenticated}] do
    live "/products", ProductLive.Index, :index
    live "/products/new", ProductLive.Form, :new
    live "/products/:id", ProductLive.Show, :show
    live "/products/:id/edit", ProductLive.Form, :edit
    live "/users/settings", UserLive.Settings, :edit
    live "/users/settings/confirm-email/:token", UserLive.Settings, :confirm_email
  end

  post "/users/update-password", UserSessionController, :update_password
end
```

This code block is a part of the router. A `<.link navigate={...}>` between two pages of the same `live_session` changes the page over the open WebSocket, without a new HTTP request.

### What `mix phx.gen.live` Writes

| File | What it holds |
| --- | --- |
| `lib/shop_web/live/product_live/index.ex` | The list page, with a stream of products and a delete event |
| `lib/shop_web/live/product_live/show.ex` | The page of one product |
| `lib/shop_web/live/product_live/form.ex` | One form for `:new` and `:edit`, with a `validate` event on each change |
| `lib/shop/catalog.ex` and `lib/shop/catalog/product.ex` | The context and the schema (Section 8, Section 9) |
| `test/shop_web/live/product_live_test.exs` | Tests with `Phoenix.LiveViewTest` (Section 14) |

The list page subscribes to the changes of the context. This is its `mount/3`:

```elixir
def mount(_params, _session, socket) do
  if connected?(socket) do
    Catalog.subscribe_products(socket.assigns.current_scope)
  end

  {:ok,
   socket
   |> assign(:page_title, "Listing Products")
   |> stream(:products, list_products(socket.assigns.current_scope))}
end
```

`mount/3` runs two times: one time for the HTTP GET, and one time in the LiveView process. `connected?(socket)` is `false` in the first call. The page subscribes only in the second call, because only the LiveView process lives on and receives the messages. Section 11 shows the subscription.

## 11. PubSub, Channels, and Presence

### PubSub

`Phoenix.PubSub` sends a message to all processes that subscribe to a topic. The generated `Catalog` context uses it:

```elixir
def subscribe_products(%Scope{} = scope) do
  key = scope.user.id

  Phoenix.PubSub.subscribe(Shop.PubSub, "user:#{key}:products")
end

defp broadcast_product(%Scope{} = scope, message) do
  key = scope.user.id

  Phoenix.PubSub.broadcast(Shop.PubSub, "user:#{key}:products", message)
end
```

- The topic contains the ID of the user, so a change reaches only the pages of the owner.
- `subscribe/2` registers the process that calls it. A LiveView process subscribes in `mount/3`, and gets each message in `handle_info/2`.
- When the nodes form a cluster, PubSub delivers the message on all nodes. It uses the `:pg` module of Erlang and needs no Redis.

This diagram shows a user who has the list of products open on two devices:

![Ann has the product list open on a laptop and on a phone, and each page has a LiveView process that subscribes to the topic user:1:products. Ann deletes a product on the laptop. The Catalog context deletes the row and broadcasts a message. PubSub sends it to both processes, and each process sends the change to its browser.](steps/product-change.svg)

| | Django Channels | ASP.NET Core SignalR | Go | Phoenix PubSub |
| --- | --- | --- | --- | --- |
| Messages inside one server | the channel layer | hub groups | your own hub | `Phoenix.PubSub` |
| Messages across servers | Redis channel layer | Redis backplane, or Azure SignalR Service | Redis, NATS, or another broker | built in, when the BEAM nodes form a cluster |

### Channels

Channels are topics over a WebSocket, for clients that are not LiveView pages, such as a mobile app. `mix phx.gen.channel Room` wrote this module. Only `authorized?/1` is different from the generated code:

```elixir
defmodule ShopWeb.RoomChannel do
  use ShopWeb, :channel

  @impl true
  def join("room:lobby", payload, socket) do
    if authorized?(payload) do
      {:ok, socket}
    else
      {:error, %{reason: "unauthorized"}}
    end
  end

  @impl true
  def handle_in("ping", payload, socket) do
    {:reply, {:ok, payload}, socket}
  end

  @impl true
  def handle_in("shout", payload, socket) do
    broadcast(socket, "shout", payload)
    {:noreply, socket}
  end

  defp authorized?(%{"name" => name}), do: is_binary(name) and name != ""
  defp authorized?(_payload), do: false
end
```

The generator wrote `defp authorized?(_payload), do: true`. With Elixir 1.20, the type checker then warns, and `mix precommit` stops on the warning:

```text
warning: the following conditional expression:

    authorized?(payload)

will always evaluate to:

    dynamic(true)
```

Write a real check, as the module above does, to remove the warning. The generator also wrote `assets/js/user_socket.js`:

```javascript
import {Socket} from "phoenix"

let socket = new Socket("/socket", {authToken: window.userToken})

socket.connect()

let channel = socket.channel("room:42", {})
channel.join()
  .receive("ok", resp => { console.log("Joined successfully", resp) })
  .receive("error", resp => { console.log("Unable to join", resp) })

export default socket
```

This code block leaves out the comments of the generated file. The client joins `"room:42"`, but `join/3` has a clause only for `"room:lobby"`. The join raises `FunctionClauseError` in the channel process, and the client gets `{"reason": "join crashed"}`. Change one of the two topics before you use the file.

- Each WebSocket connection is one process. Each topic that the client joins is one more process, under a `DynamicSupervisor` of the socket.
- A crash in one channel process ends only that topic. The WebSocket and the other topics of the client stay open.

### Presence

`Phoenix.Presence` tracks which users are on a topic, for example "who is online". It replicates the data between nodes with a heartbeat protocol and a CRDT, so it needs no central database.

## 12. Authentication

`mix phx.gen.auth Accounts User users --live` wrote a full authentication system into the project:

| File | Contents |
| --- | --- |
| `lib/shop/accounts.ex` | The context: register, log in, change the email or the password |
| `lib/shop/accounts/user.ex`, `user_token.ex` | Schemas. Session tokens and log-in tokens live in the database |
| `lib/shop/accounts/scope.ex` | The scope struct (Section 9) |
| `lib/shop/accounts/user_notifier.ex` | The emails for log-in links and email changes |
| `lib/shop_web/user_auth.ex` | Plugs and LiveView `on_mount` hooks |
| `lib/shop_web/live/user_live/` | Pages to register, log in, confirm and change the settings |
| `lib/shop_web/controllers/user_session_controller.ex` | The controller that writes and deletes the session cookie |
| tests | Tests for all of the above |

- The default log-in sends a link by email. The log-in page also has a form for a password, for a user who set one.
- `--live` writes the pages as LiveViews. `--no-live` writes controllers and templates. Without one of the two flags, the generator asks.
- The settings page uses the `on_mount` hook `:require_sudo_mode`. It accepts the user only after a log-in in the last 10 minutes. A session from an older log-in cannot change the email or the password.
- In development, the emails go to the mailbox preview at `/dev/mailbox`.

Section 10 shows the router part: the plug `require_authenticated_user` protects the first HTTP request, and the `on_mount` hook `:require_authenticated` protects the WebSocket.

| | Django | ASP.NET Core | Go | Phoenix |
| --- | --- | --- | --- | --- |
| Where the code lives | in the framework (`django.contrib.auth`) | in the framework (Identity) | in a library | in your project, as generated code |
| How to change it | settings, subclasses | options, overrides | depends on the library | edit the code |
| Security fixes | update the framework | update the framework | update the library | read the release notes of `phx.gen.auth`, and change your copy |

## 13. Configuration

| File | When it runs | Use it for |
| --- | --- | --- |
| `config/config.exs` | When the project compiles, in all environments | Values that do not change between environments |
| `config/dev.exs`, `test.exs`, `prod.exs` | When the project compiles, for one environment | Settings for that environment |
| `config/runtime.exs` | When the system starts, also in a release | Secrets and environment variables |

`MIX_ENV` selects the environment: `dev`, `test` or `prod`. Compare `ASPNETCORE_ENVIRONMENT` with `appsettings.{Environment}.json`, and a Django settings module for each environment.

`config/runtime.exs` runs in every environment. Only its code inside `if config_env() == :prod` is for production. The generated line `config :shop, ShopWeb.Endpoint, http: [port: String.to_integer(System.get_env("PORT", "4000"))]` is outside that block, so it also replaces the port 4002 of `config/test.exs`. A server that you start in the test environment therefore uses port 4000.

In production, `config/runtime.exs` reads these environment variables:

| Variable | Use |
| --- | --- |
| `DATABASE_URL` | The database connection, for example `ecto://USER:PASS@HOST/DATABASE` |
| `SECRET_KEY_BASE` | Signs and encrypts cookies and tokens. Make one with `mix phx.gen.secret` |
| `PHX_HOST`, `PORT` | The public host name and the HTTP port |
| `POOL_SIZE` | The number of database connections. The default is 10 |
| `PHX_SERVER` | `true` starts the HTTP server in a release |
| `DNS_CLUSTER_QUERY` | The DNS name that finds the other nodes |
| `ECTO_IPV6` | `true` or `1` connects to the database over IPv6 |
| `PARTNER_API_KEY` | The key for `RequireApiKey` (Section 4). You add this line yourself: `config :shop, :partner_api_key, System.fetch_env!("PARTNER_API_KEY")` |

`PHX_HOST` is more than a label. `Plug.SSL` redirects an HTTP request to `https://` and the host of the endpoint. Without `PHX_HOST`, a plain HTTP request to `/suppliers` gets a 301 to `https://example.com`, the default in `config/runtime.exs`.

Code reads a value with `Application.fetch_env!(:shop, :key)` when it runs. `Application.compile_env/3` reads a value when the code compiles. In Elixir 1.20, it works only in the module body, for example `@key Application.compile_env(:shop, :key)`. `Application.get_env/2` in the module body also runs when the code compiles, and the compiler warns: `Application.get_env/2 is discouraged in the module body, use Application.compile_env/3 instead`.

In a run with a release, `config/prod.exs` set a value to `"build"`, and `config/runtime.exs` set the same value to `"prod"`. Each way to read the value gave a different result:

| How the code reads the value | Result in the release |
| --- | --- |
| `Application.fetch_env!/2` in a function | `"prod"` |
| `@value Application.get_env(...)` in the module body | `"build"`, with no error when the release runs |
| `@value Application.compile_env(...)` in the module body | The release refuses to start: `ERROR! the application :shop has a different value set for key :probe_compile during runtime compared to compile time.` |

The module attribute is the trap: it keeps the value of the build machine, and nothing reports it in production.

## 14. Tests

### Three Kinds of Test

A controller test uses `ConnCase`. It sends a request through the endpoint and the router, with no server and no socket:

```elixir
defmodule ShopWeb.Plugs.RequireApiKeyTest do
  use ShopWeb.ConnCase, async: true

  test "rejects a request without the key", %{conn: conn} do
    conn = get(conn, ~p"/api/orders")
    assert json_response(conn, 401) == %{"error" => "unauthorized"}
  end

  test "accepts a request with the key", %{conn: conn} do
    conn =
      conn
      |> put_req_header("authorization", "Bearer test-key")
      |> get(~p"/api/orders")

    assert json_response(conn, 200) == %{"data" => []}
  end
end
```

A LiveView test uses `Phoenix.LiveViewTest`. It mounts the LiveView and sends events to it, with no browser. `mix phx.gen.live` wrote these lines:

```elixir
setup :register_and_log_in_user

defp create_product(%{scope: scope}) do
  product = product_fixture(scope)

  %{product: product}
end

describe "Index" do
  setup [:create_product]

  test "lists all products", %{conn: conn, product: product} do
    {:ok, _index_live, html} = live(conn, ~p"/products")

    assert html =~ "Listing Products"
    assert html =~ product.name
  end
```

`register_and_log_in_user/1` comes from `ConnCase`. `mix phx.gen.auth` added it, and the scope configuration names it in `test_setup_helper`, so the later generators call it. It puts a session token into the test conn, and returns the user and the scope.

A context test uses `DataCase`. It calls the context functions against the database. `user_scope_fixture/0` and `product_fixture/2` come from the generators too. They make a user with a scope, and a product of that user:

```elixir
test "update_product crashes on the product of another user" do
  ann = user_scope_fixture()
  ben = user_scope_fixture()
  desk = product_fixture(ben, name: "Desk")

  assert_raise MatchError, fn -> Catalog.update_product(ann, desk, %{stock: 0}) end
end
```

| | Django | Go | ASP.NET Core | Phoenix |
| --- | --- | --- | --- | --- |
| HTTP test without a server | `django.test.Client` | `httptest.NewRecorder` | `WebApplicationFactory` | `ConnCase` |
| Test of an interactive page | Selenium, Playwright | none | bUnit (Blazor) | `Phoenix.LiveViewTest` |
| Database isolation | a transaction for each test | your code | your code, or Testcontainers | the SQL sandbox |
| Parallel tests with a database | `--parallel` with copies of the database | your code | your code | `async: true`, one transaction for each test |

### Trap: a Second Request Drops Headers

`get/2` and `post/2` reuse the conn of an earlier request. Before the second request, `Phoenix.ConnTest.recycle/2` keeps only the cookies and the `accept`, `accept-language` and `authorization` headers. A custom header, such as `x-api-version`, is lost. This test shows it:

```elixir
test "a second request keeps the authorization header and drops a custom header", %{
  conn: conn
} do
  conn =
    conn
    |> put_req_header("authorization", "Bearer test-key")
    |> put_req_header("x-api-version", "2")
    |> get(~p"/api/orders")

  assert json_response(conn, 200)

  conn = get(conn, ~p"/api/orders")

  assert get_req_header(conn, "authorization") == ["Bearer test-key"]
  assert get_req_header(conn, "x-api-version") == []
end
```

An API key in a custom header fails on the second request of such a test with a 401. The used conn is sent, so `put_req_header/3` on it raises `Plug.Conn.AlreadySentError`. Call `recycle/1` first and then put the header, or use the `authorization` header, as `RequireApiKey` does.

### Trap: the Test Conn Skips the CSRF Check

`Phoenix.ConnTest.build_conn/0` puts `plug_skip_csrf_protection: true` into `conn.private`. A form POST without a token therefore passes in a test, and gets 403 from a browser. To test the check, set the flag to `false`:

```elixir
test "a form POST without a CSRF token raises, which gives 403", %{conn: conn} do
  conn = put_private(conn, :plug_skip_csrf_protection, false)

  assert_error_sent 403, fn ->
    post(conn, ~p"/suppliers", supplier: %{name: "Bolt", email: "b@bolt.test"})
  end
end
```

`assert_error_sent/2` checks the error page that `RenderErrors` sends for an exception (Section 3). The test process gets the exception again after the page, as a Bandit process does, and `assert_error_sent/2` catches it.

## 15. Background Work

A task that a request starts with `Task.async/1` or `Task.start_link/1` is linked to the process of the connection. When that process stops for a reason other than `:normal`, for example `:shutdown` when the endpoint stops, the task stops too. For work that must continue after the response, give the work to a supervisor.

| Need | Phoenix | Python | Go | C# |
| --- | --- | --- | --- | --- |
| Work after the response; a loss on a deploy is acceptable | `Task.Supervisor.start_child/2` | a thread | a goroutine | `Task.Run` |
| Work that must not be lost, with retries | Oban (jobs in PostgreSQL) | Celery | River, asynq | Hangfire |
| Work on a schedule | Oban cron, or a GenServer with `Process.send_after/3` | Celery beat | a ticker, cron | Hangfire recurring jobs |
| State in memory for all requests | a GenServer, ETS, Cachex | Redis | a struct with a mutex | `IMemoryCache` |

For short tasks, add a task supervisor to the children in `application.ex`, and start each task under it:

```elixir
{Task.Supervisor, name: Shop.TaskSupervisor},
```

```elixir
Task.Supervisor.start_child(Shop.TaskSupervisor, fn ->
  Shop.Accounts.UserNotifier.deliver_login_instructions(user, url)
end)
```

A task under a supervisor survives the end of the request, but not a restart of the node. Oban stores each job in the database, so a job survives a deploy.

## 16. Development and Observability Tools

| Tool | Where | What it does | Nearest equivalent |
| --- | --- | --- | --- |
| Code reloader | development | Compiles the changed files on the next request, and loads the new modules into the BEAM while it runs | Django autoreload, `dotnet watch` |
| Live reload | development | Reloads the browser page when a file changes | Browsersync, `dotnet watch` |
| `Phoenix.Ecto.CheckRepoStatus` | development | Shows a page with a button when the database does not exist or a migration has not run | the EF Core error page for migrations |
| `Plug.Debugger` | development | Shows the stack trace and the source for an exception, in place of the error page | the Django debug page, the developer exception page |
| LiveDashboard | `/dev/dashboard` | Metrics, processes, ETS tables and the request logger | Django Debug Toolbar, `dotnet-counters` |
| Mailbox preview | `/dev/mailbox` | Shows the emails that the application sent | MailHog |
| `iex -S mix phx.server` | the terminal | Runs the server and an interactive shell in the same node | `manage.py shell`, but inside the server |
| `dbg/1` | your code | Prints an expression, the value of each step of a pipe, and the result | `print`, `fmt.Printf` |
| Telemetry | your code | Events such as `[:phoenix, :endpoint, :stop]` and `[:shop, :repo, :query]` | OpenTelemetry, `DiagnosticSource` |

The first four tools are the plugs in the `if code_reloading?` block of the endpoint, and the `debug_errors: true` option (Section 3). The code reloader does not restart the server. The BEAM loads the new version of each changed module, and the next request uses it. Django and `go run` restart the full process. `listeners: [Phoenix.CodeReloader]` in `mix.exs` lets the reloader also notice a compile from another terminal, for example from `mix test`.

`Plug.RequestId` gives each request an ID and puts it into the Logger metadata. `config/config.exs` adds `request_id` to the metadata of the log format, so each log line of a request carries the same ID. `config/dev.exs` uses a shorter format without the metadata.

## 17. Deployment

### Build a Release

```console
mix phx.gen.release --docker
MIX_ENV=prod mix deps.get --only prod
MIX_ENV=prod mix compile
MIX_ENV=prod mix assets.setup
MIX_ENV=prod mix assets.deploy
MIX_ENV=prod mix release
```

- `mix phx.gen.release` writes `lib/shop/release.ex` and the scripts `rel/overlays/bin/server` and `rel/overlays/bin/migrate`. With `--docker`, it also writes a `Dockerfile` and a `.dockerignore`.
- `mix assets.deploy` minifies the JavaScript and the CSS, and `mix phx.digest` adds a digest to each file name, for example `app-923d5f55aff0a636e1c16e2918ba085e.css`. Browsers can then cache each file for a long time. `cache_static_manifest` in `config/prod.exs` tells `~p` and the layouts to link the digested names.
- `mix release` writes `_build/prod/rel/shop/`. The folder holds `bin/`, `lib/` with the compiled modules of the application and its dependencies, `releases/`, and `erts-17.1`: the BEAM itself. The release of the shop is 42 MB.

### Run a Release

```console
_build/prod/rel/shop/bin/migrate
_build/prod/rel/shop/bin/server
_build/prod/rel/shop/bin/shop remote
```

- `bin/migrate` runs `./shop eval Shop.Release.migrate`. The release has no Mix, so it cannot run `mix ecto.migrate`.
- `bin/server` runs `PHX_SERVER=true exec ./shop start`.
- `bin/shop remote` opens a shell on the node while it runs. You can call any function of the application. Use it with care in production.

| | Django | Go | ASP.NET Core | Phoenix |
| --- | --- | --- | --- | --- |
| Build output | source code and a virtual environment | one static binary | `dotnet publish` output | a release folder with the BEAM |
| Runtime on the server | Python | none | .NET, unless self-contained | none; the release contains it |
| Migrations | `manage.py migrate` | a separate tool | `dotnet ef` or a migration bundle | `bin/migrate` |
| More than one server | a load balancer and Redis | a load balancer | a load balancer and a backplane | a load balancer; nodes can join a cluster |

### Clusters

`DNSCluster` reads `DNS_CLUSTER_QUERY` and connects the node to the other nodes that the DNS name returns. In a cluster, PubSub, Presence and LiveView updates work across all nodes. A cluster is optional. Without it, each node works alone, as a Go or ASP.NET Core server does.

The BEAM can change the code of a node while it runs, with no restart. Most teams do not use this for deployment. They start new nodes with the new release and stop the old ones.

## 18. Traps for Each Background

### From Django and FastAPI

- Ecto has no lazy load, no `save()` and no signals. Context functions do each step explicitly (Section 8).
- Ecto does not generate migrations from schema changes. Write them.
- Params have string keys. Cast and validate them with a changeset, as you do with a Pydantic model. Do not convert the keys to atoms.
- An unknown assign in a template raises `KeyError`. A Django template shows an empty string.
- `ConnCase` tests skip the CSRF check, as the Django test client does by default. To test the check, set `plug_skip_csrf_protection` to `false` (Section 14).

### From Go

- A handler does not write to an `http.ResponseWriter`. It returns a conn. After the send, a change to the response raises `Plug.Conn.AlreadySentError`.
- Plugs run in the order of the pipeline. `halt/1` stops the pipeline, as a `return` before `next.ServeHTTP` does. A plug that sends a response must also call `halt/1`.
- Phoenix has no `context.Context`. Data for one request goes into `conn.assigns`. A timeout is an option of the function that waits, such as `GenServer.call/3` or the `:timeout` option of `Repo`.
- A release is a folder, not one binary. The Docker image from `mix phx.gen.release --docker` contains it.

### From ASP.NET Core

- Phoenix has no DI container. A controller calls a context module by name. Tests use the real context with the SQL sandbox, or a mock from a behaviour with Mox.
- Phoenix has no model binding and no validation attributes. Changesets do this work.
- Ecto has no change tracking. Give a changeset to `Repo.update/1`.
- Blazor Server becomes LiveView. SignalR becomes Channels and PubSub, with no backplane.
- `appsettings.json` becomes `config/*.exs`. Secrets go into `config/runtime.exs`.
- Middleware with `next()` becomes a plug that returns the conn, or calls `halt/1`. A plug cannot see the response of the plugs after it, except in a `register_before_send/2` callback.

### From All Three

- `init/1` of a module plug runs when the code compiles in production, and for each request in development and in tests (Section 4).
- The WebSocket of a LiveView skips the router pipeline. Check the user in `on_mount` too (Section 10).
- Two generators that run in the same second write two migrations with the same version (Section 2).

## 19. Next Steps

### Resources

- The [Elixir tutorial](../elixir/index.md), the [Ecto tutorial](../ecto/index.md) and the [Phoenix LiveView tutorial](../phoenix-liveview/index.md) of this site.
- The [macros tutorial](../elixir-macros/index.md) explains `use`, DSLs such as the router, and sigils such as `~p`.
- Phoenix guides: <https://hexdocs.pm/phoenix/overview.html>. Read "Request life-cycle", "Plug", "Routing", "Contexts" and "Scopes".
- LiveView documentation: <https://hexdocs.pm/phoenix_live_view>. Read "Welcome", then "Bindings" and "Security considerations".
- Ecto documentation: <https://hexdocs.pm/ecto>. Read the guides about associations and `Ecto.Multi`.
- Bandit and Plug: <https://hexdocs.pm/bandit> and <https://hexdocs.pm/plug>.
- Elixir Forum: <https://elixirforum.com>, the main place for questions.
