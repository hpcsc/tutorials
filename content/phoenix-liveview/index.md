---
title: "Phoenix LiveView for Python, Go, and C# Developers"
linkTitle: LiveView
deck: "Server State, Events, Diffs, and Real-Time Pages"
topics: [Elixir, Phoenix, LiveView, Web]
accent: red
series: [Elixir from another language]
weight: 6
---
# Phoenix LiveView for Python, Go, and C# Developers: Server State, Events, Diffs, and Real-Time Pages

LiveView builds interactive web pages with no client-side framework. The state of each open page lives in a process on the server. The browser sends events over a WebSocket, and the server answers with only the parts of the page that changed.

This tutorial compares LiveView with the UI models that you know. These are a React SPA with a JSON API, Django with HTMX, Blazor Server, and Go with templ and HTMX. Most sections then show the real frames on the WebSocket and the work of the process on the server.

<!--more-->

Read [Elixir for Python, Go, and C# Developers](../elixir/index.md) and [Phoenix for Python, Go, and C# Web Developers](../phoenix/index.md) first. The Phoenix tutorial has a short overview of LiveView. This tutorial goes further.

The example project is in the `example/` folder beside the Markdown file of this tutorial. It is a small Phoenix application with the name `Shop`, with one LiveView page for each topic. Each code block in this tutorial comes from that project, except where the text says otherwise. The WebSocket frames come from `example/scripts/record_frames.mjs`, which runs the real JavaScript client of the project in jsdom and prints each frame. The project compiles without warnings, and its tests pass with these versions:

| Software | Version |
| --- | --- |
| Elixir | 1.20.4 |
| Erlang/OTP | 29 |
| `phoenix` | 1.8.17 |
| `phoenix_live_view` | 1.2.15 |
| `phoenix_html` | 4.4.0 |
| `phoenix_ecto` | 4.7.0 |
| `ecto_sql` | 3.15.0 |
| `bandit` | 1.15.0 |
| PostgreSQL | 17 |
| Node.js and jsdom, for the frame script only | 26.10 and 26.1.0 |

```console
cd example
mix deps.get
mix test
```

## Contents

1. [Five Ideas That Change How You Build a Page](#1-five-ideas-that-change-how-you-build-a-page)
2. [One Counter in Four UI Models](#2-one-counter-in-four-ui-models)
3. [The Lifecycle of a LiveView](#3-the-lifecycle-of-a-liveview)
4. [What Goes Over the WebSocket](#4-what-goes-over-the-websocket)
5. [Assigns and Change Tracking](#5-assigns-and-change-tracking)
6. [Events and Bindings](#6-events-and-bindings)
7. [Forms](#7-forms)
8. [Navigation and the URL](#8-navigation-and-the-url)
9. [Lists With Streams](#9-lists-with-streams)
10. [Real-Time Updates: PubSub and Timers](#10-real-time-updates-pubsub-and-timers)
11. [Slow Work](#11-slow-work)
12. [Components](#12-components)
13. [JavaScript](#13-javascript)
14. [Uploads](#14-uploads)
15. [Security](#15-security)
16. [Connections, Crashes, and Deploys](#16-connections-crashes-and-deploys)
17. [Tests](#17-tests)
18. [Traps for Each Background](#18-traps-for-each-background)
19. [Quick Reference](#19-quick-reference)
20. [Next Steps](#20-next-steps)

## 1. Five Ideas That Change How You Build a Page

1. **The state of a page lives on the server.** Each open page has a LiveView process. The process keeps the state of the page in its **assigns**, a map of values.
2. **The browser sends events, and the server sends changes.** A click goes to the server as an event. The server changes the assigns and sends back only the values that changed. You write no JSON API and no client-side state.
3. **A template has static parts and dynamic parts.** The compiler splits each template when the module compiles. The browser gets the static parts one time. After that, the server sends only the dynamic parts that changed.
4. **A page load renders two times.** The first render is plain HTML over HTTP. The second render happens in a new process on the server, after the browser opens a WebSocket.
5. **A LiveView is a process.** It gets messages from other processes, sets timers, crashes, and starts again. It uses server memory while the page is open.

## 2. One Counter in Four UI Models

The first three blocks are not in the example project. They show the same counter in other UI models.

React keeps the state in the browser:

```jsx
function Counter() {
  const [count, setCount] = useState(0);
  return (
    <>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>Add one</button>
    </>
  );
}
```

Blazor Server keeps the state in a circuit on the server:

```razor
<p>Count: @count</p>
<button @onclick="Increment">Add one</button>

@code {
    private int count = 0;
    private void Increment() => count++;
}
```

Django with HTMX keeps no state between requests. Each click is a new HTTP request, and the view must store the count in the session or the database:

```html
<p id="count">Count: {{ count }}</p>
<button hx-post="/counter/increment" hx-target="#count">Add one</button>
```

LiveView keeps the state in a process on the server. This module is `lib/shop_web/live/counter_live.ex`, and the route is `live "/counter", CounterLive`:

```elixir
defmodule ShopWeb.CounterLive do
  use ShopWeb, :live_view

  @impl true
  def mount(_params, _session, socket) do
    {:ok, assign(socket, count: 0)}
  end

  @impl true
  def handle_event("increment", _params, socket) do
    {:noreply, update(socket, :count, &(&1 + 1))}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <p>Count: {@count}</p>
    <button phx-click="increment">Add one</button>
    """
  end
end
```

### Read the LiveView Code

| You write | What it means |
| --- | --- |
| `use ShopWeb, :live_view` | A macro call. It runs `ShopWeb.live_view/0` in `lib/shop_web.ex`, which returns `use Phoenix.LiveView` and the imports for templates. You can read that code in your own project. |
| `@impl true` | The next function is a callback of a behaviour. The compiler warns if no behaviour of the module has this callback. |
| `def mount(_params, _session, socket)` | A callback that LiveView calls. A name that starts with `_` is an argument that the function does not use. |
| `{:ok, assign(socket, count: 0)}` | A tuple of the atom `:ok` and a new socket. `assign/2` returns a copy of the socket with `count` set to `0`. The old socket does not change. |
| `update(socket, :count, &(&1 + 1))` | Sets `count` from its old value. `&(&1 + 1)` is short for `fn count -> count + 1 end`. |
| `{:noreply, socket}` | The result of an event callback: the new socket, and no reply value for the client. LiveView still sends the changes of the page. |
| `~H"""..."""` | A HEEx template. The sigil `~H` is the macro `sigil_H/2`. It compiles the template when the module compiles. |
| `{@count}` | Puts the assign `count` into the HTML. The compiler turns `@count` into `assigns.count`, and it records that this part of the template reads `count`. The value is HTML-escaped. |
| `phx-click="increment"` | A binding. A click on the button sends the event `"increment"` to the process. |

`use` and `~H` do their work when the code compiles. The [macros tutorial](../elixir-macros/index.md#4-use-inserts-code-at-its-line) shows what `use` inserts. Its [deep dive on syntax that calls a function by its name](../elixir-macros/index.md#syntax-that-calls-a-function-by-its-name) shows that `~H` calls the macro `sigil_H/2`. Section 5 shows what `~H` returns.

### The Four Models

| | React SPA with an API | Django with HTMX | Blazor Server | LiveView |
| --- | --- | --- | --- | --- |
| Where the state lives | the browser | the database or the session | a circuit on the server | a process on the server |
| What a click sends | nothing, or an API call | an HTTP request | a message over SignalR | an event over a WebSocket |
| What comes back | JSON; the browser renders | an HTML fragment | changes to the render tree | the dynamic values that changed |
| Connection | HTTP requests | HTTP requests | a SignalR connection | a WebSocket, or long-poll |
| Server memory for each open page | none | none | the circuit | the LiveView process |
| JavaScript that you write | all of the UI | little | little | little |

Blazor Server is the closest model. Go with templ and HTMX works as Django with HTMX does.

## 3. The Lifecycle of a LiveView

The rest of this section, Section 4 and the model at the top of the page use the stock page, `lib/shop_web/live/stock_live.ex`. It shows the stock of one product. A click sells one, and a message from another process adds stock:

```elixir
defmodule ShopWeb.StockLive do
  use ShopWeb, :live_view

  @topic "stock"

  def restock(quantity) do
    Phoenix.PubSub.broadcast(Shop.PubSub, @topic, {:restocked, quantity})
  end

  @impl true
  def mount(_params, _session, socket) do
    if connected?(socket), do: Phoenix.PubSub.subscribe(Shop.PubSub, @topic)

    {:ok, assign(socket, product: "Green tea", stock: 3, sold: 0)}
  end

  @impl true
  def handle_event("sell", _params, %{assigns: %{stock: stock}} = socket) when stock > 0 do
    {:noreply, socket |> update(:stock, &(&1 - 1)) |> update(:sold, &(&1 + 1))}
  end

  @impl true
  def handle_info({:restocked, quantity}, socket) do
    {:noreply, update(socket, :stock, &(&1 + quantity))}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <h1>{@product}</h1>
    <p>In stock: {@stock}</p>
    <p>Sold: {@sold}</p>
    <button phx-click="sell">Sell one</button>
    """
  end
end
```

| You write | What it means |
| --- | --- |
| `@topic "stock"` | A module attribute: a constant when the module compiles. Each `@topic` below becomes `"stock"`. The [macros tutorial](../elixir-macros/index.md#5-module-attributes-live-only-while-the-module-compiles) shows how. |
| `def restock(quantity)` | A public function. It runs in the process of its caller, not in the LiveView process. Only the broadcast reaches the pages. |
| `if connected?(socket), do: ...` | The one-line form of `if` |
| `%{assigns: %{stock: stock}} = socket` | A pattern in the argument list. It matches the socket, binds `stock` to the value in the assigns, and keeps the whole socket in `socket`. |
| `when stock > 0` | A guard: one more condition on the clause |
| `socket \|> update(:stock, ...) \|> update(:sold, ...)` | The pipe gives the value on the left as the first argument of the call on the right. Each `update/3` returns a new socket. |
| `{:restocked, quantity}` | A tuple. `handle_info/2` selects the message by its shape. |

`handle_event/3` has one clause, with the guard `when stock > 0`. No clause matches a sale when the stock is 0, so that sale crashes the process. Section 16 shows the crash.

### Two Renders

![Three lifelines from left to right: the browser, the process of the HTTP request, and the LiveView process. Step 1: the browser sends GET /stock. The process of the HTTP request runs mount/3 with connected? false and render/1, and sends a full HTML page. Then that process ends, and its assigns go away. Step 2: the browser opens a WebSocket to /live and sends phx_join. The LiveView process runs mount/3 with connected? true, subscribes to the topic stock, runs render/1, and replies with the static parts and the dynamic values. Step 3: a click on Sell one sends an event. handle_event/3 changes stock and sold, and the reply is a diff with only these two values. Step 4: another process calls StockLive.restock(2). handle_info/2 changes stock, and the server pushes a diff with ref null. The LiveView process lives while the page is open.](images/two-renders.svg)

1. The first HTTP request renders the page as normal HTML. Search engines and browsers without JavaScript see this page. The render runs in the process of the HTTP request, and the assigns go away with the response.
2. The JavaScript client opens a WebSocket and joins the page. The server starts a LiveView process and runs `mount/3` again. This process lives as long as the page is open.
3. Events from the browser and messages from other processes go to this process. Each one can change the assigns. After each change, the server sends a diff.

`connected?(socket)` is `false` in the first render and `true` in the second. Start subscriptions and timers only when it is `true`, because only the second process stays alive. A subscription in the first render belongs to a process that stops after the response.

`mount/3` runs two times, so a slow query in `mount/3` also runs two times. A test in the example checks that both renders show the same values. Live navigation (Section 8) skips the HTTP render: the new page joins over the open WebSocket.

<!-- @w-life -->

### Callbacks

| Callback | When it runs | Returns |
| --- | --- | --- |
| `mount(params, session, socket)` | for the HTTP render, and for each join over the WebSocket | `{:ok, socket}`, or `{:ok, socket, options}` |
| `handle_params(params, uri, socket)` | after `mount/3`, and after each `patch` to a new URL | `{:noreply, socket}` |
| `render(assigns)` | after a callback that changed the assigns | a HEEx template |
| `handle_event(name, params, socket)` | for each event from the browser | `{:noreply, socket}`, or `{:reply, map, socket}` |
| `handle_info(message, socket)` | for each message from another process | `{:noreply, socket}` |
| `handle_async(name, result, socket)` | when a task from `start_async/3` ends | `{:noreply, socket}` |

A LiveView also has `handle_call/3` and `handle_cast/2`, the same as a GenServer. If a callback returns a socket with no changed assign, LiveView does not call `render/1` and sends no diff.

| React | Blazor | LiveView |
| --- | --- | --- |
| first render, `useState` initial values | `OnInitializedAsync` | `mount/3` |
| `useEffect` on the URL | `OnParametersSetAsync` | `handle_params/3` |
| `setState`, then a render | `StateHasChanged` | return a new socket; the render happens after the callback |
| an event handler | an `@onclick` method | `handle_event/3` |
| a WebSocket `onmessage` handler | a SignalR handler with `InvokeAsync` | `handle_info/2` |

<details class="deep">
<summary><strong>Deep dive: what the first HTML carries for the join.</strong> The root element, the two signed tokens, and the CSRF check at connect.</summary>

### What the First HTML Carries for the Join

The HTTP render of the stock page has this body. This listing shortens the tokens:

```html
<div id="phx-GO47_-00SemqKAHG" data-phx-main data-phx-session="SFMyNTY.g2gDaAJhBnQ…" data-phx-static="SFMyNTY.g2gDaAJhBnQ…"><h1 phx-r>Green tea</h1>
<p phx-r>In stock: 3</p>
<p phx-r>Sold: 0</p>
<button phx-r phx-click="sell">Sell one</button></div>
```

| Part | What it does |
| --- | --- |
| `id="phx-GO47_-00SemqKAHG"` | The ID of the LiveView. The topic of the join is `lv:` plus this ID. |
| `data-phx-main` | Marks the main LiveView of the page. Live navigation replaces this one. |
| `data-phx-session` | A token that `Phoenix.Token` signs. It holds the LiveView module, the router, the name of the `live_session`, and the session values of the route. The client can read it, but it cannot change it. The server accepts it for 14 days. |
| `data-phx-static` | A second signed token, with the flash and the keys of `assign_new/3`. |
| `phx-r` | The generated `config/config.exs` sets `root_tag_attribute: "phx-r"`. LiveView adds the attribute to each root tag of a template, for colocated CSS. |
| `<meta name="csrf-token">` | In the head of the root layout. The generated `app.js` sends this token when it connects. |

The session that the connected `mount/3` gets is not in the HTML token. It is the cookie session, which Phoenix reads again when the WebSocket connects, merged with the session values of the route. Phoenix gives the cookie session to LiveView only when the `_csrf_token` of the connect matches the session. If it does not match, LiveView refuses the join with the reason `"stale"`, and the client loads the page again over HTTP.

</details>

## 4. What Goes Over the WebSocket

The client opens `ws://localhost:4078/live/websocket?_csrf_token=…&vsn=2.0.0`. The real URL also repeats the params of the join. Each frame is a JSON array:

```text
[join_ref, ref, topic, event, payload]
```

| Field | Contents |
| --- | --- |
| `join_ref` | The ref of the join that this frame belongs to. A frame with an old join ref belongs to a process that is gone. |
| `ref` | A number for each push of the client. The reply of the server has the same ref. A push from the server has `null`. |
| `topic` | `lv:` plus the ID of the root element. Uploads use their own topics. |
| `event` | `phx_join`, `event`, `live_patch`, `phx_reply`, `diff`, `phx_error`, `phx_leave` and others |
| `payload` | The data of the frame |

These frames come from one session on the stock page. The script shortened the tokens to `…`.

### The Join

The first frame is a heartbeat. The client uses it to check the WebSocket. If no answer comes, the client changes to long-poll (Section 16). Then the client joins:

```text
BROWSER [null,"10","phoenix","heartbeat",{}]
BROWSER ["4","4","lv:phx-GO47_X2CeSYC5BGB","phx_join",{"url":"http://localhost:4078/stock","params":{"_csrf_token":"…","_track_static":["http://localhost:4078/assets/css/app.css","http://localhost:4078/assets/js/app.js"],"_mounts":0,"_mount_attempts":0},"session":"…","static":"…","sticky":false}]
SERVER  [null,"10","phoenix","phx_reply",{"status":"ok","response":{}}]
```

The server starts the process, runs `mount/3` and `render/1`, and replies with the full template:

```json
["4","4","lv:phx-GO47_X2CeSYC5BGB","phx_reply",{"status":"ok","response":{
  "liveview_version":"1.2.15",
  "rendered":{
    "0":"Green tea","1":"3","2":"0",
    "p":{"0":["<h1 phx-r>","</h1>\n<p phx-r>In stock: ","</p>\n<p phx-r>Sold: ","</p>\n<button phx-r phx-click=\"sell\">Sell one</button>"]},
    "s":0
  }}}]
```

| Key | Contents |
| --- | --- |
| `"0"`, `"1"`, `"2"` | The dynamic values, in the order of the holes between the static parts |
| `"s"` | The static parts. Here it is a number: the static parts are entry `0` of `"p"`. |
| `"p"` | The static parts of each template, by number. A template that the page uses many times sends its static parts one time. |

The browser joins the static parts and the dynamic values into HTML: `<h1 phx-r>` + `Green tea` + `</h1>\n<p phx-r>In stock: ` + `3`, and so on.

![Three panels. Left: the template of the stock page with three holes, @product, @stock and @sold. When the module compiles, ~H splits it into four static strings and three dynamic parts. Middle: the join reply carries the four static strings in p, s 0 points to them, and the dynamic values are Green tea, 3 and 0. The browser keeps this rendered tree and builds the HTML from it. Right: a click changes stock and sold. The diff holds only 1: 2 and 2: 1. The browser merges the diff into its rendered tree, builds the HTML again, and patches only the two p nodes that changed. Hole 0, the product, is not in the diff.](images/rendered-and-diff.svg)

### An Event and Its Diff

```text
BROWSER ["4","11","lv:phx-GO47_X2CeSYC5BGB","event",{"type":"click","event":"sell","value":{"value":""}}]
SERVER  ["4","11","lv:phx-GO47_X2CeSYC5BGB","phx_reply",{"status":"ok","response":{"diff":{"1":"2","2":"1"}}}]
```

The reply holds two values: the stock for hole `"1"` and the sold count for hole `"2"`. The product in hole `"0"` did not change, so the diff does not hold it. The server sent no HTML. The browser merges the diff into the rendered tree that it keeps, and it updates only the DOM nodes that changed.

The params of the click are `{"value": ""}`, not `{}`. Section 6 explains why.

### A Change That the Server Starts

`ShopWeb.StockLive.restock(2)` in another process broadcasts a message. The process of the page gets it in `handle_info/2`, and the server pushes a diff with no event from the browser. The `ref` is `null`, because no push of the client asked for it:

```text
SERVER  ["4",null,"lv:phx-GO47_X2CeSYC5BGB","diff",{"1":"4"}]
```

Only the stock changed, so the diff holds only hole `"1"`.

<!-- @d-wire -->

| | React with a JSON API | HTMX | Blazor Server | LiveView |
| --- | --- | --- | --- | --- |
| What one update sends | JSON data | an HTML fragment | binary render-tree changes | the dynamic values that changed |
| Who knows what changed | the browser, after a virtual DOM diff | nobody; the fragment replaces the target | the server, after a render-tree diff | the compiler and the server, from the template holes |

<details class="deep">
<summary><strong>Deep dive: the rendered tree.</strong> Nested templates, fingerprints, components, comprehensions and streams in the frames.</summary>

### The Rendered Tree

A template can hold other templates: a function component, an `if` with HTML in it, or a `:for` comprehension. Each one is a nested map in the rendered tree, with its own `"s"` and its own numbered holes. These keys appear in the frames:

| Key | Contents |
| --- | --- |
| `"s"` | The static parts: a list of strings, or a number that points into `"p"` or to another component |
| `"p"` | The shared static parts, at the top of a frame |
| `"r"` | Inside a template: `1` when the template has exactly one root tag. At the top of a diff: the map of `{:reply, map, socket}` |
| `"c"` | The LiveComponents, by component ID (Section 12) |
| `"k"`, `"kc"` | The entries of a comprehension, by position, and their count |
| `"stream"` | The operations of a stream (Section 9) |
| `"e"` | The events from `push_event/3` |
| `"t"` | A new page title, from the assign `page_title` |

Each compiled template has a **fingerprint**, a number that the compiler derives from the code and the static parts of the template. The process keeps the fingerprints of the last render. When a hole renders the same template again, the fingerprints are equal, and the diff holds only the dynamic values that changed. A hole can also render a different template, for example the other branch of an `if`. Then the fingerprint is new, and the diff holds the new static parts and all the dynamic values.

The rating page of Section 12 shows the reuse of static parts. Its two components share one template. The join reply sends the static parts with the first component, and the second component has `"s":1`: the static parts of component 1.

`~H` builds this tree when the module compiles. The [macros tutorial](../elixir-macros/index.md#3-a-macro-turns-code-into-other-code) explains how a macro turns code into other code. Section 5 shows the struct that the compiled template returns.

</details>

## 5. Assigns and Change Tracking

### Functions for Assigns

| Function | What it does |
| --- | --- |
| `assign(socket, count: 0)` | Sets one or more keys |
| `assign(socket, :count, 0)` | Sets one key |
| `update(socket, :count, &(&1 + 1))` | Sets a key from its old value |
| `assign_new(socket, :user, fn -> load_user() end)` | Sets a key only if it is not set yet |
| `socket.assigns.count` | Reads a key in a callback |
| `@count` | Reads a key in a template. A key that does not exist raises `KeyError`. |

`assign/3` with a value that is equal to the old value changes nothing. The key does not count as changed, and no diff goes out for it.

### How Change Tracking Works

The socket keeps a map of the keys that changed since the last render, in `assigns.__changed__`. When the module compiles, `~H` records which assigns each hole of the template reads. When it renders, a hole that reads only unchanged assigns does not run, and its value does not go over the WebSocket.

React renders the component again and compares two virtual DOM trees in the browser. LiveView knows the holes when the code compiles, so it skips the work for the holes that did not change.

`test/support/tracking_examples.ex` has a template with seven holes, and `test/shop_web/change_tracking_test.exs` checks which holes render for each changed assign:

```elixir
def price_tag(assigns) do
  ~H"""
  <h1>{@product}</h1>
  <p>In stock: {@stock}</p>
  <p>Value: {@stock * @price}</p>
  <p>Price: {format_price(@price)}</p>
  <p>Label: {label(assigns)}</p>
  <.badge stock={@stock} />
  <.badge {assigns} />
  """
end
```

| Hole | Renders again when |
| --- | --- |
| `{@product}` | `product` changes |
| `{@stock}` | `stock` changes |
| `{@stock * @price}` | `stock` or `price` changes |
| `{format_price(@price)}` | `price` changes. A function call with assigns as arguments keeps the tracking. |
| `{label(assigns)}` | any assign changes. The compiler cannot see which keys the function reads. |
| `<.badge stock={@stock} />` | `stock` changes |
| `<.badge {assigns} />` | any assign changes. The component gets all assigns. |

<!-- @w-track -->

These patterns turn the tracking off for a part of the template, so that part renders again on each change:

| Pattern | Problem | Better |
| --- | --- | --- |
| `<.badge {assigns} />`, or `<.child data={assigns} />` | passes all assigns; any change reaches the component | pass only the keys that the component needs |
| `<% value = @stock * @price %>` and then `{value}` | a variable in the template hides which assigns it reads | compute the value in the callback and assign it |
| `{label(assigns)}`, a helper that takes `assigns` | the compiler cannot see which keys it reads | give the function the values that it needs |

The compiler warns when a template reads a variable from outside the template, for example `result = assigns.a + assigns.b` before `~H"{result}"`. The warning says "Using variables in HEEx templates are discouraged as they disable change tracking."

<details class="deep">
<summary><strong>Deep dive: what <code>~H</code> returns.</strong> The <code>%Phoenix.LiveView.Rendered{}</code> struct, and a hole that returns <code>nil</code>.</summary>

### What ~H Returns

A call of `price_tag/1` does not return HTML. It returns a `%Phoenix.LiveView.Rendered{}` struct:

| Field | Contents |
| --- | --- |
| `static` | The list of static strings, fixed when the module compiles |
| `dynamic` | A function that takes `track_changes?` and returns the list of dynamic values |
| `fingerprint` | The number that identifies this template (Section 4) |

The test calls the `dynamic` function with change tracking on, and with `__changed__: %{stock: true}`:

```elixir
test "a change of @stock renders only the holes that read @stock, or all of assigns" do
  assert render_holes(&TrackingExamples.price_tag/1, [:stock]) ==
           [nil, "2", "6", nil, "Green tea (2)", :component, :component]
end
```

`nil` means "this hole did not change". The diff engine leaves each `nil` out of the diff. `"6"` is `@stock * @price` with a stock of 2 and a price of 3. `:component` is the helper of the test for a nested `Rendered` struct.

A hole that renders again goes into the diff, also when its value is the same as before. `{label(assigns)}` renders `"Green tea (2)"` after a change of `price`, and the diff holds that unchanged string.

</details>

## 6. Events and Bindings

A **binding** is an HTML attribute that sends an event, or that changes how LiveView handles an element:

| Binding | Sends an event when |
| --- | --- |
| `phx-click="name"` | the user clicks |
| `phx-change="name"` | an input of the form changes |
| `phx-submit="name"` | the user submits the form |
| `phx-blur`, `phx-focus` | an element loses or gets focus |
| `phx-keydown`, `phx-keyup` | the user presses a key on the element |
| `phx-window-keydown`, `phx-window-keyup` | the user presses a key anywhere on the page |
| `phx-click-away` | the user clicks outside the element |

| Modifier | What it does |
| --- | --- |
| `phx-value-id="42"` | Adds `"id" => "42"` to the params of the event |
| `phx-debounce="300"` | Waits until 300 ms pass with no change. `"blur"` waits until the field loses focus. |
| `phx-throttle="1000"` | Sends at most one event each second |
| `phx-disable-with="Saving..."` | Disables the button and changes its text until the reply arrives |
| `phx-target={@myself}` | Sends the event to a LiveComponent, not to the LiveView (Section 12) |

### The Params of an Event

The client builds the params of a click from the element. It adds each `phx-value-*` attribute, and then the `value` property of the element. A `<button>` without a `value` attribute has the value `""`. Therefore the delete button of the supplier list sends both keys:

```html
<button phx-click="delete" phx-value-id="1">Delete</button>
```

```text
BROWSER ["4","12","lv:phx-GO47ef4ih_kgXQGH","event",{"type":"click","event":"delete","value":{"id":"1","value":""}}]
```

`handle_event("delete", %{"id" => id}, socket)` matches, because a map pattern matches a map with more keys. The params have string keys and string values: `"1"`, not `1`. They come from the browser, so check them as you check any HTTP input (Section 15).

<!-- @w-params -->

While the server works on an event, LiveView adds a CSS class to the element, such as `phx-click-loading` or `phx-submit-loading`. The class goes away when the reply arrives. Use it to show that the page waits.

`{:reply, map, socket}` sends a map back with the reply. A hook reads it in the callback of `this.pushEvent` (Section 13). A `phx-click` binding ignores it.

## 7. Forms

```elixir
defmodule ShopWeb.SupplierFormLive do
  use ShopWeb, :live_view

  alias Shop.Inventory
  alias Shop.Inventory.Supplier

  @impl true
  def mount(_params, _session, socket) do
    {:ok, assign(socket, form: to_form(Inventory.change_supplier(%Supplier{})))}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash}>
      <.form for={@form} id="supplier-form" phx-change="validate" phx-submit="save">
        <.input field={@form[:name]} label="Name" phx-debounce="300" />
        <.input field={@form[:email]} type="email" label="Email" phx-debounce="blur" />
        <.button phx-disable-with="Saving...">Save</.button>
      </.form>
    </Layouts.app>
    """
  end

  @impl true
  def handle_event("validate", %{"supplier" => params}, socket) do
    changeset = Inventory.change_supplier(%Supplier{}, params)
    {:noreply, assign(socket, form: to_form(changeset, action: :validate))}
  end

  def handle_event("save", %{"supplier" => params}, socket) do
    case Inventory.create_supplier(socket.assigns.current_user_id, params) do
      {:ok, _supplier} ->
        {:noreply,
         socket
         |> put_flash(:info, "Supplier created.")
         |> push_navigate(to: ~p"/suppliers")}

      {:error, changeset} ->
        {:noreply, assign(socket, form: to_form(changeset))}
    end
  end
end
```

- `to_form/2` turns an Ecto changeset into a form. `@form[:name]` is one field, with its value and its errors.
- `phx-change="validate"` sends the form on each change. The server validates with the same changeset that the save uses, so the browser and the server cannot disagree about the rules.
- `action: :validate` tells the form to show the errors. A new, empty form has no action and shows none.
- `phx-debounce` limits the events. Without it, each key press is a round trip. `"blur"` sends the email only when the user leaves the field.
- The form needs an `id`. Without one, LiveView cannot send the form again after a reconnect (Section 16), and LiveView 1.2 warns about it in tests.

### What a Change Sends

The user typed "A" into the name field. The client sent the whole form, as a URL-encoded string:

```text
BROWSER ["4","11","lv:phx-GO47feLKsU2eeARH","event",{"type":"form","event":"validate","value":"supplier%5Bname%5D=A&supplier%5B_unused_email%5D=&supplier%5Bemail%5D=","meta":{"_target":"supplier[name]"},"uploads":{}}]
```

The server decodes the string with `Plug.Conn.Query.decode/1`. In `iex`:

```elixir
Plug.Conn.Query.decode("supplier%5Bname%5D=A&supplier%5B_unused_email%5D=&supplier%5Bemail%5D=")
#=> %{"supplier" => %{"_unused_email" => "", "email" => "", "name" => "A"}}
```

LiveView then adds `"_target" => ["supplier", "name"]` from `meta`, and `handle_event/3` gets the map.

- `_target` names the input that changed.
- `_unused_email` says that the user did not use the email field yet. An input counts as used after it sends a change, or after a submit of the form.
- The generated `<.input>` calls `Phoenix.Component.used_input?/1`, and shows the errors of a field only after the user used that field. A user who clears "Name" sees "can't be blank" under "Name", but not under "Email".

<!-- @w-form -->

The submit sends the `save` event. On success, `push_navigate/2` sends the browser to the list with a flash message. Section 8 shows the frames of that navigation.

| | Django | React | Blazor | LiveView |
| --- | --- | --- | --- | --- |
| Validation rules | the form class | duplicated: client code and the API | DataAnnotations on the model | the changeset |
| Errors while the user types | none, or JavaScript | client code | `EditForm` with a validator | `phx-change` and the changeset |
| Errors after submit | the form renders again | the API returns errors | `EditForm` | the changeset from the context |

## 8. Navigation and the URL

### Three Kinds of Navigation

| Link or function | What happens | Use it for |
| --- | --- | --- |
| `<.link patch={...}>`, `push_patch/2` | the same LiveView process stays; `handle_params/3` runs with the new URL | a change of filter, sort, page or tab |
| `<.link navigate={...}>`, `push_navigate/2` | the process stops, and a new LiveView process joins on the same WebSocket; no HTTP request | another LiveView in the same `live_session` |
| `<.link href={...}>`, `redirect/2` | a full page load over HTTP | a controller page, or a LiveView in another `live_session` |

![Three rows. Patch: the browser sends live_patch over the open WebSocket, the same process runs handle_params/3 and render/1, and the other assigns stay. Navigate: the browser sends phx_leave and a new phx_join with redirect over the same WebSocket. The old process stops, and a new process runs the on_mount hooks, mount/3 and handle_params/3. There is no HTTP request. Href: the browser loads the page over HTTP and the WebSocket closes. The process of the HTTP request renders the page, then a new WebSocket joins and a new process runs mount/3 again.](images/navigation.svg)

A `navigate` across two `live_session` blocks becomes a full page load. LiveView refuses the join, logs "navigate event to ... failed because you are redirecting across live_sessions", and the client loads the page over HTTP. The `on_mount` hooks of the new `live_session` then run with a new HTTP request.

### The URL Holds the State That Must Survive

Put state that a user can bookmark or reload into the URL, and read it in `handle_params/3`:

```elixir
defmodule ShopWeb.SupplierListLive do
  use ShopWeb, :live_view

  alias Shop.Inventory

  @impl true
  def mount(_params, _session, socket) do
    if connected?(socket), do: Inventory.subscribe(socket.assigns.current_user_id)

    {:ok, socket}
  end

  @impl true
  def handle_params(params, _uri, socket) do
    sort = if params["sort"] == "email", do: :email, else: :name
    suppliers = Inventory.list_suppliers(socket.assigns.current_user_id, sort)

    {:noreply,
     socket
     |> assign(:sort, sort)
     |> stream(:suppliers, suppliers, reset: true)}
  end

  @impl true
  def handle_event("delete", %{"id" => id}, socket) do
    user_id = socket.assigns.current_user_id
    supplier = Inventory.get_supplier!(user_id, id)
    {:ok, _} = Inventory.delete_supplier(user_id, supplier)

    {:noreply, stream_delete(socket, :suppliers, supplier)}
  end

  @impl true
  def handle_info({:created, supplier}, socket) do
    {:noreply, stream_insert(socket, :suppliers, supplier)}
  end

  def handle_info({:deleted, supplier}, socket) do
    {:noreply, stream_delete(socket, :suppliers, supplier)}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash}>
      <nav class="flex gap-4">
        <.link patch={~p"/suppliers?sort=name"} class={@sort == :name && "font-bold"}>By name</.link>
        <.link patch={~p"/suppliers?sort=email"} class={@sort == :email && "font-bold"}>By email</.link>
        <.link navigate={~p"/suppliers/new"}>New supplier</.link>
      </nav>
      <ul id="suppliers" phx-update="stream">
        <li :for={{dom_id, supplier} <- @streams.suppliers} id={dom_id}>
          {supplier.name} ({supplier.email})
          <button phx-click="delete" phx-value-id={supplier.id}>Delete</button>
        </li>
      </ul>
    </Layouts.app>
    """
  end
end
```

A click on "By email" changes the URL to `/suppliers?sort=email` and calls `handle_params/3`. The process and its other assigns stay: a test checks that `view.pid` is the same before and after the click. A reload of the page gives the same sort, because the sort comes from the URL. `current_user_id` comes from the `on_mount` hook of Section 15.

- `handle_params/3` gets the params from the browser. Check them: here any value other than `"email"` sorts by name.
- A `patch` to a LiveView without `handle_params/3` raises an error in LiveView 1.2.

| | React Router | HTMX | Blazor | LiveView |
| --- | --- | --- | --- | --- |
| Change the URL, keep the page | `navigate`, `useSearchParams` | `hx-push-url` | `NavigationManager.NavigateTo` | `patch` |
| Read the URL | `useParams`, `useSearchParams` | the request | `[SupplyParameterFromQuery]` | `handle_params/3` |

### The Frames of a Patch and of a Navigate

The click on "By email" sent one `live_patch` frame. The same process replied with a diff, shortened here:

```text
BROWSER ["4","11","lv:phx-GO47ef4ih_kgXQGH","live_patch",{"url":"http://localhost:4078/suppliers?sort=email"}]
SERVER  ["4","11","lv:phx-GO47ef4ih_kgXQGH","phx_reply",{"status":"ok","response":{"diff":{…}}}]
```

After the save, `push_navigate/2` gave a `live_redirect` reply. The client left the topic and joined it again with `"redirect"` in place of `"url"`. The flash travels as a signed token:

```text
SERVER  ["4","16","lv:phx-GO47feLKsU2eeARH","phx_reply",{"status":"ok","response":{"live_redirect":{"flash":"…","kind":"push","to":"/suppliers"}}}]
BROWSER ["4","17","lv:phx-GO47feLKsU2eeARH","phx_leave",{}]
BROWSER ["20","20","lv:phx-GO47feLKsU2eeARH","phx_join",{"redirect":"http://localhost:4078/suppliers","params":{…,"_live_referer":"http://localhost:4078/suppliers/new"},"session":"…","static":"…","flash":"…","sticky":false}]
SERVER  ["4","4","lv:phx-GO47feLKsU2eeARH","phx_close",{}]
SERVER  ["20","20","lv:phx-GO47feLKsU2eeARH","phx_reply",{"status":"ok","response":{"container":["div",{}],"liveview_version":"1.2.15","rendered":{…}}}]
```

<!-- @w-nav -->

## 9. Lists With Streams

A normal assign keeps a list in server memory as long as the page is open. A **stream** sends the items to the browser, and then the process forgets them. The browser keeps the items in the DOM.

- `stream(socket, :suppliers, list)` adds items. `reset: true` replaces all items.
- `stream_insert/3` adds or updates one item, and `stream_delete/3` removes one item. Options such as `at: 0` and `limit: -50` set the position and the maximum number of items in the DOM.
- The container needs `phx-update="stream"` and an `id`. Each item needs the `id` that the stream gives.

This is the list in the DOM after the join, as the recorder printed it:

```html
<ul phx-r="" id="suppliers" phx-update="stream"> <li id="suppliers-2" data-phx-stream="0"> Alpha (z@example.com) <button phx-click="delete" phx-value-id="2">Delete</button> </li><li id="suppliers-1" data-phx-stream="0"> Beta (a@example.com) <button phx-click="delete" phx-value-id="1">Delete</button> </li></ul>
```

The DOM ID is the name of the stream plus the `id` of the item: `suppliers-2`. The frames carry the operations of the stream under the key `"stream"`: the stream ref, the inserts, the deletes, and a reset flag. Each insert is `[dom_id, at, limit, update_only]`:

```text
SERVER  ["4",null,"lv:phx-GO47ef4ih_kgXQGH","diff",{"0":{"0":{"3":{"stream":["0",[["suppliers-3",-1,null,false]],[]],"k":{"0":{"0":" id=\"suppliers-3\"","1":"Gamma","2":"g@example.com","3":" phx-value-id=\"3\""},"kc":1}}}}}]
SERVER  ["4","12","lv:phx-GO47ef4ih_kgXQGH","phx_reply",{"status":"ok","response":{"diff":{"0":{"0":{"3":{"stream":["0",[],["suppliers-1"]],"k":{"kc":0}}}}}}}]
```

The first frame inserts Gamma at the end (`-1`). The second deletes `suppliers-1`. The patch of Section 8 sent all three items again with the reset flag `true`.

A test mounts two pages with 1,000 suppliers each, one with a stream and one with an assign. It measures the memory of each LiveView process after a garbage collection:

| Suppliers | Stream | Assign |
| --- | --- | --- |
| 0 | 6,032 bytes | 4,048 bytes |
| 10 | 5,920 bytes | 13,824 bytes |
| 100 | 5,920 bytes | 88,704 bytes |
| 1,000 | 5,920 bytes | 973,328 bytes |
| 10,000 | 5,920 bytes | 9,597,496 bytes |

The process of the counter page uses 4,160 bytes, and the process of the stock page 4,096 bytes. Multiply by the number of open pages to plan the memory of a server. For any list that grows, use a stream.

<!-- @w-stream -->

The cost of a stream: the server cannot read the items again. `@streams.suppliers` holds only the operations for the next render. To sort or filter, read the data again and send it with `reset: true`, as `handle_params/3` does.

## 10. Real-Time Updates: PubSub and Timers

```elixir
defmodule ShopWeb.AnnouncementLive do
  use ShopWeb, :live_view

  @topic "announcements"

  def announce(text) do
    Phoenix.PubSub.broadcast(Shop.PubSub, @topic, {:announcement, text})
  end

  @impl true
  def mount(_params, _session, socket) do
    if connected?(socket) do
      Phoenix.PubSub.subscribe(Shop.PubSub, @topic)
      :timer.send_interval(1000, :tick)
    end

    {:ok, assign(socket, latest: "No news yet.", now: DateTime.utc_now(:second))}
  end

  @impl true
  def handle_info({:announcement, text}, socket) do
    {:noreply, assign(socket, latest: text)}
  end

  def handle_info(:tick, socket) do
    {:noreply, assign(socket, now: DateTime.utc_now(:second))}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <p id="latest">{@latest}</p>
    <p id="clock">Server time: {@now}</p>
    """
  end
end
```

The server pushes a diff for each tick, and one for the announcement:

```text
SERVER  ["4",null,"lv:phx-GO47dfVNyO7mAABH","diff",{"1":"2026-12-05T02:44:41Z"}]
SERVER  ["4",null,"lv:phx-GO47dfVNyO7mAABH","diff",{"1":"2026-12-05T02:44:42Z"}]
SERVER  ["4",null,"lv:phx-GO47dfVNyO7mAABH","diff",{"0":"Sale starts at 9"}]
```

- `ShopWeb.AnnouncementLive.announce("Sale starts at 9")` updates every open announcements page. A test opens two pages and checks both.
- When the BEAM nodes form a cluster, the broadcast reaches the pages on every node. The default adapter of `Phoenix.PubSub` uses the `:pg` module of Erlang and needs no Redis.
- `:timer.send_interval/2` sends `:tick` to the process each second. Erlang links the timer to the process, so the timer stops when the process stops.
- `handle_info/2` is the same callback as in a GenServer. A message that no clause matches crashes the process.

### The Context Owns the Broadcast

The supplier list does not broadcast. The context `Shop.Inventory` broadcasts after each change, so every caller of the context updates the open pages:

```elixir
def create_supplier(user_id, attrs) do
  changeset = Supplier.changeset(%Supplier{user_id: user_id}, attrs)

  with {:ok, supplier} <- Repo.insert(changeset) do
    broadcast(user_id, {:created, supplier})
    {:ok, supplier}
  end
end
```

The topic is `"user:#{user_id}:suppliers"`, so a page gets only the changes of its own user. `SupplierListLive` subscribes in the connected `mount/3` and inserts the new supplier into its stream in `handle_info/2` (Section 8). The page that deletes a supplier also gets its own `{:deleted, supplier}` message. The second `stream_delete/3` sends a second, harmless delete frame.

The list page that `mix phx.gen.live` writes in Phoenix 1.8 has one `handle_info/2` clause for `:created`, `:updated` and `:deleted`. It reads the whole list again and sends it with `reset: true`. The example inserts or deletes one item, so a change sends one item, not the whole list.

<!-- @d-pubsub -->

| | React | ASP.NET Core | Go | LiveView |
| --- | --- | --- | --- | --- |
| Server code for a push | a WebSocket endpoint or SSE | a SignalR hub | a WebSocket handler and a hub | `Phoenix.PubSub.broadcast/3` |
| Client code for a push | a WebSocket handler that updates state | a SignalR client handler | JavaScript | none |
| Many servers | a broker such as Redis | a Redis backplane or Azure SignalR Service | a broker | built in, when the BEAM nodes form a cluster |

## 11. Slow Work

A process handles one message at a time. A slow call in a callback blocks the process of that page. Clicks, PubSub messages and timer ticks wait in its mailbox until the call returns. Run slow work in a task:

```elixir
defmodule ShopWeb.StatsLive do
  use ShopWeb, :live_view

  alias Shop.Inventory

  @impl true
  def mount(_params, _session, socket) do
    user_id = socket.assigns.current_user_id

    {:ok,
     assign_async(socket, :supplier_count, fn ->
       {:ok, %{supplier_count: Inventory.count_suppliers(user_id)}}
     end)}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <.async_result :let={count} assign={@supplier_count}>
      <:loading>Counting suppliers...</:loading>
      <:failed :let={_failure}>The count failed.</:failed>
      {count} suppliers
    </.async_result>
    """
  end
end
```

<!-- @w-mailbox -->

- `assign_async/3` sets the assign to a `%Phoenix.LiveView.AsyncResult{}` with `loading` set, runs the function in a task, and sets the result when the task ends.
- In the HTTP render, `assign_async/3` starts no task. The HTML shows the `:loading` slot. The join reply shows it too, and then a pushed diff brings the count. The `:loading` slot and the result are different templates, so the diff carries new static parts in `"p"`:

```text
SERVER  ["4",null,"lv:phx-GO47eqv0lpFC0xDB","diff",{"0":{"0":{"0":"2","s":0},"s":1},"p":{"0":["\n  "," suppliers\n"],"1":["",""]}}]
```

- If the function raises an error or returns `{:error, reason}`, the page shows the `:failed` slot. The process of the page does not crash.
- LiveView links the task to the process of the page. If the page closes, the task stops.
- Read the values that the task needs before the function, as `user_id` above. `assign_async/3` is a macro, and it warns when the function reads `socket`: the closure copies the whole socket into the task.
- `start_async/3` and `handle_async/3` give you full control of the result, for example for work that the user starts with a button. `stream_async/3` fills a stream from a task.

## 12. Components

| Kind | State | Process | Events | Use it for |
| --- | --- | --- | --- | --- |
| Function component | none | none; it is a function | none of its own | most UI: buttons, inputs, tables, cards |
| LiveComponent | its own assigns | the process of its LiveView | `phx-target={@myself}` | a part of a page with its own state and events |
| Nested LiveView (`live_render/3`) | its own assigns | its own process | its own | a part that must crash or live separately |

### A LiveComponent

```elixir
defmodule ShopWeb.RatingComponent do
  use ShopWeb, :live_component

  @impl true
  def mount(socket), do: {:ok, assign(socket, stars: 0)}

  @impl true
  def render(assigns) do
    ~H"""
    <div id={@id}>
      <span>{@label}: {@stars} stars</span>
      <button phx-click="rate" phx-target={@myself}>Add a star</button>
    </div>
    """
  end

  @impl true
  def handle_event("rate", _params, socket) do
    {:noreply, update(socket, :stars, &min(&1 + 1, 5))}
  end
end
```

```elixir
defmodule ShopWeb.RatingLive do
  use ShopWeb, :live_view

  @impl true
  def render(assigns) do
    ~H"""
    <.live_component module={ShopWeb.RatingComponent} id="speed" label="Speed" />
    <.live_component module={ShopWeb.RatingComponent} id="price" label="Price" />
    """
  end
end
```

- Each component needs a unique `id`. Two clicks on "Speed" give "Speed: 2 stars" and leave "Price: 0 stars".
- `phx-target={@myself}` sends the event to this component. LiveView renders `@myself` as the component ID: `phx-target="1"`. Without `phx-target`, the event goes to the LiveView. `RatingLive` has no `handle_event/3`, so a test that sends `"rate"` to the LiveView gets an `:undef` crash.
- The event frame carries the component ID, and the diff holds only the changed hole of that component, under `"c"`:

```text
BROWSER ["4","11","lv:phx-GO47du8Y3Hau8ADH","event",{"type":"click","event":"rate","value":{"value":""},"cid":1}]
SERVER  ["4","11","lv:phx-GO47du8Y3Hau8ADH","phx_reply",{"status":"ok","response":{"diff":{"c":{"1":{"2":"1"}}}}}]
```

![The process of RatingLive holds the assigns of the LiveView and the state of two components: cid 1 for speed with stars 0, and cid 2 for price with stars 0. A click with phx-target 1 sends an event with cid 1, and it goes to handle_event/3 of RatingComponent for cid 1, inside the same process. A click on a button without phx-target sends no cid, so the event goes to RatingLive, which has no handle_event/3, so the process crashes with undef. A crash in any callback in the process stops the whole page, and the client joins again. A nested LiveView from live_render/3 is a separate process with its own mailbox and its own crash.](images/component-process.svg)

A LiveComponent runs inside the process of its LiveView. A slow event in a component blocks the full page, and a crash in a component crashes the full page. A LiveComponent has no `handle_info/2`: messages go to the LiveView. The LiveView calls `send_update/3` to give new assigns to a component.

React components and Blazor components each have their own state, as LiveComponents do. But most LiveView code uses function components. Add state to a component only when one part of the UI needs many assigns of its own.

## 13. JavaScript

### JS Commands Run in the Browser

A change that only the browser needs, such as show or hide, needs no round trip. `Phoenix.LiveView.JS` builds a command that the client runs. This template is in `lib/shop_web/live/shipment_live.ex`:

```heex
<button id="toggle" phx-click={JS.toggle(to: "#details")}>Details</button>
<div id="details" class="hidden">Shipped from Sydney.</div>
```

The command is JSON in the attribute:

```html
<button phx-r id="toggle" phx-click="[[&quot;toggle&quot;,{&quot;to&quot;:&quot;#details&quot;}]]">Details</button>
```

A click on the button sent no frame. The client set `style="display: block;"` on `#details`. When the server patches the page later, LiveView keeps the changes from JS commands.

Other commands: `JS.show`, `JS.hide`, `JS.add_class`, `JS.remove_class`, `JS.toggle_class`, `JS.set_attribute`, `JS.transition`, `JS.dispatch`, `JS.focus`, `JS.navigate`, `JS.patch` and `JS.push`. Join them with `|>`: `JS.push("delete") |> JS.hide(to: "#row-7")` sends an event and hides the row at once. In LiveView 1.2, a `%JS{}` is also JSON-encodable, so `push_event/3` can send a command to a hook.

<!-- @w-js -->

### Hooks

A hook connects your JavaScript to an element. LiveView can keep the hook in the same file as the template:

```heex
<time id="shipped-at" phx-hook=".LocalTime" datetime={@shipped_at}>{@shipped_at}</time>
<script :type={Phoenix.LiveView.ColocatedHook} name=".LocalTime">
  export default {
    mounted() { this.format() },
    updated() { this.format() },
    format() {
      this.el.textContent = new Date(this.el.getAttribute("datetime")).toLocaleString()
    }
  }
</script>
```

The server does not know the time zone of the browser. The hook formats the UTC time from the server in the time zone of the browser.

- When the module compiles, LiveView writes the script to a file in `_build/dev/phoenix-colocated/shop/`. The `:phoenix_live_view` compiler in `mix.exs` writes the `index.js` of that folder. The generated `app.js` imports the hooks from `"phoenix-colocated/shop"`, and esbuild bundles them.
- The name starts with a dot, so it is local to this module. The HTML gets the full name: `phx-hook="ShopWeb.ShipmentLive.LocalTime"`.
- A hook element needs a unique `id`.
- A hook has the callbacks `mounted`, `beforeUpdate`, `updated`, `destroyed`, `disconnected` and `reconnected`.
- In a hook, `this.pushEvent("name", payload)` sends an event to the server. `this.handleEvent("name", fun)` gets the events that the server sends with `push_event/3`.
- A patch from the server can undo a change that your JavaScript made to the DOM. Here `updated()` formats the time again after each patch. For an element that only your JavaScript changes, set `phx-update="ignore"` and an `id`.

## 14. Uploads

```elixir
defmodule ShopWeb.LogoUploadLive do
  use ShopWeb, :live_view

  @impl true
  def mount(_params, _session, socket) do
    {:ok,
     socket
     |> assign(:uploaded, [])
     |> allow_upload(:logo, accept: ~w(.png .jpg), max_entries: 1, max_file_size: 2_000_000)}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <form id="logo-form" phx-change="validate" phx-submit="save">
      <.live_file_input upload={@uploads.logo} />
      <div :for={entry <- @uploads.logo.entries}>
        <p>{entry.client_name}: {entry.progress}%</p>
        <p :for={error <- upload_errors(@uploads.logo, entry)}>{error_text(error)}</p>
      </div>
      <p :for={error <- upload_errors(@uploads.logo)}>{error_text(error)}</p>
      <button type="submit">Upload</button>
    </form>
    <p :for={name <- @uploaded}>Saved {name}</p>
    """
  end

  @impl true
  def handle_event("validate", _params, socket), do: {:noreply, socket}

  def handle_event("save", _params, socket) do
    names =
      consume_uploaded_entries(socket, :logo, fn %{path: path}, entry ->
        dest = Path.join([System.tmp_dir!(), "shop_uploads", Path.basename(path)])
        File.mkdir_p!(Path.dirname(dest))
        File.cp!(path, dest)
        {:ok, entry.client_name}
      end)

    {:noreply, update(socket, :uploaded, &(&1 ++ names))}
  end

  defp error_text(:too_large), do: "The file is larger than 2 MB."
  defp error_text(:too_many_files), do: "Select one file."
  defp error_text(:not_accepted), do: "Select a PNG or JPG file."
end
```

- `allow_upload/3` checks the type, the number and the size of the files before the upload starts. The client sends the selected files with the `phx-change` event of the form, so the form needs `phx-change`, also when the handler does nothing.
- Errors come at two levels. `upload_errors(@uploads.logo, entry)` holds the errors of one file, such as `:not_accepted` and `:too_large`. `upload_errors(@uploads.logo)` holds the errors of the whole upload, such as `:too_many_files`. A template that shows only the second list does not show a file of the wrong type.
- The browser sends the file in chunks of 64,000 bytes over the WebSocket, on a separate topic for the upload. `entry.progress` updates the page while the file arrives, with no extra code.
- `consume_uploaded_entries/3` gives each file as a temporary path. Copy the file inside the function. The temporary file belongs to the process of the upload, and it goes away when the upload ends.
- For large files, upload the file from the browser directly to S3 with the `:external` option. The server only signs the request.

## 15. Security

### Check Every Event

The browser can send any event name with any params. A button that does not exist on the page can still send its event. This test sends a `delete` event for a supplier that belongs to another user:

```elixir
@tag :capture_log
test "a forged event for the supplier of another user crashes the process and changes nothing",
     %{conn: conn} do
  other = supplier_fixture(2, name: "Other")
  {:ok, view, _html} = live(conn, ~p"/suppliers")
  Process.flag(:trap_exit, true)

  {reason, _call} = catch_exit(render_hook(view, "delete", %{"id" => other.id}))

  assert {%Ecto.NoResultsError{}, _stack} = reason

  assert Repo.get(Supplier, other.id)
end
```

The handler of Section 8 loads the supplier with the user of the page:

```elixir
def get_supplier!(user_id, id) do
  Repo.get_by!(Supplier, id: id, user_id: user_id)
end
```

`get_supplier!/2` found no supplier with this ID for user 1, and raised `Ecto.NoResultsError`. The LiveView process crashed, and the supplier stayed in the database. The client joins again and gets a fresh page. Treat each `handle_event/3` as a public API endpoint: check the permission in the context, with the user or the scope of the page. The generators of Phoenix 1.8 pass a `%Scope{}` to each function of the context for this reason.

### Check the User on Every Mount

The supplier pages are in a `live_session` with an `on_mount` hook:

```elixir
live_session :user, on_mount: {ShopWeb.UserAuth, :require_user} do
  live "/suppliers", SupplierListLive
  live "/suppliers/new", SupplierFormLive
  live "/stats", StatsLive
end
```

```elixir
defmodule ShopWeb.UserAuth do
  use ShopWeb, :verified_routes

  def on_mount(:require_user, _params, session, socket) do
    case session["user_id"] do
      nil -> {:halt, Phoenix.LiveView.redirect(socket, to: ~p"/")}
      user_id -> {:cont, Phoenix.Component.assign(socket, :current_user_id, user_id)}
    end
  end
end
```

- The hook runs before each `mount/3`: for the HTTP render, for each join, after each reconnect and after each live navigation. A check in the router pipeline runs only for the HTTP request, so it does not protect the WebSocket.
- The example puts a user ID into the session with a form on the home page. It stands in for a real sign-in. `mix phx.gen.auth` writes a hook that looks up the session token in the database on each mount. At log-out, it broadcasts `"disconnect"` to the LiveView sockets of that session. The sockets close, and when the pages connect again, the hook finds no valid token.
- The connect sends the CSRF token. Phoenix checks it against the session cookie, and LiveView refuses the join if the check fails (Section 3).
- `handle_params/3` and the session values are input too. Check each value that selects data.

## 16. Connections, Crashes, and Deploys

| Situation | What happens |
| --- | --- |
| The page is open and idle | The client sends a heartbeat every 30 seconds. |
| A WebSocket cannot connect | The generated `app.js` sets `longPollFallbackMs: 2500`. If the WebSocket fails, or gives no answer to the first heartbeat in 2.5 seconds, the client changes to long-poll. It keeps long-poll in this browser tab, also after a reload. |
| The network drops | The LiveView process stops with the WebSocket. The client connects again after 10, 50, 100, 150, 200, 250, 500, 1,000 and 2,000 ms, and then every 5 seconds. The root element gets `phx-loading phx-error phx-client-error`, and the layout shows "We can't find the internet". |
| The LiveView process crashes | The server sends `phx_error`. The root element gets `phx-loading phx-error phx-server-error`, and the layout shows "Something went wrong!". The client joins again after 1 second. A new process runs `mount/3`, and the assigns from before the crash are lost. |
| `mount/3` crashes on each join | The client loads the whole page again after 5 to 10 seconds. After 10 loads in a row, it waits 30 seconds between loads. |
| A deploy restarts the server | Every client connects to the new server, and every page runs `mount/3` again. |

These are the frames of the crash from Section 3. No clause of `handle_event/3` matched the fourth sale at stock 0.

```text
BROWSER ["4","16","lv:phx-GO47_X2CeSYC5BGB","event",{"type":"click","event":"sell","value":{"value":""}}]
SERVER  ["4","4","lv:phx-GO47_X2CeSYC5BGB","phx_error",{"reason":"channel_crash"}]
BROWSER ["17","17","lv:phx-GO47_X2CeSYC5BGB","phx_join",{"url":"http://localhost:4078/stock","params":{"_csrf_token":"…","_track_static":[…],"_mounts":1,"_mount_attempts":0},"session":"…","static":"…","sticky":false}]
SERVER  ["17","17","lv:phx-GO47_X2CeSYC5BGB","phx_reply",{"status":"ok","response":{"liveview_version":"1.2.15","rendered":{"0":"Green tea","1":"3","2":"0","p":{…},"s":0}}}]
```

- The event `"16"` gets no reply. The process stopped before it sent an answer.
- The new join has the join ref `"17"` and `_mounts: 1`. The new process starts again from the stock of 3 and sold count of 0. The sales before the crash are lost.

<!-- @w-conn -->

Therefore, a LiveView must rebuild its state at any time from the URL, the session and the database. State that exists only in the assigns, such as a counter or a half-filled form, is lost after a crash or a deploy.

Forms are the exception, with help from the client. After a join, the client sends the values of each form that has `phx-change` and an `id` to the server, as a `phx-change` event. The `validate` handler then builds the form assign again. A form without an `id` loses its values. `phx-auto-recover` names another event for this recovery.

After a deploy with new assets, the `_track_static` URLs in the join no longer match. `static_changed?/1` returns `true`, and the page can ask the user to reload.

<!-- @d-crash -->

## 17. Tests

`Phoenix.LiveViewTest` mounts a LiveView in the test, with no browser. `live/2` does both renders: the HTTP render and the connected render. The test talks to the process with Elixir messages, not with JSON frames.

```elixir
test "a valid form creates the supplier and goes to the list", %{conn: conn} do
  {:ok, view, _html} = live(conn, ~p"/suppliers/new")

  view
  |> form("#supplier-form", supplier: %{name: "Acme", email: "sales@acme.example"})
  |> render_submit()

  {path, flash} = assert_redirect(view)
  assert path == ~p"/suppliers"
  assert flash["info"] == "Supplier created."
  assert [%{name: "Acme"}] = Inventory.list_suppliers(1)
end
```

```elixir
test "one broadcast updates every open page", %{conn: conn} do
  {:ok, first, _html} = live(conn, ~p"/announcements")
  {:ok, second, _html} = live(conn, ~p"/announcements")

  ShopWeb.AnnouncementLive.announce("Sale starts at 9")

  assert render(first) =~ "Sale starts at 9"
  assert render(second) =~ "Sale starts at 9"
end
```

A crash of the LiveView exits the call in the test. Trap exits, and catch the exit:

```elixir
test "a sale with no stock crashes the process of the page", %{conn: conn} do
  {:ok, view, _html} = live(conn, ~p"/stock")
  for _ <- 1..3, do: render_click(view, "sell")

  Process.flag(:trap_exit, true)

  assert {{:function_clause, [{ShopWeb.StockLive, :handle_event, _args, _location} | _]},
          _call} =
           catch_exit(render_click(view, "sell"))

  refute Process.alive?(view.pid)
end
```

| Function | What it does |
| --- | --- |
| `live(conn, path)` | Mounts the LiveView; returns `{:ok, view, html}` |
| `live_isolated(conn, Module, session: map)` | Mounts a LiveView that has no route |
| `element(view, selector, text)` | Selects one element |
| `render_click/1`, `render_change/1`, `render_submit/1` | Sends the event of an element or a form |
| `form(view, selector, params)` | Selects a form and sets its values |
| `render_hook(view, event, params)` | Sends any event, as a hook or a forged frame does |
| `render_async(view)` | Waits for the async tasks, then renders |
| `assert_patch/2`, `assert_redirect/1` | Checks a navigation |
| `file_input/4`, `render_upload/2` | Uploads a file |
| `send(view.pid, message)` | Sends a message to `handle_info/2` |
| `open_browser(view)` | Opens the current HTML in a browser, to debug |

- `LiveViewTest` runs no JavaScript. A `JS.toggle/1` changes nothing in the test, and hooks do not run. The test of `ShipmentLive` checks the JSON in the attribute.
- `render_click/2` with an event name sends the params that you give. A real browser adds `"value" => ""` for a button (Section 6).
- `render_change/2` adds no `_unused_` keys. Give them in the params to test `used_input?/1`, as `test/shop_web/live/supplier_form_live_test.exs` does.
- The LiveView process in a test is the same kind of process as in production. A test can measure its memory, as the stream test of Section 9 does.

| | React | Blazor | LiveView |
| --- | --- | --- | --- |
| Component tests | React Testing Library | bUnit | `Phoenix.LiveViewTest` |
| Needs a browser | no (jsdom) | no | no |
| Tests the server too | no; mock the API | yes | yes |

For JavaScript in hooks, use a browser test with Playwright or Wallaby.

## 18. Traps for Each Background

### For Everyone

- `mount/3` runs two times for each page load. Start subscriptions, timers and expensive work only when `connected?(socket)` is `true`.
- Each event goes to the server and back. For changes that only the browser needs, use `Phoenix.LiveView.JS` commands.
- Each assign stays in memory while the page is open. Use streams for long lists.
- A crash or a deploy loses the assigns. Keep the state that must survive in the URL or in the database.
- Every event is public. Check the user in `on_mount` and the permission in each `handle_event/3`.
- A form without an `id` loses its values after a reconnect.

### From React

- Do not keep state in the browser. The assigns are the state, and the browser shows them.
- `useEffect` for a data load becomes `mount/3` or `handle_params/3`. A subscription becomes `handle_info/2`.
- Keys in lists become DOM `id`s in streams, and `:key` on a `:for` comprehension.
- A controlled input becomes `phx-change` with a form. Add `phx-debounce`, because each change is a round trip.

### From Django With HTMX

- The state stays between events. You do not load the data from the database again for each click.
- A partial template for a fragment becomes a function component. The server decides which values changed.
- A page with a LiveView uses server memory while it is open. Plan the memory for the number of open pages.

### From Blazor Server

- The model is almost the same. The differences: each page is a BEAM process with its own heap, a crash stops only that page, and the cluster needs no backplane.
- `StateHasChanged` has no equivalent. Each callback returns a new socket, and LiveView renders after it.
- Dependency injection has no equivalent. Call the context modules.

### From Go With templ and HTMX

- The page is a long-lived process, not a handler for each request. Put the state of the page in the assigns, not in hidden inputs or the session.
- The server pushes changes with PubSub. You write no SSE endpoint and no hub.
- A process handles one message at a time, as a goroutine with one channel does. A slow call blocks the events of that page, not of other pages.

## 19. Quick Reference

| Need | Code |
| --- | --- |
| Set state | `assign(socket, key: value)`, `update(socket, :key, fun)` |
| Handle a click | `phx-click="name"` and `handle_event("name", params, socket)` |
| Send a value with an event | `phx-value-id={@item.id}` |
| A form | `to_form(changeset)`, `<.form for={@form} phx-change phx-submit>`, `<.input field={@form[:name]}>` |
| Change the URL, keep the process | `<.link patch={~p"..."}>`, `push_patch/2`, `handle_params/3` |
| Go to another LiveView | `<.link navigate={~p"..."}>`, `push_navigate/2` |
| Go to a controller page | `<.link href={~p"..."}>`, `redirect/2` |
| A long list | `stream/3`, `stream_insert/3`, `stream_delete/3`, `phx-update="stream"` |
| Real-time updates | `Phoenix.PubSub.subscribe/2` when connected, then `handle_info/2` |
| Slow work | `assign_async/3`, `<.async_result>`, `start_async/3` |
| A message for the user | `put_flash(socket, :info, text)` |
| Show or hide with no round trip | `JS.show/1`, `JS.hide/1`, `JS.toggle/1` |
| Custom JavaScript | `phx-hook`, `push_event/3`, `this.pushEvent` |
| A file upload | `allow_upload/3`, `<.live_file_input>`, `consume_uploaded_entries/3` |
| Check the user on each mount | `live_session` with `on_mount` |

## 20. Next Steps

### Resources

- LiveView documentation: <https://hexdocs.pm/phoenix_live_view>. Read "Welcome", "Bindings", "Form bindings", "Security considerations", and "Deployments and recovery".
- "Programming Phoenix LiveView" by Bruce A. Tate and Sophie DeBenedetto.
- The source of the generated pages in a new project: `mix phx.gen.live` and `mix phx.gen.auth --live`.
- `example/scripts/record_frames.mjs` prints the frames of any page of the example.

### Exercises

Do these in order. Each exercise uses the result of the previous one.

1. Run the example with `mix phx.server`. Open the developer tools of the browser, select the WebSocket, and read the join reply and the diff for each click on the stock page.
2. Add a form with `phx-change` validation for a schema of your project. Write a test with `render_change/2` and `render_submit/1`.
3. Add a list page with a sort and a filter in the URL. Use `patch` links and `handle_params/3`. Reload the page and check that the sort stays.
4. Use a stream for the list. Insert 1,000 rows and compare the memory of the process with a normal assign: `:erlang.process_info(view.pid, :memory)` after `:erlang.garbage_collect(view.pid)`.
5. Broadcast a message from the context when a record changes. Open the list in two tabs and change a record in one of them.
6. Send a forged event with `render_hook/3` for a record of another user. Make sure that the handler refuses it.
