---
title: "Event Sourcing in Elixir With Commanded"
linkTitle: Commanded
deck: "Pure Functions Decide, OTP Processes Run Them"
topics: [Elixir, Event sourcing, CQRS, OTP]
accent: red
series: [Elixir from another language]
weight: 11
---
# Event Sourcing in Elixir With Commanded: Pure Functions Decide, OTP Processes Run Them

In most applications, a change overwrites the old data. Event sourcing keeps each change as a fact, such as "Ada borrowed Dune", and computes the current state from these facts. Commanded is a library for event sourcing in Elixir. You write pure functions that make the decisions. Commanded stores the facts, and runs your functions in processes that start again after a failure.

This tutorial starts with the idea: one book, its events, and the state that comes from them. Then it builds a small lending library in steps. Each step shows the code first, and then why Commanded works that way. You do not need to know event sourcing, Elixir or Commanded.

<!--more-->

To follow the text, you must know one programming language well, and you must know what a database transaction is. Section 1 explains event sourcing, and the small part of Elixir that you need. The links to other tutorials give more detail, but you can skip them.

The code runs with Elixir 1.20.4, Erlang/OTP 29, Commanded 1.4.12, EventStore 1.4.12, the EventStore adapter 1.4.3, Commanded Ecto projections 1.4.0 and PostgreSQL 17.

## Contents

