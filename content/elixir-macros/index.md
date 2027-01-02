---
title: "The Magic in Elixir Libraries Is Code Generated at Compile Time"
linkTitle: Macros
topics: [Elixir, Metaprogramming]
series: [Elixir from another language]
weight: 3
---
# The Magic in Elixir Libraries Is Code Generated at Compile Time

One `use` line can give your Elixir module functions that you did not write. Phoenix, Ecto and ExUnit do this, and it looks like magic. The functions come from macros. A macro runs when the code compiles, gets code as data, and returns other code. After the compile, the functions that it wrote are ordinary functions, and you can inspect them.

This tutorial first follows one `use` line from the source file to the call of the new function. Then it adds one mechanism at a time: macros that read code, module attributes, and a small router like the one of Phoenix. After that, it shows how a library finds your code at run time, with behaviours, protocols and process names. The last sections show the cost of macros and how to see what a macro wrote. You do not need to know macros from another language.

<!--more-->

To follow the text, you must be able to read simple Elixir code: modules, functions, pattern matching and structs. The text does not cover macros that search through a large piece of code and change parts of it, or tests for your own macros. The text names some libraries, such as Phoenix and Commanded, to show where you meet a mechanism. You do not need to know them.

The code runs with Elixir 1.20.4 and Erlang/OTP 29.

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

### A Function That Nobody Wrote

This module has one line in its body, and the line is not a function:

```elixir
defmodule Lending.Desk do
  use Toolkit.Greeter
end
```

But the module has a function `hello/0`. You can call it, and the module lists it. A line with `#=>` shows the result of the code above it:

```elixir
Lending.Desk.hello()
#=> "Hello"

Lending.Desk.__info__(:functions)
#=> [hello: 0]
```

A search for `def hello` in `Lending.Desk` finds nothing, but the function is in the module itself. Elixir has no classes, so it does not come from a parent class. The result is the same as if you wrote this:

```elixir
defmodule Lending.Desk do
  def hello, do: "Hello"
end
```

Libraries do this often. `use GenServer` gives your module a function `child_spec/1`. In a Phoenix router, each line such as `get "/books", BookController, :index` becomes code that answers a web request. So to understand these libraries, you must know who writes the code, and when.

The examples in this tutorial have two sides. The `Lending` modules are an application that lends books. The `Toolkit` modules are a small library that it uses, in the way that your application uses Phoenix or Ecto.

### The Code Behind the `use` Line

This is the whole library module:

```elixir
defmodule Toolkit.Greeter do
  defmacro __using__(_opts) do
    quote do
      def hello, do: "Hello"
    end
  end
end
```

- `defmacro` defines a macro. A macro is like a function, but the compiler calls it, and it returns code.
- `__using__/1` is a fixed name. `use Toolkit.Greeter` calls the macro with this name.
- The `quote` block holds the code that the macro returns. Here, this is the definition of `hello/0`.

The compiler puts the returned code in the place of the `use` line. So `Toolkit.Greeter` wrote the function, and your module holds it.

To run the code of this tutorial, make a project with `mix new lending`, and put each module into its own file in `lib/`. Then `iex -S mix` compiles the project and starts the shell, where you type the calls. After you change a file, type `recompile`.

### When the Macro Runs

An Elixir program has two separate times:

- **Compile time** is when `mix compile` turns your source files into `.beam` files. A `.beam` file holds the compiled form of one module. All macros run at this time, and so do the functions that a macro calls.
- **Run time** is when the program runs on the BEAM, the virtual machine of Elixir and Erlang. The program calls its functions at this time.

This diagram follows the module `Lending.Desk` through both times:

![The compiler reads the module Lending.Desk, finds the use line and calls the macro __using__/1 of Toolkit.Greeter. The macro returns the definition of hello/0, which takes the place of the use line. The compiler writes the module to a .beam file. Later, at run time, the program calls hello/0, and no macro runs.](steps/use-line.svg)

The macro ran before the program started, so the program cannot change its output. `hello/0` is now an ordinary function, as if you wrote it.

### Where Each Section Goes Deeper

This was the whole way from a `use` line to a call. Each of the next sections takes one part of it, or adds a part that real libraries need:

| Part | The question | Where |
| --- | --- | --- |
| The `quote` block | How can code be a value? | Section 2 |
| The macro | What can it do with code that it gets? | Section 3 |
| The `use` line | How does it call the macro, and how can your module change the result? | Section 4 |
| Many lines in place of one | How does a library remember the lines of your module, and write functions from them? | Sections 5 and 6 |
| The call at run time | How does a library find your module, the right code for a value, or a process? | Sections 7 to 9 |

Sections 10 to 12 show what macros cost, how to see their output, and when to write one.

The macro of this section uses nothing from your module. So each module with the line `use Toolkit.Greeter` gets the same `hello/0`.

## 2. Code Is Data: quote and unquote

Most macros get code from their caller, and use it in their result. This section shows such a macro, and then what the code looks like when it is a value.

### A Macro That Gets Code

The macro `twice` returns the code that it gets, two times:

```elixir
defmodule Toolkit.Twice do
  defmacro twice(code) do
    quote do
      unquote(code)
      unquote(code)
    end
  end
end
```

`unquote(code)` marks the place where the code of the caller goes in. This line calls the macro, after `import Toolkit.Twice`:

```elixir
twice(IO.puts("hello"))
```

The piece of code `IO.puts("hello")` goes in. These two lines come out, and the compiler puts them in the place of the call:

```elixir
IO.puts("hello")
IO.puts("hello")
```

The program prints `hello` two times. A function cannot do this, because Elixir runs the arguments of a function before the call. So a function `twice(IO.puts("hello"))` prints `hello` one time, and then it gets only `:ok`, the value that `IO.puts/1` returned.

