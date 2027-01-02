---
title: "Phoenix LiveView for Python, Go, and C# Developers"
linkTitle: LiveView
deck: "Server State, Events, Diffs, and Real-Time Pages"
topics: [Elixir, Phoenix, LiveView, Web]
accent: red
series: [Elixir from another language]
weight: 7
---
# Phoenix LiveView for Python, Go, and C# Developers: Server State, Events, Diffs, and Real-Time Pages

LiveView is a library for Phoenix, the web framework of Elixir. It builds pages that change when the user clicks or types, and most of these pages need no JavaScript of your own. The server keeps the data of each open page, and it sends only the parts that change to the browser.

This tutorial first builds a page that counts clicks, and shows what goes between the browser and the server. Then the pages of a small shop add one part at a time: a list from the database, a form, long lists, navigation, real-time updates, slow work, uploads and security. After that, it shows how LiveView works inside. At the end, it compares LiveView with a React SPA, Django with HTMX, and Blazor Server.

<!--more-->

To follow the text, you must be able to read simple Elixir code, and you must know what a route and a template are in a web framework. The [Elixir tutorial](../elixir/index.md) and the [Phoenix tutorial](../phoenix/index.md) explain them. You do not need to know React, HTMX or Blazor.

The tutorial does not cover the log-in of users, database schemas and queries, forms with nested records, or the setup of a production server.

The code runs with Elixir 1.20.4, Erlang/OTP 29, Phoenix 1.8.17, Phoenix LiveView 1.2.15, Ecto SQL 3.15.0, Bandit 1.15.0 and PostgreSQL 17.

## Contents

