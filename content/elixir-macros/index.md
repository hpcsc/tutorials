---
title: "The Magic in Elixir Libraries Is Code Generated at Compile Time"
linkTitle: Macros
topics: [Elixir, Metaprogramming]
series: [Elixir from another language]
weight: 3
---
# The Magic in Elixir Libraries Is Code Generated at Compile Time

Phoenix, Ecto, ExUnit and Commanded seem to do magic: one `use` line or a short DSL gives your module functions that you did not write. These functions come from macros. A macro runs when the code compiles, gets code as data, and returns other code. After the compile, the generated functions are ordinary, fixed code that you can inspect.

This tutorial shows each mechanism behind the magic, with a small example that you can run. The mechanisms are macros, `use`, module attributes, DSLs with `@before_compile`, behaviours, protocols with `@derive`, and process names. The last sections show the cost of macros and how to see what a macro wrote.

<!--more-->

The example project is in the `example/` folder beside the Markdown file of this tutorial. A small library, `Toolkit`, has the magic, and the `Lending` modules use it, the same way as an application uses Commanded. Each code block and each output in this tutorial comes from that project, except where the text says otherwise. The project compiles without warnings, and its tests pass with Elixir 1.20.4 and Erlang/OTP 29.

```console
cd example
mix test
```

## Contents