| | A function | A macro |
| --- | --- | --- |
| What it gets | Values, such as `:ok` | Code, such as `IO.puts("hello")` |
| What it returns | A value | Code |
| Who calls it | Your program, at run time | The compiler, at compile time |

### The Tree of a Piece of Code

The argument of `twice` is not text. It is the abstract syntax tree (AST) of the code: a tree of tuples, lists and plain values. `quote` makes such a tree. It returns the code as data, and does not run it. This is the AST of `1 + 2 * x`:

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

`quote` and `unquote` work like a template: `quote` writes the fixed part of the code, and `unquote` puts in the parts that change.

### Where the Tree Comes From

A macro gets a tree and returns a tree, because the compiler works with trees too. `mix compile` has three stages. In this diagram, they are between the source code and the run time:

![Five stages from left to right: source code, parser, macro expansion, compiler, and run time. The first four stages are compile time. The macros use and twice run in the macro expansion stage and turn code into other code. The function hello/0 of Lending.Desk runs only at run time.](images/compile-time-and-run-time.svg)

1. The parser reads the source text and makes the AST.
2. Macro expansion finds each macro call in the AST and runs the macro. The returned AST takes the place of the call.
3. The compiler turns the expanded AST into bytecode for the BEAM, and writes the `.beam` files into the folder `_build`.

`twice` put the tree into its result two times, but it never looked at the tree. It cannot say which code it got.

## 3. A Macro Turns Code Into Other Code

The code is data, so a macro can also read it. The macro of this section needs this.

### A Macro That Reads Its Code

`Toolkit.Debug.show/1` helps you to find an error. It prints a piece of code and its value, and then returns the value:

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

This code calls the macro:

```elixir
require Toolkit.Debug

x = 2
Toolkit.Debug.show(x * 21)

#=> prints: x * 21 = 42
#=> returns: 42
```

At compile time, these three lines take the place of the call `Toolkit.Debug.show(x * 21)`:

```elixir
value = x * 21
IO.puts("x * 21" <> " = " <> inspect(value))
value
```

- The argument `expression` is the AST of `x * 21`, not the value `42`.
- `Macro.to_string(expression)` runs when the code compiles, so `code` is the string `"x * 21"`. `Macro.to_string/1` turns an AST back into text. In the compiled code, this string is a constant.
- `unquote(expression)` puts the original code back in, and `unquote(code)` puts in the string.
- `require Toolkit.Debug` tells the compiler to compile `Toolkit.Debug` first, so that its macros are available. A macro must exist before the code that calls it compiles. `import` and `use` also do a `require`.

A function cannot do this. The function `show(x * 21)` gets `42`, and the text `x * 21` is gone before the call. This is the main reason for a macro: it needs the code itself, not the value of the code.

The standard library uses the same idea:

- `dbg/1` prints the code and the value of each step of a pipeline.
- `assert left == right` in ExUnit, the test library of Elixir, prints both sides when the test fails. It can do this because the macro sees the `==` and its two arguments.

### Macros That You Use Each Day

Much of Elixir itself is macros. `def`, `defmodule`, `if` and `|>` are macros in the module `Kernel`, and they use the same mechanism as `show`.

The pipe `|>` puts its left side into the call on its right side, as the first argument:

```elixir
[1, 2] |> Enum.map(&(&1 * 2))

#=> expands to Enum.map([1, 2], &(&1 * 2))
```

`if` returns a `case`:

```elixir
if ready, do: :go, else: :wait

#=> expands to
#=> case ready do
#=>   x when :erlang.orelse(:erlang."=:="(x, false), :erlang."=:="(x, nil)) -> :wait
#=>   _ -> :go
#=> end
```

The guard says "`x` is `false` or `nil`". Therefore only `false` and `nil` select the `else` part. Each other value, such as `0` or `""`, selects the `do` part.

### A Variable Inside a Macro Stays Inside It

The macro `show` defines a variable `value`. The caller can also have a variable `value`:

```elixir
value = :mine
Toolkit.Debug.show(1 + 1)

value
#=> :mine
```

The macro did not change the variable of the caller. Elixir marks each variable in a `quote` with the context of the macro, so the two variables do not mix. This rule has the name hygiene.

`var!/1` breaks the rule on purpose. If the macro writes `var!(value) = unquote(expression)`, it writes to the variable of the caller. The last line of this example then returns `2`, not `:mine`. A macro seldom needs `var!/1`.

You called `show` by its name. In section 1, no line called a macro by its name: the module has only the line `use Toolkit.Greeter`, and `__using__/1` is not in it.

## 4. use Inserts Code at Its Line

This section goes back to the line `use Toolkit.Greeter`. It shows how the line calls the macro, and how your module can change what it gets.

### One Line, Two Steps

`use` is a macro too. It does its work in two steps:

1. Elixir rewrites the line into a `require` and a call of the macro `__using__/1` of the library.
2. The code that `__using__/1` returns takes the place of that call.

`Macro.expand_once/2` runs one macro call and returns the new code, and `Macro.to_string/1` turns an AST back into text. With these two functions, you can see each step. This is the first one:

```elixir
quote(do: use(Toolkit.Greeter))
|> Macro.expand_once(__ENV__)
|> Macro.to_string()

#=> require Toolkit.Greeter
#=> Toolkit.Greeter.__using__([])
```

And this is the second one, for the `Toolkit.Greeter` of section 1:

```elixir
require Toolkit.Greeter

quote(do: Toolkit.Greeter.__using__([]))
|> Macro.expand_once(__ENV__)
|> Macro.to_string()

#=> def hello do
#=>   "Hello"
#=> end
```

`__ENV__` is the place of the code for the compiler: its module, its imports and the macros that it can call.

### Options and Defaults

