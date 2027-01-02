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

This tutorial first builds two small pages, and follows each request from the browser to the response. Then each section takes one part and goes deeper: routes, controllers, templates, forms and the database, plugs, a JSON API, log-in, LiveView, tests and deployment. At the end, tables compare Phoenix with Django, FastAPI, the Go `net/http` package and ASP.NET Core.

<!--more-->

To follow the text, you must be able to read simple Elixir code: modules, functions, pattern matching and tagged tuples such as `{:ok, value}`. The [Elixir tutorial](../elixir/index.md) explains them. You must also know what an HTTP request is. You do not need to know Phoenix, and you do not need to know all the frameworks in the comparisons.

The text does not cover queries across more than one table, clicks and forms on pages that change without a reload (LiveView), file uploads, or the setup of a server. The [Ecto tutorial](../ecto/index.md) and the [Phoenix LiveView tutorial](../phoenix-liveview/index.md) explain the first two.

The code runs with Elixir 1.20.4, Erlang/OTP 29, Phoenix 1.8.17, Phoenix LiveView 1.2.15, Ecto SQL 3.15.0, Plug 1.20.4, Bandit 1.15.0 and PostgreSQL 17.

## Contents

1. [What Phoenix Does](#1-what-phoenix-does)
2. [Build Two Pages](#2-build-two-pages)
3. [Routes](#3-routes)
4. [Controllers](#4-controllers)
5. [Templates and Components](#5-templates-and-components)
6. [Forms and the Database](#6-forms-and-the-database)
7. [Plugs and Pipelines](#7-plugs-and-pipelines)
8. [A JSON API](#8-a-json-api)
9. [Authentication](#9-authentication)
10. [Scopes: Data That Belongs to a User](#10-scopes-data-that-belongs-to-a-user)
11. [LiveView in a Phoenix Application](#11-liveview-in-a-phoenix-application)
12. [PubSub, Channels, and Presence](#12-pubsub-channels-and-presence)
13. [Inside One Request](#13-inside-one-request)
14. [What the Compiler Writes](#14-what-the-compiler-writes)
15. [Configuration](#15-configuration)
16. [Tests](#16-tests)
17. [Background Work](#17-background-work)
18. [Development and Observability Tools](#18-development-and-observability-tools)
19. [Deployment](#19-deployment)
20. [Phoenix Next to Other Frameworks](#20-phoenix-next-to-other-frameworks)
21. [Quick Reference](#21-quick-reference)
22. [Next Steps](#22-next-steps)

## 1. What Phoenix Does

A web application answers requests. This section shows one request on its way from the browser to the page, and names the parts that it meets.

### From a Request to a Page

A browser opens the address `http://localhost:4000/hello/ann`. To get the page, it sends an HTTP request to a server: "GET the page `/hello/ann`". A program on the server must then answer with HTML, and it does the same work for each request:

1. It reads the request from the network.
2. It looks at the path, and finds the code for this page.
3. It runs that code. The code often reads a database.
4. It puts the result into HTML, and sends the HTML to the browser.

Phoenix does the parts that are the same in each application, so you write only the rest: the list of paths, the code for each page, and the HTML.

Each part of this work has its own module in your application, and the request goes through the modules one after the other. They share the **conn**, which holds the data of the request and of the response. The `assigns` of the conn are the values that the controller gives to the template:

![A browser sends GET /hello/ann. The request goes through the endpoint, the router, the controller and the template of one Phoenix application. Each part reads or adds data in the conn, and the HTML page goes back to the browser with the status 200.](steps/first-request.svg)

### The Words

| Word | Meaning |
| --- | --- |
| Endpoint | The first module for each request. It does the work that all requests need |
| Router | The module that finds the code for a method and a path |
| Controller | A module with functions that answer requests. Each of these functions is an **action** |
| Template | HTML with places for values |
| Conn | The data of one request and of its response. Each part reads the conn and adds to it |

If you know another web framework, Section 20 gives the name of each part in Phoenix.

Phoenix makes the endpoint and the conn for you. For each new page, you write the other three parts: a route, a controller and a template. They go into a project, and you have none yet.

## 2. Build Two Pages

This section makes the project, and then adds two pages to it. The first page is `/hello/ann` from the diagram, and it needs no database. The second page shows a list from the database, so it needs a table first. You see a result after each step.

### Step 1: Make the Project

You need Elixir, and a PostgreSQL server on your computer with the user `postgres` and the password `postgres`. These commands install Phoenix, make a project with the name `shop`, and start it:

```console
mix archive.install hex phx_new
mix phx.new shop
cd shop
mix setup
iex -S mix phx.server
```

- `mix archive.install hex phx_new` installs the command `mix phx.new` for your user account.
- `mix phx.new shop` writes the files of the project. Answer `Y` when it asks to install the dependencies. For a different database user, change `config/dev.exs` after this command.
- `mix setup` gets the dependencies, creates the database, and builds the CSS and the JavaScript.
- `iex -S mix phx.server` starts the server inside the interactive shell of Elixir.

Now open <http://localhost:4000>, and you see the start page of Phoenix. The server must stay on, so use a second terminal for the next commands.

### Step 2: Add a Page

The start page came with the project, but the page `/hello/ann` needs three pieces of code from you. The first piece is a **route**, because the router must know which code to call. Open `lib/shop_web/router.ex`, find the line `get "/", PageController, :home`, and add this line below it:

```elixir
get "/hello/:name", HelloController, :show
```

The line means: for a GET request to `/hello/` and a name, call the action `show` of `HelloController`. The part `:name` matches any text in that place of the path, so the same route also works for `/hello/ben`.

`HelloController` does not exist yet, so the second piece is this controller. Put it into the new file `lib/shop_web/controllers/hello_controller.ex`:

```elixir
defmodule ShopWeb.HelloController do
  use ShopWeb, :controller

  def show(conn, %{"name" => name}) do
    render(conn, :show, name: name)
  end
end
```

The action gets two arguments: the conn, and a map with the parameters. The pattern takes the name `"ann"` from this map. Then `render` finds the template with the name `show`, and gives it the value `"ann"` as `name`.

You did not write `render` yourself. The line `use ShopWeb, :controller` gives the module this function, and the others that a controller needs. `mix phx.new` wrote the list of these functions into `lib/shop_web.ex`.

`render` needs a template, and this is the third piece. Put it into `lib/shop_web/controllers/hello_html.ex`:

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

The line `use ShopWeb, :html` gives the module the functions for templates. One of them is `~H`, which marks HTML inside Elixir code. When the template renders, Phoenix puts the value of `name` in the place of `{@name}`.

Nothing in the controller names the module `HelloHTML`, because Phoenix finds it by its name: it replaces `Controller` in `HelloController` with `HTML`. So use the same rule for the names of your own modules.

All three pieces are there now. Open <http://localhost:4000/hello/ann>, and the page says "Hello, ann!". You did not start the server again, because in development Phoenix compiles the changed files at the next request. The terminal of the server shows what happened:

```text
[info] GET /hello/ann
[debug] Processing with ShopWeb.HelloController.show/2
  Parameters: %{"name" => "ann"}
  Pipelines: [:browser]
[info] Sent 200 in 19ms
```

This is the way of the diagram. The router found the action and took the name from the path. Then the controller and the template made the page, and the answer went out with the status 200. The line `Pipelines` names a group of steps that ran before the controller. You can ignore it until Section 7, which explains it.

### Step 3: Make a Table in the Database

The page of step 2 needs no database, because the name is in the path. But a shop buys its products from suppliers, and the next page shows them. The suppliers must still be there when the server starts again, so they need a table in the database. Phoenix uses the library **Ecto** for the database, and Ecto changes the tables with **migrations**. This command writes an empty migration into `priv/repo/migrations/`:

```console
mix ecto.gen.migration create_suppliers
```

Open the new file, and fill in its function `change`:

```elixir
def change do
  create table(:suppliers) do
    add :name, :string
    add :email, :string

    timestamps(type: :utc_datetime)
  end
end
```

The file only describes the table. `mix ecto.migrate` runs the migration, and then the table exists:

```console
mix ecto.migrate
```

Your Elixir code does not know this table yet. A **schema** tells Ecto which struct belongs to it, so put this module into `lib/shop/inventory/supplier.ex`:

```elixir
defmodule Shop.Inventory.Supplier do
  use Ecto.Schema

  schema "suppliers" do
    field :name, :string
    field :email, :string

    timestamps(type: :utc_datetime)
  end
end
```

The table is still empty, and the page needs something to show. The terminal of the server is also an Elixir shell, so you can insert two rows there. First, `recompile()` loads the new module. Then `Shop.Repo`, the module of the project that talks to the database, inserts the rows:

```elixir
iex> recompile()
iex> Shop.Repo.insert!(%Shop.Inventory.Supplier{name: "Acme", email: "sales@acme.test"})
iex> Shop.Repo.insert!(%Shop.Inventory.Supplier{name: "Bolt", email: "hello@bolt.test"})
```

### Step 4: Show the Suppliers

The rows are in the table, but no code reads them yet. Put a function for this into a new module, `lib/shop/inventory.ex`:

```elixir
defmodule Shop.Inventory do
  alias Shop.Inventory.Supplier
  alias Shop.Repo

  def list_suppliers do
    Repo.all(Supplier)
  end
end
```

The rest is the same work as in step 2: a route, a controller and a template. The route goes below the route of the hello page:

```elixir
get "/suppliers", SupplierController, :index
```

The controller calls the new function, and then gives the suppliers to the template. Put it into `lib/shop_web/controllers/supplier_controller.ex`:

```elixir
defmodule ShopWeb.SupplierController do
  use ShopWeb, :controller

  alias Shop.Inventory

  def index(conn, _params) do
    suppliers = Inventory.list_suppliers()
    render(conn, :index, suppliers: suppliers)
  end
end
```

The template gets a list, so it must write one `<li>` for each supplier. `:for` repeats the element for this. Put the template into `lib/shop_web/controllers/supplier_html.ex`:

```elixir
defmodule ShopWeb.SupplierHTML do
  use ShopWeb, :html

  def index(assigns) do
    ~H"""
    <h1>Suppliers</h1>
    <ul>
      <li :for={supplier <- @suppliers}>{supplier.name}: {supplier.email}</li>
    </ul>
    """
  end
end
```

Open <http://localhost:4000/suppliers>, and the page shows the two suppliers:

```text
Suppliers
Acme: sales@acme.test
Bolt: hello@bolt.test
```

### What Happened

The request for the second page went this way:

1. The browser sent `GET /suppliers`, and the endpoint gave the request to the router.
2. The router found the route, and called the action `index` of `SupplierController`.
3. The action called `Inventory.list_suppliers/0`. This function read all rows of the table, and each row became a `%Supplier{}` struct.
4. The action gave the list to the template, and the template made one `<li>` for each supplier.
5. Phoenix sent the HTML to the browser.

The code is in two folders, because it has two layers. `lib/shop_web` holds the web layer: the router, the controllers and the templates. `lib/shop` holds the business layer. So the controller does not know that the suppliers are in a database, and `Shop.Inventory` does not know about HTTP. Phoenix calls a module such as `Shop.Inventory` a **context**.

### Where Each Section Goes Deeper

This was the whole way of a request, and each of the next sections takes one part of it:

| Part of the way | The question | Where |
| --- | --- | --- |
| The route | Which paths can a route match? | Section 3 |
| The controller | What can an action do with a request? | Section 4 |
| The template | How do you write larger pages? | Section 5 |
| The database | How does a user add a supplier with a form? | Section 6 |
| The line `Pipelines: [:browser]` | What runs before the controller? | Section 7 |
| The whole way | Which process runs it, and what happens after an error? | Section 13 |

Section 8 sends JSON in place of HTML. Sections 9 and 10 add users and their own data. Sections 11 and 12 show pages that change without a reload. Sections 14 to 19 are about the compiler, configuration, tests and deployment.

The shop shows its suppliers now, but only as a list. Nobody can open the page of one supplier, or add a new one.

## 3. Routes

Each of these new pages starts with a route, as the two pages of Section 2 did. This section shows what a route can match, and how the router selects one.

### The Parts of a Route

```elixir
get "/hello/:name", HelloController, :show
```

A route has a method, a path, a controller and an action. A part of the path that starts with `:` matches any text up to the next `/`. Its value goes into the parameters, and it is always a string. `mix phx.routes` lists all routes of the project. These are the first ones:

```text
GET     /                                      ShopWeb.PageController :home
GET     /hello/:name                           ShopWeb.HelloController :show
GET     /suppliers                             ShopWeb.SupplierController :index
```

A request that matches no route gets the status 404. For example, `/hello` with no name matches nothing here.

### The First Route That Matches Wins

The two new pages are a form for a new supplier, and the page of one supplier. These are their routes, and the next part adds them with one line:

```elixir
get "/suppliers/new", SupplierController, :new
get "/suppliers/:id", SupplierController, :show
```

The path `/suppliers/new` matches both lines. The router uses the first line that matches, in the order of the file. With the two lines in the other order, the router calls `show` with the ID `"new"`.

### `resources` Makes Eight Routes

Most things in an application need the same set of pages: a list, one item, a form for a new item, a form to change it, and the actions behind the forms. One line makes all these routes, in the correct order:

```elixir
resources "/suppliers", SupplierController
```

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

Put this line in the place of `get "/suppliers", SupplierController, :index`. Section 4 writes the action `show`, and Section 6 writes `new` and `create`. The option `only: [:index, :show]` makes only these routes, and `except: [:delete]` leaves one out.

### A Scope Groups Routes

Your routes are inside a block that `mix phx.new` wrote:

```elixir
scope "/", ShopWeb do
  pipe_through :browser

  get "/", PageController, :home
  get "/hello/:name", HelloController, :show
  resources "/suppliers", SupplierController
end
```

A **scope** gives a path prefix and a module prefix to a group of routes. Here the path prefix is `/`, so it adds nothing. The module prefix is `ShopWeb`, so `SupplierController` means `ShopWeb.SupplierController`. `pipe_through` names the steps that run before the controller (Section 7).

### Links to a Route With `~p`

A page links to other pages. `~p"/suppliers/#{supplier}"` is a path with a check at compile time. For a struct in the path, Phoenix uses its `id`. A path that matches no route gives a warning when the code compiles. For `~p"/supplier/7"`, the compiler prints:

```text
warning: no route path for ShopWeb.Router matches "/supplier/7"
```

`~p` is the sigil `sigil_p/2`, a macro. The [macros tutorial](../elixir-macros/index.md#syntax-that-calls-a-function-by-its-name) shows how a sigil calls a macro.

The check of `~p` looks only at the routes. `/suppliers/1` matches a route now, so the compiler prints no warning for it. The action `show` behind this route still does not exist.

## 4. Controllers

This section writes `show`, the action for the page of one supplier. It also shows what else an action can do with a request.

### The Parameters of a Request

The page of one supplier needs one more function in each module. `Shop.Inventory` reads one row:

```elixir
def get_supplier!(id), do: Repo.get!(Supplier, id)
```

The action takes the ID from the parameters:

```elixir
def show(conn, %{"id" => id}) do
  supplier = Inventory.get_supplier!(id)
  render(conn, :show, supplier: supplier)
end
```

And `ShopWeb.SupplierHTML` gets a template for it:

```elixir
def show(assigns) do
  ~H"""
  <h1>{@supplier.name}</h1>
  <p>Email: {@supplier.email}</p>
  """
end
```

For `/suppliers/1`, the parameters are `%{"id" => "1"}`. The keys and the values are strings, because they come from the browser. `Repo.get!/2` turns the string `"1"` into a number for the database. Parameters from a query string and from a form arrive in the same map: `/suppliers?page=2` gives `%{"page" => "2"}`.

An action selects its data with a pattern. A request that does not match the pattern raises `Phoenix.ActionClauseError`, and gets the status 400.

### When the Supplier Does Not Exist

Open `/suppliers/999999`. `Repo.get!/2` finds no row and raises `Ecto.NoResultsError`. Your code does nothing about it, and the browser still gets the correct status: Phoenix turns this exception into a 404. For `/suppliers/abc`, Ecto cannot make a number from the ID, and the status is 400.

In development, the page shows the exception and your source code. In production, it shows only "Not Found". Section 13 explains how an exception becomes a response.

### Functions That Build a Response

`render/3` is one of several functions that an action can use:

| Function | What it does |
| --- | --- |
| `render(conn, :show, key: value)` | Renders the template or the JSON function for the format of the request, and sends the response |
| `json(conn, map)` | Encodes the map as JSON and sends it |
| `text(conn, string)`, `html(conn, string)` | Sends text or HTML |
| `redirect(conn, to: path)` | Sends a 302 response with a `location` header |
| `put_status(conn, :created)` | Sets the status. It accepts an integer or an atom |
| `put_flash(conn, :info, message)` | Stores a message in the session, for the next page |
| `send_resp(conn, 204, "")` | Sends a response with no template |

### The Response Goes Out One Time

Data in Elixir does not change, so each of these functions returns a new conn. That is why an action often has a chain of calls with `|>`:

```elixir
conn
|> put_flash(:info, "Supplier created successfully.")
|> redirect(to: ~p"/suppliers/#{supplier}")
```

But a send is a side effect. `render/3`, `redirect/2` and `send_resp/3` give the response to the web server. After that, `put_resp_header/3` and `put_status/2` raise `Plug.Conn.AlreadySentError`. The last call of an action sends the response, and the action returns the conn.

`put_flash/3` stores a message for the next page, and no page of the shop has a place for this message. The pages that you wrote also have no navigation bar.

## 5. Templates and Components

Each page needs these two parts, so the pages must share them. This section first shows the rest of the template language, and then how pages share their parts.

### The Syntax of HEEx

The language inside `~H` is **HEEx**. It is HTML with Elixir expressions:

| Purpose | HEEx |
| --- | --- |
| Show a value | `{@name}` |
| Set an attribute | `class={@class}` |
| Show an element only when a condition is true | `<p :if={@error}>...</p>` |
| Repeat an element | `<li :for={item <- @items}>` |
| Call a component | `<.button>Save</.button>` |
| Give content to a slot of a component | `<:empty>No items.</:empty>` |

The data of a template is a map with the name **assigns**. `@name` reads the key `:name` from it. The action puts the key there: `render(conn, :show, name: name)`. If the key is not in the assigns, the render raises `KeyError`.

HEEx escapes each value. A supplier with the name `<script>` shows as text, and the browser does not run it.

### Function Components

The list of suppliers can appear on more than one page. A **function component** is a function that takes assigns and returns HEEx, as your templates do. `attr` and `slot` declare its inputs, and the compiler checks each call against them. This component goes into the new file `lib/shop_web/components/supplier_components.ex`:

```elixir
defmodule ShopWeb.SupplierComponents do
  use Phoenix.Component

  attr :suppliers, :list, required: true
  slot :empty, doc: "shown when the list is empty"

  def supplier_list(assigns) do
    ~H"""
    <ul :if={@suppliers != []}>
      <li :for={supplier <- @suppliers}>{supplier.name}: {supplier.email}</li>
    </ul>
    <p :if={@suppliers == []}>{render_slot(@empty)}</p>
    """
  end
end
```

Add the line `import ShopWeb.SupplierComponents` to `ShopWeb.SupplierHTML`, below `use ShopWeb, :html`. Its templates can then call the component, with a dot before the name:

```html
<.supplier_list suppliers={@suppliers}>
  <:empty>No suppliers yet.</:empty>
</.supplier_list>
```

With the two suppliers, the page shows the same list as before. With an empty list, it shows `No suppliers yet.`

### Components and Layouts of the Project

`mix phx.new` wrote a set of components into `lib/shop_web/components/core_components.ex`: `<.flash>`, `<.button>`, `<.input>`, `<.header>`, `<.table>`, `<.list>`, `<.icon>` and others. The file is your code, not a library. Change it as you need. Phoenix 1.8 styles these components with Tailwind CSS and daisyUI.

A **layout** is the HTML around a page. The project has two:

- `lib/shop_web/components/layouts/root.html.heex` holds the `<html>` and `<head>` elements. Phoenix puts each page into it.
- `<Layouts.app>` is a component with the navigation bar and the place for messages to the user. A page uses it as its outer element:

```elixir
def show(assigns) do
  ~H"""
  <Layouts.app flash={@flash}>
    <h1>{@supplier.name}</h1>
    <p>Email: {@supplier.email}</p>
  </Layouts.app>
  """
end
```

`@flash` holds the messages. Your action does not give this key: a step that runs before the controller puts it into the assigns (Section 7). The next section writes the first message.

### Templates in Files

A large template is easier to read in its own file. The line `embed_templates "supplier_html/*"` in `ShopWeb.SupplierHTML` compiles each file in that folder into a function with the name of the file. `show.html.heex` becomes `show/1`. The file holds only the HEEx, without `def` and `~H`.

The pages of the shop only read until now. Each supplier in the table still comes from the Elixir shell.

## 6. Forms and the Database

In this section, a user adds a supplier on a page. The application must then check the input, save the supplier, and show an error when a field is empty.

### A Changeset Checks the Input

Look at the simple way first, but do not add it to the shop. This function writes the input of the form into the table as it arrives:

```elixir
def create_supplier(attrs) do
  Repo.insert(%Supplier{name: attrs["name"], email: attrs["email"]})
end
```

But a user can send the form with an empty email, and the function saves this supplier too:

```elixir
iex> {:ok, supplier} = Shop.Inventory.create_supplier(%{"name" => "Cord", "email" => ""})
iex> supplier.email
""
```

The user sees no error, and the shop has no address for its orders to this supplier. So the input needs a check before the insert, and the check must keep the errors for the page. Ecto has a struct for both, the **changeset**: it holds the new values and the errors. The schema module gets a function that builds one:

```elixir
defmodule Shop.Inventory.Supplier do
  use Ecto.Schema
  import Ecto.Changeset

  schema "suppliers" do
    field :name, :string
    field :email, :string

    timestamps(type: :utc_datetime)
  end

  def changeset(supplier, attrs) do
    supplier
    |> cast(attrs, [:name, :email])
    |> validate_required([:name, :email])
  end
end
```

- `cast/3` takes the values for `name` and `email` from the input, and gives each one the type of its field. It ignores each other key. A user therefore cannot set a field that the form does not have.
- `validate_required/2` adds an error for each field that is empty.

Here the input has no email:

```elixir
iex> changeset = Shop.Inventory.Supplier.changeset(%Shop.Inventory.Supplier{}, %{"name" => "Cord"})
iex> changeset.valid?
false
iex> changeset.errors
[email: {"can't be blank", [validation: :required]}]
```

The changeset is only data. Nothing went to the database.

### The Context Saves the Supplier

`Shop.Inventory` gets two functions. The controller can then work without a word about `Repo`:

```elixir
def change_supplier(%Supplier{} = supplier, attrs \\ %{}) do
  Supplier.changeset(supplier, attrs)
end

def create_supplier(attrs) do
  %Supplier{}
  |> Supplier.changeset(attrs)
  |> Repo.insert()
end
```

`Repo.insert/1` saves a changeset with no errors and returns `{:ok, supplier}`. For a changeset with errors, it does not ask the database, and returns `{:error, changeset}`.

### Two Actions: Show the Form, and Read It

The action `new` shows an empty form, and the action `create` gets the input. Add both to `SupplierController`, with the line `alias Shop.Inventory.Supplier` at its top:

```elixir
def new(conn, _params) do
  changeset = Inventory.change_supplier(%Supplier{})
  render(conn, :new, changeset: changeset)
end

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

The template builds the form from the changeset:

```elixir
def new(assigns) do
  ~H"""
  <Layouts.app flash={@flash}>
    <h1>New Supplier</h1>
    <.form :let={f} for={@changeset} action={~p"/suppliers"}>
      <.input field={f[:name]} label="Name" />
      <.input field={f[:email]} label="Email" />
      <.button>Save</.button>
    </.form>
  </Layouts.app>
  """
end
```

`:let={f}` gives the form a name inside the template, and `f[:name]` is the field with its value and its errors. `<.input>` shows both.

The form takes its name from the struct in the changeset: `Supplier` gives `supplier`. The browser sends the fields `supplier[name]` and `supplier[email]`, and Phoenix makes one map from them. That is why `create` finds its data under the key `"supplier"`.

Open <http://localhost:4000/suppliers/new>, and try two cases:

| You send | What happens |
| --- | --- |
| A name and no email | `create_supplier/1` returns `{:error, changeset}`. The action renders the form again, with your name in it and "can't be blank" under the email |
| A name and an email | `create_supplier/1` returns `{:ok, supplier}`. The browser goes to the page of the new supplier, and the layout shows the message "Supplier created successfully." |

### A Generator Writes All of This

You wrote a migration, a schema, a context, a controller and templates. Each new table needs the same set, so Phoenix has a generator for it. `mix phx.gen.html` writes all these files, with the pages to edit and to delete an item, and with tests.

To use it for the suppliers, first take your own version away. Delete the table and the files, and then run the generator:

```console
mix ecto.rollback
rm priv/repo/migrations/*_create_suppliers.exs
rm -r lib/shop/inventory lib/shop/inventory.ex
rm lib/shop_web/controllers/supplier_controller.ex
rm lib/shop_web/controllers/supplier_html.ex
mix phx.gen.html Inventory Supplier suppliers name:string email:string
mix ecto.migrate
```

`Inventory` is the context, `Supplier` is the schema, and `suppliers` is the table. The generator asks you to add the line `resources "/suppliers", SupplierController` to the router, which you have already. The code that it writes has the same shape as yours. The rest of this tutorial uses the generated version.

### The Rule for a Context

A context holds the public functions of one business area. These are the functions that the generator wrote for the suppliers:

| Function | Returns |
| --- | --- |
| `list_suppliers()` | A list of suppliers |
| `get_supplier!(id)` | A supplier, or raises `Ecto.NoResultsError` |
| `create_supplier(attrs)` | `{:ok, supplier}` or `{:error, changeset}` |
| `update_supplier(supplier, attrs)` | `{:ok, supplier}` or `{:error, changeset}` |
| `delete_supplier(supplier)` | `{:ok, supplier}` or `{:error, changeset}` |
| `change_supplier(supplier, attrs)` | A changeset for a form |

Controllers call only these functions. Only the context calls `Repo`. A context needs no interface and no container for dependencies: the caller uses the module name.

### Ecto Next to Phoenix

Ecto is a separate library, not a part of Phoenix. You used all four parts. You did not write a query, because `Repo.all(Supplier)` made it from the schema:

| Part | Job | Does it touch the database |
| --- | --- | --- |
| Schema | Maps a table to a struct | no |
| Changeset | Casts and validates changes to a struct | no |
| Query | Builds a SQL query as data | no |
| Repo | Runs inserts, updates, deletes and queries | yes |

The [Ecto tutorial](../ecto/index.md) explains each part, with associations, transactions and migrations. A Phoenix project adds three things around Ecto.

**The repo.** `mix phx.new` wrote the module `Shop.Repo`. `config/dev.exs` and `config/test.exs` hold the database of each environment, and `config/runtime.exs` reads `DATABASE_URL` in production:

```elixir
defmodule Shop.Repo do
  use Ecto.Repo,
    otp_app: :shop,
    adapter: Ecto.Adapters.Postgres
end
```

**The pool.** `Shop.Repo` keeps a pool of open database connections, 10 by default. Each query takes one connection for the time of the query. A request that holds a connection in a long transaction keeps it from the other requests. When all connections are busy, the next query waits in the queue of the pool.

**The package `phoenix_ecto`.** It connects the two libraries:

| Part | What it does |
| --- | --- |
| `Plug.Exception` for Ecto errors | `Ecto.NoResultsError` gives 404, `Ecto.CastError` and `Ecto.Query.CastError` give 400, and `Ecto.StaleEntryError` gives 409 (Section 13) |
| `Phoenix.HTML.FormData` for `Ecto.Changeset` | `to_form(changeset)` turns a changeset into a form, with the errors of each field |
| `Phoenix.Ecto.CheckRepoStatus` | In development, a page with the status 503 and a button, when the database does not exist or a migration has not run |
| `Phoenix.Ecto.SQL.Sandbox` | Lets a test with a real browser use the database transaction of that test |

The form works now, and the next page shows its message. None of your actions gives `@flash` to the layout, because a step before the controller does this. Section 5 named this step, but you did not see it yet.

## 7. Plugs and Pipelines

The log of step 2 had the line `Pipelines: [:browser]`. This is the group of steps that ran before your controller. This section shows them, and how you add your own.

### A Plug Is a Function From Conn to Conn

A **plug** is a function that takes a conn and options, and returns a conn. This one puts the name of the shop into the assigns:

```elixir
def put_shop_name(conn, _opts) do
  assign(conn, :shop_name, "Green Tea Shop")
end
```

Write it into `ShopWeb.Router`, and add the line `plug :put_shop_name` at the end of the block `pipeline :browser`. Each template behind this pipeline can now show `{@shop_name}`, and no action has to pass it.

Other frameworks call this part middleware. Middleware gets the next handler and calls it. A plug gets only the conn and returns it, and Phoenix calls the next plug. Section 20 compares the two.

### The `:browser` Pipeline

A **pipeline** is a named list of plugs. `mix phx.new` wrote this one into the router:

```elixir
pipeline :browser do
  plug :accepts, ["html"]
  plug :fetch_session
  plug :fetch_live_flash
  plug :put_root_layout, html: {ShopWeb.Layouts, :root}
  plug :protect_from_forgery
  plug :put_secure_browser_headers
  plug :put_shop_name
end
```

The plugs run from the top to the bottom, for each route in a scope with `pipe_through :browser`:

| Plug | What it does |
| --- | --- |
| `accepts` | Selects the format of the response. A request that accepts no HTML gets the status 406 |
| `fetch_session` | Reads the session, a small signed cookie with data about this browser |
| `fetch_live_flash` | Reads the message that `put_flash/3` stored for this page, and puts it into the assign `flash` |
| `put_root_layout` | Selects the HTML around the page (Section 5) |
| `protect_from_forgery` | Checks each form for a secret token, the CSRF token, so that another website cannot send a form in the name of your user. `<.form>` adds the token. A form without it gets the status 403 |
| `put_secure_browser_headers` | Adds four security headers to the response |
| `put_shop_name` | Your plug |

The endpoint is a list of plugs too. Its plugs run for all requests, and its last plug is the router. Even a controller is a plug: the router calls `SupplierController.call(conn, :show)`, and `call/2` calls the action. So the whole way of a request is one chain of functions, and each one takes a conn and returns a conn.

### What the Conn Holds

The conn is a struct, `%Plug.Conn{}`. These are its most important fields:

| Field | Contents |
| --- | --- |
| `method`, `request_path`, `path_info` | `"GET"`, `"/suppliers/7"`, `["suppliers", "7"]` |
| `req_headers` | a list of `{name, value}` tuples, with the names in lower case |
| `query_params`, `body_params`, `path_params` | the parameters from each source |
| `params` | all parameters in one map with string keys. A body parameter wins over a query parameter with the same name, and a path parameter wins over both. The merge is shallow: a nested map from the body replaces the nested map from the query with the same key |
| `assigns` | your own data for this request, such as `shop_name` |
| `private` | the data of the libraries, such as `:phoenix_endpoint` and `:phoenix_format` |
| `status`, `resp_headers`, `resp_body` | the response |
| `halted` | `true` after `halt/1`. The next plugs do not run (Section 8) |
| `state` | `:unset` at the start, `:set` after a plug sets a response, `:sent` after the send. Also `:set_chunked`, `:set_file`, `:file`, `:chunked` and `:upgraded` |

For example, a client sends `POST /suppliers?supplier[name]=query&page=2` with the form body `supplier[email]=body`. The `"supplier"` map of the body replaces the whole `"supplier"` map of the query, so the name is lost:

```elixir
conn.params
#=> %{"page" => "2", "supplier" => %{"email" => "body"}}
```

`params`, `query_params`, `body_params` and `req_cookies` hold a `%Plug.Conn.Unfetched{}` struct until a plug fetches them. In the shop, two plugs of the endpoint fetch them before the router runs. `Phoenix.LiveDashboard.RequestLogger` fetches the query parameters and the cookies, and `Plug.Parsers` reads the body. Section 13 shows all plugs of the endpoint.

The pipeline `:browser` is for a browser. It refuses a request that accepts no HTML, and a POST without the token of a form. Not each client of the shop can work in this way.

## 8. A JSON API

A partner of the shop sends its orders from a program. This program has no form: it sends JSON and expects JSON back. So the way of the request stays the same, but the template, the errors and the check of the sender are different.

### Make the API

A generator writes the files for a JSON API:

```console
mix phx.gen.json Orders Order orders reference:string total:decimal
mix ecto.migrate
```

It writes the context `Shop.Orders`, a controller and a module for the JSON. It does not write the route. Add this scope to the router:

```elixir
scope "/api", ShopWeb do
  pipe_through :api

  resources "/orders", OrderController, except: [:new, :edit]
end
```

The pipeline `:api` is in the new project already. It has one plug, `plug :accepts, ["json"]`. An API needs no page with a form, so the routes `:new` and `:edit` are left out.

Now the partner can send an order:

```console
curl -H "content-type: application/json" \
  -d '{"order": {"reference": "A-1", "total": "19.90"}}' \
  http://localhost:4000/api/orders
```

```text
{"data":{"id":1,"total":"19.90","reference":"A-1"}}
```

If the response is a 500 with `protocol Jason.Encoder not implemented for Decimal`, run `mix deps.compile jason --force` and start the server again. `mix phx.new` can compile the JSON library before the library for decimals, and then the JSON library leaves out its support for them.

### The Controller and Its JSON Module

These are two of the actions that the generator wrote:

```elixir
defmodule ShopWeb.OrderController do
  use ShopWeb, :controller

  alias Shop.Orders
  alias Shop.Orders.Order

  action_fallback ShopWeb.FallbackController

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
end
```

`show` has the same code as the action of the suppliers. But the pipeline `:api` accepts only JSON, so `render(conn, :show, order: order)` calls `ShopWeb.OrderJSON.show/1`, not an HTML module. Here, Phoenix replaces `Controller` in the name with `JSON`. The JSON module turns the data into maps, and Phoenix encodes the maps:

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

### Errors Go to a Fallback Controller

`create` has no code for an order that is not valid. `create_order/1` then returns `{:error, changeset}`, the `with` returns this tuple, and so does the action. The line `action_fallback ShopWeb.FallbackController` says what happens with a result that is not a conn: Phoenix gives it to this controller.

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

### A Plug That Stops the Request

Each program that knows the address can send orders now. The partner must send a secret key. A check for all order routes belongs into the pipeline `:api`, before the controller.

This plug is a module, not a function. A module plug has two functions: `init/1` prepares the options, and `call/2` does the work. Put it into `lib/shop_web/plugs/require_api_key.ex`:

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

The plug goes into the pipeline:

```elixir
pipeline :api do
  plug :accepts, ["json"]
  plug ShopWeb.Plugs.RequireApiKey
end
```

And the key goes into the configuration. In development, it is this line at the end of `config/dev.exs`. Start the server again after this change:

```elixir
config :shop, :partner_api_key, "dev-key"
```

Add the same line with `"test-key"` to `config/test.exs`. Section 15 shows the line for production. The generated tests of the orders must send the key too. In `test/shop_web/controllers/order_controller_test.exs`, the block `setup` runs before each test. Change it to this:

```elixir
setup %{conn: conn} do
  conn =
    conn
    |> put_req_header("accept", "application/json")
    |> put_req_header("authorization", "Bearer test-key")

  {:ok, conn: conn}
end
```

These points are important in the code of the plug:

- `["Bearer " <> given]` is a pattern. It matches a list with exactly one header value that starts with `"Bearer "`, and binds the rest of the string to `given`.
- `Plug.Crypto.secure_compare/2` compares in constant time, so the response time does not show how much of the token was correct.
- `Phoenix.Controller.json/2` sends the response. `halt/1` then tells the pipeline to stop. A plug that sends a response and does not halt lets the next plugs run on a conn that is already sent.
- Read a secret in `call/2`, as this plug does, and not in `init/1`. In production, `init/1` runs when the code compiles, so it keeps the value of the build machine. Section 14 shows the reason.

A request without the key now gets a 401, and the controller does not run:

```text
curl http://localhost:4000/api/orders
{"error":"unauthorized"}

curl -H "authorization: Bearer dev-key" http://localhost:4000/api/orders
{"data":[{"id":1,"total":"19.90","reference":"A-1"}]}
```

### Where a Request Stops

Not each request reaches the template or the JSON module. This table shows where the requests of this tutorial stop:

| Request | Where it stops | Status |
| --- | --- | --- |
| `GET /suppliers/7` | The template renders the page | 200 |
| `POST /api/orders` with a valid order | `OrderJSON.show/1` renders the order | 201 |
| `POST /api/orders` with an invalid order | `FallbackController` renders the errors | 422 |
| `POST /api/orders` without the key | `RequireApiKey` sends the response and halts. The controller does not run | 401 |
| `GET /nope` | The router finds no route and raises. No pipeline runs | 404 |
| `GET /suppliers/999999` | The context raises `Ecto.NoResultsError` inside the controller | 404 |
| `POST /suppliers` from a form without the CSRF token | `protect_from_forgery` in the `:browser` pipeline raises | 403 |
| `GET /api/orders/new` with the key | The routes have no `:new`, so the path matches `/api/orders/:id` with the ID `"new"`. Ecto raises `Ecto.Query.CastError` | 400 |

The key tells the shop which program sent an order. A page has no key, so the shop does not know who opens it.

## 9. Authentication

This becomes a problem when the shop gets products, because each product belongs to one user. The shop therefore needs users who log in. `mix phx.gen.auth` writes a full authentication system into the project:

```console
mix phx.gen.auth Accounts User users --live
mix deps.get
mix ecto.migrate
```

Start the server again, and open <http://localhost:4000/users/register>. After you register, the application sends an email with a link. In development, no email leaves your computer: open <http://localhost:4000/dev/mailbox> to read it. The link logs you in.

### How a Page Knows Its User

The log-in stores a token in the session. The generator added one plug to the pipeline `:browser`, which reads it:

```elixir
plug :fetch_current_scope_for_user
```

The plug finds the user of the token in the database, and puts a struct with the user into the assign `current_scope`. For a visitor without a log-in, `current_scope` is `nil`. This scope is not a `scope` block of the router. It is a struct that says who sent the request.

The plug does not stop anybody. A second plug does that. The generator wrote it into `lib/shop_web/user_auth.ex`:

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

It works as the plug for the API key does: with no user, it sends a response and halts. The response is a redirect to the log-in page. `maybe_store_return_to/1` stores the path in the session, so that the user comes back to the same page after the log-in.

A `scope` block of the router can run more than one pipeline or plug. Each page in this block needs a log-in:

```elixir
scope "/", ShopWeb do
  pipe_through [:browser, :require_authenticated_user]

  post "/users/update-password", UserSessionController, :update_password
end
```

The suppliers stay open to each visitor in this tutorial. To protect them too, move the line `resources "/suppliers", SupplierController` into this block. A visitor without a log-in then goes to the log-in page. The tests of the suppliers then need the line `setup :register_and_log_in_user` (Section 16).

### What the Generator Wrote

| File | Contents |
| --- | --- |
| `lib/shop/accounts.ex` | The context: register, log in, change the email or the password |
| `lib/shop/accounts/user.ex`, `user_token.ex` | Schemas. Session tokens and log-in tokens live in the database |
| `lib/shop/accounts/scope.ex` | The struct in `current_scope` (Section 10) |
| `lib/shop/accounts/user_notifier.ex` | The emails for log-in links and email changes |
| `lib/shop_web/user_auth.ex` | The plugs, and the same checks for LiveView (Section 11) |
| `lib/shop_web/live/user_live/` | Pages to register, log in, confirm and change the settings |
| `lib/shop_web/controllers/user_session_controller.ex` | The controller that writes and deletes the session cookie |
| tests | Tests for all of the above |

- The default log-in sends a link by email. The log-in page also has a form for a password, for a user who set one.
- `--live` writes the pages of the log-in as LiveViews (Section 11). `--no-live` writes controllers and templates. Without one of the two flags, the generator asks.
- The settings page accepts a user only after a log-in in the last 10 minutes. A session from an older log-in cannot change the email or the password.

The code is in your project, not in a library. To change the log-in, you edit it. For a security fix, read the release notes of `phx.gen.auth` and change your copy.

`require_authenticated_user` gives the same answer for each user with an account. It does not check whose data a page shows.

## 10. Scopes: Data That Belongs to a User

All users see the same suppliers, so this was no problem until now. But each product belongs to the user who made it, and no other user can see or change it. Ann adds a lamp, and Ben adds a desk. The simple way to read one product is the function that you know from the suppliers:

```elixir
def get_product!(id), do: Repo.get!(Product, id)
```

Ann has the page of the lamp open. In the address, Ann changes the ID of the lamp to the ID of the desk. The function then gets this ID:

```elixir
iex> Shop.Catalog.get_product!(desk.id).name
"Desk"
```

Ann now sees the product of Ben. The log-in does not stop this, because Ann is logged in. The query does not stop it either, because it gets only the ID and not the user. So each query for products must know the user, and Phoenix 1.8 has a standard way for this, the **scope**.

### The Scope Goes Into Each Context Function

This scope has the same name as the block of the router, but it is a struct that describes the caller. You know it already: `fetch_current_scope_for_user` puts one into `current_scope`. It has one field, `user`, and `mix phx.gen.auth` wrote it into `lib/shop/accounts/scope.ex`. The generator also registered it in `config/config.exs`:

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

The later generators read this configuration. `access_path` says where the ID of the user is in the struct, and `schema_key` names the column for this ID in each new table. This generator writes products and their pages:

```console
mix phx.gen.live Catalog Product products name:string price:decimal stock:integer
mix ecto.migrate
```

The generator prints four lines for the router. Put them into the block `live_session :require_authenticated_user`, which `mix phx.gen.auth` wrote. Section 11 explains this block and the pages.

Because of `default: true` in the configuration, each function of the new context takes the scope as its first argument. `get_product!/2` looks for the ID and the user together, so the ID of the desk finds no row for Ann:

```elixir
def get_product!(%Scope{} = scope, id) do
  Repo.get_by!(Product, id: id, user_id: scope.user.id)
end
```

The list and the update use the scope too:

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

`broadcast_product/2` tells other open pages about the change. Section 12 shows it.

### What the Scope Protects

These calls use the lamp of Ann and the desk of Ben again. Each call has the scope of Ann:

| Call | Result |
| --- | --- |
| `list_products(ann)` | Only the lamp |
| `get_product!(ann, desk.id)` | Raises `Ecto.NoResultsError`, which gives 404. The page does not tell Ann that the desk exists |
| `update_product(ann, desk, %{stock: 0})` | Raises `MatchError` |
| `list_products(nil)`, for a guest | Raises `FunctionClauseError`, because `nil` is not a `%Scope{}` |

- Each generated function takes the scope, and no version without the scope exists. A developer cannot forget the filter for the owner.
- `true = product.user_id == scope.user.id` is an assertion. If a bug gives the product of another user, the match raises `MatchError`, and the request crashes. The code does not continue with wrong data.
- From now on, each generator adds a scope. For data with no owner, add the flag `--no-scope` to the command. The suppliers and the orders have no scope, because you made them before `mix phx.gen.auth`.

### The Schema Takes the Owner From the Scope

The table of the products has a column `user_id`. The changeset fills it from the scope:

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

`user_id` is not in the list of `cast/3`. A form therefore cannot set the owner of a product.

The context protects the products now, and the same command wrote their pages. But it wrote no controller, so no action answers a request for `/products`.

## 11. LiveView in a Phoenix Application

The pages of the products are **LiveViews**. After a page of a controller is in the browser, the work of the server is done. A LiveView stays connected to the server, so it can change without a reload.

The state of such a page lives in a **process** on the server. A process is the unit that runs code in Elixir. It is much smaller than a thread of the operating system, it has its own memory, and it can wait for messages. The first request is a normal HTTP GET, and the server sends a full HTML page. Then the JavaScript client of the page opens a WebSocket, and the server starts a process for the page. Each browser event goes to that process, and the process sends back only the dynamic values of the template that changed.

The [Phoenix LiveView tutorial](../phoenix-liveview/index.md) starts from zero, and explains the life cycle, the events, streams and the JavaScript commands. This section shows only the parts that a Phoenix project adds.

### A Page That Starts Two Times

This is the function `mount/3` of the list of products. LiveView calls it to start the page. `socket` is for a LiveView what the conn is for a controller: a struct with the assigns of the page. It is not the WebSocket:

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

`mount/3` runs two times: one time for the HTTP request, and one time in the process of the page. `stream/3` sends the products to the browser, and the process does not keep them in its memory. `connected?(socket)` is `false` in the first call. The page subscribes to changes only in the second call, because only this process lives on and can receive them.

### Two Connections, Two Checks of the User

In Section 9, one plug in the router protected a page. For a LiveView, this is not enough, because the two calls of `mount/3` come from two requests. The requests take different ways through the application:

- `socket "/live", Phoenix.LiveView.Socket` in the endpoint accepts the WebSocket. The `connect_info: [session: @session_options]` option gives the LiveView the session cookie.
- A `live` route is a GET route to `Phoenix.LiveView.Plug`. `mix phx.routes` shows it as a GET line, and `route_info/4` returns `plug: Phoenix.LiveView.Plug` for `/products`.
- The endpoint takes the WebSocket request itself. The plug `socket_dispatch`, at the start of the endpoint, does this. The request never reaches the router, so the `:browser` pipeline and `require_authenticated_user` do not run for it.
- An `on_mount` hook is a function that runs before `mount/3`. It checks the user for the WebSocket.

This diagram shows the two ways:

![Two paths for one LiveView page. First, the HTTP GET /products goes through the endpoint plugs, the router, the browser pipeline and require_authenticated_user, and Phoenix.LiveView.Plug renders the page with mount/3, where connected? is false. Second, the WebSocket to /live/websocket stops at socket_dispatch, the first plug of the endpoint. Phoenix.LiveView.Socket starts a LiveView process. The on_mount hook require_authenticated checks the user, and mount/3 runs again with connected? true. The router pipeline does not run for the WebSocket.](images/liveview-two-paths.svg)

The products of the shop need a logged-in user. A `live_session` is a group of LiveView routes with the same `on_mount` hooks. The router puts the routes of the products behind both checks:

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
| `lib/shop/catalog.ex` and `lib/shop/catalog/product.ex` | The context and the schema (Sections 6 and 10) |
| `test/shop_web/live/product_live_test.exs` | Tests with `Phoenix.LiveViewTest` (Section 16) |

Each open page has its own process. Suppose that Ann has the list of products open on a laptop and on a phone, and deletes a product on the laptop. The event goes only to the process of the laptop page. The process of the phone page does not know about it.

## 12. PubSub, Channels, and Presence

The context must therefore tell both processes. It calls `broadcast_product/2` after each change, and each page called `Catalog.subscribe_products/1` in `mount/3`. This section shows how the two work together, and what Phoenix has for clients that are not LiveView pages.

### PubSub

`Phoenix.PubSub` sends a message to all processes that subscribe to a **topic**, a string that you choose. These are the two functions of the `Catalog` context:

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
- A **node** is one running copy of the application. When more than one node runs and the nodes form a cluster (Section 19), PubSub delivers the message on all of them. It uses the `:pg` module of Erlang and needs no Redis.

This is the function of the list page that gets the messages. It reads the list again and sends it to the browser:

```elixir
def handle_info({type, %Shop.Catalog.Product{}}, socket)
    when type in [:created, :updated, :deleted] do
  {:noreply,
   stream(socket, :products, list_products(socket.assigns.current_scope), reset: true)}
end
```

This diagram shows the way from the click of Ann on the laptop to the change on the phone:

![Ann has the product list open on a laptop and on a phone, and each page has a LiveView process that subscribes to the topic user:1:products. Ann deletes a product on the laptop. The Catalog context deletes the row and broadcasts a message. PubSub sends it to both processes, and each process sends the change to its browser.](steps/product-change.svg)

### Channels

Channels are topics over a WebSocket, for clients that are not LiveView pages, such as a mobile app. This command writes one:

```console
mix phx.gen.channel Room
```

Answer `Y` when it asks for the socket handler, and add the lines that it prints to `lib/shop_web/endpoint.ex`. The module `ShopWeb.RoomChannel` answers the clients:

- `join/3` runs when a client joins a topic, and accepts or refuses the client. The payload is the data that the client sends, and `socket` holds the state of this client.
- `handle_in/3` runs for each message of a client. `"ping"` sends an answer to this client only, and `"shout"` sends the message to all clients on the topic.

Only `authorized?/1` is different from the generated code:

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

The generator wrote `defp authorized?(_payload), do: true`. With Elixir 1.20, the type checker then warns. `mix precommit`, the command that runs all checks (Section 21), stops on this warning:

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

This code block leaves out the comments of the generated file. The client joins `"room:42"`, but `join/3` has a clause only for `"room:lobby"`. The join raises `FunctionClauseError` in the channel process, and the client gets `{"reason": "join crashed"}`. The client also sends the empty payload `{}`, and `authorized?/1` needs a name. Change the line before you use the file:

```javascript
let channel = socket.channel("room:lobby", {name: "Ann"})
```

Then remove the `//` before `import "./user_socket.js"` in `assets/js/app.js`, and open a page of the shop. The console of the browser shows `Joined successfully`.

- Each WebSocket connection is one process. Each topic that the client joins is one more process.
- A crash in one channel process ends only that topic. The WebSocket and the other topics of the client stay open.

### Presence

`Phoenix.Presence` tracks which users are on a topic, for example "who is online". The nodes send this data to each other at a short interval. They hold it in a CRDT, a data structure that two nodes can merge without a conflict. Presence therefore needs no central database.

Each LiveView and each channel runs in its own process, so a crash in one of them does not stop the others. Section 4 showed an exception in a normal request too, but only the status 404 that the browser got. It did not show what else stops with this request.

## 13. Inside One Request

You know all the parts that a request meets. This section puts them in their exact order, and shows which process runs them, and what happens when one of them raises an exception.

### The Path of a Request

**Bandit** is the web server of new Phoenix applications, and it runs inside your application. This is the way of `GET /suppliers/7`, from the network to Bandit and back. The functions with `__` in their names are the compiled router (Section 14):

![The path of GET /suppliers/7 in one Bandit connection process. Bandit reads the request and builds the conn. ShopWeb.Endpoint runs the plugs for every request: socket_dispatch, Plug.Static, Plug.RequestId, Plug.Telemetry, Plug.Parsers, Plug.Session and others. ShopWeb.Router matches the route and runs the browser pipeline. SupplierController.show calls Inventory.get_supplier!, which runs the SQL query in the same process with a connection from the Repo pool. SupplierHTML.show renders the template, send_resp sends the response, and Bandit writes it to the socket.](images/request-path.svg)

1. **Bandit** reads the request from the network connection and builds a `%Plug.Conn{}`. All the next steps run in the process of the connection.
2. **The endpoint**, `ShopWeb.Endpoint`, puts the secret key base and the script name into the conn. Then it runs the plugs for every request.
3. **The router**, `ShopWeb.Router`, matches the method and the path. It runs the plugs of the pipeline for the route, and then calls the controller.
4. **The controller action** calls a context, and then calls `render/3`.
5. **The view module**, for example `SupplierHTML`, turns the assigns into HTML, or into a map for JSON. `render/3` sends the response.
6. **Bandit** writes the response to the same connection. On a keep-alive connection, the same process then waits for the next request.

### The Endpoint

The endpoint is the first module of your application that gets the request. This is the whole file of the shop. The line `socket "/socket", ShopWeb.UserSocket` belongs to the channels of Section 12, and `mix phx.new` wrote the rest:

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

One of these plugs uses **Telemetry**, a library for measurements. Code emits an event with a name, such as `[:phoenix, :endpoint, :stop]`, and with values, such as the duration. A **handler** is a function that runs for each event with this name, for example to count the requests.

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

In development, `code_reloading?` is `true`, and three more plugs run after `Plug.Static`. Section 18 explains them.

### One Process for Each Connection

You met the process of a LiveView in Section 11. A normal request runs in a process too: one process runs all six steps of the first list in this section.

Bandit is written in Elixir, on the socket server Thousand Island. By default, Thousand Island runs 100 acceptor processes, which wait for new connections. Each accepted connection gets its own process, and that process runs the whole plug pipeline.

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

The main limit on concurrency is the database pool: the `pool_size` option of the `Repo`. The default of Ecto is 10 connections, and `config/runtime.exs` reads `POOL_SIZE` in production. Phoenix itself has no option for the number of threads or workers.

### What Happens When a Handler Raises an Exception

In the last diagram, one request of Ann ended with a 404 page. For `GET /suppliers/999999`, these steps run:

1. `Inventory.get_supplier!/1` raises `Ecto.NoResultsError` in the process of the connection.
2. The controller raises the error again inside a `Plug.Conn.WrapperError`, which also holds the conn at that time.
3. `ShopWeb.Endpoint.call/2` catches the error. `Phoenix.Endpoint.RenderErrors` gets the status from the `Plug.Exception` protocol: 404 for this error. It renders `ErrorHTML` or `ErrorJSON` for the format of the request, and sends the response.
4. It raises the original exception again. Bandit catches it, and writes it to the log only for a status from 500 to 599. Then Bandit closes the connection, and the process of the connection ends.

The other connections do not see the error. The status comes from the exception. An exception can have a field `plug_status`, and Phoenix uses its value as the status:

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

### The Supervision Tree

The process of a connection is one of many processes in the application. A **supervisor** is a process that starts other processes, and starts them again after a crash. `lib/shop/application.ex` names the processes of the shop, in the order of their start:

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

## 14. What the Compiler Writes

The router, the pipelines and the templates look like lists of data. Phoenix does not read these lists for each request. When the project compiles, macros turn them into functions. You can skip this section now, and come back when you meet one of its two surprises: an `init/1` that keeps an old value, or a template that raises later than you expect.

### The Router Becomes One Function

The router is a DSL. Each `get`, `resources` and `pipe_through` line adds a value to a module attribute. At the end of the module, a `@before_compile` hook reads the values and writes the functions. The [macros tutorial](../elixir-macros/index.md#6-a-dsl-collects-values-then-writes-functions) shows this pattern in a small router.

![Left: the route lines of ShopWeb.Router. Right: the functions that the hook writes. __match_route__/3 has one clause for each route, in the order of the router, and a last clause that returns :error. Each clause matches the method and the list of path segments, and returns the pipeline function, the controller and the action. Each different pipe_through list becomes one private function, such as __pipe_through0__/1 for the browser pipeline. call/2 decodes the path, calls __match_route__/3, runs the pipeline function and calls the controller, or raises NoRouteError.](images/router-compiled.svg)

A request selects a route with one pattern match on the method and the list of path segments. Phoenix does not loop over a list of routes when the program runs. The match is one call of `__match_route__/3`, and the compiler of the BEAM, the virtual machine of Elixir, optimises its clauses as for any other function. The clauses keep the order of the router. The first clause that matches wins. `/suppliers/new` reaches `:new` only because `resources` defines `new` before `show`. A hand-written `get "/suppliers/:id"` above it takes `/suppliers/new` as an `:id`.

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
- Three private functions, `__pipe_through0__/1` to `__pipe_through2__/1`, hold the pipelines. Each different `pipe_through` list gets one function. `Plug.Builder` compiles it, as the next part shows.
- `call/2` decodes the path segments and calls `__match_route__/3`. A match gives the pipeline function and the controller. `:error` raises `Phoenix.Router.NoRouteError`.

</details>

### A Pipeline Becomes Nested `case` Expressions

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

### A Template Becomes Static and Dynamic Parts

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

- `greeting/1` returns a `%Phoenix.LiveView.Rendered{}` struct, not HTML. The dynamic function reads the assigns later, when the template renders. Therefore, `greeting(%{})` returns a struct, and the `KeyError` for `@name` comes only from `to_iodata/1`. The argument `false` of the dynamic function asks for all values, not only for those that changed.
- The `phx-r` attribute marks the root tag of the template for LiveView. `config/config.exs` selects its name with `root_tag_attribute: "phx-r"`.
- The result is **iodata**: a nested list of strings. Bandit writes the list to the socket and never joins the strings into one large string.
- LiveView sends the static parts to the browser one time. After that, it sends only the dynamic values that changed (Section 11).
- In development, `config/dev.exs` sets `debug_heex_annotations` and `debug_attributes`. The static parts then contain HTML comments with the source file and line, and a `data-phx-loc` attribute:

```text
["<!-- <ShopWeb.Greeting.greeting> lib/shop_web/components/greeting.ex:5 (shop) --><p data-phx-loc=\"6\" phx-r>Hello ",
 "</p><!-- </ShopWeb.Greeting.greeting> -->"]
```

## 15. Configuration

The shop now has settings in several places: the database, the API key, the scopes. This section shows which file to use for a setting, and when Phoenix reads it.

| File | When it runs | Use it for |
| --- | --- | --- |
| `config/config.exs` | When the project compiles, in all environments | Values that do not change between environments |
| `config/dev.exs`, `test.exs`, `prod.exs` | When the project compiles, for one environment | Settings for that environment |
| `config/runtime.exs` | When the system starts, also in a release | Secrets and environment variables |

A **release** is one folder with the compiled application, for a server (Section 19). `MIX_ENV` selects the environment: `dev`, `test` or `prod`. Compare `ASPNETCORE_ENVIRONMENT` with `appsettings.{Environment}.json`, and a Django settings module for each environment.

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
| `PARTNER_API_KEY` | The key for `RequireApiKey` (Section 8). You add this line yourself: `config :shop, :partner_api_key, System.fetch_env!("PARTNER_API_KEY")` |

`PHX_HOST` is more than a label. `Plug.SSL` redirects an HTTP request to `https://` and the host of the endpoint. Without `PHX_HOST`, a plain HTTP request to `http://shop.test/suppliers` gets a 301 to `https://example.com/suppliers`, because `example.com` is the default in `config/runtime.exs`. `config/prod.exs` leaves `localhost` out of this redirect.

Code reads a value with `Application.fetch_env!(:shop, :key)` when it runs. `Application.compile_env/3` reads a value when the code compiles. In Elixir 1.20, it works only in the module body, for example `@key Application.compile_env(:shop, :key)`. `Application.get_env/2` in the module body also runs when the code compiles, and the compiler warns: `Application.get_env/2 is discouraged in the module body, use Application.compile_env/3 instead`.

In a run with a release, `config/prod.exs` set a value to `"build"`, and `config/runtime.exs` set the same value to `"prod"`. Each way to read the value gave a different result:

| How the code reads the value | Result in the release |
| --- | --- |
| `Application.fetch_env!/2` in a function | `"prod"` |
| `@value Application.get_env(...)` in the module body | `"build"`, with no error when the release runs |
| `@value Application.compile_env(...)` in the module body | The release refuses to start: `ERROR! the application :shop has a different value set for key :probe_compile during runtime compared to compile time.` |

The module attribute is the trap: it keeps the value of the build machine, and nothing reports it in production.

## 16. Tests

Each generator also wrote tests. `mix test` runs them, with the database of `config/test.exs`. This section shows the three kinds of test, and two traps of the controller tests.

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

`assert_error_sent/2` checks the error page that `RenderErrors` sends for an exception (Section 13). The test process gets the exception again after the page, as a Bandit process does, and `assert_error_sent/2` catches it.

## 17. Background Work

An action sends the response when all its work is done. Some work, such as an email or a report, takes longer than a user wants to wait. This section shows how to do it after the response.

A task that a request starts with `Task.async/1` or `Task.start_link/1` is linked to the process of the connection. When that process stops for a reason other than `:normal`, for example `:shutdown` when the endpoint stops, the task stops too. For work that must continue after the response, give the work to a supervisor.

The table shows what to use for each need. A GenServer is a process that keeps a state and answers messages, and ETS holds tables in memory. Cachex is a library for a cache, and Oban is a library for background jobs. The [Oban tutorial](../oban/index.md) explains it.

| Need | Phoenix |
| --- | --- |
| Work after the response; a loss on a deploy is acceptable | `Task.Supervisor.start_child/2` |
| Work that must not be lost, with retries | Oban (jobs in PostgreSQL) |
| Work on a schedule | Oban cron, or a GenServer with `Process.send_after/3` |
| State in memory for all requests | a GenServer, ETS, Cachex |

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

## 18. Development and Observability Tools

You know the code reloader and the page that shows an exception. A new project has more tools:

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

The first four tools are the plugs in the `if code_reloading?` block of the endpoint, and the `debug_errors: true` option (Section 13). The code reloader does not restart the server. The BEAM loads the new version of each changed module, and the next request uses it. Django and `go run` restart the full process. `listeners: [Phoenix.CodeReloader]` in `mix.exs` lets the reloader also notice a compile from another terminal, for example from `mix test`.

`Plug.RequestId` gives each request an ID and puts it into the Logger metadata. `config/config.exs` adds `request_id` to the metadata of the log format, so each log line of a request carries the same ID. `config/dev.exs` uses a shorter format without the metadata.

## 19. Deployment

The shop runs on your computer with Mix. A server does not need Mix or the source code. It gets a **release**: one folder with the compiled application and the BEAM, the virtual machine that runs it.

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

`config/runtime.exs` stops the release when `DATABASE_URL`, `SECRET_KEY_BASE` or `PARTNER_API_KEY` has no value (Section 15). `bin/migrate` also needs a database that exists. To try the release on your own computer, stop the development server, and run these commands in the folder of the project:

```console
export DATABASE_URL=ecto://postgres:postgres@localhost/shop_prod
export SECRET_KEY_BASE=$(mix phx.gen.secret)
export PARTNER_API_KEY=prod-key
export PHX_HOST=localhost
MIX_ENV=prod mix ecto.create
```

`PHX_HOST` must be the host in the address bar of the browser. With a different host, the endpoint refuses the WebSocket of each LiveView with the status 403. Now the release can run:

```console
_build/prod/rel/shop/bin/migrate
_build/prod/rel/shop/bin/server
_build/prod/rel/shop/bin/shop remote
```

- `bin/migrate` runs `./shop eval Shop.Release.migrate`. The release has no Mix, so it cannot run `mix ecto.migrate`.
- `bin/server` runs `PHX_SERVER=true exec ./shop start`. Open <http://localhost:4000/suppliers> to see the page.
- `bin/shop remote` opens a shell on the node while it runs. Use a second terminal for it. You can call any function of the application. Use it with care in production.

### Clusters

`DNSCluster` reads `DNS_CLUSTER_QUERY` and connects the node to the other nodes that the DNS name returns. In a cluster, PubSub, Presence and LiveView updates work across all nodes. A cluster is optional. Without it, each node works alone, as a Go or ASP.NET Core server does.

The BEAM can change the code of a node while it runs, with no restart. Most teams do not use this for deployment. They start new nodes with the new release and stop the old ones.

## 20. Phoenix Next to Other Frameworks

If you know another web framework, these tables give the name of each part in Phoenix. The lists at the end show where a habit from your framework goes wrong.

### The Names of the Parts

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

### The Way of a Request

| | Django with gunicorn | FastAPI with uvicorn | Go `net/http` | ASP.NET Core with Kestrel | Phoenix with Bandit |
| --- | --- | --- | --- | --- | --- |
| Unit that runs a request | a worker process or a thread | a coroutine on an event loop | a goroutine for each connection | a work item on the thread pool | a BEAM process for each connection |
| A call that blocks, in a handler | blocks the worker | blocks the event loop and all its requests | blocks that goroutine only | holds a thread of the pool | blocks that process only |
| Option for concurrency | workers and threads | workers | none | the thread pool, automatic | none |
| An exception in a handler | a 500 response; the worker continues | a 500 response | `net/http` recovers the panic and closes the connection | a 500 response from the exception middleware | an error page with the status from `Plug.Exception`; Bandit closes the connection and its process ends |

### Middleware and Plugs

Middleware in other frameworks wraps the next handler and calls it. These three blocks show the check of the API key from Section 8 in Django, Go and ASP.NET Core:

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

### Routes and Parameters

| | Django | Go 1.22 `ServeMux` | ASP.NET Core | Phoenix |
| --- | --- | --- | --- | --- |
| A route | `path("suppliers/<int:id>/", views.show)` | `mux.HandleFunc("GET /suppliers/{id}", show)` | `[HttpGet("suppliers/{id}")]` | `get "/suppliers/:id", SupplierController, :show` |
| Middleware for a group | `decorator_from_middleware` on each view | wrap a sub-mux | `MapGroup(...).RequireAuthorization()` | `pipe_through` in a `scope` |
| A link to a route | `reverse("supplier-detail", args=[id])` | `fmt.Sprintf` | `Url.Action`, `LinkGenerator` | `~p"/suppliers/#{supplier}"` |
| Type of a path parameter | a converter, such as `<int:id>` | a string | a constraint, such as `{id:int}` | a string; the context casts it |

| | FastAPI | Go | ASP.NET Core | Phoenix |
| --- | --- | --- | --- | --- |
| Typed parameters | annotations and Pydantic | your code | model binding | none; params are strings, and a changeset casts them |
| Response shape | a Pydantic response model | a struct with `json` tags | a DTO class | a function in the JSON module |
| Map an error to a status | exception handlers | your code | exception filters, `ProblemDetails` | `action_fallback`, and `Plug.Exception` for exceptions |

Django has `get_object_or_404`, and ASP.NET Core has `NotFound()`. In Phoenix, a `get_*!` function that raises gives the 404 response.

### Templates

| Purpose | HEEx | Django | Razor |
| --- | --- | --- | --- |
| Show a value | `{@name}` | `{{ name }}` | `@Model.Name` |
| Attribute | `class={@class}` | `class="{{ class }}"` | `class="@cls"` |
| Condition | `<p :if={@error}>...</p>` | `{% if error %}` | `@if (error) { }` |
| Loop | `<li :for={item <- @items}>` | `{% for item in items %}` | `@foreach (var item in items)` |
| Component | `<.button>Save</.button>` | `{% include %}` | `<MyButton>` (Blazor) |
| Slot | `<:empty>No items.</:empty>` | `{% block %}` | `RenderFragment` |

| Language | When it compiles | Checks at compile time | Escape |
| --- | --- | --- | --- |
| Django templates | parsed when the program runs | none | automatic |
| Go `html/template` | parsed when the program runs | none | automatic, depends on the context in the HTML |
| Razor | compiled to C# | C# types | automatic |
| HEEx | compiled to Elixir functions | HTML structure, component attributes | automatic |

### The Database

| | Django ORM | EF Core | Ecto |
| --- | --- | --- | --- |
| Load an association | on access, or `select_related` | on access with proxies, or `Include` | only with an explicit `preload` |
| Save a change | `p.stock = 3`, `p.save()` | `p.Stock = 3`, `db.SaveChanges()` | `Repo.update(Product.changeset(p, %{stock: 3}, scope))` |
| Migrations | `makemigrations` compares the models with the database | `migrations add` compares the model | you write each migration; the generators write the first one |
| Block a field that the form does not have | a `ModelForm` with `fields = [...]` | a DTO class | the list of `cast/3` |
| Filter by the owner | a manager for each tenant | a global query filter | the scope, in each function signature |

### Real-Time, Log-In and Tests

| | Django Channels | ASP.NET Core SignalR | Go | Phoenix PubSub |
| --- | --- | --- | --- | --- |
| Messages inside one server | the channel layer | hub groups | your own hub | `Phoenix.PubSub` |
| Messages across servers | Redis channel layer | Redis backplane, or Azure SignalR Service | Redis, NATS, or another broker | built in, when the BEAM nodes form a cluster |

| | Django | ASP.NET Core | Go | Phoenix |
| --- | --- | --- | --- | --- |
| Where the code lives | in the framework (`django.contrib.auth`) | in the framework (Identity) | in a library | in your project, as generated code |
| How to change it | settings, subclasses | options, overrides | depends on the library | edit the code |
| Security fixes | update the framework | update the framework | update the library | read the release notes of `phx.gen.auth`, and change your copy |

| | Django | Go | ASP.NET Core | Phoenix |
| --- | --- | --- | --- | --- |
| HTTP test without a server | `django.test.Client` | `httptest.NewRecorder` | `WebApplicationFactory` | `ConnCase` |
| Test of an interactive page | Selenium, Playwright | none | bUnit (Blazor) | `Phoenix.LiveViewTest` |
| Database isolation | a transaction for each test | your code | your code, or Testcontainers | the SQL sandbox |
| Parallel tests with a database | `--parallel` with copies of the database | your code | your code | `async: true`, one transaction for each test |

| Need | Phoenix | Python | Go | C# |
| --- | --- | --- | --- | --- |
| Work after the response; a loss on a deploy is acceptable | `Task.Supervisor.start_child/2` | a thread | a goroutine | `Task.Run` |
| Work that must not be lost, with retries | Oban (jobs in PostgreSQL) | Celery | River, asynq | Hangfire |
| Work on a schedule | Oban cron, or a GenServer with `Process.send_after/3` | Celery beat | a ticker, cron | Hangfire recurring jobs |
| State in memory for all requests | a GenServer, ETS, Cachex | Redis | a struct with a mutex | `IMemoryCache` |

### Files, Commands and Deployment

| Django | ASP.NET Core | Phoenix |
| --- | --- | --- |
| a project and its apps | a project with folders for each feature | one application with `lib/shop` and `lib/shop_web` |
| `models.py` | entity classes and a `DbContext` | schemas in `lib/shop/`, and `Repo` |
| `views.py` | controllers | controllers in `lib/shop_web/controllers/` |
| `services.py`, by convention | service classes in the DI container | contexts in `lib/shop/` |
| `settings.py` | `appsettings.json`, `Program.cs` | `config/*.exs`, `application.ex` |

| Task | Django | Go | ASP.NET Core | Phoenix |
| --- | --- | --- | --- | --- |
| Start the server | `manage.py runserver` | `go run .` | `dotnet run` | `mix phx.server` |
| Shell with the application | `manage.py shell` | none | none | `iex -S mix` |
| Create a migration | `manage.py makemigrations` | goose, migrate | `dotnet ef migrations add` | `mix ecto.gen.migration` |
| Run migrations | `manage.py migrate` | goose, migrate | `dotnet ef database update` | `mix ecto.migrate` |
| Show the routes | `show_urls` (django-extensions) | none | none | `mix phx.routes` |
| Generate code | `startapp` | none | `dotnet aspnet-codegenerator` | `mix phx.gen.html`, `.json`, `.live`, `.context`, `.auth` |
| Checks before a commit | your scripts | your scripts | your scripts | `mix precommit` |

| | Django | Go | ASP.NET Core | Phoenix |
| --- | --- | --- | --- | --- |
| Build output | source code and a virtual environment | one static binary | `dotnet publish` output | a release folder with the BEAM |
| Runtime on the server | Python | none | .NET, unless self-contained | none; the release contains it |
| Migrations | `manage.py migrate` | a separate tool | `dotnet ef` or a migration bundle | `bin/migrate` |
| More than one server | a load balancer and Redis | a load balancer | a load balancer and a backplane | a load balancer; nodes can join a cluster |

### From Django and FastAPI

- Ecto has no lazy load, no `save()` and no signals. Context functions do each step explicitly (Section 6).
- Ecto does not generate migrations from schema changes. Write them.
- Params have string keys. Cast and validate them with a changeset, as you do with a Pydantic model. Do not convert the keys to atoms.
- An unknown assign in a template raises `KeyError`. A Django template shows an empty string.
- `ConnCase` tests skip the CSRF check, as the Django test client does by default. To test the check, set `plug_skip_csrf_protection` to `false` (Section 16).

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

- `init/1` of a module plug runs when the code compiles in production, and for each request in development and in tests (Section 14).
- The WebSocket of a LiveView skips the router pipeline. Check the user in `on_mount` too (Section 11).
- Two generators that run in the same second write two migrations with the same version (Section 21).

## 21. Quick Reference

This section lists the files and the commands of a Phoenix project in one place.

### The Folders of the Project

These are the files of the shop after all generators:

```text
shop/
├── AGENTS.md                      # rules for coding agents, written by the generator
├── mix.exs                        # dependencies and command aliases
├── config/                        # configuration for each environment (section 15)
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

### Commands

| Task | Command |
| --- | --- |
| Start the server | `mix phx.server`, or `iex -S mix phx.server` with a shell |
| Show the routes | `mix phx.routes` |
| Create a migration, run the migrations | `mix ecto.gen.migration`, `mix ecto.migrate` |
| Write pages with a controller | `mix phx.gen.html` |
| Write a JSON API | `mix phx.gen.json` |
| Write pages with LiveView | `mix phx.gen.live` |
| Write only the context, the schema and the migration | `mix phx.gen.context` |
| Write the log-in | `mix phx.gen.auth` |
| Write a channel | `mix phx.gen.channel` |
| Run the tests | `mix test` |
| Run all checks before a commit | `mix precommit` |

`mix precommit` is an alias for `["compile --warnings-as-errors", "deps.unlock --unused", "format", "test"]`. It runs in the test environment, because `mix.exs` sets `preferred_envs: [precommit: :test]`. The generators do not format their output, so the first `mix precommit` after a generator changes some generated files.

A generator gives its migration file a version from the clock, in seconds. Two generators that run in the same second, for example in a script, make two migrations with one version. Ecto refuses them: `migrations can't be executed, migration version 20270101023357 is duplicated`. Change the number in the name of one file, or wait one second between the generators.

## 22. Next Steps

### Resources

- The [Elixir tutorial](../elixir/index.md), the [Ecto tutorial](../ecto/index.md) and the [Phoenix LiveView tutorial](../phoenix-liveview/index.md) of this site.
- The [macros tutorial](../elixir-macros/index.md) explains `use`, DSLs such as the router, and sigils such as `~p`.
- Phoenix guides: <https://hexdocs.pm/phoenix/overview.html>. Read "Request life-cycle", "Plug", "Routing", "Contexts" and "Scopes".
- LiveView documentation: <https://hexdocs.pm/phoenix_live_view>. Read "Welcome", then "Bindings" and "Security considerations".
- Ecto documentation: <https://hexdocs.pm/ecto>. Read the guides about associations and `Ecto.Multi`.
- Bandit and Plug: <https://hexdocs.pm/bandit> and <https://hexdocs.pm/plug>.
- Elixir Forum: <https://elixirforum.com>, the main place for questions.
