---
title: "Ecto for Python, Go, and C# Developers"
linkTitle: Ecto
deck: "Data Mapping, Queries, and Transactions Without an ORM"
topics: [Elixir, Ecto, Databases]
series: [Elixir from another language]
weight: 4
---
# Ecto for Python, Go, and C# Developers: Data Mapping, Queries, and Transactions Without an ORM

Ecto is the database library of Elixir. It is not an ORM. It maps rows to structs, builds queries and runs them, but it never tracks objects and never loads data that you did not ask for.

This tutorial compares Ecto with the data libraries that you know: the Django ORM, SQLAlchemy, Entity Framework Core, GORM and sqlc. Each section shows the code first. Then it shows what Ecto, the connection pool and PostgreSQL do with the code, and where Ecto works against the habits of your other language.

<!--more-->

The example project is in the `example/` folder beside the Markdown file of this tutorial. It is a small shop with Ecto and PostgreSQL, and no Phoenix. Each code block and each output in this tutorial comes from that project, except where the text says otherwise. The project compiles without warnings, and its tests pass with these versions:

| Software | Version |
| --- | --- |
| Elixir | 1.20.4 |
| Erlang/OTP | 29 |
| `ecto` | 3.15.0 |
| `ecto_sql` | 3.15.0 |
| `postgrex` | 0.23.0 |
| `db_connection` | 2.10.3 |
| `decimal` | 3.2.0 |
| PostgreSQL | 17 |

```console
cd example
mix deps.get
mix test
```

The [Elixir tutorial](../elixir/index.md) explains the language. The [Phoenix tutorial](../phoenix/index.md) uses Ecto in a web application.

## Contents