The list `[]` in `__using__([])` holds the options of the `use` line. Until now, the macro ignored them. This version of `Toolkit.Greeter` reads the option `text:`, and its last line lets your module replace the function:

```elixir
defmodule Toolkit.Greeter do
  defmacro __using__(opts) do
    text = Keyword.get(opts, :text, "Hello")

    quote do
      def hello, do: unquote(text)

      defoverridable hello: 0
    end
  end
end
```

`Keyword.get/3` runs when `Lending.NightDesk` compiles, so its `hello/0` holds only the final text:

```elixir
defmodule Lending.NightDesk do
  use Toolkit.Greeter, text: "Good evening"
end
```

```elixir
Lending.NightDesk.hello()
#=> "Good evening"
```

`defoverridable hello: 0` makes the function a default. A module can define its own `hello/0`, and `super()` calls the default:

```elixir
defmodule Lending.VisitorDesk do
  use Toolkit.Greeter

  def hello, do: super() <> ", visitor"
end
```

```elixir
Lending.VisitorDesk.hello()
#=> "Hello, visitor"
```

Without `defoverridable`, your `def hello` is a second clause after the clause from the macro. The first clause always matches, so your clause never runs, and the compiler gives a warning.

The macro of `Toolkit.Greeter` finds all that it needs in one line, so it can write its function at once. A Phoenix router has many lines, one for each route. Its `use` line is the first one, and does not know the routes after it.

## 5. Module Attributes Live Only While the Module Compiles

The library of a router must remember each route, and write its functions after the last line. Section 6 shows why it cannot write them earlier. Libraries use module attributes to remember the lines.

### A Function Gets the Value at Its Own Line

The body of a module is code that runs too. While the module compiles, the compiler runs the body one time, from top to bottom. A `def` in the body makes a function, and the code inside this function runs only when something calls it.

A module attribute is a name with a value that belongs to a module. You write it with `@`. This module has one attribute, and it sets it two times:

```elixir
defmodule Lending.Limits do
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

`@max_loans` looks like a field or a class variable, but it is not one. When `member_max_loans/0` compiles, the value `3` takes the place of `@max_loans` in its code. The later line `@max_loans 5` does not change a function that compiled before it. After the compile, the attribute is gone.

Therefore an attribute works as a compile-time constant. Each function that reads a large attribute gets its own copy of the value.

### An Attribute Can Collect Values

A second write replaces the value. With `accumulate: true`, the attribute keeps all values in a list. The first line of this body calls a function for that, and the call runs at compile time:

```elixir
defmodule Lending.Hours do
  Module.register_attribute(__MODULE__, :open, accumulate: true)

  @open :monday
  @open :tuesday

  def open_days, do: @open
end
```

```elixir
Lending.Hours.open_days()
#=> [:tuesday, :monday]
```

`__MODULE__` is the name of the module that compiles. The newest value comes first in the list.

Each line adds a value, and a last step reads the list. In `Lending.Hours`, you wrote this last step, the function `open_days/0`. A library must do it for you, but its `use` line is at the top of your module, before all the values.

<details class="deep">
<summary><strong>Deep dive: what stays after the compile.</strong> The attributes and the documentation in the <code>.beam</code> file, and the values that an attribute cannot hold.</summary>

### What Stays After the Compile

Most attributes are gone after the compile, but some data stays. This is `Lending.Limits` again, with documentation and with an attribute that stays:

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

| What | Where it goes | How to read it |
| --- | --- | --- |
| An attribute registered with `persist: true`, and `@vsn` | The `Attr` chunk, a named part of the `.beam` file | `Lending.Limits.__info__(:attributes)` includes `policy_version: [2]` |
| `@moduledoc` and `@doc` | The `Docs` chunk | `Code.fetch_docs(Lending.Limits)` gives the moduledoc `%{"en" => "The loan limits of the library."}` |
| A value that a function body reads | The compiled code of the function, as a literal | `Lending.Limits.member_max_loans()` returns `3` |

`max_loans` is not in `__info__(:attributes)`: only its two literals stay. Because the value goes into the code as a literal, it must be a value that can be a literal. A reference to an ETS table, a table in the memory of the BEAM, cannot be a literal, so this module does not compile:

```elixir
defmodule Esc do
  @table :ets.new(:t, [])
  def table, do: @table
end

#=> ** (ArgumentError) cannot inject attribute @table into function/macro because cannot escape #Reference<...>.
#=>    The supported values are: lists, tuples, maps, atoms, numbers, bitstrings, PIDs and remote functions in the format &Mod.fun/arity
```

</details>

<details class="deep">
<summary><strong>Deep dive: what <code>@</code> does, and where the values live.</strong> The two expansions of <code>@</code>, and the tables of the compiler, row by row, while <code>Lending.Limits</code> compiles.</summary>

### `@` Is a Macro

The parser reads `@max_loans 3` as a call of `@` with the argument `max_loans(3)`:

```elixir
quote do: @max_loans 3

