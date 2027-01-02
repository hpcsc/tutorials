---
title: "Ecto for Python, Go, and C# Developers"
linkTitle: Ecto
deck: "Data Mapping, Queries, and Transactions Without an ORM"
topics: [Elixir, Ecto, Databases]
series: [Elixir from another language]
weight: 4
---
# Ecto for Python, Go, and C# Developers: Data Mapping, Queries, and Transactions Without an ORM

Ecto is the database library of Elixir. It checks a change before it goes to the database, turns the rows of a table into Elixir structs, and builds the SQL of your queries. It is not an ORM: it never writes a change and never loads data that you did not ask for.

This tutorial first follows one product from a web form into a table, and back out again. Then each section takes one part of this way and goes deeper: the schema, the changeset, the Repo, queries, associations and transactions. After that, it shows what the connection pool does with your calls, and how to test and change a database. You do not need to know Ecto or another database library.

<!--more-->

To follow the text, you must be able to read simple Elixir code, and simple SQL such as `SELECT`, `INSERT` and `WHERE`. To run the code, you also need Elixir and PostgreSQL. The links to other tutorials give more detail, but you can skip them.

The text does not cover databases other than PostgreSQL, the forms of Phoenix, window functions and common table expressions, or how a deployed application runs its migrations.

The code runs with Elixir 1.20.4, Erlang/OTP 29, Ecto 3.15.0, Ecto SQL 3.15.0, Postgrex 0.23.0, DBConnection 2.10.3, Decimal 3.2.0 and PostgreSQL 17.

## Contents