1. [Two Times: Compile Time and Run Time](#1-two-times-compile-time-and-run-time)
2. [Code Is Data: quote and unquote](#2-code-is-data-quote-and-unquote)
3. [A Macro Turns Code Into Other Code](#3-a-macro-turns-code-into-other-code)
4. [use Inserts Code at Its Line](#4-use-inserts-code-at-its-line)
5. [Module Attributes Live Only While the Module Compiles](#5-module-attributes-live-only-while-the-module-compiles)
6. [A DSL Collects Values, Then Writes Functions](#6-a-dsl-collects-values-then-writes-functions)
7. [A Behaviour Lets the Library Call Your Functions](#7-a-behaviour-lets-the-library-call-your-functions)
8. [A Protocol Selects Code From the Type of the Data](#8-a-protocol-selects-code-from-the-type-of-the-data)
9. [A Name Finds a Process](#9-a-name-finds-a-process)
10. [The Cost: Compile-Time Dependencies](#10-the-cost-compile-time-dependencies)
11. [How to See What a Macro Wrote](#11-how-to-see-what-a-macro-wrote)
12. [When to Write Your Own Macro](#12-when-to-write-your-own-macro)
13. [The Mechanisms in One Table](#13-the-mechanisms-in-one-table)

## 1. Two Times: Compile Time and Run Time

Elixir code goes through two separate times. Most of the magic is easy to follow when you know which time each piece of code runs in.

![Five stages from left to right: source code, parser, macro expansion, compiler, and run time. The first four stages are compile time. Macros such as use, route and show run in the macro expansion stage and turn code into other code. Functions such as dispatch and execute run only at run time.](images/compile-time-and-run-time.svg)

1. The parser reads the source text and makes an abstract syntax tree (AST): Elixir data that describes the code.
2. Macro expansion finds each macro call in the AST and runs the macro. The macro gets the AST of its arguments and returns new AST, which takes the place of the call.
3. The compiler turns the expanded AST into BEAM bytecode and writes the `.beam` files into `_build`.
4. At run time, the BEAM loads the `.beam` files and runs functions. No macro runs at this time.

This split gives the rules for the rest of the tutorial:

- **A macro sees code, and a function sees values.** A macro gets `x * 21` as a tree. A function gets `42`.
- **The output of a macro is fixed after the compile.** The program cannot change a generated function while it runs.
- **Much of Elixir itself is macros.** `def`, `defmodule`, `if` and `|>` are macros in `Kernel`. Library macros use the same mechanism as the language.

## 2. Code Is Data: quote and unquote

`quote` returns the AST of a piece of code, without a run of the code. The AST of `1 + 2 * x` is a tree of tuples:

```elixir
quote do: 1 + 2 * x

#=> {:+, [context: Elixir, imports: [{1, Kernel}, {2, Kernel}]],
#=>  [1, {:*, [context: Elixir, imports: [{2, Kernel}]], [2, {:x, [], Elixir}]}]}
```

![On the left, the expression 1 + 2 * x and the call quote do: 1 + 2 * x. On the right, its tree: the root {:+, meta, args} has the children 1 and {:*, meta, args}, which has the children 2 and {:x, meta, Elixir}. Below, unquote puts the value 5 into the tree in place of x.](images/code-as-data.svg)

The tree has three kinds of nodes:

| Node | Form | Example |
| --- | --- | --- |
| A call | `{name, metadata, arguments}` | `{:+, meta, [1, ...]}` |
| A variable | `{name, metadata, context}` | `{:x, [], Elixir}` |
| A literal | the value itself | `1`, `2`, `:ok`, `"text"` |

The metadata holds facts for the compiler, for example the line number and the imports. You can ignore it in most macros.

`unquote` puts a value into the tree, inside a `quote`:

```elixir
x = 5
quote do: 1 + unquote(x)

#=> {:+, [context: Elixir, imports: [{1, Kernel}, {2, Kernel}]], [1, 5]}
```

`quote` and `unquote` work like a template: `quote` writes the fixed part of the code, and `unquote` puts in the parts that change. `Macro.to_string/1` turns an AST back into source text.

## 3. A Macro Turns Code Into Other Code

`Toolkit.Debug.show/1` prints a piece of code and its value, and then returns the value:

```elixir
defmodule Toolkit.Debug do
  defmacro show(expression) do
    code = Macro.to_string(expression)

    quote do
      value = unquote(expression)
      IO.puts(unquote(code) <> " = " <> inspect(value))
      value
    end
  end
end
```

```elixir
require Toolkit.Debug

x = 2
Toolkit.Debug.show(x * 21)

#=> prints: x * 21 = 42
#=> returns: 42
```

- `defmacro` defines a macro. Its argument `expression` is the AST of `x * 21`, not the value `42`.
- `Macro.to_string(expression)` runs when the code compiles, so `code` is the string `"x * 21"`.
- The `quote` block is the code that takes the place of the call. `unquote(expression)` puts the original code back in, and `unquote(code)` puts in the string.
- `require Toolkit.Debug` tells the compiler to compile `Toolkit.Debug` first, so that its macros are available. A macro must exist before the code that calls it compiles.

A function cannot do this. The function `show(x * 21)` gets `42`, and the text `x * 21` is gone before the call. This is the main reason for a macro: it needs the code itself, not the value of the code.

The standard library uses the same idea:

- `dbg/1` prints the code and the value of each step of a pipeline.
- `assert left == right` in ExUnit prints both sides when the test fails, because the macro sees the `==` and its two arguments.

<!-- @d-show -->

### A Variable Inside a Macro Stays Inside It

The macro defines a variable `value`. The caller can also have a variable `value`:

```elixir
value = :mine
Toolkit.Debug.show(1 + 1)

value
#=> :mine
```

The macro did not change the variable of the caller. Elixir marks each variable in a `quote` with the context of the macro, so the two variables do not mix. This rule has the name hygiene. `var!/1` breaks the rule on purpose, but a macro seldom needs it.

<!-- @w-hygiene -->

## 4. use Inserts Code at Its Line

`use Toolkit.Router` is a macro call. Elixir rewrites the line into a `require` and a call of the `__using__/1` macro of the library. Then the code that `__using__/1` returns takes the place of the line:

![Three columns. Left, the Lending.Router module that you write, with the use line marked. Middle, step 1: Elixir rewrites use as require Toolkit.Router and a call of Toolkit.Router.__using__([]). Step 2: the macro returns three lines: an import of route/2, the registration of the routes attribute, and the before_compile hook. Right, the module after the expansion, with these three lines in place of the use line.](images/use-expansion.svg)

You can see each step with `Macro.expand_once/2`:

```elixir
quote(do: use(Toolkit.Router))
|> Macro.expand_once(__ENV__)
|> Macro.to_string()

#=> require Toolkit.Router
#=> Toolkit.Router.__using__([])
```

```elixir
quote(do: Toolkit.Router.__using__([]))
|> Macro.expand_once(__ENV__)
|> Macro.to_string()

#=> import Toolkit.Router, only: [route: 2]
#=> Module.register_attribute(__MODULE__, :routes, accumulate: true)
#=> @before_compile Toolkit.Router
```

<!-- @d-use -->

### use Can Add Functions With Defaults

`Toolkit.Aggregate` uses `__using__/1` to add a behaviour and a default function to each aggregate:

```elixir
defmodule Toolkit.Aggregate do
  @callback init() :: struct()
  @callback execute(state :: struct(), command :: struct()) :: struct() | {:error, atom()}
  @callback apply(state :: struct(), event :: struct()) :: struct()

  defmacro __using__(_opts) do
    quote do
      @behaviour Toolkit.Aggregate

      @impl Toolkit.Aggregate
      def init, do: struct(__MODULE__)

      defoverridable init: 0
    end
  end
end
```

```elixir
defmodule Lending.Book do
  use Toolkit.Aggregate

  alias Lending.{BookLent, BookReturned, LendBook, ReturnBook}

  defstruct [:book_id, :loan_id]

  @impl Toolkit.Aggregate
  def execute(%__MODULE__{loan_id: nil}, %LendBook{} = command) do
    %BookLent{book_id: command.book_id, loan_id: command.loan_id}
  end

  def execute(%__MODULE__{}, %LendBook{}), do: {:error, :book_already_lent}

  def execute(%__MODULE__{loan_id: nil}, %ReturnBook{}), do: {:error, :book_not_lent}

  def execute(%__MODULE__{} = book, %ReturnBook{}) do
    %BookReturned{book_id: book.book_id, loan_id: book.loan_id}
  end

  @impl Toolkit.Aggregate
  def apply(%__MODULE__{} = book, %BookLent{} = event) do
    %{book | book_id: event.book_id, loan_id: event.loan_id}
  end

  def apply(%__MODULE__{} = book, %BookReturned{}), do: %{book | loan_id: nil}
end
```

`Lending.Book.init()` returns `%Lending.Book{book_id: nil, loan_id: nil}`, but `Lending.Book` does not define `init/0`. The function came from the `use` line. `defoverridable init: 0` lets `Lending.Book` define its own `init/0` in place of the default.

### The Order of the Module Body Is Important

If `__using__/1` defines `def init, do: %__MODULE__{}`, the compile fails:

```text
error: Lending.Book.__struct__/1 is undefined, cannot expand struct Lending.Book.
```

The generated code goes in at the line of `use`, and `defstruct` comes after that line. `%__MODULE__{}` needs the struct when the code compiles, and the struct does not exist yet at that point. `struct(__MODULE__)` builds the struct when the program runs, after the whole module compiled. Commanded makes the first state of an aggregate in the same way.

<!-- @w-order -->

<details class="deep">
<summary><strong>Deep dive: syntax that calls a function by its name.</strong> Struct literals, sigils, <code>raise</code>, interpolation, the access syntax and <code>for</code> call functions with fixed names.</summary>

### Syntax That Calls a Function by Its Name

The struct error shows a second kind of hidden call. Some syntax calls a function with a fixed name in another module:

| You write | Elixir calls | When |
| --- | --- | --- |
| `%Lending.Book{}` | `Lending.Book.__struct__/1` | when the code compiles |
| `~D[2026-12-04]` | the macro `sigil_D/2` | when the code compiles |
| `import Toolkit.Router` | `Toolkit.Router.__info__/1`, to list what to import | when the code compiles |
| `raise LoanError, loan_id: "L1"` | `LoanError.exception/1`, and `LoanError.message/1` for the text | when the program runs |
| `"#{event}"` | `String.Chars.to_string/1`, a protocol | when the program runs |
| `event[:loan_id]` | `Access.fetch/2`, which calls `fetch/2` of the struct module | when the program runs |
| `for x <- items` | the `Enumerable` protocol, and `Collectable` for `into:` | when the program runs |

When the called function does not exist, the error names it. These outputs come from a script that ran against the example project:

```elixir
~D[2026-12-04]
#=> expands to %Date{calendar: Calendar.ISO, year: 2026, month: 12, day: 4}

~D[2026-13-01]
#=> the compile fails: ** (ArgumentError) cannot parse "2026-13-01" as Date for Calendar.ISO, reason: :invalid_date

event = %Lending.BookLent{book_id: "b1", loan_id: "L1"}

"#{event}"
#=> ** (Protocol.UndefinedError) protocol String.Chars not implemented for Lending.BookLent (a struct). ...

event[:loan_id]
#=> ** (UndefinedFunctionError) function Lending.BookLent.fetch/2 is undefined
#=>    (Lending.BookLent does not implement the Access behaviour ...
```

A sigil `~x` calls the macro or function `sigil_x/2` in scope, so `~p` in Phoenix calls `sigil_p/2` and `~H` calls `sigil_H/2`. `defstruct` defines `__struct__/0` and `__struct__/1`, and `defexception` defines `exception/1`.

</details>

### use in Libraries You Know

| Line | What `__using__/1` adds |
| --- | --- |
| `use GenServer` | `child_spec/1`, and default callbacks that you can override |
| `use ExUnit.Case` | the `test` and `describe` macros, and the setup of the test module |
| `use Ecto.Schema` | the `schema` and `field` macros |
| `use Commanded.Application` | `dispatch/2`, the `router` macro, and `start_link/1` for its supervision tree |
| `use LibraryWeb, :live_view` | the code in a function of your own `lib/library_web.ex`, so you can read it |

## 5. Module Attributes Live Only While the Module Compiles

`@name value` looks like a variable or a field, but it is a macro call. A module attribute holds a value while the module compiles, and most attributes are gone after the compile. The DSL in section 6, the hooks such as `@before_compile`, `@derive` in section 8, and the compile-time dependency in section 10 all use this mechanism.

<!-- @d-attr -->

### `@` Is a Macro

The parser reads `@max_loans 3` as a call of `@` with the argument `max_loans(3)`:

```elixir
quote do: @max_loans 3

#=> {:@, [context: Elixir, imports: [{1, Kernel}]], [{:max_loans, [context: Elixir], [3]}]}
```

The macro `Kernel.@/1` expands in two different ways. These expansions come from a script that compiled a copy of `Lending.Limits`, where the write was on line 6:

| Where | You write | It expands to |
| --- | --- | --- |
| The module body | `@max_loans 3` | `Module.__put_attribute__(__MODULE__, :max_loans, 3, 6, [])` |
| A function body | `@max_loans` | `3`, the value itself |

In the module body, a read such as `IO.inspect(@max_loans)` expands to a call of `Module.__get_attribute__/4`, which reads the current value.

### A Function Gets the Value at Its Own Line

```elixir
defmodule Lending.Limits do
  @moduledoc "The loan limits of the library."

  Module.register_attribute(__MODULE__, :policy_version, persist: true)
  @policy_version 2

  @max_loans 3
  def member_max_loans, do: @max_loans

  @max_loans 5
  def staff_max_loans, do: @max_loans
end
```

```elixir
Lending.Limits.member_max_loans()
#=> 3

Lending.Limits.staff_max_loans()
#=> 5
```

The `@` in `member_max_loans/0` reads the attribute when that function compiles, and the value `3` takes its place. The later `@max_loans 5` does not change a function that compiled before it. A function call cannot do this, because the attribute no longer exists when the program runs. Therefore an attribute works as a compile-time constant, and each function that reads a large attribute gets its own copy of the value.

<details class="deep">
<summary><strong>Deep dive: where the values live while the module compiles.</strong> The ETS tables of the compiler, row by row, while <code>Lending.Limits</code> compiles.</summary>

### Where the Values Live While the Module Compiles

![Six steps while Lending.Limits compiles. @policy_version 2 and @max_loans 3 add rows to an ETS table. member_max_loans reads the row and gets the literal 3, and the row is marked as used. @max_loans 5 replaces the row, and staff_max_loans gets the literal 5. At the end, the compiler runs the hooks, writes the .beam file and deletes the tables. The compiled module has the two functions that return 3 and 5, policy_version 2 in the Attr chunk, and the moduledoc in the Docs chunk. It has no max_loans attribute.](images/attribute-lifetime.svg)

In Elixir 1.20, the process that compiles a module keeps the attributes in two ETS tables: a `set` table and a `duplicate_bag` table. This is an internal detail: the function that finds the tables, `:elixir_module.data_tables/1`, is not a public API. A script that compiled `lib/lending/limits.ex` with inspection code at the end of the lines showed these rows:

| After line | Rows of the `set` table |
| --- | --- |
| 5, `@policy_version 2` | `{:policy_version, 2, 5, []}` |
| 7, `@max_loans 3` | `{:policy_version, 2, 5, []}`, `{:max_loans, 3, 7, []}` |
| 8, `def member_max_loans` | `{:policy_version, 2, 5, []}`, `{:max_loans, 3, :used, []}` |
| 10, `@max_loans 5` | `{:policy_version, 2, 5, []}`, `{:max_loans, 5, 10, []}` |
| 11, `def staff_max_loans` | `{:policy_version, 2, 5, []}`, `{:max_loans, 5, :used, []}` |

- The third element is the line of the write, until code reads the value. Then it becomes `:used`. This is how the compiler finds an attribute that no code read, and warns `module attribute @max_loans was set but never used`.
- An attribute registered with `accumulate: true` has a marker row, `{:routes, [], :accumulate, []}`. Its values go into the bag table: `{{:accumulate, :routes}, {:LendBook, :Book}}` and `{{:accumulate, :routes}, {:ReturnBook, :Book}}`. These rows are the `@routes` of section 6.

After the compile, Elixir deletes both tables. A read then fails:

```elixir
Module.get_attribute(Lending.Limits, :max_loans)
#=> ** (ArgumentError) could not call Module.get_attribute/2 because the module Lending.Limits is already compiled.
#=>    Use the Module.__info__/1 callback or Code.fetch_docs/1 instead
```

<!-- @w-attr -->

</details>

### What Stays After the Compile

| What | Where it goes | How to read it |
| --- | --- | --- |
| An attribute registered with `persist: true`, and `@vsn` | The `Attr` chunk of the `.beam` file | `Lending.Limits.__info__(:attributes)` includes `policy_version: [2]` |
| `@moduledoc` and `@doc` | The `Docs` chunk | `Code.fetch_docs(Lending.Limits)` gives the moduledoc `%{"en" => "The loan limits of the library."}` |
| A value that a function body reads | The compiled code of the function, as a literal | `Lending.Limits.member_max_loans()` returns `3` |

`max_loans` is not in `__info__(:attributes)`: only its two literals stay. Because the value goes into the code as a literal, it must be a value that can be a literal. A script that ran against the example tried an ETS reference:

```elixir
defmodule Esc do
  @table :ets.new(:t, [])
  def table, do: @table
end

#=> ** (ArgumentError) cannot inject attribute @table into function/macro because cannot escape #Reference<...>.
#=>    The supported values are: lists, tuples, maps, atoms, numbers, bitstrings, PIDs and remote functions in the format &Mod.fun/arity
```

### Reserved Attributes Call Hooks

`@before_compile Toolkit.Router` only stores the module name in an attribute with a reserved name. The compiler reads that attribute at a fixed time and calls the hook. A script against Elixir 1.20 checked each hook in this table:

| You write | The compiler calls | When |
| --- | --- | --- |
| `@before_compile Mod` | `Mod.__before_compile__(env)`, a macro | After the last line of the module body. The returned code goes into the module |
| `@after_compile Mod` | `Mod.__after_compile__(env, bytecode)` | After the module compiles. `use Oban.Worker` registers this hook |
| `@after_verify Mod` | `Mod.__after_verify__(module)` | After Elixir verifies the module against the other compiled modules |
| `@on_definition Mod` | `Mod.__on_definition__(env, kind, name, args, guards, body)` | For each `def`, `defp` and `defmacro`. `defstruct` gave the calls for `__struct__/0` and `__struct__/1` |
| `@on_load :fun` | `fun/0` of the same module | When the BEAM loads the module |
| `@derive Proto` | `Proto.__deriving__(module, opts)`, a macro in the protocol | When the struct compiles. The old form, `__deriving__/3` in the `Any` implementation, still works |
| `@behaviour Mod` | `Mod.behaviour_info(:callbacks)` | When the module compiles, to check the callbacks |

Other reserved names give the compiler information without a hook: `@moduledoc`, `@doc`, `@deprecated`, `@impl`, `@callback`, `@spec`, `@type`, `@enforce_keys`, `@compile`, `@dialyzer`, `@external_resource` and `@vsn`. All other names are yours.

## 6. A DSL Collects Values, Then Writes Functions

A DSL such as the router of Commanded, the router of Phoenix or the schema of Ecto uses one pattern. Each declaration line adds a value to a module attribute. At the end of the module, a hook reads all the values and writes the functions. `Toolkit.Router` is a small DSL with this pattern:

```elixir
defmodule Toolkit.Router do
  defmacro __using__(_opts) do
    quote do
      import Toolkit.Router, only: [route: 2]
      Module.register_attribute(__MODULE__, :routes, accumulate: true)
      @before_compile Toolkit.Router
    end
  end

  defmacro route(command, to: aggregate) do
    quote do
      @routes {unquote(command), unquote(aggregate)}
    end
  end

  defmacro __before_compile__(env) do
    routes = env.module |> Module.get_attribute(:routes) |> Enum.reverse()
    commands = Enum.map(routes, fn {command, _aggregate} -> command end)

    case commands -- Enum.uniq(commands) do
      [] -> :ok
      [command | _] -> raise ArgumentError, "#{inspect(command)} has more than one route"
    end

    clauses =
      for {command, aggregate} <- routes do
        quote do
          def dispatch(%unquote(command){} = command, state) do
            unquote(aggregate).execute(state, command)
          end
        end
      end

    quote do
      def __routes__, do: unquote(routes)

      unquote_splicing(clauses)

      def dispatch(_command, _state), do: {:error, :unregistered_command}
    end
  end
end
```

```elixir
defmodule Lending.Router do
  use Toolkit.Router

  alias Lending.{Book, LendBook, ReturnBook}

  route LendBook, to: Book
  route ReturnBook, to: Book
end
```

### What Happens When Lending.Router Compiles

When Elixir compiles `Lending.Router`, it runs the module body from top to bottom:

![Elixir runs the module body from top to bottom when it compiles. use Toolkit.Router registers the routes attribute and the before_compile hook. Each route line adds a tuple to the attribute. At the end of the module, __before_compile__ reads the attribute and writes __routes__/0 and one dispatch/2 clause for each route, plus a clause for an unknown command.](images/dsl-collect-then-write.svg)

- `Module.register_attribute(__MODULE__, :routes, accumulate: true)` makes `@routes` a list. Each `@routes value` adds to the list and does not replace it. The newest value comes first, so `__before_compile__/1` reverses the list. Section 5 shows the rows that hold these values while the module compiles.
- `route LendBook, to: Book` expands to `@routes {LendBook, Book}`. A `route` line writes no function.
- `@before_compile Toolkit.Router` tells Elixir to call `Toolkit.Router.__before_compile__/1` after the last line of the module body. At that time, `@routes` holds all the routes.
- `unquote_splicing(clauses)` puts each element of the list `clauses` into the block, one `def` after the other.

<!-- @w-dsl -->

### The Compiled Router

The compiled module has the functions that the hook wrote, and the code works like hand-written code:

```elixir
Lending.Router.__info__(:functions)
#=> [__routes__: 0, dispatch: 2]

Lending.Router.__routes__()
#=> [{Lending.LendBook, Lending.Book}, {Lending.ReturnBook, Lending.Book}]

Lending.Router.dispatch(%Lending.LendBook{book_id: "b1", loan_id: "L1"}, Lending.Book.init())
#=> %Lending.BookLent{book_id: "b1", loan_id: "L1"}

Lending.Router.dispatch(%URI{}, Lending.Book.init())
#=> {:error, :unregistered_command}
```

### A DSL Can Refuse Bad Code When It Compiles

The hook checks the routes before it writes the functions. A module with two routes for the same command does not compile:

```elixir
defmodule Duplicate.Router do
  use Toolkit.Router

  route Lending.LendBook, to: Lending.Book
  route Lending.LendBook, to: Lending.Book
end

#=> ** (ArgumentError) Lending.LendBook has more than one route
```

This code is in a test of the example project. The error stops the compile, so the program never starts with a wrong router. Commanded refuses a second router for the same command in the same way.

The router of Commanded has this shape too, with more options for each route. The [Commanded tutorial](../commanded/index.md#what-libraryappdispatch2-calls) shows what its macros write.

## 7. A Behaviour Lets the Library Call Your Functions

A behaviour is a list of functions that a module must define. The library calls these functions, and your module defines them. A behaviour is not a macro, but it is the second half of most magic: the generated code calls functions that you wrote.

![Top: the behaviour Toolkit.Aggregate with three callbacks: init/0, execute/2 and apply/2. Bottom left: the generated Lending.Router.dispatch/2, which calls Book.execute(state, command) when the program runs. Bottom right: Lending.Book, which gets @behaviour and a default init/0 from use, and defines execute/2 and apply/2 with @impl. A dashed arrow shows that the compiler checks each callback and gives a warning for a missing one.](images/behaviour-contract.svg)

- `@callback` in `Toolkit.Aggregate` declares a function, its arity and its types.
- `@behaviour Toolkit.Aggregate` in `Lending.Book` tells the compiler to check the module against the callbacks. Here the line comes from `use Toolkit.Aggregate`.
- `@impl Toolkit.Aggregate` marks a function as a callback. The compiler warns if a function with `@impl` is not a callback, so a typo in a name does not go unnoticed.

The check happens when the code compiles. A module without `apply/2` compiles, but with a warning:

```text
warning: function apply/2 required by behaviour Toolkit.Aggregate is not implemented (in module Half.Book)
```

The call happens when the program runs: the generated `dispatch/2` calls `Lending.Book.execute/2`. `GenServer` works the same way. `GenServer` owns the loop of the process, and it calls your `init/1`, `handle_call/3` and `handle_info/2`. `execute/2` and `apply/2` of a Commanded aggregate are callbacks in the same sense.

## 8. A Protocol Selects Code From the Type of the Data

A protocol is a function whose implementation depends on the type of its first argument. `Toolkit.Describe` describes an event:

```elixir
defprotocol Toolkit.Describe do
  def describe(event)
end
```

```elixir
defimpl Toolkit.Describe, for: Lending.BookLent do
  def describe(event), do: "book #{event.book_id} is lent with loan #{event.loan_id}"
end
```

```elixir
defimpl Toolkit.Describe, for: Any do
  def describe(event), do: inspect(event)
end
```

```elixir
defmodule Lending.BookReturned do
  @derive Toolkit.Describe
  defstruct [:book_id, :loan_id]
end
```

![A call of Toolkit.Describe.describe(event) goes to a dispatch table. For Lending.BookLent it uses the defimpl for BookLent and returns book b1 is lent with loan L1. For Lending.BookReturned it uses the module that @derive made, which calls the Any implementation and returns the inspected struct. For any other struct, such as Lending.LendBook, there is no implementation, and the call raises Protocol.UndefinedError when the program runs.](images/protocol-dispatch.svg)

```elixir
Toolkit.Describe.describe(%Lending.BookLent{book_id: "b1", loan_id: "L1"})
#=> "book b1 is lent with loan L1"

Toolkit.Describe.describe(%Lending.BookReturned{book_id: "b1", loan_id: "L1"})
#=> "%Lending.BookReturned{book_id: \"b1\", loan_id: \"L1\"}"

Toolkit.Describe.describe(%Lending.LendBook{})
#=> ** (Protocol.UndefinedError) protocol Toolkit.Describe not implemented for Lending.LendBook (a struct).
#=>    This protocol is implemented for: Lending.BookLent, Lending.BookReturned
```

- `defimpl ... for: Lending.BookLent` is the implementation for one struct type.
- `@derive Toolkit.Describe` asks the protocol for an implementation when `Lending.BookReturned` compiles. Here the protocol has no special code for this, so Elixir makes an implementation for the struct that calls the implementation for `Any`.
- A struct without an implementation raises `Protocol.UndefinedError` when the program runs, not when it compiles.
- When the project compiles, Mix builds one dispatch table for each protocol. This step has the name consolidation. `Protocol.consolidated?(Toolkit.Describe)` returns `true` in the example. The deep dive below shows what the table is.

`@derive Jason.Encoder` on a Commanded event is the same mechanism: `Jason.Encoder` is a protocol, and the derive writes an encoder for the struct when the event module compiles.

<!-- @w-protocol -->

<details class="deep">
<summary><strong>Deep dive: how the call finds the implementation.</strong> The modules that Elixir makes, the generated code of <code>impl_for/1</code>, and consolidation.</summary>

### How the Call Finds the Implementation

`Toolkit.Describe.describe(event)` looks like a special call, but it is an ordinary function call. The protocol, each `defimpl` and each `@derive` become ordinary modules. Mix then writes the dispatch table into the protocol module as function clauses. The diagram shows the whole path, and the next subsections explain each part. A script that ran against the example project printed the outputs in these subsections.

![Top band, when the project compiles. defprotocol Toolkit.Describe makes the module Toolkit.Describe with describe/1, impl_for/1 and impl_for!/1. defimpl for Lending.BookLent makes the module Toolkit.Describe.Lending.BookLent. defimpl for Any makes Toolkit.Describe.Any. @derive in Lending.BookReturned makes Toolkit.Describe.Lending.BookReturned, whose describe/1 calls the Any implementation. Mix then compiles Toolkit.Describe again, with one clause of struct_impl_for/1 for each struct: Lending.BookLent returns Toolkit.Describe.Lending.BookLent, Lending.BookReturned returns Toolkit.Describe.Lending.BookReturned, and any other struct returns nil. Any gets no clause. Bottom band, when the program runs. Step 1: the call Toolkit.Describe.describe(event) with a Lending.BookLent struct. Step 2: impl_for!/1 calls impl_for/1, the struct clause calls struct_impl_for(Lending.BookLent), and it returns Toolkit.Describe.Lending.BookLent. Step 3: describe/1 of that module returns book b1 is lent with loan L1. For Lending.LendBook the last clause returns nil, and impl_for!/1 raises Protocol.UndefinedError.](images/protocol-impl-for.svg)

### The Protocol and Each defimpl Are Modules

`defprotocol` makes an ordinary module. `describe/1` is a public function in it, together with three functions that find the implementation:

```elixir
Toolkit.Describe.__info__(:functions)
#=> [__protocol__: 1, describe: 1, impl_for: 1, impl_for!: 1]
```

Each `defimpl` makes one more module. Its name is the name of the protocol, then the name of the type. The module declares `@behaviour Toolkit.Describe`, so a protocol is also a behaviour, and the compiler checks each implementation as in section 7.

| You write | Elixir makes the module |
| --- | --- |
| `defimpl` for `Lending.BookLent` | `Toolkit.Describe.Lending.BookLent` |
| `defimpl` for `Any` | `Toolkit.Describe.Any` |
| `@derive` in `Lending.BookReturned` | `Toolkit.Describe.Lending.BookReturned` |

In the module that `@derive` makes, `describe/1` has no code of its own. It calls `Toolkit.Describe.Any.describe/1`. The deep dive on `@derive` at the end of this section shows how `@derive` makes this module.

### impl_for/1 Selects the Module

This is the code of `Toolkit.Describe` after `mix compile`. The script read it from the `.beam` file, and the code here is translated from Erlang into Elixir:

```elixir
def describe(event), do: impl_for!(event).describe(event)

def impl_for!(event) do
  impl_for(event) || raise Protocol.UndefinedError, protocol: Toolkit.Describe, value: event
end

def impl_for(%{__struct__: struct}) when is_atom(struct), do: struct_impl_for(struct)
def impl_for(_), do: nil

defp struct_impl_for(Lending.BookLent), do: Toolkit.Describe.Lending.BookLent
defp struct_impl_for(Lending.BookReturned), do: Toolkit.Describe.Lending.BookReturned
defp struct_impl_for(_), do: nil
```

`describe/1` has one line. It gets a module name from `impl_for!/1`, then calls `describe/1` in that module. A behaviour uses the same call, `module.function(args)`, but there your code gives the module name. In a protocol, `impl_for/1` gets the module name from the data.

`impl_for/1` tries its clauses in this order:

1. **A struct.** The argument is a map with an atom in `__struct__`. `struct_impl_for/1` returns the module for that struct, or `nil`.
2. **A built-in type.** A guard selects the type, for example `is_map/1` for `Map`. There are 11 types: `Tuple`, `Atom`, `List`, `Map`, `BitString`, `Integer`, `Float`, `Function`, `PID`, `Port` and `Reference`. `Toolkit.Describe` has no clause of this kind, because it has no implementation for a built-in type.
3. **Any other value.** `impl_for/1` returns `nil`, and `impl_for!/1` raises `Protocol.UndefinedError`.

```elixir
Toolkit.Describe.impl_for(%Lending.BookLent{})
#=> Toolkit.Describe.Lending.BookLent

Toolkit.Describe.impl_for(%Lending.LendBook{})
#=> nil

Toolkit.Describe.impl_for("text")
#=> nil
```

A struct is a map, but a struct without an implementation does not use an implementation for `Map`. Clause 1 matches each struct first, and it returns `nil`. `Toolkit.Describe.Any` gets no clause either: `@derive` uses it only through the module that it makes for the struct. When a protocol sets `@fallback_to_any true`, the last clauses of `impl_for/1` and `struct_impl_for/1` return the `Any` module in place of `nil`.

### Consolidation Writes the Clauses

The clauses of `impl_for/1` and `struct_impl_for/1` are the dispatch table. Elixir writes them in two forms. Each form is a file `Elixir.Toolkit.Describe.beam` under `_build/dev/lib/macros_example/`: the form that is not consolidated is in `ebin/`, and the consolidated form is in `consolidated/`.

| Form | How a clause gets the module |
| --- | --- |
| Not consolidated | It builds the name `Toolkit.Describe.<type>` and asks `Code.ensure_compiled/1` whether that module exists. This happens on each call. There is a clause for each of the 11 built-in types, also for a type with no implementation. |
| Consolidated | It returns the module name as a constant. There are clauses only for the types that have an implementation. |

This is `struct_impl_for/1` in the form that is not consolidated, translated from Erlang:

```elixir
defp struct_impl_for(struct) do
  case Code.ensure_compiled(Protocol.__concat__(Toolkit.Describe, struct)) do
    {:module, module} -> module
    {:error, _} -> nil
  end
end
```

The protocol and the `defimpl` do not refer to each other. The module name is the only link: `defimpl` gives the module the name `Toolkit.Describe.Lending.BookLent`, and the lookup builds the same name.

`defprotocol` compiles before the implementations, so it can only write a lookup by name. At the end of `mix compile`, Mix reads the compiled modules and finds the implementations of each protocol. Then it compiles the protocol module again, with a constant clause for each implementation, and puts the result in the `consolidated/` folder. Mix loads the module from that folder in place of the module in `ebin/`:

```elixir
:code.which(Toolkit.Describe)
#=> ~c".../_build/dev/lib/macros_example/consolidated/Elixir.Toolkit.Describe.beam"

Toolkit.Describe.__protocol__(:impls)
#=> {:consolidated, [Lending.BookLent, Lending.BookReturned]}
```

Consolidation fixes the list of implementations when the project compiles. A script that runs a `defimpl` after the compile gets a warning, and `impl_for/1` does not change:

```text
warning: the Toolkit.Describe protocol has already been consolidated, an implementation for Lending.LendBook has no effect. If you want to implement protocols after compilation or during tests, check the "Consolidation" section in the Protocol module documentation
```

```elixir
Toolkit.Describe.impl_for(%Lending.LendBook{})
#=> nil
```

</details>

<details class="deep">
<summary><strong>Deep dive: how @derive makes the module.</strong> The four paths of <code>Protocol.derive/4</code>, with <code>JSON.Encoder</code> and <code>Toolkit.Describe</code>.</summary>

### How @derive Makes the Module

`@derive` is a plain module attribute. The macro `defstruct` reads it and calls `Protocol.__derive__/3`, once for each protocol in the list. This is why `@derive` must come before `defstruct`: as section 5 shows, a line reads an attribute only at its own position. A `@derive` after `defstruct` makes no module, and Elixir warns `module attribute @derive was set after defstruct, all @derive calls must come before defstruct`.

For each protocol, `Protocol.derive/4` in the Elixir source selects one of four paths. A script compiled this struct against the example project, to show two of the paths:

```elixir
defmodule Lending.Loan do
  @derive [Toolkit.Describe, {JSON.Encoder, only: [:loan_id, :book_id]}]
  defstruct [:loan_id, :book_id, :member_phone]
end
```

![The module Lending.Loan has @derive [Toolkit.Describe, {JSON.Encoder, only: [:loan_id, :book_id]}] and defstruct [:loan_id, :book_id, :member_phone]. Step 1: @derive stores the list in a module attribute. Step 2: defstruct reads @derive and calls Protocol.__derive__/3 once for each protocol in the list. Step 3: Protocol.derive/4 checks each protocol in this order. First, does the protocol define the macro __deriving__/2? If yes, it calls the macro, and the macro returns code for this struct. JSON.Encoder takes this path and gets JSON.Encoder.Lending.Loan, with encode/2 that matches the fields loan_id and book_id. If no, does the Any implementation define __deriving__/3? If yes, it calls this old form, which Elixir plans to deprecate. If no, does an Any implementation exist? If yes, Module.create/3 makes a module whose functions call the Any implementation. Toolkit.Describe takes this path and gets Toolkit.Describe.Lending.Loan, whose describe/1 calls Toolkit.Describe.Any.describe/1. If no, it raises ArgumentError.](images/derive-paths.svg)

`JSON.Encoder`, from the standard library, defines the macro `__deriving__/2`. The macro reads the fields of the struct when the code compiles, applies `only:`, and returns a `defimpl` for `Lending.Loan`. This is the generated `encode/2`, translated from Erlang into Elixir:

```elixir
def encode(%{loan_id: loan_id, book_id: book_id}, encoder) do
  [~s({"loan_id":), encoder.(loan_id, encoder), ~s(,"book_id":), encoder.(book_id, encoder), ?}]
end
```

The JSON keys are constants in the code, and `member_phone` is not in it. `JSON.encode!/1` returned `{"loan_id":"L1","book_id":"b1"}`.

`Toolkit.Describe` has no `__deriving__/2`, and `Toolkit.Describe.Any` has no `__deriving__/3`. Therefore Elixir takes the third path: `Module.create/3` makes `Toolkit.Describe.Lending.Loan`, and its `describe/1` only calls `Toolkit.Describe.Any.describe/1`. So `__deriving__/2` writes new code that fits each struct, and the `Any` path gives each derived struct a call of the same code.

For a struct that a library owns, call the macro `Protocol.derive/3` outside all modules, for example `Protocol.derive(JSON.Encoder, SomeLibrary.Struct, only: [:id])`. It takes the same paths. Like a late `defimpl`, it has no effect after Mix consolidates the protocol.

</details>

## 9. A Name Finds a Process

Some magic happens at run time: a call reaches a process that the caller never started and never got a pid for. The caller uses a name, and a registry finds the pid.

```elixir
{:ok, _} = Registry.start_link(keys: :unique, name: Lending.Registry)

name = {:via, Registry, {Lending.Registry, "book-b1"}}
{:ok, pid} = Agent.start_link(fn -> Lending.Book.init() end, name: name)

Agent.get(name, & &1)
#=> %Lending.Book{book_id: nil, loan_id: nil}

Registry.lookup(Lending.Registry, "book-b1") == [{pid, nil}]
#=> true
```

![Your code calls Agent.get with the name {:via, Registry, {Lending.Registry, book-b1}}. Step 1: the call looks up book-b1 in the registry Lending.Registry, which maps book-b1 and book-b2 to two process ids. Step 2: the call sends the message to the process for book-b1. Step 3: the process replies with its state.](images/process-names.svg)

- `{:via, Registry, {Lending.Registry, "book-b1"}}` tells the call to ask `Lending.Registry` for the pid of the key `"book-b1"`.
- The registry removes the key when the process stops. The next lookup finds no process, and the caller can start a new one.
- `name: __MODULE__` in a `GenServer` is the simplest form: the module name is the name of one process.

`Library.App.dispatch/2` in Commanded finds an aggregate process in this way. The name of the process for the book `"b4"` is `{Library.App, Library.Lending.Book, "book-b4"}`.

<!-- @w-registry -->

## 10. The Cost: Compile-Time Dependencies

A macro runs when the code compiles, so the module that calls it depends on the macro module when it compiles. Some macros also make your module depend on other modules of your own. `mix xref` shows these dependencies:

```console
mix xref graph --label compile
```

```text
lib/lending/book.ex
└── lib/toolkit/aggregate.ex (compile)
lib/lending/book_returned.ex
└── lib/toolkit/describe_any.ex (compile)
lib/lending/router.ex
├── lib/lending/book.ex (compile)
├── lib/lending/lend_book.ex (compile)
├── lib/lending/return_book.ex (compile)
└── lib/toolkit/router.ex (compile)
```

### Why router.ex Depends on book.ex

`lib/lending/router.ex` depends on `lib/lending/book.ex` when it compiles. `mix xref trace` shows why:

```console
mix xref trace lib/lending/router.ex
```

```text
@routes:6: alias Lending.Book (compile)
@routes:7: alias Lending.Book (compile)
```

The `route` macro stores the module name `Lending.Book` in a module attribute. The value of an attribute exists only while the module compiles (section 5), so a module name in an attribute is a compile-time dependency. Therefore a change in `book.ex`, even in a function body, makes Mix compile `router.ex` again:

```text
Compiled lib/lending/router.ex
Compiled lib/lending/book.ex
```

In a large project, a few edges of this kind make one small change compile many files.

### Macro.expand_literals/2 Removes the Edge

![Two panels. Left: Lending.Router depends at compile time on Toolkit.Router, on the command structs, and on Lending.Book, because @routes holds the module name Lending.Book. A change in book.ex therefore compiles router.ex again. Right: with Macro.expand_literals/2, the dependency on Lending.Book is a run-time dependency, and a change in book.ex compiles only book.ex.](images/compile-time-dependencies.svg)

`Macro.expand_literals/2` fixes this edge. It tells the compiler that the module name is used only when a function runs. This change is not in the example project, but it ran against the example:

```elixir
defmacro route(command, to: aggregate) do
  aggregate = Macro.expand_literals(aggregate, %{__CALLER__ | function: {:dispatch, 2}})

  quote do
    @routes {unquote(command), unquote(aggregate)}
  end
end
```

With this change, `mix xref graph --label compile` shows no edge from `router.ex` to `book.ex`, and a change in `book.ex` compiles only `book.ex`. The command structs stay compile-time dependencies, because the pattern `%LendBook{}` in the generated `dispatch/2` needs the struct when the code compiles.

<!-- @w-deps -->

## 11. How to See What a Macro Wrote

Each piece of magic leaves a trace that you can inspect:

| Question | Tool | Example |
| --- | --- | --- |
| What does this macro call expand to? | `Macro.expand_once/2` and `Macro.to_string/1` | `quote(do: use(Toolkit.Router)) \|> Macro.expand_once(__ENV__) \|> Macro.to_string()` |
| What is the AST of this code? | `quote/2` | `quote do: 1 + 2 * x` |
| Which functions does the module have? | `__info__/1`, or `exports/1` in IEx | `Lending.Router.__info__(:functions)` |
| Which attributes stay after the compile? | `__info__(:attributes)` | `Lending.Limits.__info__(:attributes)` |
| What does the documentation say? | `Code.fetch_docs/1` | `Code.fetch_docs(Lending.Limits)` |
| What does `use` add? | the source of `__using__/1` | `deps/commanded/lib/application.ex` |
| Which implementation does a protocol use? | `impl_for/1` of the protocol | `Toolkit.Describe.impl_for(%Lending.LendBook{})` returns `nil` |
| Why does this file compile again? | `mix xref trace` and `mix xref graph` | `mix xref trace lib/lending/router.ex` |
| Which process has this name? | `Registry.lookup/2` | `Registry.lookup(Lending.Registry, "book-b1")` |

`Macro.expand_once/2` expands one level only. Call it again on the result to follow the next macro, as section 4 did for `use`.

## 12. When to Write Your Own Macro

The Elixir guide to macros says: "Macros should only be used as a last resort. Remember that explicit is better than implicit." Most application code needs no macro. Write a function first, and write a macro only when a function cannot do the job:

- **The input is code, not a value.** `show/1`, `assert` and `dbg/1` need the text or the structure of the expression.
- **The work must happen when the code compiles.** A DSL that writes functions, or a check that stops the compile of a wrong module.
- **The caller needs a new control structure.** `if` and `with`-like forms must not evaluate all their arguments first.

If you write a macro, keep it small:

- Put the logic in ordinary functions, and let the macro only call them or put values into a `quote`. A function is easier to test and to read than a long `quote` block.
- Keep `__using__/1` short, so that a reader of the library sees quickly what `use` adds.
- Check the compile-time dependencies with `mix xref`, and use `Macro.expand_literals/2` for module names that only the generated code calls at run time.

## 13. The Mechanisms in One Table

| Mechanism | When it runs | What it does | How to see it |
| --- | --- | --- | --- |
| Macro | compile time | Gets code as AST and returns new AST | `Macro.expand_once/2` |
| `use` | compile time | Calls `__using__/1` and puts its code at the line of `use` | the source of `__using__/1` |
| Module attribute | compile time | Holds a value while the module compiles. A function gets a copy of the value, and reserved names make the compiler call hooks | `__info__(:attributes)`, `Code.fetch_docs/1` |
| DSL with `@before_compile` | compile time | Collects values in an attribute, then writes functions at the end of the module | `__info__(:functions)` |
| Behaviour | compile time for the check, run time for the calls | Lets a library call functions that your module defines | the `@callback` lines, the compile warnings |
| Protocol and `@derive` | compile time for the table, run time for the dispatch | Selects an implementation from the type of the data | `impl_for/1` |
| Process name | run time | Finds a pid from a name | `Registry.lookup/2` |

Each mechanism writes or calls ordinary code. When a library seems to do magic, find the macro or the callback behind it, and look at the code that it wrote.