#=> {:@, [context: Elixir, imports: [{1, Kernel}]], [{:max_loans, [context: Elixir], [3]}]}
```

The macro `Kernel.@/1` expands in two different ways. In this table, `7` is the number of the line with the write:

| Where | You write | It expands to |
| --- | --- | --- |
| The module body | `@max_loans 3` | `Module.__put_attribute__(__MODULE__, :max_loans, 3, 7, [])` |
| A function body | `@max_loans` | `3`, the value itself |

In the module body, a read such as `IO.inspect(@max_loans)` expands to a call of `Module.__get_attribute__/4`, which reads the current value.

### Where the Values Live While the Module Compiles

This diagram follows the attributes of `Lending.Limits`. A hook, in its last row, is code of a library that the compiler calls at a fixed time. Section 6 shows one.

![Six steps while Lending.Limits compiles. @policy_version 2 and @max_loans 3 add rows to an ETS table. member_max_loans reads the row and gets the literal 3, and the row is marked as used. @max_loans 5 replaces the row, and staff_max_loans gets the literal 5. At the end, the compiler runs the hooks, writes the .beam file and deletes the tables. The compiled module has the two functions that return 3 and 5, policy_version 2 in the Attr chunk, and the moduledoc in the Docs chunk. It has no max_loans attribute.](images/attribute-lifetime.svg)

ETS is the table store in the memory of the BEAM. In Elixir 1.20, the process that compiles a module keeps the attributes in two ETS tables: a `set` table and a `duplicate_bag` table. This is an internal detail: the function that finds the tables, `:elixir_module.data_tables/1`, is not a public API. These are the rows of the `set` table during a compile of `Lending.Limits`. The line numbers count from `defmodule`:

| After line | Rows of the `set` table |
| --- | --- |
| 5, `@policy_version 2` | `{:policy_version, 2, 5, []}` |
| 7, `@max_loans 3` | `{:policy_version, 2, 5, []}`, `{:max_loans, 3, 7, []}` |
| 8, `def member_max_loans` | `{:policy_version, 2, 5, []}`, `{:max_loans, 3, :used, []}` |
| 10, `@max_loans 5` | `{:policy_version, 2, 5, []}`, `{:max_loans, 5, 10, []}` |
| 11, `def staff_max_loans` | `{:policy_version, 2, 5, []}`, `{:max_loans, 5, :used, []}` |

- The third element is the line of the write, until code reads the value. Then it becomes `:used`. This is how the compiler finds an attribute that no code read, and warns `module attribute @max_loans was set but never used`.
- An attribute registered with `accumulate: true` has a marker row in the `set` table. For `Lending.Hours`, it is `{:open, [], :accumulate, []}`. The values go into the bag table: `{{:accumulate, :open}, :monday}` and `{{:accumulate, :open}, :tuesday}`.

After the compile, Elixir deletes both tables. A read then fails:

```elixir
Module.get_attribute(Lending.Limits, :max_loans)
#=> ** (ArgumentError) could not call Module.get_attribute/2 because the module Lending.Limits is already compiled.
#=>    Use the Module.__info__/1 callback or Code.fetch_docs/1 instead
```

</details>

## 6. A DSL Collects Values, Then Writes Functions

This section builds a DSL from the parts that you know: macros, `use` and an attribute that collects values. The new part is a macro that the compiler calls at the end of your module. A DSL (domain-specific language) is a small set of macros that lets you declare things, and not write the functions for them. The router of Phoenix and the schema of Ecto are DSLs.

### The Functions That You Do Not Want to Write

The lending application gets commands. A command is a struct that asks for a change: `LendBook` asks to lend a book, and `ReturnBook` asks to take it back:

```elixir
defmodule Lending.LendBook do
  defstruct [:book_id, :loan_id]
end
```

```elixir
defmodule Lending.ReturnBook do
  defstruct [:book_id]
end
```

The module `Lending.Book` has the rules for a book. Such a module, with the rules for one thing, is an **aggregate**. Its function `execute/2` gets the state of the book and a command, and returns a struct that says what happened, or an error. Section 7 shows its code. Before you have this module, the compiler warns that `Lending.Book.execute/2` is undefined. Ignore this warning now, and run `mix compile --force` after section 7.

A router sends each command to the right module. By hand, you write one clause for each command:

```elixir
defmodule Lending.ManualRouter do
  alias Lending.{Book, LendBook, ReturnBook}

  def dispatch(%LendBook{} = command, state), do: Book.execute(state, command)

  def dispatch(%ReturnBook{} = command, state), do: Book.execute(state, command)

  def dispatch(_command, _state), do: {:error, :unregistered_command}
end
```

Only the names change from clause to clause. With the DSL, you write only the names, and `Toolkit.Router` writes the clauses:

```elixir
defmodule Lending.Router do
  use Toolkit.Router

  alias Lending.{Book, LendBook, ReturnBook}

  route LendBook, to: Book
  route ReturnBook, to: Book
end
```

The direct way needs only two macros. Each `route` line writes its own clause, and the `use` line writes the clause for an unknown command:

```elixir
defmodule Toolkit.DirectRouter do
  defmacro __using__(_opts) do
    quote do
      import Toolkit.DirectRouter, only: [route: 2]

      def dispatch(_command, _state), do: {:error, :unregistered_command}
    end
  end

  defmacro route(command, to: aggregate) do
    quote do
      def dispatch(%unquote(command){} = command, state) do
        unquote(aggregate).execute(state, command)
      end
    end
  end
end
```

`%unquote(command){}` becomes the pattern `%LendBook{}`. Each clause is correct, but a `Lending.Router` with the line `use Toolkit.DirectRouter` refuses each command:

```elixir
Lending.Router.dispatch(%Lending.LendBook{book_id: "b1", loan_id: "L1"}, %{})
#=> {:error, :unregistered_command}
```

The code of `use` goes in at the line of `use`, before the `route` lines. So the clause for an unknown command comes first, and it accepts each command. The compiler warns about the other clauses:

```text
warning: this clause for dispatch/2 cannot match because a previous clause at line 2 always matches
```

The clause for an unknown command must come after the last `route` line. So `Toolkit.Router` only stores the routes at first, and writes all the clauses at the end of the module. It needs three macros for this.

### Each `route` Line Stores a Value

The macro `route/2` adds a tuple to the attribute `@routes`:

```elixir
defmacro route(command, to: aggregate) do
  quote do
    @routes {unquote(command), unquote(aggregate)}
  end