1. [What LiveView Does](#1-what-liveview-does)
2. [Build a Counter](#2-build-a-counter)
3. [Events and Assigns](#3-events-and-assigns)
4. [A List From the Database](#4-a-list-from-the-database)
5. [Forms](#5-forms)
6. [Lists With Streams](#6-lists-with-streams)
7. [Navigation and the URL](#7-navigation-and-the-url)
8. [Real-Time Updates: PubSub and Timers](#8-real-time-updates-pubsub-and-timers)
9. [Slow Work](#9-slow-work)
10. [Components](#10-components)
11. [JavaScript](#11-javascript)
12. [Uploads](#12-uploads)
13. [Security](#13-security)
14. [The Lifecycle of a LiveView](#14-the-lifecycle-of-a-liveview)
15. [Connections, Crashes, and Deploys](#15-connections-crashes-and-deploys)
16. [What Goes Over the WebSocket](#16-what-goes-over-the-websocket)
17. [How LiveView Finds the Changes](#17-how-liveview-finds-the-changes)
18. [Tests](#18-tests)
19. [LiveView Next to Other UI Models](#19-liveview-next-to-other-ui-models)
20. [Quick Reference](#20-quick-reference)
21. [Next Steps](#21-next-steps)

## 1. What LiveView Does

LiveView is for pages that change while the user looks at them. This section shows the problem that it solves, and names its parts.

### A Page That Changes After It Loads

A web page starts as a document. The browser asks for it, the server sends the HTML, and the work of the server is done. But most pages must change after that: a counter goes up, a form shows an error, a new message appears. There are two usual ways to do this:

- **Load the page again.** The server makes all the HTML again for each click, and the user waits for a new page.
- **Run a program in the browser.** JavaScript keeps the data of the page, asks the server for more data, and changes the HTML. You now write and test two programs, one for the browser and one for the server.

LiveView is a third way. The server keeps the data of the page and makes the HTML, so you write one program. But the page keeps a connection to the server open, so it does not load again. When the user clicks, the browser tells the server. The server changes the data, and then sends back only the small part of the page that is different. The JavaScript that does this work in the browser comes with LiveView, and it is the same for each page.

### The Words

| Word | Meaning |
| --- | --- |
| LiveView | The library, and also one page that you make with it |
| Process | The unit that runs code in Elixir. A process has its own memory, and it can wait for messages. A server can run many thousands of them. Each open page has its own LiveView process |
| WebSocket | A connection between a browser and a server that stays open. Both sides can send a message at any time |
| Event | A message from the browser to the process, for example a click |
| Assigns | The data of the page, a map in the process |

These words say little until a page uses all of them. The smallest page that does this has one number, and one button that changes it.

## 2. Build a Counter

This section builds that page in four steps, and you see a result after each one. A click on the button adds one to the number.

### Step 1: Make the Project

You need Elixir, and a PostgreSQL server on your computer with the user `postgres` and the password `postgres`. LiveView is a part of each new Phoenix project:

```console
mix archive.install hex phx_new
mix phx.new shop
cd shop
mix setup
mix phx.server
```

Answer `Y` when the second command asks to install the dependencies. Open <http://localhost:4000>. You see the start page of Phoenix. If you have a Phoenix project already, you can use it.

### Step 2: Show the Number

A LiveView is one module. Put this one into `lib/shop_web/live/counter_live.ex`:

```elixir
defmodule ShopWeb.CounterLive do
  use ShopWeb, :live_view

  @impl true
  def mount(_params, _session, socket) do
    {:ok, assign(socket, count: 0)}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <p>Count: {@count}</p>
    """
  end
end
```

You do not call these two functions, because LiveView calls them. A function that you write and that a library calls is a **callback**.

- `mount/3` runs when the page opens. It sets the data of the page, here a `count` of 0. The data is in the **socket**, a struct that each callback gets and returns. This socket is not the WebSocket itself.
- `render/1` returns the HTML. `{@count}` is the place for the count.

The page needs a path. Add this line to `lib/shop_web/router.ex`, below the line `get "/", PageController, :home`:

```elixir
live "/counter", CounterLive
```

Open <http://localhost:4000/counter>. The page shows "Count: 0".

### Step 3: Add the Button

Nothing changes the number yet. So the template gets a button, and the module gets one more callback:

```elixir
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
```

`phx-click="increment"` tells the browser to send an event with the name `"increment"` for each click. The server then calls `handle_event/3` with this name, and the function adds 1 to the count.

Click the button. The number goes up, and the page does not reload. You wrote no JavaScript, and no code that changes the page: `handle_event/3` changes only the data. LiveView finds the part of the page that is different.

### Step 4: Look at the Messages

The browser can show what goes to the server and back. Open its developer tools, select the network tab, and load the page again. The list has two WebSockets. The one with `_csrf_token` in its name belongs to LiveView, and the other one loads the page again when you change your code.

So select the WebSocket of LiveView, and then click the button one time. You see two new messages. This is the data of the first one, from the browser to the server:

```text
{"type":"click","event":"increment","value":{"value":""}}
```

And this is the data of the answer:

```text
{"status":"ok","response":{"diff":{"0":"1"}}}
```

The answer holds no HTML, because the browser has the rest of the page already. It only says that the first place with a value, number 0, now has the value `"1"`. LiveView calls this message a **diff**.

### What Happened

This diagram shows the page load and the click again, with the processes on the server:

![A browser loads the counter page over HTTP and shows Count: 0. Then it opens a WebSocket, and the server starts a LiveView process that holds the count. A click sends the event increment to the process. The process changes the count to 1 and sends back only the new value, and the browser shows Count: 1.](steps/counter-click.svg)

`mount/3` runs two times. The first time makes a normal HTML page, which the user sees at once, and which a search engine can read. This first run is the **HTTP render**. The second time runs in the process that stays with the page. The browser asks for this process with a message on the WebSocket, the **join**.

The process holds the count as long as the page is open. But the count is only in its memory, so it is gone when the user closes the page and the process ends.

The data of the page stays on the server, and this has two costs. Each open page uses memory there, and each click needs a message to the server and back.

### Each Line of the Counter

This table explains each line of the counter:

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

`use` and `~H` do their work when the code compiles. The [macros tutorial](../elixir-macros/index.md#4-use-inserts-code-at-its-line) shows what `use` inserts. Its [deep dive on syntax that calls a function by its name](../elixir-macros/index.md#syntax-that-calls-a-function-by-its-name) shows that `~H` calls the macro `sigil_H/2`. Section 17 shows what `~H` returns.

### Where Each Section Goes Deeper

This was the whole way of a click. The next sections take one part at a time:

| Part | The question | Where |
| --- | --- | --- |
| The event | How does an event carry data, and which events exist? | Section 3 |
| The data | How does a page show and change data from the database? | Section 4 |
| The input of a user | How does a form check its fields while the user types? | Section 5 |
| The memory of the process | What happens with thousands of rows? | Section 6 |
| The path | How do you go to another page with no reload? | Section 7 |
| The process | How do other processes change the page, and what if work is slow? | Sections 8 and 9 |

Sections 10 to 13 add components, JavaScript, uploads and security. Sections 14 to 17 show how LiveView works inside: the two calls of `mount/3`, crashes, the messages, and how it finds the values that changed.

The first question comes from the event of the counter. It has a name and no data, and this is enough for one button. But in a list with a delete button in each row, each button sends the same name, and the server cannot see which row to delete.

## 3. Events and Assigns

This section shows how an event carries data, and how a callback changes the assigns. It uses the counter again.

### An Event With a Value

The counter gets a second button, which adds 10. The attribute `phx-value-amount` puts a value with the name `amount` into the event:

```html
<button phx-click="add" phx-value-amount="10">Add ten</button>
```

The second argument of `handle_event/3` holds the values, the **params** of the event:

```elixir
def handle_event("add", %{"amount" => amount}, socket) do
  {:noreply, update(socket, :count, &(&1 + String.to_integer(amount)))}
end
```

The name of the event and the pattern select the clause of `handle_event/3`. The params have string keys and string values: `"10"`, not `10`. They come from the browser, and a user can change them there. Check them as you check any HTTP input (Section 13).

### The Element Decides the Params

| Element | Params of `handle_event/3` |
| --- | --- |
| `<button phx-click="sell">` | `%{"value" => ""}` |
| `<button phx-click="pick" value="large">` | `%{"value" => "large"}` |
| `<button phx-click="delete" phx-value-id="1">` | `%{"id" => "1", "value" => ""}` |
| `<a href="#" phx-click="open" phx-value-id="1">` | `%{"id" => "1"}`. A link has no `value` property |
| `<input type="checkbox" phx-click="toggle">` | `%{"value" => "on"}` when the box is checked, and `%{}` when it is not |
| `<button phx-click={JS.push("delete", value: %{id: 7})}>` | `%{"id" => 7, "value" => ""}`. The value of `JS.push` (Section 11) keeps its type, so the ID is a number |

### More Bindings

`phx-click` is a **binding**: an HTML attribute that sends an event, or that changes how LiveView handles an element. These are the bindings for events:

| Binding | Sends an event when |
| --- | --- |
| `phx-click="name"` | the user clicks |
| `phx-change="name"` | an input of the form changes |
| `phx-submit="name"` | the user submits the form |
| `phx-blur`, `phx-focus` | an element loses or gets focus |
| `phx-keydown`, `phx-keyup` | the user presses a key on the element |
| `phx-window-keydown`, `phx-window-keyup` | the user presses a key anywhere on the page |
| `phx-click-away` | the user clicks outside the element |

These attributes change how an event goes out:

| Modifier | What it does |
| --- | --- |
| `phx-value-id="42"` | Adds `"id" => "42"` to the params of the event |
| `phx-debounce="300"` | Waits until 300 ms pass with no change. `"blur"` waits until the field loses focus. |
| `phx-throttle="1000"` | Sends at most one event each second |
| `phx-disable-with="Saving..."` | Disables the button and changes its text until the reply arrives |
| `phx-target={@myself}` | Sends the event to a LiveComponent, not to the LiveView (Section 10) |

While the server works on an event, LiveView adds a CSS class to the element, such as `phx-click-loading` or `phx-submit-loading`. The class goes away when the reply arrives. Use it to show that the page waits.

### Functions for Assigns

`mount/3` used `assign/2`, and `handle_event/3` used `update/3`. These are all the functions that you need:

| Function | What it does |
| --- | --- |
| `assign(socket, count: 0)` | Sets one or more keys |
| `assign(socket, :count, 0)` | Sets one key |
| `update(socket, :count, &(&1 + 1))` | Sets a key from its old value |
| `assign_new(socket, :user, fn -> load_user() end)` | Sets a key only if it is not set yet |
| `socket.assigns.count` | Reads a key in a callback |
| `@count` | Reads a key in a template. A key that does not exist raises `KeyError`. |

After a callback, LiveView calls `render/1` and sends the values that changed. If no assign changed, it does not call `render/1` and sends nothing. An assign that gets a value equal to its old value did not change.

All these functions change data in the memory of one process. That is enough for a counter, but the data of a real page must still be there when the user comes back the next day.

## 4. A List From the Database

A real page reads its data from a database, where it stays when the page closes. The next pages belong to a small shop, which buys its products from suppliers. You can read on and not build the shop: each section shows the code that it explains. The first page is the list of suppliers, with a button to delete each one.

### The Functions for the Data

A LiveView does not ask the database itself. It calls a **context**, a module with the functions of one business area. The suppliers have the context `Shop.Inventory`. Each user has their own suppliers, so most functions take the ID of the user:

| Function | What it does |
| --- | --- |
| `list_suppliers(user_id, sort)` | Returns the suppliers of the user, in the order of `:name` or `:email` |
| `get_supplier!(user_id, id)` | Reads one supplier of the user, or raises `Ecto.NoResultsError` |
| `delete_supplier(user_id, supplier)` | Deletes the supplier. Returns `{:ok, supplier}` |

### The Page

```elixir
defmodule ShopWeb.SupplierListLive do
  use ShopWeb, :live_view

  alias Shop.Inventory

  @impl true
  def mount(_params, _session, socket) do
    user_id = socket.assigns.current_user_id

    {:ok, assign(socket, suppliers: Inventory.list_suppliers(user_id, :name))}
  end

  @impl true
  def handle_event("delete", %{"id" => id}, socket) do
    user_id = socket.assigns.current_user_id
    supplier = Inventory.get_supplier!(user_id, id)
    {:ok, _} = Inventory.delete_supplier(user_id, supplier)

    {:noreply, assign(socket, suppliers: Inventory.list_suppliers(user_id, :name))}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash}>
      <ul>
        <li :for={supplier <- @suppliers}>
          {supplier.name} ({supplier.email})
          <button phx-click="delete" phx-value-id={supplier.id}>Delete</button>
        </li>
      </ul>
    </Layouts.app>
    """
  end
end
```

The page has the same three callbacks as the counter:

- `mount/3` reads the suppliers and puts them into the assigns. `current_user_id` is there already: a check before `mount/3` sets it, when the user is logged in. Section 13 shows this check and the routes of the pages.
- `render/1` repeats the `<li>` for each supplier. `phx-value-id` puts the ID of the supplier into the event of its button. `<Layouts.app>` is a component of each new Phoenix project. It holds the navigation bar and the messages to the user. The messages are in `@flash`, an assign that LiveView sets for each page.
- `handle_event/3` deletes the supplier, reads the list again, and puts the new list into the assigns. `get_supplier!/2` finds only a supplier of this user.

The page has no code for "remove the row from the HTML". The assign changed, so LiveView sends the change.

`mount/3` runs two times, so the query of this page runs two times for each page load. For a fast query, this is not a problem. Section 9 shows a way for slow ones.

The list can only get shorter now. The user can delete a supplier, and no page adds one.

## 5. Forms

This section adds the page `/suppliers/new`, with a form for a new supplier. The user sees an error while they type, not only after the submit.

### The Form

Phoenix checks input with an Ecto **changeset**: a struct with the new values, and an error for each field that is not valid. `Supplier` is the Ecto schema, with the fields `name` and `email`. Two functions of the context work with changesets:

| Function | What it does |
| --- | --- |
| `change_supplier(supplier, params)` | Returns a changeset. It does not use the database |
| `create_supplier(user_id, params)` | Saves the supplier. Returns `{:ok, supplier}` or `{:error, changeset}` |

`mount/3` makes a form from an empty changeset, and `render/1` shows it:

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
```

- `to_form/2` turns an Ecto changeset into a form. `@form[:name]` is one field, with its value and its errors.
- `<.input>` and `<.button>` are components that `mix phx.new` writes into each project. `<.input>` shows the errors of its field.
- The form has two events. `phx-change` sends the event `"validate"` when the user changes a field. `phx-submit` sends the event `"save"`.
- `phx-debounce` limits the events. Without it, each key press sends a message. `"300"` waits until the user stops for 300 ms. `"blur"` sends the email only when the user leaves the field.
- The form needs an `id`. Without one, LiveView cannot send the form again after a reconnect (Section 15), and LiveView 1.2 warns about it in tests.

### Check the Fields While the User Types

```elixir
  @impl true
  def handle_event("validate", %{"supplier" => params}, socket) do
    changeset = Inventory.change_supplier(%Supplier{}, params)
    {:noreply, assign(socket, form: to_form(changeset, action: :validate))}
  end
```

The event carries the whole form, not only the field that changed. The server makes a new changeset from it, and the new form holds the errors. `action: :validate` tells the form to show them. A new, empty form has no action and shows none.

The user typed "A" into the name field. These are the params of the event:

```elixir
%{
  "_target" => ["supplier", "name"],
  "supplier" => %{"_unused_email" => "", "email" => "", "name" => "A"}
}
```

- `_target` names the input that changed.
- `_unused_email` says that the user did not use the email field yet. An input counts as used after it sends a change, or after a submit of the form.
- The generated `<.input>` calls `Phoenix.Component.used_input?/1`, and shows the errors of a field only after the user used that field. A user who clears "Name" sees "can't be blank" under "Name", but not under "Email".

### Save the Supplier

```elixir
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

For valid input, the browser goes to the list, and the list shows the message "Supplier created." For input that is not valid, the form shows the errors. The failed save sets the action of the changeset, so `to_form/1` needs no `action: :validate` here. The save checks the same changeset as the event `"validate"`, so the two checks always have the same rules.

Each save makes the list longer. And the list is an assign, so the process of each open list page keeps all suppliers in its memory.

## 6. Lists With Streams

With 10 suppliers in an assign, a page needs little memory. With 10,000 suppliers and many open pages, the server needs gigabytes. A **stream** solves this: the process sends the items to the browser, and then forgets them. The browser keeps the items in the HTML.

### From an Assign to a Stream

Three places of the page change. `mount/3` puts the suppliers into a stream:

```elixir
{:ok, stream(socket, :suppliers, Inventory.list_suppliers(user_id, :name))}
```

The event deletes one item from the stream, and does not read the list again:

```elixir
{:noreply, stream_delete(socket, :suppliers, supplier)}
```

And the template reads `@streams`. Each item comes with the `id` for its element:

```html
<ul id="suppliers" phx-update="stream">
  <li :for={{dom_id, supplier} <- @streams.suppliers} id={dom_id}>
    {supplier.name} ({supplier.email})
    <button phx-click="delete" phx-value-id={supplier.id}>Delete</button>
  </li>
</ul>
```

The container needs `phx-update="stream"` and an `id`. The `id` of each item is the name of the stream and the ID of the supplier, for example `suppliers-2`. The browser finds the element by this `id` when the server changes or deletes an item.

These functions change a stream:

- `stream(socket, :suppliers, list)` adds items. `reset: true` replaces all items.
- `stream_insert/3` adds or updates one item, and `stream_delete/3` removes one item. Options such as `at: 0` and `limit: -50` set the position and the maximum number of items in the DOM.

### The Memory of a Page

This table compares two pages with the same suppliers, one with a stream and one with an assign. It shows the memory of each LiveView process after a garbage collection:

| Suppliers | Stream | Assign |
| --- | --- | --- |
| 0 | 6,032 bytes | 4,048 bytes |
| 10 | 5,920 bytes | 13,824 bytes |
| 100 | 5,920 bytes | 88,704 bytes |
| 1,000 | 5,920 bytes | 973,328 bytes |
| 10,000 | 5,920 bytes | 9,597,496 bytes |

The process of the counter page uses 4,160 bytes. Multiply by the number of open pages to plan the memory of a server. With 1,000 suppliers and 10,000 open pages, the streams need 59 MB, and the assigns need 9.7 GB. For any list that grows, use a stream.

The cost of a stream: the server cannot read the items again, because `@streams.suppliers` holds only the operations for the next render. To sort or filter, read the data again and send it with `reset: true`. The list page does not do this yet, so it shows the suppliers by name and in no other order.

## 7. Navigation and the URL

A user wants to sort the suppliers by email. This section adds the sort, and shows why the order must be in the URL. But a link to another URL can also stop the process of the page, or load the whole page again. So the section starts with the three kinds of links.

### Three Kinds of Navigation

You saw one kind in Section 5: the form went to the list with `push_navigate/2`, and the page did not load again over HTTP. This table shows all three:

| Link or function | What happens | Use it for |
| --- | --- | --- |
| `<.link patch={...}>`, `push_patch/2` | the same LiveView process stays; `handle_params/3` runs with the new URL | a change of filter, sort, page or tab |
| `<.link navigate={...}>`, `push_navigate/2` | the process stops, and the browser sends a join for a new LiveView process on the same WebSocket; no HTTP request | another LiveView in the same `live_session` |
| `<.link href={...}>`, `redirect/2` | a full page load over HTTP | a controller page, or a LiveView in another `live_session` |

The next diagram shows what the browser sends, and what the server does. `"phx_join"` is the join of Section 2, and `"phx_leave"` tells the server to stop the old process. `on_mount` is a check of the user before `mount/3` (Section 13). `connected?` is `false` in the HTTP render, and `true` after the join.

![Three rows. Patch: the browser sends live_patch over the open WebSocket, the same process runs handle_params/3 and render/1, and the other assigns stay. Navigate: the browser sends phx_leave and a new phx_join with redirect over the same WebSocket. The old process stops, and a new process runs the on_mount hooks, mount/3 and handle_params/3. There is no HTTP request. Href: the browser loads the page over HTTP and the WebSocket closes. The process of the HTTP request renders the page, then a new WebSocket joins and a new process runs mount/3 again.](images/navigation.svg)

A `navigate` across two `live_session` blocks becomes a full page load. LiveView refuses the join, logs "navigate event to ... failed because you are redirecting across live_sessions", and the client loads the page over HTTP. A `live_session` is a group of routes with the same check of the user. Section 13 shows one.

### The URL Holds the State That Must Survive

A button with an event can sort the list, because the process can read the suppliers again in another order:

```elixir
def handle_event("sort_by_email", _params, socket) do
  suppliers = Inventory.list_suppliers(socket.assigns.current_user_id, :email)

  {:noreply, stream(socket, :suppliers, suppliers, reset: true)}
end
```

A click on the button sorts the list by email. But only this process knows about the click. After a reload, a new process runs `mount/3`, and the list is in the order of the names again. The user also cannot send a link to the sorted list. So put such state into the URL.

In place of the button, the page gets two `patch` links. Each one changes the URL, and the process stays:

```html
<nav class="flex gap-4">
  <.link patch={~p"/suppliers?sort=name"} class={@sort == :name && "font-bold"}>By name</.link>
  <.link patch={~p"/suppliers?sort=email"} class={@sort == :email && "font-bold"}>By email</.link>
  <.link navigate={~p"/suppliers/new"}>New supplier</.link>
</nav>
```

A new callback reads the URL. `handle_params/3` runs after `mount/3`, and again after each `patch`. So the query moves from `mount/3` to this place:

```elixir
@impl true
def handle_params(params, _uri, socket) do
  sort = if params["sort"] == "email", do: :email, else: :name
  suppliers = Inventory.list_suppliers(socket.assigns.current_user_id, sort)

  {:noreply,
   socket
   |> assign(:sort, sort)
   |> stream(:suppliers, suppliers, reset: true)}
end
```

`reset: true` takes all old items out of the list in the browser, and sends the new ones in the new order.

A click on "By email" changes the URL to `/suppliers?sort=email` and calls `handle_params/3`. The process and its other assigns stay. A reload of the page gives the same sort, because the sort comes from the URL.

- `handle_params/3` gets the params from the browser. Check them: here any value other than `"email"` sorts by name.
- A `patch` to a LiveView without `handle_params/3` raises an error in LiveView 1.2.

The list is correct after a page load, and after each click on this page. But when the user adds a supplier on the phone, the open list on the laptop does not show it.

## 8. Real-Time Updates: PubSub and Timers

Until now, each change started with a click on the page itself. The laptop got no click, so its process does not know about the new supplier. But processes can send messages to each other, so any part of the application can tell an open page about a change. This section first does this on a page with the stock of one product, and then in the list.

### A Message From Another Process

This page shows the stock of one product. A click sells one. The function `restock/1` adds stock, for example after an import, and each open page must show it at once, also the pages of other users:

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

`Phoenix.PubSub` is a part of Phoenix that sends messages between processes. A process **subscribes** to a topic, a string that you choose. A **broadcast** goes to each process that subscribed to the topic.

The stock is only in the assigns, so each open page has its own number. A click on "Sell one" changes only the page with the click, and `restock/1` changes all pages. A real shop keeps the stock in the database.

| You write | What it means |
| --- | --- |
| `@topic "stock"` | A module attribute: a constant when the module compiles. Each `@topic` below becomes `"stock"`. The [macros tutorial](../elixir-macros/index.md#5-module-attributes-live-only-while-the-module-compiles) shows how. |
| `def restock(quantity)` | A public function. It runs in the process of its caller, not in the LiveView process. Only the broadcast reaches the pages. |
| `if connected?(socket), do: ...` | The one-line form of `if` |
| `%{assigns: %{stock: stock}} = socket` | A pattern in the argument list. It matches the socket, binds `stock` to the value in the assigns, and keeps the whole socket in `socket`. |
| `when stock > 0` | A guard: one more condition on the clause |
| `socket \|> update(:stock, ...) \|> update(:sold, ...)` | The pipe gives the value on the left as the first argument of the call on the right. Each `update/3` returns a new socket. |

`handle_info/2` is the callback for messages. It is the same callback as in a GenServer. A message that no clause matches crashes the process. So does an event: with a stock of 0, no clause of `handle_event/3` matches a sale. Section 15 shows what happens then.

`mount/3` subscribes only when `connected?(socket)` is `true`. The reason is that `mount/3` runs two times (Section 2). The process of the first call ends after it sends the HTML, so a subscription in it has no use. `connected?(socket)` is `false` in the first call and `true` in the second. Do the same check before you start a timer.

When the application runs on more than one server and the servers form a cluster, the broadcast reaches the pages on all of them. The default adapter of `Phoenix.PubSub` uses the `:pg` module of Erlang and needs no Redis.

### A Message on a Timer

A process can also get a message from a timer. These lines show the time of the server on a page, and change it each second:

```elixir
@impl true
def mount(_params, _session, socket) do
  if connected?(socket), do: :timer.send_interval(1000, :tick)

  {:ok, assign(socket, now: DateTime.utc_now(:second))}
end

@impl true
def handle_info(:tick, socket) do
  {:noreply, assign(socket, now: DateTime.utc_now(:second))}
end
```

`:timer.send_interval/2` sends `:tick` to the process each second. Erlang links the timer to the process, so the timer stops when the process stops.

### The Context Owns the Broadcast

The list of suppliers needs the same message, and then the laptop shows the supplier from the phone. If the form page sends the message, each other place that creates a supplier can forget it. So the context sends it after each change:

```elixir
def create_supplier(user_id, attrs) do
  changeset = Supplier.changeset(%Supplier{user_id: user_id}, attrs)

  with {:ok, supplier} <- Repo.insert(changeset) do
    broadcast(user_id, {:created, supplier})
    {:ok, supplier}
  end
end
```

The topic is `"user:#{user_id}:suppliers"`, so a page gets only the changes of its own user.

The function `Inventory.subscribe/1` subscribes the process that calls it to this topic.

### The Whole List Page

This is the whole list page. It has the stream of Section 6, the sort of Section 7, and the messages of this section:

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

- `mount/3` subscribes, and only in the process that stays. `handle_params/3` reads the suppliers.
- `handle_info/2` inserts or deletes one item of the stream. So a change sends one item to the browser, not the whole list.
- `stream_insert/3` puts a new supplier at the end of the list, not at its place in the sort order. The next sort or page load puts it in its place.
- The page that deletes a supplier also gets its own `{:deleted, supplier}` message. The second `stream_delete/3` sends a second, harmless delete.
- The list page that `mix phx.gen.live` writes in Phoenix 1.8 has one `handle_info/2` clause for `:created`, `:updated` and `:deleted`. It reads the whole list again and sends it with `reset: true`. A new item is then always in its place, but each change costs a query and the whole list.

Clicks, broadcasts and timers now all send messages to one process. This works because each callback so far ends at once. A query that needs two seconds does not.

## 9. Slow Work

This section shows what a slow callback does to the page, and how to move slow work out of it.

### One Message at a Time

Messages arrive in the **mailbox** of the LiveView process. The process takes one message, runs its callback, and then takes the next message. A slow call in a callback therefore blocks the whole page.

This page has a counter and a report. `slow_report/0` stands for a database query that needs two seconds. In the first version, the callback calls it directly:

```elixir
def handle_event("load", _params, socket) do
  {:noreply, assign(socket, report: slow_report())}
end

def handle_event("add", _params, socket) do
  {:noreply, update(socket, :count, &(&1 + 1))}
end
```

In the second version, `start_async/3` starts a **task**, a separate process that runs the function. The callback returns at once. LiveView calls `handle_async/3` when the task ends:

```elixir
def handle_event("load", _params, socket) do
  {:noreply,
   socket
   |> assign(report: "loading")
   |> start_async(:report, fn -> slow_report() end)}
end

def handle_async(:report, {:ok, report}, socket) do
  {:noreply, assign(socket, report: report)}
end
```

![A LiveView process handles one message at a time. When the callback for load runs a report of two seconds, two clicks on Add one wait in the mailbox until the report ends. When a task runs the report, the process is free, handles the clicks at once, and gets the result of the task as a message later.](steps/slow-call.svg)

### Load Slow Data When the Page Opens

`assign_async/3` is the short form for data that a page needs when it opens. It starts the task, and it also keeps the state of the work: loading, done or failed. The component `<.async_result>` shows the HTML for each state. This page shows the number of suppliers, and `Inventory.count_suppliers/1` counts them in the database:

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

- `<:loading>` and `<:failed>` are **slots**: pieces of HTML that you put inside a component. `<.async_result>` shows the slot for the state of the work. When the task is done, it shows the content outside the slots, here `{count} suppliers`.
- `:let={count}` gives the name `count` to a value that the component passes to this content, here the result of the task. `:let={_failure}` does the same for the reason of a failure.
- `assign_async/3` sets the assign to a `%Phoenix.LiveView.AsyncResult{}` with `loading` set, runs the function in a task, and sets the result when the task ends.
- In the HTTP render, `assign_async/3` starts no task. The HTML shows the `:loading` slot. The reply to the join shows it too, and then a diff brings the count.
- If the function raises an error or returns `{:error, reason}`, the page shows the `:failed` slot. The process of the page does not crash.
- LiveView links the task to the process of the page. If the page closes, the task stops.
- Read the values that the task needs before the function, as `user_id` above. `assign_async/3` is a macro, and it warns when the function reads `socket`: the closure copies the whole socket into the task.
- `stream_async/3` fills a stream from a task.

The pages of the shop work now. But each one reads `current_user_id`, and no code so far sets it. Section 13 shows this code. Open Sections 10 to 12 when a page needs your own components, JavaScript or a file from the user.

## 10. Components

The list page and the form page use `<.input>`, `<.button>` and `<Layouts.app>`. These are components: parts of a page with a name. You can write your own, and there are three kinds:

| Kind | State | Process | Events | Use it for |
| --- | --- | --- | --- | --- |
| Function component | none | none; it is a function | none of its own | most UI: buttons, inputs, tables, cards |
| LiveComponent | its own assigns | the process of its LiveView | `phx-target={@myself}` | a part of a page with its own state and events |
| Nested LiveView (`live_render/3`) | its own assigns | its own process | its own | a part that must crash or live separately |

Most components are function components. A function component is a function that takes assigns and returns HEEx, as `render/1` does:

```elixir
def badge(assigns) do
  ~H"""
  <span>{@stock} left</span>
  """
end
```

A template calls it with a dot before the name, and gives it the values: `<.badge stock={@stock} />`. The next part shows the second kind.

### A LiveComponent

A **LiveComponent** keeps its own assigns and handles its own events. This page shows two ratings, and each one counts its own stars:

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
- `phx-target={@myself}` sends the event to this component. LiveView renders `@myself` as the component ID: `phx-target="1"`. Without `phx-target`, the event goes to the LiveView. `RatingLive` has no `handle_event/3`, so an event `"rate"` that goes to the LiveView crashes the process with the reason `:undef`.

![The process of RatingLive holds the assigns of the LiveView and the state of two components: cid 1 for speed with stars 0, and cid 2 for price with stars 0. A click with phx-target 1 sends an event with cid 1, and it goes to handle_event/3 of RatingComponent for cid 1, inside the same process. A click on a button without phx-target sends no cid, so the event goes to RatingLive, which has no handle_event/3, so the process crashes with undef. A crash in any callback in the process stops the whole page, and the client joins again. A nested LiveView from live_render/3 is a separate process with its own mailbox and its own crash.](images/component-process.svg)

A LiveComponent runs inside the process of its LiveView. A slow event in a component blocks the full page, and a crash in a component crashes the full page. A LiveComponent has no `handle_info/2`: messages go to the LiveView. The LiveView calls `send_update/3` to give new assigns to a component.

Most LiveView code uses function components. Add state to a component only when one part of the UI needs many assigns of its own.

## 11. JavaScript

Each event until now went to the server and back. Some changes need no data from the server, and some need a function of the browser. This section shows the two ways to run JavaScript in a LiveView page.

### JS Commands Run in the Browser

A change that only the browser needs, such as show or hide, needs no round trip. `Phoenix.LiveView.JS` builds a command that the client runs. This template shows a button that opens the details of a shipment:

```html
<button id="toggle" phx-click={JS.toggle(to: "#details")}>Details</button>
<div id="details" class="hidden">Shipped from Sydney.</div>
```

The command is JSON in the attribute:

```html
<button phx-r id="toggle" phx-click="[[&quot;toggle&quot;,{&quot;to&quot;:&quot;#details&quot;}]]">Details</button>
```

LiveView itself adds `phx-r`, and you can ignore it here (Section 14). A click on the button sent no message. The client set `style="display: block;"` on `#details`. When a later diff changes the page, LiveView keeps the changes from JS commands.

Other commands: `JS.show`, `JS.hide`, `JS.add_class`, `JS.remove_class`, `JS.toggle_class`, `JS.set_attribute`, `JS.transition`, `JS.dispatch`, `JS.focus`, `JS.navigate`, `JS.patch` and `JS.push`. Join them with `|>`: `JS.push("delete") |> JS.hide(to: "#row-7")` sends an event and hides the row at once.

### Hooks

A hook connects your JavaScript to an element. LiveView can keep the hook in the same file as the template:

```html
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
- In a hook, `this.pushEvent("name", payload)` sends an event to the server. `this.handleEvent("name", fun)` gets the events that the server sends with `push_event/3`. In LiveView 1.2, a `%JS{}` is also JSON-encodable, so `push_event/3` can send a JS command to a hook.
- A diff from the server can undo a change that your JavaScript made to the DOM. Here `updated()` formats the time again after such a diff. For an element that only your JavaScript changes, set `phx-update="ignore"` and an `id`.

`handle_event/3` can also answer a hook directly. `{:reply, map, socket}` sends a map back with the reply, and the hook reads it in the callback of `this.pushEvent`. A `phx-click` binding ignores it.

## 12. Uploads

A form of LiveView can also take files. The browser sends a file over the WebSocket, and the page can show the progress. This page takes a logo from the user, a PNG or JPG file of at most 2 MB:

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

- `allow_upload/3` puts the state of the upload into the assign `@uploads`. It checks the type, the number and the size of the files before the upload starts. The client sends the selected files with the `phx-change` event of the form, so the form needs `phx-change`, also when the handler does nothing.
- Errors come at two levels. `upload_errors(@uploads.logo, entry)` holds the errors of one file, such as `:not_accepted` and `:too_large`. `upload_errors(@uploads.logo)` holds the errors of the whole upload, such as `:too_many_files`. A template that shows only the second list does not show a file of the wrong type.
- The browser sends the file in chunks of 64,000 bytes over the WebSocket, on a separate topic for the upload. `entry.progress` updates the page while the file arrives, with no extra code.
- `consume_uploaded_entries/3` gives each file as a temporary path. Copy the file inside the function. The temporary file belongs to the process of the upload, and it goes away when the upload ends.
- For large files, upload the file from the browser directly to S3 with the `:external` option. The server only signs the request.

## 13. Security

The pages of the suppliers use `current_user_id`. This section shows the check before `mount/3` that sets it. It also shows a second check, which each event needs.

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

- `{:cont, socket}` continues with `mount/3`. `{:halt, socket}` stops, and the redirect sends a visitor with no user to the start page.
- The hook runs before each `mount/3`: for the HTTP render, for each join, after each reconnect and after each live navigation. A check in the router pipeline runs only for the HTTP request, so it does not protect the WebSocket.
- Here the session holds the ID of the user. In a real application, the log-in stores a token in the session. `mix phx.gen.auth` writes a hook that looks up the session token in the database on each mount. At log-out, it broadcasts `"disconnect"` to the LiveView sockets of that session. The sockets close, and when the pages connect again, the hook finds no valid token.
- The connect sends the CSRF token. Phoenix checks it against the session cookie, and LiveView refuses the join if the check fails (Section 14).
- `handle_params/3` and the session values are input too. Check each value that selects data.

### Check Every Event

This short version of the delete uses only the ID from the event:

```elixir
def handle_event("delete", %{"id" => id}, socket) do
  supplier = Repo.get!(Supplier, id)
  Repo.delete!(supplier)

  {:noreply, stream_delete(socket, :suppliers, supplier)}
end
```

It looks safe, because the page shows only the suppliers of its own user, so no button has the ID of another supplier. But the browser can send any event name with any params, also an event that no button of the page sends. So a user can send the ID of a supplier that belongs to another user, and this version deletes it.

The list page of Section 8 loads the supplier with the user of the page:

```elixir
def get_supplier!(user_id, id) do
  Repo.get_by!(Supplier, id: id, user_id: user_id)
end
```

This test sends such an event to the list page. The page belongs to user 1, and `supplier_fixture/2` makes a supplier for user 2.

`live/2` opens the page in the test, and `render_hook/3` sends the event. With `:trap_exit` and `catch_exit`, the test continues when the process of the page crashes. Section 18 explains these functions:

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

`get_supplier!/2` found no supplier with this ID for user 1, and raised `Ecto.NoResultsError`. The LiveView process crashed, and the supplier stayed in the database. The client joins again and gets a fresh page. Treat each `handle_event/3` as a public API endpoint: check the permission in the context, with the user or the scope of the page. The generators of Phoenix 1.8 pass a `%Scope{}` to each function of the context for this reason.

With these two checks, the pages of the shop are complete. The sections after this one show how LiveView works inside, how to test a page, and how LiveView compares with other tools. Open each one when you need it.

## 14. The Lifecycle of a LiveView

You know all the callbacks. This section puts them in order, and shows which process runs each one. The example is the stock page of Section 8.

### Two Renders

In this diagram, `phx_join` is the message of the join. Its reply holds the fixed text of the template (the static parts) and the values (the dynamic values). `ref null` marks a diff that answers no event of the browser.

![Three lifelines from left to right: the browser, the process of the HTTP request, and the LiveView process. Step 1: the browser sends GET /stock. The process of the HTTP request runs mount/3 with connected? false and render/1, and sends a full HTML page. Then that process ends, and its assigns go away. Step 2: the browser opens a WebSocket to /live and sends phx_join. The LiveView process runs mount/3 with connected? true, subscribes to the topic stock, runs render/1, and replies with the static parts and the dynamic values. Step 3: a click on Sell one sends an event. handle_event/3 changes stock and sold, and the reply is a diff with only these two values. Step 4: another process calls StockLive.restock(2). handle_info/2 changes stock, and the server pushes a diff with ref null. The LiveView process lives while the page is open.](images/two-renders.svg)

1. The first HTTP request renders the page as normal HTML. Search engines and browsers without JavaScript see this page. The render runs in the process of the HTTP request, and the assigns go away with the response.
2. The JavaScript client opens a WebSocket and joins the page. The server starts a LiveView process and runs `mount/3` again. This process lives as long as the page is open.
3. Events from the browser and messages from other processes go to this process. Each one can change the assigns. After each change, the server sends a diff.

`mount/3` runs two times, so a slow query in `mount/3` also runs two times. Live navigation (Section 7) skips the HTTP render: the new page joins over the open WebSocket.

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

This table shows which callbacks run in each situation. `on_mount` is the check of the user from Section 13:

| Situation | Process | What runs | The assigns |
| --- | --- | --- | --- |
| The first page load | the process of the HTTP request, then a new LiveView process | `on_mount`, `mount/3`, `handle_params/3` and `render/1`, in each of the two processes | built two times |
| A click | the same LiveView process | `handle_event/3`, `render/1` | stay |
| A message from another process | the same LiveView process | `handle_info/2`, `render/1` | stay |
| A `patch` link | the same LiveView process | `handle_params/3`, `render/1` | stay |
| A `navigate` link | a new LiveView process on the same WebSocket | `on_mount`, `mount/3`, `handle_params/3`, `render/1` | lost |
| A crash, or a lost connection | a new LiveView process after the client connects again | `on_mount`, `mount/3`, `handle_params/3`, `render/1` | lost |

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

## 15. Connections, Crashes, and Deploys

The state of a page lives in one process, so it is lost when this process stops. That happens not only when the user closes the page: a network connection drops, a callback crashes, or a deploy starts a new server. This section shows what the browser does in each case, and what you must do.

### What the Browser Does

| Situation | What happens |
| --- | --- |
| The page is open and idle | The client sends a heartbeat every 30 seconds. |
| A WebSocket cannot connect | The generated `app.js` sets `longPollFallbackMs: 2500`. If the WebSocket fails, or gives no answer to the first heartbeat in 2.5 seconds, the client changes to long-poll: it sends HTTP requests, and the server answers each one when it has a message. The client keeps long-poll in this browser tab, also after a reload. |
| The network drops | The LiveView process stops with the WebSocket. The client connects again after 10, 50, 100, 150, 200, 250, 500, 1,000 and 2,000 ms, and then every 5 seconds. The root element gets `phx-loading phx-error phx-client-error`, and the layout shows "We can't find the internet". |
| The LiveView process crashes | The server sends `phx_error`. The root element gets `phx-loading phx-error phx-server-error`, and the layout shows "Something went wrong!". The client joins again after 1 second. A new process runs `mount/3`, and the assigns from before the crash are lost. |
| `mount/3` crashes on each join | The client loads the whole page again after 5 to 10 seconds. After 10 loads in a row, it waits 30 seconds between loads. |
| A deploy restarts the server | Every client connects to the new server, and every page runs `mount/3` again. |

### A Crash Loses the Assigns

The stock page of Section 8 has no clause of `handle_event/3` for a stock of 0. The next diagram shows what a click does then:

![A user sold three items, and the LiveView process holds stock 0 and sold 3. The next click on Sell one crashes the process, and its assigns are gone. After one second the browser joins again on the same WebSocket. A new process runs mount/3 and starts with stock 3 and sold 0, so the three sales are lost.](steps/crash-and-join.svg)

### State That Survives

A LiveView must be able to build its state again at any time from the URL, the session and the database. State that exists only in the assigns, such as a counter or a half-filled form, is lost after a crash or a deploy.

Forms are the exception, with help from the client. After a join, the client sends the values of each form that has `phx-change` and an `id` to the server, as a `phx-change` event. The `validate` handler then builds the form assign again. A form without an `id` loses its values. `phx-auto-recover` names another event for this recovery.

After a deploy with new assets, the `_track_static` URLs in the join no longer match. `static_changed?/1` returns `true`, and the page can ask the user to reload.

## 16. What Goes Over the WebSocket

You do not need this section to write a page. It helps when a page is slow or does something that you do not expect, and you look at its messages in the browser. Each message on a WebSocket is a **frame**. The frames here are recordings of the pages of this tutorial on port 4078, and `…` stands for a long token.

### The Parts of a Frame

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

### The Join

These are the first frames of the stock page. The very first one is a heartbeat. The client uses it to check the WebSocket. If no answer comes, the client changes to long-poll (Section 15). Then the client joins:

```text
BROWSER [null,"10","phoenix","heartbeat",{}]
BROWSER ["4","4","lv:phx-GO47_X2CeSYC5BGB","phx_join",{"url":"http://localhost:4078/stock","params":{"_csrf_token":"…","_track_static":["http://localhost:4078/assets/css/app.css","http://localhost:4078/assets/js/app.js"],"_mounts":0,"_mount_attempts":0},"session":"…","static":"…","sticky":false}]
SERVER  [null,"10","phoenix","phx_reply",{"status":"ok","response":{}}]
```

The server starts the process, runs `mount/3` and `render/1`, and replies with the full template. A template has two kinds of parts. The **static parts** are the fixed text. Between them are **holes**, the places for values such as `{@stock}`:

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

### A Change That the Server Starts

`ShopWeb.StockLive.restock(2)` in another process broadcasts a message. The process of the page gets it in `handle_info/2`, and the server pushes a diff with no event from the browser. The `ref` is `null`, because no push of the client asked for it:

```text
SERVER  ["4",null,"lv:phx-GO47_X2CeSYC5BGB","diff",{"1":"4"}]
```

Only the stock changed, so the diff holds only hole `"1"`.

The page with the clock gets one such frame each second:

```text
SERVER  ["4",null,"lv:phx-GPalkHynulRczwBK","diff",{"0":"2027-01-01T12:39:02Z"}]
SERVER  ["4",null,"lv:phx-GPalkHynulRczwBK","diff",{"0":"2027-01-01T12:39:03Z"}]
```

### A Form

The user typed "A" into the name field of the supplier form. The client sent the whole form, as a URL-encoded string:

```text
BROWSER ["4","11","lv:phx-GO47feLKsU2eeARH","event",{"type":"form","event":"validate","value":"supplier%5Bname%5D=A&supplier%5B_unused_email%5D=&supplier%5Bemail%5D=","meta":{"_target":"supplier[name]"},"uploads":{}}]
```

The server decodes the string with `Plug.Conn.Query.decode/1`. In `iex`:

```elixir
Plug.Conn.Query.decode("supplier%5Bname%5D=A&supplier%5B_unused_email%5D=&supplier%5Bemail%5D=")
#=> %{"supplier" => %{"_unused_email" => "", "email" => "", "name" => "A"}}
```

LiveView then adds `"_target" => ["supplier", "name"]` from `meta`. The result is the map of Section 5.

### A Patch and a Navigate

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

### A Stream

The frames carry the operations of the stream under the key `"stream"`: the stream ref, the inserts, the deletes, and a reset flag. Each insert is `[dom_id, at, limit, update_only]`. The key `"k"` holds the values of the inserted items, and `"kc"` is their number:

```text
SERVER  ["4",null,"lv:phx-GO47ef4ih_kgXQGH","diff",{"0":{"0":{"3":{"stream":["0",[["suppliers-3",-1,null,false]],[]],"k":{"0":{"0":" id=\"suppliers-3\"","1":"Gamma","2":"g@example.com","3":" phx-value-id=\"3\""},"kc":1}}}}}]
SERVER  ["4","12","lv:phx-GO47ef4ih_kgXQGH","phx_reply",{"status":"ok","response":{"diff":{"0":{"0":{"3":{"stream":["0",[],["suppliers-1"]],"k":{"kc":0}}}}}}}]
```

The first frame inserts Gamma at the end (`-1`). The second deletes `suppliers-1`. The patch of Section 7 sent all three items again with the reset flag `true`.

### A Result From a Task

The stats page of Section 9 shows the `:loading` slot first. When the task ends, the server pushes a diff with the count. The slot and the result are different templates, so the diff carries new static parts in `"p"`:

```text
SERVER  ["4",null,"lv:phx-GO47eqv0lpFC0xDB","diff",{"0":{"0":{"0":"2","s":0},"s":1},"p":{"0":["\n  "," suppliers\n"],"1":["",""]}}]
```

### A LiveComponent

The event of the rating component carries the ID of the component, as `cid`. The diff holds only the changed value of that component, under `"c"`:

```text
BROWSER ["4","11","lv:phx-GO47du8Y3Hau8ADH","event",{"type":"click","event":"rate","value":{"value":""},"cid":1}]
SERVER  ["4","11","lv:phx-GO47du8Y3Hau8ADH","phx_reply",{"status":"ok","response":{"diff":{"c":{"1":{"2":"1"}}}}}]
```

### A Crash

These are the frames of the crash from Section 15. The fourth sale arrives when the stock is 0:

```text
BROWSER ["4","16","lv:phx-GO47_X2CeSYC5BGB","event",{"type":"click","event":"sell","value":{"value":""}}]
SERVER  ["4","4","lv:phx-GO47_X2CeSYC5BGB","phx_error",{"reason":"channel_crash"}]
BROWSER ["17","17","lv:phx-GO47_X2CeSYC5BGB","phx_join",{"url":"http://localhost:4078/stock","params":{"_csrf_token":"…","_track_static":[…],"_mounts":1,"_mount_attempts":0},"session":"…","static":"…","sticky":false}]
SERVER  ["17","17","lv:phx-GO47_X2CeSYC5BGB","phx_reply",{"status":"ok","response":{"liveview_version":"1.2.15","rendered":{"0":"Green tea","1":"3","2":"0","p":{…},"s":0}}}]
```

- The event `"16"` gets no reply. The process stopped before it sent an answer.
- The new join has the join ref `"17"` and `_mounts: 1`. The new process starts again from the stock of 3 and sold count of 0. The sales before the crash are lost.

<details class="deep">
<summary><strong>Deep dive: the rendered tree.</strong> Nested templates, fingerprints, components, comprehensions and streams in the frames.</summary>

### The Rendered Tree

A template can hold other templates: a function component, an `if` with HTML in it, or a `:for` comprehension. Each one is a nested map in the rendered tree, with its own `"s"` and its own numbered holes. These keys appear in the frames:

| Key | Contents |
| --- | --- |
| `"s"` | The static parts: a list of strings, or a number that points into `"p"` or to another component |
| `"p"` | The shared static parts, at the top of a frame |
| `"r"` | Inside a template: `1` when the template has exactly one root tag. At the top of a diff: the map of `{:reply, map, socket}` |
| `"c"` | The LiveComponents, by component ID (Section 10) |
| `"k"`, `"kc"` | The entries of a comprehension, by position, and their count |
| `"stream"` | The operations of a stream (Section 6) |
| `"e"` | The events from `push_event/3` |
| `"t"` | A new page title, from the assign `page_title` |

Each compiled template has a **fingerprint**, a number that the compiler derives from the code and the static parts of the template. The process keeps the fingerprints of the last render. When a hole renders the same template again, the fingerprints are equal, and the diff holds only the dynamic values that changed. A hole can also render a different template, for example the other branch of an `if`. Then the fingerprint is new, and the diff holds the new static parts and all the dynamic values.

The rating page of Section 10 shows the reuse of static parts. Its two components share one template. The join reply sends the static parts with the first component, and the second component has `"s":1`: the static parts of component 1.

`~H` builds this tree when the module compiles. The [macros tutorial](../elixir-macros/index.md#3-a-macro-turns-code-into-other-code) explains how a macro turns code into other code. Section 17 shows the struct that the compiled template returns.

</details>

## 17. How LiveView Finds the Changes

A click on the counter sent one value, `{"0":"1"}`, and not the page. This section shows how LiveView knows which values changed, and which code makes it send more than it must. Each place with a value in a template, such as `{@count}`, is a **hole**.

### The Compiler Knows What Each Hole Reads

The socket keeps a map of the keys that changed since the last render, in `assigns.__changed__`. When the module compiles, `~H` records which assigns each hole of the template reads. When it renders, a hole that reads only unchanged assigns does not run, and its value does not go over the WebSocket.

React renders the component again and compares two virtual DOM trees in the browser. LiveView knows the holes when the code compiles, so it skips the work for the holes that did not change.

This template has seven holes. `format_price/1` takes a price and returns a string such as `"$3"`. `label/1` takes all assigns and returns a string with the product and the stock. `<.badge>` is the component of Section 10:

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

This table shows when each hole renders again:

| Hole | Renders again when |
| --- | --- |
| `{@product}` | `product` changes |
| `{@stock}` | `stock` changes |
| `{@stock * @price}` | `stock` or `price` changes |
| `{format_price(@price)}` | `price` changes. A function call with assigns as arguments keeps the tracking. |
| `{label(assigns)}` | any assign changes. The compiler cannot see which keys the function reads. |
| `<.badge stock={@stock} />` | `stock` changes |
| `<.badge {assigns} />` | any assign changes. The component gets all assigns. |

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
| `fingerprint` | The number that identifies this template (Section 16) |

LiveView calls the `dynamic` function with change tracking on. This code does the same by hand, for a change of `stock`:

```elixir
rendered =
  price_tag(%{product: "Green tea", stock: 2, price: 3, __changed__: %{stock: true}})

rendered.dynamic.(true)
#=> [nil, "2", "6", nil, "Green tea (2)", %Phoenix.LiveView.Rendered{}, %Phoenix.LiveView.Rendered{}]
```

The fields of the two nested structs are left out here. `nil` means "this hole did not change". The diff engine leaves each `nil` out of the diff. `"6"` is `@stock * @price` with a stock of 2 and a price of 3.

A hole that renders again goes into the diff, also when its value is the same as before. `{label(assigns)}` renders `"Green tea (2)"` after a change of `price`, and the diff holds that unchanged string.

</details>

## 18. Tests

`mix test` can test a LiveView without a browser. This section shows how a test opens a page, sends events to it, and checks the HTML.

`Phoenix.LiveViewTest` mounts a LiveView in the test, with no browser. `live/2` does both renders: the HTTP render and the connected render. The test talks to the process with Elixir messages, not with JSON frames.

The supplier pages need a user in the session (Section 13). `setup` runs before each test, and this one puts the ID of user 1 into the session:

```elixir
setup %{conn: conn} do
  %{conn: init_test_session(conn, user_id: 1)}
end
```

The first test sends the form of Section 5, and the second one opens the stock page of Section 8 two times:

```elixir
test "a valid form creates the supplier and goes to the list", %{conn: conn} do
  {:ok, view, _html} = live(conn, ~p"/suppliers/new")

  view
  |> form("#supplier-form", supplier: %{name: "Acme", email: "sales@acme.example"})
  |> render_submit()

  {path, flash} = assert_redirect(view)
  assert path == ~p"/suppliers"
  assert flash["info"] == "Supplier created."
  assert [%{name: "Acme"}] = Inventory.list_suppliers(1, :name)
end
```

```elixir
test "one restock updates every open page", %{conn: conn} do
  {:ok, first, _html} = live(conn, ~p"/stock")
  {:ok, second, _html} = live(conn, ~p"/stock")

  ShopWeb.StockLive.restock(5)

  assert render(first) =~ "In stock: 8"
  assert render(second) =~ "In stock: 8"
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

- `LiveViewTest` runs no JavaScript. A `JS.toggle/1` changes nothing in the test, and hooks do not run. A test of a page with a JS command can check the JSON in the attribute.
- `render_click/2` with an event name sends the params that you give. A real browser adds `"value" => ""` for a button (Section 3).
- `render_change/2` adds no `_unused_` keys. Give them in the params to test `used_input?/1`.
- The LiveView process in a test is the same kind of process as in production. A test can measure its memory with `Process.info(view.pid, :memory)`.

For JavaScript in hooks, use a browser test with Playwright or Wallaby.

## 19. LiveView Next to Other UI Models

If you know React, HTMX or Blazor, this section compares them with LiveView. It starts with the same counter in each model. The lists at the end show where a habit from another model goes wrong.

### One Counter in Four UI Models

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

```html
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

LiveView keeps the state in a process on the server. Section 2 shows its code.

| | React SPA with an API | Django with HTMX | Blazor Server | LiveView |
| --- | --- | --- | --- | --- |
| Where the state lives | the browser | the database or the session | a circuit on the server | a process on the server |
| What a click sends | nothing, or an API call | an HTTP request | a message over SignalR | an event over a WebSocket |
| What comes back | JSON; the browser renders | an HTML fragment | changes to the render tree | the dynamic values that changed |
| Connection | HTTP requests | HTTP requests | a SignalR connection | a WebSocket, or long-poll |
| Server memory for each open page | none | none | the circuit | the LiveView process |
| JavaScript that you write | all of the UI | little | little | little |

Blazor Server is the closest model. Go with templ and HTMX works as Django with HTMX does.

### Callbacks, Forms and Navigation

| React | Blazor | LiveView |
| --- | --- | --- |
| first render, `useState` initial values | `OnInitializedAsync` | `mount/3` |
| `useEffect` on the URL | `OnParametersSetAsync` | `handle_params/3` |
| `setState`, then a render | `StateHasChanged` | return a new socket; the render happens after the callback |
| an event handler | an `@onclick` method | `handle_event/3` |
| a WebSocket `onmessage` handler | a SignalR handler with `InvokeAsync` | `handle_info/2` |

| | Django | React | Blazor | LiveView |
| --- | --- | --- | --- | --- |
| Validation rules | the form class | duplicated: client code and the API | DataAnnotations on the model | the changeset |
| Errors while the user types | none, or JavaScript | client code | `EditForm` with a validator | `phx-change` and the changeset |
| Errors after submit | the form renders again | the API returns errors | `EditForm` | the changeset from the context |

| | React Router | HTMX | Blazor | LiveView |
| --- | --- | --- | --- | --- |
| Change the URL, keep the page | `navigate`, `useSearchParams` | `hx-push-url` | `NavigationManager.NavigateTo` | `patch` |
| Read the URL | `useParams`, `useSearchParams` | the request | `[SupplyParameterFromQuery]` | `handle_params/3` |

### Updates and Real-Time

| | React with a JSON API | HTMX | Blazor Server | LiveView |
| --- | --- | --- | --- | --- |
| What one update sends | JSON data | an HTML fragment | binary render-tree changes | the dynamic values that changed |
| Who knows what changed | the browser, after a virtual DOM diff | nobody; the fragment replaces the target | the server, after a render-tree diff | the compiler and the server, from the template holes |

| | React | ASP.NET Core | Go | LiveView |
| --- | --- | --- | --- | --- |
| Server code for a push | a WebSocket endpoint or SSE | a SignalR hub | a WebSocket handler and a hub | `Phoenix.PubSub.broadcast/3` |
| Client code for a push | a WebSocket handler that updates state | a SignalR client handler | JavaScript | none |
| Many servers | a broker such as Redis | a Redis backplane or Azure SignalR Service | a broker | built in, when the BEAM nodes form a cluster |

### Tests

| | React | Blazor | LiveView |
| --- | --- | --- | --- |
| Component tests | React Testing Library | bUnit | `Phoenix.LiveViewTest` |
| Needs a browser | no (jsdom) | no | no |
| Tests the server too | no; mock the API | yes | yes |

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

## 20. Quick Reference

This section lists the code for each need, and the traps of the earlier sections.

### Code for Each Need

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

### Traps

- `mount/3` runs two times for each page load. Start subscriptions, timers and expensive work only when `connected?(socket)` is `true`.
- Each event goes to the server and back. For changes that only the browser needs, use `Phoenix.LiveView.JS` commands.
- Each assign stays in memory while the page is open. Use streams for long lists.
- A crash or a deploy loses the assigns. Keep the state that must survive in the URL or in the database.
- Every event is public. Check the user in `on_mount` and the permission in each `handle_event/3`.
- A form without an `id` loses its values after a reconnect.

## 21. Next Steps

### Resources

- LiveView documentation: <https://hexdocs.pm/phoenix_live_view>. Read "Welcome", "Bindings", "Form bindings", "Security considerations", and "Deployments and recovery".
- "Programming Phoenix LiveView" by Bruce A. Tate and Sophie DeBenedetto.
- The source of the generated pages in a new project: `mix phx.gen.live` and `mix phx.gen.auth --live`.
- To see the frames of your own pages, open the developer tools of the browser, select the network tab, and select the WebSocket with `_csrf_token` in its name.
