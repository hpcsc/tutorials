---
title: "Elixir Short Forms for Python, Go, and C# Developers"
linkTitle: Short forms
deck: "How Blocks, Keyword Lists and Operators Become Function Calls"
topics: [Elixir, Syntax]
series: [Elixir from another language]
weight: 2
---
# Elixir Short Forms for Python, Go, and C# Developers: How Blocks, Keyword Lists and Operators Become Function Calls

The Elixir line `if ready, do: "go", else: "wait"` looks like a statement with three keywords. But it is a call of `if` with two arguments. Elixir lets you leave out the parentheses and the brackets of a call, so a file seems to be full of keywords: `defmodule`, `def`, `if`, `pipeline`, `test`. When you know what the text leaves out, you can read each Elixir file as a list of calls.

This tutorial is for developers who know Python, Go or C# and who read their first Elixir code. It starts with one line and its long form. The first half then explains one short form at a time, until you can read the code of a web library as calls. The second half explains the symbols that work differently from your language. At the end, you read a whole module, which section 1 shows as the goal.

<!--more-->

To follow the text, you need no Elixir, only one other programming language. The text explains how to read the code. It does not show how to install Elixir, how to make a project, or what processes are. Blocks of Python, Go and C# code are comparisons, so skip the languages that you do not know. The links to other tutorials give more detail, but you can skip them too.

The code runs with Elixir 1.20.4 and Erlang/OTP 29, and the Python code with Python 3.14. The facts about libraries come from the source of Phoenix 1.8.17, Phoenix LiveView 1.2.15 and Ecto 3.15.0.

## Contents