end
```

`route LendBook, to: Book` becomes `@routes {LendBook, Book}`. A `route` line writes no function.

### The `use` Line Prepares the Module

Before the first `route` line, the module needs the macro `route/2` and an attribute that collects values. The `use` line gives it both:

```elixir
defmacro __using__(_opts) do
  quote do
    import Toolkit.Router, only: [route: 2]
    Module.register_attribute(__MODULE__, :routes, accumulate: true)
    @before_compile Toolkit.Router
  end
end
```

The last line is for the end of the module. `@before_compile Toolkit.Router` tells the compiler to call the macro `__before_compile__/1` of `Toolkit.Router` after the last line of the module body. Such a macro, which the compiler calls at a fixed time, is a hook.

The `use` line of `Lending.Router` does the two steps of section 4:

![Three columns. Left, the Lending.Router module that you write, with the use line marked. Middle, step 1: Elixir rewrites use as require Toolkit.Router and a call of Toolkit.Router.__using__([]). Step 2: the macro returns three lines: an import of route/2, the registration of the routes attribute, and the before_compile hook. Right, the module after the expansion, with these three lines in place of the use line.](images/use-expansion.svg)

### The Hook Writes the Functions

When the compiler calls the hook, `@routes` holds all the routes. The hook reads them, and returns one clause of `dispatch/2` for each route:

```elixir
defmacro __before_compile__(env) do
  routes = env.module |> Module.get_attribute(:routes) |> Enum.reverse()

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
```

- `env.module` is the module that compiles, here `Lending.Router`.
- The newest route comes first in the list, so `Enum.reverse/1` puts the routes back in the order of the lines.
- `clauses` is a list of trees, one `def` for each route.
- `unquote_splicing(clauses)` puts each element of the list into the block, one `def` after the other.
- The hook also writes `__routes__/0`. It returns all routes, so a test or a tool can read them.

### What Happens When Lending.Router Compiles

The compiler first expands the macro calls in the module body. Then it runs the body from top to bottom, and calls the hook at the end:

![Elixir first expands the macro calls in the body of Lending.Router. Then it runs the body from top to bottom: the code of the use line registers the attribute routes and the hook, and each route line adds a tuple to the attribute. At the end of the body, the hook __before_compile__/1 reads the attribute and writes __routes__/0 and the clauses of dispatch/2. At run time, the attribute is gone, and a call of dispatch/2 runs the clause for its command.](steps/router-compiles.svg)

The compiled module works like `Lending.ManualRouter`. Here, `%Lending.Book{}` is the state of a book that nobody borrowed. The two calls of `dispatch/2` need the module `Lending.Book`, so they work in your shell after section 7:

```elixir
Lending.Router.__info__(:functions)
#=> [__routes__: 0, dispatch: 2]

Lending.Router.__routes__()
#=> [{Lending.LendBook, Lending.Book}, {Lending.ReturnBook, Lending.Book}]

Lending.Router.dispatch(%Lending.LendBook{book_id: "b1", loan_id: "L1"}, %Lending.Book{})
#=> %Lending.BookLent{book_id: "b1", loan_id: "L1"}

Lending.Router.dispatch(%URI{}, %Lending.Book{})
#=> {:error, :unregistered_command}
```

### A DSL Can Refuse Bad Code When It Compiles

The hook sees all routes before it writes the functions, so it can check them. Two routes for one command are an error. In this check, `commands` is the list of the commands in `routes`:

```elixir
case commands -- Enum.uniq(commands) do
  [] -> :ok
  [command | _] -> raise ArgumentError, "#{inspect(command)} has more than one route"
end
```

This module then does not compile:

```elixir
defmodule Duplicate.Router do
  use Toolkit.Router

  route Lending.LendBook, to: Lending.Book
  route Lending.LendBook, to: Lending.Book
end

#=> ** (ArgumentError) Lending.LendBook has more than one route
```

The error stops the compile, so the program never starts with a wrong router.

### The Whole Module

This is `Toolkit.Router` with the three macros and the check:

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

The routers of Phoenix and of Commanded, a library for applications that save each change as an event, have the same pattern with more options. The [tutorial on Commanded](../commanded/index.md#what-libraryappdispatch2-calls) shows what its macros write.

One thing is missing in `Toolkit.Router`. The generated `dispatch/2` calls `execute/2` of `Lending.Book`, but nothing tells the author of that module that the library needs this function.

<details class="deep">
<summary><strong>Deep dive: the other hooks of the compiler.</strong> The attributes with reserved names, and what the compiler calls for each one.</summary>

### Reserved Attributes Call Hooks

`@before_compile Toolkit.Router` only stores the name of a module in an attribute. At the end of the module body, the compiler reads the attribute and calls the hook of `Toolkit.Router`. Other attributes with reserved names work in the same way. These are the hooks of Elixir 1.20:

| You write | The compiler calls | When |
| --- | --- | --- |
| `@before_compile Mod` | `Mod.__before_compile__(env)`, a macro | After the last line of the module body. The returned code goes into the module |
| `@after_compile Mod` | `Mod.__after_compile__(env, bytecode)` | After the module compiles. Oban, a library for background jobs, checks the options of a worker with this hook |
| `@after_verify Mod` | `Mod.__after_verify__(module)` | After Elixir verifies the module against the other compiled modules |
| `@on_definition Mod` | `Mod.__on_definition__(env, kind, name, args, guards, body)` | For each `def`, `defp` and `defmacro`. `defstruct` gave the calls for `__struct__/0` and `__struct__/1` |
| `@on_load :fun` | `fun/0` of the same module | When the BEAM loads the module |
| `@derive Proto` | `Proto.__deriving__(module, opts)`, a macro in the protocol | When the struct compiles. The old form, `__deriving__/3` in the `Any` implementation, still works |
| `@behaviour Mod` | `Mod.behaviour_info(:callbacks)` | When the module compiles, to check the callbacks |

Other reserved names give the compiler information without a hook: `@moduledoc`, `@doc`, `@deprecated`, `@impl`, `@callback`, `@spec`, `@type`, `@enforce_keys`, `@compile`, `@dialyzer`, `@external_resource` and `@vsn`. All other names are yours.

</details>

## 7. A Behaviour Lets the Library Call Your Functions

`Toolkit.Router` does not know `Lending.Book`. It only has the name from the `route` line, and a module without `execute/2` fails when the program runs. So the library must say which functions it needs. A behaviour does this.

### The Library Lists the Functions

A behaviour is a list of functions that a module must define. The library calls these functions, and your module defines them. `Toolkit.Aggregate` is the behaviour for an aggregate such as `Lending.Book`. Commanded uses the same name. An aggregate has three functions:

| Function | What it does |
| --- | --- |
| `init/0` | Returns the first state |
| `execute/2` | Gets the state and a command. It returns an event, a struct that says what happened, or an error |
| `apply/2` | Gets the state and an event, and returns the new state |

Each `@callback` line declares one of them, with its types:

```elixir
@callback init() :: struct()
@callback execute(state :: struct(), command :: struct()) :: struct() | {:error, atom()}
@callback apply(state :: struct(), event :: struct()) :: struct()
```

A module that follows the list says so with `@behaviour Toolkit.Aggregate`. Each aggregate needs this line, and most of them need the same `init/0`. The macro `__using__/1` writes both, so this is the whole library module:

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

`struct(__MODULE__)` builds the struct of the module that compiles. `@impl Toolkit.Aggregate` marks a function as one of the list.

### Your Module Defines Them

`Lending.Book` is the aggregate for a book. It returns an event, `BookLent` or `BookReturned`, or an error. The two events are structs with the same fields. This is the first one:

```elixir
defmodule Lending.BookLent do
  defstruct [:book_id, :loan_id]