1. [Five Ideas That Change How You Use a Database](#1-five-ideas-that-change-how-you-use-a-database)
2. [Set Up Ecto Without Phoenix](#2-set-up-ecto-without-phoenix)
3. [How the Repo Runs a Query](#3-how-the-repo-runs-a-query)
4. [Schemas Map Tables to Structs](#4-schemas-map-tables-to-structs)
5. [Changesets Check a Change Before the Write](#5-changesets-check-a-change-before-the-write)
6. [The Repo Does All the I/O](#6-the-repo-does-all-the-io)
7. [Queries Are Data That Macros Build](#7-queries-are-data-that-macros-build)
8. [Associations Load Only When You Ask](#8-associations-load-only-when-you-ask)
9. [Transactions Belong to a Process](#9-transactions-belong-to-a-process)
10. [Migrations Are Code That You Write](#10-migrations-are-code-that-you-write)
11. [Tests Run in the SQL Sandbox](#11-tests-run-in-the-sql-sandbox)
12. [Traps for Each Background](#12-traps-for-each-background)
13. [SQL to Ecto Quick Reference](#13-sql-to-ecto-quick-reference)
14. [Where to Go Next](#14-where-to-go-next)

## 1. Five Ideas That Change How You Use a Database

1. **A record is a plain value.** A schema maps a table to a struct. The struct has no connection to the database and no method that writes.
2. **The Repo does all the I/O.** Ecto has no `save()`, no `SaveChanges()` and no session. Each database operation is one call to a function of the Repo.
3. **A changeset holds a change and its errors before the write.** Your checks add errors to it. The constraints of the database add errors to the same changeset.
4. **A query is data.** Macros build an `%Ecto.Query{}` struct. Functions add clauses to it. Only the Repo runs it.
5. **Nothing loads by itself.** An association loads only when you call `preload`.

Ecto has four parts. Only one of them talks to the database:

| Part | In the example | What it does | Talks to the database |
| --- | --- | --- | --- |
| Schema | `Shop.Catalog.Product` | Maps a table to a struct | No |
| Changeset | `Product.changeset/2` | Casts and validates a change to a struct | No |
| Query | `Shop.Catalog.search_query/1` | Builds a SQL query as data | No |
| Repo | `Shop.Repo` | Runs the inserts, the updates, the deletes and the queries | Yes |

This table compares Ecto with the libraries that you know:

| Library | Pattern | Tracks changes | Loads associations on access | Identity map |
| --- | --- | --- | --- | --- |
| Django ORM | Active Record: `product.save()` | No | Yes | No |
| SQLAlchemy ORM | Data Mapper with a unit of work (`Session`) | Yes | Yes, by default | Yes |
| EF Core | Unit of work (`DbContext`) | Yes | With lazy-loading proxies | Yes |
| GORM | An ORM for plain Go structs: `db.Save(&product)` | No | No: `Preload` | No |
| sqlc | SQL files that generate Go code | No | No | No |
| Ecto | Data Mapper with no unit of work | No | No: `preload` | No |

An **identity map** gives the same object for the same row in one session. Ecto has none. Two loads of one row give two independent structs, and a change to one struct does not change the other. Ecto is closest to sqlc and GORM in Go: explicit calls, plain structs and no session.

## 2. Set Up Ecto Without Phoenix

### Dependencies, the Repo and the Configuration

The example project began with `mix new`. The folder is `example`, the application is `:shop`, and `--sup` adds a supervision tree:

```console
mix new example --sup --app shop --module Shop
```

`mix.exs` adds Ecto SQL, which brings in Ecto, and the PostgreSQL driver Postgrex:

```elixir
defp deps do
  [
    {:ecto_sql, "~> 3.15"},
    {:postgrex, ">= 0.0.0"}
  ]
end
```

The Repo is the module that runs each database operation:

```elixir
defmodule Shop.Repo do
  use Ecto.Repo,
    otp_app: :shop,
    adapter: Ecto.Adapters.Postgres
end
```

The configuration tells Mix which repos the project has, and how to connect:

```elixir
# config/config.exs
import Config

config :shop, ecto_repos: [Shop.Repo]

config :postgrex, :json_library, JSON

import_config "#{config_env()}.exs"
```

```elixir
# config/dev.exs
import Config

config :shop, Shop.Repo,
  username: "postgres",
  password: "postgres",
  hostname: "localhost",
  database: "ecto_example_dev",
  pool_size: 10
```

The Repo is a process tree, so the application starts it as a child:

```elixir
defmodule Shop.Application do
  @moduledoc false

  use Application

  @impl true
  def start(_type, _args) do
    children = [
      Shop.Repo
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: Shop.Supervisor)
  end
end
```

`use Ecto.Repo` is a macro. In the example, it writes 91 functions with 49 names into `Shop.Repo`, such as `all/2`, `insert/2` and `transact/2`, and a `start_link/1` that starts a supervisor. The pool process and its connection processes run under that supervisor. Each generated function finds the pool of the Repo and calls the code of Ecto. The [macros tutorial](../elixir-macros/index.md#4-use-inserts-code-at-its-line) shows how `use` puts code into your module.

**Trap:** Postgrex needs a JSON library for `map` fields and embedded schemas. Its default is Jason. A Phoenix project includes Jason, but a project with only Ecto does not. Without the `:json_library` line, the insert of a product with dimensions fails in a copy of the example:

```text
** (UndefinedFunctionError) function Jason.encode_to_iodata!/1 is undefined (module Jason is not available)
```

Add Jason, or use the `JSON` module of Elixir with the `:json_library` line above. Postgrex reads this setting when Postgrex compiles, not when your application starts. After you change it, run `mix deps.compile postgrex --force`.

### Mix Commands

| Task | Django | SQLAlchemy and Alembic | EF Core | Go with goose | Ecto |
| --- | --- | --- | --- | --- | --- |
| Create the database | None | None | `dotnet ef database update` | None | `mix ecto.create` |
| Create a migration | `makemigrations` (generated) | `alembic revision --autogenerate` | `dotnet ef migrations add` (generated) | `goose create` | `mix ecto.gen.migration name` (empty) |
| Run the migrations | `migrate` | `alembic upgrade head` | `dotnet ef database update` | `goose up` | `mix ecto.migrate` |
| Undo the last migration | `migrate <app> <previous>` | `alembic downgrade -1` | `dotnet ef database update <previous>` | `goose down` | `mix ecto.rollback` |
| Show the status | `showmigrations` | `alembic current` | `dotnet ef migrations list` | `goose status` | `mix ecto.migrations` |
| Drop the database | None | None | `dotnet ef database drop` | None | `mix ecto.drop` |

The example has two aliases in `mix.exs`. `mix setup` makes the development database. The `test` alias makes and migrates the test database before each run:

```elixir
defp aliases do
  [
    setup: ["ecto.create", "ecto.migrate"],
    test: ["ecto.create --quiet", "ecto.migrate --quiet", "test"]
  ]
end
```

## 3. How the Repo Runs a Query

A call such as `Repo.all(query)` crosses three kinds of processes: your process, the pool process and a connection process. Most of the work happens in your process:

![The path of Repo.all. Your process runs the planner, which checks the fields, casts the parameters and asks the query cache, an ETS table of Shop.Repo, for the SQL text. Your process asks the pool process for a connection, and the pool lends it the connection. Your process sends the query on the socket of that connection to PostgreSQL and receives the rows. Then it decodes the rows into structs and gives the connection back to the pool. Each connection is a process with its own socket, and a caller with no free connection waits in the queue of the pool. The rows never pass through the pool process.](images/repo-call-path.svg)

1. The **planner** checks each field name against the schema, and casts each parameter to the type of its field. A wrong field or a wrong type raises here, and no SQL goes to the database.
2. The planner looks up the shape of the query in the **query cache**, an ETS table that the Repo makes when it starts. On the first call, the Postgres adapter writes the SQL text and stores it in the cache. Later calls with the same shape reuse the text and only cast the new parameters.
3. The **pool** keeps `pool_size` connections open. Each connection is a process. Your process asks the pool for a connection. At the checkout, the pool gives the connection state to your process.
4. Your process sends the query on the socket of that connection. Postgrex prepares each query as a named statement, `ecto_` and a number, and keeps it for each connection. A connection that does not know the statement yet prepares it first.
5. Your process receives the rows and decodes them. Then it gives the connection back to the pool.

The rows never go through the pool process. The pool process only gives out connections, so a large result does not slow the pool. Go `database/sql` works in a similar way: `db.Query` takes a connection from the pool and uses it in the same goroutine.

Behind PgBouncer in transaction mode, a named statement can arrive on a server connection that does not know it. Set `prepare: :unnamed` in the configuration of the Repo for this case.

<!-- @w-path -->

### When All Connections Are Busy

A caller that finds no free connection waits in a queue. The caller does not always wait until a connection comes free: the pool drops callers when the queue stays slow. Four settings control the pool:

| Setting | Default | Meaning |
| --- | --- | --- |
| `pool_size` | 10 | The number of connections |
| `queue_target` | 50 ms | The wait that the pool aims for |
| `queue_interval` | 2,000 ms | The period over which the pool measures the waits |
| `timeout` | 15,000 ms | The limit for the wait in the queue and the use of the connection together |

The rule has two parts:

1. The pool records the shortest wait of each `queue_interval`. If even the shortest wait in an interval is longer than `queue_target`, the pool goes into slow mode.
2. In slow mode, the pool drops each caller that waited longer than two times `queue_target`. The caller gets `DBConnection.ConnectionError` with the reason `:queue_timeout`.

The pool stops the requests before they reach an overloaded database. But the pool does not drop a caller as soon as it waited 100 ms. The pool checks the waits only when a connection comes back and at the end of each interval. A script that ran against the example kept all 10 connections in transactions for 8 seconds. One more query waited almost 6 seconds:

```text
** (DBConnection.ConnectionError) [Elixir.Shop.Repo] connection not available and request was dropped from queue after 5936ms. This means requests are coming in and your connection pool cannot serve them fast enough.
```

The `timeout` of 15 seconds starts when your process asks for the connection. It covers the wait in the queue and all the work with the connection. For a transaction, that is the whole transaction. A transaction that runs longer loses its connection: the pool disconnects it, and the next statement raises `DBConnection.ConnectionError` with the message `connection is closed because of an error, disconnect or timeout`. A test in the example checks this with `timeout: 200` and a transaction of one second. For a long job, give the call a larger `:timeout`.

| | Django | SQLAlchemy | Go `database/sql` | ADO.NET | Ecto |
| --- | --- | --- | --- | --- | --- |
| Pool | One connection for each thread. A psycopg pool is optional | `QueuePool` | Built in | Built in, for each connection string | DBConnection |
| Size setting | `CONN_MAX_AGE` for reuse, or the pool options | `pool_size` and `max_overflow` | `SetMaxOpenConns` | `Max Pool Size` | `pool_size` |
| A full pool | Depends on the pool | `TimeoutError` after `pool_timeout` | The call waits until the context deadline | An exception after the timeout | `DBConnection.ConnectionError` after the queue rules or `timeout` |

<!-- @d-pool -->

<details class="deep">
<summary><strong>Deep dive: how the pool decides to drop a caller.</strong> The CoDel rules of <code>DBConnection.ConnectionPool</code>, step by step, with two measured runs.</summary>

### How the Pool Decides to Drop a Caller

`DBConnection.ConnectionPool` uses an algorithm that comes from CoDel, a method that network routers use against long queues. The pool process keeps five values: the target, the interval, the shortest wait of the current interval, the slow mode flag, and the start of the next interval.

![A timeline in intervals of 2,000 ms with queue_target 50 ms. In the first interval the waits are short, and the shortest wait is below the target. In the second interval every caller waits longer than 50 ms, so even the shortest wait is above the target. At the check at 4 seconds the pool goes into slow mode. In slow mode, the pool drops each caller that waited longer than 100 ms, two times the target. The dropped caller gets DBConnection.ConnectionError with the reason queue_timeout. A caller that waited less gets the connection. The pool checks the waits when a connection comes back and at the end of each interval. Slow mode ends when the shortest wait of an interval is below the target again.](images/pool-queue.svg)

The pool runs this code in two places:

- **When a connection comes back.** If a new interval started, the pool compares the shortest wait of the last interval with `queue_target`, and sets slow mode from the result. Then it gives the connection to the caller at the head of the queue. In slow mode, it first drops each caller at the head that waited longer than two times `queue_target`.
- **At a check after each interval.** If the queue did not move since the last check, the pool runs the same comparison. In slow mode, it drops each caller that waited longer than two times `queue_target`.

When no connection comes back, only the checks can drop a caller. If the pool was fast before, the first check sees the caller, the second check records its wait, and the third check drops it. With the default interval of 2 seconds, this takes 4 to 6 seconds.

A script ran a pool of 2 connections, with `queue_target: 50` and `queue_interval: 500`. Sixty callers arrived, one each 25 ms, and each query took 100 ms. The pool can serve 20 queries each second, but 40 callers arrived each second:

| Callers | Result |
| --- | --- |
| 1 to 21 | Served. The waits grow, because the queue grows |
| 22 to 38 | Dropped together, about 1.1 seconds after the start, when slow mode starts. Each of them waited longer than 100 ms |
| 39 to 60 | About half served and half dropped. In slow mode, a caller that waited less than 100 ms gets the next free connection |

The desk at the top of this page runs the same rules. Its overload button gives 32 callers served and 28 dropped. The script gives counts close to these, and they change a little from run to run, because the real timers are not exact.

</details>

### Measurements and Logs

Each query sends the telemetry event `[:shop, :repo, :query]`. The Repo makes the prefix from its module name. The measurements are in native time units:

| Measurement | Meaning |
| --- | --- |
| `queue_time` | The wait for a connection |
| `idle_time` | How long the connection was free in the pool before the checkout |
| `query_time` | The time in the database |
| `decode_time` | The time to decode the rows in your process |
| `total_time` | The sum of the queue, query and decode times |

The sandbox pool of the tests (section 11) does not send `idle_time`. A test in the example checks the five keys with a separate Repo that uses the real pool.

In development, Ecto writes each query and its parameters to the log at the `:debug` level. This line comes from a script that ran against the example:

```text
[debug] QUERY OK source="categories" db=0.7ms queue=0.8ms idle=35.8ms
SELECT c0."id", c0."name", c0."inserted_at", c0."updated_at" FROM "categories" AS c0 WHERE (c0."name" = $1) ["Tools"]
```

### A Transaction Belongs to One Process

A transaction keeps its connection for your process until the end. Another process, such as a `Task`, gets a different connection. It does not see the rows that the transaction did not commit yet. This test in the example runs outside the sandbox:

```elixir
result =
  Repo.transact(fn ->
    Repo.insert!(%Category{name: "Hidden"})
    inside = Repo.exists?(from c in Category, where: c.name == "Hidden")

    in_task =
      Task.async(fn -> Repo.exists?(from c in Category, where: c.name == "Hidden") end)
      |> Task.await()

    {:error, {inside, in_task}}
  end)

assert result == {:error, {true, false}}
```

In C# and Go, the transaction is an object that you give to each call: a `DbTransaction`, or a `*sql.Tx`. In Ecto, the process is the context of the transaction. Each Repo call in that process uses the connection of the transaction, and no call in another process does. Do not start tasks inside a transaction and expect them to be part of it. Section 9 shows more about transactions.

## 4. Schemas Map Tables to Structs

### A Schema

```elixir
defmodule Shop.Catalog.Product do
  use Ecto.Schema
  import Ecto.Changeset

  alias Shop.Catalog.{Category, Dimensions, Tag}

  schema "products" do
    field :name, :string
    field :sku, :string
    field :price, :decimal
    field :stock, :integer, default: 0
    field :status, Ecto.Enum, values: [:draft, :active, :archived], default: :draft
    field :lock_version, :integer, default: 1
    embeds_one :dimensions, Dimensions, on_replace: :update
    belongs_to :category, Category
    many_to_many :tags, Tag, join_through: "products_tags", on_replace: :delete

    timestamps(type: :utc_datetime)
  end
end
```

- `schema "products"` gives the struct `%Product{}` and an `id` primary key of the Ecto type `:id`. The migration in section 10 makes it a `bigserial` column.
- `timestamps/1` adds `inserted_at` and `updated_at`. Ecto sets them on insert and on update.
- `belongs_to :category` adds the field `category_id` and the association `category`.
- `default:` is the value of the field in a new struct. It is not a default of the database column.

A struct is only a value in memory. It has no link to the database:

```elixir
%Shop.Catalog.Product{name: "Pen"}

#=> %Shop.Catalog.Product{
#=>   __meta__: #Ecto.Schema.Metadata<:built, "products">,
#=>   id: nil,
#=>   name: "Pen",
#=>   sku: nil,
#=>   price: nil,
#=>   stock: 0,
#=>   status: :draft,
#=>   lock_version: 1,
#=>   dimensions: nil,
#=>   category_id: nil,
#=>   category: #Ecto.Association.NotLoaded<association :category is not loaded>,
#=>   tags: #Ecto.Association.NotLoaded<association :tags is not loaded>,
#=>   inserted_at: nil,
#=>   updated_at: nil
#=> }
```

The field `__meta__` holds the table name and the state of the struct. The state is `:built` for a new struct, `:loaded` for a struct from the database, and `:deleted` after a delete. The Repo reads the state. It is not a connection, and it does not track changes.

### What the schema Macro Writes

`schema` and `field` are macros. They use the pattern of a DSL from the [macros tutorial](../elixir-macros/index.md#6-a-dsl-collects-values-then-writes-functions). Each `field` line adds a value to a module attribute. At the end of the block, the macro writes the struct and the functions. These outputs come from a script that ran against the example:

```elixir
Product.__info__(:functions)
#=> [__changeset__: 0, __schema__: 1, __schema__: 2, __struct__: 0, __struct__: 1, changeset: 2]

Product.__schema__(:fields)
#=> [:id, :name, :sku, :price, :stock, :status, :lock_version, :dimensions,
#=>  :category_id, :inserted_at, :updated_at]

Product.__schema__(:associations)
#=> [:category, :tags]
```

`changeset/2` is the only function that the module defines itself. The planner, the changeset functions and the Repo read `__schema__/1` and `__schema__/2` to learn the table, the fields and their types. This is how Ecto checks a field name without a database.

### Field Types

| Ecto type | PostgreSQL column | Python | Go | C# |
| --- | --- | --- | --- | --- |
| `:id` | `bigint` (`bigserial` for the primary key) | `int` | `int64` | `long` |
| `:binary_id` | `uuid` | `uuid.UUID` | `uuid.UUID` | `Guid` |
| `:string` | `varchar(255)` | `str` | `string` | `string` |
| `:integer` | `integer` | `int` | `int32` | `int` |
| `:decimal` | `numeric` | `Decimal` | `decimal.Decimal` (a library) | `decimal` |
| `:boolean` | `boolean` | `bool` | `bool` | `bool` |
| `:utc_datetime` | `timestamp(0) without time zone` | `datetime` in UTC | `time.Time` | `DateTime` |
| `:date` | `date` | `date` | `time.Time` | `DateOnly` |
| `:map` | `jsonb` | `dict` | `map[string]any` | `JsonDocument` |
| `{:array, :string}` | `varchar(255)[]` | `list[str]` | `[]string` | `string[]` |
| `Ecto.Enum` | The type that the migration gives, here `varchar(255)` | `enum.Enum` | Named constants | `enum` |

The PostgreSQL column is the type that a migration makes for the Ecto type. A test in the example reads the type of `inserted_at` from the database.

- Use `:decimal` for money, never `:float`.
- `:utc_datetime` makes a column **without** a time zone. Ecto writes the UTC time into it, and each other reader of the table must also treat the value as UTC.
- `:utc_datetime` keeps whole seconds only. Ecto refuses a `DateTime` with microseconds when it writes the value: `:utc_datetime expects microseconds to be empty`. Use `DateTime.utc_now(:second)`, or the type `:utc_datetime_usec`.

### Cast: From Outside Data to a Field Type

Each Ecto type has a cast function that turns outside data, such as a string from a form, into the type of the field. The rules are strict: the integer cast does not accept `"5.0"` or `" 5"`. These results come from `Ecto.Type.cast/2`, and a test in the example checks some of them:

<!-- @w-cast -->

### Enums and Embedded Schemas

`Ecto.Enum` stores the atom as a string and loads it back as an atom. An embedded schema stores a struct as JSON in one column:

```elixir
defmodule Shop.Catalog.Dimensions do
  use Ecto.Schema
  import Ecto.Changeset

  @primary_key false
  embedded_schema do
    field :width_cm, :integer
    field :height_cm, :integer
  end

  def changeset(dimensions, attrs) do
    dimensions
    |> cast(attrs, [:width_cm, :height_cm])
    |> validate_number(:width_cm, greater_than: 0)
    |> validate_number(:height_cm, greater_than: 0)
  end
end
```

| Value in Elixir | Value in PostgreSQL |
| --- | --- |
| `status: :active` | `'active'` |
| `dimensions: %Dimensions{width_cm: 10, height_cm: 20}` | `{"width_cm": 10, "height_cm": 20}` in a `jsonb` column |

A test in the example reads these values with raw SQL. Two other field options are useful:

- `virtual: true` makes a field with no column, such as a password before the hash.
- `redact: true` shows `**redacted**` in place of the value when you inspect a changeset. Ecto also leaves the field out when you inspect the struct: when the schema compiles, it derives the `Inspect` protocol without the redacted fields.

## 5. Changesets Check a Change Before the Write

A changeset is a struct that holds the data before the change, the changes, and the errors. Your code builds it with plain functions. Only a Repo call sends it to the database:

![The path of a changeset. The params from outside go to cast/3, which keeps the allowed keys and converts the types. The validate functions add an error for each broken rule. If the changeset is not valid, Repo.insert returns the error tuple with action insert, and no SQL goes out. If it is valid, Repo.insert sends the INSERT to PostgreSQL. Without a violation, the result is the ok tuple with the struct. If PostgreSQL reports a violation and a constraint function matches the name of the constraint, the result is the error tuple with the changeset. If no function matches, Ecto raises Ecto.ConstraintError. PostgreSQL reports one violation at a time.](images/changeset-pipeline.svg)

### Cast and Validate

```elixir
def changeset(product, attrs) do
  product
  |> cast(attrs, [:name, :sku, :price, :stock, :status, :category_id])
  |> cast_embed(:dimensions)
  |> validate_required([:name, :sku, :price])
  |> validate_length(:name, min: 2, max: 100)
  |> validate_format(:sku, ~r/^[A-Z]{3}-\d{4}$/)
  |> validate_number(:price, greater_than: 0)
  |> unique_constraint(:sku)
  |> check_constraint(:stock, name: :stock_must_not_be_negative)
  |> foreign_key_constraint(:category_id)
end
```

`cast/3` takes only the keys in its list and converts each value to the type of its field. Other keys have no effect, so a client cannot set `lock_version` through a form. This blocks mass assignment:

```elixir
Product.changeset(%Product{}, %{
  "name" => "Pen",
  "sku" => "PEN-0001",
  "price" => "1.50",
  "lock_version" => 99
}).changes

#=> %{name: "Pen", sku: "PEN-0001", price: Decimal.new("1.50")}
```

`cast/3` has three more rules that are not obvious:

- **An empty or blank string is not a value.** `cast/3` replaces `""` and `"   "` with the default of the field. A blank `name` becomes `nil`, so `validate_required/2` adds `can't be blank`. A blank `stock` becomes `0`, the default, and is not a change.
- **A value that does not cast is an error, not a change.** `"price" => "abc"` gives `price: {"is invalid", [type: :decimal, validation: :cast]}`, and `price` is not in the changes.
- **Only the changes are in `changes`.** A value that is equal to the current value of the field is not a change.

### What a Changeset Holds

```elixir
Product.changeset(%Product{}, %{name: "P", sku: "bad", price: "-1"})

#=> #Ecto.Changeset<
#=>   action: nil,
#=>   changes: %{name: "P", sku: "bad", price: Decimal.new("-1")},
#=>   errors: [
#=>     price: {"must be greater than %{number}",
#=>      [validation: :number, kind: :greater_than, number: Decimal.new("0")]},
#=>     sku: {"has invalid format", [validation: :format]},
#=>     name: {"should be at least %{count} character(s)",
#=>      [count: 2, validation: :length, kind: :min, type: :string]}
#=>   ],
#=>   data: #Shop.Catalog.Product<>,
#=>   valid?: false,
#=>   ...
#=> >
```

| Field | What it holds |
| --- | --- |
| `data` | The struct before the change |
| `changes` | Only the fields that change, with the cast values |
| `errors` | A message template and its values for each error, the newest error first |
| `valid?` | `false` if an error exists |
| `action` | `:insert`, `:update` or `:validate` after a Repo call or `apply_action/2` |

The validations do not stop at the first error. Each one runs and adds its errors, so a form can show all problems at once. Each error keeps its template and its values, so a translation library can make the message in each language. `Ecto.Changeset.traverse_errors/2` puts the values into the templates. The test helper `errors_on/1` of the example uses it:

```elixir
errors_on(changeset)

#=> %{
#=>   name: ["should be at least 2 character(s)"],
#=>   sku: ["has invalid format"],
#=>   price: ["must be greater than 0"]
#=> }
```

`validate_length/3` counts codepoints since Ecto 3.15, as PostgreSQL does. `"é"` as one codepoint is too short for `min: 2`, but `"e"` with a combining accent is two codepoints and passes. Give `count: :graphemes` to count what a person sees.

### Database Constraints Become Errors

The database is the final check for uniqueness, foreign keys and check constraints. A `*_constraint` function tells Ecto how to turn the database error into a changeset error:

| Changeset function | Database rule | Error |
| --- | --- | --- |
| `unique_constraint(:sku)` | A unique index on `sku`, named `products_sku_index` | `sku: ["has already been taken"]` |
| `check_constraint(:stock, name: ...)` | `CHECK (stock >= 0)` | `stock: ["is invalid"]` |
| `foreign_key_constraint(:category_id)` | A foreign key to `categories` | `category_id: ["does not exist"]` |

The Repo call returns `{:error, changeset}` with the error. The tests of the example check each row. Ecto matches the error by the name of the constraint, so the name in the changeset and the name in the migration must agree.

A Django `ModelForm` checks `unique=True` with a query before the insert. Two requests at the same time can both pass that check, and the second insert then raises `IntegrityError`. Ecto lets the database decide, and the second request gets a changeset error. The order of the checks has two results that surprise a new reader:

- **An invalid changeset sends no SQL.** `Repo.insert/2` returns `{:error, changeset}` at once. Therefore the constraint errors appear only after the validations pass. A user fixes the format of the SKU and sends the form again. Only then does the user see `has already been taken`.
- **PostgreSQL reports one violation at a time.** A row with a duplicate SKU and a negative stock gives only the error of the check constraint. PostgreSQL checks the check constraints before it writes to the unique index.

Without the constraint function, the same violation raises:

```text
** (Ecto.ConstraintError) constraint error when attempting to insert struct:

    * "products_sku_index" (unique_constraint)

If you would like to stop this constraint violation from raising an
exception and instead add it as an error to your changeset, please
call `unique_constraint/3` on your changeset with the constraint
`:name` as an option.
```

<!-- @d-changeset -->

### cast/3, change/2 and put_change/3

| | `cast/3` | `change/2` | `put_change/3` |
| --- | --- | --- | --- |
| Use it for | Data from outside: forms, JSON, CSV | Values that your code made | One value that your code made, in a changeset |
| Allowed keys | Only the keys in the list | All keys | The one key |
| Type conversion | Yes: `"5"` becomes `5` | No | No |

`Shop.Orders.Order` uses both kinds in one changeset. The client gives the quantity, but the code gives the product, so a client cannot order for another product:

```elixir
def changeset(order, %Product{} = product, attrs) do
  order
  |> cast(attrs, [:quantity])
  |> validate_required([:quantity])
  |> validate_number(:quantity, greater_than: 0)
  |> put_change(:product_id, product.id)
end
```

`change/2` and `put_change/3` trust their input. `change(product, stock: "five")` makes a changeset, and `Repo.update/2` then raises `Ecto.ChangeError`: ``value `"five"` for `Shop.Catalog.Product.stock` in `update` does not match type :integer``.

A schema can have more than one changeset function, one for each use: for example `registration_changeset/2` and `email_changeset/2` in a user schema. Each function allows and checks different fields.

### A Changeset Without a Schema

A changeset can validate data that has no table, such as a search form:

```elixir
def validate_search(params) do
  types = %{query: :string, max_price: :decimal}

  {%{}, types}
  |> Ecto.Changeset.cast(params, Map.keys(types))
  |> Ecto.Changeset.validate_required([:query])
  |> Ecto.Changeset.apply_action(:validate)
end
```

```elixir
Catalog.validate_search(%{"query" => "pen", "max_price" => "5"})
#=> {:ok, %{query: "pen", max_price: Decimal.new("5")}}

Catalog.validate_search(%{"max_price" => "five"})
#=> {:error, changeset}, with query: ["can't be blank"] and max_price: ["is invalid"] in errors_on/1
```

`apply_action/2` applies the changes when the changeset is valid. It sends nothing to a database.

| | Django | FastAPI | ASP.NET Core | Go | Ecto |
| --- | --- | --- | --- | --- | --- |
| Allowed fields | `ModelForm.Meta.fields` | The Pydantic model | A DTO, `[Bind]` | The struct that you decode into | The list in `cast/3` |
| Type conversion | Form fields | Pydantic | Model binding | `json.Unmarshal` | `cast/3` |
| Validation | `clean()`, validators | Pydantic validators | DataAnnotations, FluentValidation | A validator library | `validate_*` |
| Errors for the form | `form.errors` | A 422 response | `ModelState` | Your own type | `changeset.errors` |
| Errors from the database | An `IntegrityError` exception | An `IntegrityError` exception | A `DbUpdateException` | An error from the driver | An error in the changeset |

## 6. The Repo Does All the I/O

### Functions and Their Results

| Function | Result |
| --- | --- |
| `Repo.get(Product, id)` | A struct, or `nil` |
| `Repo.get!(Product, id)` | A struct, or it raises `Ecto.NoResultsError` |
| `Repo.get_by(Product, sku: "PEN-0001")` | A struct, or `nil` |
| `Repo.all(query)` | A list |
| `Repo.one(query)` | A struct or `nil`. It raises `Ecto.MultipleResultsError` if the query returns more than one row |
| `Repo.exists?(query)` | `true` or `false` |
| `Repo.aggregate(Product, :count)` | A number |
| `Repo.insert(changeset)` | `{:ok, struct}` or `{:error, changeset}` |
| `Repo.update(changeset)` | `{:ok, struct}` or `{:error, changeset}` |
| `Repo.delete(struct)` | `{:ok, struct}` or `{:error, changeset}` |
| `Repo.insert_all(Product, rows)` | `{count, nil}` |
| `Repo.update_all(query, set: [...])` | `{count, nil}` |
| `Repo.delete_all(query)` | `{count, nil}` |
| `Repo.preload(structs, :assoc)` | The structs with the association loaded |
| `Repo.stream(query)` | A lazy stream of rows. It works only inside a transaction |

The functions with `!` raise an exception where the others return an error tuple. This table maps the common operations:

| Operation | Django ORM | EF Core | Ecto |
| --- | --- | --- | --- |
| Load by ID | `Product.objects.get(pk=1)` | `db.Products.Find(1)` | `Repo.get!(Product, 1)` |
| Insert | `Product(...).save()` | `db.Add(p)`, `db.SaveChanges()` | `Repo.insert(changeset)` |
| Update | `p.stock = 3`, `p.save()` | `p.Stock = 3`, `db.SaveChanges()` | `Repo.update(Product.changeset(p, %{stock: 3}))` |
| Delete | `p.delete()` | `db.Remove(p)`, `db.SaveChanges()` | `Repo.delete(p)` |
| Load an association | On access, or `select_related` | On access with proxies, or `Include` | Only with `preload` |
| Transaction | `transaction.atomic()` | `BeginTransaction()` | `Repo.transact/2` |

`%{product | stock: 3}` makes a new struct and writes nothing. Without a changeset and a Repo call, no change reaches the database. `Repo.update/2` with a changeset that has no changes sends no query at all, and it does not change `updated_at`. A test in the example checks this.

### Upsert

```elixir
def upsert_product(attrs) do
  %Product{}
  |> Product.changeset(attrs)
  |> Repo.insert(
    on_conflict: {:replace, [:price, :stock, :updated_at]},
    conflict_target: :sku,
    returning: true
  )
end
```

```sql
INSERT INTO "products" ("name","status","sku","price","stock","lock_version","inserted_at","updated_at")
VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
ON CONFLICT ("sku") DO UPDATE SET
  "price" = EXCLUDED."price","stock" = EXCLUDED."stock","updated_at" = EXCLUDED."updated_at"
RETURNING "id","updated_at","inserted_at","category_id","dimensions","lock_version","status","stock","price","sku","name"
```

A second call with the same `sku` updates the price and the stock of the row that exists, and returns the same `id`. `returning: true` makes the struct show the values in the database after the update. The `INSERT` lists the fields that are not `nil`, so the defaults of the struct, `status`, `stock` and `lock_version`, go into the SQL. The order of the columns can change from one run to the next.

### insert_all Skips the Changeset

`Repo.insert_all/3` sends one `INSERT` for many rows. It is fast, and it skips the changeset, the validations, the defaults of the struct and the timestamps. Set the timestamps yourself:

```elixir
def import_products(rows) do
  now = DateTime.utc_now(:second)
  entries = Enum.map(rows, &Map.merge(&1, %{inserted_at: now, updated_at: now}))
  Repo.insert_all(Product, entries)
end
```

Without the timestamps, PostgreSQL refuses the row:

```text
** (Postgrex.Error) ERROR 23502 (not_null_violation) null value in column "inserted_at" of relation "products" violates not-null constraint
```

The `INSERT` contains only the columns of the maps. For a column that a map does not have, Ecto sends `DEFAULT`, so the default of the database applies:

```sql
INSERT INTO "products" ("name","sku","price","stock","updated_at","inserted_at")
VALUES ($1,$2,$3,DEFAULT,$4,$5),($6,$7,$8,$9,$10,$11)
```

`DateTime.utc_now(:second)` is necessary here. With `DateTime.utc_now()`, Ecto raises `:utc_datetime expects microseconds to be empty`.

### Optimistic Locks

```elixir
def rename_product(%Product{} = product, name) do
  product
  |> Product.changeset(%{name: name})
  |> Ecto.Changeset.optimistic_lock(:lock_version)
  |> Repo.update(stale_error_field: :lock_version)
end
```

```sql
begin
UPDATE "products" SET "name" = $1, "lock_version" = $2, "updated_at" = $3 WHERE "id" = $4 AND "lock_version" = $5
commit
```

`optimistic_lock/2` adds `lock_version = <old value>` to the `WHERE` clause and adds 1 to the value. If another process updated the row first, the `UPDATE` changes no row. With `stale_error_field`, the result is `{:error, changeset}` with `lock_version: ["is stale"]`. Without the option, `Repo.update/2` raises `Ecto.StaleEntryError`. `optimistic_lock/2` sets the new value in a `prepare_changes/2` callback, and the Repo runs a changeset with such a callback in a transaction. Therefore the log shows `begin` and `commit`. Compare `[ConcurrencyCheck]` and row versions in EF Core, which raise `DbUpdateConcurrencyException`.

<!-- @w-lock -->

## 7. Queries Are Data That Macros Build

### Keyword Syntax

```elixir
def list_low_stock(limit) do
  from(p in Product,
    where: p.stock < ^limit,
    order_by: [asc: p.stock, asc: p.name],
    select: {p.name, p.stock}
  )
  |> Repo.all()
end
```

```sql
SELECT p0."name", p0."stock" FROM "products" AS p0 WHERE (p0."stock" < $1) ORDER BY p0."stock", p0."name"
```

`p` is a **binding**: a name for the table in this query, as in `FROM products AS p`. It is not an Elixir variable. `p.stock` is not a field access on a struct, and `p` has no value when the code runs.

### How the Query Macros Work

`from/2`, `where/3` and the other query functions are macros. A macro gets the code of its arguments, not their values, as the [macros tutorial](../elixir-macros/index.md#3-a-macro-turns-code-into-other-code) explains. When `list_low_stock/1` compiles, `from/2` reads `p.stock < ^limit` as a tree and turns it into data for the query struct:

- `p.stock` becomes a field of the first binding.
- `^limit` becomes a parameter. The macro writes code that puts the value of `limit` into a list beside the expression when the function runs.
- `<` must be an operator that Ecto knows. A call to an Elixir function inside the query stops the compile:

```text
** (Ecto.Query.CompileError) `String.length("abc")` is not a valid query expression.

* If you intended to call an Elixir function or introduce a value,
  you need to explicitly interpolate it with ^
```

Compute the value outside the query and pin it with `^`, or call a database function with `fragment/1`. The deep dive shows the data in the struct.

<details class="deep">
<summary><strong>Deep dive: what the query struct holds.</strong> The expression with a placeholder, and the pinned value with its type.</summary>

### What the Query Struct Holds

A test in the example checks these parts of a query:

```elixir
limit = 5
query = from(p in Product, where: p.stock < ^limit, select: p.name)

%Ecto.Query{wheres: [where]} = query

where.expr
#=> {:<, [], [{{:., [], [{:&, [], [0]}, :stock]}, [], []}, {:^, [], [0]}]}

where.params
#=> [{5, {0, :stock}}]
```

- `{:&, [], [0]}` is the binding at position 0, the `p` of the query. `{{:., [], [binding, :stock]}, [], []}` is the field `stock` of that binding.
- `{:^, [], [0]}` is a placeholder for parameter 0. The value is not in the expression.
- `params` holds the value `5` and the field it compares with, `{0, :stock}`. The planner casts the value to the type of that field when the query runs.

The expression has the same shape for each value of `limit`. Therefore the planner finds the same entry in the query cache, and PostgreSQL reuses the same prepared statement. A value in the SQL text makes a new statement for each value. This is the second reason for `^`, after the protection against SQL injection.

</details>

### Pipe Syntax and Composition

Each function in `Ecto.Query` takes a query and returns a new query. A function can add clauses one at a time:

```elixir
def search_query(filters) do
  filters
  |> Enum.reduce(Product, fn
    {:name, name}, query -> where(query, [p], ilike(p.name, ^"%#{name}%"))
    {:max_price, price}, query -> where(query, [p], p.price <= ^price)
    {:status, status}, query -> where(query, [p], p.status == ^status)
  end)
  |> order_by(:name)
end
```

`search_query(name: "pe", max_price: Decimal.new("10"))` gives this SQL:

```sql
SELECT p0."id", p0."name", p0."sku", p0."price", p0."stock", p0."status", p0."lock_version", p0."dimensions", p0."category_id", p0."inserted_at", p0."updated_at" FROM "products" AS p0 WHERE (p0."name" ILIKE $1) AND (p0."price" <= $2) ORDER BY p0."name"
-- params: ["%pe%", Decimal.new("10")]
```

- `Product` is a valid start, because a schema module is also a query.
- `[p]` in `where/3` names the first binding again. In each call you give the bindings that the expression uses.
- Each `where/3` joins its condition to the others with `AND`. For conditions with `or`, use `or_where/3`, or build the condition with `dynamic/2` in another function.
- `^"%#{name}%"` builds the pattern in Elixir and sends it as one parameter. The `%` signs of the pattern are in the value, not in the SQL text.

<!-- @w-query -->

### Pinned Values and Literals

| In the query | In the SQL |
| --- | --- |
| `p.stock < ^limit` | `p0."stock" < $1`, with `limit` as a parameter |
| `p.stock < 5` | `p0."stock" < 5`, inside the SQL text |
| `p.status == :active` | `p0."status" = 'active'`, inside the SQL text |
| `p.status == ^status` | `p0."status" = $1`, with the parameter `"active"` |
| `p.id in ^ids` | `p0."id" = ANY($1)`, with the list as one parameter |
| `p.id in [1, 2, 3]` | `p0."id" IN (1,2,3)`, inside the SQL text |

- `^` makes a parameter. Ecto never puts a pinned value into the SQL text, so a pinned value cannot cause SQL injection.
- A literal value in the query is part of the code, so Ecto writes it into the SQL text.
- `in ^ids` sends one array parameter. The SQL text is the same for 3 or 3,000 IDs, so the prepared statement stays the same.
- The planner casts each pinned value to the type of its field. `p.stock < ^"five"` raises `Ecto.Query.CastError`: ``value `"five"` in `where` cannot be cast to type :integer``. No SQL goes to the database.
- The planner checks field names. `p.stok` raises `Ecto.QueryError` with ``field `stok` in `where` does not exist in schema Shop.Catalog.Product`` and ``Did you mean `stock`?``. No SQL goes to the database.

<!-- @w-pin -->

### Joins, Groups and Subqueries

```elixir
def count_by_category do
  from(p in Product,
    join: c in assoc(p, :category),
    group_by: c.name,
    order_by: c.name,
    select: {c.name, count(p.id)}
  )
  |> Repo.all()
end
```

```sql
SELECT c1."name", count(p0."id") FROM "products" AS p0
INNER JOIN "categories" AS c1 ON c1."id" = p0."category_id"
GROUP BY c1."name" ORDER BY c1."name"
```

`assoc(p, :category)` reads the join condition from the schema.

```elixir
def above_average_price do
  average = from(p in Product, select: avg(p.price))

  from(p in Product, where: p.price > subquery(average), order_by: p.name, select: p.name)
  |> Repo.all()
end
```

```sql
SELECT p0."name" FROM "products" AS p0
WHERE (p0."price" > (SELECT avg(sp0."price") FROM "products" AS sp0)) ORDER BY p0."name"
```

### Named Bindings

A positional binding such as `[p]` depends on the order of the joins. A named binding works in each function that composes the query:

```elixir
def products, do: from(p in Product, as: :product)

def with_category(query) do
  join(query, :inner, [product: p], c in assoc(p, :category), as: :category)
end

def in_category(query, name) do
  where(query, [category: c], c.name == ^name)
end
```

```elixir
Catalog.products()
|> Catalog.with_category()
|> Catalog.in_category("Tools")
|> select([product: p], p.name)
|> Repo.all()

#=> ["Hammer", "Saw"]
```

### Row Locks

```elixir
from(p in Product, where: p.id == ^product_id, lock: "FOR UPDATE")
```

```sql
SELECT p0."id", ... FROM "products" AS p0 WHERE (p0."id" = $1) FOR UPDATE
```

Section 9 uses this lock in a transaction.

### See the SQL Before It Runs

`Repo.to_sql/2` returns the SQL and the parameters without a call to the database. Ecto SQL 3.15 adds the task `mix ecto.query`, which does the same from the command line:

```console
mix ecto.query --to-sql "from p in Shop.Catalog.Product, where: p.stock < 5, select: p.name"
```

```text
SQL:
SELECT p0."name" FROM "products" AS p0 WHERE (p0."stock" < 5)

Params:
[]
```

Without `--to-sql`, the task runs the query in a read-only transaction and prints the rows. `--explain` prints the query plan of PostgreSQL.

### Compared With Other Query Builders

| | Django | SQLAlchemy | EF Core with LINQ | GORM | Ecto |
| --- | --- | --- | --- | --- | --- |
| Filter | `.filter(stock__lt=10)` | `.where(Product.stock < 10)` | `.Where(p => p.Stock < 10)` | `.Where("stock < ?", 10)` | `where: p.stock < 10` |
| Columns | `.values_list("name")` | `select(Product.name)` | `.Select(p => p.Name)` | `.Select("name")` | `select: p.name` |
| Join | `select_related` | `.join(Category)` | `.Include`, `join` | `.Joins("Category")` | `join: c in assoc(p, :category)` |
| Raw SQL | `.raw()`, `RawSQL` | `text()` | `FromSql` | `.Raw()` | `fragment/1`, `Repo.query/2` |
| When it runs | When the code reads the QuerySet | `session.execute` | When the code enumerates | At the finisher, such as `.Find` | Only at a Repo call |
| Field check | When it runs | When it runs | When it compiles | In the database | When the planner runs, before the SQL goes out |
| See the SQL | `str(qs.query)` | `str(stmt)` | `ToQueryString()` | `.ToSQL()` | `Repo.to_sql(:all, query)` |

Django QuerySets and LINQ queries are lazy too, but they run when the code reads them. An Ecto query is only a struct: a loop over it or a print of it sends no SQL.

## 8. Associations Load Only When You Ask

### Declare Them in the Schema

| Macro | Meaning | Foreign key |
| --- | --- | --- |
| `belongs_to :category, Category` | Each product has one category | `category_id` in `products` |
| `has_many :products, Product` | Each category has many products | `category_id` in `products` |
| `has_one :profile, Profile` | Each user has one profile | `user_id` in `profiles` |
| `many_to_many :tags, Tag, join_through: "products_tags"` | Products and tags, both ways | A join table |

The example has the first two and the last one. The `has_one` row is not in the example.

### Nothing Loads by Itself

```elixir
product = Repo.get_by!(Product, sku: "PEN-0001")

product.category
#=> #Ecto.Association.NotLoaded<association :category is not loaded>

Repo.preload(product, :category).category.name
#=> "Office"
```

Django and EF Core with proxies load an association when the code reads it. In a loop over 100 products, that is 100 queries: the N+1 problem. Ecto returns `%Ecto.Association.NotLoaded{}` instead, so the extra queries cannot happen without a visible `preload`. But a `preload` inside a loop has the same cost.

### Three Ways to Load an Association

![Three ways to load the category of five products. Left: Repo.preload inside a loop sends one query for the products and then one query for the category of each product, six queries in all. Middle: Repo.preload on the whole list sends two queries: one for the products, and one for the categories of all products with WHERE id = ANY. Right: a join with preload sends one query, and each row has the columns of the product and the columns of its category.](images/preload-strategies.svg)

**A preload in its own query.** `Repo.preload/2` on a list runs one more query for each association, for all the structs together:

```elixir
Product |> Repo.all() |> Repo.preload(:category)
```

```sql
SELECT p0."id", p0."name", ... FROM "products" AS p0
SELECT c0."id", c0."name", c0."inserted_at", c0."updated_at", c0."id" FROM "categories" AS c0 WHERE (c0."id" = ANY($1))
```

**A preload from a join.** The data comes in the same query:

```elixir
def list_active_with_category do
  from(p in Product,
    join: c in assoc(p, :category),
    where: p.status == :active,
    order_by: [c.name, p.name],
    preload: [category: c]
  )
  |> Repo.all()
end
```

```sql
SELECT p0."id", ..., c1."id", c1."name", c1."inserted_at", c1."updated_at"
FROM "products" AS p0 INNER JOIN "categories" AS c1 ON c1."id" = p0."category_id"
WHERE (p0."status" = 'active') ORDER BY c1."name", p0."name"
```

The tests of the example count the queries: six for a preload inside a loop over five products, two for a preload of the list, and one for the join.

<!-- @w-preload -->

| | Django | EF Core | Ecto |
| --- | --- | --- | --- |
| A join | `select_related` | `Include` (one query) | `join` with `preload: [category: c]` |
| A separate query | `prefetch_related` | `Include` with `AsSplitQuery()` | `preload: :category` or `Repo.preload/2` |

Use a join preload for `belongs_to` and when you filter on the association. Use a separate preload for `has_many`, because a join repeats the parent row for each child.

A preload of two or more associations at the same level, for example `Repo.preload(products, [:category, :tags])`, runs in parallel tasks on a machine with more than one core. Each task takes its own connection from the pool. Inside a transaction, the queries run one after the other on the connection of the transaction.

### Change an Association

`put_assoc/3` replaces an association with structs that you have. The association must be loaded:

```elixir
pen
|> Repo.preload(:tags)
|> Ecto.Changeset.change()
|> Ecto.Changeset.put_assoc(:tags, [red, blue])
|> Repo.update!()
```

`on_replace: :delete` in the schema tells Ecto to delete the rows of the join table for tags that are no longer in the list. A second `put_assoc/3` with `[red]` sends `DELETE FROM "products_tags" ...` for `blue`. Without the preload, `put_assoc/3` raises: ``attempting to cast or change association `tags` from `Shop.Catalog.Product` that was not loaded``. For nested forms with data from outside, use `cast_assoc/3`, which calls the changeset of each child.

## 9. Transactions Belong to a Process

### Repo.transact/2

`Repo.transact/2` runs a function in a transaction. The result of the function decides the end:

| The function | Ecto does |
| --- | --- |
| Returns `{:ok, value}` | Commits, and returns `{:ok, value}` |
| Returns `{:error, reason}` | Rolls back, and returns `{:error, reason}` |
| Calls `Repo.rollback(value)` | Rolls back at once, and returns `{:error, value}` |
| Raises an exception | Rolls back, and raises the exception again |
| Returns another value, such as `:ok` | Rolls back, and raises `ArgumentError`: `expected to return {:ok, _} or {:error, _}, got: :ok` |

The documentation of Ecto 3.15 marks the older `Repo.transaction/2` as deprecated. It wraps the result of the function in `{:ok, result}`, so a plain `:ok` from the function commits.

```elixir
def place_order(product_id, quantity) do
  Repo.transact(fn ->
    product = Repo.one!(from p in Product, where: p.id == ^product_id, lock: "FOR UPDATE")

    with :ok <- check_stock(product, quantity),
         {:ok, order} <- insert_order(product, quantity),
         {:ok, _product} <- take_stock(product, quantity) do
      {:ok, order}
    end
  end)
end
```

`FOR UPDATE` locks the product row until the end of the transaction. Two orders for the same product then run one after the other, and the stock check cannot pass for both. If `check_stock/2` returns `{:error, :insufficient_stock}`, the `with` returns that tuple, and the transaction rolls back.

A test in the example starts 20 tasks that order the last item at the same time, outside the sandbox. One order succeeds. The other 19 get `{:error, :insufficient_stock}`, and the stock stays at 0.

<!-- @w-tx -->

### Ecto.Multi

`Ecto.Multi` describes the steps of a transaction as data, with a name for each step. Each step can read the results of the steps before it:

```elixir
def place_order_multi(product_id, quantity) do
  Multi.new()
  |> Multi.one(:product, from(p in Product, where: p.id == ^product_id, lock: "FOR UPDATE"))
  |> Multi.run(:stock_check, fn _repo, %{product: product} ->
    with :ok <- check_stock(product, quantity), do: {:ok, product.stock}
  end)
  |> Multi.insert(:order, fn %{product: product} ->
    Order.changeset(%Order{}, product, %{quantity: quantity})
  end)
  |> Multi.update(:product_stock, fn %{product: product} ->
    Ecto.Changeset.change(product, stock: product.stock - quantity)
  end)
  |> Repo.transact()
end
```

| Result | Shape |
| --- | --- |
| Success | `{:ok, %{product: %Product{}, stock_check: 5, order: %Order{}, product_stock: %Product{}}}` |
| Failure | `{:error, :stock_check, :insufficient_stock, %{product: %Product{}}}` |

The failure names the step that failed, its error, and the results of the steps that ran before it. Use `Repo.transact/2` with a function for a few steps. Use `Ecto.Multi` when you build the steps in different functions, test them as data, or need to know which step failed.

### Nested Transactions

A `Repo.transact/2` inside another one does not start a savepoint. It runs inside the outer transaction. If the inner one rolls back, the whole transaction rolls back:

```elixir
result =
  Repo.transact(fn ->
    Repo.insert!(%Category{name: "Outer"})
    inner = Repo.transact(fn -> {:error, :inner} end)
    {:ok, inner}
  end)

assert result == {:error, :rollback}
refute Repo.exists?(from c in Category, where: c.name == "Outer")
```

The outer function returned `{:ok, inner}`, but the result is `{:error, :rollback}`, and the category is not saved. After the inner rollback, the next statement in the outer function raises `DBConnection.ConnectionError` with the message `transaction rolling back`. Django `atomic()` blocks inside each other make savepoints, so an inner failure can stay inside the inner block. Ecto does not.

### A Database Error Ends the Transaction

When a statement fails in PostgreSQL, for example on a unique index, PostgreSQL aborts the whole transaction. The changeset error comes back as a value, but the next statement in the same transaction fails:

```elixir
Repo.transact(fn ->
  {:error, _changeset} = Catalog.create_product(%{name: "Copy", sku: "HAM-0001", price: "1"})
  Repo.insert!(%Category{name: "Failure note"})
  {:ok, :noted}
end)

#=> ** (Postgrex.Error) ERROR 25P02 (in_failed_sql_transaction) current transaction is aborted, commands ignored until end of transaction block
```

This code is in a test of the example. `mode: :savepoint` puts a savepoint before the statement. After a failure, Ecto rolls back to the savepoint, and the transaction stays usable:

```elixir
changeset = Product.changeset(%Product{}, %{name: "Copy", sku: "HAM-0001", price: "1"})
{:error, failed} = Repo.insert(changeset, mode: :savepoint)
Repo.insert!(%Category{name: "Failure note"})
```

The other way is to handle the error after the transaction ends. A validation error does not abort the transaction, because an invalid changeset sends no SQL.

| | Django | SQLAlchemy | EF Core | Go | Ecto |
| --- | --- | --- | --- | --- | --- |
| Start | `with transaction.atomic():` | `with session.begin():` | `BeginTransaction()` | `db.BeginTx(ctx, nil)` | `Repo.transact(fn -> ... end)` |
| Commit | At the end of the block | At the end of the block | `Commit()` | `tx.Commit()` | The function returns `{:ok, _}` |
| Roll back | An exception | An exception | `Rollback()` | `tx.Rollback()` | The function returns `{:error, _}` |
| Where the transaction lives | The thread | The session | The `DbContext` | The `*sql.Tx` value | The process |
| Nested | Savepoints | `begin_nested()` | Savepoints | None | One transaction |

## 10. Migrations Are Code That You Write

### A Migration

```elixir
defmodule Shop.Repo.Migrations.CreateCatalog do
  use Ecto.Migration

  def change do
    create table(:categories) do
      add :name, :string, null: false

      timestamps(type: :utc_datetime)
    end

    create unique_index(:categories, [:name])

    create table(:products) do
      add :name, :string, null: false
      add :sku, :string, null: false
      add :price, :decimal, precision: 10, scale: 2, null: false
      add :stock, :integer, null: false, default: 0
      add :status, :string, null: false, default: "draft"
      add :dimensions, :map
      add :lock_version, :integer, null: false, default: 1
      add :category_id, references(:categories, on_delete: :restrict)

      timestamps(type: :utc_datetime)
    end

    create unique_index(:products, [:sku])
    create index(:products, [:category_id])
    create constraint(:products, :stock_must_not_be_negative, check: "stock >= 0")

    create table(:tags) do
      add :name, :string, null: false
    end

    create table(:products_tags, primary_key: false) do
      add :product_id, references(:products, on_delete: :delete_all), null: false
      add :tag_id, references(:tags, on_delete: :delete_all), null: false
    end

    create unique_index(:products_tags, [:product_id, :tag_id])
  end
end
```

- `table/1` adds an `id` column of the type `bigserial` as the primary key.
- `unique_index(:products, [:sku])` gets the name `products_sku_index`, the name that `unique_constraint(:sku)` expects.
- `change/0` describes the migration in one direction. Ecto knows how to reverse most commands, so `mix ecto.rollback` works with no more code.
- `mix ecto.gen.migration add_barcode_to_products` makes an empty file with a timestamp in its name. The timestamp is the version.
- Ecto stores the version of each migration that ran in the table `schema_migrations`.

```text
$ mix ecto.migrations

  Status    Migration ID    Migration Name
--------------------------------------------------
  up        20261201090000  create_catalog
  up        20261201090100  create_orders
  up        20261201090200  add_name_index_to_products
```

### What a Rollback Can Reverse

`mix ecto.rollback` runs `change/0` backward: the last command first. Ecto reverses each command with a fixed rule, and raises `Ecto.MigrationError` for a command that has no rule. A migration with a table, an index and a check constraint therefore drops the constraint, then the index, then the table. For such a command, write `up/0` and `down/0`, or use `execute/2` with the SQL for both directions. These results come from a script that ran migrations up and down against the example:

<!-- @w-reverse -->

### The Schema and the Migration Are Separate

Ecto never compares the schemas with the database. You write each migration, and you change the schema to match. Django `makemigrations`, Alembic `--autogenerate` and EF Core `migrations add` generate a migration from the model. Ecto is like goose and golang-migrate in Go: each migration is code that you write. The generators of [Phoenix](../phoenix/index.md) write the first migration and schema for a new resource, but after that you write each change.

### An Index Without a Table Lock

By default, Ecto runs each migration in a transaction, and it locks the table `schema_migrations` so that two nodes cannot run the same migration. `CREATE INDEX CONCURRENTLY` cannot run in a transaction, so turn both off for that migration:

```elixir
defmodule Shop.Repo.Migrations.AddNameIndexToProducts do
  use Ecto.Migration

  @disable_ddl_transaction true
  @disable_migration_lock true

  def change do
    create index(:products, [:name], concurrently: true)
  end
end
```

## 11. Tests Run in the SQL Sandbox

### The Sandbox

The SQL sandbox gives each test its own connection, inside a transaction that rolls back at the end of the test. Tests with `async: true` run in parallel, each in its own transaction. The documentation of the sandbox supports this for PostgreSQL only.

```elixir
# test/test_helper.exs
ExUnit.start()
Ecto.Adapters.SQL.Sandbox.mode(Shop.Repo, :manual)
```

```elixir
# test/support/data_case.ex, in the setup
setup tags do
  pid = Ecto.Adapters.SQL.Sandbox.start_owner!(Shop.Repo, shared: not tags[:async])
  on_exit(fn -> Ecto.Adapters.SQL.Sandbox.stop_owner(pid) end)
  :ok
end
```

```elixir
# config/test.exs
config :shop, Shop.Repo,
  username: "postgres",
  password: "postgres",
  hostname: "localhost",
  database: "ecto_example_test",
  pool: Ecto.Adapters.SQL.Sandbox,
  pool_size: System.schedulers_online() * 2
```

`start_owner!/2` starts an owner process, an `Agent` that checks out the connection and allows the test process to use it. The connection then stays checked out until `on_exit/1`, also when the test process ends first.

![The sandbox in a test. The owner process that start_owner!/2 starts holds one connection inside a transaction: BEGIN when the test starts, ROLLBACK in on_exit. Each async test has its own connection and transaction in PostgreSQL, so the tests run in parallel. The owner allows the test process to use the connection. A Task that the test starts uses the connection too, because the task finds the test through $callers. A process from spawn has no connection and raises DBConnection.OwnershipError. A process after Sandbox.allow uses the connection. In shared mode, any process uses the connection, but only with async: false. A GenServer that the application started is like the spawned process.](images/sandbox-ownership.svg)

### Other Processes Need an Allowance

The owner process lends the connection to the test process only. Another process that the test starts has no connection, unless one of these rules applies:

| Process | Can it use the connection of the test |
| --- | --- |
| A `Task` that the test starts | Yes. The task knows its caller through `$callers` |
| A process from `spawn/1` | No. It raises `DBConnection.OwnershipError` |
| A process after `Ecto.Adapters.SQL.Sandbox.allow(Repo, self(), pid)` | Yes |
| Any process, in shared mode (`async: false`) | Yes |

A GenServer that your application starts is in the second row. Give it an allowance, or run that test with `async: false`. The tests of the example check each row.

<!-- @w-sandbox -->

### Tests That Need Real Commits

The sandbox cannot show concurrency between transactions, because all the processes of a test share one connection. The concurrency tests of the example switch the sandbox to `:auto` mode. In that mode, each process takes its own connection, and each commit is real. The tests clean the tables at the end:

```elixir
setup do
  Sandbox.mode(Repo, :auto)

  on_exit(fn ->
    Repo.query!("TRUNCATE orders, products_tags, products, tags, categories")
    Sandbox.mode(Repo, :manual)
  end)
end
```

The module has `async: false`. ExUnit runs the async modules first and the other modules after them, so no sandboxed test runs at the same time.

| | Django | Go | EF Core | Ecto |
| --- | --- | --- | --- | --- |
| Isolation | `TestCase` puts each test in a transaction | `txdb`, or your own transaction | The in-memory provider, which is not a real database | The sandbox, on the real database |
| Parallel tests | `--parallel`, with a copy of the database for each worker | `t.Parallel()` with your own isolation | Depends on the provider | `async: true` |

## 12. Traps for Each Background

### From Django

- A struct has no `save()`. Give a changeset to `Repo.insert/2` or `Repo.update/2`.
- `product.category` does not load. It is `%Ecto.Association.NotLoaded{}` until you preload it.
- Migrations do not generate. Write each one, and change the schema to match.
- Nested `Repo.transact/2` calls make no savepoints. An inner rollback rolls back everything.
- A unique check is not a query before the insert. The database decides, and `unique_constraint/2` turns its error into a changeset error.

### From SQLAlchemy

- Ecto has no session and no unit of work. Nothing writes at the end of a block. Each Repo call writes at once.
- Ecto has no identity map. Two loads of the same row give two structs, and a change to one does not change the other.
- A failed statement aborts the transaction in PostgreSQL. Use `mode: :savepoint` if the transaction must continue.

### From EF Core

- Ecto has no change tracking. A change to a struct field does nothing. Make a changeset.
- `Include` becomes `preload`. LINQ becomes the `Ecto.Query` macros, and a call to your own function inside a query does not compile.
- A transaction lives in the process, not in a context object. A `Task` inside it uses another connection.
- `DbUpdateException` for a unique index becomes a changeset error when the changeset has `unique_constraint/2`.

### From Go With GORM or sqlc

- The Repo checks field names and casts parameters before it sends the query. A wrong type fails before the database sees it.
- No `context.Context` carries the transaction. The process does.
- No context deadline stops a query. The `:timeout` option does, and its default is 15 seconds.
- `insert_all/3` skips timestamps and the defaults of the struct, as a raw `INSERT` does.
- A `map` field or an embedded schema needs a JSON library for Postgrex (section 2).

### For Everyone

- `cast/3` turns an empty string into the default of the field. A form that sends `""` for a field sends no value.
- A `:utc_datetime` field refuses microseconds. Use `DateTime.utc_now(:second)`.
- A full pool drops a caller after a few seconds, not at once. Section 3 shows the rules.

## 13. SQL to Ecto Quick Reference

The SQL in this table comes from `Repo.to_sql/2` against the example. The table shows only the part of the SQL that changes.

| SQL | Ecto |
| --- | --- |
| `SELECT * FROM products` | `Repo.all(Product)` |
| `SELECT name, stock FROM products` | `from p in Product, select: {p.name, p.stock}` |
| `WHERE stock < $1` | `where: p.stock < ^limit` |
| `WHERE name ILIKE $1` | `where: ilike(p.name, ^pattern)` |
| `WHERE id = ANY($1)` | `where: p.id in ^ids` |
| `WHERE category_id IS NULL` | `where: is_nil(p.category_id)` |
| `ORDER BY stock DESC NULLS LAST` | `order_by: [desc_nulls_last: p.stock]` |
| `LIMIT 10 OFFSET 20` | `limit: 10, offset: 20` |
| `INNER JOIN categories c ON ...` | `join: c in assoc(p, :category)` |
| `LEFT OUTER JOIN categories c ON ...` | `left_join: c in assoc(p, :category)` |
| `GROUP BY ... HAVING count(...) > 1` | `group_by: c.name, having: count(p.id) > 1` |
| `SELECT count(*)` | `Repo.aggregate(Product, :count)` |
| `WHERE price > (SELECT avg(price) ...)` | `where: p.price > subquery(average)` |
| `FOR UPDATE` | `lock: "FOR UPDATE"` |
| `INSERT ... ON CONFLICT DO UPDATE` | `Repo.insert(changeset, on_conflict: ..., conflict_target: ...)` |
| `UPDATE products SET stock = stock + 1 WHERE ...` | `Repo.update_all(query, inc: [stock: 1])` |
| `DELETE FROM products WHERE ...` | `Repo.delete_all(query)` |
| A function that Ecto does not know | `fragment("lower(?)", p.name)` |

## 14. Where to Go Next

### Run the Example

```console
cd example
mix deps.get
mix test
```

The project expects PostgreSQL on `localhost:5432`, with the user `postgres` and the password `postgres`. Change `config/dev.exs` and `config/test.exs` for other values. `mix test` makes the database `ecto_example_test`, and `mix setup` makes `ecto_example_dev`.

### Documentation

- Ecto: <https://hexdocs.pm/ecto>. Read the guides "Getting Started", "Associations" and "Composable transactions with Multi".
- Ecto SQL: <https://hexdocs.pm/ecto_sql>. Read `Ecto.Migration` and `Ecto.Adapters.SQL.Sandbox`.
- DBConnection: <https://hexdocs.pm/db_connection>. The "Queue config" part of `DBConnection.start_link/2` describes the queue rules.
- The book "Programming Ecto" by Darin Wilson and Eric Meadows-Jönsson.

### Exercises

Do these in order. Each exercise uses the result of the one before it.

1. Make a Mix project with Ecto and PostgreSQL, as in section 2. Write the migration and the schema for `products` and `categories`.
2. Write a changeset with a unique constraint and a check constraint. Write a test that inserts a duplicate and a negative stock, and checks the errors.
3. Write a search function that adds a `where` for each filter that the caller gives. Print the SQL with `Repo.to_sql/2` for two different sets of filters.
4. Load 50 products and their categories with `Repo.preload/2`. Attach a telemetry handler to `[:shop, :repo, :query]` and count the queries. Change the code to a join preload, and count again.
5. Write `place_order/2` with `Repo.transact/2` and `FOR UPDATE`. Start 20 tasks that order the last item at the same time, outside the sandbox. Check that exactly one order succeeds.
6. Write the same function with `Ecto.Multi`. Write a test for the failure tuple and the name of the step.