1. [Most Lines Are Calls](#1-most-lines-are-calls)
2. [The Five Short Forms](#2-the-five-short-forms)
3. [Optional Parentheses](#3-optional-parentheses)
4. [Keyword Lists and the Two Places of the Colon](#4-keyword-lists-and-the-two-places-of-the-colon)
5. [`do ... end` in Detail](#5-do--end-in-detail)
6. [Operators Are Calls](#6-operators-are-calls)
7. [The Five Forms Together](#7-the-five-forms-together)
8. [Read a DSL as Calls](#8-read-a-dsl-as-calls)
9. [The Dot](#9-the-dot)
10. [Anonymous Functions and `&`](#10-anonymous-functions-and-)
11. [Sigils](#11-sigils)
12. [`@` Has Three Meanings](#12--has-three-meanings)
13. [Symbols Inside Patterns](#13-symbols-inside-patterns)
14. [Arrows and Default Arguments](#14-arrows-and-default-arguments)
15. [Names That Carry a Meaning](#15-names-that-carry-a-meaning)
16. [Read the Whole Module](#16-read-the-whole-module)
17. [Quick Reference](#17-quick-reference)

## 1. Most Lines Are Calls

### One Line and Its Long Form

This is an ordinary line of Elixir:

```elixir
if ready, do: "go", else: "wait"
```

It looks like a statement with the keywords `if`, `do` and `else`. But Elixir reads it as a call of `if` with two arguments. You can write the same call with all its parentheses, brackets and braces:

```elixir
if(ready, [{:do, "go"}, {:else, "wait"}])
```

Both lines work, and both give the same result:

```elixir
ready = true

if ready, do: "go", else: "wait"
#=> "go"

if(ready, [{:do, "go"}, {:else, "wait"}])
#=> "go"
```

![The line if ready, do: "go", else: "wait" above its long form if(ready, [{:do, "go"}, {:else, "wait"}]). Each part of the line is above the same part of the long form. The word if is the name of the call. The word ready is argument 1. The parts do: "go" and else: "wait" are two tuples in one list, and this list is argument 2.](images/one-call.svg)

The second line shows the parts that the first line hides:

- **The parentheses** of the call. `if` gets two arguments.
- **A list**, in brackets. The list is the second argument.
- **Two tuples**, in braces. A tuple is a group of values with a fixed size.
- **Two atoms**, `:do` and `:else`. An atom is a constant whose value is its own name. It is close to a member of an enum.

This tutorial calls the first line a short form, and the second line its long form. Nobody writes the long form in a real program, but you need it to understand what a line does.

### Why Elixir Has Short Forms

Elixir has only 15 reserved words (section 5), so most other words, such as `if`, `def` and `defmodule`, are names of functions and macros. A macro is like a function, but the compiler calls it: the macro gets code, and returns other code. The short forms leave out the signs of the call, so a call of a macro looks like a part of the language.

Libraries use this too. This code is from a web application with Phoenix, the web framework of Elixir. It sends a `GET` request for the path `/` to a function `home`:

```elixir
scope "/", ShopWeb do
  get "/", PageController, :home
end
```

`ShopWeb` and `PageController` are names of modules. `scope` and `get` are not keywords. They are macros of Phoenix, and the code is two calls, one inside the other:

```elixir
scope("/", ShopWeb, [do: get("/", PageController, :home)])
```

The long form helps you in two ways:

- **You can find each word.** `h if` in IEx, the interactive shell of Elixir, shows the documentation of `if`. The documentation of Phoenix describes `scope` and `get`.
- **You can count the arguments.** Elixir names a function with its number of arguments, its arity. The error `undefined function if/1` is about a call of `if` with one argument. The second argument went to another call.

### The Goal

This is a complete Elixir module. You do not have to understand it now. Each section explains a part of it, and section 16 reads it from the first line to the last:

```elixir
defmodule PriceList do
  @currencies ~w(AUD USD)

  def parse(text, currency \\ "AUD") when currency in @currencies do
    text
    |> String.split("\n", trim: true)
    |> Enum.map(&parse_line(&1, currency))
  end

  defp parse_line(line, currency) do
    case String.split(line, ",") do
      [name, price] -> {:ok, %{name: name, price: price <> " " <> currency}}
      _ -> {:error, line}
    end
  end
end
```

`PriceList.parse/2` gets a text with one product on each line, and a currency. It returns one result for each line. Here, the second line has no price:

```elixir
iex> PriceList.parse("Pen,250\nInk")
[ok: %{name: "Pen", price: "250 AUD"}, error: "Ink"]
```

`iex>` marks the input for IEx, and the next line is the output. Even this output has a short form. To read it, and to read the module, you must know which signs the text leaves out, and where they belong.

## 2. The Five Short Forms

The line of section 1 hides its parentheses, its brackets and its braces all at once. Five short forms do this, and each one has a rule:

| | Short form | Long form | Rule |
| --- | --- | --- | --- |
| 1 | `IO.puts "hi"` | `IO.puts("hi")` | The parentheses around the arguments of a call are optional. |
| 2 | `[do: 1, else: 2]` | `[{:do, 1}, {:else, 2}]` | A keyword list is a list of tuples with two elements. The first element of each tuple is an atom. |
| 3 | `f(a, do: 1)` | `f(a, [do: 1])` | When a keyword list is the last argument, its brackets are optional. |
| 4 | `f a do 1 end` | `f(a, [do: 1])` | A `do ... end` block is a keyword list with the key `:do`. It is the last argument. |
| 5 | `a > b` | `Kernel.>(a, b)` | An operator is a call to a function or a macro. |

`Kernel` is the module with the basic functions and macros of Elixir. Each module gets them without a prefix, so you write `if` and `>` and not `Kernel.if` and `Kernel.>`.

### One `if`, Step by Step

An `if` on more than one line uses four of the five forms. This code takes them away one at a time:

```elixir
# What you write:
if count > 0 do
  :some
else
  :none
end

# Short form 4: do ... else ... end becomes a keyword list.
if count > 0, do: :some, else: :none

# Short form 3: the brackets come back.
if count > 0, [do: :some, else: :none]

# Short form 1: the parentheses come back.
if(count > 0, [do: :some, else: :none])

# Short form 2: the keyword list becomes a list of tuples.
if(count > 0, [{:do, :some}, {:else, :none}])
```

All five versions are the same call. Short form 5 also applies: `count > 0` calls `Kernel.>/2`. You can write this call in the long form too:

```elixir
iex> Kernel.>(3, 0)
true
```

### More Lines in the Long Form

The same rules give the long form of these lines. The last column names the short forms 1 to 4 that the line uses:

| You write | The long form | Short forms |
| --- | --- | --- |
| `String.split(text, ",", trim: true)` | `String.split(text, ",", [{:trim, true}])` | 2, 3 |
| `def double(x), do: x * 2` | `def(double(x), [{:do, x * 2}])` | 1, 2, 3 |
| `for {name, stock} <- products, stock > 0, do: name` | `for({name, stock} <- products, stock > 0, [{:do, name}])` | 1, 2, 3 |
| `from p in Product, where: p.stock < 10, select: p.name` | `from(p in Product, [{:where, p.stock < 10}, {:select, p.name}])` | 1, 2, 3 |
| `use ShopWeb, :controller` | `use(ShopWeb, :controller)` | 1 |

`for` builds a list (section 14). `from` is a macro of Ecto, the database library of Elixir, and makes a query. `use` adds code to a module (section 8).

### See the Long Form Yourself

Elixir can show you that two pieces of code are the same call. Before any code runs, the parser turns your text into a tree of Elixir data: the abstract syntax tree (AST). The short forms exist only in the text, so two spellings of the same call give the same tree.

`quote` returns the tree of a piece of code. If two pieces of code give equal trees, the compiler gets the same code from both. In this example, `IO.puts` prints a line of text. A line with `...>` continues the input of the line before it:

```elixir
iex> short = quote do
...>   IO.puts "hi"
...> end
iex> long = quote do
...>   IO.puts("hi")
...> end
iex> short == long
true
```

This is the check for the `if`. It compares the first version and the last version:

```elixir
iex> count = 3
iex> first = quote do
...>   if count > 0 do
...>     :some
...>   else
...>     :none
...>   end
...> end
iex> last = quote do: if(count > 0, [{:do, :some}, {:else, :none}])
iex> first == last
true
iex> if(count > 0, [{:do, :some}, {:else, :none}])
:some
```

For short forms 1 to 4, the short form and the long form give the same tree. Short form 5 is different. The parser writes `a > b` as a call with the name `>`, and `Kernel.>(a, b)` as a call of the function `>` in the module `Kernel`. The two trees are different, but the compiler makes the same code from them.

`Code.string_to_quoted!/1` parses a string in the same way, and `Macro.to_string/1` turns a tree back into text. You do not have to read this tree to follow the tutorial:

```elixir
iex> Code.string_to_quoted!("IO.puts \"hi\"")
{{:., [line: 1], [{:__aliases__, [line: 1], [:IO]}, :puts]}, [line: 1], ["hi"]}
iex> Macro.to_string(quote(do: IO.puts "hi"))
"IO.puts(\"hi\")"
```

Each node of the tree is a call, a variable or a literal. A call is a tuple with three elements: `{name, metadata, arguments}`. In this tree, the name of the call is a call too: the node `{:., ...}` joins the module `IO` and the function name `:puts`. The metadata holds the line number and other facts for the compiler. The [tutorial on macros](../elixir-macros/index.md#2-code-is-data-quote-and-unquote) explains the tree in detail.

`quote` and `Code.string_to_quoted!/1` put different metadata into the nodes, and `==` compares the metadata too. So compare two trees only when the same function made them.

### The Order of the Next Sections

The next sections take one form at a time, and use `PriceList` of section 1. A `do` block is a keyword list, so the keyword list comes before the block:

| Short form | In `PriceList` | Section |
| --- | --- | --- |
| 1, no parentheses | `def parse(...) do`, `case ... do` | 3 |
| 2 and 3, keyword lists | `trim: true` | 4 |
| 4, `do` blocks | `defmodule PriceList do` | 5 |
| 5, operators | `\|>`, `<>`, `in` | 6 |

Section 7 puts the five forms together, and section 8 reads the code of libraries with them. Sections 9 to 15 then explain the symbols that are left:

| Symbol | In `PriceList` | Section |
| --- | --- | --- |
| The dot | `String.split(...)` | 9 |
| `&` and `&1` | `&parse_line(&1, currency)` | 10 |
| `~` | `~w(AUD USD)` | 11 |
| `@` | `@currencies` | 12 |
| Patterns | `[name, price]` | 13 |
| `->` and `\\` | `currency \\ "AUD"` | 14 |
| Names such as `_` | `_ -> {:error, line}` | 15 |

Short form 1 says that the parentheses of a call are optional. It does not say where the arguments end when the parentheses are not there.

## 3. Optional Parentheses

Short form 1 is the reason that Elixir code seems to have many keywords: a call without parentheses looks like a statement. In `PriceList`, `defmodule`, `def` and `case` are such calls. This section shows when you write the parentheses, and how the parser finds the end of the arguments.

### When to Write the Parentheses

All these calls have no parentheses: `IO.puts "hi"`, `def greet(name) do`, `case value do`, and `plug :accepts, ["html"]` from Phoenix. The parser accepts each call in both forms, so the choice is only a matter of style. `mix format`, the formatter of Elixir, makes this choice: it adds parentheses to each call, with two exceptions:

1. A call with a `do ... end` block, such as `scope "/", ShopWeb do`, keeps no parentheses.
2. A call with no module name in front, such as `plug :accepts`, keeps no parentheses when its name and arity are in the list `locals_without_parens`.

The formatter has its own list, with `def`, `defmodule`, `if`, `use`, `import`, `alias`, `test`, `assert`, `config` and other names of Elixir and ExUnit. A library exports more names in its `.formatter.exs`. Phoenix exports `plug`, `get`, `pipe_through` and `live`, and Ecto exports `field`, `belongs_to` and `from`. `import_deps: [:ecto, :phoenix]` in the `.formatter.exs` of your project imports these lists.

`Code.format_string!/2` formats the code in a string. In this example, `|>` gives the result on its left to the function on its right, and `IO.iodata_to_binary/1` makes one string from it:

```elixir
iex> Code.format_string!("IO.puts \"hi\"") |> IO.iodata_to_binary()
"IO.puts(\"hi\")"
iex> Code.format_string!("plug :accepts, [\"html\"]") |> IO.iodata_to_binary()
"plug(:accepts, [\"html\"])"
iex> Code.format_string!("plug :accepts, [\"html\"]", locals_without_parens: [plug: 2]) |> IO.iodata_to_binary()
"plug :accepts, [\"html\"]"
```

Write parentheses in your own calls. Leave them out only where the formatter leaves them out.

A call with no arguments always needs the parentheses: `hello()`. Without them, the compiler reads `hello` as a variable, and the compile fails with `undefined variable "hello"`. A function head with no arguments is different: `def hello, do: :world` is the usual form.

### A Call Without Parentheses Takes Everything to Its Right

Without parentheses, the parser cannot see where the arguments of a call end. So it gives the call everything to its right, up to the end of the expression. Then an operator after the arguments goes inside the last argument.

Three parts of these lines come in later sections. `<>` joins two strings. `|>`, the pipe, gives the value on its left to the call on its right, as the first argument. `fn n -> n * 2 end` is a function without a name:

| You write | The parser reads | Result |
| --- | --- | --- |
| `IO.puts "a" <> "b"` | `IO.puts("a" <> "b")` | prints `ab` |
| `String.upcase "abc" \|> String.reverse()` | `String.upcase("abc" \|> String.reverse())` | `"CBA"` |
| `Enum.map [1, 2], fn n -> n * 2 end \|> Enum.sum()` | `Enum.map([1, 2], fn n -> n * 2 end \|> Enum.sum())` | raises `Protocol.UndefinedError` |
| `Enum.map([1, 2], fn n -> n * 2 end) \|> Enum.sum()` | the same, because the parentheses close `Enum.map` | `6` |

In the third line, the pipe sends the function, not the list, to `Enum.sum/1`. In the fourth line, the pipe gets the result of the map.

You can find the arguments of each call now. One argument in `PriceList` still does not look like a value: `trim: true`, in the call of `String.split`.

## 4. Keyword Lists and the Two Places of the Colon

`trim: true` is a keyword list without its brackets, so it uses short forms 2 and 3. In `String.split("Pen,250\nInk", "\n", trim: true)`, this list is the last argument. This section shows how to read the colons, and how a function uses such a list.

### The Colon Before or After the Name

The colon makes an atom: a constant whose value is its own name. The position of the colon depends on the context. `%{ok: 1}` in this table is a map: keys with their values, like a `dict` in Python, a `map` in Go or a `Dictionary` in C#:

| Code | Colon | Value |
| --- | --- | --- |
| `:ok` | before the name | the atom `:ok` |
| `[ok: 1]` | after the name, as a key | `[{:ok, 1}]` |
| `%{ok: 1}` | after the name, as a key | `%{:ok => 1}` |
| `:math.pi()` | before the name of an Erlang module | a call to the Erlang module `:math` |

```elixir
iex> [ok: 1] == [{:ok, 1}]
true
iex> %{name: "Ann"} == %{:name => "Ann"}
true
iex> :math.pi()
3.141592653589793
```

IEx also prints a list of such tuples in the short form. This is why section 1 showed `[ok: %{name: "Pen", price: "250 AUD"}, error: "Ink"]`. The value is a list of two tuples, `{:ok, %{...}}` and `{:error, "Ink"}`.

The key syntax with the colon after the name works only for atom keys. Other keys use `=>`:

```elixir
iex> %{"name" => "Ann", 1 => :one}
%{1 => :one, "name" => "Ann"}
```

### Rules for Keyword Syntax

- **Keyword entries come last.** `[{:a, 1}, b: 2]` is correct. `[b: 2, {:a, 1}]` is a syntax error: `unexpected expression after keyword list. Keyword lists must always come last in lists and maps.` The same rule applies to maps: `%{"a" => 1, b: 2}` is correct, and `%{b: 2, "a" => 1}` is a syntax error.
- **Quotes do not make a string key.** This is a trap for Python and JavaScript developers. In Python, `{"name": "Ann"}` has a string key. In Elixir, `%{"name": "Ann"}` is a map with the atom key `:name`, and the compiler warns: `found quoted keyword "name" but the quotes are not required`. Quotes are only for an atom that has spaces or other special characters, such as `["my key": 1]`.

  ```elixir
  iex> %{"name": "Ann"} == %{name: "Ann"}
  true
  ```

- **A keyword list keeps the order and accepts the same key twice.** A map does not. `Keyword.get/2` returns the first value for a key, and `Map.new/1` keeps the last value:

  ```elixir
  iex> options = [limit: 2, limit: 1]
  iex> Keyword.get(options, :limit)
  2
  iex> Keyword.get_values(options, :limit)
  [2, 1]
  iex> Map.new(options)
  %{limit: 1}
  ```

### A Function Reads Its Options Itself

In Python, the signature of a function names its keyword arguments, and Python checks the names at each call. Python raises a `TypeError` for a name that it does not know:

```python
def join(items, separator=", ", limit=None):
    return separator.join(items[:limit])

join(["pen"], sep="/")
# TypeError: join() got an unexpected keyword argument 'sep'
```

In Elixir, all options are one argument: a list. The function decides which keys it reads, so nothing checks the other keys. `String.split/3` reads the key `:trim`, which removes the empty strings from the result. Here, the first call has a typo in the name of the option:

```elixir
iex> String.split("Pen,250\n\nInk", "\n", trimm: true)
["Pen,250", "", "Ink"]
iex> String.split("Pen,250\n\nInk", "\n", trim: true)
["Pen,250", "Ink"]
```

The typo gives no error, and the empty line stays in the result. To prevent this, a function must check the names of its options. `Listing.join/2` does it with `Keyword.validate!/2`:

```elixir
defmodule Listing do
  def join(items, options \\ []) do
    options = Keyword.validate!(options, separator: ", ", limit: nil)

    items
    |> Enum.take(options[:limit] || length(items))
    |> Enum.join(options[:separator])
  end
end
```

```elixir
iex> Listing.join(["pen", "ink", "cap"], separator: " / ", limit: 2)
"pen / ink"
iex> Listing.join(["pen", "ink"])
"pen, ink"
iex> Listing.join(["pen"], sep: "/")
** (ArgumentError) unknown keys [:sep] in [sep: "/"], the allowed keys are: [:separator, :limit]
```

- `options \\ []` gives the argument a default value, so a call can leave out the options (section 14).
- `Keyword.validate!/2` adds the default values. It raises for an unknown key and for a key that appears twice.
- `options[:limit]` reads a key with the access syntax. It returns `nil` for a key that is not in the list.
- `options[:limit] || length(items)` is the limit, or the number of items when the limit is `nil` (section 6).

Many functions read their options with `Keyword.get/3` and do not check the keys. C# checks named arguments when the code compiles. Go options are often functions, such as `WithTimeout(5*time.Second)`, so the Go compiler checks their names.

### Where Keyword Lists Appear

| Code | The keyword list |
| --- | --- |
| `String.split(text, ",", trim: true)` | the options of a function |
| `GenServer.start_link(__MODULE__, arg, name: __MODULE__)` | the options of a function |
| `config :shop, Shop.Repo, pool_size: 10` | the values of a configuration |
| `from p in Product, where: p.stock < 10, select: p.name` | the clauses of an Ecto query |
| `if x, do: 1, else: 2` | the branches of `if` |

The last row has the form of the first line of this tutorial. But most Elixir code writes `do` and `end` there, with no colon, no comma and no bracket.

## 5. `do ... end` in Detail

Short form 4 hides the same kind of list: a `do ... end` block is a keyword list too. This section shows what follows from that, why `if` must be a macro, and one frequent trap.

### A Block Is the Value of the `:do` Key

Any call can take a `do ... end` block, also a call of an ordinary function. `Echo.value/1` returns its argument without a change:

```elixir
defmodule Echo do
  def value(argument), do: argument
end
```

```elixir
iex> Echo.value do
...>   1 + 2
...> end
[do: 3]
```

The function got `[do: 3]`, a keyword list. The block has no special meaning: Elixir ran the code of the block, and the function got the value.

Kotlin, Swift and Ruby have a similar syntax: the function gets the block that follows the call. In these languages, the block is a closure that the function can call later. In Elixir, the block is code. A function gets the value of that code, and a macro gets the code itself. Python, Go and C# have no such syntax.

### Why `if` Is a Macro and Not a Function

A function gets its arguments as values, so Elixir runs the code of each argument before the call. With `do ... else ... end`, a function then gets the values of both branches:

```elixir
iex> Echo.value do
...>   :then
...> else
...>   :otherwise
...> end
[do: :then, else: :otherwise]
```

So both branches ran. For `if`, this is wrong, because only one branch must run. `MyIf` shows the two ways to write an `if`. The macro uses these words:

- `quote` returns the code in its block. `unquote(x)` puts the code that `x` holds into this block.
- `case` compares a value with each of its lines, from top to bottom, and runs the code after the `->` of the first line that matches (section 13). `when` adds a condition to a line, and `_` matches any value.

```elixir
defmodule MyIf do
  def function_if(condition, branches) do
    if condition, do: branches[:do], else: branches[:else]
  end

  defmacro macro_if(condition, do: then_code, else: else_code) do
    quote do
      case unquote(condition) do
        value when value in [false, nil] -> unquote(else_code)
        _ -> unquote(then_code)
      end
    end
  end
end
```

- `function_if/2` is a function. It gets the values of both branches and returns one of them. The result is correct, but the code of both branches ran before the call.
- `macro_if/2` is a macro. It gets the code of the condition and the code of the branches, not their values. It returns a `case`, and the compiler puts that `case` in place of the call. When the program runs, only the branch that matches runs.

`require` lets the code after it call the macros of a module:

```elixir
iex> require MyIf
iex> MyIf.macro_if 1 > 2 do
...>   :yes
...> else
...>   :no
...> end
:no
```

An `IO.puts` in each branch shows which code runs:

```elixir
MyIf.function_if true do
  IO.puts("then branch ran")
  :then
else
  IO.puts("else branch ran")
  :else
end
```

| The call, with the condition `true` | Prints | Returns |
| --- | --- | --- |
| `MyIf.function_if` | `then branch ran` and `else branch ran` | `:then` |
| `MyIf.macro_if` | `then branch ran` | `:then` |
| `if` | `then branch ran` | `:then` |

In Go and C#, `if` is a statement in the grammar of the language. But in Elixir, `if` is a macro in `Kernel`, so `h if` in IEx shows its documentation, as for any other macro or function.

A Python decorator looks similar, but it is not a macro. Python runs the decorator when it runs the `def` statement, and the decorator gets a function object. An Elixir macro runs when the code compiles, and it gets the code as a tree. The [tutorial on macros](../elixir-macros/index.md#3-a-macro-turns-code-into-other-code) shows how a macro works.

### The Real Keywords

The syntax reference of Elixir lists only 15 reserved words:

```text
true  false  nil  when  and  or  not  in  fn  do  end  catch  rescue  after  else
```

The other words that look like keywords belong to one of three groups:

| Group | Examples | Your own version |
| --- | --- | --- |
| Special forms: the compiler implements them | `case`, `cond`, `for`, `with`, `try`, `receive`, `import`, `alias`, `require`, `quote`, `=`, `^`, `&`, `.`, `{}`, `%{}`, `<<>>`, `__MODULE__` | Not possible |
| Macros and functions in `Kernel` | `if`, `unless`, `def`, `defp`, `defmodule`, `defstruct`, `use`, `@`, `\|>`, `&&`, `\|\|`, `<>`, `..`, `raise`, `+`, `==` | Possible: `import Kernel, except: [if: 2]` removes the `Kernel` version from your module |
| Macros and functions in libraries | `pipeline`, `plug`, `scope`, `get` (Phoenix); `schema`, `field`, `from` (Ecto); `test`, `describe`, `assert` (ExUnit); `config` (a function of `Config`) | Possible |

`Kernel.SpecialForms.__info__(:macros)` lists the special forms, and `Kernel.__info__(:macros)` lists the macros of `Kernel`.

### Trap: the Block Goes to the Outermost Call

A `do ... end` block always becomes the last argument of the outermost call without parentheses:

```elixir
IO.inspect if true do
  :a
end
```

```text
error: undefined function if/1 (there is no such import)
```

The parser reads this code as `IO.inspect(if(true), [do: :a])`. The block went to `IO.inspect`, and `if` got only one argument. Add parentheses to give the block to `if`:

```elixir
IO.inspect(if true do
  :a
end)
```

![Two parse trees for the same line. Top: IO.inspect if true do :a end. The do block attaches to the outermost call without parentheses, IO.inspect, which gets two arguments: if(true) and [do: :a]. The call if(true) has one argument, and the compile fails with undefined function if/1. Bottom: IO.inspect(if true do :a end). The parentheses close IO.inspect, so the block goes to if, which gets two arguments: true and [do: :a]. IO.inspect gets one argument and prints :a.](images/block-goes-outermost.svg)

The same error happens without the comma. `if x do: 2` is `if(x([do: 2]))`: the parser reads `x do: 2` as a call of `x` with a keyword list. The comma in `if x, do: 2` makes the keyword list the second argument of `if`.

| You write | The parser reads | Result |
| --- | --- | --- |
| `if x, do: 2` | `if(x, [do: 2])` | correct |
| `if x do 2 end` | `if(x, [do: 2])` | correct |
| `if x do: 2` | `if(x([do: 2]))` | error: `undefined function if/1` |
| `IO.inspect if x do 2 end` | `IO.inspect(if(x), [do: 2])` | error: `undefined function if/1` |
| `IO.inspect(if x do 2 end)` | `IO.inspect(if(x, [do: 2]))` | correct |
| `IO.inspect if(x, do: 2)` | `IO.inspect(if(x, [do: 2]))` | correct |

### More Keys: `else`, `rescue`, `catch`, `after`

A block can have more sections. Each section becomes one more key in the keyword list:

```elixir
try do
  risky()
rescue
  error -> {:error, error}
after
  cleanup()
end

# The same tree:
try([do: risky(), rescue: (error -> {:error, error}), after: cleanup()])
```

The value of `rescue:` is a list of clauses. In the long form, `(error -> {:error, error})` writes this list: clauses with `->`, inside parentheses. The two forms give the same tree, and the long form compiles and runs.

`def` also accepts the keys of `try`. You can put `rescue`, `catch` and `after` directly in a function, and Elixir puts the body into a `try`:

```elixir
defmodule SafeParse do
  def integer(text) do
    {:ok, String.to_integer(text)}
  rescue
    ArgumentError -> {:error, :not_an_integer}
  end
end
```

```elixir
iex> SafeParse.integer("42")
{:ok, 42}
iex> SafeParse.integer("forty-two")
{:error, :not_an_integer}
```

### The One-Line Form and the Guard

`, do:` and `do ... end` give the same tree. Use `, do:` for one short expression, and a block for more. These two definitions are the same code:

```elixir
def add(a, b), do: a + b

def add(a, b) do
  a + b
end
```

A function can have more than one `def` with the same name and the same number of arguments. Each `def` is a **clause** of the function, and Elixir runs the first clause that accepts the arguments. In Python, the second `def` replaces the first one.

A **guard** is a condition on a clause. It stands in the head, after the name and the arguments, with the word `when`. The clause accepts the arguments only when its guard is true. If no clause accepts them, the call raises `FunctionClauseError`.

`when` is an operator, and it takes the head and the guard as its two arguments. The whole `when` expression is the first argument of `def`. Here, `is_binary/1` checks that `name` is a string:

```elixir
def greet(name) when is_binary(name) do
  "Hello, " <> name
end

# The same tree:
def(greet(name) when is_binary(name), [{:do, "Hello, " <> name}])
```

This long form is not complete yet. `<>` still stands between its two arguments, and nothing shows that it is a call.

## 6. Operators Are Calls

`<>` is an operator, and the last short form is about operators: an operator between two values is a call with two arguments. `PriceList` has three of them: `|>`, `<>` and `in`. This section shows how to read them, and which operators work differently from your language.

### Operators Are Functions and Macros in `Kernel`

```elixir
iex> Kernel.+(1, 2)
3
iex> Kernel.<>("a", "b")
"ab"
```

`+`, `-`, `==`, `<`, `++`, `--`, `=~` and `not` are functions in `Kernel`. `|>`, `&&`, `||`, `!`, `and`, `or`, `in`, `<>` and `..` are macros. They run when the code compiles, and return other code. `Kernel.__info__(:functions)` and `Kernel.__info__(:macros)` give the two lists.

Elixir has no operator overloading, so `+` works only on numbers, and `"a" + "b"` raises `ArithmeticError`. A struct is a map with a fixed set of keys that belongs to a module, such as `%User{}`. It cannot give `+` a new meaning, as `__add__` does in Python or `operator +` does in C#.

### The Pipe Is a Macro

`x |> f(y)` becomes `f(x, y)` when the code compiles, so the pipe has no cost at run time:

```elixir
iex> piped = quote do: text |> String.upcase()
iex> Macro.to_string(Macro.expand_once(piped, __ENV__))
"String.upcase(text)"
```

`Macro.expand_once/2` runs one macro and returns the code that it makes.

The pipe puts the value on its left into the first argument. Therefore the functions of the standard library take the main data as their first argument: `String.split(text, ",")`, `Enum.map(list, fun)`, `Map.put(map, key, value)`. Python and C# chain the methods of an object, as in `text.strip().upper()`. Elixir has no methods, so the pipe does the same job with functions: `text |> String.trim() |> String.upcase()`.

To pipe a value into an anonymous function, use `then/2`: `value |> then(fn x -> x * 2 end)`.

### Operators That Work Differently

| Operator | Meaning | Example | Python, Go or C# |
| --- | --- | --- | --- |
| `/` | division, always a float | `4 / 2` is `2.0` | Go and C# give an integer for two integers. Python 3 also gives a float |
| `div/2`, `rem/2` | integer division and remainder | `div(7, 2)` is `3` | `//` and `%` in Python, `/` and `%` in Go and C# |
| `//` | the step of a range, not a division | `1..10//3` is 1, 4, 7, 10 | Python uses `//` for integer division |
| `\|>` | puts the left value as the first argument | `text \|> String.trim()` | a method chain in Python and C# |
| `<>` | joins two strings | `"a" <> "b"` | `+` |
| `++` | joins two lists | `[1] ++ [2]` | `+` in Python, `append` in Go, `Concat` in C# |
| `--` | removes the first match of each element | `[1, 2, 3, 2] -- [2]` is `[1, 3, 2]` | none |
| `..` | a range | `1..10` | `range(1, 11)` in Python, `Enumerable.Range(1, 10)` in C# |
| `=~` | matches a regular expression, or contains a string | `"hello" =~ ~r/l+/` | `re.search` in Python, `Regex.IsMatch` in C# |
| `in` | checks if a value is in a list or a range | `x in [1, 2]`, `x not in 1..9` | `in` in Python, `slices.Contains` in Go, `Contains` in C# |
| `===` | equal, and of the same number type | `1 === 1.0` is `false` | none |
| `and`, `or`, `not` | boolean operators. The left side of `and` and `or`, and the value of `not`, must be a boolean | `x > 0 and y > 0` | `&&`, `\|\|`, `!` |
| `&&`, `\|\|`, `!` | operators for any value. Only `nil` and `false` count as false | `name \|\| "anonymous"` | `or` in Python, `??` in C# |

Elixir has no `x++`, no `+=` and no ternary operator. Write `x = x + 1`, and `if c, do: a, else: b`.

```elixir
iex> {7 / 2, div(7, 2), rem(7, 2), 4 / 2}
{3.5, 3, 1, 2.0}
iex> [1, 2, 3, 2] -- [2]
[1, 3, 2]
iex> Enum.to_list(1..10//3)
[1, 4, 7, 10]
iex> {1 == 1.0, 1 === 1.0}
{true, false}
iex> 3 in 1..9
true
```

### Only `nil` and `false` Are False

`&&`, `||` and `!` accept any value. Only `nil` and `false` count as false, so `0`, `""` and `[]` count as true. This is a trap for Python developers: Python counts `0`, `""` and `[]` as false, so `x or "default"` in Python and `x || "default"` in Elixir give different results.

```elixir
iex> {0 || 5, "" || "default", nil || "default", false || "default"}
{0, "", "default", "default"}
iex> 0 or "default"
** (BadBooleanError) expected a boolean on left-side of "or", got:
...
```

`and` and `or` need a boolean on the left side, and raise `BadBooleanError` for any other value. `not` needs a boolean too, and raises `ArgumentError`. `??` in C# returns the right side only for `null`. `||` in Elixir returns the right side for `nil` and for `false`.

| The value `v` | `v \|\| "default"` in Elixir | `v or "default"` in Python |
| --- | --- | --- |
| `nil`, or `None` in Python | `"default"` | `"default"` |
| `false` | `"default"` | `"default"` |
| `0` | `0` | `"default"` |
| `""` | `""` | `"default"` |
| `[]` | `[]` | `"default"` |
| `"Ann"` | `"Ann"` | `"Ann"` |

You know the long form of each short form now, one form at a time. Real code uses all five in the same lines.

## 7. The Five Forms Together

This section writes a whole module without any short form, and shows where each form goes when the code compiles.

### A Full Module in the Long Form

The words `defmodule` and `def` are calls too, so a whole module has a long form. These two modules compile to the same code. The first module uses the short forms, and the second module uses none:

```elixir
defmodule Greeter do
  def greet(name) do
    if name == "" do
      "Hello!"
    else
      "Hello, " <> name <> "!"
    end
  end
end
```

```elixir
defmodule(LongGreeter, [
  {:do,
   def(greet(name), [
     {:do,
      if(Kernel.==(name, ""), [
        {:do, "Hello!"},
        {:else, Kernel.<>("Hello, ", Kernel.<>(name, "!"))}
      ])}
   ])}
])
```

```elixir
iex> Greeter.greet("Ann")
"Hello, Ann!"
iex> LongGreeter.greet("Ann")
"Hello, Ann!"
iex> LongGreeter.greet("")
"Hello!"
```

- `defmodule` is a macro with two arguments: a name and a keyword list.
- `def` is a macro with two arguments: the function head and a keyword list. The head `greet(name)` looks like a call, but `def` reads it as data. Nothing calls `greet` at this point.
- `if` is a macro with two arguments: a condition and a keyword list with the keys `:do` and `:else`.

The compiler writes the same code for `greet/1` in both modules. `mix format` keeps the long module as it is. The formatter removes the brackets of a last keyword list in keyword syntax, as in `if(x, [do: 1])`. It does not change a tuple into keyword syntax.

### Where Each Short Form Goes

The short forms are only for the reader: the compiler never sees four of them. Elixir handles your code in three steps:

![Four stages from left to right: the source text, the parser, macro expansion and the compiler. The parser removes short forms 1 to 4: optional parentheses, keyword syntax, optional brackets and do-end blocks. It writes each operator as a call with the operator as its name, which is short form 5. Macro expansion runs if, def, the pipe and the DSL macros of libraries. The compiler finds the function behind each call that is left, for example Kernel.> for the operator >, and writes BEAM bytecode. This tutorial is about the parser, and the tutorial on macros is about macro expansion.](images/where-short-forms-go.svg)

1. The parser reads the text. It removes the optional parentheses, the keyword syntax, the optional brackets and the `do ... end` blocks (short forms 1 to 4). It writes each operator as a call with the operator as its name (short form 5).
2. Macro expansion runs the macros. `if`, `def`, `|>` and most special words of libraries, such as `scope`, are macros. Each macro returns other code.
3. The compiler finds the function behind each call that is left. For `>`, it finds `Kernel.>/2`, because Elixir imports `Kernel` into each module. Then it writes bytecode for the BEAM, the virtual machine of Elixir.

This tutorial is about step 1: how to read the text as calls. The [tutorial on macros](../elixir-macros/index.md#3-a-macro-turns-code-into-other-code) is about step 2.

<details class="deep">
<summary><strong>Deep dive: the Erlang code of <code>greet/1</code>.</strong> What <code>if</code>, <code>==</code> and <code>&lt;&gt;</code> become after macro expansion and compilation.</summary>

### The Erlang Code of greet/1

The Elixir compiler translates the expanded code into Erlang code, and then into BEAM bytecode. The `.beam` file keeps debug information, and Elixir can make the Erlang code from it. `:beam_lib.chunks/2` reads the debug information, and `:erl_pp.form/1` prints the Erlang code. `Greeter` and `LongGreeter` give the same code:

```erlang
greet(_name@1) ->
    case _name@1 == <<>> of
        false ->
            <<"Hello, ",_name@1/binary,"!">>;
        true ->
            <<"Hello!">>
    end.
```

- `if` became a `case`. The macro `Kernel.if/2` returns a `case` that sends `false` and `nil` to the `else` value. The compiler knows that `==` returns only `true` or `false`, so it tests only these two values.
- `==` became the Erlang operator `==`. No function call happens at run time.
- The two `<>` became one binary with three parts, so the code builds the string in one step.
- The variable `name` became the Erlang variable `_name@1`.

</details>

All calls in `Greeter` go to Elixir itself. The router of section 1 is different: `scope` and `get` are not words of Elixir, and the code looks like another language.

## 8. Read a DSL as Calls

The Phoenix router is a DSL. A DSL (domain-specific language) is a small language for one job, such as the routes of a web application or the columns of a table. In Elixir, a DSL is a set of macros, so the five forms are enough to read it. Each line is a call:

| You read | The call | From |
| --- | --- | --- |
| `pipeline :browser do ... end` | `pipeline(:browser, [do: ...])` | Phoenix router |
| `plug :accepts, ["html"]` | `plug(:accepts, ["html"])` | Phoenix router |
| `scope "/", ShopWeb do ... end` | `scope("/", ShopWeb, [do: ...])` | Phoenix router |
| `get "/", PageController, :home` | `get("/", PageController, :home)` | Phoenix router |
| `live "/counter", CounterLive` | `live("/counter", CounterLive)` | Phoenix LiveView router |
| `schema "products" do ... end` | `schema("products", [do: ...])` | Ecto schema |
| `field :price, :decimal` | `field(:price, :decimal)` | Ecto schema |
| `belongs_to :user, User` | `belongs_to(:user, User)` | Ecto schema |
| `describe "area" do ... end` | `describe("area", [do: ...])` | ExUnit |
| `test "adds one" do ... end` | `test("adds one", [do: ...])` | ExUnit |
| `config :shop, Shop.Repo, pool_size: 10` | `config(:shop, Shop.Repo, [pool_size: 10])` | `Config`, a function |
| `use ShopWeb, :controller` | `require ShopWeb`, then `ShopWeb.__using__(:controller)` | `Kernel.use/2` |

In each row except the last one, the left column and the middle column give the same tree. The last row is different: the middle column shows what the macro `use` returns.

![On the left, a Phoenix router as you write it: scope "/", ShopWeb do, with pipe_through :browser and get "/", PageController, :home inside the block. On the right, the same code as calls: scope("/", ShopWeb, [do: block]), where the block holds pipe_through(:browser) and get("/", PageController, :home). Arrows link each line to its call. Below, a note: each call is a macro of Phoenix.Router. The macros store the routes in a module attribute when the router compiles, and a before_compile hook writes the functions that match a request.](images/router-as-calls.svg)

The macros of Phoenix run when the router compiles. Each route macro adds the route to the module attribute `@phoenix_routes`, a value that exists while the module compiles (section 12). At the end of the module, the `@before_compile` hook of `Phoenix.Router` reads the routes and writes the function `__match_route__/3`, with one clause for each route. You do not need these details to read a router. The [tutorial on macros](../elixir-macros/index.md#6-a-dsl-collects-values-then-writes-functions) builds a small DSL with the same pattern.

A Python developer knows a similar router from Flask: `@app.route("/")` above a function. The decorator runs when Python imports the module, and adds the function to a table in memory. Phoenix does this work when the code compiles. A wrong argument, such as a path that is not a string, stops the compile with `router paths must be strings`. When the program runs, a request finds its route through a function clause.

`use` needs a note. `use X, options` runs `require X`, and then calls the macro `X.__using__(options)`. That macro adds code to your module: imports, aliases, attributes and default functions. To see what `use` adds, read the `__using__/1` macro of the module. In a Phoenix project, `lib/shop_web.ex` holds the `__using__/1` macro of `ShopWeb`. The [tutorial on macros](../elixir-macros/index.md#4-use-inserts-code-at-its-line) shows each step of the expansion.

C# has one similar feature: LINQ query syntax. The compiler translates the query into method calls.

```csharp
// What you write
var names = from p in products where p.Stock < 10 select p.Name;

// What the compiler makes
var names = products.Where(p => p.Stock < 10).Select(p => p.Name);
```

The idea is the same: readable syntax that becomes calls. The difference is who defines the syntax. C# fixes the query keywords in the language. In Elixir, each library can add its own syntax with macros, because the short forms make each macro call look like a keyword.

## 9. The Dot

You can read each line as a call now. The sections from here to section 15 are about symbols inside the calls. The first one is the dot. In `String.split(line, ",")`, it stands between a module and a function, but it has other meanings too.

### The Dot Has Five Meanings

| Code | Meaning |
| --- | --- |
| `String.upcase("a")` | a call to a function in a module |
| `module.upcase("a")`, with `module = String` | a call to a function in the module that a variable holds |
| `map.key` | the value of an atom key in a map or a struct. It raises `KeyError` if the key is not present |
| `fun.(1)` | a call to an anonymous function (section 10) |
| `MyApp.Accounts.User` | one module name. The dots are part of the name |

```elixir
iex> module = String
iex> module.upcase("a")
"A"
iex> user = %{name: "Ann"}
iex> user.name
"Ann"
iex> user[:age]
nil
iex> user.age
** (KeyError) key :age not found in:
...
```

`map[:key]` is not the dot. It reads a key through `Access`, an interface that a module can implement, and it returns `nil` for a key that is not present. A struct does not implement `Access`, so `struct[:key]` raises `UndefinedFunctionError`. Use the dot for a struct.

### The Parentheses Decide: a Key or a Call

`user.name` and `module.upcase()` look alike. The parser writes both as the same node: a call of `.` with the left side and a name. The only difference is the metadata `no_parens: true` for the form without parentheses:

```elixir
iex> Code.string_to_quoted!("user.name")
{{:., [line: 1], [{:user, [line: 1], nil}, :name]}, [no_parens: true, line: 1],
 []}
iex> Code.string_to_quoted!("user.name()")
{{:., [line: 1], [{:user, [line: 1], nil}, :name]}, [line: 1], []}
```

When the compiler does not know the type of the left side, it writes a check that runs when the program runs. The parentheses select the meaning that works without a warning:

![A decision chart for the expression x.name. First question: what comes after the dot? A parenthesis directly after the dot, as in x.(1), calls an anonymous function. A name with parentheses, as in x.name(), means a call: if x holds a module, the function name/0 runs; if x holds a map, Elixir returns the value of the key and gives a deprecation warning. A name without parentheses, as in x.name, means a key: if x holds a map, Elixir returns the value of the key, or raises KeyError; if x holds a module, Elixir calls name/0 and gives a deprecation warning. Any other value raises BadMapError or an error about apply.](images/dot-decision.svg)

| You write | `x` holds a map | `x` holds a module | `x` holds `nil` |
| --- | --- | --- | --- |
| `x.name` | the value of the key `:name` | a call of `name/0`, with the warning `using map.field notation (without parentheses) to invoke function ... is deprecated` | raises `BadMapError` |
| `x.name()` | the value of the key, with the warning `using module.function() notation (with parentheses) to fetch map field :name is deprecated` | a call of `name/0` | raises `UndefinedFunctionError`, because `nil` is an atom, as a module name is |

When the type checker of Elixir 1.20 knows the type of the left side, it warns when the code compiles. This hint comes from a compile of `%{name: "Ann"}.name()`:

```text
hint: "var.field" (without parentheses) means "var" is a map() while "var.fun()" (with parentheses) means "var" is an atom()
```

<details class="deep">
<summary><strong>Deep dive: the check that the compiler writes for the dot.</strong> The Erlang code of <code>x.name</code> and <code>x.name()</code> when the type of <code>x</code> is not known.</summary>

### The Check That the Compiler Writes for the Dot

The debug information of a `.beam` file holds the Erlang code that the compiler made. This module has one function for each form of the dot:

```elixir
defmodule DotCheck do
  def field(user), do: user.name
  def call(module), do: module.name()
end
```

This is the Erlang code of both functions:

```erlang
field(_user@1) ->
    case _user@1 of
        #{name := _2} ->
            _2;
        _2 ->
            case elixir_erl_pass:no_parens_remote(_2, name) of
                {ok, _1} ->
                    _1;
                {error, _1} ->
                    error(_1)
            end
    end.

call(_module@1) ->
    case _module@1 of
        #{name := _2} ->
            elixir_erl_pass:parens_map_field(name, _2);
        _2 ->
            _2:name()
    end.
```

- `field/1` first tries the map pattern `#{name := _2}`. Any other value goes to `elixir_erl_pass:no_parens_remote/2`. For a module name such as `String`, that function calls `name/0` and gives the deprecation warning. For a map without the key, the call raises `KeyError`. For `nil`, `true`, `false` and any other value, it raises `BadMapError`.
- `call/1` also tries the map pattern first, because the parentheses alone do not prove that `module` holds a module. For a map, `elixir_erl_pass:parens_map_field/2` gives the warning and returns the value. Any other value goes to the remote call `_2:name()`.

A Go or C# developer expects the compiler to know whether `x` is an object or a type. An Elixir function head declares no types, so the dot must work for both. The parentheses tell the reader, and the type checker, which one the code means.

</details>

### A Module Name Is an Atom

```elixir
iex> String == :"Elixir.String"
true
iex> is_atom(MyApp.Accounts.User)
true
```

- A name that starts with a capital letter is an alias. The compiler turns `MyApp.Accounts.User` into the atom `:"Elixir.MyApp.Accounts.User"`. The module does not have to exist: the last line of this IEx session uses the name of a module that nobody defined.
- The dots are part of the name. `MyApp.Accounts` and `MyApp.Accounts.User` are two modules with no link between them. In Python, a dotted name follows the packages on the disk. In C#, a namespace groups types. In Elixir, the name is only text.
- An Erlang module has a lowercase atom as its name, so you write the colon: `:math`, `:ets`, `:crypto`.
- `alias MyApp.Accounts.User` lets you write `User` in the rest of the module. `__MODULE__` is the name of the current module.

## 10. Anonymous Functions and `&`

The dot in `fun.(1)` calls a function that is a value. Such a function has no name of its own, so it is an anonymous function. `Enum.map(&parse_line(&1, currency))` in `PriceList` gives one to `Enum.map/2`. `&` is the short form, and `fn` is the long form.

### `fn ... end`

| Language | A function that doubles a number |
| --- | --- |
| Python | `lambda x: x * 2` |
| C# | `x => x * 2` |
| Go | `func(x int) int { return x * 2 }` |
| Elixir | `fn x -> x * 2 end` |

An anonymous function can have more than one clause. Each clause has a pattern, `->` and a body:

```elixir
iex> describe = fn
...>   {:ok, value} -> "ok: #{value}"
...>   {:error, reason} -> "error: #{reason}"
...> end
iex> describe.({:ok, 1})
"ok: 1"
iex> describe.({:error, :timeout})
"error: timeout"
```

The call needs the dot: `describe.(...)`. Without the dot, `describe(...)` calls a named function `describe/1`, and the compile fails with `undefined function describe/1 (there is no such import)`. Named functions and variables are in different namespaces. In Python, C# and Go, you call a variable that holds a function in the same way as a function. In Elixir, the dot marks the call of a value.

### A Closure Keeps the Values

An anonymous function keeps the values of the variables that it uses, at the time when Elixir makes the function:

```elixir
iex> x = 1
iex> read_x = fn -> x end
iex> x = 2
iex> {read_x.(), x}
{1, 2}
```

`x = 2` binds the name `x` to a new value. The function still has the old value. A Python closure keeps the variable, not the value. All three functions in this Python code return the last value:

```python
functions = [lambda: i for i in range(3)]
print([f() for f in functions])
# [2, 2, 2]
```

The same code in Elixir gives each function its own value:

```elixir
iex> functions = for i <- 0..2, do: fn -> i end
iex> Enum.map(functions, fn f -> f.() end)
[0, 1, 2]
```

Closures in Go and C# also keep the variable. Since Go 1.22, a `for` loop makes a new variable for each iteration, so the Go version of this loop gives `0`, `1` and `2`.

### The Capture Operator `&`

`&` makes an anonymous function from a short expression:

| Short form | Long form | Python | C# |
| --- | --- | --- | --- |
| `&String.upcase/1` | `fn s -> String.upcase(s) end` | `str.upper` | `s => s.ToUpper()` |
| `&(&1 * 2)` | `fn x -> x * 2 end` | `lambda x: x * 2` | `x => x * 2` |
| `&(&1 + &2)` | `fn a, b -> a + b end` | `lambda a, b: a + b` | `(a, b) => a + b` |
| `&+/2` | `fn a, b -> a + b end` | `operator.add` | `(a, b) => a + b` |
| `&{&1, &2}` | `fn a, b -> {a, b} end` | `lambda a, b: (a, b)` | `(a, b) => (a, b)` |
| `&"#{&1}!"` | `fn s -> "#{s}!" end` | `lambda s: f"{s}!"` | `s => $"{s}!"` |

```elixir
iex> Enum.map(["a", "b"], &String.upcase/1)
["A", "B"]
iex> Enum.reduce([1, 2, 3], &+/2)
6
iex> make_pair = &{&1, &2}
iex> make_pair.(1, 2)
{1, 2}
iex> exclaim = &"#{&1}!"
iex> exclaim.("hi")
"hi!"
```

- `&1` and `&2` are the first and the second argument. The highest number sets the arity. You cannot skip a number: `&(&2 + 1)` stops the compile with `capture argument &2 cannot be defined without &1`.
- A capture inside a capture, such as `&(&1 + &(&1))`, stops the compile with `nested captures are not allowed`. Write one of the two with `fn`.
- `/1` after a name selects the function by its arity. `String.split/1` and `String.split/2` are different functions.
- Use `&` for one short expression. For more, use `fn`.

<details class="deep">
<summary><strong>Deep dive: two kinds of function value.</strong> Why <code>&amp;String.upcase(&amp;1)</code> prints as <code>&amp;String.upcase/1</code>, and why the kind is important for module attributes.</summary>

### Two Kinds of Function Value

The BEAM has two kinds of function value:

- An external function names a module, a function and an arity, for example `&String.upcase/1`. It holds no code and no variables of its own.
- A local function is code that the compiler wrote into the current module, with the values of the variables that it uses. `fn` makes a local function.

The capture operator makes an external function when it can. `&String.upcase(&1)` gives its arguments, in their order, to one remote call, so the compiler makes `&String.upcase/1` from it. `&(&1 + &2)` becomes the Erlang operator `+` as an external function:

```elixir
iex> inspect(&String.upcase(&1))
"&String.upcase/1"
iex> Function.info(&String.upcase/1, :type)
{:type, :external}
iex> Function.info(&(&1 * 2), :type)
{:type, :local}
iex> inspect(&(&1 + &2))
"&:erlang.+/2"
```

The kind is important in a module attribute. A module attribute puts its value into the compiled code as a literal, and an external function can be a literal. A local function cannot:

```elixir
defmodule Esc do
  @f &(&1 * 2)
  def f, do: @f
end
```

```text
cannot inject attribute @f into function/macro because cannot escape #Function<0.2366909 in file:nofile>. The supported values are: lists, tuples, maps, atoms, numbers, bitstrings, PIDs and remote functions in the format &Mod.fun/arity
```

`@f &String.upcase/1` compiles, and `f/0` returns the function.

</details>

## 11. Sigils

`PriceList` has the line `@currencies ~w(AUD USD)`. The part with `~` is a sigil, and the value is the list `["AUD", "USD"]`. A sigil is `~`, a letter, a delimiter, the content, the same delimiter and optional modifiers. It makes a value from text.

| Sigil | Makes | Example | Result |
| --- | --- | --- | --- |
| `~s` | a string | `~s(He said "hi")` | `"He said \"hi\""` |
| `~S` | a string with no interpolation and no escapes | `~S(#{x}\n)` | the six characters `#{x}\n` |
| `~w` | a list of words | `~w(a b c)` | `["a", "b", "c"]` |
| `~w` with `a` | a list of atoms | `~w(a b c)a` | `[:a, :b, :c]` |
| `~r` | a regular expression | `~r/^\d+$/` | a `Regex` struct |
| `~c` | a charlist: a list of character codes | `~c"abc"` | `[97, 98, 99]` |
| `~D`, `~T`, `~N`, `~U` | a date, a time, a naive date and time, a UTC date and time | `~D[2026-10-17]` | a `Date` struct |
| `~p` | a verified route (Phoenix) | `~p"/users/#{user}"` | a path string. The compiler warns when no route of the router matches |
| `~H` | a HEEx template (Phoenix LiveView) | `~H"<p>{@name}</p>"` | a `Phoenix.LiveView.Rendered` struct, not a string |

- A lowercase sigil interpolates `#{...}` and reads escapes such as `\n`. An uppercase sigil does neither.
- The delimiter can be `()`, `[]`, `{}`, `<>`, `//`, `||`, `""`, `''`, or `"""` for more than one line. Select a delimiter that does not appear in the content. `~r{/users/\d+}` needs no escape for `/`.
- Letters after the last delimiter are modifiers: `a` for atoms in `~w`, `i` for a match that ignores case in `~r`.

A sigil is a call too. `~w(a b)a` calls `sigil_w` with the content and the modifiers:

```elixir
iex> {name, _metadata, arguments} = quote(do: ~w(a b)a)
iex> {name, arguments}
{:sigil_w, [{:<<>>, [], ["a b"]}, ~c"a"]}
```

The modifiers are a charlist: `~c"a"` is the list `[97]`. The sigils of `Kernel` are macros, so most sigils make their value when the code compiles. `~w(pen ink)a` becomes the literal `[:pen, :ink]` in the compiled code, and `~D[2026-13-01]` stops the compile with `cannot parse "2026-13-01" as Date`.

To make a sigil, define a function or a macro with the name `sigil_` and a letter. A name with more than one letter must use only uppercase letters:

```elixir
defmodule MySigils do
  def sigil_i(text, []), do: String.to_integer(text)
  def sigil_SQL(text, []), do: {:sql, text}
end
```

```elixir
iex> import MySigils
iex> ~i(42)
42
iex> ~SQL(select 1)
{:sql, "select 1"}
```

### Strings on More Than One Line

A string on more than one line uses `"""`. Elixir removes the indentation of the last `"""` from each line:

```elixir
iex> message = """
...>     first line
...>       indented line
...>     """
iex> message
"first line\n  indented line\n"
```

Python keeps the indentation of a triple-quoted string, unless you call `textwrap.dedent`.

### Single Quotes Make a Charlist

In Python, `'abc'` and `"abc"` are the same string. In Elixir, double quotes make a string (a UTF-8 binary), and single quotes make a charlist: a list of integers. Elixir 1.20 warns about single quotes:

```text
warning: using single-quoted strings to represent charlists is deprecated.
Use ~c"" if you indeed want a charlist or use "" instead.
```

Use double quotes for text. Use `~c"abc"` only for an Erlang function that needs a charlist.

| | Python | C# | Go | Elixir |
| --- | --- | --- | --- | --- |
| Raw string | `r"..."` | `@"..."`, `"""..."""` | `` `...` `` | `~S(...)`, `~S"""..."""` |
| Regular expression | `re.compile("...")` | `new Regex("...")` | `regexp.MustCompile("...")` | `~r/.../` |
| String on more than one line | `"""..."""` | `"""..."""` | `` `...` `` | `"""..."""` |
| Interpolation | `f"{x}"` | `$"{x}"` | `fmt.Sprintf("%v", x)` | `"#{x}"` |

## 12. `@` Has Three Meanings

In the same line, `@currencies` gives the list a name in the module. `@` has this meaning and two others:

| Where | Code | Meaning |
| --- | --- | --- |
| In a module, as a known name | `@doc`, `@moduledoc`, `@spec`, `@impl`, `@behaviour`, `@enforce_keys` | data for the compiler and the documentation |
| In a module, as your own name | `@timeout 5_000` | a constant that the compiler sets when the module compiles |
| In a HEEx template | `@count` | `assigns.count`, a value from the assigns: the data that the page gives to the template |

`@` is a macro, and the parser reads `@timeout 5_000` as `@(timeout(5_000))`. The [tutorial on macros](../elixir-macros/index.md#5-module-attributes-live-only-while-the-module-compiles) shows what the macro does and where the values live while the module compiles.

### Data Above a Function

The first meaning is close to the attributes of C#, such as `[Obsolete]`. An attribute applies to the next `def`:

```elixir
@doc "Returns the area of a rectangle."
@spec area(number(), number()) :: number()
def area(width, height), do: width * height
```

This is a trap for Python developers. In Python, `@cache` above a `def` is a decorator: a function that gets the new function and returns a wrapper. In Elixir, `@doc` above a `def` is data. No module attribute wraps or changes a function.

### A Constant From the Compile

The second meaning is close to `const` in Go and C#, with one trap. The compiler runs the expression one time, when the module compiles:

```elixir
defmodule Stamp do
  @compiled_at DateTime.utc_now()

  def compiled_at, do: @compiled_at

  def now(at \\ DateTime.utc_now()), do: at
end
```

`Stamp.compiled_at()` returns the time of the compile, not the time of the call. Two calls at different times return the same value. The same trap applies to `@api_key System.get_env("API_KEY")`: a release keeps the value from the machine that built it. Read such values when the program runs, for example in `config/runtime.exs`.

![A timeline with two machines. On the build machine at 10:00, mix compile runs the expression of @compiled_at and puts the value 10:00 into the code of compiled_at/0. The release goes to the production machine. At 12:00 and at 12:05, the calls of compiled_at() return 10:00, because the value is part of the code. The calls of now() return 12:00 and 12:05, because the default argument runs at each call. A note shows the Python contrast: a default argument in Python runs once, when the def statement runs.](images/compile-time-value.svg)

The default argument `at \\ DateTime.utc_now()` is different: it runs at each call, so `Stamp.now()` returns the current time. Python is the other way around. Python runs a default argument one time, when it runs the `def` statement. Two calls of this Python function return the same time:

```python
import datetime
import time

def now(at=datetime.datetime.now()):
    return at

first = now()
time.sleep(0.01)
print(first == now())
# True
```

### `@` in a Template

The third meaning appears only inside `~H` templates and `.heex` files. The template engine of Phoenix LiveView 1.2.15 rewrites `@count` into `assigns.count`, and records that the template uses `count`. When `count` changes, LiveView sends only the parts of the page that use it. `assigns.count` uses the dot without parentheses, so a key that is not in the assigns raises `KeyError`. This `@count` is a different feature from the module attribute with the same symbol.

## 13. Symbols Inside Patterns

The `case` in `PriceList` has the line `[name, price] -> ...`. The part before the arrow is a pattern: it checks the form of a value, and gives names to its parts. Patterns also stand on the left of `=` and in the head of a function.

### `=` Matches

`=` is not an assignment. It is the match operator: it matches the pattern on its left against the value on its right, and binds the names in the pattern. If the value does not match, it raises `MatchError`. Python unpacks with `a, b = 1, 2`, and Go declares with `:=`. In Elixir, the same `=` does both, with any pattern.

| Pattern | Matches | Binds |
| --- | --- | --- |
| `[head \| tail]` | a list with one element or more | the first element, and the rest |
| `%{name: name}` | a map with the key `:name` | `name` |
| `%User{} = user` | a `User` struct | `user` |
| `"GET " <> path` | a string that starts with `"GET "` | the rest of the string |
| `<<size::8, data::binary>>` | a binary. The first byte is `size` | `size` and `data` |
| `^expected` | the value that `expected` has now | nothing |
| `_` | any value | nothing |
| `_name` | any value | `_name`. The compiler warns when the code uses it |

A pattern can use `_` many times, for different values. But the same name two times in one pattern must match the same value, also a name with `_` in front: `{_a, _a} = {1, 2}` raises `MatchError`.

### Symbols With More Than One Meaning

`|` and `::` have different meanings in different places:

| Symbol | Place | Meaning | Example |
| --- | --- | --- | --- |
| `\|` | a list | the first elements, then the rest of the list | `[1 \| [2, 3]]` is `[1, 2, 3]` |
| `\|` | a map or a struct | an update of keys that exist | `%{user \| name: "Bo"}` |
| `\|` | a typespec, the types that `@spec` gives | one type or the other | `:ok \| :error` |
| `::` | a binary | the size or the type of a segment | `<<size::8>>` |
| `::` | a typespec | "has the type" | `@spec area(number()) :: number()` |

```elixir
iex> [first | rest] = [1, 2, 3]
iex> {first, rest}
{1, [2, 3]}
iex> user = %{name: "Ann", role: :member}
iex> %{user | role: :admin}
%{name: "Ann", role: :admin}
iex> <<size::8, data::binary>> = <<3, "abc">>
iex> {size, data}
{3, "abc"}
iex> %{user | email: "ann@example.com"}
** (KeyError) key :email not found...
```

`%{map | key: value}` changes only keys that exist. For a new key, it raises `KeyError`. Use `Map.put/3` to add a key.

### `^` Keeps the Value of a Name

A name in a pattern gets a new value, also when it had a value before. To match against the current value, pin the name with `^`:

```elixir
iex> x = 1
iex> x = 2
iex> x
2
iex> ^x = 3
** (MatchError) no match of right hand side value:
...
```

### A `case` Runs the First Clause That Matches

A `case` compares one value with a list of patterns, from top to bottom. It runs the first clause that matches, and does not try the clauses after it:

```elixir
defmodule Clause do
  def first_match(value, expected) do
    case value do
      [head | _tail] -> {1, head}
      %{name: name} -> {2, name}
      "GET " <> path -> {3, path}
      {:ok, result} -> {4, result}
      ^expected -> {5, :no_new_name}
      <<size::8, _rest::binary>> -> {6, size}
      _ -> {7, :no_new_name}
    end
  end
end
```

`first_match/2` returns the number of the clause, and the value of the name that the pattern binds:

| The call | Returns | Why |
| --- | --- | --- |
| `Clause.first_match([1, 2, 3], 1)` | `{1, 1}` | a list with one element or more |
| `Clause.first_match([], 1)` | `{7, :no_new_name}` | the empty list has no first element, so clause 1 does not match |
| `Clause.first_match(%{name: "Ann", role: :admin}, 1)` | `{2, "Ann"}` | a map pattern ignores the other keys of the map |
| `Clause.first_match("GET /users", 1)` | `{3, "/users"}` | clause 6 also matches this string, but clause 3 comes first |
| `Clause.first_match({:ok, 42}, 1)` | `{4, 42}` | |
| `Clause.first_match(1, 1)` | `{5, :no_new_name}` | `^expected` compares with the value of `expected`, here `1` |
| `Clause.first_match(<<3, "abc">>, 1)` | `{6, 3}` | the binary starts with the byte 3, not with `"GET "` |
| `Clause.first_match(:error, 1)` | `{7, :no_new_name}` | `_` matches each value that no other clause matched |

## 14. Arrows and Default Arguments

Patterns often stand next to an arrow. `PriceList` uses `->` in its `case`, and `\\` in the head of `parse/2`. These are the arrows of Elixir, and the symbol for a default value:

| Symbol | Meaning | Where |
| --- | --- | --- |
| `->` | separates a pattern from its body | `case`, `fn`, `receive`, `cond`, the `else` of `with`, `rescue` |
| `<-` | takes each value from a collection, or matches one step | `for x <- list`, `with {:ok, x} <- fetch()` |
| `=>` | separates a key from its value | `%{"a" => 1}` |
| `\|>` | the pipe | `text \|> String.trim()` |
| `\\` | the default value of an argument | `def greet(name, greeting \\ "Hello")` |

Some of these symbols mean something else in your language:

| Symbol | In Elixir | In your language |
| --- | --- | --- |
| `->` | a pattern and its body | the return type in Python: `def f() -> int` |
| `=>` | a key and its value in a map | a lambda in C#: `x => x * 2` |
| `<-` | a generator, or one step of `with` | a send or a receive on a channel in Go: `ch <- v` |
| `with` | a chain of matches | a context manager in Python: `with open(path) as f` |

### `->` and `<-` in One Example

```elixir
iex> for {name, stock} <- [{"Pen", 3}, {"Ink", 0}], stock > 0, do: name
["Pen"]
iex> with {:ok, a} <- {:ok, 1},
...>      {:ok, b} <- {:ok, 2} do
...>   a + b
...> end
3
iex> case {:error, :timeout} do
...>   {:ok, value} -> value
...>   {:error, reason} -> reason
...> end
:timeout
```

`for x <- list` is close to `for x in list` in Python, `foreach (var x in list)` in C# and `for _, x := range list` in Go. But a `for` in Elixir is an expression that returns a list, like a list comprehension in Python: `[name for name, stock in products if stock > 0]`.

The pattern on the left of `<-` works differently in `for` and in `with`:

```elixir
iex> for {:ok, value} <- [{:ok, 1}, :error, {:ok, 2}], do: value
[1, 2]
iex> with {:ok, a} <- {:ok, 1},
...>      {:ok, b} <- :error do
...>   a + b
...> end
:error
```

- `for` skips a value that does not match the pattern. `:error` is not in the result.
- In `with`, a value that does not match stops the chain. `with` returns that value, here `:error`. An `else` block can match it.

### `\\` and a Function Head With No Body

`\\` gives a default value. When a function with a default value has more than one clause (section 5), write a function head first: a `def` with the default value and no body.

```elixir
defmodule Defaults do
  def greet(name, greeting \\ "Hello")
  def greet(nil, greeting), do: "#{greeting}!"
  def greet(name, greeting), do: "#{greeting}, #{name}!"
end
```

```elixir
iex> Defaults.greet("Ann")
"Hello, Ann!"
iex> Defaults.greet(nil, "Hi")
"Hi!"
iex> Defaults.__info__(:functions)
[greet: 1, greet: 2]
```

The compiler makes two functions, `greet/1` and `greet/2`. `greet/1` calls `greet/2` with the default value. Therefore the expression of the default value runs at each call of `greet/1` (section 12). C# copies the value of an optional parameter into each call when the code compiles. Python runs the default value one time. Go has no default arguments.

## 15. Names That Carry a Meaning

The last clause of the `case` starts with `_`, a name for a value that the code does not use. Other characters in a name also follow a convention. The compiler does not check most of them, but the standard library and most libraries keep them:

| Name | Meaning | Example |
| --- | --- | --- |
| `name?` | returns a boolean | `String.valid?/1`, `Enum.empty?/1` |
| `name!` | raises on an error. The version without `!` returns `{:ok, value}`, and `:error` or `{:error, reason}` for an error | `File.read!/1` and `File.read/1`, `Map.fetch!/2` and `Map.fetch/2` |
| `is_name` | a function that works in a guard | `is_binary/1`, `is_map/1` |
| `_name` | a variable that the code does not use. The compiler does not warn about it | `{:ok, _value}` |
| `__name__` | a name that the compiler or a library makes | `__MODULE__`, `__struct__/0`, `__using__/1` |
| `?a` | the integer code of a character | `?a` is `97` |

```elixir
iex> Map.fetch(%{}, :name)
:error
iex> Map.fetch!(%{}, :name)
** (KeyError) key :name not found in:
...
iex> ?a
97
```

The pair of `name` and `name!` does the job of other forms in your language. Go returns `(value, err)` or `v, ok := m[k]`, and C# has `TryParse` beside `Parse`. In Elixir, call the version without `!` when the caller handles the error, and the version with `!` when an error is a bug.

## 16. Read the Whole Module

This is the module of section 1 again. Each symbol in it was the subject of one section:

```elixir
defmodule PriceList do
  @currencies ~w(AUD USD)

  def parse(text, currency \\ "AUD") when currency in @currencies do
    text
    |> String.split("\n", trim: true)
    |> Enum.map(&parse_line(&1, currency))
  end

  defp parse_line(line, currency) do
    case String.split(line, ",") do
      [name, price] -> {:ok, %{name: name, price: price <> " " <> currency}}
      _ -> {:error, line}
    end
  end
end
```

Read it from the top:

| The code | What it says | Section |
| --- | --- | --- |
| `defmodule PriceList do` | A call of the macro `defmodule`. The block is its last argument | 3, 5 |
| `@currencies ~w(AUD USD)` | A constant of the module. Its value is the list `["AUD", "USD"]` | 11, 12 |
| `def parse(text, currency \\ "AUD")` | A function with a default value, so the module has `parse/1` and `parse/2` | 14 |
| `when currency in @currencies do` | A guard. For each other currency, no clause matches, and the call raises `FunctionClauseError` | 5, 6 |
| `text \|> String.split("\n", trim: true)` | A call of `String.split/3` with the text as its first argument and a keyword list as its last | 4, 6, 9 |
| `\|> Enum.map(&parse_line(&1, currency))` | A call of `Enum.map/2`. Its second argument is a function that calls `parse_line/2` for one line | 6, 10 |
| `case String.split(line, ",") do` | A call of `case` with a block of clauses | 3, 5, 14 |
| `[name, price] ->` | A pattern for a list with exactly two elements | 13 |
| `{:ok, %{name: name, price: ...}}` | A tuple with an atom and a map. The keys of the map are atoms | 4 |
| `price <> " " <> currency` | Three strings in one | 6 |
| `_ -> {:error, line}` | The clause for each other value. It returns the line as the error | 13, 15 |

This module does the same work with the long forms of most lines. The `do ... end` blocks stay, because they show the structure:

```elixir
defmodule LongPriceList do
  def parse(text), do: parse(text, "AUD")

  def parse(text, currency) when currency in ["AUD", "USD"] do
    Enum.map(
      String.split(text, "\n", [{:trim, true}]),
      fn line -> parse_line(line, currency) end
    )
  end

  defp parse_line(line, currency) do
    case String.split(line, ",") do
      [name, price] ->
        {:ok, %{:name => name, :price => Kernel.<>(price, Kernel.<>(" ", currency))}}

      _ ->
        {:error, line}
    end
  end
end
```

```elixir
iex> LongPriceList.parse("Pen,250\nInk") == PriceList.parse("Pen,250\nInk")
true
iex> PriceList.parse("Pen,250", "EUR")
** (FunctionClauseError) no function clause matching in PriceList.parse/2
```

The first module is what you find in real projects. The second one is what you can now see behind it.

## 17. Quick Reference

| Symbol or form | Meaning | Section |
| --- | --- | --- |
| `f a, b` | the call `f(a, b)`. The parentheses are optional | 2, 3 |
| `name: value` | a keyword entry `{:name, value}` | 4 |
| `:name` | an atom | 4 |
| `%{name: value}` | a map. The key is the atom `:name` | 4 |
| `%{"key": v}` | an atom key `:key`, not a string key | 4 |
| `=>` | a map key and its value | 4, 14 |
| `do ... end` | a keyword list `[do: ...]`, as the last argument | 2, 5 |
| `, do:` | the same keyword list, on one line | 5 |
| `when` | a guard: a condition on a clause | 5 |
| `\|>` | the pipe. The left value becomes the first argument | 6 |
| `<>`, `++`, `--` | join strings, join lists, remove from a list | 6 |
| `/`, `div/2` | a division that gives a float, an integer division | 6 |
| `..`, `//` | a range, and its step | 6 |
| `\|\|`, `&&`, `!` | operators for any value. Only `nil` and `false` count as false | 6 |
| `module.fun()`, `map.key`, `fun.()` | a call, a map key, a call of an anonymous function | 9 |
| `MyApp.User`, `:math` | a module name: an atom | 9 |
| `__MODULE__` | the name of the current module | 9, 15 |
| `fn x -> ... end` | an anonymous function | 10 |
| `&String.upcase/1`, `&(&1 * 2)` | short forms of `fn` | 10 |
| `~r//`, `~w()`, `~D[]` | sigils | 11 |
| `'abc'` | a charlist, not a string | 11 |
| `@name` | a module attribute, or an assign in HEEx | 12 |
| `=` | a match, not an assignment | 13 |
| `[h \| t]`, `%{m \| k: v}` | a list cell, an update of a map | 13 |
| `^x` | the value that `x` has now, in a pattern | 13 |
| `_`, `_name` | a value that the code does not use | 13, 15 |
| `<<a::8>>`, `@spec f() :: t` | a binary segment, a typespec | 13 |
| `->`, `<-` | a clause, and a generator or a step | 14 |
| `\\` | a default argument | 14 |
| `x?`, `x!` | a function that returns a boolean, a function that raises | 15 |
| `?a` | the integer code of a character (`97`) | 15 |