end
```

The rules are in `execute/2`, and `apply/2` changes the state:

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

`Lending.Book.init()` returns `%Lending.Book{book_id: nil, loan_id: nil}`. The function came from the `use` line.

![Top: the behaviour Toolkit.Aggregate with three callbacks: init/0, execute/2 and apply/2. Bottom left: the generated Lending.Router.dispatch/2, which calls Book.execute(state, command) when the program runs. Bottom right: Lending.Book, which gets @behaviour and a default init/0 from use, and defines execute/2 and apply/2 with @impl. A dashed arrow shows that the compiler checks each callback and gives a warning for a missing one.](images/behaviour-contract.svg)

The compiler checks the module against the list. A module `Half.Book` without `apply/2` compiles, but with a warning:

```text
warning: function apply/2 required by behaviour Toolkit.Aggregate is not implemented (in module Half.Book)
```

The compiler also warns when a function with `@impl` is not in the list, so it finds a typo in a name.

`GenServer`, the module of Elixir for a process with a state, works the same way. It owns the loop of the process, and it calls your `init/1`, `handle_call/3` and `handle_info/2`. A behaviour is not a macro, but it is the second half of most magic: the generated code calls functions that you wrote.

### The Order of the Module Body Is Important

`Toolkit.Aggregate` builds the first state with `struct(__MODULE__)`. The struct literal `%__MODULE__{}` is shorter, but with `def init, do: %__MODULE__{}` in the macro, the compile fails:

```text
error: Lending.Book.__struct__/1 is undefined, cannot expand struct Lending.Book.
```

The generated code goes in at the line of `use`, and `defstruct` comes after that line. `%__MODULE__{}` needs the struct when the code compiles, and the struct does not exist yet at that point. `struct(__MODULE__)` builds the struct when the program runs, after the whole module compiled.

| The place of `use` | `def init, do: %__MODULE__{}` | `def init, do: struct(__MODULE__)` |
| --- | --- | --- |
| before `defstruct` | the compile fails | works |
| after `defstruct` | works | works |

A library cannot know where you write the `use` line, so `struct(__MODULE__)` is the safe choice for its macro.

The router finds `Lending.Book` because the `route` line names it. But `execute/2` returns an event, such as `%Lending.BookLent{}`. When a library must turn this event into a text, no line names the code for it.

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

When the called function does not exist, the error names it. The struct `Lending.BookLent` has no implementation of `String.Chars` and no `fetch/2`:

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

## 8. A Protocol Selects Code From the Type of the Data

Sometimes a library has only a value. For example, a JSON library gets any struct, and must find the code that encodes it. A protocol finds the code from the type of the value.

### One Function, One Implementation for Each Type

`Toolkit.Describe` is a protocol with one function, which returns a text for an event:

```elixir
defprotocol Toolkit.Describe do
  def describe(event)
end
```

`defimpl` writes the implementation for one type:

```elixir
defimpl Toolkit.Describe, for: Lending.BookLent do
  def describe(event), do: "book #{event.book_id} is lent with loan #{event.loan_id}"
end
```

The caller names only the protocol, not the implementation:

```elixir
Toolkit.Describe.describe(%Lending.BookLent{book_id: "b1", loan_id: "L1"})
#=> "book b1 is lent with loan L1"
```

An implementation can be in another file or another library than the protocol and the struct. Elixir uses protocols itself: `Enum.map/2` works on lists, maps and ranges, because each of them has an implementation of the protocol `Enumerable`.

A call with a struct that has no implementation raises an error when the program runs:

```elixir
Toolkit.Describe.describe(%Lending.LendBook{})
#=> ** (Protocol.UndefinedError) protocol Toolkit.Describe not implemented for Lending.LendBook (a struct).
#=>    This protocol is implemented for: Lending.BookLent, Lending.BookReturned
```

When the compiler knows the type of the argument, as in this line, Elixir 1.20 also gives a warning at compile time.

### @derive Asks for an Implementation

The error lists `Lending.BookReturned`, which has no `defimpl` of its own. Its module has one line for this, before the struct:

```elixir
defmodule Lending.BookReturned do
  @derive Toolkit.Describe
  defstruct [:book_id, :loan_id]
