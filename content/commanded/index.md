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

This tutorial first explains the idea with one book. Then it builds the smallest application with Commanded: one command, one event, and one package. After that, the library grows one part at a time. It gets more rules, a database for the events, messages, a table for a web page, and a limit for each member. You do not need to know event sourcing, Elixir or Commanded.

<!--more-->

To follow the text, you must know one programming language well, and you must know what a database transaction is. The text explains the Elixir that it uses. It does not show how to build the web page, how to check the input of a user, or how to deploy the application. Section 15 names the parts of Commanded that it leaves out. The links to other tutorials give more detail, but you can skip them.

The code runs with Elixir 1.20.4, Erlang/OTP 29, Commanded 1.4.12, EventStore 1.4.12, the EventStore adapter 1.4.3, Commanded Ecto projections 1.4.0 and PostgreSQL 17.

## Contents

1. [What Event Sourcing Is](#1-what-event-sourcing-is)
2. [One Book From Command to Event](#2-one-book-from-command-to-event)
3. [The Aggregate Is a Pure Core](#3-the-aggregate-is-a-pure-core)
4. [The Router and the Application](#4-the-router-and-the-application)
5. [One Process for Each Aggregate](#5-one-process-for-each-aggregate)
6. [Keep the Events in PostgreSQL](#6-keep-the-events-in-postgresql)
7. [Event Handlers Run the Side Effects](#7-event-handlers-run-the-side-effects)
8. [Projections Write the Read Model and Their Position in One Transaction](#8-projections-write-the-read-model-and-their-position-in-one-transaction)
9. [A Rule Needs a Second Aggregate](#9-a-rule-needs-a-second-aggregate)
10. [Process Managers Coordinate Aggregates](#10-process-managers-coordinate-aggregates)
11. [The Whole Application](#11-the-whole-application)
12. [Tests](#12-tests)
13. [Change the Shape of an Event](#13-change-the-shape-of-an-event)
14. [Commanded Next to Other Frameworks](#14-commanded-next-to-other-frameworks)
15. [Where to Go Next](#15-where-to-go-next)

## 1. What Event Sourcing Is

### Keep Each Change, Not Only the Result

A library lends books. The usual design is a table with one row for each book. When Ada borrows Dune, the application changes the status in the row to "lent". When Ada returns the book, it changes the status to "available" again.

Now the row says "available", and nothing more. It does not say that Ada had the book, or when, because each change destroyed the old value.

Event sourcing keeps the changes. So, in place of one row, the application stores a list of facts about Dune:

| Version | Fact |
| --- | --- |
| 1 | The library added Dune |
| 2 | Ada borrowed Dune |
| 3 | Ada returned Dune |

Each fact is an **event**. An event says what happened, so its name is in the past tense, such as `BookLent`. The past does not change, so the application never changes an event and never deletes one. It only adds new events at the end. The list of the events of one book is the **stream** of that book. The place that keeps the streams is the **event store**.

The events also give the status. Read them from the first to the last: after event 1 the book is available, after event 2 it is lent, and after event 3 it is available again. The result of this calculation is the **state** of the book. Programmers call the calculation a **fold**: it starts with an empty state, and each event makes the next state from the last one.

### From a Command to an Event

A **command** is a request, such as "lend Dune to Ada". The application can accept a command or refuse it, so it first looks at the state of the book. When it accepts the command, it adds an event. When it refuses, it adds nothing, and the caller gets an error.

A web page with all available books cannot fold each stream again for each visitor. Therefore one more part, the **projector**, reads each new event, and keeps a table that the page can query. This table is the **read model**:

![A caller sends the command to lend Dune to Ada. The book builds its state from the events in its stream, accepts the command, and adds the event BookLent. A projector reads the event and changes the read model. Then a second command asks for the same book for Ben. The book is lent, so it refuses the command and adds no event.](steps/events-to-state.svg)

The writes go to the events, and the reads go to the read model. This separation has the name **CQRS**, for Command Query Responsibility Segregation.

### The Idea in Two Functions

The decision and the state need only two functions. This module is complete Elixir code, with no library:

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

The `/2` in `execute/2` is the number of arguments. `execute/2` gets the state and a command. It returns an event, or an error. `apply/2` gets the state and one event. It returns the next state. Each function has more than one line, and each line is a **clause**. Elixir runs the first clause whose pattern matches the arguments.

`Enum.reduce/3` is the fold. It calls `apply/2` for each event, and gives each result to the next call. The fold starts with `nil`, because a book with no events has no state:

```elixir
events = [{:added, "Dune"}, {:lent, "Ada"}]
state = Enum.reduce(events, nil, fn event, state -> Library.TinyBook.apply(state, event) end)
#=> {:lent_to, "Ada"}

Library.TinyBook.execute(state, {:lend, "Ben"})
#=> {:error, :book_already_lent}
```

### The Words

| Word | Meaning |
| --- | --- |
| Event | A fact that happened, such as `BookLent`. It never changes |
| Stream | The events of one thing, such as one book, in order. Each event has a version: 1, 2, 3 |
| Event store | The place that keeps the streams |
| Command | A request for a change, such as `LendBook`. The application can refuse it |
| Aggregate | The part that decides about the commands for one thing. It has its own stream. Here, each book is one aggregate |
| State | The result of a fold over the events of one stream |

Event sourcing needs more code than one table with a status. It is a good choice when the history has a value of its own, as for payments, loans or stock.

`TinyBook` makes the decisions, but it keeps nothing. The list of events is a variable in the shell, and no code adds the new event to it.

## 2. One Book From Command to Event

Commanded does this work: it calls the two functions and stores the events. This section builds the same book with it, with one command and one event. The application needs one package and no database, because the first event store is in memory.

### Step 1: Make the Project

```console
mix new library --sup
```

`--sup` adds a module that starts the processes of the application. A process of Elixir is not an operating system process. It is a small unit of the program with its own memory, and one program can have thousands of them (section 5).

Add Commanded to the dependencies in `mix.exs`, and run `mix deps.get`:

```elixir
defp deps do
  [
    {:commanded, "~> 1.4"}
  ]
end
```

### Step 2: Write the Command and the Event

The command asks for a loan, and the event says that the loan happened:

```elixir
defmodule Library.LendBook do
  defstruct [:book_id, :member_id]
end
```

```elixir
defmodule Library.BookLent do
  defstruct [:book_id, :member_id]
end
```

`defstruct` makes a **struct**: a map with a fixed set of keys. `%LendBook{book_id: "dune", member_id: "ada"}` makes a value. Each field that you do not give is `nil`.

### Step 3: Write the Aggregate

The book has the two functions of `TinyBook`, with structs in place of tuples:

```elixir
defmodule Library.Book do
  alias Library.{Book, BookLent, LendBook}

  defstruct [:member_id]

  def execute(%Book{member_id: nil}, %LendBook{} = command) do
    %BookLent{book_id: command.book_id, member_id: command.member_id}
  end

  def execute(%Book{}, %LendBook{}), do: {:error, :book_already_lent}

  def apply(%Book{} = book, %BookLent{} = event) do
    %{book | member_id: event.member_id}
  end
end
```

- `alias` lets the code write `Book` for `Library.Book`.
- `defstruct [:member_id]` is the state of a book: the member who has it, or `nil`.
- `%Book{member_id: nil}` matches a book that nobody has. `%Book{}` matches each book, so the second clause gets the books that are lent.
- `%LendBook{} = command` matches each `LendBook` struct and gives it the name `command`.
- `%{book | member_id: ...}` makes a copy of `book` with one new value. No code can change a struct after Elixir makes it.

### Step 4: Connect the Parts

Nothing calls these functions yet. Commanded needs to know which aggregate gets a command. The **router** says it:

```elixir
defmodule Library.Router do
  use Commanded.Commands.Router

  dispatch Library.LendBook, to: Library.Book, identity: :book_id
end
```

`identity: :book_id` names the field that says which book the command is about. Each book id gets its own stream.

One more module is the entry point for your code, the Commanded application:

```elixir
defmodule Library.App do
  use Commanded.Application, otp_app: :library

  router Library.Router
end
```

`use` runs a macro of Commanded, and the macro writes code into your module. Here it writes the function `Library.App.dispatch/1`, which the next step calls.

`config/config.exs` selects the place for the events. Commanded has an event store that keeps them in memory. `mix new` does not make this file:

```elixir
import Config

config :library, Library.App,
  event_store: [adapter: Commanded.EventStore.Adapters.InMemory]
```

The last line starts Commanded with your application. Put it into the children in `lib/library/application.ex`:

```elixir
children = [
  Library.App
]
```

### Step 5: Lend Dune to Ada

Start the application with `iex -S mix`, and send the command:

```elixir
alias Library.{App, LendBook}

App.dispatch(%LendBook{book_id: "dune", member_id: "ada"})
#=> :ok
```

The result is `:ok`, so the book accepted the command. The event is in the stream with the name `"dune"`:

```elixir
App
|> Commanded.EventStore.stream_forward("dune")
|> Enum.map(fn event -> {event.stream_version, event.data} end)
#=> [{1, %Library.BookLent{book_id: "dune", member_id: "ada"}}]
```

`|>` gives the value on its left to the function on its right, as the first argument.

### Step 6: Lend Dune to Ben

Ben asks for the same book:

```elixir
App.dispatch(%LendBook{book_id: "dune", member_id: "ben"})
#=> {:error, :book_already_lent}
```

The book refused the command, and the stream still has one event. Commanded can also show the state of the book:

```elixir
Commanded.aggregate_state(App, Library.Book, "dune")
#=> %Library.Book{member_id: "ada"}
```

### What Commanded Did

You wrote no code that loads a book or saves an event. The log of Commanded shows the work of step 5:

```text
[debug] Locating aggregate process for `Library.Book` with UUID "dune"
[debug] Library.Book<dune@0> executing command: %Library.LendBook{book_id: "dune", member_id: "ada"}
[debug] Library.Book<dune@1> received events: [%Commanded.EventStore.RecordedEvent{event_number: 1, stream_id: "dune", stream_version: 1, ...}]
```

1. The router found the aggregate `Library.Book` and the id `"dune"` for the command.
2. Commanded looked for a process for this book. There was none, so it started one. The process began with `%Book{}`, at version 0 of the stream.
3. The process called `execute/2` with its state and the command, and got `%BookLent{}`.
4. It called `apply/2` with its state and the event, and got the new state.
5. It appended the event to the stream, kept the new state at version 1, and replied `:ok`.

The last log line shows that the process also gets each new event of its own stream (section 5).

In step 6, the process was there already, with its state in memory. `execute/2` returned an error, so there was no event to append.

### Where Each Section Goes Deeper

This was the whole way of a command. Each of the next sections takes one part of it:

| Part of the way | The question | Where |
| --- | --- | --- |
| The decision | How does a book get more commands and more rules? | Section 3 |
| The router | How does Commanded find the aggregate, and what can `dispatch` do? | Section 4 |
| The process | What happens when two commands arrive at the same time? | Section 5 |
| The event store | How do the events survive a restart? | Section 6 |

Then other parts react to the events. An event handler sends messages (section 7), and a projector fills a table for a web page (section 8). A member with a limit of three loans needs a second aggregate (section 9) and a process manager (section 10). Section 11 puts the whole application together. Sections 12 and 13 show tests and changes to events.

The book of this section is too simple for a library. It accepts a loan for a book that the library never added. And when Ada brings Dune back, no command takes it.

## 3. The Aggregate Is a Pure Core

The book needs two more commands: one that adds it to the library, and one that returns it. This section writes both, and then shows why an aggregate has only the two functions `execute/2` and `apply/2`.

### Two More Commands, Two More Events

| Command | Event | Fields |
| --- | --- | --- |
| `AddBook` | `BookAdded` | `book_id`, `title` |
| `LendBook` | `BookLent` | `book_id`, `member_id` |
| `ReturnBook`, with only `book_id` | `BookReturned` | `book_id`, `member_id` |

Each one is a struct in its own file, as in step 2. A command is a request in the imperative, such as `ReturnBook`. An event is a fact in the past tense, such as `BookReturned`. Neither one extends a base class, implements an interface, or has an annotation.

The state of the book gets two more fields, because a book now exists only after `BookAdded`:

```elixir
defstruct [:book_id, :title, :member_id]
```

### A Book Must Exist First

From here on, most examples leave out the `alias` lines. Your code needs an `alias` for each module name that has no `Library.` in front.

Three new clauses come before the clauses for `LendBook`:

```elixir
def execute(%Book{book_id: nil}, %AddBook{} = command) do
  %BookAdded{book_id: command.book_id, title: command.title}
end

def execute(%Book{}, %AddBook{}), do: {:error, :book_already_added}

def execute(%Book{book_id: nil}, _command), do: {:error, :book_not_found}
```

The third clause matches each other command for a book that does not exist. The clauses for `LendBook` do not change. Two more clauses at the end return a book:

```elixir
def execute(%Book{member_id: nil}, %ReturnBook{}), do: {:error, :book_not_lent}

def execute(%Book{} = book, %ReturnBook{}) do
  %BookReturned{book_id: book.book_id, member_id: book.member_id}
end
```

Each new event gets a clause of `apply/2`:

```elixir
def apply(%Book{} = book, %BookAdded{} = event) do
  %{book | book_id: event.book_id, title: event.title}
end

def apply(%Book{} = book, %BookReturned{}), do: %{book | member_id: nil}
```

The router sends the new commands to the book too:

```elixir
dispatch [AddBook, LendBook, ReturnBook], to: Book, identity: :book_id
```

Now the library works like this. Stop `iex` and start it again first, so that the store is empty:

```elixir
App.dispatch(%LendBook{book_id: "dune", member_id: "ada"})
#=> {:error, :book_not_found}

App.dispatch(%AddBook{book_id: "dune", title: "Dune"})
#=> :ok

App.dispatch(%LendBook{book_id: "dune", member_id: "ada"})
#=> :ok

App.dispatch(%ReturnBook{book_id: "dune"})
#=> :ok

App.dispatch(%ReturnBook{book_id: "dune"})
#=> {:error, :book_not_lent}
```

### The Clauses Make a State Machine

Read the clauses of `execute/2` from top to bottom as a table:

| Clause | State | Command | Result |
| --- | --- | --- | --- |
| 1 | No book (`book_id: nil`) | `AddBook` | `BookAdded` |
| 2 | Any book | `AddBook` | `{:error, :book_already_added}` |
| 3 | No book | Any other command | `{:error, :book_not_found}` |
| 4 | Not lent (`member_id: nil`) | `LendBook` | `BookLent` |
| 5 | Lent | `LendBook` | `{:error, :book_already_lent}` |
| 6 | Not lent | `ReturnBook` | `{:error, :book_not_lent}` |
| 7 | Lent | `ReturnBook` | `BookReturned` |

The order is part of the logic. Clause 3 matches each command for a book that does not exist, so it must come after the `AddBook` clauses. If clause 3 comes first, the library can never add a book. Therefore, put the specific clause before the general clause. If no clause matches, Elixir raises a `FunctionClauseError`.

### One Function Decides, the Other One Changes

The two functions have different tasks:

- `execute(state, command)` decides. It returns the new events, or an error. It does not change the state.
- `apply(state, event)` changes the state. It returns the new state. It does not check rules, because the event records a fact that happened before.

Commanded makes the first state with `%Book{}`. The defaults of the struct are the state of an aggregate that has no events. The state is a fold of the events, as in section 1:

```elixir
Enum.reduce(events, %Book{}, &Book.apply(&2, &1))
```

`&Book.apply(&2, &1)` is the short form of `fn event, book -> Book.apply(book, event) end`. `Enum.reduce/3` gives the element first and the accumulator second, so the two arguments change places. Each event changes only the fields that it is about:

| Event | The state after `apply/2` |
| --- | --- |
| No event | `%Book{book_id: nil, title: nil, member_id: nil}` |
| `BookAdded` | `%Book{book_id: "dune", title: "Dune", member_id: nil}` |
| `BookLent` | `%Book{book_id: "dune", title: "Dune", member_id: "ada"}` |
| `BookReturned` | `%Book{book_id: "dune", title: "Dune", member_id: nil}` |

`execute/2` can return more than one event:

| Return value | Result |
| --- | --- |
| One event struct | Commanded appends the event |
| A list of events | Commanded appends the events in the order of the list |
| `{:ok, event}` or `{:ok, events}` | The same as without `:ok` |
| `[]`, `nil`, `:ok` or `{:ok, []}` | No event. `dispatch` returns `:ok` |
| `{:error, reason}` | No event. `dispatch` returns `{:error, reason}` |
| A `Commanded.Aggregate.Multi` struct | A chain of steps. Commanded appends the events of all steps together |

### Why the Aggregate Has No Side Effects

In many object-oriented frameworks, an aggregate is an object. A command method checks the rules, records events, and changes the fields of the object. Commanded uses two pure functions instead. A **pure function** returns a value that depends only on its arguments, and it changes nothing outside. This shape has the name "decider": a `decide` function from a command and a state to events, and an `evolve` function from a state and an event to a new state. In Commanded, `execute/2` is `decide`, and `apply/2` is `evolve`.

The pure shape has three results:

1. **Commanded can call `execute/2` again.** Section 5 shows when it does this. A side effect inside `execute/2`, for example an email, runs again each time.
2. **A test needs no framework.** A test folds a list of events, calls `execute/2`, and compares the result.
3. **The aggregate knows nothing about the infrastructure.** It does not know the event store, the process, or the network. You can read it as a list of business rules.

### Keep the Core Pure

Commanded does not enforce purity. A call to a database, to `DateTime.utc_now/0` or to a function that makes a random id compiles and runs inside `execute/2`. Put each value from outside the aggregate into the command:

- If a rule needs the current time, add a field such as `lent_at` to the command. The caller sets it.
- If an event needs a new id, the caller makes the id and puts it into the command.
- If a rule needs the data of another aggregate, `execute/2` cannot get it. Sections 9 and 10 show the way for such a rule.

Then the same events and the same command always give the same result.

The book has all its rules now, but its stream still has the plain name `"dune"`. When the members get streams too, a member with the id `"dune"` uses the same stream.

## 4. The Router and the Application

The router decides the name of a stream. Until now, it has only the line `dispatch`. This section shows what else it can say, and what happens between `dispatch` and the aggregate.

### The Name of a Stream

A prefix gives the streams of the books their own names:

```elixir
defmodule Library.Router do
  use Commanded.Commands.Router

  alias Library.{AddBook, Book, LendBook, ReturnBook}

  identify Book, by: :book_id, prefix: "book-"

  dispatch [AddBook, LendBook, ReturnBook], to: Book
end
```

- `identify` tells Commanded which field of a command holds the identity of the aggregate. The prefix makes the stream name: a `LendBook` with `book_id: "dune"` now goes to the stream `"book-dune"`. The stream name also shows the type.
- `dispatch` sends a list of command types to an aggregate module. It needs no `identity:` now.

The router has more options:

- `dispatch Command, to: SomeHandler, aggregate: Book` sends the command to a separate handler module. Its `handle/2` gets the aggregate state and the command. Use it for code that does not belong in the aggregate module.
- `dispatch Command, to: Book, function: :lend` calls `Book.lend/2` instead of `Book.execute/2`.
- `middleware SomeModule` runs a module before and after each dispatch, for example for validation, authorization, or logs.

A command type that the router does not know gives `{:error, :unregistered_command}`.

### Options of a Dispatch

`dispatch/2` takes a list of options. With `returning: :events`, the caller gets the new events:

```elixir
App.dispatch(%LendBook{book_id: "dune", member_id: "ada"}, returning: :events)
#=> {:ok, [%Library.BookLent{book_id: "dune", member_id: "ada"}]}
```

| Option | Values | Default |
| --- | --- | --- |
| `consistency` | `:eventual`, `:strong`, or a list of handlers to wait for (section 8) | `:eventual` |
| `returning` | `false`, `:events`, `:aggregate_state`, `:aggregate_version`, `:execution_result` | `false`, so `dispatch` returns `:ok` |
| `metadata` | A map that Commanded stores with each new event | `%{}` |
| `causation_id`, `correlation_id` | UUIDs that connect each event to its cause | Commanded makes them |
| `retry_attempts` | The number of retries after an append with a wrong version (section 5) | `10` |
| `timeout` | The time in milliseconds to wait for the aggregate | `5_000` |

The caller reads the result with a pattern:

```elixir
case App.dispatch(command) do
  :ok -> ...
  {:error, :book_already_lent} -> ...
end
```

`:ok = App.dispatch(command)` is also a pattern. If the result is not `:ok`, Elixir raises a `MatchError`. Tests use this form.

### Two Modules With Almost the Same Name

The project has two different application modules:

- `Library.Application` is the OTP application. The BEAM, the virtual machine of Erlang and Elixir, calls it when the program starts. It starts a **supervisor**: a process that starts other processes, and starts them again after a crash. `mix new --sup` made this module.
- `Library.App` is the Commanded application. It holds the configuration of the event store, the router, and the processes that Commanded owns. It is a child of the supervisor.

![A tree. Library.Application starts Library.Supervisor. Its child is Library.App. Library.App starts the event store, the registry and pubsub, and the aggregate processes. Your code calls Library.App.dispatch/2.](images/library-app-in-the-tree.svg)

<details class="deep">
<summary><strong>Deep dive: what <code>Library.App.dispatch/2</code> calls.</strong> The functions that the macros of Commanded write into your modules, and the path of a command into the library.</summary>

### What `Library.App.dispatch/2` Calls

`Library.App` and `Library.Router` both have a `dispatch/2` function, but you write neither function. When the code compiles, the macros of Commanded write both functions into your modules. This diagram shows what each macro writes. The code in the boxes on the right is simplified:

![Two rows. In the first row, the code of Library.Router on the left, and on the right the functions that the Router macro writes into it: __registered_commands__ and one dispatch clause for each command, which builds a payload and calls Commanded.Commands.Dispatcher. An arrow shows that router Library.Router reads the list of commands. In the second row, the code of Library.App, and the functions that the CompositeRouter macro writes into it: one dispatch clause for each command, which adds application: Library.App and calls Library.Router.dispatch, and a last clause that returns an error for an unregistered command.](images/router-and-app-macros.svg)

When your code dispatches a command, the call goes through both functions, and then into Commanded:

![Five boxes from top to bottom, with an arrow and a function call between each pair. Your code calls Library.App.dispatch. The generated clause in Library.App adds application: Library.App and calls Library.Router.dispatch. The generated clause in Library.Router builds a payload and calls Commanded.Commands.Dispatcher.dispatch. The Commanded library runs the middleware, finds or starts the process book-dune, and calls Library.Book.execute, which decides on the events.](images/dispatch-call-chain.svg)

- `Library.App.dispatch/2` only finds the router that owns the command type. It adds `application: Library.App` and calls that router. It knows the command types only because `router Library.Router` copied the list of the router when the code compiled.
- `Library.Router.dispatch/2` turns the `dispatch` and `identify` lines into a payload: the aggregate, the identity field and the prefix. Then it gives the payload to `Commanded.Commands.Dispatcher`.
- `Commanded.Commands.Dispatcher` is the first code that is in the Commanded library and not in your modules. Section 5 follows the command from there.

Commanded uses two layers for two reasons:

- One application can include many routers, for example one for each bounded context. The callers still use one entry point.
- The router gets the application as an option. Therefore one router can serve more than one named instance of the application, for example one instance for each tenant.

</details>

Each command finds its book now. But two commands can ask for Dune at the same moment, one for Ada and one for Ben, and only one of them can get it.

## 5. One Process for Each Aggregate

Both commands go to the process of Dune, which kept the state in memory in step 6. This section shows how that process works, and how only one member gets the book.

### What a Process Is

A **process** is a unit of execution in the BEAM. It is not an operating system thread: it uses so little memory that one node can run hundreds of thousands of processes. Each process has its own memory and a mailbox. It handles one message at a time, so its state needs no lock.

A `GenServer` is a process with a loop. It receives a message, calls a callback with the message and its current state, and keeps the new state that the callback returns. The process of an aggregate is a GenServer. Its messages are commands.

Elixir programs often let a process crash on an unexpected error, because a supervisor or the next call starts it again with a correct state. Here, the events give that correct state: a process that starts again reads its events again.

The [tutorial on processes](../process-design/index.md) explains processes and supervisors in more detail.

### The Steps of a Dispatch

These steps happen when you dispatch `LendBook`. They are the five points at the end of section 2, with more detail:

1. The router finds the line for `LendBook`. It names the aggregate, the field `book_id` and the prefix.
2. The middleware runs. By default, Commanded runs two modules. `ExtractAggregateIdentity` reads `book_id` and adds the prefix: `"book-dune"`. `ConsistencyGuarantee` does the wait of point 8.
3. Commanded looks for the process `{Library.App, Library.Book, "book-dune"}` in the registry. If no process exists, it starts one.
4. A new process reads the events of its stream. It folds them with `apply/2`, from `%Book{}`. If a snapshot exists, which is a stored state, the process starts from it and reads only the events after it. Then it subscribes to its own stream: it gets each new event of this stream.
5. The process calls `execute/2` with its state and the command. It folds the new events into a new state with `apply/2`.
6. The process appends the new events. It gives the stream version that it knows as the expected version. It keeps the new state only after the append succeeds.
7. If the append fails because the version is wrong, the process reads the new events and goes back to point 5. It does this a maximum of `retry_attempts` times.
8. The process replies to the caller. With `consistency: :strong`, `dispatch` also waits for the event handlers that have the same option (section 8).

Point 7 protects the stream. It happens when two nodes change the same book at the same time. A **node** is one running copy of your application:

![Two nodes each have a process for the same book, and both processes know version 1 of its stream. Node A appends BookLent with the expected version 1, and the event store accepts it as version 2. Node B also appends with the expected version 1. The store refuses, because the stream is at version 2. Node B reads the missing event and calls execute/2 again, which now returns the error book_already_lent.](steps/version-conflict.svg)

### Why Commanded Keeps Each Aggregate in a Process

- **Commands for one aggregate run one after the other.** The mailbox puts concurrent commands for one book in a queue. On one node, two commands for the same book never run at the same time. The expected version still protects the stream against writers outside the process.
- **The state stays in memory.** The second command for a book does not read the stream again. Other frameworks often load the aggregate for each command, or add a cache.
- **Aggregates run in parallel.** Each aggregate is a separate process, so the BEAM runs different aggregates on all CPU cores at the same time.
- **A failure stays in one process.** If `execute/2` raises an exception, Commanded catches it and returns an error to the caller. By default, the process then stops. The next command for that book starts a new process, which reads the events again.
- **The process sees events from other writers.** In point 4 the process subscribes to its stream, so it also applies events that another node or a script appends.

### The Cost: Memory and the Lifespan

By default, an aggregate process stays alive until the application stops. If a million books get a command, a million processes stay in memory.

A lifespan module sets a timeout after each command. The router names it with `lifespan: BookLifespan` at the end of the `dispatch` line:

```elixir
defmodule Library.BookLifespan do
  @behaviour Commanded.Aggregates.AggregateLifespan

  @idle_timeout :timer.minutes(10)

  def after_event(_event), do: @idle_timeout
  def after_command(_command), do: @idle_timeout
  def after_error(error) when is_exception(error), do: {:stop, error}
  def after_error(_error), do: @idle_timeout
end
```

`@behaviour` says that this module defines the functions that Commanded calls, like an interface. `@idle_timeout` is a module attribute: the compiler puts its value into each place that uses it.

After each command, Commanded calls one of the three functions with the last event, the command, or the error. The process stops when it receives no message for the time that the function returns. `:infinity` keeps the process alive, and `:stop` stops it at once. This module stops the process after an exception, the same as the default lifespan. `when is_exception(error)` is a guard: an extra condition on the clause.

Commanded does not check the lifespan module when the router compiles. If the name in `lifespan:` is wrong, the first command fails with `{:error, :aggregate_execution_failed}`.

### Long Streams: Snapshots

A process that starts reads all events of its stream. For a long stream, configure snapshots. You can skip this part until the events are in PostgreSQL (section 6). This configuration stores the state of a book after each 100 events:

```elixir
config :library, Library.App,
  snapshotting: %{
    Library.Book => [snapshot_every: 100, snapshot_version: 1]
  }
```

PostgreSQL keeps the snapshot as JSON, so the aggregate struct then needs the line `@derive Jason.Encoder`, which section 6 explains. Increase `snapshot_version` when the struct changes. Commanded then ignores the old snapshots and folds all events again.

### More Than One Node

The `:local` registry finds processes on one node only. In a cluster, two nodes can each start a process for the same book. The expected version then rejects the second append, and Commanded calls `execute/2` again on that node. For a cluster, use `registry: :global` and a distributed pubsub, for example the Phoenix PubSub adapter of Commanded.

A process can stop at any time, because the next one reads the events again from the event store. This store is still in memory, so when the program stops, all books are gone.

## 6. Keep the Events in PostgreSQL

To see it, stop `iex`, start it again, and lend Dune: the result is `{:error, :book_not_found}`. This section puts the events into PostgreSQL. No module of the library changes, except the events.

### Change the Event Store

Two packages come into `mix.exs`:

```elixir
{:commanded_eventstore_adapter, "~> 1.4"},
{:jason, "~> 1.4"}
```

`commanded_eventstore_adapter` connects Commanded to EventStore, an event store in PostgreSQL, and brings it in. `jason` encodes and decodes JSON. The event store is a small module of your application:

```elixir
defmodule Library.EventStore do
  use EventStore, otp_app: :library
end
```

`config/config.exs` selects it in place of the store in memory, and says how to connect:

```elixir
import Config

config :library, event_stores: [Library.EventStore]

config :library, Library.App,
  event_store: [
    adapter: Commanded.EventStore.Adapters.EventStore,
    event_store: Library.EventStore
  ]

config :library, Library.EventStore,
  serializer: Commanded.Serialization.JsonSerializer,
  username: "postgres",
  password: "postgres",
  hostname: "localhost",
  database: "library_eventstore_dev"
```

`event_stores:` tells the `mix event_store.*` tasks which event store to use. The first task makes the database, and the second one makes its tables:

```console
mix event_store.create
mix event_store.init
```

`Library.App` starts the event store, so the children of the application do not change.

### An Event Must Become JSON

The store keeps the data of an event as JSON. The serializer needs to know how to encode each event struct, so each event gets one more line:

```elixir
defmodule Library.BookLent do
  @derive Jason.Encoder
  defstruct [:book_id, :member_id]
end
```

Without the line, the append fails, and `dispatch` returns `{:error, %Protocol.UndefinedError{protocol: Jason.Encoder, ...}}`. Commands do not need it, because Commanded does not store commands.

Now the events survive. Start `iex -S mix`, add and lend Dune, stop `iex`, and start it again:

```elixir
App.dispatch(%LendBook{book_id: "dune", member_id: "ben"})
#=> {:error, :book_already_lent}
```

The new process for Dune read two events from PostgreSQL and folded them.

### What the Event Store Keeps

Each stored event has the event data as JSON, a type, and metadata. This is the event of Ada's loan in the table `events`:

```text
event_type: Elixir.Library.BookLent
data:       {"book_id":"dune","member_id":"ada"}
```

Commanded writes the module name as the type. If you rename or move an event module, Commanded cannot decode the old events of that type. Keep the name and the place of each event module. If you must change them, write your own type provider and set it with `config :commanded, type_provider: MyTypeProvider`.

### What JSON Does to Your Values

The JSON serializer encodes each event as JSON, and decodes it into the struct again. JSON has no atoms and no dates. An atom comes back as a string, and a `DateTime` comes back as an ISO 8601 string:

```elixir
alias Commanded.Serialization.JsonSerializer

%BookLent{book_id: "dune", member_id: :ada}
|> JsonSerializer.serialize()
|> JsonSerializer.deserialize(type: "Elixir.Library.BookLent")

#=> %Library.BookLent{book_id: "dune", member_id: "ada"}
```

Therefore use strings and numbers in events, not atoms. If a field must decode into another type, implement the `Commanded.Serialization.JsonDecoder` protocol for the event struct. A protocol is the Elixir form of an interface (section 13). A unit test of an aggregate does not show this problem, because it uses structs and no JSON. Section 12 makes the integration tests use JSON.

Dune stays lent to Ada now, also after a restart. But Ada does not know about the loan, because the application only answers the caller of `dispatch`.

## 7. Event Handlers Run the Side Effects

The library wants to send a message to each member who borrows a book. In this tutorial, a message is a line in the log. `Logger.info/1` writes it, and a module needs the line `require Logger` before it can call this macro.

### A Message From `execute/2`

Section 3 said that `execute/2` must have no side effects. But it looks like the right place for the message, because this function knows first that the member gets the book:

```elixir
require Logger

def execute(%Book{member_id: nil}, %LendBook{} = command) do
  Logger.info("To #{command.member_id}: you borrowed the book #{command.book_id}")
  %BookLent{book_id: command.book_id, member_id: command.member_id}
end
```

With one request at a time, this works. But in the diagram of section 5, two nodes lend Dune at the same time, one to Ada and one to Ben. In a run with two nodes, the two logs had these lines:

```text
[info] To ada: you borrowed the book dune
[info] To ben: you borrowed the book dune
```

Ada got `:ok`, but Ben got `{:error, :book_already_lent}`. So Ben has a message for a loan that does not exist. Both nodes called `execute/2` before they appended the event, and the store then refused the event from Ben's node. Commanded called `execute/2` again, and this time it returned the error. But the message was out already.

Therefore the message must wait until the event is in the store, and the code that sends it must read the stored events. Such a part is an **event handler**.

### Send a Message After a Loan

This handler sends the message in place of `execute/2`:

```elixir
defmodule Library.LoanNotifier do
  use Commanded.Event.Handler,
    application: Library.App,
    name: "Library.LoanNotifier",
    start_from: :current

  require Logger

  alias Library.BookLent

  def handle(%BookLent{} = event, _metadata) do
    Logger.info("To #{event.member_id}: you borrowed the book #{event.book_id}")
    :ok
  end
end
```

The handler is a process, so it goes into the children of the application, after `Library.App`:

```elixir
children = [
  Library.App,
  Library.LoanNotifier
]
```

Each loan now writes a line, a short time after the dispatch:

```text
[info] To ada: you borrowed the book dune
```

- `use Commanded.Event.Handler` makes the module a process that subscribes to the events of all streams. The macro adds a `handle/2` clause that returns `:ok` for each other event.
- `handle/2` gets the event and its metadata. The metadata has the event number, the stream, the causation id, the correlation id, the time of creation, and your own metadata.
- `name` is the name of the subscription in the event store. The event store keeps the position of each subscription. If you change the name, the event store makes a new subscription, which does not know the old position. The name here is a string, so a rename of the module does not change the name.
- `start_from: :current` starts a new subscription after the last stored event. This handler must not send a message for each old loan when it starts for the first time. The default is `:origin`, which means all events from the start. `start_from` applies only when the event store makes the subscription. Therefore it also decides what happens after a change of the name. With `:origin`, the handler gets all old events again. With `:current`, it gets none of them, also not an event that it did not handle yet.

### At-Least-Once Delivery

The handler acknowledges an event after `handle/2` returns. If the process crashes after the side effect but before the acknowledgement, the handler gets the event again after it starts again. Therefore make each side effect idempotent. For example, give the `event_id` from the metadata to the mail service as a key that finds duplicates.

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

Without `error/3`, the handler stops. Its supervisor starts it again, and it gets the same event again. If the event always fails, the handler crashes again and again. If the handler starts again too many times in a short time, the supervisor also stops, and its parent supervisor gets the failure. In a run, a handler that failed on one event stopped the whole application in less than one second. Add `error/3` to each handler that can fail on bad data.

### Why Each Handler Is a Process

Each handler has its own subscription, its own position, and its own process. A slow handler does not slow the command side or the other handlers. A crash of one handler does not stop the others. The command side does not wait for handlers, except when a dispatch asks for it (section 8).

`use Commanded.Event.Handler` has more options:

- `concurrency: n` starts `n` processes. With a `partition_by/2` callback, the events with the same partition key stay in order.
- `batch_size:` with a `handle_batch/1` callback gives many events to one call.
- `subscribe_to: "stream-name"` reads one stream instead of all streams.

Ada gets a message for each loan now. The web page with all books still has nothing to show, because the status of each book is in its stream. The page cannot fold each stream for each visitor.

## 8. Projections Write the Read Model and Their Position in One Transaction

The page needs the **read model** of section 1: a table with all books and their status, ready for queries. This section fills it from the events. The handler that writes a read model is a **projector**.

### Add a Table for the Read Model

The table is in PostgreSQL too. Ecto, the database library of Elixir, writes it, and Commanded has a package that connects the two:

```elixir
{:commanded_ecto_projections, "~> 1.4"},
{:ecto_sql, "~> 3.13"},
{:postgrex, ">= 0.0.0"}
```

`Library.Repo` is the module of Ecto that talks to the database:

```elixir
defmodule Library.Repo do
  use Ecto.Repo, otp_app: :library, adapter: Ecto.Adapters.Postgres
end
```

```elixir
config :library, ecto_repos: [Library.Repo]

config :library, Library.Repo,
  username: "postgres",
  password: "postgres",
  hostname: "localhost",
  database: "library_readstore_dev"
```

The events and the read model are in two databases here. One database is also possible: the `schema` option of `use EventStore` puts the tables of the event store in a separate PostgreSQL schema.

The read model is one table, `catalog_entries`, with one row for each book. A migration is a file that changes the tables of a database. `mix ecto.gen.migration create_catalog_entries` makes an empty migration in the folder `priv/repo/migrations`. This is its full code:

```elixir
defmodule Library.Repo.Migrations.CreateCatalogEntries do
  use Ecto.Migration

  def change do
    create table(:catalog_entries, primary_key: false) do
      add :book_id, :text, primary_key: true
      add :title, :text, null: false
      add :status, :text, null: false
      add :member_id, :text
    end
  end
end
```

The package needs a second table. Each projector keeps the number of the last event that it projected there. Its migration comes from `mix ecto.gen.migration create_projection_versions`:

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

`mix ecto.create` makes the database, and `mix ecto.migrate` runs both migrations. A schema connects the table to a struct:

```elixir
defmodule Library.CatalogEntry do
  use Ecto.Schema

  @primary_key {:book_id, :string, autogenerate: false}

  schema "catalog_entries" do
    field :title, :string
    field :status, :string
    field :member_id, :string
  end
end
```

### Write the Projector

```elixir
defmodule Library.CatalogProjector do
  use Commanded.Projections.Ecto,
    application: Library.App,
    repo: Library.Repo,
    name: "Library.CatalogProjector",
    consistency: :strong

  alias Library.{BookAdded, BookLent, BookReturned, CatalogEntry}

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

  defp update_entry(multi, book_id, changes) do
    query = from(e in CatalogEntry, where: e.book_id == ^book_id)
    Ecto.Multi.update_all(multi, :catalog_entry, query, set: changes)
  end
end
```

`Library.Repo` and the projector become children of the application:

```elixir
children = [
  Library.Repo,
  Library.App,
  Library.CatalogProjector,
  Library.LoanNotifier
]
```

At its first start, the projector reads all events from the start, because it has no `start_from`. The books that you added before are in the table too.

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
:ok = App.dispatch(%AddBook{book_id: "emma", title: "Emma"}, consistency: :strong)

Repo.get!(CatalogEntry, "emma").status
#=> "available"
```

The default is `:eventual`: `dispatch` returns after the append, and the read model changes a short time later. Use `:strong` for a read model that a page reads directly after a command. Strong consistency is not a transaction. If the projector fails, the events stay in the store.

### Rebuild a Projection

To fill a read model again from all events:

1. Stop the projector process.
2. Delete its subscription: `Library.EventStore.delete_subscription("$all", "Library.CatalogProjector")`. `"$all"` is the name of the stream that contains all events.
3. Delete the rows of the read model, and the row of the projector in `projection_versions`.
4. Start the projector. It makes a new subscription and reads all events from the start.

The read model now shows who has each book. It also shows that one member can borrow all books of the library, because no rule limits the loans.

## 9. A Rule Needs a Second Aggregate

The library gets a new rule: a member has a maximum of three loans at a time. The aggregate `Book` cannot check it, because a book knows only its own events. But the read model knows all loans of a member.

### Why the Caller Does Not Check the Limit

The simplest check is in the code that sends the command. It counts the loans of the member in the read model, and sends `LendBook` only when there are fewer than three:

```elixir
import Ecto.Query

lend = fn book_id, member_id ->
  loans = Repo.aggregate(from(e in CatalogEntry, where: e.member_id == ^member_id), :count)

  if loans < 3 do
    App.dispatch(%LendBook{book_id: book_id, member_id: member_id})
  else
    {:error, :loan_limit}
  end
end
```

When Ada borrows one book each day, this works, and the fourth book gives `{:error, :loan_limit}`. But here, five requests for Ada arrive at the same time. `Task.async/1` runs a function in a process of its own, and `Task.await_many/1` waits for all results:

```elixir
["dune", "emma", "ulysses", "middlemarch", "persuasion"]
|> Enum.map(fn book_id -> Task.async(fn -> lend.(book_id, "ada") end) end)
|> Task.await_many()

#=> [:ok, :ok, :ok, :ok, :ok]
```

Now Ada has five books. Each request counted the loans before the other loans were in the read model, so each one found zero. An aggregate does not have this problem. It handles one command at a time, and its state has all its events. Therefore the limit needs an aggregate for the member.

### The Member Aggregate

The member has one stream with all loans of this member. It gets three commands:

| Command | Event | Fields |
| --- | --- | --- |
| `RegisterMember` | `MemberRegistered` | `member_id`, `name` |
| `RecordLoan` | `LoanRecorded`, or `LoanRefused` with one more field, `reason` | `member_id`, `loan_id` |
| `EndLoan` | `LoanEnded` | `member_id`, `loan_id` |

`loan_id` is new. Ada can borrow Dune, return it, and borrow it again. These are two loans of one book, so each loan needs an id of its own. The caller makes it, for example with `Ecto.UUID.generate/0`:

```elixir
defmodule Library.Member do
  alias Library.{EndLoan, LoanEnded, LoanRecorded, LoanRefused, Member}
  alias Library.{MemberRegistered, RecordLoan, RegisterMember}

  @loan_limit 3

  defstruct [:member_id, :name, loan_ids: []]

  def execute(%Member{member_id: nil}, %RegisterMember{} = command) do
    %MemberRegistered{member_id: command.member_id, name: command.name}
  end

  def execute(%Member{}, %RegisterMember{}), do: {:error, :member_already_registered}

  def execute(%Member{member_id: nil}, %RecordLoan{} = command) do
    %LoanRefused{member_id: command.member_id, loan_id: command.loan_id, reason: "not_registered"}
  end

  def execute(%Member{} = member, %RecordLoan{} = command) do
    cond do
      command.loan_id in member.loan_ids ->
        []

      length(member.loan_ids) >= @loan_limit ->
        %LoanRefused{member_id: member.member_id, loan_id: command.loan_id, reason: "loan_limit"}

      true ->
        %LoanRecorded{member_id: member.member_id, loan_id: command.loan_id}
    end
  end

  def execute(%Member{} = member, %EndLoan{} = command) do
    if command.loan_id in member.loan_ids do
      %LoanEnded{member_id: member.member_id, loan_id: command.loan_id}
    else
      []
    end
  end

  def apply(%Member{} = member, %MemberRegistered{} = event) do
    %{member | member_id: event.member_id, name: event.name}
  end

  def apply(%Member{} = member, %LoanRecorded{} = event) do
    %{member | loan_ids: [event.loan_id | member.loan_ids]}
  end

  def apply(%Member{} = member, %LoanRefused{}), do: member

  def apply(%Member{} = member, %LoanEnded{} = event) do
    %{member | loan_ids: List.delete(member.loan_ids, event.loan_id)}
  end
end
```

- `@loan_limit 3` is a module attribute, as in section 5.
- `cond` runs the first branch whose condition is true. `in` checks if a list contains a value.
- `[event.loan_id | member.loan_ids]` makes a new list with one more element at the front.

A member that does not exist refuses the loan with the reason `"not_registered"`. The reasons are strings and not atoms, because the event goes through JSON (section 6).

`RecordLoan` and `EndLoan` return `[]` when the member already has the result: a `RecordLoan` for a known `loan_id`, or an `EndLoan` for an unknown `loan_id`. Then the same command can arrive twice, and the state stays correct. Section 10 needs this.

The router gets two more lines:

```elixir
identify Member, by: :member_id, prefix: "member-"

dispatch [RegisterMember, RecordLoan, EndLoan], to: Member
```

### Two Kinds of Refusal

`Book` returns `{:error, :book_already_lent}` when the book is lent. `Member` returns a `LoanRefused` event when the member is at the limit. Both are refusals, but they have different readers:

- Return `{:error, reason}` when only the caller must know. Commanded stores nothing, and `dispatch` returns the error to the caller.
- Return an event when other parts must react to the refusal. Somebody must take the book back when the member refuses the loan, so the refusal must be an event.

### The Book Must Know the Loan

`LendBook`, `BookLent`, `BookReturned` and the state of `Book` also get the field `loan_id`. The book is free when it has no loan, so its patterns now test this field. This is clause 4 of section 3:

```elixir
def execute(%Book{loan_id: nil} = book, %LendBook{} = command) do
  %BookLent{book_id: book.book_id, loan_id: command.loan_id, member_id: command.member_id}
end
```

A refused loan must not stay on the book. Therefore the book gets one more command, `CancelLoan`, and one more event, `LoanCancelled`. Both have the fields `book_id` and `loan_id`:

```elixir
def execute(%Book{loan_id: loan_id} = book, %CancelLoan{loan_id: loan_id}) do
  %LoanCancelled{book_id: book.book_id, loan_id: loan_id}
end

def execute(%Book{}, %CancelLoan{}), do: []
```

The first clause uses the name `loan_id` in two patterns. It matches only when the state and the command have the same value. A `CancelLoan` for another loan gives no event.

`apply/2` must keep the new field, and it needs a clause for the new event:

```elixir
def apply(%Book{} = book, %BookLent{} = event) do
  %{book | loan_id: event.loan_id, member_id: event.member_id}
end

def apply(%Book{} = book, %BookReturned{}), do: %{book | loan_id: nil, member_id: nil}

def apply(%Book{} = book, %LoanCancelled{}), do: %{book | loan_id: nil, member_id: nil}
```

The router must know the new command too. Add `CancelLoan` to the list of commands for `Book`. Section 11 shows the whole book and the whole router.

### Start With Empty Databases

The old events have no `loan_id`. Commanded reads an old `BookLent` with `loan_id: nil`, and then the book looks free. Section 13 shows how a system with real data changes an event. In your project, the simplest way is to start with an empty event store.

Then the read model must be empty too. The new store numbers its events from 1 again, but `projection_versions` still has the number of the last old event. The projector skips each event whose number is not higher. After that, it fails when it adds a book that has an old row. Stop `iex`, and make both databases again:

```console
mix event_store.drop
mix event_store.create
mix event_store.init
mix ecto.drop
mix ecto.create
mix ecto.migrate
```

Two aggregates are ready now. But when a book is lent, nobody tells the member.

## 10. Process Managers Coordinate Aggregates

One command changes one aggregate. This limit has the name **consistency boundary**. A loan with a limit needs two aggregates, so something must send the second command after the first event. A **process manager** reads events and sends commands.

### The Fourth Loan

This diagram shows a loan over the limit. Ada has three loans and borrows a fourth book. `LoanProcess` is the process manager of this library. The blue arrows are commands, and the red arrows are events:

![Ada has three loans and borrows a fourth book. The book accepts the command LendBook and records BookLent. LoanProcess reads the event and sends RecordLoan to the member. The member has three loans, so it records LoanRefused. LoanProcess reads this event and sends CancelLoan to the book. The book records LoanCancelled and is available again.](steps/loan-limit.svg)

The caller gets `:ok` before the member refuses the loan. The book and the member agree a short time later.

### One Process Manager for Each Loan

These are all the messages, with the case of a loan that the member accepts:

![The loan flow in two cases. Four lifelines: Caller, Book aggregate, LoanProcess and Member aggregate. When the member has fewer than three loans: the caller sends LendBook to the book, the book emits BookLent, LoanProcess sends RecordLoan to the member, and the member emits LoanRecorded. Later, the member returns the book: the caller sends ReturnBook, the book emits BookReturned, LoanProcess sends EndLoan, and the member emits LoanEnded. When the member has three loans: LendBook, BookLent and RecordLoan as before, then the member emits LoanRefused, LoanProcess sends CancelLoan to the book, and the book emits LoanCancelled. Solid blue arrows are commands, and dashed red arrows are events.](images/loan-flow.svg)

The code follows the picture. The module starts with its name and the data of one loan. Commanded makes one **instance** of it for each loan:

```elixir
defmodule Library.LoanProcess do
  use Commanded.ProcessManagers.ProcessManager,
    application: Library.App,
    name: "Library.LoanProcess"

  alias Library.{BookLent, BookReturned, CancelLoan, EndLoan, LoanCancelled}
  alias Library.{LoanEnded, LoanProcess, LoanRecorded, LoanRefused, RecordLoan}

  @derive Jason.Encoder
  defstruct [:loan_id, :book_id, :member_id]

  # interested?/1, handle/2 and apply/2
end
```

`interested?/1` says which loan an event belongs to:

```elixir
def interested?(%BookLent{loan_id: loan_id}), do: {:start, loan_id}
def interested?(%LoanRecorded{loan_id: loan_id}), do: {:continue, loan_id}
def interested?(%LoanRefused{loan_id: loan_id}), do: {:continue, loan_id}
def interested?(%BookReturned{loan_id: loan_id}), do: {:continue, loan_id}
def interested?(%LoanCancelled{loan_id: loan_id}), do: {:stop, loan_id}
def interested?(%LoanEnded{loan_id: loan_id}), do: {:stop, loan_id}
def interested?(_event), do: false
```

| Return value | Result |
| --- | --- |
| `{:start, id}` | Start an instance for `id`, then handle the event |
| `{:continue, id}` | Handle the event in the instance for `id` |
| `{:stop, id}` | Stop the instance for `id` and delete its state. `handle/2` does not run |
| `false` | Ignore the event |

`{:start!, id}` checks that the instance does not exist yet, and `{:continue!, id}` checks that it exists. A list of ids sends one event to many instances.

`handle/2` returns the next command. These are the three arrows from `LoanProcess` in the picture:

```elixir
def handle(%LoanProcess{}, %BookLent{} = event) do
  %RecordLoan{member_id: event.member_id, loan_id: event.loan_id}
end

def handle(%LoanProcess{} = process, %LoanRefused{}) do
  %CancelLoan{book_id: process.book_id, loan_id: process.loan_id}
end

def handle(%LoanProcess{} = process, %BookReturned{}) do
  %EndLoan{member_id: process.member_id, loan_id: process.loan_id}
end
```

The instance also gets `LoanRecorded`, but it sends no command then. For such an event, the macro of Commanded adds a clause of `handle/2` that returns no command.

`CancelLoan` needs the book, but `LoanRefused` does not have it. Therefore the instance keeps the data of the first event. `apply/2` changes its state, as in an aggregate:

```elixir
def apply(%LoanProcess{} = process, %BookLent{} = event) do
  %{process | loan_id: event.loan_id, book_id: event.book_id, member_id: event.member_id}
end
```

`LoanProcess` is one more child of the application.

### The Other Handlers Need the New Events

A cancelled loan makes the book available again. `CatalogProjector` gets one more clause:

```elixir
project %LoanCancelled{} = event, _metadata, fn multi ->
  update_entry(multi, event.book_id, status: "available", member_id: nil)
end
```

`LoanNotifier` has a problem now. It sends "you borrowed the book" at `BookLent`, before the member aggregate decides. The loan is complete only at `LoanRecorded`. The handler must use this event, and the refusal needs a message too:

```elixir
def handle(%LoanRecorded{} = event, _metadata) do
  Logger.info("To #{event.member_id}: your loan #{event.loan_id} is complete")
  :ok
end

def handle(%LoanRefused{} = event, _metadata) do
  Logger.info("To #{event.member_id}: your loan #{event.loan_id} is refused, #{event.reason}")
  :ok
end
```

Each reader must choose the event with the meaning that it needs. `BookLent` is enough for the catalog, but not for a message to the member.

### Try the Limit

Ada borrows four books, and each `dispatch` returns `:ok`. `for` runs its body for each element of the list:

```elixir
App.dispatch(%RegisterMember{member_id: "ada", name: "Ada"})

for id <- ["dune", "emma", "ulysses", "middlemarch"] do
  :ok = App.dispatch(%AddBook{book_id: id, title: String.capitalize(id)})
  :ok = App.dispatch(%LendBook{book_id: id, loan_id: "loan-of-#{id}", member_id: "ada"})
end
```

The log shows the answers of the member, a short time later:

```text
[info] To ada: your loan loan-of-dune is complete
[info] To ada: your loan loan-of-emma is complete
[info] To ada: your loan loan-of-ulysses is complete
[info] To ada: your loan loan-of-middlemarch is refused, loan_limit
```

Middlemarch is available again, and its stream keeps the whole story:

```elixir
App
|> Commanded.EventStore.stream_forward("book-middlemarch")
|> Enum.map(fn event -> event.data end)

#=> [
#=>   %Library.BookAdded{book_id: "middlemarch", title: "Middlemarch"},
#=>   %Library.BookLent{
#=>     book_id: "middlemarch",
#=>     loan_id: "loan-of-middlemarch",
#=>     member_id: "ada"
#=>   },
#=>   %Library.LoanCancelled{book_id: "middlemarch", loan_id: "loan-of-middlemarch"}
#=> ]
```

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

### Errors in a Process Manager

A command from a process manager must not return an error for a business rule. Without an `error/3` callback, a process manager stops when an event fails or a command fails. Its supervisor starts it again. It then handles the same event, sends the same command, and fails again. An `error/3` callback can retry, skip, or stop, the same as in an event handler. For a failed command, it can also skip the command, or send different commands with `{:continue, commands, context}`. The commands that `LoanProcess` sends return an event or `[]` for each business rule, and never an error. Therefore it has no `error/3`.

`use Commanded.ProcessManagers.ProcessManager` has more options:

- `idle_timeout:` stops an instance after a time without events. The next event starts it again from its snapshot.
- `event_timeout:` stops the process manager when it does not handle an event in the given time.

The limit works now, also for the five requests of section 9. When they arrive at the same time, the member accepts three loans and refuses two.

## 11. The Whole Application

Each section added a part. This section shows the parts that changed more than one time in their last form.

### The Whole Book

```elixir
defmodule Library.Book do
  alias Library.{AddBook, Book, BookAdded, BookLent, BookReturned, CancelLoan}
  alias Library.{LendBook, LoanCancelled, ReturnBook}

  defstruct [:book_id, :title, :loan_id, :member_id]

  def execute(%Book{book_id: nil}, %AddBook{} = command) do
    %BookAdded{book_id: command.book_id, title: command.title}
  end

  def execute(%Book{}, %AddBook{}), do: {:error, :book_already_added}

  def execute(%Book{book_id: nil}, _command), do: {:error, :book_not_found}

  def execute(%Book{loan_id: nil} = book, %LendBook{} = command) do
    %BookLent{book_id: book.book_id, loan_id: command.loan_id, member_id: command.member_id}
  end

  def execute(%Book{}, %LendBook{}), do: {:error, :book_already_lent}

  def execute(%Book{loan_id: nil}, %ReturnBook{}), do: {:error, :book_not_lent}

  def execute(%Book{} = book, %ReturnBook{}) do
    %BookReturned{book_id: book.book_id, loan_id: book.loan_id, member_id: book.member_id}
  end

  def execute(%Book{loan_id: loan_id} = book, %CancelLoan{loan_id: loan_id}) do
    %LoanCancelled{book_id: book.book_id, loan_id: loan_id}
  end

  def execute(%Book{}, %CancelLoan{}), do: []

  def apply(%Book{} = book, %BookAdded{} = event) do
    %{book | book_id: event.book_id, title: event.title}
  end

  def apply(%Book{} = book, %BookLent{} = event) do
    %{book | loan_id: event.loan_id, member_id: event.member_id}
  end

  def apply(%Book{} = book, %BookReturned{}), do: %{book | loan_id: nil, member_id: nil}

  def apply(%Book{} = book, %LoanCancelled{}), do: %{book | loan_id: nil, member_id: nil}
end
```

### The Whole Router

`BookLifespan` is the module of section 5:

```elixir
defmodule Library.Router do
  use Commanded.Commands.Router

  alias Library.{AddBook, Book, BookLifespan, CancelLoan, EndLoan, LendBook, Member}
  alias Library.{RecordLoan, RegisterMember, ReturnBook}

  identify Book, by: :book_id, prefix: "book-"
  identify Member, by: :member_id, prefix: "member-"

  dispatch [AddBook, LendBook, ReturnBook, CancelLoan], to: Book, lifespan: BookLifespan
  dispatch [RegisterMember, RecordLoan, EndLoan], to: Member
end
```

### The Supervision Tree

```elixir
defmodule Library.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      Library.Repo,
      Library.App,
      Library.CatalogProjector,
      Library.LoanProcess,
      Library.LoanNotifier
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: Library.Supervisor)
  end
end
```

A supervisor starts its children from top to bottom, so the order is important. The handlers subscribe through `Library.App`, so they come after it. `Library.App` starts the event store, so `Library.EventStore` is not a separate child. `strategy: :one_for_one` starts again only the child that crashed.

This simplified tree shows the processes when the program runs:

![A tree. Library.Supervisor starts Library.Repo, Library.App, CatalogProjector, the LoanProcess router and LoanNotifier, in this order. Library.App starts the event store, the registry and pubsub, and the aggregate supervisor, which starts one process for each aggregate instance, for example book-dune and member-ada. The LoanProcess router starts one instance process for each active loan, for example L4.](images/supervision-tree.svg)

When a handler crashes, the supervisor starts it again, and it continues after the last event that it acknowledged.

### The Whole Configuration

`config/config.exs` has the settings of sections 6 and 8 in one place:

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

Three things are new:

- The names of the databases contain the environment, such as `dev` or `test`.
- `pubsub: :local` and `registry: :local` are the defaults. They are correct for one node (section 5).
- The last line reads a file for each environment. `config/dev.exs` has only the line `import Config`. Section 12 shows `config/test.exs`.

Aliases in `mix.exs` join the commands for the databases. The function `project/0` in the same file needs the line `aliases: aliases()`:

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

`mix setup` makes both databases and their tables. Section 12 explains the alias `test`.

## 12. Tests

Sections 3 and 10 said that a decision needs no framework in a test. This section shows it. Then it tests all parts together, with the event store in memory.

### Aggregate Tests Are Function Calls

```elixir
defmodule Library.BookTest do
  use ExUnit.Case, async: true

  alias Library.{AddBook, Book, BookAdded, BookLent, LendBook}

  defp execute(past_events, command) do
    book = Enum.reduce(past_events, %Book{}, &Book.apply(&2, &1))
    Book.execute(book, command)
  end

  describe "lend" do
    test "an available book is lent to the member" do
      added = %BookAdded{book_id: "dune", title: "Dune"}
      command = %LendBook{book_id: "dune", loan_id: "loan-1", member_id: "ada"}

      assert execute([added], command) ==
               %BookLent{book_id: "dune", loan_id: "loan-1", member_id: "ada"}
    end

    test "a book that is lent cannot be lent again" do
      past_events = [
        %BookAdded{book_id: "dune", title: "Dune"},
        %BookLent{book_id: "dune", loan_id: "loan-1", member_id: "ada"}
      ]

      command = %LendBook{book_id: "dune", loan_id: "loan-2", member_id: "ben"}

      assert execute(past_events, command) == {:error, :book_already_lent}
    end

    test "a book that was never added is not found" do
      command = %LendBook{book_id: "dune", loan_id: "loan-1", member_id: "ada"}

      assert execute([], command) == {:error, :book_not_found}
    end
  end

  describe "add" do
    test "a book cannot be added twice" do
      added = %BookAdded{book_id: "dune", title: "Dune"}

      assert execute([added], %AddBook{book_id: "dune", title: "Dune"}) ==
               {:error, :book_already_added}
    end
  end
end
```

The private function `execute/2` of the test gives the form "given these events, when this command, then this result". These tests run in parallel (`async: true`). They need no process, no database, and no Commanded application.

### Process Manager Tests Are Function Calls Too

```elixir
defmodule Library.LoanProcessTest do
  use ExUnit.Case, async: true

  alias Library.{BookLent, CancelLoan, LoanProcess, LoanRefused, RecordLoan}

  @book_lent %BookLent{book_id: "dune", loan_id: "loan-1", member_id: "ada"}

  test "a new loan asks the member to record it" do
    assert LoanProcess.interested?(@book_lent) == {:start, "loan-1"}

    assert LoanProcess.handle(%LoanProcess{}, @book_lent) == %RecordLoan{
             member_id: "ada",
             loan_id: "loan-1"
           }
  end

  test "a refused loan cancels the loan on the book" do
    process = LoanProcess.apply(%LoanProcess{}, @book_lent)
    refused = %LoanRefused{member_id: "ada", loan_id: "loan-1", reason: "loan_limit"}

    assert LoanProcess.handle(process, refused) == %CancelLoan{book_id: "dune", loan_id: "loan-1"}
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
defmodule Library.LendingTest do
  use Library.AppCase

  import Commanded.Assertions.EventAssertions

  alias Library.{AddBook, App, CatalogEntry, LendBook, LoanCancelled, RegisterMember, Repo}

  test "the catalog shows a new book as soon as the dispatch returns" do
    :ok = App.dispatch(%AddBook{book_id: "dune", title: "Dune"}, consistency: :strong)

    assert %CatalogEntry{status: "available"} = Repo.get!(CatalogEntry, "dune")
  end

  test "a loan over the member limit is cancelled" do
    :ok = App.dispatch(%RegisterMember{member_id: "ada", name: "Ada"})

    for id <- ["dune", "emma", "ulysses", "middlemarch"] do
      :ok = App.dispatch(%AddBook{book_id: id, title: String.capitalize(id)})
      :ok = App.dispatch(%LendBook{book_id: id, loan_id: "loan-of-#{id}", member_id: "ada"})
    end

    assert_receive_event(App, LoanCancelled, fn event ->
      assert event.book_id == "middlemarch"
    end)
  end
end
```

- The first test uses strong consistency, so it reads the read model directly after `dispatch`.
- The second test lends four books to one member. All four `LendBook` commands return `:ok`, because the book does not know the limit. The cancellation of the fourth loan comes later, from the process manager in its own process. Therefore the test waits for the event with `assert_receive_event/3`. This function subscribes to the store, waits a maximum of one second for a `LoanCancelled` event, and runs the assertion on it. The configuration key `assert_receive_event_timeout` changes the time.

## 13. Change the Shape of an Event

In section 9, `BookLent` got a new field, and you deleted the old events. A system with real data cannot do this. The events stay in the store, but the code changes. Commanded has two tools for it:

- **A new field with a fixed default:** add the field to `defstruct` with the default, for example `defstruct [..., copies: 1]`. The old JSON has no key for the field, and the decoder uses the default of the struct.
- **A renamed field or a computed value:** implement the `Commanded.Event.Upcaster` protocol. Commanded calls `upcast/2` for each event that it reads, before an aggregate, a handler, or a process manager gets the event. Your code then needs to know only the newest shape.

In this example, an old version of `BookLent` had a field `borrower_id`, and the new version calls it `member_id`. In a run, the store had an old event with only `borrower_id`. The aggregate, the projector and the process manager all got the `member_id`:

```elixir
defmodule Library.BookLent do
  @derive Jason.Encoder
  defstruct [:book_id, :loan_id, :member_id, :borrower_id]
end

defimpl Commanded.Event.Upcaster, for: Library.BookLent do
  def upcast(%{member_id: nil, borrower_id: borrower_id} = event, _metadata) do
    %{event | member_id: borrower_id, borrower_id: nil}
  end

  def upcast(event, _metadata), do: event
end
```

The struct must keep the old field `borrower_id`. The decoder drops each JSON key that the struct does not define, so without the field the upcaster never sees the old value.

This diagram shows the path of an old event from the store to your code:

![Two columns for the same stored JSON with borrower_id ada. Left, with borrower_id in defstruct: the decoder keeps borrower_id, the upcaster moves it to member_id, and the consumers get member_id ada. Right, without borrower_id in defstruct: the decoder drops borrower_id, the upcaster has no value to move, and the consumers get member_id nil.](images/upcaster-read-path.svg)

Without `:borrower_id` in `defstruct`, the decoded event is `%BookLent{book_id: "dune", loan_id: "L1", member_id: nil}`, and the upcaster has no value to move.

A protocol is the Elixir form of an interface: Elixir selects the implementation from the type of the first argument. `defimpl` implements a protocol for one struct type.

## 14. Commanded Next to Other Frameworks

If you know event sourcing or object-oriented code from another language, these tables give the name of each part in Commanded and in Elixir.

### The Parts of the Library

| Commanded part | Module in the library | What it does | Similar concept |
| --- | --- | --- | --- |
| Command | `LendBook` | Asks for a change | Command |
| Event | `BookLent` | Records a fact | Event |
| Aggregate | `Book`, `Member` | Decides which events a command makes | Aggregate root. In Axon: `@CommandHandler` and `@EventSourcingHandler` methods |
| Router | `Library.Router` | Sends each command to an aggregate | Command bus |
| Commanded application | `Library.App` | Holds the configuration, and starts the processes of Commanded | Framework configuration |
| Process manager | `LoanProcess` | Reacts to events and sends commands | Saga. In Axon: `@Saga` |
| Projector | `CatalogProjector` | Writes a read model | Projection |
| Event handler | `LoanNotifier` | Runs a side effect, such as an email | Subscriber. In Axon: `@EventHandler` |
| Event store | `Library.EventStore` | Keeps the streams in PostgreSQL | Event store |

### Elixir for Object-Oriented Developers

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

### The Design Choices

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