1. [What Ecto Is](#1-what-ecto-is)
2. [One Product In, One Product Out](#2-one-product-in-one-product-out)
3. [Schemas Map Tables to Structs](#3-schemas-map-tables-to-structs)
4. [Changesets Check a Change Before the Write](#4-changesets-check-a-change-before-the-write)
5. [The Repo Does All the I/O](#5-the-repo-does-all-the-io)
6. [Queries Are Data That Macros Build](#6-queries-are-data-that-macros-build)
7. [Associations Load Only When You Ask](#7-associations-load-only-when-you-ask)
8. [Transactions Belong to a Process](#8-transactions-belong-to-a-process)
9. [How the Repo Runs a Query](#9-how-the-repo-runs-a-query)
10. [Tests Run in the SQL Sandbox](#10-tests-run-in-the-sql-sandbox)
11. [Migrations Are Code That You Write](#11-migrations-are-code-that-you-write)
12. [Ecto Next to Other Libraries](#12-ecto-next-to-other-libraries)
13. [SQL to Ecto Quick Reference](#13-sql-to-ecto-quick-reference)
14. [Where to Go Next](#14-where-to-go-next)

## 1. What Ecto Is

### Rows on One Side, Structs on the Other

A shop keeps its products in PostgreSQL, in a table with the name `products`, but the code of the shop is Elixir code. The two sides use different forms:

- PostgreSQL gets SQL text and returns rows. Each row arrives as a plain list of values.
- Elixir code works with structs. A struct has named fields, such as `product.price`.

Therefore your code must turn one form into the other for each read and each write. It must also check the data before a write, because a web form sends each value as a string: the price arrives as `"1.50"`, or as `"abc"`.

Ecto does this work. A changeset converts and checks the data, and a query describes the rows to find. The Repo sends both to the database as SQL:

![A web form sends the data of a product. A changeset converts and checks the data. The Repo sends the changeset to PostgreSQL as an INSERT, and your code gets a struct. Then your code builds a query, which only describes the products to find. The Repo sends the query as a SELECT and returns a list of structs.](steps/one-product.svg)

### The Words

| Word | Meaning |
| --- | --- |
| Schema | A module that connects one table to one struct: the columns and their types |
| Changeset | A struct that holds a change before the write: the new values and the errors |
| Query | A struct that describes rows to find. Ecto writes the SQL text from it |
| Repo | The module that sends SQL to the database. The other three parts never talk to the database |
| Migration | A file with one change to the tables of the database, such as a new table or a new column |

### Ecto Is Not an ORM

Many database libraries are ORMs, such as the Django ORM. In an ORM, the object of a row knows the database, so `product.save()` writes the row, and a read of `product.category` can send a query for the category.

A struct of Ecto knows nothing about the database, so each read and each write is a call to a function of the Repo. Therefore you can see in the code where SQL goes out. `%{product | price: new_price}` makes a new struct and writes nothing, so the table still has the old price.

To get a price into the table, the schema, the changeset and the Repo work together. The list of words does not show how they do it, but one product on its whole way does.

## 2. One Product In, One Product Out

This section builds that way in six steps, from an empty project to a product that comes back from the database.

### Step 1: Add Ecto to a Project

Make a project. With `--sup`, the project also gets the file `lib/shop/application.ex`, which lists the parts that start with the application and run all the time:

```console
mix new shop --sup
cd shop
```

Ecto needs two packages in `mix.exs`. `ecto_sql` brings in Ecto, and `postgrex` is the driver for PostgreSQL:

```elixir
defp deps do
  [
    {:ecto_sql, "~> 3.15"},
    {:postgrex, ">= 0.0.0"}
  ]
end
```

The Repo is a module of your application, in `lib/shop/repo.ex`. All its functions come from `use Ecto.Repo`:

```elixir
defmodule Shop.Repo do
  use Ecto.Repo,
    otp_app: :shop,
    adapter: Ecto.Adapters.Postgres
end
```

`config/config.exs` names the Repo and says how to connect. `mix new` does not make this file:

```elixir
import Config

config :shop, ecto_repos: [Shop.Repo]

config :shop, Shop.Repo,
  username: "postgres",
  password: "postgres",
  hostname: "localhost",
  database: "shop_dev"
```

The Repo keeps connections to PostgreSQL open, so it must run while the application runs. Add it to the children in `lib/shop/application.ex`:

```elixir
children = [
  Shop.Repo
]
```

### Step 2: Make the Table

PostgreSQL must run now, with the user and the password of the configuration. If you have Docker, this command starts such a server:

```console
docker run --name shop-db -e POSTGRES_PASSWORD=postgres -p 127.0.0.1:5432:5432 -d postgres:17
```

`mix ecto.create` makes an empty database, and `mix ecto.gen.migration` makes a file for a migration:

```console
mix deps.get
mix ecto.create
mix ecto.gen.migration create_products
```

When `mix ecto.create` fails, look for one of these texts in its output. With `connection refused`, no server runs on this port. With `password authentication failed`, the user or the password in `config/config.exs` is wrong.

Write the table into the new file in `priv/repo/migrations/`:

```elixir
defmodule Shop.Repo.Migrations.CreateProducts do
  use Ecto.Migration

  def change do
    create table(:products) do
      add :name, :string, null: false
      add :sku, :string, null: false
      add :price, :decimal, precision: 10, scale: 2, null: false

      timestamps(type: :utc_datetime)
    end
  end
end
```

The SKU is the code that the shop gives to a product. `timestamps` adds two columns: the time of the insert and the time of the last update. `table` also adds the column `id`. `mix ecto.migrate` runs the migration:

```console
mix ecto.migrate
```

### Step 3: Write the Schema

The schema names the table, the fields and their types again, for the Elixir side:

```elixir
defmodule Shop.Product do
  use Ecto.Schema
  import Ecto.Changeset

  schema "products" do
    field :name, :string
    field :sku, :string
    field :price, :decimal

    timestamps(type: :utc_datetime)
  end

  def changeset(product, attrs) do
    product
    |> cast(attrs, [:name, :sku, :price])
    |> validate_required([:name, :sku, :price])
    |> validate_number(:price, greater_than: 0)
  end
end
```

The block `schema` makes the struct `%Shop.Product{}`, and the function `changeset/2` is the way in for outside data. First, `cast/3` takes the three fields and converts each string to the type in the schema. Then the `validate_` functions check the rules.

### Step 4: Insert a Product

Start the application with `iex -S mix`. A web form sends three strings:

```elixir
alias Shop.{Product, Repo}

params = %{"name" => "Pen", "sku" => "PEN-0001", "price" => "1.50"}
changeset = Product.changeset(%Product{}, params)

changeset.valid?
#=> true

changeset.changes
#=> %{name: "Pen", sku: "PEN-0001", price: Decimal.new("1.50")}
```

The price is a decimal number now, but the database does not know about the product yet. So give the changeset to the Repo, which sends it:

```elixir
{:ok, product} = Repo.insert(changeset)

product.id
#=> 1
```

Ecto writes the SQL of each call to the log:

```text
[debug] QUERY OK source="products" db=2.0ms decode=0.2ms queue=6.2ms idle=0.0ms
INSERT INTO "products" ("name","sku","price","inserted_at","updated_at") VALUES ($1,$2,$3,$4,$5) RETURNING "id" ["Pen", "PEN-0001", Decimal.new("1.50"), ~U[2027-01-01 12:25:32Z], ~U[2027-01-01 12:25:32Z]]
```

PostgreSQL returned the `id` of the new row, and the Repo put it into the struct. The examples in the next sections use the short names `Product` and `Repo` too.

### Step 5: Try a Wrong Price

Now the form sends a price below zero:

```elixir
changeset = Product.changeset(%Product{}, %{params | "price" => "-1"})
{:error, changeset} = Repo.insert(changeset)

changeset.errors
#=> [price: {"must be greater than %{number}",
#=>   [validation: :number, kind: :greater_than, number: Decimal.new("0")]}]
```

The log shows no new SQL, because the changeset was not valid. The Repo sent nothing and returned the changeset with its error, so a form can show this error beside the field.

### Step 6: Read the Product Back

A query says which rows you want. This one finds each product that costs less than 5, in the order of the names:

```elixir
import Ecto.Query

query = from p in Product, where: p.price < 5, order_by: p.name
```

`p` is a short name for the table, as in `FROM products AS p`. The query is only a value in a variable, so no SQL went out. `Repo.all/1` runs the query and returns a list of structs:

```elixir
Repo.all(query)
#=> [%Shop.Product{id: 1, name: "Pen", sku: "PEN-0001", price: Decimal.new("1.50"), ...}]
```

```sql
SELECT p0."id", p0."name", p0."sku", p0."price", p0."inserted_at", p0."updated_at" FROM "products" AS p0 WHERE (p0."price" < 5) ORDER BY p0."name"
```

### Where Each Section Goes Deeper

This was the whole way of a product. Each of the next sections takes one part of it:

| Part of the way | The question | Where |
| --- | --- | --- |
| The schema | Which fields can a struct have? | Section 3 |
| The changeset | What does your code check, and what does the database check? | Section 4 |
| The insert | What else can the Repo do? | Section 5 |
| The query | How do you build a search with values and filters? | Section 6 |
| One table | How do two tables work together? | Section 7 |
| One write | How do two writes happen together? | Section 8 |

Section 9 follows one Repo call to the database and back. Sections 10 and 11 show tests and migrations. Section 12 compares Ecto with the libraries of Python, Go and C#.

The pen now has a name, a SKU and a price. The shop also needs to know how many pens are left, and if customers can buy the pen already. The table and the schema have no fields for this.

## 3. Schemas Map Tables to Structs

A product in a shop also needs a stock, a status and a size. This section first looks at the struct that the schema of step 3 makes, and then adds these fields.

### A Struct Is Only a Value

`%Product{}` is a value in memory. It has no link to the database:

```elixir
%Product{name: "Pen"}

#=> %Shop.Product{
#=>   __meta__: #Ecto.Schema.Metadata<:built, "products">,
#=>   id: nil,
#=>   name: "Pen",
#=>   sku: nil,
#=>   price: nil,
#=>   inserted_at: nil,
#=>   updated_at: nil
#=> }
```

`schema "products"` added the field `id`, the primary key, and `timestamps` added the last two fields. Ecto sets them on insert and on update.

The field `__meta__` holds the table name and the state of the struct. The state is `:built` for a new struct, `:loaded` for a struct from the database, and `:deleted` after a delete. The Repo reads the state. It is not a connection, and it does not track changes.

### Field Types

Each field has an Ecto type. A migration uses almost the same names, and makes these columns in PostgreSQL:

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

- Use `:decimal` for money, never `:float`.
- `:utc_datetime` makes a column **without** a time zone. Ecto writes the UTC time into it, and each other reader of the table must also treat the value as UTC.
- `:utc_datetime` keeps whole seconds only. Ecto refuses a `DateTime` with microseconds when it writes the value: `:utc_datetime expects microseconds to be empty`. Use `DateTime.utc_now(:second)`, or the type `:utc_datetime_usec`.

### A New Field Needs a Migration and a Line in the Schema

The stock, the status and the size need three columns. A new migration adds them to the table:

```elixir
defmodule Shop.Repo.Migrations.AddDetailsToProducts do
  use Ecto.Migration

  def change do
    alter table(:products) do
      add :stock, :integer, null: false, default: 0
      add :status, :string, null: false, default: "draft"
      add :dimensions, :map
    end
  end
end
```

The schema gets three lines, after the price. The next part explains the last two. The third line uses the module `Shop.Dimensions`, so also put `alias Shop.Dimensions` above the block `schema`:

```elixir
field :stock, :integer, default: 0
field :status, Ecto.Enum, values: [:draft, :active, :archived], default: :draft
embeds_one :dimensions, Dimensions, on_replace: :update
```

`default:` in the schema is the value of the field in a new struct. It is not the default of the database column. Ecto does not compare the two, so you write both.

### Enums and Embedded Schemas

Two of the new fields have a different form in the database:

| Value in Elixir | Value in PostgreSQL |
| --- | --- |
| `status: :active` | `'active'` |
| `dimensions: %Dimensions{width_cm: 10, height_cm: 20}` | `{"width_cm": 10, "height_cm": 20}` in a `jsonb` column |

`Ecto.Enum` stores the atom as a string and loads it back as an atom. An **embedded schema** stores a struct as JSON in one column. It has no table of its own:

```elixir
defmodule Shop.Dimensions do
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

`on_replace: :update` in the schema of the product says that new dimensions change the old ones.

**Trap:** Postgrex needs a JSON library for a `jsonb` column. Its default is Jason. A Phoenix project includes Jason, but this project does not. An insert with dimensions therefore fails:

```text
** (UndefinedFunctionError) function Jason.encode_to_iodata!/1 is undefined (module Jason is not available)
```

Elixir has a `JSON` module of its own. This line in `config/config.exs` selects it:

```elixir
config :postgrex, :json_library, JSON
```

Postgrex reads this setting when Postgrex compiles, not when your application starts. After you change it, run `mix deps.compile postgrex --force`.

### Two More Field Options

- `virtual: true` makes a field with no column, such as a password before the hash.
- `redact: true` shows `**redacted**` in place of the value when you inspect a changeset. Ecto also leaves the field out when you inspect the struct: when the schema compiles, it derives the `Inspect` protocol without the redacted fields.

### What the schema Macro Writes

You wrote a few lines, and got a struct. `schema` and `field` are macros. They use the pattern of a DSL from the [macros tutorial](../elixir-macros/index.md#6-a-dsl-collects-values-then-writes-functions). Each `field` line adds a value to a module attribute. At the end of the block, the macro writes the struct and some functions:

```elixir
Product.__info__(:functions)
#=> [__changeset__: 0, __schema__: 1, __schema__: 2, __struct__: 0, __struct__: 1, changeset: 2]

Product.__schema__(:fields)
#=> [:id, :name, :sku, :price, :stock, :status, :dimensions, :inserted_at, :updated_at]

Product.__schema__(:type, :price)
#=> :decimal
```

`changeset/2` is the only function that the module defines itself. Ecto reads `__schema__/1` and `__schema__/2` to learn the table, the fields and their types. This is how it converts a string to the correct type, and how it finds a wrong field name without a database.

The schema knows the type of each new field, but it checks no rule. `Product.changeset/2` still takes only the name, the SKU and the price. So a form cannot set the stock yet, and nothing stops a stock below zero.

## 4. Changesets Check a Change Before the Write

This section gives the new fields to the changeset, and looks at each part of it. Then it adds the rules that only the database can check.

### Cast and Validate

The changeset function now takes the stock, the status and the dimensions, and it checks the name and the SKU:

```elixir
def changeset(product, attrs) do
  product
  |> cast(attrs, [:name, :sku, :price, :stock, :status])
  |> cast_embed(:dimensions)
  |> validate_required([:name, :sku, :price])
  |> validate_length(:name, min: 2, max: 100)
  |> validate_format(:sku, ~r/^[A-Z]{3}-\d{4}$/)
  |> validate_number(:price, greater_than: 0)
end
```

`cast_embed/2` calls the changeset function of `Dimensions`.

`cast/3` takes only the keys in its list and converts each value to the type of its field. Other keys have no effect, so a client cannot set the `id` through a form. This blocks mass assignment:

```elixir
Product.changeset(%Product{}, %{
  "name" => "Pen",
  "sku" => "PEN-0001",
  "price" => "1.50",
  "id" => 99
}).changes

#=> %{name: "Pen", sku: "PEN-0001", price: Decimal.new("1.50")}
```

`cast/3` has three more rules that are not obvious:

- **An empty or blank string is not a value.** `cast/3` replaces `""` and `"   "` with the default of the field. A blank `name` becomes `nil`, so `validate_required/2` adds `can't be blank`. A blank `stock` becomes `0`. In a new product, this is not a change, because the stock is `0` already. In a product with a stock of 40, it is a change, and the update writes `0`.
- **A value that does not cast is an error, not a change.** `"price" => "abc"` gives `price: {"is invalid", [type: :decimal, validation: :cast]}`, and `price` is not in the changes.
- **Only the changes are in `changes`.** A value that is equal to the current value of the field is not a change.

### Which Strings a Type Accepts

Each Ecto type has its own cast function for outside data. The rules are strict. This table shows results of `Ecto.Type.cast/2`:

| Type | Input and result | Input that gives an error |
| --- | --- | --- |
| `:integer` | `"5"` gives `5` | `"5.0"`, `" 5"`, `"five"`, `5.5` |
| `:decimal` | `"5.0"`, `5` and `5.5` give a `Decimal` | `" 5"`, `"five"` |
| `:boolean` | `"true"` and `"1"` give `true` | `"yes"`, `"5"` |
| `:utc_datetime` | `"2026-12-05T10:00:00+02:00"` gives `~U[2026-12-05 08:00:00Z]`, the same time in UTC | `"2026-12-05"`, because it has no time |
| `:date` | `"2026-12-05"` and `"2026-12-05T10:00:00+02:00"` give `~D[2026-12-05]` | `"five"` |
| `Ecto.Enum` | `"active"` gives `:active` | A string that is not in `values:` |
| `:string` | Each string, also `" 5"` with its space | `5`, because it is not a string |

### What a Changeset Holds

A bad product shows the other parts of a changeset:

```elixir
changeset = Product.changeset(%Product{}, %{name: "P", sku: "bad", price: "-1"})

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
#=>   data: #Shop.Product<>,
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

The validations do not stop at the first error. Each one runs and adds its errors, so a form can show all problems at once. Each error keeps its template and its values, so a translation library can make the message in each language. `Ecto.Changeset.traverse_errors/2` gives each message and its values to a function. This helper uses it to put the values into the templates:

```elixir
def errors_on(changeset) do
  Ecto.Changeset.traverse_errors(changeset, fn {message, opts} ->
    Regex.replace(~r"%{(\w+)}", message, fn _, key ->
      opts |> Keyword.get(String.to_existing_atom(key), key) |> to_string()
    end)
  end)
end
```

A new Phoenix project has this helper for its tests, and section 10 shows the module that holds it. The tutorial uses the helper to show errors in a short form:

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

A changeset sees only its own data. It cannot know if another product has the same SKU. Two requests can also insert the same SKU at the same time. Only the database sees all rows, so the database must check this rule. A rule in the database is a **constraint**. This migration adds two of them:

```elixir
defmodule Shop.Repo.Migrations.AddRulesToProducts do
  use Ecto.Migration

  def change do
    create unique_index(:products, [:sku])
    create constraint(:products, :stock_must_not_be_negative, check: "stock >= 0")
  end
end
```

Two more lines at the end of `Product.changeset/2` tell Ecto how to turn an error of the database into an error of the changeset:

```elixir
|> unique_constraint(:sku)
|> check_constraint(:stock, name: :stock_must_not_be_negative)
```

| Changeset function | Database rule | Error |
| --- | --- | --- |
| `unique_constraint(:sku)` | A unique index on `sku`, named `products_sku_index` | `sku: ["has already been taken"]` |
| `check_constraint(:stock, name: ...)` | `CHECK (stock >= 0)` | `stock: ["is invalid"]` |

Ecto matches the error by the name of the constraint, so the name in the changeset and the name in the migration must agree.

In a web application, each request runs in its own **process**. An Elixir process is a small unit of work inside the Erlang VM, with its own memory. It is not a process of the operating system. This diagram shows two requests with the same SKU:

![Two requests insert a product with the same SKU at the same time. Both changesets are valid. PostgreSQL saves the row of request A and refuses the row of request B, because the unique index already has the SKU. The Repo of request B finds the name of the index in the changeset, adds an error to the field sku, and returns the error tuple with the changeset.](steps/same-sku.svg)

Some libraries send a query before the insert, to see if the value exists. Two requests at the same time can both pass that check. Ecto lets the database decide.

The order of the checks has two results that surprise a new reader:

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

This diagram shows the whole path of a changeset, with each result that is possible:

![The path of a changeset. The params from outside go to cast/3, which keeps the allowed keys and converts the types. The validate functions add an error for each broken rule. If the changeset is not valid, Repo.insert returns the error tuple with action insert, and no SQL goes out. If it is valid, Repo.insert sends the INSERT to PostgreSQL. Without a violation, the result is the ok tuple with the struct. If PostgreSQL reports a violation and a constraint function matches the name of the constraint, the result is the error tuple with the changeset. If no function matches, Ecto raises Ecto.ConstraintError. PostgreSQL reports one violation at a time.](images/changeset-pipeline.svg)

### A Value That Your Code Made Needs No Cast

`cast/3` is for data from outside. For values that your own code made, Ecto has two other functions:

| | `cast/3` | `change/2` | `put_change/3` |
| --- | --- | --- | --- |
| Use it for | Data from outside: forms, JSON, CSV | Values that your code made | One value that your code made, in a changeset |
| Allowed keys | Only the keys in the list | All keys | The one key |
| Type conversion | Yes: `"5"` becomes `5` | No | No |

`change/2` and `put_change/3` trust their input. `change(product, stock: "five")` makes a changeset, and `Repo.update/2` then raises `Ecto.ChangeError`: ``value `"five"` for `Shop.Product.stock` in `update` does not match type :integer``.

A schema can have more than one changeset function, one for each use: for example `registration_changeset/2` and `email_changeset/2` in a user schema. Each function allows and checks different fields.

### A Changeset Without a Schema

A changeset can validate data that has no table, such as a search form. The function for this goes into `Shop.Catalog`, the module with the functions that save and find products. The module starts with these lines:

```elixir
defmodule Shop.Catalog do
  import Ecto.Query

  alias Shop.{Product, Repo}
```

`validate_search/1` uses a map of types in place of a schema:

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
alias Shop.Catalog

Catalog.validate_search(%{"query" => "pen", "max_price" => "5"})
#=> {:ok, %{query: "pen", max_price: Decimal.new("5")}}

Catalog.validate_search(%{"max_price" => "five"})
#=> {:error, changeset}, with query: ["can't be blank"] and max_price: ["is invalid"] in errors_on/1
```

`apply_action/2` applies the changes when the changeset is valid. It sends nothing to a database.

The changeset now finds the wrong values, and the database finds the broken rules that a changeset cannot see. A check does not change the table, and until now the shop can only insert a product. It cannot correct a stock, or delete a product that it does not sell.

## 5. The Repo Does All the I/O

A changeset only describes a change, and the Repo writes it. Steps 4 and 6 used two of its functions, `insert/1` and `all/1`. This section shows the others, and three kinds of write that need more care.

### Create, Change and Delete a Product

`create_product/1` in `Shop.Catalog` joins a changeset and a Repo call:

```elixir
def create_product(attrs) do
  %Product{}
  |> Product.changeset(attrs)
  |> Repo.insert()
end
```

It returns `{:ok, product}` or `{:error, changeset}`. An update starts from a product that exists:

```elixir
pen = Repo.get_by!(Product, sku: "PEN-0001")
{:ok, pen} = pen |> Product.changeset(%{stock: 40}) |> Repo.update()
```

```sql
UPDATE "products" SET "stock" = $1, "updated_at" = $2 WHERE "id" = $3
```

The `UPDATE` has only the fields that changed. A changeset with no changes sends no query at all, and it does not change `updated_at`. `Repo.delete(pen)` deletes the row.

These are the functions that you use most:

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

The functions with `!` raise an exception where the others return an error tuple. `Repo.stream/1` returns a lazy stream of rows for a large result. It works only inside a transaction, which section 8 explains.

### Two People Change One Product

Two people open the page of the same product. Both change the name, and both save. The second save overwrites the first, and nobody sees an error. This is a **lost update**. An **optimistic lock** prevents it with a version number in the row. The table and the schema get one more field:

```elixir
alter table(:products) do
  add :lock_version, :integer, null: false, default: 1
end
```

```elixir
field :lock_version, :integer, default: 1
```

`rename_product/2` uses the field:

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

`optimistic_lock/2` adds `lock_version = <old value>` to the `WHERE` clause and adds 1 to the value. The old value is the one in the struct. If the row has another version, the `UPDATE` changes no row. With `stale_error_field`, the result is `{:error, changeset}` with `lock_version: ["is stale"]`. Without the option, `Repo.update/2` raises `Ecto.StaleEntryError`. The log shows `begin` and `commit`, because Ecto runs this update in a transaction (section 8). Compare `[ConcurrencyCheck]` and row versions in EF Core, which raise `DbUpdateConcurrencyException`.

The save must use the version that the person saw when the page opened. The save is a new request, and it loads the product again. The struct then has the newest version, so an update with this version passes and overwrites the change of the other person. Therefore the page must send its own version back. Put `lock_version` into the form as a hidden field. The save then gives this value to the struct:

```elixir
def rename_from_form(%{"id" => id, "name" => name, "lock_version" => version}) do
  product = Repo.get!(Product, id)
  rename_product(%{product | lock_version: String.to_integer(version)}, name)
end
```

Both people opened the page of product 1 when its version was 1. The first save passes, and the second one gets the error:

```elixir
Catalog.rename_from_form(%{"id" => "1", "name" => "Blue pen", "lock_version" => "1"})
#=> {:ok, %Shop.Product{name: "Blue pen", lock_version: 2, ...}}

Catalog.rename_from_form(%{"id" => "1", "name" => "Red pen", "lock_version" => "1"})
#=> {:error, changeset}, with lock_version: ["is stale"] in errors_on/1
```

### Insert a Row, or Update It If It Exists

A file from a supplier has new prices. Some of its products exist already, and some are new. One statement can do both. This is an **upsert**:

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
RETURNING "id", "name", ...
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

The maps of one call can have different keys. Here, only the second product has a stock:

```elixir
Catalog.import_products([
  %{name: "Clip", sku: "CLP-0001", price: Decimal.new("0.10")},
  %{name: "Tape", sku: "TAP-0001", price: Decimal.new("2.50"), stock: 12}
])
#=> {2, nil}
```

The `INSERT` contains each column that one of the maps has. For a map without that column, Ecto sends `DEFAULT`, so the default of the database applies:

```sql
INSERT INTO "products" ("name","sku","price","stock","updated_at","inserted_at")
VALUES ($1,$2,$3,DEFAULT,$4,$5),($6,$7,$8,$9,$10,$11)
```

`DateTime.utc_now(:second)` is necessary here. With `DateTime.utc_now()`, Ecto raises `:utc_datetime expects microseconds to be empty`.

After a few imports, the table has thousands of products, and each customer looks for other ones. The query of step 6 cannot help them. It has its price in the code, so it gives the same products to everybody.

## 6. Queries Are Data That Macros Build

A real search gets its values from a user, and its filters come and go. This section builds such a search. After that, it shows how the query macros work.

### A Value From Outside Needs ^

The first query is for the shop itself: it finds each product with a low stock. A user gives the limit, so a variable in the query looks correct:

```elixir
limit = 5
from p in Product, where: p.stock < limit
```

But this code does not compile:

```text
** (Ecto.Query.CompileError) unbound variable `limit` in query. If you are attempting to interpolate a value, use ^var
```

The expression after `where:` is a part of the query, and not normal Elixir code. Ecto knows the name `p` in it, but it does not know `limit`. The `^` puts the value of an Elixir variable into the query:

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

### See the SQL Before It Runs

`Repo.to_sql/2` returns the SQL and the parameters without a call to the database. Ecto SQL 3.15 adds the task `mix ecto.query`, which does the same from the command line:

```console
mix ecto.query --to-sql "from p in Shop.Product, where: p.stock < 5, select: p.name"
```

```text
SQL:
SELECT p0."name" FROM "products" AS p0 WHERE (p0."stock" < 5)

Params:
[]
```

Without `--to-sql`, the task runs the query in a read-only transaction and prints the rows. `--explain` prints the query plan of PostgreSQL.

### Build a Query in Steps

Each function in `Ecto.Query` takes a query and returns a new query. Therefore a search can add one clause for each filter that the user gave:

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
SELECT p0."id", p0."name", ... FROM "products" AS p0 WHERE (p0."name" ILIKE $1) AND (p0."price" <= $2) ORDER BY p0."name"
-- params: ["%pe%", Decimal.new("10")]
```

- `Product` is a valid start, because a schema module is also a query.
- `[p]` in `where/3` names the first binding again. In each call you give the bindings that the expression uses.
- Each `where/3` joins its condition to the others with `AND`. For conditions with `or`, use `or_where/3`, or build the condition with `dynamic/2` in another function.
- `^"%#{name}%"` builds the pattern in Elixir and sends it as one parameter. The `%` signs of the pattern are in the value, not in the SQL text.

### Pinned Values and Literals

`^limit` is a pinned value. A number that you write into the query is a literal. They take different ways into the SQL:

| In the query | In the SQL |
| --- | --- |
| `p.stock < ^limit` | `p0."stock" < $1`, with `limit` as a parameter |
| `p.stock < 5` | `p0."stock" < 5`, inside the SQL text |
| `p.status == :active` | `p0."status" = 'active'`, inside the SQL text |
| `p.status == ^status` | `p0."status" = $1`, with the parameter `"active"` |
| `p.id in ^ids` | `p0."id" = ANY($1)`, with the list as one parameter |
| `p.id in [1, 2, 3]` | `p0."id" IN (1,2,3)`, inside the SQL text |
| `fragment("lower(?)", p.name) == ^"pen"` | `lower(p0."name") = $1`, with the parameter `"pen"` |

- `^` makes a parameter. Ecto never puts a pinned value into the SQL text, so a pinned value cannot cause SQL injection.
- A literal value in the query is part of the code, so Ecto writes it into the SQL text.
- `fragment` puts a piece of SQL into the query, for example a database function that Ecto does not know. Each `?` stands for one value or field.
- `in ^ids` sends one array parameter. The SQL text is the same for 3 or 3,000 IDs.
- Ecto casts each pinned value to the type of its field. `p.stock < ^"five"` raises `Ecto.Query.CastError`: ``value `"five"` in `where` cannot be cast to type :integer``. No SQL goes to the database.
- Ecto checks each field name when the query runs. `p.stok` raises `Ecto.QueryError` with ``field `stok` in `where` does not exist in schema Shop.Product`` and ``Did you mean `stock`?``. No SQL goes to the database.

### A Query Inside a Query

A query is a value, so it can also be a part of another query:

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

This code takes one `where` out of a query:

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
- `params` holds the value `5` and the field it compares with, `{0, :stock}`. Ecto casts the value to the type of that field when the query runs.

The expression has the same shape for each value of `limit`. Therefore Ecto writes the SQL text one time and uses it again for each value (section 9). A value in the SQL text makes a new text for each value. This is the second reason for `^`, after the protection against SQL injection.

</details>

The search finds a product by its name, its price or its status. A customer who wants a tool must know the name of each tool, because the table does not say that a hammer and a saw belong together.

## 7. Associations Load Only When You Ask

All queries until now read one table, and the categories need a second one. This section gives each product a category and some tags. A link between two tables is an **association**, and Ecto never follows one without a clear call.

### Declare the Link on Both Sides

A new migration makes the table `categories`, and a column in `products` that points to it:

```elixir
defmodule Shop.Repo.Migrations.CreateCategories do
  use Ecto.Migration

  def change do
    create table(:categories) do
      add :name, :string, null: false

      timestamps(type: :utc_datetime)
    end

    create unique_index(:categories, [:name])

    alter table(:products) do
      add :category_id, references(:categories, on_delete: :restrict)
    end

    create index(:products, [:category_id])
  end
end
```

`references` makes a foreign key. `on_delete: :restrict` stops the delete of a category that still has products. The category is a new schema:

```elixir
defmodule Shop.Category do
  use Ecto.Schema
  import Ecto.Changeset

  alias Shop.Product

  schema "categories" do
    field :name, :string
    has_many :products, Product

    timestamps(type: :utc_datetime)
  end

  def changeset(category, attrs) do
    category
    |> cast(attrs, [:name])
    |> validate_required([:name])
    |> unique_constraint(:name)
  end
end
```

The schema of the product gets the other side of the link. This line adds the field `category_id` and the association `category`. The alias above the block `schema` becomes `alias Shop.{Category, Dimensions}`:

```elixir
belongs_to :category, Category
```

`Product.changeset/2` gets `:category_id` in the list of `cast/3`, and one more constraint. An unknown category then gives the error `category_id: ["does not exist"]`:

```elixir
|> foreign_key_constraint(:category_id)
```

Ecto has four macros for associations:

| Macro | Meaning | Foreign key |
| --- | --- | --- |
| `belongs_to :category, Category` | Each product has one category | `category_id` in `products` |
| `has_many :products, Product` | Each category has many products | `category_id` in `products` |
| `has_one :profile, Profile` | Each user has one profile | `user_id` in `profiles` |
| `many_to_many :tags, Tag, join_through: "products_tags"` | Products and tags, both ways | A join table |

The shop has no users, so the `has_one` row is only an example.

In the examples of this section, the shop has five products: Pen, Pencil and Stapler in the category Office, and Hammer and Saw in the category Tools.

### Nothing Loads by Itself

```elixir
product = Repo.get_by!(Product, sku: "PEN-0001")

product.category
#=> #Ecto.Association.NotLoaded<association :category is not loaded>

Repo.preload(product, :category).category.name
#=> "Office"
```

The struct has no category until `Repo.preload/2` loads it with one more query. This works for the pen, so a page with all products can do the same in a loop:

```elixir
from(p in Product, order_by: p.name)
|> Repo.all()
|> Enum.map(fn p -> {p.name, Repo.preload(p, :category).category.name} end)

#=> [{"Hammer", "Tools"}, {"Pen", "Office"}, {"Pencil", "Office"}, {"Saw", "Tools"}, {"Stapler", "Office"}]
```

The result is correct, but the log shows six queries for five products. The first one loads the products. Then this one goes out five times, one time for each product:

```sql
SELECT c0."id", c0."name", c0."inserted_at", c0."updated_at", c0."id" FROM "categories" AS c0 WHERE (c0."id" = $1)
```

With 100 products, it is 101 queries. This is the **N+1 problem**. Django and EF Core with proxies have it too, and there the code does not show it, because the read of `product.category` sends the query. In Ecto, you can see the `preload` in the loop, and you can move it out.

### Three Ways to Load an Association

![Three ways to load the category of five products. Left: Repo.preload inside a loop sends one query for the products and then one query for the category of each product, six queries in all. Middle: Repo.preload on the whole list sends two queries: one for the products, and one for the categories of all products with WHERE id = ANY. Right: a join with preload sends one query, and each row has the columns of the product and the columns of its category.](images/preload-strategies.svg)

**A preload in its own query.** Give the whole list to `Repo.preload/2`. It then runs one more query for each association, for all the structs together:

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

For five products, a preload inside a loop sends six queries, a preload of the list sends two, and the join sends one.

Use a join preload for `belongs_to` and when you filter on the association. Use a separate preload for `has_many`, because a join repeats the parent row for each child.

### Join and Group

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

### Name a Binding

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
|> order_by([product: p], p.name)
|> select([product: p], p.name)
|> Repo.all()

#=> ["Hammer", "Saw"]
```

### Change an Association

A product can have many tags, and a tag can have many products. This needs a third table with one row for each pair:

```elixir
defmodule Shop.Repo.Migrations.CreateTags do
  use Ecto.Migration

  def change do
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

The schema `Tag` has one field, `name`. The product gets the association, and `Tag` goes into its alias too. Ecto reads and writes the rows of `products_tags` itself:

```elixir
many_to_many :tags, Tag, join_through: "products_tags", on_replace: :delete
```

`put_assoc/3` replaces an association with structs that you have. The association must be loaded. Here, `pen` is a product, and `red` and `blue` are two tags:

```elixir
pen
|> Repo.preload(:tags)
|> Ecto.Changeset.change()
|> Ecto.Changeset.put_assoc(:tags, [red, blue])
|> Repo.update!()
```

`on_replace: :delete` in the schema tells Ecto to delete the rows of the join table for tags that are no longer in the list. A second `put_assoc/3` with `[red]` sends `DELETE FROM "products_tags" ...` for `blue`. Without the preload, `put_assoc/3` raises: ``attempting to cast or change association `tags` from `Shop.Product` that was not loaded``. For nested forms with data from outside, use `cast_assoc/3`, which calls the changeset of each child.

### The Whole Product Module

The schema of a product grew in five steps. This is the whole module:

```elixir
defmodule Shop.Product do
  use Ecto.Schema
  import Ecto.Changeset

  alias Shop.{Category, Dimensions, Tag}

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
end
```

Customers can now find a product by its name, its price or its category. But nobody can buy one yet. An order must save a row of its own, and it must also take the quantity from the stock of the product.

## 8. Transactions Belong to a Process

Each write until now was one statement, and an order needs two. If the application stops between them, the row of the order is in the database, but the stock still counts the product that was sold. So both writes must happen, or none of them. A **transaction** does this.

### Place an Order

The order has a quantity and a product:

```elixir
defmodule Shop.Repo.Migrations.CreateOrders do
  use Ecto.Migration

  def change do
    create table(:orders) do
      add :product_id, references(:products, on_delete: :restrict), null: false
      add :quantity, :integer, null: false

      timestamps(type: :utc_datetime)
    end

    create index(:orders, [:product_id])
  end
end
```

The schema `Order` has `field :quantity, :integer` and `belongs_to :product, Product`. Its changeset uses both kinds of value from section 4. The client gives the quantity, but the code gives the product, so a client cannot order for another product:

```elixir
def changeset(order, %Product{} = product, attrs) do
  order
  |> cast(attrs, [:quantity])
  |> validate_required([:quantity])
  |> validate_number(:quantity, greater_than: 0)
  |> put_change(:product_id, product.id)
end
```

`Shop.Orders.place_order/2` does the whole work inside `Repo.transact/2`. The module `Shop.Orders` has `import Ecto.Query` and `alias Shop.{Order, Product, Repo}` at the top:

```elixir
def place_order(product_id, quantity) do
  Repo.transact(fn ->
    product = Repo.get!(Product, product_id)

    with :ok <- check_stock(product, quantity),
         {:ok, order} <- insert_order(product, quantity),
         {:ok, _product} <- take_stock(product, quantity) do
      {:ok, order}
    end
  end)
end
```

It uses three small functions of the same module:

- `check_stock/2` returns `:ok`, or `{:error, :insufficient_stock}` when the stock is smaller than the quantity.
- `insert_order/2` inserts an `Order` with the changeset above.
- `take_stock/2` computes the new stock from the product that `place_order/2` read, and writes it:

```elixir
defp take_stock(product, quantity) do
  product
  |> Ecto.Changeset.change(stock: product.stock - quantity)
  |> Repo.update()
end
```

### The Result of the Function Decides the End

When `check_stock/2` returns `{:error, :insufficient_stock}`, the `with` returns that tuple, and the transaction rolls back. These are all the ways to end a transaction:

| The function | Ecto does |
| --- | --- |
| Returns `{:ok, value}` | Commits, and returns `{:ok, value}` |
| Returns `{:error, reason}` | Rolls back, and returns `{:error, reason}` |
| Calls `Repo.rollback(value)` | Rolls back at once, and returns `{:error, value}` |
| Raises an exception | Rolls back, and raises the exception again |
| Returns another value, such as `:ok` | Rolls back, and raises `ArgumentError`: `expected to return {:ok, _} or {:error, _}, got: :ok` |

The documentation of Ecto 3.15 marks the older `Repo.transaction/2` as deprecated. It wraps the result of the function in `{:ok, result}`, so a plain `:ok` from the function commits.

### Two Orders for the Last Item

`place_order/2` still has a problem. Two orders can read the stock at the same time. Both see 1, both pass the check, and both take the last item. Each one writes `1 - 1`, so the stock is never below 0, and the constraint `stock >= 0` of section 4 does not stop the second order. In a run with a pool of 10 connections, 20 tasks ordered the last item at the same time, and 10 orders succeeded.

The read must lock the row, so that the second order waits for the first one:

```elixir
product = Repo.one!(from p in Product, where: p.id == ^product_id, lock: "FOR UPDATE")
```

```sql
SELECT p0."id", ... FROM "products" AS p0 WHERE (p0."id" = $1) FOR UPDATE
```

`FOR UPDATE` locks the product row until the end of the transaction. Two orders for the same product then run one after the other, and the stock check cannot pass for both. In a run with the lock, one order succeeded. The other 19 got `{:error, :insufficient_stock}`, and the stock stayed at 0.

### A Transaction Belongs to One Process

No function in `place_order/2` got a transaction as an argument. How does `insert_order/2` know that it is inside one? The answer is the Elixir process that runs your code. A transaction keeps one database connection for your process until the end. Each Repo call in that process uses this connection, and no call in another process does. Each request of a web application has its own process, so it also has its own transaction.

A `Task` is a process that your code starts for one piece of work. It gets a different connection, and it does not see the rows that the transaction did not commit yet:

```elixir
Repo.transact(fn ->
  Repo.insert!(%Category{name: "Hidden"})
  inside = Repo.exists?(from c in Category, where: c.name == "Hidden")

  in_task =
    Task.async(fn -> Repo.exists?(from c in Category, where: c.name == "Hidden") end)
    |> Task.await()

  {:error, {inside, in_task}}
end)

#=> {:error, {true, false}}
```

Your process finds the new category, and the task does not. The function returns an error tuple, so the transaction rolls back.

In C# and Go, the transaction is an object that you give to each call: a `DbTransaction`, or a `*sql.Tx`. In Ecto, the process is the context of the transaction. Do not start tasks inside a transaction and expect them to be part of it.

### Nested Transactions

A `Repo.transact/2` inside another one does not start a savepoint. It runs inside the outer transaction. If the inner one rolls back, the whole transaction rolls back:

```elixir
Repo.transact(fn ->
  Repo.insert!(%Category{name: "Outer"})
  inner = Repo.transact(fn -> {:error, :inner} end)
  {:ok, inner}
end)

#=> {:error, :rollback}
```

The outer function returned `{:ok, inner}`, but the result is `{:error, :rollback}`, and the category is not saved. After the inner rollback, the next statement in the outer function raises `DBConnection.ConnectionError` with the message `transaction rolling back`. Django `atomic()` blocks inside each other make savepoints, so an inner failure can stay inside the inner block. Ecto does not.

### A Database Error Ends the Transaction

When a statement fails in PostgreSQL, for example on a unique index, PostgreSQL aborts the whole transaction. The changeset error comes back as a value, but the next statement in the same transaction fails. In this code, a product with the SKU `HAM-0001` exists already:

```elixir
Repo.transact(fn ->
  {:error, _changeset} = Catalog.create_product(%{name: "Copy", sku: "HAM-0001", price: "1"})
  Repo.insert!(%Category{name: "Failure note"})
  {:ok, :noted}
end)

#=> ** (Postgrex.Error) ERROR 25P02 (in_failed_sql_transaction) current transaction is aborted, commands ignored until end of transaction block
```

`mode: :savepoint` puts a savepoint before the statement. After a failure, Ecto rolls back to the savepoint, and the transaction stays usable. This is the body of the same function, with a savepoint:

```elixir
changeset = Product.changeset(%Product{}, %{name: "Copy", sku: "HAM-0001", price: "1"})
{:error, _changeset} = Repo.insert(changeset, mode: :savepoint)
Repo.insert!(%Category{name: "Failure note"})
{:ok, :noted}
```

Postgrex sends the savepoint statements together with the `INSERT`, so the log does not show them.

The other way is to handle the error after the transaction ends. A validation error does not abort the transaction, because an invalid changeset sends no SQL.

### Ecto.Multi

`Ecto.Multi` describes the steps of a transaction as data, with a name for each step. Each step can read the results of the steps before it. This function is in `Shop.Orders` too, with `alias Ecto.Multi` at the top of the module:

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

The orders are correct now. Each one keeps a database connection until its transaction ends, also while it waits for the row lock of another order. The Repo opens 10 connections by default, and in a busy shop more than 10 customers can order at the same time.

## 9. How the Repo Runs a Query

This section follows one Repo call to the database and back. It shows where the connection comes from, and what happens when too many processes want one.

### The Processes of the Repo

Step 1 added the Repo to the children of the application, but the Repo is not one process. `use Ecto.Repo` writes a `start_link/1` into `Shop.Repo`, and this function starts a supervisor. A supervisor is a process that starts other processes, and starts one again after a crash. Here, it starts a pool process and its connection processes. The **pool** is the set of connections that the Repo keeps open.

`use Ecto.Repo` also writes the functions that you call, such as `all/2`, `insert/2` and `transact/2`: 91 functions with 49 names. Each one finds the pool of the Repo and calls the code of Ecto. The [macros tutorial](../elixir-macros/index.md#4-use-inserts-code-at-its-line) shows how `use` puts code into your module.

### The Path of One Call

A call such as `Repo.all(query)` crosses three kinds of processes: your process, the pool process and a connection process. Most of the work happens in your process. It makes the SQL text, takes a connection from the pool, sends the query, and gives the connection back. The list after the diagram explains each step:

![The path of Repo.all. Your process runs the planner, which checks the fields, casts the parameters and asks the query cache, an ETS table of Shop.Repo, for the SQL text. Your process asks the pool process for a connection, and the pool lends it the connection. Your process sends the query on the socket of that connection to PostgreSQL and receives the rows. Then it decodes the rows into structs and gives the connection back to the pool. Each connection is a process with its own socket, and a caller with no free connection waits in the queue of the pool. The rows never pass through the pool process.](images/repo-call-path.svg)

1. The **planner** checks each field name against the schema, and casts each parameter to the type of its field. A wrong field or a wrong type raises here, and no SQL goes to the database.
2. The planner looks up the shape of the query in the **query cache**, an ETS table that the Repo makes when it starts. An ETS table is a table in memory that many processes can read. On the first call, the Postgres adapter writes the SQL text and stores it in the cache. Later calls with the same shape reuse the text and only cast the new parameters.
3. The **pool** keeps `pool_size` connections open. Each connection is a process that opened a socket to PostgreSQL. Your process asks the pool for a connection. This is the **checkout**: the pool gives your process the data of the connection, and the socket is a part of it.
4. Your process sends the query on this socket itself. The connection process does not take part in the query. Postgrex prepares each query as a named statement, `ecto_` and a number, and keeps it for each connection. A connection that does not know the statement yet prepares it first.
5. Your process receives the rows and decodes them. Then it gives the connection back to the pool.

The rows never go through the pool process. The pool process only gives out connections, so a large result does not slow the pool. Go `database/sql` works in a similar way: `db.Query` takes a connection from the pool and uses it in the same goroutine.

PgBouncer is a separate pool that runs between applications and PostgreSQL. If you do not use it, skip this paragraph. Behind PgBouncer in transaction mode, a named statement can arrive on a server connection that does not know it. Set `prepare: :unnamed` in the configuration of the Repo for this case.

### When All Connections Are Busy

In a quiet application, the pool always has a free connection. In a busy one, all connections can be in use. A caller that finds no free connection waits in a queue. The caller does not always wait until a connection comes free: the pool drops callers when the queue stays slow. The next diagram shows both cases. Its times come from a run with two connections and the default settings:

![A pool has two connections. Callers A and B take them. Caller C waits in the queue and gets the connection of A when A ends. Caller D also waits, but no connection comes back. The pool checks its queue each two seconds, and drops D after 5.5 seconds with a DBConnection.ConnectionError.](steps/busy-pool.svg)

Four settings control the pool:

| Setting | Default | Meaning |
| --- | --- | --- |
| `pool_size` | 10 | The number of connections |
| `queue_target` | 50 ms | The wait that the pool aims for |
| `queue_interval` | 2,000 ms | The period over which the pool measures the waits |
| `timeout` | 15,000 ms | The limit for the wait in the queue and the use of the connection together |

The rule has two parts:

1. The pool records the shortest wait of each `queue_interval`. If even the shortest wait in an interval is longer than `queue_target`, the pool goes into slow mode.
2. In slow mode, the pool drops each caller that waited longer than two times `queue_target`. The caller gets `DBConnection.ConnectionError` with the reason `:queue_timeout`.

The pool stops the requests before they reach an overloaded database. But the pool does not drop a caller as soon as it waited 100 ms. The pool checks the waits only when a connection comes back and at the end of each interval. In a run with the default settings, transactions held all 10 connections for 8 seconds. One more query waited almost 6 seconds:

```text
** (DBConnection.ConnectionError) [Elixir.Shop.Repo] connection not available and request was dropped from queue after 5936ms. This means requests are coming in and your connection pool cannot serve them fast enough.
```

The `timeout` of 15 seconds starts when your process asks for the connection. It covers the wait in the queue and all the work with the connection. For a transaction, that is the whole transaction. A transaction that runs longer loses its connection: the pool disconnects it, and the next statement raises `DBConnection.ConnectionError` with the message `connection is closed because of an error, disconnect or timeout`. For a long job, give the call a larger `:timeout`.

<details class="deep">
<summary><strong>Deep dive: how the pool decides to drop a caller.</strong> The CoDel rules of <code>DBConnection.ConnectionPool</code>, step by step, with two measured runs.</summary>

### How the Pool Decides to Drop a Caller

`DBConnection.ConnectionPool` uses an algorithm that comes from CoDel, a method that network routers use against long queues. The pool process keeps five values: the target, the interval, the shortest wait of the current interval, the slow mode flag, and the start of the next interval.

![A timeline in intervals of 2,000 ms with queue_target 50 ms. In the first interval the waits are short, and the shortest wait is below the target. In the second interval every caller waits longer than 50 ms, so even the shortest wait is above the target. At the check at 4 seconds the pool goes into slow mode. In slow mode, the pool drops each caller that waited longer than 100 ms, two times the target. The dropped caller gets DBConnection.ConnectionError with the reason queue_timeout. A caller that waited less gets the connection. The pool checks the waits when a connection comes back and at the end of each interval. Slow mode ends when the shortest wait of an interval is below the target again.](images/pool-queue.svg)

The pool runs this code in two places:

- **When a connection comes back.** If a new interval started, the pool compares the shortest wait of the last interval with `queue_target`, and sets slow mode from the result. Then it gives the connection to the caller at the head of the queue. In slow mode, it first drops each caller at the head that waited longer than two times `queue_target`.
- **At a check after each interval.** If the queue did not move since the last check, the pool runs the same comparison. In slow mode, it drops each caller that waited longer than two times `queue_target`.

When no connection comes back, only the checks can drop a caller. If the pool was fast before, the first check sees the caller, the second check records its wait, and the third check drops it. With the default interval of 2 seconds, this takes 4 to 6 seconds.

One run used a pool of 2 connections, with `queue_target: 50` and `queue_interval: 500`. Sixty callers arrived, one each 25 ms, and each query took 100 ms. The pool can serve 20 queries each second, but 40 callers arrived each second:

| Callers | Result |
| --- | --- |
| 1 to 21 | Served. The waits grow, because the queue grows |
| 22 to 38 | Dropped together, about 1.1 seconds after the start, when slow mode starts. Each of them waited longer than 100 ms |
| 39 to 60 | About half served and half dropped. In slow mode, a caller that waited less than 100 ms gets the next free connection |

In total, the pool served about 32 callers and dropped about 28. The counts change a little from run to run, because the timers are not exact.

</details>

### One Call Can Take More Than One Connection

A preload of two or more associations at the same level, for example `Repo.preload(products, [:category, :tags])`, runs in parallel tasks on a machine with more than one core. Each task takes its own connection from the pool. Inside a transaction, the queries run one after the other on the connection of the transaction.

### Measurements and Logs

Telemetry is a library that calls a function of yours when an event happens. Ecto brings it in. Each query sends the event `[:shop, :repo, :query]`, and `:telemetry.attach/4` connects your function to it. The Repo makes the prefix from its module name. The function gets these measurements, and `System.convert_time_unit/3` converts them from native time units:

| Measurement | Meaning |
| --- | --- |
| `queue_time` | The wait for a connection |
| `idle_time` | How long the connection was free in the pool before the checkout |
| `query_time` | The time in the database |
| `decode_time` | The time to decode the rows in your process |
| `total_time` | The sum of the queue, query and decode times |

The pool of the tests (section 10) does not send `idle_time`.

The log line of step 4 comes from the same numbers. Ecto writes it at the `:debug` level:

```text
[debug] QUERY OK source="categories" db=0.7ms queue=0.8ms idle=35.8ms
SELECT c0."id", c0."name", c0."inserted_at", c0."updated_at" FROM "categories" AS c0 WHERE (c0."name" = $1) ["Tools"]
```

`db` is the time in the database, `queue` is the wait for a connection, and `idle` is the time that the connection was free before. When `queue` grows, the orders wait for connections.

This is the end of the way of one product and one order. The sections after this one are for look-up: tests, migrations, and a comparison with other libraries.

## 10. Tests Run in the SQL Sandbox

A test that inserts a product must not change the result of the next test. The **SQL sandbox** of Ecto solves this with two things that you know now: a transaction that rolls back, and a connection that belongs to one process.

### One Transaction for Each Test

The tests use a database of their own, so the connection settings are no longer the same for each environment. `config/config.exs` keeps the shared lines and reads one more file at its end:

```elixir
import_config "#{config_env()}.exs"
```

The settings of step 1 move to `config/dev.exs`. `config/test.exs` has the settings for the tests, and it selects the sandbox as the pool:

```elixir
# config/test.exs
config :shop, Shop.Repo,
  username: "postgres",
  password: "postgres",
  hostname: "localhost",
  database: "shop_test",
  pool: Ecto.Adapters.SQL.Sandbox,
  pool_size: System.schedulers_online() * 2
```

Two aliases in `mix.exs` make the databases. `mix setup` makes the development database. The alias `test` makes and migrates the test database before each run of `mix test`:

```elixir
defp aliases do
  [
    setup: ["ecto.create", "ecto.migrate"],
    test: ["ecto.create --quiet", "ecto.migrate --quiet", "test"]
  ]
end
```

The function `project/0` in the same file needs the line `aliases: aliases()`.

The line in `test/test_helper.exs` says that a process must ask for a connection before it can use the database:

```elixir
# test/test_helper.exs
ExUnit.start()
Ecto.Adapters.SQL.Sandbox.mode(Shop.Repo, :manual)
```

The setup of each test asks for it. Put the setup into a **case template**, a module with the parts that many test modules share. Phoenix makes this module for you. Without Phoenix, write it into `test/support/data_case.ex`:

```elixir
defmodule Shop.DataCase do
  use ExUnit.CaseTemplate

  using do
    quote do
      import Ecto.Query
      import Shop.DataCase

      alias Shop.Repo
    end
  end

  setup tags do
    pid = Ecto.Adapters.SQL.Sandbox.start_owner!(Shop.Repo, shared: not tags[:async])
    on_exit(fn -> Ecto.Adapters.SQL.Sandbox.stop_owner(pid) end)
    :ok
  end

  def errors_on(changeset) do
    Ecto.Changeset.traverse_errors(changeset, fn {message, opts} ->
      Regex.replace(~r"%{(\w+)}", message, fn _, key ->
        opts |> Keyword.get(String.to_existing_atom(key), key) |> to_string()
      end)
    end)
  end
end
```

The lines in `using` go into each test module that uses the template, and `setup` runs before each test. `errors_on/1` is the helper of section 4.

Mix compiles only the folder `lib`. These functions in `mix.exs` add `test/support` for the tests. The function `project/0` needs the line `elixirc_paths: elixirc_paths(Mix.env())`:

```elixir
defp elixirc_paths(:test), do: ["lib", "test/support"]
defp elixirc_paths(_env), do: ["lib"]
```

A test module uses the template and calls the functions of the shop:

```elixir
defmodule Shop.NewProductTest do
  use Shop.DataCase, async: true

  alias Shop.{Catalog, Product}

  test "a new product is in the table" do
    {:ok, pen} = Catalog.create_product(%{name: "Pen", sku: "PEN-0001", price: "1.50"})
    assert Repo.get!(Product, pen.id).name == "Pen"
  end

  test "a product without a price gives an error" do
    {:error, changeset} = Catalog.create_product(%{name: "Pen", sku: "PEN-0001"})
    assert errors_on(changeset) == %{price: ["can't be blank"]}
  end
end
```

You can run `mix test` again and again. The SKU `PEN-0001` is free each time, because the transaction of the first test rolls back.

`start_owner!/2` starts an owner process. The owner takes one connection from the pool, starts a transaction on it, and allows the test process to use it. `on_exit/1` stops the owner, and the transaction rolls back. The owner keeps the connection until then, also when the test process ends first.

Tests with `async: true` run in parallel, each in its own transaction. The documentation of the sandbox supports this for PostgreSQL only. For the other tests, the setup gives `shared: true`. In this **shared mode**, all processes use the connection of the owner.

This diagram shows which processes can use the connection of a test. The table after it explains each case:

![The sandbox in a test. The owner process that start_owner!/2 starts holds one connection inside a transaction: BEGIN when the test starts, ROLLBACK in on_exit. Each async test has its own connection and transaction in PostgreSQL, so the tests run in parallel. The owner allows the test process to use the connection. A Task that the test starts uses the connection too, because the task finds the test through $callers. A process from spawn has no connection and raises DBConnection.OwnershipError. A process after Sandbox.allow uses the connection. In shared mode, any process uses the connection, but only with async: false. A GenServer that the application started is like the spawned process.](images/sandbox-ownership.svg)

### Other Processes Need an Allowance

The owner process lends the connection to the test process only. Another process that the test starts has no connection, unless one of these rules applies:

| Process | Can it use the connection of the test |
| --- | --- |
| A `Task` that the test starts | Yes. A task keeps the pids of its callers under the key `$callers`, and the sandbox reads them |
| A process from `spawn/1` | No. It raises `DBConnection.OwnershipError` |
| A process after `Ecto.Adapters.SQL.Sandbox.allow(Repo, self(), pid)` | Yes |
| Any process, in shared mode (`async: false`) | Yes |

A process that your application starts, such as a GenServer, is in the second row. Give it an allowance, or run that test with `async: false`.

### Tests That Need Real Commits

The sandbox cannot show concurrency between transactions, because all the processes of a test share one connection. A concurrency test needs the sandbox in `:auto` mode. In that mode, each process takes its own connection, and each commit is real. The test must clean the tables at the end:

```elixir
setup do
  Sandbox.mode(Repo, :auto)

  on_exit(fn ->
    Repo.query!("TRUNCATE orders, products_tags, products, tags, categories")
    Sandbox.mode(Repo, :manual)
  end)
end
```

Give the module `async: false`. ExUnit runs the async modules first and the other modules after them, so no sandboxed test runs at the same time.

## 11. Migrations Are Code That You Write

Sections 2 to 8 added seven migrations, one for each new table or group of columns. This section shows the commands for them, how to undo one, and how to change a large table in production.

### The Commands

| Task | Command |
| --- | --- |
| Create the database | `mix ecto.create` |
| Create an empty migration | `mix ecto.gen.migration name` |
| Run the new migrations | `mix ecto.migrate` |
| Undo the last migration | `mix ecto.rollback` |
| Show the status | `mix ecto.migrations` |
| Drop the database | `mix ecto.drop` |

The alias `mix setup` of section 10 runs the first and the third command.

### How Ecto Knows What to Run

The file name of a migration starts with a timestamp. The timestamp is the version. Ecto stores the version of each migration that ran in the table `schema_migrations`, and `mix ecto.migrate` runs only the others:

```text
$ mix ecto.migrations

  Status    Migration ID    Migration Name
--------------------------------------------------
  up        20261201090000  create_products
  up        20261201090100  add_details_to_products
  up        20261201090200  add_rules_to_products
  up        20261201090300  add_lock_version_to_products
  up        20261201090400  create_categories
  up        20261201090500  create_tags
  up        20261201090600  create_orders
```

Some names come from rules of Ecto:

- `table/1` adds an `id` column of the type `bigserial` as the primary key.
- `unique_index(:products, [:sku])` gets the name `products_sku_index`, the name that `unique_constraint(:sku)` expects.

### What a Rollback Can Reverse

`change/0` describes a migration in one direction. Ecto knows how to reverse most commands, so you write no more code for the way back.

`mix ecto.rollback` runs `change/0` backward: the last command first. Ecto reverses each command with a fixed rule, and raises `Ecto.MigrationError` for a command that has no rule. A migration with a table, an index and a check constraint therefore drops the constraint, then the index, then the table. For a command with no rule, write `up/0` and `down/0`, or use `execute/2` with the SQL for both directions.

| Command in `change/0` | What the rollback does |
| --- | --- |
| `create table(...)`, `create index(...)` or `create constraint(...)` | Drops the table, the index or the constraint |
| `add :color, :string` | Removes the column |
| `remove :name, :string` | Adds the column again, but empty. The rollback cannot bring back the data |
| `remove :color` | Raises. Without the type, Ecto does not know how to add the column again |
| `modify :name, :text, from: :string` | Sets the old type again |
| `modify :name, :text` | Raises. Without `from:`, Ecto does not know the old type |
| `rename table(:labels), to: table(:stickers)` | Renames the table back |
| `execute("CREATE EXTENSION ...", "DROP EXTENSION ...")` | Runs the second SQL text |
| `execute("UPDATE ...")` | Raises. Ecto cannot know the reverse of your SQL |
| `drop table(:tags_old)` | Raises. A drop does not record the columns |

The commands `add`, `remove` and `modify` are lines inside `alter table(...) do ... end`. The error names the command:

```text
** (Ecto.MigrationError) cannot reverse migration command: alter table labels. You will need to explicitly define up/0 and down/0 in your migration
```

### The Schema and the Migration Are Separate

Ecto never compares the schemas with the database. You write each migration, and you change the schema to match. Django `makemigrations`, Alembic `--autogenerate` and EF Core `migrations add` generate a migration from the model. Ecto is like goose and golang-migrate in Go: each migration is code that you write. The generators of [Phoenix](../phoenix/index.md) write the first migration and schema for a new resource, but after that you write each change.

### An Index Without a Table Lock

A search by name needs an index on `name`. In a small table, one more migration with `create index(:products, [:name])` is enough. In a large table, PostgreSQL blocks each write to the table until the index is complete. `CREATE INDEX CONCURRENTLY` does not block them, but it cannot run in a transaction.

By default, Ecto runs each migration in a transaction, and it locks the table `schema_migrations` so that two nodes cannot run the same migration. Turn both off for this migration:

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

## 12. Ecto Next to Other Libraries

If you know another database library, these tables give the name of each part in Ecto. The lists after them show where a habit from that library goes wrong.

### The Pattern of Each Library

In section 1, a struct of Ecto had no link to the database. This table shows the same point for other libraries:

| Library | Pattern | Tracks changes | Loads associations on access | Identity map |
| --- | --- | --- | --- | --- |
| Django ORM | Active Record: `product.save()` | No | Yes | No |
| SQLAlchemy ORM | Data Mapper with a unit of work (`Session`) | Yes | Yes, by default | Yes |
| EF Core | Unit of work (`DbContext`) | Yes | With lazy-loading proxies | Yes |
| GORM | An ORM for plain Go structs: `db.Save(&product)` | No | No: `Preload` | No |
| sqlc | SQL files that generate Go code | No | No | No |
| Ecto | Data Mapper with no unit of work | No | No: `preload` | No |

A **unit of work** collects the changes to many objects and writes them together, for example at `SaveChanges()`. Ecto has none: each Repo call writes at once.

An **identity map** gives the same object for the same row in one session. Ecto has none. Two loads of one row give two independent structs, and a change to one struct does not change the other. Ecto is closest to sqlc and GORM in Go: explicit calls, plain structs and no session.

### Reads and Writes

| Operation | Django ORM | EF Core | Ecto |
| --- | --- | --- | --- |
| Load by ID | `Product.objects.get(pk=1)` | `db.Products.Find(1)` | `Repo.get!(Product, 1)` |
| Insert | `Product(...).save()` | `db.Add(p)`, `db.SaveChanges()` | `Repo.insert(changeset)` |
| Update | `p.stock = 3`, `p.save()` | `p.Stock = 3`, `db.SaveChanges()` | `Repo.update(Product.changeset(p, %{stock: 3}))` |
| Delete | `p.delete()` | `db.Remove(p)`, `db.SaveChanges()` | `Repo.delete(p)` |
| Load an association | On access, or `select_related` | On access with proxies, or `Include` | Only with `preload` |
| Transaction | `transaction.atomic()` | `BeginTransaction()` | `Repo.transact/2` |

### Checks and Errors

| | Django | FastAPI | ASP.NET Core | Go | Ecto |
| --- | --- | --- | --- | --- | --- |
| Allowed fields | `ModelForm.Meta.fields` | The Pydantic model | A DTO, `[Bind]` | The struct that you decode into | The list in `cast/3` |
| Type conversion | Form fields | Pydantic | Model binding | `json.Unmarshal` | `cast/3` |
| Validation | `clean()`, validators | Pydantic validators | DataAnnotations, FluentValidation | A validator library | `validate_*` |
| Errors for the form | `form.errors` | A 422 response | `ModelState` | Your own type | `changeset.errors` |
| Errors from the database | An `IntegrityError` exception | An `IntegrityError` exception | A `DbUpdateException` | An error from the driver | An error in the changeset |

### Queries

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

Two of the three ways to load an association also exist in Django and EF Core:

| | Django | EF Core | Ecto |
| --- | --- | --- | --- |
| A join | `select_related` | `Include` (one query) | `join` with `preload: [category: c]` |
| A separate query | `prefetch_related` | `Include` with `AsSplitQuery()` | `preload: :category` or `Repo.preload/2` |

### Transactions and Connections

| | Django | SQLAlchemy | EF Core | Go | Ecto |
| --- | --- | --- | --- | --- | --- |
| Start | `with transaction.atomic():` | `with session.begin():` | `BeginTransaction()` | `db.BeginTx(ctx, nil)` | `Repo.transact(fn -> ... end)` |
| Commit | At the end of the block | At the end of the block | `Commit()` | `tx.Commit()` | The function returns `{:ok, _}` |
| Roll back | An exception | An exception | `Rollback()` | `tx.Rollback()` | The function returns `{:error, _}` |
| Where the transaction lives | The thread | The session | The `DbContext` | The `*sql.Tx` value | The process |
| Nested | Savepoints | `begin_nested()` | Savepoints | None | One transaction |

| | Django | SQLAlchemy | Go `database/sql` | ADO.NET | Ecto |
| --- | --- | --- | --- | --- | --- |
| Pool | One connection for each thread. A psycopg pool is optional | `QueuePool` | Built in | Built in, for each connection string | DBConnection |
| Size setting | `CONN_MAX_AGE` for reuse, or the pool options | `pool_size` and `max_overflow` | `SetMaxOpenConns` | `Max Pool Size` | `pool_size` |
| A full pool | Depends on the pool | `TimeoutError` after `pool_timeout` | The call waits until the context deadline | An exception after the timeout | `DBConnection.ConnectionError` after the queue rules or `timeout` |

### Migrations and Tests

| Task | Django | SQLAlchemy and Alembic | EF Core | Go with goose | Ecto |
| --- | --- | --- | --- | --- | --- |
| Create the database | None | None | `dotnet ef database update` | None | `mix ecto.create` |
| Create a migration | `makemigrations` (generated) | `alembic revision --autogenerate` | `dotnet ef migrations add` (generated) | `goose create` | `mix ecto.gen.migration name` (empty) |
| Run the migrations | `migrate` | `alembic upgrade head` | `dotnet ef database update` | `goose up` | `mix ecto.migrate` |
| Undo the last migration | `migrate <app> <previous>` | `alembic downgrade -1` | `dotnet ef database update <previous>` | `goose down` | `mix ecto.rollback` |
| Show the status | `showmigrations` | `alembic current` | `dotnet ef migrations list` | `goose status` | `mix ecto.migrations` |
| Drop the database | None | None | `dotnet ef database drop` | None | `mix ecto.drop` |

| | Django | Go | EF Core | Ecto |
| --- | --- | --- | --- | --- |
| Isolation | `TestCase` puts each test in a transaction | `txdb`, or your own transaction | The in-memory provider, which is not a real database | The sandbox, on the real database |
| Parallel tests | `--parallel`, with a copy of the database for each worker | `t.Parallel()` with your own isolation | Depends on the provider | `async: true` |

### From Django

- A struct has no `save()`. Give a changeset to `Repo.insert/2` or `Repo.update/2`.
- `product.category` does not load. It is `%Ecto.Association.NotLoaded{}` until you preload it.
- Migrations do not generate. Write each one, and change the schema to match.
- Nested `Repo.transact/2` calls make no savepoints. An inner rollback rolls back everything.
- A `ModelForm` checks `unique=True` with a query before the insert, and a second request at the same time raises `IntegrityError`. Ecto sends no such query. The database decides, and `unique_constraint/2` turns its error into a changeset error.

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
- A `map` field or an embedded schema needs a JSON library for Postgrex (section 3).

### For Everyone

- `cast/3` turns an empty string into the default of the field. A form that sends `""` for the stock of a product sets the stock to `0`. It does not keep the old value.
- A `:utc_datetime` field refuses microseconds. Use `DateTime.utc_now(:second)`.
- A full pool drops a caller after a few seconds, not at once. Section 9 shows the rules.

## 13. SQL to Ecto Quick Reference

The table shows only the part of the SQL that changes.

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

- Ecto: <https://hexdocs.pm/ecto>. Read the guides "Getting Started", "Associations" and "Composable transactions with Multi".
- Ecto SQL: <https://hexdocs.pm/ecto_sql>. Read `Ecto.Migration` and `Ecto.Adapters.SQL.Sandbox`.
- DBConnection: <https://hexdocs.pm/db_connection>. The "Queue config" part of `DBConnection.start_link/2` describes the queue rules.
- The book "Programming Ecto" by Darin Wilson and Eric Meadows-Jönsson.