end
```

`@derive Toolkit.Describe` asks the protocol for an implementation when the module compiles. Here, the protocol gives its default, the implementation for `Any`:

```elixir
defimpl Toolkit.Describe, for: Any do
  def describe(event), do: inspect(event)
end
```

```elixir
Toolkit.Describe.describe(%Lending.BookReturned{book_id: "b1", loan_id: "L1"})
#=> "%Lending.BookReturned{book_id: \"b1\", loan_id: \"L1\"}"
```

Only a struct with `@derive` gets this default. `Lending.LendBook` has no `@derive`, so its call raised the error.

To make the calls fast, Mix builds one table for each protocol when the project compiles. This dispatch table holds the implementation for each type, and the step has the name consolidation:

![A call of Toolkit.Describe.describe(event) goes to a dispatch table. For Lending.BookLent it uses the defimpl for BookLent and returns book b1 is lent with loan L1. For Lending.BookReturned it uses the module that @derive made, which calls the Any implementation and returns the inspected struct. For any other struct, such as Lending.LendBook, there is no implementation, and the call raises Protocol.UndefinedError when the program runs.](images/protocol-dispatch.svg)

You see the same line in many libraries. Jason is a library for JSON, and `Jason.Encoder` is a protocol. `@derive Jason.Encoder` writes an encoder for the struct when its module compiles.

Each call finds the right code now. But nothing keeps the state of a book between two calls: `dispatch/2` gets the state as an argument, so the caller must know it.

<details class="deep">
<summary><strong>Deep dive: how the call finds the implementation.</strong> The modules that Elixir makes, the generated code of <code>impl_for/1</code>, and consolidation.</summary>

### How the Call Finds the Implementation

`Toolkit.Describe.describe(event)` looks like a special call, but it is an ordinary function call. The protocol, each `defimpl` and each `@derive` become ordinary modules. Mix then writes the dispatch table into the protocol module as function clauses. The diagram shows the whole path, and the next subsections explain each part.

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

This is the code of `Toolkit.Describe` after `mix compile`. It is the code in the `.beam` file, translated from Erlang into Elixir:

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

The clauses of `impl_for/1` and `struct_impl_for/1` are the dispatch table. Elixir writes them in two forms. Each form is a file `Elixir.Toolkit.Describe.beam` under `_build/dev/lib/<application>/`: the form that is not consolidated is in `ebin/`, and the consolidated form is in `consolidated/`.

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
Protocol.consolidated?(Toolkit.Describe)
#=> true

:code.which(Toolkit.Describe)
#=> ~c".../_build/dev/lib/lending/consolidated/Elixir.Toolkit.Describe.beam"

Toolkit.Describe.__protocol__(:impls)
#=> {:consolidated, [Lending.BookLent, Lending.BookReturned]}
```

Consolidation fixes the list of implementations when the project compiles. Code that runs a `defimpl` after the compile gets a warning, and `impl_for/1` does not change:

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

For each protocol, `Protocol.derive/4` in the Elixir source selects one of four paths. This struct takes two of the paths, one for each protocol:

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

The JSON keys are constants in the code, and `member_phone` is not in it. For a loan with the ids `"L1"` and `"b1"`, `JSON.encode!/1` returns `{"loan_id":"L1","book_id":"b1"}`.

`Toolkit.Describe` has no `__deriving__/2`, and `Toolkit.Describe.Any` has no `__deriving__/3`. Therefore Elixir takes the third path: `Module.create/3` makes `Toolkit.Describe.Lending.Loan`, and its `describe/1` only calls `Toolkit.Describe.Any.describe/1`. So `__deriving__/2` writes new code that fits each struct, and the `Any` path gives each derived struct a call of the same code.

For a struct that a library owns, call the macro `Protocol.derive/3` outside all modules, for example `Protocol.derive(JSON.Encoder, SomeLibrary.Struct, only: [:id])`. It takes the same paths. Like a late `defimpl`, it has no effect after Mix consolidates the protocol.

</details>

## 9. A Name Finds a Process

A library can keep the state of a book in a process. Then a call must reach a process that the caller never started, and for which it has no pid. So the caller uses a name, and a registry finds the pid. This mechanism needs no macro, but a library often hides it behind functions that it generates.

A process is a small, separate unit of work in the BEAM, with its own memory. The pid is its id, and a new process gets a new pid. `Registry` is a module of Elixir that maps names to pids. `Agent` is a process that holds one value:

```elixir
{:ok, _} = Registry.start_link(keys: :unique, name: Lending.Registry)

name = {:via, Registry, {Lending.Registry, "book-b1"}}
{:ok, pid} = Agent.start_link(fn -> Lending.Book.init() end, name: name)

Agent.get(name, & &1)
#=> %Lending.Book{book_id: nil, loan_id: nil}

Registry.lookup(Lending.Registry, "book-b1") == [{pid, nil}]
#=> true
```

The diagram shows the steps of `Agent.get/2`. Commanded keeps each aggregate in a process of its own, and finds this process with a name too:

![Your code calls Agent.get with the name {:via, Registry, {Lending.Registry, book-b1}}. Step 1: the call looks up book-b1 in the registry Lending.Registry, which maps book-b1 and book-b2 to two process ids. Step 2: the call sends the message to the process for book-b1. Step 3: the process replies with its state.](images/process-names.svg)

- `{:via, Registry, {Lending.Registry, "book-b1"}}` tells the call to ask `Lending.Registry` for the pid of the key `"book-b1"`.
- `name: __MODULE__` in a `GenServer` is the simplest form: the module name is the name of one process.

