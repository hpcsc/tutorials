---
title: "Functional Thinking in Elixir and Phoenix"
linkTitle: Functional Thinking
deck: "How the functional core reshapes web application design, compared to Ruby on Rails"
topics: [Elixir, Phoenix, Ruby, Rails, Functional Programming]
accent: purple
series: [Elixir from another language]
weight: 6
---
# Functional Thinking in Elixir and Phoenix: How It Reshapes Web Application Design

Phoenix deliberately borrows the best of Rails: the "batteries included" philosophy, MVC conventions, generators, and migrations. But the functional foundation of Elixir produces fundamentally different answers to the same problems. Where Rails treats your application as a web-shaped **object graph** where things happen by sending messages to mutable objects, Phoenix treats it as a **data transformation pipeline** where requests flow through pure functions, with side effects explicit and isolated at the boundaries.

This post maps the differences across eight dimensions, and then shows how they reshape the way you structure an application.

<!--more-->

## Contents

1. [Data Is Data — There Are No "Models" with Hidden State](#1-data-is-data--there-are-no-models-with-hidden-state)
2. [The Pipeline as First-Class Composition](#2-the-pipeline-as-first-class-composition)
3. [Pattern Matching Replaces Conditionals and Type Checking](#3-pattern-matching-replaces-conditionals-and-type-checking)
4. [Immutability Changes How You Think About "Change"](#4-immutability-changes-how-you-think-about-change)
5. [Processes Replace Objects as the Unit of Concurrency](#5-processes-replace-objects-as-the-unit-of-concurrency)
6. [Ecto Changesets: Validation as Data Transformation, Not Callbacks](#6-ecto-changesets-validation-as-data-transformation-not-callbacks)
7. [Plugs: The Request Pipeline as Function Composition](#7-plugs-the-request-pipeline-as-function-composition)
8. [Error Handling: "Let It Crash" vs. Rescue Everything](#8-error-handling-let-it-crash-vs-rescue-everything)
9. [How This Reshapes Application Structure](#9-how-this-reshapes-application-structure)
10. [Summary: A Table of the Mindset Shift](#10-summary-a-table-of-the-mindset-shift)

## 1. Data Is Data — There Are No "Models" with Hidden State

**Rails:** An `ActiveRecord` instance is a mutable bag of attributes, dirty tracking, validations, callbacks, and database coupling all rolled into one object. You call `user.save` and it may fire 15 callbacks, touch timestamps, enqueue jobs, and send emails — none of which you asked for explicitly.

**Phoenix/Ecto:** A `User` is a plain struct — a named map. It has no behavior, no callbacks, no connection to the database. Operations are explicit, pure functions:

```elixir
# The changeset is a pure data transformation
changeset = User.changeset(%User{}, attrs)
# Repo.insert does the I/O — you asked for it, you see it
case Repo.insert(changeset) do
  {:ok, user} -> redirect(conn, to: ~p"/users/#{user}")
  {:error, changeset} -> render(conn, :new, changeset: changeset)
end
```

![Left: Rails — a User model object bundles state, validations, callbacks, queries, and persistence into one class. Right: Phoenix/Ecto — a User struct is data only, changesets are pure data transformations, Repo.insert explicitly does I/O, and each part is independently testable.](images/data-vs-object.svg)

`User.changeset/2` is a pure function: same inputs → same output. `Repo.insert` explicitly does I/O. Nothing happens implicitly. You can test the validation logic without a database and reason about side effects by following the function calls.

Compare this to `before_save :normalize_email`, which runs every time anything saves the record anywhere — including in tests, data migrations, or a `save(validate: false)` that you thought skipped them.

## 2. The Pipeline as First-Class Composition

**Ruby** chains methods on mutable objects:

```ruby
users.select { |u| u.active? }
     .map(&:email)
     .uniq
```

But the moment logic gets complex, you introduce intermediate variables, early returns, and `if` branches scattered through blocks. The flow becomes hard to follow because you are mutating state step by step. Worse, each method belongs to a different class (`Array`, `ActiveRecord::Relation`, `Enumerator`), each with its own conventions and hidden behavior.

**Elixir** composes with the pipe operator (`|>`) and pattern matching at every step:

```elixir
users
|> Enum.filter(& &1.active)
|> Enum.map(& &1.email)
|> Enum.uniq()
|> Enum.map_join(", ", & &1)
```

The pipe is not just syntax sugar — it is a macro that rewrites to nested calls at compile time, so it has zero runtime cost. More importantly, it composes across **any** function that takes the data as its first argument. The "way of thinking" shifts from "what steps do I tell this object to do?" to "what transformations does this data go through?"

![Top: Ruby method chaining on objects — user.save triggers implicit callbacks, then orders.where builds a query, then map transforms each result. Each step is a method on a different class with hidden state. Bottom: Elixir pipeline — data flows through pure functions. Side effects (Repo.insert) stand out. Each function is independently testable.](images/pipeline-vs-method-chain.svg)

Each function in the pipeline is independently testable. `Repo.insert` is where the side effect lives, and it stands out because it's explicit. In the Ruby version, the callbacks inside `user.save` are invisible from the call site.

## 3. Pattern Matching Replaces Conditionals and Type Checking

**Ruby** leans on `if/else`, `case/when`, `respond_to?`, `is_a?`, and nil-checks:

```ruby
def handle(result)
  if result.success?
    result.data
  elsif result.error_type == :not_found
    nil
  else
    raise "unexpected"
  end
end
```

**Elixir** pattern-matches on the **shape** of data:

```elixir
def handle({:ok, data}), do: data
def handle({:error, :not_found}), do: nil
def handle({:error, reason}), do: {:error, reason}
```

This is a different way of modeling control flow. You declare the possible shapes your data can take and handle each explicitly. The compiler warns you if you miss a case. Combined with structs, you never do `is_a?` checks or nil-punning; you match on `%User{}`, `%Admin{}`, and so on.

Pattern matching is the same mechanism everywhere — in `=`, `case`, function heads, `receive`, `with`, and `for`. When you learn patterns, you know how all these constructs select a branch. There is no separate `switch` syntax, no `is_a?`, no `respond_to?` — just one uniform idea.

## 4. Immutability Changes How You Think About "Change"

**Ruby:** You create an object, you mutate it, you pass it around. Any method anywhere can modify it. You rely on discipline, conventions (bang methods), and `freeze` to stay safe. A library deep in a gem can reach into your object and change it.

**Elixir:** Everything is immutable. If you want to "change" a struct, you create a new one:

```elixir
updated = %{user | name: "new name"}
# Nested updates share structure:
updated = put_in(user.address.city, "Paris")
```

New values share memory with old values. `Map.put(map, key, value)` on a map with more than 32 keys copies only the path to the changed key — the rest is shared. So immutability is not expensive; it is the foundation that makes concurrency safe and reasoning simple.

This forces a shift in thinking: instead of "what state is this object in right now?", you think "given this input, what output do I produce?" Functions become pure data-in/data-out. Concurrency becomes dramatically simpler because there is no shared mutable state to protect with locks.

## 5. Processes Replace Objects as the Unit of Concurrency

**Ruby** uses threads (with a GIL) or forking. Shared state requires mutexes, and concurrency bugs are hard to reproduce. Sidekiq gives you background jobs, but they are still Ruby objects passed through Redis.

**Elixir** runs on the BEAM (Erlang VM). The unit of concurrency is the **process** — a lightweight, isolated actor with its own heap and garbage collector. Processes communicate via message passing, not shared memory:

```elixir
send(pid, {:update_user, user_id, attrs})

receive do
  {:update_user, id, attrs} -> handle_update(id, attrs)
end
```

A process uses about 2.6 KB of memory. A Phoenix request, each LiveView, and each channel runs in its own process. When a process crashes, it does not corrupt its neighbors. A **supervisor** restarts it in a known good state.

This reshapes how you structure applications. Instead of threads and mutexes, you model with independent actors and supervisors. Error recovery moves from defensive `rescue` blocks inside business logic to centralized supervision trees outside it.

## 6. Ecto Changesets: Validation as Data Transformation, Not Callbacks

**Rails** validations are mixed into the model class and run implicitly on `save`. Callbacks (`before_save`, `after_create`) create invisible chains of side effects.

**Ecto** uses **changesets** — explicit, composable data structures that carry the original data, the changes, validation errors, and constraints:

```elixir
%User{}
|> cast(attrs, [:name, :email])
|> validate_required([:name, :email])
|> unique_constraint(:email)
|> Repo.insert()
```

A changeset is just data. You can inspect it, compose it with other changesets, or pass it between functions. The decision to persist is always explicit. This makes it trivial to have different validation rules for different contexts — admin vs. user signup, import vs. form — without the conditional callback spaghetti that Rails often produces:

```elixir
# Admin can set a role; a user cannot
def admin_changeset(product, attrs) do
  product |> cast(attrs, [:name, :price, :stock, :role])
end

def user_changeset(product, attrs) do
  product |> cast(attrs, [:name, :price, :stock])
end
```

## 7. Plugs: The Request Pipeline as Function Composition

**Rails** uses Rack middleware plus controller filters (`before_action`, `around_action`), which are callback methods on the controller class.

**Phoenix** models the entire request lifecycle as a pipeline of **Plugs** — plain functions that take a `%Plug.Conn{}` and return a (possibly modified) `%Plug.Conn{}`:

```elixir
pipeline :browser do
  plug :accepts, ["html"]
  plug :fetch_session
  plug :protect_from_forgery
  plug :put_secure_browser_headers
  plug :fetch_current_scope_for_user
end

pipeline :api do
  plug :accepts, ["json"]
  plug ShopWeb.Plugs.RequireApiKey
end
```

Since a Plug is just `(conn, opts) -> conn`, you can test any piece of the pipeline in isolation by passing a conn through it. There is no controller instance state, no `params` method that mutates — everything is explicit in the conn struct.

`Plug.Builder` compiles a list of plugs into nested `case` expressions at compile time. No list of middleware exists when the program runs, so a pipeline costs no more than the function calls themselves. A plug that halts (`halt/1`) sets a flag on the conn, and the compiled `case` chain stops; there is no `next` to call or not call.

## 8. Error Handling: "Let It Crash" vs. Rescue Everything

**Rails:** You wrap risky code in `begin/rescue`, catch specific exceptions, and try to recover inline. Error handling and business logic tangle together.

**Elixir:** The philosophy is "let it crash." If a process encounters an unexpected state, do not try to fix it there — let it crash, and let its **supervisor** decide what to do:

```elixir
# Happy path — no error handling
def handle_cast({:process_order, order}, state) do
  validated = validate(order)
  charged = charge(validated)
  shipped = ship(charged, order.address)
  {:noreply, [shipped | state]}
end
```

The supervisor restarts this process if it crashes. In production, Phoenix catches the exception, renders an error page, logs it, and closes the connection. The process ends, its memory is freed, and the next request gets a fresh process.

This produces simpler, more reliable systems because error recovery is centralized and the happy-path code is not tangled with defensive `rescue` blocks. For expected errors (validation failures, not-found), Elixir uses tagged tuples — `{:ok, value}` and `{:error, reason}` — and pattern matching handles them explicitly at the call site.

## 9. How This Reshapes Application Structure

The functional ideas do not just change individual patterns — they change where you put your code.

### Rails: Organized by Technical Role

A Rails application organizes code by what it **is** in the MVC taxonomy:

```text
app/
├── models/       # data, validations, callbacks, queries
├── controllers/  # request handling
├── views/        # templates
├── helpers/      # view logic
├── jobs/         # background work
└── services/     # by convention only — no standard directory
```

Business logic drifts between models (callbacks, scopes), controllers (fat controllers), and service objects (whose directory and interface are conventions you invent per project). A model `before_save` can fire a job. A controller can query directly. The boundaries are conventions, not enforced by the framework.

### Phoenix: Organized by Domain Layer

A Phoenix application separates into two top-level directories:

```text
lib/
├── shop/          # business layer — zero web dependencies
│   ├── catalog.ex        # context (business rules)
│   ├── catalog/product.ex # schema (data shape)
│   ├── accounts.ex
│   └── inventory.ex
└── shop_web/      # web adapter — thin, handles HTTP only
    ├── controllers/      # calls contexts, never the database
    ├── components/       # reusable UI
    ├── plugs/            # request pipeline pieces
    ├── router.ex
    └── endpoint.ex
```

![Top: Rails app/ — organized by technical role (models, controllers, views). Business logic scatters. Bottom: Phoenix lib/ — organized by domain layer (shop/ vs. shop_web/). Controllers call contexts, never the database.](images/app-structure.svg)

**Contexts** are modules in `lib/shop/` that hold the business logic. A controller calls a context function. It never touches `Repo` directly:

```elixir
# Controller — thin, handles HTTP
def create(conn, %{"product" => product_params}) do
  case Catalog.create_product(product_params, current_scope(conn)) do
    {:ok, product} -> redirect(conn, to: ~p"/products/#{product}")
    {:error, changeset} -> render(conn, :new, changeset: changeset)
  end
end
```

```elixir
# Context — business logic, no web dependency
defmodule Shop.Catalog do
  def create_product(attrs, scope) do
    %Product{}
    |> Product.changeset(attrs, scope)
    |> Repo.insert()
  end
end
```

This separation is not a convention you maintain — the generators scaffold it for you. `mix phx.new` creates both directories. The web layer depends on the business layer; the business layer never imports anything from the web layer. You can test contexts without starting the web server, without sessions, and without HTTP. You can reuse the same business logic from a LiveView, a JSON API, a channel, or an Oban worker.

### Contexts vs. Service Objects

Rails service objects are an opt-in pattern. Their directory name (`services/`, `operations/`, `interactors/`, `commands/`), their interface (`.call`? `.run`? `#perform`?), and their return convention (`result.success?`? a tuple? raise on failure?) vary from project to project and even within a project.

Phoenix **contexts** are the framework's answer. They are plain modules in a standard directory with a standard interface: functions that return `{:ok, value}` or `{:error, reason}`. The generators write the first functions. The structure is opinionated by the framework, not invented per project.

### The Test Structure Mirrors the Code

```text
test/
├── shop/          # context tests — use DataCase (database transaction)
├── shop_web/      # controller tests — use ConnCase (HTTP helpers)
└── support/       # DataCase, ConnCase, fixtures
```

Context tests run inside a database transaction that rolls back. Controller tests build a conn and pass it through the pipeline. Neither test type needs the other's setup.

## 10. Summary: A Table of the Mindset Shift

| Dimension | Ruby on Rails | Elixir / Phoenix |
| --- | --- | --- |
| **Data** | Objects with encapsulated state and behavior | Plain immutable data (structs, maps, tuples) |
| **Change** | Mutate in place | Produce new values |
| **Side effects** | Implicit (callbacks, observers, `after_create`) | Explicit (you call `Repo.insert`, it is obvious) |
| **Control flow** | Conditionals, `is_a?`, exceptions | Pattern matching, tagged tuples (`{:ok, v}` / `{:error, r}`) |
| **Composition** | Method chaining on objects | Pipelines of pure transformations (`\|>`) |
| **Validation** | Mixed into model, run implicitly on save | Changesets — explicit, composable data structures |
| **Request pipeline** | Rack middleware + controller filters (`before_action`) | Plugs — plain functions from conn to conn |
| **Concurrency** | Threads, forking, shared mutable state | Isolated processes, message passing, supervisors |
| **Error handling** | `rescue` inline, tangled with logic | "Let it crash" + supervisors; tagged tuples for expected errors |
| **Directory structure** | By MVC role (models/, controllers/, views/) | By layer (shop/ for business, shop_web/ for web adapter) |
| **Business logic location** | Scattered: models (callbacks), service objects (convention), controllers | Contexts — a standard directory, standard interface |
| **Testing** | Setup often requires the whole stack | Each layer testable in isolation; pure functions need no database |

The through-line: Rails treats your application as a web-shaped **object graph** where things happen by sending messages to mutable objects. Phoenix treats it as a **data transformation pipeline** where requests flow through pure functions, with side effects explicit and isolated at the boundaries.

This is not about one being better than the other. It is about the **default thinking** each framework encourages. Rails optimizes for rapid prototyping with conventions that make the database feel invisible. Phoenix optimizes for explicit data flow, where you can trace every side effect by reading the function calls. The trade-off is real: Rails gives you more magic that works until it does not; Phoenix gives you less magic but more clarity about what actually happens.