1. [Event Sourcing, and the Elixir You Need](#1-event-sourcing-and-the-elixir-you-need)
2. [The Application: a Lending Library](#2-the-application-a-lending-library)
3. [Set Up the Project](#3-set-up-the-project)
4. [Commands and Events Are Plain Structs](#4-commands-and-events-are-plain-structs)
5. [The Aggregate Is a Pure Core](#5-the-aggregate-is-a-pure-core)
6. [The Router and the Application](#6-the-router-and-the-application)
7. [One Process for Each Aggregate](#7-one-process-for-each-aggregate)
8. [Event Handlers Run the Side Effects](#8-event-handlers-run-the-side-effects)
9. [Projections Write the Read Model and Their Position in One Transaction](#9-projections-write-the-read-model-and-their-position-in-one-transaction)
10. [Process Managers Coordinate Aggregates](#10-process-managers-coordinate-aggregates)
11. [The Supervision Tree](#11-the-supervision-tree)
12. [Tests](#12-tests)
13. [Change the Shape of an Event](#13-change-the-shape-of-an-event)
14. [The Design Choices in One Table](#14-the-design-choices-in-one-table)
15. [Where to Go Next](#15-where-to-go-next)

## 1. Event Sourcing, and the Elixir You Need

### Keep Each Change, Not Only the Result

A library lends books. The usual design is a table with one row for each book. When Ada borrows Dune, the application changes the status in the row to "lent". When Ada returns the book, it changes the status to "available" again.

Now the row says "available", and nothing more. It does not say that Ada had the book, or when. Each change destroyed the old value.

Event sourcing keeps the changes. In place of one row, the application stores a list of facts about Dune:

| Version | Fact |
| --- | --- |
| 1 | The library added Dune |
| 2 | Ada borrowed Dune |
| 3 | Ada returned Dune |

Each fact is an **event**. An event says what happened, so its name is in the past tense, such as `BookLent`. The application never changes an event and never deletes one. It only adds new events at the end. The list of the events of one book is the **stream** of that book.

The events also give the status. Read them from the first to the last: after event 1 the book is available, after event 2 it is lent, and after event 3 it is available again. The result of this calculation is the **state** of the book. Programmers call the calculation a **fold**: it starts with an empty state, and each event makes the next state from the last one.

### From a Command to an Event

A **command** is a request, such as "lend Dune to Ada". The application can accept a command or refuse it. It looks at the state of the book and decides. When it accepts the command, it adds an event. When it refuses, it adds nothing, and the caller gets an error.

A web page with all available books cannot fold each stream again for each visitor. Therefore one more part reads each new event, and keeps a table that the page can query. This table is the **read model**:

![A caller sends the command to lend Dune to Ada. The book builds its state from the events in its stream, accepts the command, and adds the event BookLent. A projector reads the event and changes the read model. Then a second command asks for the same book for Ben. The book is lent, so it refuses the command and adds no event.](steps/events-to-state.svg)

The writes go to the events, and the reads go to the read model. This separation has the name **CQRS**, for Command Query Responsibility Segregation.

### The Smallest Code

Two functions are enough for the decision and the state. This module is complete Elixir code, with no library:

```elixir
defmodule Library.TinyBook do
  def execute(:available, {:lend, member}), do: {:lent, member}
  def execute({:lent_to, _member}, {:lend, _other}), do: {:error, :book_already_lent}

  def apply(_state, {:added, _title}), do: :available
  def apply(_state, {:lent, member}), do: {:lent_to, member}
  def apply(_state, {:returned, _member}), do: :available
end
```

`:available` is an atom: a constant whose value is its name. `{:lend, member}` is a tuple: a group of values. A name that starts with `_` is a value that the function does not use.

`execute/2` gets the state and a command. It returns an event, or an error. `apply/2` gets the state and one event. It returns the next state. Elixir runs the first line whose form matches the arguments.

`Enum.reduce/3` is the fold. It calls `apply/2` for each event, and gives each result to the next call. The fold starts with `nil`, because a book with no events has no state:

```elixir
events = [{:added, "Dune"}, {:lent, "Ada"}]
state = Enum.reduce(events, nil, fn event, state -> Library.TinyBook.apply(state, event) end)
#=> {:lent_to, "Ada"}

Library.TinyBook.execute(state, {:lend, "Ben"})
#=> {:error, :book_already_lent}
```

Everything else is the work of Commanded: it stores the events, loads the stream of a book, keeps the state in memory, protects the stream when two writers change it at the same time, and sends each event to the parts that read it.

These words come back in each section:

| Word | Meaning |
| --- | --- |
| Event | A fact that happened, such as `BookLent`. It never changes |
| Stream | The events of one thing, such as one book, in order. Each event has a version: 1, 2, 3 |
| Event store | The database that keeps the streams |
| Command | A request for a change, such as `LendBook`. The application can refuse it |
| Aggregate | The part that decides about the commands for one thing. It has its own stream. Here, each book is one aggregate |
| State | The result of a fold over the events of one stream |
| Read model | A table that is ready for queries. The application can delete it and make it again from the events |
| Projector | The part that reads events and writes a read model |

Event sourcing needs more code than one table with a status. It is a good choice when the history has a value of its own, as for payments, loans or stock.

### The Elixir You Need

You can read Commanded code with a small part of Elixir. This table gives the Elixir form of concepts that you know from object-oriented languages.

| Concept that you know | Elixir form |
| --- | --- |
| A class with fields | A struct: a map with a fixed set of keys, made with `defstruct` |
| A method | A function in a module. The struct is an argument |
| A `switch` on a type, or method overloads | Many clauses of one function, each with a pattern |
| An exception for a broken business rule | The return value `{:error, reason}` |
| A setter | A function that returns a new struct. The old struct does not change |
| An interface | A behaviour: a set of `@callback` functions that a module must define |
| A base class or an annotation | `use SomeModule`: a macro that adds code to your module when it compiles |
| A thread with a lock | A process. It has a mailbox and handles one message at a time |
| A dependency injection container | A supervision tree that starts processes, and starts them again after a crash |

### Structs

```elixir
defmodule Library.Lending.BookLent do
  @derive Jason.Encoder
  defstruct [:book_id, :loan_id, :member_id]
end
```

`%BookLent{book_id: "b1"}` makes a struct. Each field that you do not give is `nil`. `%{book | loan_id: nil}` makes a copy of `book` with a different `loan_id`. No code can change a struct after Elixir makes it.

`@derive Jason.Encoder` tells the JSON library Jason how to encode the struct. Section 4 explains why events need it.

### Function Clauses and Patterns

A function can have many clauses. Each clause has patterns in its argument list:

```elixir
def execute(%__MODULE__{loan_id: nil} = book, %LendBook{} = command) do
  %BookLent{book_id: book.book_id, loan_id: command.loan_id, member_id: command.member_id}
end

def execute(%__MODULE__{}, %LendBook{}), do: {:error, :book_already_lent}
```

- `__MODULE__` is the name of the module that contains the code. Here it is `Library.Lending.Book`.
- `%__MODULE__{loan_id: nil}` matches a `Book` struct whose `loan_id` is `nil`.
- `%LendBook{}` matches each `LendBook` struct.
- `= book` gives the whole argument the name `book`.
- `do: value` is the one-line form of `do ... end`.

Elixir tries the clauses from top to bottom and runs the first clause that matches. Therefore, put the specific clause before the general clause. If no clause matches, Elixir raises a `FunctionClauseError`.

### Atoms, Tuples and Results

`:ok` and `:book_already_lent` are atoms: constants whose value is their name. `{:error, :book_already_lent}` is a tuple. Elixir functions often return `:ok`, `{:ok, value}` or `{:error, reason}`, and the caller reads the result with a pattern. `dispatch/1` is the function of Commanded that sends a command:

```elixir
case Library.App.dispatch(command) do
  :ok -> ...
  {:error, :book_already_lent} -> ...
end
```

`:ok = Library.App.dispatch(command)` is also a pattern. If the result is not `:ok`, Elixir raises a `MatchError`. The tests use this form.

### Processes, GenServers and Supervisors

A process is a unit of execution in the Erlang virtual machine, the BEAM. It is not an operating system thread. A process uses little memory, and one node can run hundreds of thousands of processes. Each process has its own memory and a mailbox. A process handles one message at a time, so its state needs no lock.

A `GenServer` is a process with a loop. It receives a message, calls a callback with the message and its current state, and keeps the new state that the callback returns. The callback has the same shape as `apply/2` of an aggregate: it takes a state and an input, and returns a new state.

A supervisor starts child processes, and starts a child again when it crashes. Elixir programs often let a process crash on an unexpected error, because the supervisor starts it again with a correct state. In an event-sourced system, the events give that correct state: a process that starts again reads its events again. The [tutorial on processes](../process-design/index.md) explains processes and supervisors in more detail.

## 2. The Application: a Lending Library

The library of this tutorial has three rules:

1. A member borrows a book and later returns it.
2. A book has a maximum of one loan at a time.
3. A member has a maximum of three loans at a time.

Rule 2 is about one book, and rule 3 is about one member. In event sourcing, one command changes one aggregate, with one append to one stream. An aggregate can therefore only keep a rule about its own events. This limit has the name **consistency boundary**. The application has two aggregates, `Book` and `Member`. A book does not know how many loans a member has.

A third part, `LoanProcess`, connects them. It is a **process manager**: it reads events and sends commands. This diagram shows a loan over the limit. Ada has three loans and borrows a fourth book. The blue arrows are commands, and the red arrows are events:

![Ada has three loans and borrows a fourth book. The book accepts the command LendBook and records BookLent. LoanProcess reads the event and sends RecordLoan to the member. The member has three loans, so it records LoanRefused. LoanProcess reads this event and sends CancelLoan to the book. The book records LoanCancelled and is available again.](steps/loan-limit.svg)

When the member has fewer than three loans, the member records `LoanRecorded`, and the loan stays. Later, the member returns the book. The book records `BookReturned`, `LoanProcess` sends `EndLoan`, and the member records `LoanEnded`.

The caller gets `:ok` before the member refuses the loan. Section 10 explains why this order is correct.

This table lists the parts of the application, and the similar concept in other frameworks:

| Commanded part | Module in the library | What it does | Similar concept |
| --- | --- | --- | --- |
| Command | `LendBook` | Asks for a change | Command |
| Event | `BookLent` | Records a fact | Event |
| Aggregate | `Book`, `Member` | Decides which events a command makes | Aggregate root. In Axon: `@CommandHandler` and `@EventSourcingHandler` methods |
| Router | `Library.Router` | Sends each command to an aggregate | Command bus |
| Commanded application | `Library.App` | Holds the configuration, and starts the processes of Commanded | Framework configuration |
| Process manager | `LoanProcess` | Reacts to events and sends commands | Saga. In Axon: `@Saga` |
| Projector | `CatalogProjector` | Writes a read model | Projection |
| Event handler | `LoanRefusalNotifier` | Runs a side effect, such as an email | Subscriber. In Axon: `@EventHandler` |
| Event store | `Library.EventStore` | Keeps the streams in PostgreSQL | Event store |

## 3. Set Up the Project

Make a project with a supervision tree:

```console
mix new library --sup
```

Add the dependencies to `mix.exs`:

```elixir
defp deps do
  [
    {:commanded, "~> 1.4"},
    {:commanded_eventstore_adapter, "~> 1.4"},
    {:commanded_ecto_projections, "~> 1.4"},
    {:ecto_sql, "~> 3.13"},
    {:postgrex, ">= 0.0.0"},
    {:jason, "~> 1.4"}
  ]
end
```

| Package | What it gives |
| --- | --- |
| `commanded` | Aggregates, the router, event handlers, process managers, and an in-memory event store for tests |
| `commanded_eventstore_adapter` | Connects Commanded to `eventstore`, an event store in PostgreSQL. It brings in `eventstore` |
| `commanded_ecto_projections` | Projectors that write read models with Ecto |
| `ecto_sql`, `postgrex` | The database library and the PostgreSQL driver for the read model |
| `jason` | Encodes and decodes JSON |

### Two Modules for Two Kinds of Application

The project has two different application modules:

- `Library.Application` is the OTP application. The BEAM calls it when the program starts, and it starts the supervision tree. `mix new --sup` made it.
- `Library.App` is the Commanded application. It holds the configuration of the event store, the router, and the processes that Commanded owns.

`Library.App` is one child in the supervision tree that `Library.Application` starts. Section 11 shows the whole tree:

![A tree. Library.Application starts Library.Supervisor. Its children are Library.Repo, Library.App, CatalogProjector, LoanProcess and LoanRefusalNotifier. Library.App starts the event store, the registry and pubsub, and the aggregate processes. Your code calls Library.App.dispatch/2.](images/library-app-in-the-tree.svg)

The project defines the Commanded application, the event store and the repo in three short modules:

```elixir
defmodule Library.App do
  use Commanded.Application, otp_app: :library

  router Library.Router
end
```

```elixir
defmodule Library.EventStore do
  use EventStore, otp_app: :library
end
```

```elixir
defmodule Library.Repo do
  use Ecto.Repo, otp_app: :library, adapter: Ecto.Adapters.Postgres
end
```

### Configuration

`config/config.exs`:

```elixir
import Config

config :library, ecto_repos: [Library.Repo], event_stores: [Library.EventStore]

config :library, Library.App,
  event_store: [
    adapter: Commanded.EventStore.Adapters.EventStore,
    event_store: Library.EventStore
  ],
  pubsub: :local,
  registry: :local

config :library, Library.EventStore,
  serializer: Commanded.Serialization.JsonSerializer,
  username: "postgres",
  password: "postgres",
  hostname: "localhost",
  database: "library_eventstore_#{config_env()}"

config :library, Library.Repo,
  username: "postgres",
  password: "postgres",
  hostname: "localhost",
  database: "library_readstore_#{config_env()}"

import_config "#{config_env()}.exs"
```

- `Library.App` uses the adapter for `eventstore`. `pubsub: :local` and `registry: :local` are correct for one node. Section 7 explains the registry.
- `Library.EventStore` uses `Commanded.Serialization.JsonSerializer`. This serializer decodes the JSON of each event into the event struct.
- `event_stores: [Library.EventStore]` tells the `mix event_store.*` tasks which event store to use.
- The last line reads a file for each environment. `config/dev.exs` has only the line `import Config`. Section 12 shows `config/test.exs`.
- The events and the read model are in two databases. One database is also possible: the `schema` option of `use EventStore` puts the tables of the event store in a separate PostgreSQL schema.

### Database Setup

Add these aliases to `mix.exs`:

```elixir
defp aliases do
  [
    setup: ["event_store.setup", "ecto.setup"],
    "event_store.setup": ["event_store.create", "event_store.init"],
    "ecto.setup": ["ecto.create", "ecto.migrate"],
    test: ["ecto.create --quiet", "ecto.migrate --quiet", "test --no-start"]
  ]
end
```

`mix event_store.create` makes the database of the event store, and `mix event_store.init` makes its tables. Section 12 explains the `test` alias.

`commanded_ecto_projections` needs a table where each projector keeps the number of the last event that it projected. This migration makes the table:

```elixir
defmodule Library.Repo.Migrations.CreateProjectionVersions do
  use Ecto.Migration

  def change do
    create table(:projection_versions, primary_key: false) do
      add :projection_name, :text, primary_key: true
      add :last_seen_event_number, :bigint

      timestamps(type: :naive_datetime_usec)
    end
  end
end
```

Run `mix setup` to make both databases.

## 4. Commands and Events Are Plain Structs

```elixir
defmodule Library.Lending.LendBook do
  defstruct [:book_id, :loan_id, :member_id]
end
```

```elixir
defmodule Library.Lending.BookLent do
  @derive Jason.Encoder
  defstruct [:book_id, :loan_id, :member_id]
end
```

The application has seven commands and eight events:

| Aggregate | Commands | Events |
| --- | --- | --- |
| `Book` | `AddBook`, `LendBook`, `ReturnBook`, `CancelLoan` | `BookAdded`, `BookLent`, `BookReturned`, `LoanCancelled` |
| `Member` | `RegisterMember`, `RecordLoan`, `EndLoan` | `MemberRegistered`, `LoanRecorded`, `LoanRefused`, `LoanEnded` |

Each one is a struct in its own file, as the two above, with these fields:

| Structs | Fields |
| --- | --- |
| `AddBook`, `BookAdded` | `book_id`, `title` |
| `LendBook`, `BookLent`, `BookReturned` | `book_id`, `loan_id`, `member_id` |
| `ReturnBook` | `book_id` |
| `CancelLoan`, `LoanCancelled` | `book_id`, `loan_id` |
| `RegisterMember`, `MemberRegistered` | `member_id`, `name` |
| `RecordLoan`, `LoanRecorded`, `EndLoan`, `LoanEnded` | `member_id`, `loan_id` |
| `LoanRefused` | `member_id`, `loan_id`, `reason` |

A command or an event does not extend a base class, does not implement an interface, and has no annotation. The router finds the aggregate of a command from the struct type. An aggregate selects the code for an event with a pattern. A command is a request in the imperative (`LendBook`). An event is a fact in the past tense (`BookLent`).

Only the events have `@derive Jason.Encoder`, because only events go into the event store. Commanded does not store commands.

### What the Event Store Keeps

Each stored event has the event data as JSON, a type, and metadata. Commanded writes the module name as the type:

```text
event_type: "Elixir.Library.Lending.BookLent"
```

If you rename or move an event module, Commanded cannot decode the old events of that type. Keep the name and the place of each event module. If you must change them, write your own type provider and set it with `config :commanded, type_provider: MyTypeProvider`.

### What JSON Does to Your Values

The JSON serializer encodes each event as JSON, and decodes it into the struct again. JSON has no atoms and no dates. An atom comes back as a string, and a `DateTime` comes back as an ISO 8601 string:

```elixir
alias Commanded.Serialization.JsonSerializer

%LoanRefused{member_id: "m1", loan_id: "l1", reason: :loan_limit}
|> JsonSerializer.serialize()
|> JsonSerializer.deserialize(type: "Elixir.Library.Lending.LoanRefused")

#=> %LoanRefused{member_id: "m1", loan_id: "l1", reason: "loan_limit"}
```

Therefore the library uses the string `"loan_limit"` as the reason in `LoanRefused`, not an atom. If a field must decode into another type, implement the `Commanded.Serialization.JsonDecoder` protocol for the event struct.

A unit test of an aggregate does not show this problem, because it uses structs and no JSON. Section 12 makes the integration tests use JSON.

## 5. The Aggregate Is a Pure Core

```elixir
defmodule Library.Lending.Book do
  alias Library.Lending.{AddBook, BookAdded, BookLent, BookReturned, CancelLoan}
  alias Library.Lending.{LendBook, LoanCancelled, ReturnBook}

  defstruct [:book_id, :title, :loan_id, :member_id]

  def execute(%__MODULE__{book_id: nil}, %AddBook{} = command) do
    %BookAdded{book_id: command.book_id, title: command.title}
  end

  def execute(%__MODULE__{}, %AddBook{}), do: {:error, :book_already_added}

  def execute(%__MODULE__{book_id: nil}, _command), do: {:error, :book_not_found}

  def execute(%__MODULE__{loan_id: nil} = book, %LendBook{} = command) do
    %BookLent{book_id: book.book_id, loan_id: command.loan_id, member_id: command.member_id}
  end

  def execute(%__MODULE__{}, %LendBook{}), do: {:error, :book_already_lent}

  def execute(%__MODULE__{loan_id: nil}, %ReturnBook{}), do: {:error, :book_not_lent}

  def execute(%__MODULE__{} = book, %ReturnBook{}) do
    %BookReturned{book_id: book.book_id, loan_id: book.loan_id, member_id: book.member_id}
  end

  def execute(%__MODULE__{loan_id: loan_id} = book, %CancelLoan{loan_id: loan_id}) do
    %LoanCancelled{book_id: book.book_id, loan_id: loan_id}
  end

  def execute(%__MODULE__{}, %CancelLoan{}), do: []

  def apply(%__MODULE__{} = book, %BookAdded{} = event) do
    %{book | book_id: event.book_id, title: event.title}
  end

  def apply(%__MODULE__{} = book, %BookLent{} = event) do
    %{book | loan_id: event.loan_id, member_id: event.member_id}
  end

  def apply(%__MODULE__{} = book, %BookReturned{}), do: %{book | loan_id: nil, member_id: nil}

  def apply(%__MODULE__{} = book, %LoanCancelled{}), do: %{book | loan_id: nil, member_id: nil}
end
```

An aggregate is a module with a struct and two functions:

- `execute(state, command)` decides. It returns the new events, or an error. It does not change the state.
- `apply(state, event)` changes the state. It returns the new state. It does not check rules, because the event records a fact that happened before.

Commanded makes the first state with `%Book{}`. The defaults of the struct are the state of an aggregate that has no events.

### What execute/2 Can Return

| Return value | Result |
| --- | --- |
| One event struct | Commanded appends the event |
| A list of events | Commanded appends the events in the order of the list |
| `{:ok, event}` or `{:ok, events}` | The same as without `:ok` |
| `[]`, `nil`, `:ok` or `{:ok, []}` | No event. `dispatch` returns `:ok` |
| `{:error, reason}` | No event. `dispatch` returns `{:error, reason}` |
| A `Commanded.Aggregate.Multi` struct | A chain of steps. Commanded appends the events of all steps together |

### Why the Aggregate Has No Side Effects

In many object-oriented frameworks, an aggregate is an object. A command method checks the rules, records events, and changes the fields of the object. Commanded uses two pure functions instead. This shape has the name "decider": a `decide` function from a command and a state to events, and an `evolve` function from a state and an event to a new state. In Commanded, `execute/2` is `decide`, and `apply/2` is `evolve`.

The pure shape has four results:

1. **The state is a fold of the events.** `Enum.reduce(events, %Book{}, &Book.apply(&2, &1))` makes a book from its events. Commanded does the same when it loads an aggregate.
2. **Commanded can call `execute/2` again.** An append fails when another writer appended to the stream first. Commanded then reads the new events and calls `execute/2` again, up to 10 times (the `retry_attempts` option). A side effect inside `execute/2`, for example an email, runs again on each retry.
3. **A test needs no framework.** A test folds a list of events, calls `execute/2`, and compares the result. Section 12 shows this.
4. **The aggregate knows nothing about the infrastructure.** It does not know the event store, the process, or the network. You can read it as a list of business rules.

This table shows the fold for the book `"b1"`. Each event changes only the fields that it is about:

| Event | The state after `apply/2` |
| --- | --- |
| No event | `%Book{book_id: nil, title: nil, loan_id: nil, member_id: nil}` |
| `BookAdded` | `%Book{book_id: "b1", title: "Dune", loan_id: nil, member_id: nil}` |
| `BookLent` | `%Book{book_id: "b1", title: "Dune", loan_id: "L1", member_id: "m1"}` |
| `BookReturned` | `%Book{book_id: "b1", title: "Dune", loan_id: nil, member_id: nil}` |

`&Book.apply(&2, &1)` is the short form of `fn event, book -> Book.apply(book, event) end`. `Enum.reduce/3` gives the element first and the accumulator second, so the two arguments change places.

### Keep the Core Pure

Commanded does not enforce purity. A call to `Repo.get/2`, `DateTime.utc_now/0` or `Ecto.UUID.generate/0` inside `execute/2` compiles and runs. Put each value from outside the aggregate into the command:

- The caller makes the `loan_id` and puts it in `LendBook`. Then the same events and the same command always give the same `BookLent`.
- If a rule needs the current time, add a field such as `lent_at` to the command. The caller or a router middleware sets it.
- If a rule needs the data of another aggregate, the rule is not inside one consistency boundary. Use a process manager (section 10).

### The Clauses Make a State Machine

Elixir tries the clauses of `execute/2` from top to bottom. Read them as a state machine:

| Clause | State | Command | Result |
| --- | --- | --- | --- |
| 1 | No book (`book_id: nil`) | `AddBook` | `BookAdded` |
| 2 | Any book | `AddBook` | `{:error, :book_already_added}` |
| 3 | No book | Any other command | `{:error, :book_not_found}` |
| 4 | Not lent (`loan_id: nil`) | `LendBook` | `BookLent` |
| 5 | Lent | `LendBook` | `{:error, :book_already_lent}` |
| 6 | Not lent | `ReturnBook` | `{:error, :book_not_lent}` |
| 7 | Lent | `ReturnBook` | `BookReturned` |
| 8 | Lent, with the same `loan_id` as the command | `CancelLoan` | `LoanCancelled` |
| 9 | Any other state | `CancelLoan` | `[]`, no event |

The order is part of the logic. Clause 3 matches each command for a book that does not exist, so it must come after the `AddBook` clauses. If clause 3 comes first, the library can never add a book.

Clause 8 uses the name `loan_id` in two patterns. The clause matches only when the state and the command have the same value.

### Two Kinds of Refusal

`Book` returns `{:error, :book_already_lent}` when the book is lent. `Member` returns a `LoanRefused` event when the member is at the limit. Both are refusals, but they have different readers:

- Return `{:error, reason}` when only the caller must know. Commanded stores nothing, and `dispatch` returns the error to the caller.
- Return an event when other parts must react to the refusal. `LoanProcess` must cancel the loan when the member refuses it, so the refusal must be an event.

A command from a process manager must not return an error for a business rule. If a command fails, the process manager stops by default, and its supervisor starts it again. The process manager then handles the same event, sends the same command, and fails again.

### The Member Aggregate

```elixir
defmodule Library.Lending.Member do
  alias Library.Lending.{EndLoan, LoanEnded, LoanRecorded, LoanRefused}
  alias Library.Lending.{MemberRegistered, RecordLoan, RegisterMember}

  @loan_limit 3

  defstruct [:member_id, :name, loan_ids: []]

  def execute(%__MODULE__{member_id: nil}, %RegisterMember{} = command) do
    %MemberRegistered{member_id: command.member_id, name: command.name}
  end

  def execute(%__MODULE__{}, %RegisterMember{}), do: {:error, :member_already_registered}

  def execute(%__MODULE__{member_id: nil}, %RecordLoan{} = command) do
    %LoanRefused{member_id: command.member_id, loan_id: command.loan_id, reason: "not_registered"}
  end

  def execute(%__MODULE__{} = member, %RecordLoan{} = command) do
    cond do
      command.loan_id in member.loan_ids ->
        []

      length(member.loan_ids) >= @loan_limit ->
        %LoanRefused{member_id: member.member_id, loan_id: command.loan_id, reason: "loan_limit"}

      true ->
        %LoanRecorded{member_id: member.member_id, loan_id: command.loan_id}
    end
  end

  def execute(%__MODULE__{} = member, %EndLoan{} = command) do
    if command.loan_id in member.loan_ids do
      %LoanEnded{member_id: member.member_id, loan_id: command.loan_id}
    else
      []
    end
  end

  def apply(%__MODULE__{} = member, %MemberRegistered{} = event) do
    %{member | member_id: event.member_id, name: event.name}
  end

  def apply(%__MODULE__{} = member, %LoanRecorded{} = event) do
    %{member | loan_ids: [event.loan_id | member.loan_ids]}
  end

  def apply(%__MODULE__{} = member, %LoanRefused{}), do: member

  def apply(%__MODULE__{} = member, %LoanEnded{} = event) do
    %{member | loan_ids: List.delete(member.loan_ids, event.loan_id)}
  end
end
```

- `@loan_limit 3` is a module attribute. The compiler puts the value in each place that uses it.
- `cond` runs the first branch whose condition is true. `in` checks if a list contains a value.
- `[event.loan_id | member.loan_ids]` makes a new list with one more element at the front.

`RecordLoan` and `EndLoan` return `[]` when the member already has the result: a `RecordLoan` for a known `loan_id`, or an `EndLoan` for an unknown `loan_id`. Then the same command can arrive twice, and the state stays correct. Section 10 explains why a process manager can send a command twice.

A member that does not exist refuses the loan with the reason `"not_registered"`. The process manager then cancels the loan on the book.

## 6. The Router and the Application

```elixir
defmodule Library.Router do
  use Commanded.Commands.Router

  alias Library.Lending.{AddBook, Book, BookLifespan, CancelLoan, EndLoan, LendBook, Member}
  alias Library.Lending.{RecordLoan, RegisterMember, ReturnBook}

  identify Book, by: :book_id, prefix: "book-"
  identify Member, by: :member_id, prefix: "member-"

  dispatch [AddBook, LendBook, ReturnBook, CancelLoan], to: Book, lifespan: BookLifespan
  dispatch [RegisterMember, RecordLoan, EndLoan], to: Member
end
```

- `identify` tells Commanded which field of a command holds the identity of the aggregate. The prefix makes the stream name: a `LendBook` with `book_id: "0b1c…"` goes to the stream `"book-0b1c…"`. With a prefix, two aggregate types can use the same identity value in two different streams. The stream name also shows the type.
- `dispatch` sends a list of command types to an aggregate module. Commanded calls `execute/2` of that module.
- `lifespan:` sets how long an aggregate process stays alive. Section 7 explains it.

The router has more options:

- `dispatch Command, to: SomeHandler, aggregate: Book` sends the command to a separate handler module. Its `handle/2` gets the aggregate state and the command. Use it for code that does not belong in the aggregate module.
- `dispatch Command, to: Book, function: :lend` calls `Book.lend/2` instead of `Book.execute/2`.
- `middleware SomeModule` runs a module before and after each dispatch, for example for validation, authorization, or logs.

`router Library.Router` in `Library.App` adds the router to the application. Then you dispatch commands through the application:

```elixir
:ok = Library.App.dispatch(%AddBook{book_id: book_id, title: "Dune"})

{:error, :book_already_added} =
  Library.App.dispatch(%AddBook{book_id: book_id, title: "Dune"})

{:ok, [%BookLent{}]} =
  Library.App.dispatch(
    %LendBook{book_id: book_id, loan_id: Ecto.UUID.generate(), member_id: member_id},
    returning: :events
  )
```

`dispatch/2` takes these options:

| Option | Values | Default |
| --- | --- | --- |
| `consistency` | `:eventual`, `:strong`, or a list of handlers to wait for | `:eventual` |
| `returning` | `false`, `:events`, `:aggregate_state`, `:aggregate_version`, `:execution_result` | `false`, so `dispatch` returns `:ok` |
| `metadata` | A map that Commanded stores with each new event | `%{}` |
| `causation_id`, `correlation_id` | UUIDs that connect each event to its cause | Commanded makes them |
| `retry_attempts` | The number of retries after an append with a wrong version | `10` |
| `timeout` | The time in milliseconds to wait for the aggregate | `5_000` |

A command type that the router does not know gives `{:error, :unregistered_command}`.

<details class="deep">
<summary><strong>Deep dive: what <code>Library.App.dispatch/2</code> calls.</strong> The functions that the macros of Commanded write into your modules, and the path of a command into the library.</summary>

### What `Library.App.dispatch/2` Calls

`Library.App` and `Library.Router` both have a `dispatch/2` function, but you write neither function. When the code compiles, the macros of Commanded write both functions into your modules. This diagram shows what each macro writes. The code in the boxes on the right is simplified:

![Two rows. In the first row, the code of Library.Router on the left, and on the right the functions that the Router macro writes into it: __registered_commands__ and one dispatch clause for each command, which builds a payload and calls Commanded.Commands.Dispatcher. An arrow shows that router Library.Router reads the list of commands. In the second row, the code of Library.App, and the functions that the CompositeRouter macro writes into it: one dispatch clause for each command, which adds application: Library.App and calls Library.Router.dispatch, and a last clause that returns an error for an unregistered command.](images/router-and-app-macros.svg)

When your code dispatches a command, the call goes through both functions, and then into Commanded:

![Five boxes from top to bottom, with an arrow and a function call between each pair. Your code calls Library.App.dispatch. The generated clause in Library.App adds application: Library.App and calls Library.Router.dispatch. The generated clause in Library.Router builds a payload and calls Commanded.Commands.Dispatcher.dispatch. The Commanded library runs the middleware, finds or starts the process book-b4, and calls Library.Lending.Book.execute, which decides on the events.](images/dispatch-call-chain.svg)

- `Library.App.dispatch/2` only finds the router that owns the command type. It adds `application: Library.App` and calls that router. It knows the command types only because `router Library.Router` copied the list of the router when the code compiled.
- `Library.Router.dispatch/2` turns the `dispatch` and `identify` lines into a payload: the aggregate, the identity field and the prefix. Then it gives the payload to `Commanded.Commands.Dispatcher`.
- `Commanded.Commands.Dispatcher` is the first code that is in the Commanded library and not in your modules. Section 7 follows the command from there.

Commanded uses two layers for two reasons:

- One application can include many routers, for example one for each bounded context. The callers still use one entry point.
- The router gets the application as an option. Therefore one router can serve more than one named instance of the application, for example one instance for each tenant.

</details>

## 7. One Process for Each Aggregate

These steps happen when you dispatch `LendBook`:

1. The router finds the registration for `LendBook`. It reads `book_id` and adds the prefix: `"book-0b1c…"`.
2. The middleware runs. By default, Commanded runs `ExtractAggregateIdentity` and `ConsistencyGuarantee`.
3. Commanded looks for the process `{Library.App, Library.Lending.Book, "book-0b1c…"}` in the registry. If no process exists, it starts one.
4. A new process reads the snapshot, if one exists, and the events of its stream. It folds the events with `apply/2`, from `%Book{}`. Then it subscribes to its own stream.
5. The process calls `execute/2` with its state and the command. It folds the new events into a new state with `apply/2`.
6. The process appends the new events. It gives the stream version that it knows as the expected version. It keeps the new state only after the append succeeds.
7. If the append fails because the version is wrong, the process reads the new events and goes back to step 5. It does this a maximum of `retry_attempts` times.
8. The process replies to the caller. With `consistency: :strong`, `dispatch` also waits for the strong handlers.

Step 7 happens when two nodes change the same book at the same time:

![Two nodes each have a process for the same book, and both processes know version 1 of its stream. Node A appends BookLent with the expected version 1, and the event store accepts it as version 2. Node B also appends with the expected version 1. The store refuses, because the stream is at version 2. Node B reads the missing event and calls execute/2 again, which now returns the error book_already_lent.](steps/version-conflict.svg)

### Why Commanded Keeps Each Aggregate in a Process

- **Commands for one aggregate run one after the other.** The mailbox puts concurrent commands for one book in a queue. On one node, two commands for the same book never run at the same time. The expected version still protects the stream against writers outside the process.
- **The state stays in memory.** The second command for a book does not read the stream again. Other frameworks often load the aggregate for each command, or add a cache.
- **Aggregates run in parallel.** Each aggregate is a separate process, so the BEAM runs different aggregates on all CPU cores at the same time.
- **A failure stays in one process.** If `execute/2` raises an exception, Commanded catches it and returns an error to the caller. The default lifespan then stops the process. The next command for that book starts a new process, which reads the events again.
- **The process sees events from other writers.** In step 4 the process subscribes to its stream, so it also applies events that another node or a script appends.

### The Cost: Memory and the Lifespan

By default, an aggregate process stays alive until the application stops. If a million books get a command, a million processes stay in memory. A lifespan module sets a timeout after each command:

```elixir
defmodule Library.Lending.BookLifespan do
  @behaviour Commanded.Aggregates.AggregateLifespan

  @idle_timeout :timer.minutes(10)

  def after_event(_event), do: @idle_timeout
  def after_command(_command), do: @idle_timeout
  def after_error(error) when is_exception(error), do: {:stop, error}
  def after_error(_error), do: @idle_timeout
end
```

After each command, Commanded calls one of the three functions with the last event, the command, or the error. The process stops when it receives no message for the time that the function returns. `:infinity` keeps the process alive, and `:stop` stops it at once. This module stops the process after an exception, the same as the default lifespan. `when is_exception(error)` is a guard: an extra condition on the clause.

Commanded does not check the lifespan module when the router compiles. If the name in `lifespan:` is wrong, the first command fails with `{:error, :aggregate_execution_failed}`.

### Long Streams: Snapshots

A process that starts reads all events of its stream. For a long stream, configure snapshots. This configuration stores the state of a member after each 100 events:

```elixir
config :library, Library.App,
  snapshotting: %{
    Library.Lending.Member => [snapshot_every: 100, snapshot_version: 1]
  }
```

Commanded stores the snapshot as JSON, so the aggregate struct then needs `@derive Jason.Encoder`. Increase `snapshot_version` when the struct changes. Commanded then ignores the old snapshots and folds all events again.

### More Than One Node

The `:local` registry finds processes on one node only. In a cluster, two nodes can each start a process for the same book. The expected version then rejects the second append, and Commanded calls `execute/2` again on that node. For a cluster, use `registry: :global` and a distributed pubsub, for example the Phoenix PubSub adapter of Commanded.

## 8. Event Handlers Run the Side Effects

```elixir
defmodule Library.Lending.LoanRefusalNotifier do
  use Commanded.Event.Handler,
    application: Library.App,
    name: "Library.Lending.LoanRefusalNotifier",
    start_from: :current

  require Logger

  alias Library.Lending.LoanRefused

  def handle(%LoanRefused{} = event, _metadata) do
    Logger.info("Loan #{event.loan_id} refused for member #{event.member_id}: #{event.reason}")
    :ok
  end
end
```

- `use Commanded.Event.Handler` makes the module a process that subscribes to the events of all streams. The macro adds a `handle/2` clause that returns `:ok` for each other event.
- `handle/2` gets the event and its metadata. The metadata has the event number, the stream, the causation id, the correlation id, the time of creation, and your own metadata.
- `name` is the name of the subscription in the event store. The event store keeps the position of each subscription. If you change the name, the event store makes a new subscription, and the handler gets the old events again. The name here is a string, so a rename of the module does not change the name.
- `start_from: :current` starts a new subscription after the last stored event. This handler must not send a message for each old refusal when it starts for the first time. The default is `:origin`, which means all events from the start. `start_from` applies only when the event store makes the subscription.
- `require Logger` is necessary because the `Logger` functions are macros.

### At-Least-Once Delivery

The handler acknowledges an event after `handle/2` returns. If the process crashes after the side effect but before the acknowledgement, the handler gets the event again after it starts again. Therefore make each side effect idempotent. For example, give the `loan_id` to the mail service as a key that finds duplicates.

Only one crash point repeats the side effect. It is after the side effect and before the acknowledgement:

![Three steps of an event handler: the handler gets event 19, handle/2 sends the email, and Commanded acknowledges event 19. A crash before the email sends the email one time after the restart. A crash after the email and before the acknowledgement sends the email a second time. A crash after the acknowledgement repeats nothing.](images/handler-crash-points.svg)

### Errors

When `handle/2` returns `{:error, reason}` or raises an exception, Commanded calls the optional `error/3` callback. The callback returns one of these values:

| Return value | Result |
| --- | --- |
| `{:retry, context}` | Handle the event again. `context` is a map, for example to count the attempts |
| `{:retry, delay, context}` | Wait `delay` milliseconds, then handle the event again |
| `:skip` | Acknowledge the event and continue with the next event |
| `{:stop, reason}` | Stop the handler |

Without `error/3`, the handler stops. Its supervisor starts it again, and it gets the same event again. If the event always fails, the handler crashes again and again. If the handler starts again too many times in a short time, the supervisor also stops, and its parent supervisor gets the failure. In a run, a projector that failed on one event stopped the whole application in less than one second. Add `error/3` to each handler that can fail on bad data.

### Why Each Handler Is a Process

Each handler has its own subscription, its own position, and its own process. A slow handler does not slow the command side or the other handlers. A crash of one handler does not stop the others. The command side does not wait for handlers, except when a dispatch asks for strong consistency.

`use Commanded.Event.Handler` has more options:

- `concurrency: n` starts `n` processes. With a `partition_by/2` callback, the events with the same partition key stay in order.
- `batch_size:` with a `handle_batch/1` callback gives many events to one call.
- `subscribe_to: "stream-name"` reads one stream instead of all streams.

## 9. Projections Write the Read Model and Their Position in One Transaction

The read model is one table, `catalog_entries`, with one row for each book:

```elixir
defmodule Library.Lending.CatalogEntry do
  use Ecto.Schema

  @primary_key {:book_id, :binary_id, autogenerate: false}

  schema "catalog_entries" do
    field :title, :string
    field :status, :string
    field :member_id, :binary_id
  end
end
```

```elixir
defmodule Library.Repo.Migrations.CreateCatalogEntries do
  use Ecto.Migration

  def change do
    create table(:catalog_entries, primary_key: false) do
      add :book_id, :uuid, primary_key: true
      add :title, :text, null: false
      add :status, :text, null: false
      add :member_id, :uuid
    end
  end
end
```

```elixir
defmodule Library.Lending.CatalogProjector do
  use Commanded.Projections.Ecto,
    application: Library.App,
    repo: Library.Repo,
    name: "Library.Lending.CatalogProjector",
    consistency: :strong

  alias Library.Lending.{BookAdded, BookLent, BookReturned, CatalogEntry, LoanCancelled}

  project %BookAdded{} = event, _metadata, fn multi ->
    entry = %CatalogEntry{book_id: event.book_id, title: event.title, status: "available"}
    Ecto.Multi.insert(multi, :catalog_entry, entry)
  end

  project %BookLent{} = event, _metadata, fn multi ->
    update_entry(multi, event.book_id, status: "lent", member_id: event.member_id)
  end

  project %BookReturned{} = event, _metadata, fn multi ->
    update_entry(multi, event.book_id, status: "available", member_id: nil)
  end

  project %LoanCancelled{} = event, _metadata, fn multi ->
    update_entry(multi, event.book_id, status: "available", member_id: nil)
  end

  defp update_entry(multi, book_id, changes) do
    query = from(e in CatalogEntry, where: e.book_id == ^book_id)
    Ecto.Multi.update_all(multi, :catalog_entry, query, set: changes)
  end
end
```

How a projector works:

- Each `project` defines a clause of `handle/2`. Your function gets an `Ecto.Multi` and returns it with more steps. An `Ecto.Multi` is a data structure that describes database operations. Your function does not write to the database. Commanded runs the multi in one transaction. Therefore the projection code is also a pure function, from an event and a multi to a new multi.
- Commanded adds a step to the multi. The step sets the row of the projector in `projection_versions` to the number of the event, but only if the stored number is lower. If the projector got the event before, the step fails, the transaction rolls back, and the projector returns `:ok`. Therefore each event changes the read model one time, even when the event store delivers it twice.
- `use Commanded.Projections.Ecto` imports `Ecto.Query`, so `from/2` works without an import. `^book_id` puts the value of an Elixir variable into the query.
- `defp` defines a private function.

This diagram shows the transaction for event 17, a `BookLent`, on the first delivery and on a second delivery. A crash after the commit and before the acknowledgement makes the event store deliver the event a second time:

![Two panels. First delivery: projection_versions has 16. In one transaction, step 1 sets projection_versions to 17 because 16 is lower than 17, and step 2 marks Middlemarch as lent. The transaction commits. Second delivery: projection_versions has 17. Step 1 fails because 17 is not lower than 17, step 2 does not run, and the transaction rolls back. In both cases handle/2 returns ok and Commanded acknowledges event 17.](images/projection-transaction.svg)

### Strong Consistency for the Read Model

The projector has `consistency: :strong`. A dispatch with `consistency: :strong` waits until each strong handler handles the new events. The next query then sees the change:

```elixir
:ok = App.dispatch(%AddBook{book_id: book_id, title: "Dune"}, consistency: :strong)

Repo.get!(CatalogEntry, book_id).status
#=> "available"
```

The default is `:eventual`: `dispatch` returns after the append, and the read model changes a short time later. Use `:strong` for a read model that a page reads directly after a command. Strong consistency is not a transaction. If the projector fails, the events stay in the store.

### Rebuild a Projection

To fill a read model again from all events:

1. Stop the projector process.
2. Delete its subscription: `Library.EventStore.delete_subscription("$all", "Library.Lending.CatalogProjector")`. `"$all"` is the name of the stream that contains all events.
3. Delete the rows of the read model, and the row of the projector in `projection_versions`.
4. Start the projector. It makes a new subscription and reads all events from the start.

## 10. Process Managers Coordinate Aggregates

`LoanProcess` connects the book and the member. These are all the messages between them, in the two cases of section 2:

![The loan flow in two cases. Four lifelines: Caller, Book aggregate, LoanProcess and Member aggregate. When the member has fewer than three loans: the caller sends LendBook to the book, the book emits BookLent, LoanProcess sends RecordLoan to the member, and the member emits LoanRecorded. Later, the member returns the book: the caller sends ReturnBook, the book emits BookReturned, LoanProcess sends EndLoan, and the member emits LoanEnded. When the member has three loans: LendBook, BookLent and RecordLoan as before, then the member emits LoanRefused, LoanProcess sends CancelLoan to the book, and the book emits LoanCancelled. Solid blue arrows are commands, and dashed red arrows are events.](images/loan-flow.svg)

```elixir
defmodule Library.Lending.LoanProcess do
  use Commanded.ProcessManagers.ProcessManager,
    application: Library.App,
    name: "Library.Lending.LoanProcess"

  alias Library.Lending.{BookLent, BookReturned, CancelLoan, EndLoan, LoanCancelled}
  alias Library.Lending.{LoanEnded, LoanRecorded, LoanRefused, RecordLoan}

  @derive Jason.Encoder
  defstruct [:loan_id, :book_id, :member_id]

  def interested?(%BookLent{loan_id: loan_id}), do: {:start, loan_id}
  def interested?(%LoanRecorded{loan_id: loan_id}), do: {:continue, loan_id}
  def interested?(%LoanRefused{loan_id: loan_id}), do: {:continue, loan_id}
  def interested?(%BookReturned{loan_id: loan_id}), do: {:continue, loan_id}
  def interested?(%LoanCancelled{loan_id: loan_id}), do: {:stop, loan_id}
  def interested?(%LoanEnded{loan_id: loan_id}), do: {:stop, loan_id}
  def interested?(_event), do: false

  def handle(%__MODULE__{}, %BookLent{} = event) do
    %RecordLoan{member_id: event.member_id, loan_id: event.loan_id}
  end

  def handle(%__MODULE__{} = process, %LoanRefused{}) do
    %CancelLoan{book_id: process.book_id, loan_id: process.loan_id}
  end

  def handle(%__MODULE__{} = process, %BookReturned{}) do
    %EndLoan{member_id: process.member_id, loan_id: process.loan_id}
  end

  def apply(%__MODULE__{} = process, %BookLent{} = event) do
    %{process | loan_id: event.loan_id, book_id: event.book_id, member_id: event.member_id}
  end
end
```

`interested?/1` sends each event to an instance of the process manager. Each loan has its own instance, with the `loan_id` as its identity:

| Return value | Result |
| --- | --- |
| `{:start, id}` | Start an instance for `id`, then handle the event |
| `{:continue, id}` | Handle the event in the instance for `id` |
| `{:stop, id}` | Stop the instance for `id` and delete its state. `handle/2` does not run |
| `false` | Ignore the event |

`{:start!, id}` checks that the instance does not exist yet, and `{:continue!, id}` checks that it exists. A list of ids sends one event to many instances.

### How Commanded Runs a Process Manager

1. One router process for `LoanProcess` subscribes to all events. It calls `interested?/1` for each event.
2. The router process finds or starts the instance process for the id.
3. The instance calls `handle/2` with its state and the event. `handle/2` returns commands as data: one command, a list, or `[]`. The macro adds a `handle/2` clause that returns `[]` for each other event, and an `apply/2` clause that returns the state unchanged.
4. Commanded dispatches the commands. Each command gets the id of the event as its causation id, and the correlation id of the event.
5. The instance calls `apply/2` to get its new state. It stores the state as a snapshot in the event store. Then it acknowledges the event.

The router process and the instances are separate processes:

![The event store sends all events to one subscription of LoanProcess. The router process calls interested?/1 for each event. It sends the event to the instance L4 with start, to the instance L5 with continue, and it stops the instance L3 with stop, which deletes its state. Each instance calls handle/2 and apply/2.](images/process-manager-routing.svg)

### What This Order Means for Your Code

- **A command can arrive twice.** Step 4 comes before step 5. If the instance crashes between them, it handles the event again after it starts again, and sends the commands again. Therefore each command from a process manager must be idempotent. `Member` returns `[]` for a `RecordLoan` that it knows, and `Book` returns `[]` for a `CancelLoan` of another loan.
- **The state is JSON.** Commanded stores the state of each instance as a snapshot, so the struct has `@derive Jason.Encoder`.
- **The logic is pure.** `handle/2` and `apply/2` do not dispatch anything. They return data, and Commanded does the dispatch. A test calls them as plain functions (section 12).

This diagram shows where a crash sends a command again:

![Five steps of LoanProcess for event 17: handle/2 returns RecordLoan, Commanded dispatches it, apply/2 returns the new state, the snapshot stores the state and the number 17, and Commanded acknowledges event 17. A crash after the dispatch or after apply/2 sends RecordLoan a second time. A crash after handle/2 or after the snapshot sends it one time only.](images/process-manager-crash-points.svg)

The snapshot also holds the number of the last event. After a crash between the snapshot and the acknowledgement, the event comes again. The instance sees that it handled this number before. It acknowledges the event and sends nothing.

### Why the Caller Does Not Check the Limit

The caller can read the read model, see that the member has two loans, and send `LendBook`. But two requests at the same time both see two loans, and the member gets four. Only the `Member` aggregate sees its own loans in order, one command at a time. Therefore the `Member` aggregate makes the decision, and the process manager takes the result back to the book.

### Errors in a Process Manager

Without an `error/3` callback, a process manager stops when an event fails or a command fails. An `error/3` callback can retry, skip, or stop, the same as in an event handler. For a failed command, it can also skip the command, or send different commands with `{:continue, commands, context}`. The commands that `LoanProcess` sends return an event or `[]` for each business rule, and never an error. Therefore it has no `error/3`.

`use Commanded.ProcessManagers.ProcessManager` has more options:

- `idle_timeout:` stops an instance after a time without events. The next event starts it again from its snapshot.
- `event_timeout:` stops the process manager when it does not handle an event in the given time.

## 11. The Supervision Tree

```elixir
defmodule Library.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      Library.Repo,
      Library.App,
      Library.Lending.CatalogProjector,
      Library.Lending.LoanProcess,
      Library.Lending.LoanRefusalNotifier
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: Library.Supervisor)
  end
end
```

A supervisor starts its children from top to bottom, so the order is important. The handlers subscribe through `Library.App`, so they come after it. `Library.App` starts the event store, so `Library.EventStore` is not a separate child. `strategy: :one_for_one` starts again only the child that crashed.

This simplified tree shows the processes when the program runs:

![A tree. Library.Supervisor starts Library.Repo, Library.App, CatalogProjector, the LoanProcess router and LoanRefusalNotifier, in this order. Library.App starts the event store, the registry and pubsub, and the aggregate supervisor, which starts one process for each aggregate instance, for example book-b1 and member-m1. The LoanProcess router starts one instance process for each active loan, for example L4.](images/supervision-tree.svg)

When a handler crashes, the supervisor starts it again, and it continues after the last event that it acknowledged.

## 12. Tests

The pure core gives three levels of tests.

### Aggregate Tests Are Function Calls

```elixir
defmodule Library.Lending.BookTest do
  use ExUnit.Case, async: true

  alias Library.Lending.{AddBook, Book, BookAdded, BookLent, LendBook}

  defp execute(past_events, command) do
    book = Enum.reduce(past_events, %Book{}, &Book.apply(&2, &1))
    Book.execute(book, command)
  end

  describe "lend" do
    test "an available book is lent to the member" do
      added = %BookAdded{book_id: "b1", title: "Dune"}
      command = %LendBook{book_id: "b1", loan_id: "l1", member_id: "m1"}

      assert execute([added], command) ==
               %BookLent{book_id: "b1", loan_id: "l1", member_id: "m1"}
    end

    test "a book that is lent cannot be lent again" do
      past_events = [
        %BookAdded{book_id: "b1", title: "Dune"},
        %BookLent{book_id: "b1", loan_id: "l1", member_id: "m1"}
      ]

      command = %LendBook{book_id: "b1", loan_id: "l2", member_id: "m2"}

      assert execute(past_events, command) == {:error, :book_already_lent}
    end

    test "a book that was never added is not found" do
      command = %LendBook{book_id: "b1", loan_id: "l1", member_id: "m1"}

      assert execute([], command) == {:error, :book_not_found}
    end
  end

  describe "add" do
    test "a book cannot be added twice" do
      added = %BookAdded{book_id: "b1", title: "Dune"}

      assert execute([added], %AddBook{book_id: "b1", title: "Dune"}) ==
               {:error, :book_already_added}
    end
  end
end
```

The private function `execute/2` of the test gives the form "given these events, when this command, then this result". These tests run in parallel (`async: true`). They need no process, no database, and no Commanded application.

### Process Manager Tests Are Function Calls Too

```elixir
defmodule Library.Lending.LoanProcessTest do
  use ExUnit.Case, async: true

  alias Library.Lending.{BookLent, CancelLoan, LoanProcess, LoanRefused, RecordLoan}

  @book_lent %BookLent{book_id: "b1", loan_id: "l1", member_id: "m1"}

  test "a new loan asks the member to record it" do
    assert LoanProcess.interested?(@book_lent) == {:start, "l1"}

    assert LoanProcess.handle(%LoanProcess{}, @book_lent) == %RecordLoan{
             member_id: "m1",
             loan_id: "l1"
           }
  end

  test "a refused loan cancels the loan on the book" do
    process = LoanProcess.apply(%LoanProcess{}, @book_lent)
    refused = %LoanRefused{member_id: "m1", loan_id: "l1", reason: "loan_limit"}

    assert LoanProcess.handle(process, refused) == %CancelLoan{book_id: "b1", loan_id: "l1"}
  end
end
```

### Integration Tests With the In-Memory Event Store

`config/test.exs` changes the event store to the in-memory adapter of Commanded:

```elixir
import Config

config :library, Library.App,
  event_store: [
    adapter: Commanded.EventStore.Adapters.InMemory,
    serializer: Commanded.Serialization.JsonSerializer
  ]

config :logger, level: :warning
```

The `serializer` option makes the in-memory store encode and decode each event as JSON, the same as the real store. Without it, the store keeps the structs, and an atom in an event stays an atom in the tests.

The `test` alias in `mix.exs` runs `mix test --no-start`. Mix then does not start the application before the tests. Each integration test starts the application, and stops it at the end:

```elixir
defmodule Library.AppCase do
  use ExUnit.CaseTemplate

  setup do
    {:ok, _apps} = Application.ensure_all_started(:library)
    Library.Repo.query!("TRUNCATE catalog_entries, projection_versions")

    on_exit(fn -> :ok = Application.stop(:library) end)
  end
end
```

The in-memory store is a process of `Library.App`, so each test starts with an empty store. The `TRUNCATE` is necessary for the read model, because the in-memory store numbers the events from 1 again in each test. Without the `TRUNCATE`, the projector finds a higher number in `projection_versions` and skips the new events.

```elixir
defmodule Library.Lending.LendingTest do
  use Library.AppCase

  import Commanded.Assertions.EventAssertions

  alias Library.{App, Repo}
  alias Library.Lending.{AddBook, CatalogEntry, LendBook, LoanCancelled, RegisterMember}

  test "the catalog shows a new book as soon as the dispatch returns" do
    book_id = Ecto.UUID.generate()

    :ok = App.dispatch(%AddBook{book_id: book_id, title: "Dune"}, consistency: :strong)

    assert %CatalogEntry{status: "available"} = Repo.get!(CatalogEntry, book_id)
  end

  test "a loan over the member limit is cancelled" do
    member_id = Ecto.UUID.generate()
    :ok = App.dispatch(%RegisterMember{member_id: member_id, name: "Ada"})

    book_ids =
      for title <- ["Dune", "Emma", "Ulysses", "Middlemarch"] do
        book_id = Ecto.UUID.generate()
        :ok = App.dispatch(%AddBook{book_id: book_id, title: title})

        :ok =
          App.dispatch(%LendBook{
            book_id: book_id,
            loan_id: Ecto.UUID.generate(),
            member_id: member_id
          })

        book_id
      end

    fourth_book_id = List.last(book_ids)

    assert_receive_event(App, LoanCancelled, fn event ->
      assert event.book_id == fourth_book_id
    end)
  end
end
```

- The first test uses strong consistency, so it reads the read model directly after `dispatch`.
- The second test lends four books to one member. All four `LendBook` commands return `:ok`, because the book does not know the limit. The cancellation of the fourth loan comes later, from the process manager in its own process. Therefore the test waits for the event with `assert_receive_event/3`. This function subscribes to the store, waits a maximum of one second for a `LoanCancelled` event, and runs the assertion on it. The configuration key `assert_receive_event_timeout` changes the time.
- `for title <- [...] do ... end` is a comprehension. It returns a list with the last value of each pass, here the `book_id`.

## 13. Change the Shape of an Event

The events stay in the store, but the code changes. Commanded has two tools for this:

- **A new field with a fixed default:** add the field to `defstruct` with the default, for example `defstruct [..., copies: 1]`. The old JSON has no key for the field, and the decoder uses the default of the struct.
- **A renamed field or a computed value:** implement the `Commanded.Event.Upcaster` protocol. Commanded calls `upcast/2` for each event that it reads, before an aggregate, a handler, or a process manager gets the event. Your code then needs to know only the newest shape.

In this example, an old version of `BookLent` had a field `borrower_id`, and the new version calls it `member_id`. In a run, the store had an old event with only `borrower_id`. The aggregate, the projector and the process manager all got the `member_id`:

```elixir
defmodule Library.Lending.BookLent do
  @derive Jason.Encoder
  defstruct [:book_id, :loan_id, :member_id, :borrower_id]
end

defimpl Commanded.Event.Upcaster, for: Library.Lending.BookLent do
  def upcast(%{member_id: nil, borrower_id: borrower_id} = event, _metadata) do
    %{event | member_id: borrower_id, borrower_id: nil}
  end

  def upcast(event, _metadata), do: event
end
```

The struct must keep the old field `borrower_id`. The decoder drops each JSON key that the struct does not define, so without the field the upcaster never sees the old value.

This diagram shows the path of an old event from the store to your code:

![Two columns for the same stored JSON with borrower_id m1. Left, with borrower_id in defstruct: the decoder keeps borrower_id, the upcaster moves it to member_id, and the consumers get member_id m1. Right, without borrower_id in defstruct: the decoder drops borrower_id, the upcaster has no value to move, and the consumers get member_id nil.](images/upcaster-read-path.svg)

Without `:borrower_id` in `defstruct`, the decoded event is `%BookLent{book_id: "b1", loan_id: "L1", member_id: nil}`, and the upcaster has no value to move.

A protocol is the Elixir form of an interface: Elixir selects the implementation from the type of the first argument. `defimpl` implements a protocol for one struct type.

## 14. The Design Choices in One Table

| Choice | What Commanded does | Why | Cost |
| --- | --- | --- | --- |
| Pure decisions | `execute/2` and `apply/2` return data | Replay, retry and tests need no framework | Commanded does not enforce purity |
| Plain structs | No base class and no annotation | Data is easy to encode, compare and match | The module name is the stored type name |
| Errors as values | `{:error, reason}` | The caller decides what to do. Business rules raise no exceptions | The caller must handle each result |
| One process for each aggregate | A GenServer keeps the state in memory | Commands for one aggregate run in order, without a reload | Memory, a lifespan, and a registry for a cluster |
| One process for each handler | Each handler has its own subscription and position | A slow or broken handler does not stop the others | At-least-once delivery, so side effects must be idempotent |
| Projection and position in one transaction | A row in `projection_versions` | Each event changes the read model one time | Only for read models in the database of the Ecto repo |
| Eventual consistency by default | `dispatch` returns after the append | Commands are fast, and handlers are independent | A page that reads directly after a command needs `:strong` |
| Process managers return commands | `handle/2` returns data | The logic is pure, and Commanded controls dispatch and retries | A command can arrive twice |
| Macros | `use`, `dispatch`, `identify`, `project` | Less code to write | The generated code is not visible in your files |

## 15. Where to Go Next

Documentation:

- Commanded: <https://hexdocs.pm/commanded>
- EventStore: <https://hexdocs.pm/eventstore>
- Commanded Ecto projections: <https://hexdocs.pm/commanded_ecto_projections>

Topics that this tutorial does not show: router middleware, `Commanded.Aggregate.Multi`, handler concurrency with `partition_by/2`, and one Commanded application for each tenant with dynamic application names.

Keep each decision in a pure function, put each value from outside into the command, and let Commanded own the processes.