A name has at most one process at a time. The registry removes the key when the process stops:

| Call | When a process has the name | When no process has the name |
| --- | --- | --- |
| `Agent.start_link(fun, name: name)` | `{:error, {:already_started, pid}}` | `{:ok, pid}` |
| `Agent.get(name, & &1)` | the state | the caller exits with `:noproc` |
| `Registry.lookup(Lending.Registry, "book-b1")` | `[{pid, nil}]` | `[]` |

A library can therefore try to find the process of a book, and start a new one when there is none. Commanded finds an aggregate process in this way. The name has three parts: the application, the aggregate and the id. In an application `Library.App`, the name for the book `"b4"` is `{Library.App, Library.Lending.Book, "book-b4"}`.


## 10. The Cost: Compile-Time Dependencies

The mechanisms are complete now. Those that run at compile time have a price: a change in one file can make Mix compile other files again. This section shows the price for the router of section 6, and how to lower it.

### What mix xref Shows

A macro runs when the code compiles, so the module that calls it needs the macro module at compile time. This is a compile-time dependency: when the macro module changes, Mix must compile the caller again. Some macros also make your module depend on other modules of your own.

`mix xref` shows these dependencies. Each module of this tutorial is in its own file, for example `Lending.Book` in `lib/lending/book.ex`. This is a part of the output:

```console
mix xref graph --label compile
```

```text
lib/lending/book.ex
└── lib/toolkit/aggregate.ex (compile)
lib/lending/book_returned.ex
└── lib/toolkit/describe_any.ex (compile)
lib/lending/desk.ex
└── lib/toolkit/greeter.ex (compile)
lib/lending/router.ex
├── lib/lending/book.ex (compile)
├── lib/lending/lend_book.ex (compile)
├── lib/lending/return_book.ex (compile)
└── lib/toolkit/router.ex (compile)
```

### Why router.ex Depends on book.ex

`lib/lending/router.ex` depends on `lib/lending/book.ex` at compile time. `mix xref trace` shows each line that makes a dependency:

```console
mix xref trace lib/lending/router.ex
```

These two lines of the output name `Lending.Book` with the label `compile`:

```text
@routes:6: alias Lending.Book (compile)
@routes:7: alias Lending.Book (compile)
```

`@routes:6` is the value that line 6 of the file, the first `route` line, put into `@routes`.

The `route` macro stores the module name `Lending.Book` in a module attribute. The value of an attribute exists only while the module compiles (section 5), so a module name in an attribute is a compile-time dependency. Therefore a change in `book.ex`, even in a function body, makes Mix compile `router.ex` again. `mix compile --verbose` prints:

```text
Compiled lib/lending/router.ex
Compiled lib/lending/book.ex
```

In a large project, a few dependencies of this kind make one small change compile many files.

### Macro.expand_literals/2 Removes the Dependency

`Macro.expand_literals/2` removes this dependency. It tells the compiler that the code uses the module name only when a function runs. This version of the macro `route/2` has the change:

```elixir
defmacro route(command, to: aggregate) do
  aggregate = Macro.expand_literals(aggregate, %{__CALLER__ | function: {:dispatch, 2}})

  quote do
    @routes {unquote(command), unquote(aggregate)}
  end
end
```

`Macro.expand_literals/2` replaces the short name `Book` with the full name `Lending.Book`. `__CALLER__` is the `__ENV__` of the `route` line. The change `function: {:dispatch, 2}` tells the compiler that this line is inside the function `dispatch/2`, and not in the body of the module. So the compiler counts the name as a name that the function uses at run time.

With this change, `mix xref graph --label compile` shows no dependency from `router.ex` to `book.ex`, and a change in `book.ex` compiles only `book.ex`. The command structs stay compile-time dependencies, because the pattern `%LendBook{}` in the generated `dispatch/2` needs the struct when the code compiles. This diagram shows both versions of `route/2`:

![Two panels. Left: Lending.Router depends at compile time on Toolkit.Router, on the command structs, and on Lending.Book, because @routes holds the module name Lending.Book. A change in book.ex therefore compiles router.ex again. Right: with Macro.expand_literals/2, the dependency on Lending.Book is a run-time dependency, and a change in book.ex compiles only book.ex.](images/compile-time-dependencies.svg)


## 11. How to See What a Macro Wrote

`mix xref` showed what a macro does to your files. Other tools show the code itself. Each piece of magic leaves a trace that you can inspect:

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

You can read the macros of other people now. To write one of your own is a different decision. The Elixir guide to macros says: "Macros should only be used as a last resort. Remember that explicit is better than implicit." Most application code needs no macro. Write a function first, and write a macro only when a function cannot do the job:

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

### The Lines in Libraries You Know

Each line of this table uses only mechanisms from the table above:

| Line | What it adds to your module | Mechanisms |
| --- | --- | --- |
| `use GenServer` | `child_spec/1`, and default callbacks that you can override | `use`, a behaviour |
| `use ExUnit.Case` | The `test` and `describe` macros. Each `test` line adds a value to an attribute, and a hook reads the list | `use`, a DSL with `@before_compile` |
| `use Ecto.Schema` | The `schema` macro. The `field` lines in its block add values to attributes, and `schema` writes the functions at the end of the block | `use`, a DSL |
| `use Commanded.Application` | `dispatch/2`, the `router` macro, and `start_link/1` for its supervision tree | `use`, a behaviour, a DSL, process names |
| `use MyAppWeb, :live_view`, in a Phoenix project | The code in a function of your own file `lib/my_app_web.ex`, so you can read it | `use` |
| `@derive Jason.Encoder` | An implementation of the protocol for your struct | a protocol |

Each mechanism writes or calls ordinary code. When a library seems to do magic, find the macro or the callback behind it, and look at the code that it wrote.

