---
title: "Elixir for Python, Go, and C# Developers"
linkTitle: Elixir
deck: "Syntax, Concepts, and the Erlang Runtime"
topics: [Elixir, OTP, Syntax]
series: [Elixir from another language]
weight: 1
---
# Elixir for Python, Go, and C# Developers: Syntax, Concepts, and the Erlang Runtime

Elixir is a programming language for programs that do many things at the same time and must continue to run when one of them fails, such as web servers and chat systems. It is a functional language with dynamic types. It runs on the BEAM, the virtual machine of the language Erlang.

This tutorial teaches Elixir to a developer who knows Python, Go or C#. It starts with the idea of the language. Then it builds one small program from start to end: the cart of a web shop, with a test and a process for each visitor. Each later section takes one part of this program and goes deeper: values, patterns, functions, data, errors, processes and tests. The last sections show how the BEAM and the compiler work, and put Elixir next to the other languages. You do not need to know Erlang or another functional language.

<!--more-->

To follow the text, you must know one programming language well. The text does not teach Phoenix (web applications) or Ecto (databases), and it does not show how to put a program on a server. The comparisons use Python, Go and C#. Skip the code and the columns of a language that you do not know. The links to other tutorials give more detail, and you can skip them too.

The code runs with Elixir 1.20.4 and Erlang/OTP 29.

## Contents

1. [What Elixir Is](#1-what-elixir-is)
2. [One Small Program From Start to End](#2-one-small-program-from-start-to-end)
3. [Basic Types and Operators](#3-basic-types-and-operators)
4. [Immutable Data and the Match Operator](#4-immutable-data-and-the-match-operator)
5. [Modules and Functions](#5-modules-and-functions)
6. [Control Flow Made of Expressions](#6-control-flow-made-of-expressions)
7. [Data Models Without Classes](#7-data-models-without-classes)
8. [Errors: Tagged Tuples, Exceptions, and Crashes](#8-errors-tagged-tuples-exceptions-and-crashes)
9. [Processes and Messages](#9-processes-and-messages)
10. [OTP: GenServer, Supervisor, and Application](#10-otp-genserver-supervisor-and-application)
11. [Tests and Daily Tools](#11-tests-and-daily-tools)
12. [How the BEAM Runs Your Processes](#12-how-the-beam-runs-your-processes)
13. [Macros and the Compiler](#13-macros-and-the-compiler)
14. [Elixir Next to Python, Go and C#](#14-elixir-next-to-python-go-and-c)
15. [Next Steps](#15-next-steps)

## 1. What Elixir Is

### Many Users in One Program

A web shop has 10,000 visitors at the same time, and one program serves all of them. The program has two problems:

- **Shared data.** Two parts of the program run at the same time and change the same data. Without a lock, the data can become wrong. With many locks, the program becomes slow and difficult to understand.
- **Errors.** One visitor sends data that the code does not expect, and the code fails. This error must not stop the program for the other 9,999 visitors.

Telephone exchanges had the same problems in the 1980s: many calls at the same time, and no time to stop. So the company Ericsson made the language Erlang for them. A virtual machine, the BEAM, runs the Erlang code. Elixir is a newer language for the same virtual machine. It has its own syntax and its own tools, but it can call each Erlang library.

Elixir has an answer to each problem. No code can change a value that exists, and separate parts of the program run in separate processes. Two small pieces of code show both answers.

### A Function Returns New Data

This is a complete Elixir module:

```elixir
defmodule Cart do
  def add(items, item) do
    [item | items]
  end
end
```

`defmodule` starts a **module**, a group of functions with a name. `def` defines a function. The function `add` gets a list and one item, and `[item | items]` makes a new list with the item at the front. A function returns the value of its last line, so Elixir has no `return`.

The Elixir shell has the name `iex`. In this tutorial, you type the text after `iex>`, and the shell prints the line below it. When a result is not important, the tutorial leaves it out. In this section, only read the code. Section 2 installs Elixir and puts the module `Cart` into the shell.

```elixir
iex> cart = ["tea"]
["tea"]
iex> Cart.add(cart, "milk")
["milk", "tea"]
iex> cart
["tea"]
```

The last result shows the first rule of Elixir: `cart` is still the same list. `Cart.add` cannot change the list, so it returns a new one. All data in Elixir is **immutable**, which means that no code can change a value after the value exists. So when you give a list to a function, you know that your list stays the same.

To continue with the new list, give it a name: `cart = Cart.add(cart, "milk")`.

Elixir has no classes, so the cart is not an object, and `add` is not a method of the cart. The cart is plain data, and the module holds functions that work with this data.

### A Process Runs Code on Its Own

A **process** is a piece of code that runs, together with its own memory. It is a part of the BEAM, and not a process of the operating system. It is so small that one program can have hundreds of thousands of processes. The function `spawn` starts one:

```elixir
iex> spawn(fn -> IO.puts("Hello from a new process") end)
Hello from a new process
#PID<0.112.0>
```

`fn -> ... end` is a function without a name. `spawn` starts a process that runs this function, and returns the **pid** of the process, its identifier. The process ends when the function ends.

The shell is a process too, and it runs next to each process that you start. This process fails:

```elixir
iex> spawn(fn -> raise "no connection" end)
#PID<0.113.0>

13:33:19.275 [error] Process #PID<0.113.0> raised an exception
** (RuntimeError) no connection
iex> Cart.add(["tea"], "milk")
["milk", "tea"]
```

The error stopped only the new process, and the BEAM wrote it to the log. The shell runs in another process, so the next line works.

The web shop can use the same idea. Each visitor gets a process, and the process holds the cart of that visitor. Then an error stops only the process of one visitor. But this visitor needs a new process, so one more process, the **supervisor**, starts all the others. When one of them fails, the supervisor starts a new process in its place:

![Three visitors use one program. A supervisor starts one process for each visitor, and each process holds the cart of its visitor. The process of Bo fails and its cart is gone. The processes of Ann and Cy continue to run with their carts. The supervisor starts a new process for Bo with an empty cart.](steps/one-process-each.svg)

The processes do not share memory, so they need no locks. But then no process can read the data of another one. When two processes must work together, they send **messages** to each other, and each message is a copy of the data.

The diagram also shows the cost: the cart of Bo is gone, because it was only in the memory of the process. Data that must survive an error goes outside the process, for example into a database.

### The Words

| Word | Meaning |
| --- | --- |
| Module | A group of functions with a name, such as `Cart` |
| `Cart.add/2` | The function `add` with two arguments, in the module `Cart`. Elixir writes the number of arguments after the name |
| Process | A piece of code that runs on its own, with its own memory |
| Pid | The identifier of a process |
| Message | A copy of some data that one process sends to another process |
| Supervisor | A process that starts other processes, and starts them again when they fail |
| BEAM | The virtual machine that runs the code and all the processes |

These are only pieces, and not a program yet. `Cart` cannot say what the cart costs, and the process for each visitor exists only in the diagram.

## 2. One Small Program From Start to End

This section builds the cart of the shop in five steps: a project, a module, a call in the shell, a test, and a process for each visitor. Type the code with the text. Each step explains only what it needs.

### Step 1: Make a Project

Install Erlang and Elixir with a version manager such as mise:

```console
mise use -g erlang@29 elixir@1.20
elixir --version
```

Homebrew also works: `brew install elixir` installs Erlang as a dependency. You get two commands that this section uses: `iex`, the shell, and `mix`, the build tool. `mix` makes the project:

```console
mix new shop --sup
cd shop
```

These are its files:

```text
shop/
├── .formatter.exs              # settings for mix format
├── .gitignore
├── README.md
├── mix.exs                     # project file: name, version, dependencies
├── lib/
│   ├── shop.ex                 # a first module, as a sample
│   └── shop/application.ex     # starts processes, because of --sup
└── test/
    ├── test_helper.exs         # starts the test tool
    └── shop_test.exs           # tests
```

Your code goes into `lib/`, one file for each module.

### Step 2: Write the Module

Make the file `lib/cart.ex`. It has the function `add` of section 1, and a second function:

```elixir
defmodule Cart do
  def add(items, item) do
    [item | items]
  end

  def total(items) do
    Enum.sum_by(items, fn {_name, cents} -> cents end)
  end
end
```

An item now has a name and a price in cents: `{"tea", 450}`. The curly brackets make a **tuple**, a small group of values with a fixed size.

`add/2` did not change. Its code names no types, so the function takes an item of any kind.

`total/1` adds the prices with `Enum.sum_by/2`, a function of the standard library. It gives each item to the function in its second argument, and then adds the results. That function takes the tuple apart: in `{_name, cents}`, the second value gets the name `cents`. The `_` at the start of `_name` says that the code does not use this value.

### Step 3: Call It in the Shell

Start the shell in the folder of the project. `-S mix` compiles the project and loads its modules:

```console
iex -S mix
```

```elixir
iex> cart = Cart.add([], {"tea", 450})
[{"tea", 450}]
iex> cart = Cart.add(cart, {"milk", 200})
[{"milk", 200}, {"tea", 450}]
iex> Cart.total(cart)
650
```

Each call of `Cart.add/2` returns a new list, and the line gives this list the name `cart`.

Now give `total/1` an item with no price:

```elixir
iex> Cart.total(["coffee"])
** (FunctionClauseError) no function clause matching in anonymous fn/1 in Cart.total/1

    The following arguments were given to anonymous fn/1 in Cart.total/1:

        # 1
        "coffee"
```

`"coffee"` is not a tuple of two values, so the code does not continue with a wrong price. It stops with an error that shows the value.

After you change a file, type `recompile` in the shell. `h Enum.sum_by` shows the documentation of a function. To stop the shell, press Ctrl+C two times.

You can add each module of this tutorial to the project in the same way, and type the `iex>` lines in this shell.

### Step 4: Add a Test

You saw the total 650 in the shell. But a later change can break it, so put the same check into a test. Make the file `test/cart_test.exs`:

```elixir
defmodule CartTest do
  use ExUnit.Case

  test "the total is the sum of the prices" do
    cart = Cart.add([{"tea", 450}], {"milk", 200})

    assert Cart.total(cart) == 650
  end
end
```

ExUnit is the test tool of Elixir. The line `use ExUnit.Case` adds `test` and `assert` to the module. Run the test:

```console
mix test test/cart_test.exs
```

```text
.
Finished in 0.00 seconds (0.00s async, 0.00s sync)

Result: 1 passed
```

### Step 5: Give Each Visitor a Process

Until now, the cart is a value in your shell. In the shop, each visitor has a cart, and a process keeps it. `Agent` is a ready process that keeps one value. Start one for Ann and one for Bo:

```elixir
iex> {:ok, ann} = Agent.start_link(fn -> [] end)
iex> {:ok, bo} = Agent.start_link(fn -> [] end)
iex> Agent.update(ann, fn items -> Cart.add(items, {"tea", 450}) end)
:ok
iex> Agent.get(ann, fn items -> Cart.total(items) end)
450
iex> Agent.get(bo, fn items -> Cart.total(items) end)
0
```

- `Agent.start_link/1` starts a process. Its function returns the first value, here an empty cart. The result is the tuple `{:ok, pid}`. `:ok` is an **atom**, a constant whose value is its name. Here it says that the start worked.
- `{:ok, ann} = ...` takes this tuple apart, as `{_name, cents}` did with an item. The pid gets the name `ann`. Section 4 explains this use of `=`.
- `Agent.update/2` sends a function to the process. The process calls it with its cart, and keeps the result as the new cart.
- `Agent.get/2` also sends a function to the process, and returns the result to you.

The two processes are separate, so the tea of Ann is not in the cart of Bo.

The module `Cart` did not change for this step, because it holds the rules and knows nothing about processes. The processes hold the carts and know nothing about prices. Most Elixir programs divide the work in this way.

### Where Each Section Goes Deeper

This was a complete small program. Each of the next sections takes one part of it:

| Part of the program | The question | Where |
| --- | --- | --- |
| `"tea"`, `450`, `{"tea", 450}` | Which kinds of values are there? | Section 3 |
| `cart = Cart.add(cart, ...)`, `{_name, cents}` | What does `=` do when no value can change? | Section 4 |
| `def` and `fn` | How do functions choose, repeat and work together? | Sections 5 and 6 |
| The item as a tuple | How do you give names to the parts of your data? | Section 7 |
| The error for `"coffee"` | When does code return an error, and when does it stop? | Section 8 |
| The carts of Ann and Bo | How do processes work together, and who starts them again? | Sections 9 and 10 |
| `test` and `assert` | What else can a test check? | Section 11 |

Sections 12 and 13 then show how the BEAM runs the processes and how the compiler reads your code. Section 14 puts Elixir next to Python, Go and C#.

The program works, but it uses only a few types. The later sections need more of them, so the types come first.

## 3. Basic Types and Operators

The cart used strings, integers and tuples, and kept them in a list. This section shows the other types and the operators on them. It has many small facts. You can read it quickly now and come back when you need one of them.

### Types

These four types hold other values or give names to things, so you meet them in each program:

- **Tuple**, `{"tea", 450}`: a fixed number of values. The place of a value gives its meaning.
- **List**, `["tea", "milk"]`: any number of values, in an order.
- **Map**, `%{"tea" => 450, "milk" => 200}`: values that you find by a key.
- **Atom**, `:ok`: a constant whose value is its name.

```elixir
iex> prices = %{"tea" => 450, "milk" => 200}
iex> prices["tea"]
450
```

An atom is often the first value of a tuple and says what the rest is. `Agent.start_link/1` returned such a tuple in section 2: `{:ok, pid}`. `true`, `false` and `nil` are atoms. Module names are atoms too:

```elixir
iex> is_atom(nil)
true
iex> String == :"Elixir.String"
true
```

The BEAM stores the name of each atom one time, so a comparison of two atoms compares two integers. It never deletes an atom. Therefore do not make atoms from text that comes from outside, such as the input of a user.

A **keyword list** is a list of two-element tuples with atom keys. Functions take options in this form, as Python functions take keyword arguments. When a keyword list is the last argument of a call, you can leave out the square brackets:

```elixir
iex> [timeout: 5000, retry: true] == [{:timeout, 5000}, {:retry, true}]
true
iex> String.split("a,b,,c", ",", trim: true)
["a", "b", "c"]
```

The same rule makes `if x, do: 1, else: 2` a call of `if/2` with a keyword list. The [tutorial on the short forms of Elixir](../elixir-short-forms/index.md) shows how `do ... end`, optional parentheses and other forms become ordinary calls.

This table gives all the types, with the nearest type in the other languages:

| Elixir | Example | Python | Go | C# |
| --- | --- | --- | --- | --- |
| integer | `42`, `1_000_000`, `0xFF` | `int` (any size) | `int`, `int64` (fixed size) | `int`, `long`, `BigInteger` |
| float | `3.14`, `1.0e-3` | `float` | `float64` | `double` |
| atom | `:ok`, `:error` | no equivalent. An enum member or a string constant | a constant with `iota` | an enum member |
| boolean | `true`, `false` | `True`, `False` | `true`, `false` | `true`, `false` |
| nil | `nil` | `None` | `nil` | `null` |
| string | `"héllo"` | `str` | `string` | `string` |
| charlist | `~c"abc"` | a list of code points | `[]rune` | `char[]` |
| list | `[1, 2, 3]` | `list`, but linked | a slice, but linked | `List<T>`, but linked |
| tuple | `{:ok, 42}` | `tuple` | more than one return value | `(bool, int)` |
| map | `%{"a" => 1}`, `%{a: 1}` | `dict` | `map[K]V` | `Dictionary<K, V>` |
| keyword list | `[timeout: 5000, retry: true]` | keyword arguments | functional options | named arguments, an options object |
| struct | `~D[2027-01-10]` writes a `Date` | `@dataclass` | `struct` | `record` |
| function | `fn x -> x * 2 end` | `lambda x: x * 2` | `func(x int) int { return x * 2 }` | `x => x * 2` |
| range | `1..10`, or `1..10//2` with the step 2 | `range(1, 11)`, `range(1, 11, 2)` | `for i := range 10` | `Enumerable.Range(1, 10)` |
| binary | `<<1, 2, 255>>` | `bytes` | `[]byte` | `byte[]` |
| process ID | `#PID<0.110.0>` | no equivalent | no equivalent | no equivalent |

### Operators

Most operators work as you expect. The differences are the division, the operators that join strings and lists, and `===`:

| Operation | Python | Go | C# | Elixir |
| --- | --- | --- | --- | --- |
| Integer division | `7 // 2` | `7 / 2` | `7 / 2` | `div(7, 2)` |
| Division | `7 / 2` is `3.5` | `7.0 / 2` is `3.5` | `7.0 / 2` is `3.5` | `7 / 2` is `3.5`. The result is always a float |
| Remainder | `-7 % 3` is `2` | `-7 % 3` is `-1` | `-7 % 3` is `-1` | `rem(-7, 3)` is `-1`. `Integer.mod(-7, 3)` is `2` |
| Power | `2 ** 10` | `math.Pow` (float) | `Math.Pow` (double) | `2 ** 10` is `1024` (integer) |
| Join strings | `"a" + "b"` | `"a" + "b"` | `"a" + "b"` | `"a" <> "b"` |
| Join lists | `[1] + [2]` | `append(a, b...)` | `a.Concat(b)` | `[1] ++ [2]` |
| Equality | `1 == 1.0` is `True` | an `int` and a `float64` variable do not compare: a compile error | `1 == 1.0` is `true` | `1 == 1.0` is `true`. `1 === 1.0` is `false` |
| Boolean "and" | `and` | `&&` | `&&` | `and` (the left side must be a boolean), `&&` (any value) |
| Interpolation | `f"Hi {name}"` | `fmt.Sprintf("Hi %s", name)` | `$"Hi {name}"` | `"Hi #{name}"` |

### Truth

Only `false` and `nil` are false. All other values are true, which includes `0`, `""`, `[]` and `%{}`. Python treats these four values as false. Go and C# accept only a boolean in a condition.

```elixir
iex> if 0, do: "true", else: "false"
"true"
iex> if [], do: "true", else: "false"
"true"
```

### Any Two Values Compare

Elixir defines an order for all types: `number < atom < reference < function < port < pid < tuple < map < list < bitstring`. Python raises `TypeError` for `1 < "a"`. Elixir returns `true`.

```elixir
iex> Enum.sort([:b, 3, "x", {1}, [1], %{}])
[3, :b, {1}, %{}, [1], "x"]
```

This order has two traps. The first one is `nil`. It is an atom, and each atom is greater than each number, so `nil > 18` is `true`. A missing age passes the test `age > 18`.

The second trap is a struct: a map with a name and a fixed set of keys, such as `Date`. `<` on two structs compares their fields as a map, not the values that they represent. Two maps of the same size compare their keys first, then their values in the order of the keys. For a `Date`, the order of the keys puts `day` before `month` and `year`. Use the `compare/2` function of the module:

```elixir
iex> feb = ~D[2026-02-01]
iex> dec = ~D[2025-12-31]
iex> feb < dec
true
iex> Date.compare(feb, dec)
:gt
```

The compiler warns about `<` on a struct in a compiled module, but only when it knows the type: `comparison with structs found`. The shell does not type-check what you type, so it gives no warning.

### Strings

A **binary** is a sequence of bytes, and a string is a binary of UTF-8 bytes. Each language counts the length of the same string in a different way:

| Expression | Result | What it counts |
| --- | --- | --- |
| Python `len("👍🏽")` | `2` | code points |
| Go `len("👍🏽")` | `8` | bytes |
| C# `"👍🏽".Length` | `4` | UTF-16 code units |
| Elixir `String.length("👍🏽")` | `1` | graphemes, the characters that a person sees |
| Elixir `byte_size("👍🏽")` | `8` | bytes |

`String.length/1` reads the whole string. `byte_size/1` reads a field of the binary and takes constant time.

One character can have more than one form in Unicode. `"é"` is one code point of 2 bytes, and `"e\u0301"` is the letter `e` with an accent, 3 bytes. Both have the length 1, but `==` compares the bytes and returns `false`. `String.equivalent?/2` returns `true` for them.

A **charlist** is a list of integers, for the Erlang libraries that need one. The shell shows a list of printable integers as a charlist. This surprises many new users:

```elixir
iex> [104, 105]
~c"hi"
iex> [104, 105] == ~c"hi"
true
```

### Maps Do Not Keep an Order

A Python `dict` keeps the order of insertion. An Elixir map does not. Elixir defines no order for the keys of a map:

```elixir
iex> %{b: 1, a: 2, c: 3}
%{c: 3, a: 2, b: 1}
iex> Map.put(%{a: 1}, :name, 2)
%{name: 2, a: 1}
```

In Erlang/OTP 29, a small map with atom keys sorts them by an internal index of the atom table, not by name. The order can change from one run of the BEAM to another: another program printed `%{c: 3, b: 1, a: 2}` for the same map. When the order is important, use a list or a keyword list, or sort the keys.

### Names

Elixir has these conventions for names:

| Convention | Example | What it means |
| --- | --- | --- |
| `snake_case` | `user_name`, `send_email/2` | variables, functions, file names |
| `PascalCase` | `MyApp.Accounts` | modules |
| `?` at the end | `Enum.empty?/1` | returns a boolean |
| `!` at the end | `File.read!/1` | raises an exception on an error. `File.read/1` returns a tuple |
| `is_` at the start | `is_integer/1` | a type check. It also returns a boolean |
| `_` at the start | `_unused` | a variable that the code does not read |

Elixir identifies a function by its name and its **arity**, the number of its arguments. `String.split/1` and `String.split/2` are two different functions. The documentation and the error messages use this `name/arity` form.

The values are clear now, but one line of section 2 is not. No value can change, and still the name `cart` is on both sides of `cart = Cart.add(cart, {"milk", 200})`.

## 4. Immutable Data and the Match Operator

The line `cart = Cart.add(cart, {"milk", 200})` changed no value. It gave the name `cart` to a new list. This section shows what a name is, what `=` does, and why a new list for each change is not slow.

### A Variable Is a Name for a Value

```elixir
iex> x = 1
1
iex> x = x + 1
2
```

The second line binds the name `x` to a new value. The value `1` does not change. Python also binds names to values, but Python objects can change. The difference shows with a list. This code is Python:

```python
a = [1, 2, 3]
b = a
b.append(4)
print(a)  # [1, 2, 3, 4]
```

```elixir
iex> a = [1, 2, 3]
iex> b = a ++ [4]
iex> a
[1, 2, 3]
iex> b
[1, 2, 3, 4]
```

No function can change `a`. In Go, `append` can write into an array that another slice shares. In C#, a `List<T>` that you give to a method can change under the caller. In Elixir, these bugs cannot happen.

### Patterns

`Cart.total/1` took an item apart with `{_name, cents}`. You can do the same with `=`:

```elixir
iex> {name, cents} = {"tea", 450}
iex> cents
450
```

In Elixir, `=` is a **match**, not an assignment. The left side is a pattern. `=` compares the shape of the pattern with the value on the right side, and binds the variables in the pattern. It raises `MatchError` if the shapes are different. The line `x = 1` is the simplest match: the pattern `x` accepts any value.

```elixir
iex> {:ok, value} = {:ok, 42}
iex> value
42
iex> {:ok, value} = {:error, :timeout}
** (MatchError) no match of right hand side value:

    {:error, :timeout}
```

| Pattern | Matches | Binds |
| --- | --- | --- |
| `{:ok, v}` | a two-element tuple with `:ok` first | `v` |
| `[a, b]` | a list with exactly two elements | `a`, `b` |
| `[head \| tail]` | a list with one element or more | the first element, and the list of the other elements |
| `%{name: name}` | a map with the key `:name`. Other keys can be present | `name` |
| `"GET " <> path` | a string that starts with `"GET "` | the rest of the string |
| `_` | any value | nothing |
| `^x` | the value that `x` has now | nothing |

These are three of them in the shell:

```elixir
iex> [head | tail] = [1, 2, 3]
iex> {head, tail}
{1, [2, 3]}
iex> "GET " <> path = "GET /users/7"
iex> path
"/users/7"
iex> %{name: name} = %{name: "Ann", age: 30}
iex> name
"Ann"
```

The pin operator `^` uses the value that a variable has now. Without it, the match binds the variable again:

```elixir
iex> expected = :ok
iex> {^expected, n} = {:ok, 1}
iex> n
1
iex> {^expected, n} = {:error, 1}
** (MatchError) no match of right hand side value:

    {:error, 1}
```

The last match fails, because `expected` is `:ok`. Without the `^`, this match works, and `expected` is `:error` after it.

You know a small form of a match from `a, b = pair` in Python, from deconstruction in C#, and from functions in Go that return more than one value. Python 3.10 and C# also have full patterns, but only in some statements. Go has no patterns. A type switch is the nearest feature.

The next sections use the same patterns in functions, in conditions, in loops and in messages between processes.

### New Values Share Memory With Old Values

Each change makes a new value. That does not mean a full copy. Because no value changes, a new value can point to parts of an old value:

```elixir
iex> tail = [2, 3]
iex> list = [1 | tail]
[1, 2, 3]
```

`Cart.add/2` does the same with an item. A list is a chain of cells, and `[1 | tail]` makes one new cell. The cell holds `1` and a pointer to `tail`. `tl(list)` returns the list without its first element, and `:erts_debug.same(tl(list), tail)` returns `true`: both are the same data in memory.

![Top: list points to a new cell that holds 1, and the cell points to the cells 2 and 3, which tail also points to. Nothing is copied. Bottom: list ++ [4] copies the cells 1, 2 and 3 of the left list into new cells, and the last new cell points to the cell 4. The old list stays as it was.](images/list-sharing.svg)

| Operation | Cost | Reason |
| --- | --- | --- |
| `[x \| list]` | constant | one new cell. The rest is shared |
| `list ++ [x]` | grows with the length of `list` | the BEAM copies each cell of the left list |
| `length(list)` | grows with the length | the BEAM follows each pointer |
| `Enum.at(list, i)` | grows with `i` | the BEAM follows `i` pointers |
| `Map.put(map, k, v)` on a map with more than 32 keys | grows with the logarithm of the size | the BEAM copies only the path to the changed key |

Therefore build a list from the front, and reverse it one time at the end. Do not append in a loop.

The patterns of this section have a limit. `=` accepts one shape, and raises `MatchError` for each other shape. But the shop has data with more than one shape: it sends letters and parcels, and their prices are different.

## 5. Modules and Functions

The functions of `Cart` always do the same thing. This section shows how a function chooses what to do from the pattern of its arguments, and how you give functions to other functions and connect them.

### One Function With More Than One Clause

The shop sends its orders in three ways, and each way has its own price:

```elixir
defmodule Delivery do
  @moduledoc "Prices of a delivery."

  @doc "Returns the price in cents."
  def price(:pickup), do: 0
  def price({:letter, _grams}), do: 150
  def price({:parcel, grams}), do: 500 + weight_price(grams)

  defp weight_price(grams), do: div(grams, 1_000) * 200
end
```

```elixir
iex> Delivery.price(:pickup)
0
iex> Delivery.price({:parcel, 2_500})
900
```

`price/1` has three **clauses**. Elixir tries them in order, and runs the first clause whose pattern matches. Clauses replace `if`/`elif` chains and `switch` statements. They also replace C# overloads, with one difference: C# selects an overload by the static type when it compiles, and Elixir selects a clause by the value when the program runs.

`def price(:pickup), do: 0` is the short form of a `def` with a `do ... end` block. Use it for a function with one expression. `defp` defines a private function, which only the same module can call. `@moduledoc` and `@doc` hold the documentation that `h Delivery.price` shows.

If no clause matches, Elixir raises `FunctionClauseError`, the error of step 3 in section 2. In the shell, the error lists each clause and marks the part that did not match:

```elixir
iex> Delivery.price({:drone, 200})
** (FunctionClauseError) no function clause matching in Delivery.price/1

    The following arguments were given to Delivery.price/1:

        # 1
        {:drone, 200}

    Attempted function clauses (showing 3 out of 3):

        def price(-:pickup-)
        def price(-{:letter, _grams}-)
        def price(-{:parcel, grams}-)
```

In a compiled module, Elixir 1.20 finds this error before the program runs. It infers the types that the clauses accept, and it warns `incompatible types given to Delivery.price/1` for the call `Delivery.price({:drone, 200})`.

| Elixir | Python | Go | C# |
| --- | --- | --- | --- |
| `defmodule Delivery` | a module file `delivery.py` | `package delivery` | `static class Delivery` |
| `def price` (public) | a function | `func Price` (capital letter) | `public static` method |
| `defp weight_price` (private) | `_weight_price` (a convention only) | `func weightPrice` (small letter) | `private static` method |

### Guards

A pattern checks the shape of a value. A guard, the part after `when`, adds a condition to a clause. This function makes the label for an item in the shop:

```elixir
defmodule Stock do
  def label(count) when is_integer(count) and count <= 0, do: "sold out"
  def label(1), do: "last one"
  def label(count) when is_integer(count), do: "in stock"
end
```

A guard can use only a fixed set of expressions: type checks such as `is_integer/1`, comparisons, arithmetic and some functions of `Kernel`. It cannot call your functions. This rule makes sure that a guard has no side effects and finishes quickly. To give a name to a guard, use `defguard`.

`Stock.label(2.5)` and `Stock.label("7")` match no clause, because each guard needs an integer. Elixir raises `FunctionClauseError`. `Stock.label(1.0)` raises the same error: the pattern `1` matches only the integer 1, and the guards accept only integers.

**Trap:** an error inside a guard does not raise. The guard fails, and Elixir tries the next clause. Outside a guard, `map_size([1, 2])` raises `BadMapError`. In the guard `when map_size(x) > 0`, a list only makes the clause fail.

### No `return` Statement

A function returns the value of its last expression. Elixir has no `return` and no early exit. Go code with many early returns becomes more clauses, or one of the constructs of sections 6 and 8.

### Default Arguments

`\\` gives an argument a default value. The mails of the shop start with this line:

```elixir
defmodule Mail do
  def greeting(name, word \\ "Hello"), do: "#{word}, #{name}!"
end
```

```elixir
iex> Mail.greeting("Ann")
"Hello, Ann!"
iex> exports Mail
greeting/1     greeting/2
```

The definition makes two functions, as `exports` shows. `greeting/1` calls `greeting/2` with the default.

### Anonymous Functions and the Dot

Section 2 gave the function `fn {_name, cents} -> cents end` to `Enum.sum_by/2`. A function without a name is a value, as a number is, so a variable can hold it. To call it, write a dot before the parentheses:

```elixir
iex> double = fn x -> x * 2 end
iex> double.(4)
8
iex> Enum.map([1, 2, 3], double)
[2, 4, 6]
```

`Enum.map/2` gives each element to the function, and returns the list of the results.

Named functions and variables are in different namespaces. `double(4)` calls a named function `double/1`. `double.(4)` calls the function in the variable `double`.

The capture operator `&` is a short way to write such a function:

```elixir
iex> Enum.map([1, 2, 3], &(&1 * 2))
[2, 4, 6]
iex> Enum.map(["a", "b"], &String.upcase/1)
["A", "B"]
```

- `&String.upcase/1` is the named function as a value. Compare `str.upper` in Python, a method value in Go, and a method group in C#.
- `&(&1 * 2)` is a short form of `fn x -> x * 2 end`. `&1` is the first argument.

### A Closure Keeps the Value

An anonymous function can use the variables around it. It is then a closure. It keeps the value that a variable had when the code made the function. If you bind the variable again later, the closure keeps the old value:

```elixir
iex> x = 1
iex> f = fn -> x end
iex> x = 2
iex> f.()
1
```

The same code in Python returns `2`, because a Python closure looks up the variable when it runs. This Python code has the same cause:

```python
funcs = [lambda: i for i in range(3)]
print([f() for f in funcs])  # [2, 2, 2]
```

```elixir
iex> funcs = Enum.map(0..2, fn i -> fn -> i end end)
iex> Enum.map(funcs, fn f -> f.() end)
[0, 1, 2]
```

Go had this problem with loop variables until Go 1.22. C# 5 fixed it for `foreach`, but a `for` loop still shares one variable.

### The Pipe Operator

Many functions do one step each, and a program connects them. Nested calls are difficult to read, because the first step is the innermost call. The pipe writes the steps in their order.

`a |> f(b)` is `f(a, b)`. The pipe puts the value on its left side as the first argument of the call on its right side.

```elixir
iex> "the cat the dog" |> String.split() |> Enum.uniq() |> Enum.sort() |> Enum.join(" ")
"cat dog the"
```

The same code in Python and in C#:

```python
" ".join(sorted(set("the cat the dog".split())))
```

```csharp
string.Join(" ", "the cat the dog".Split(' ').Distinct().Order());
```

Python reads from the inside out. C# reads from left to right because of extension methods. The Elixir pipe also reads from left to right, and it needs no extension methods. It works because each function in the standard library takes its main data as the first argument. Follow this rule in your own functions.

The compiler rewrites the pipe into nested calls, so it has no cost when the program runs. It turns `"a b" |> String.split() |> length()` into `length(String.split("a b"))`.

### Recursion and Tail Calls

Elixir has no loop statement. `Enum.sum/1`, and each other function that goes through a list, needs a function that calls itself. This is the same work by hand:

```elixir
defmodule MyList do
  def sum(list), do: sum(list, 0)

  defp sum([], total), do: total
  defp sum([head | tail], total), do: sum(tail, total + head)

  def body_sum([]), do: 0
  def body_sum([head | tail]), do: head + body_sum(tail)
end
```

```elixir
iex> MyList.sum(Enum.to_list(1..1_000_000))
500000500000
```

The call `sum(tail, total + head)` is a **tail call**: it is the last operation of the function. The BEAM reuses the stack frame for a tail call, so this loop runs in constant memory. In `body_sum/1`, the addition comes after the call, so each call keeps a frame. `MyList.body_sum/1` also works for one million elements, because the stack of a process grows in the same block of memory as its heap.

| Language | Tail call optimisation | Stack limit |
| --- | --- | --- |
| Python | none | 1,000 frames by default (`sys.getrecursionlimit()`) |
| Go | none | 1 GB on 64-bit systems, then the program stops |
| C# | not guaranteed | a fixed size for each thread (1 MB on Windows). An overflow stops the process |
| Elixir | always | the stack grows with the heap of the process. The limit is the available memory |

In practice, you write few recursive functions. The `Enum` module covers most loops.

### Module Attributes and Names of Other Modules

A module attribute such as `@timeout 5_000` is a constant that the compiler reads when it compiles the module. Compare `const` in Go and C#. A function that reads `@timeout` gets the value as a literal in its code. The [tutorial on macros](../elixir-macros/index.md#5-module-attributes-live-only-while-the-module-compiles) shows where the value lives while the module compiles.

| Elixir | Python | Go | C# |
| --- | --- | --- | --- |
| `alias MyApp.Accounts.User` | `from myapp.accounts import User` | `import "myapp/accounts"` | `using MyApp.Accounts;` |
| `import Enum, only: [reduce: 3]` | `from functools import reduce` | `import . "pkg"` | `using static` |
| `require Logger` | no equivalent | no equivalent | no equivalent |
| `use GenServer` | a base class or a decorator, as an approximation | no equivalent | a base class, as an approximation |

Elixir needs no import to call a function in another module. `String.upcase("a")` always works. `alias` only makes a long name shorter. A macro is a function that runs in the compiler and writes code. `require` is necessary before you use the macros of a module. `use` lets another module add code to yours, as `use ExUnit.Case` did in section 2. Section 13 shows how.

Clauses choose at the start of a function. In the shop, some choices come later: the code adds the prices first, and then the discount depends on the total. A new function for each such choice splits code that belongs together.

## 6. Control Flow Made of Expressions

Inside one function, you choose with `if`, `case` and `cond`, and you repeat work with `Enum` and comprehensions.

### if

Each construct in Elixir returns a value. `if` is an expression, as the ternary operator is in C#. Without `else`, `if` returns `nil` when the condition is false:

```elixir
iex> size = if 5 > 3, do: :big, else: :small
iex> size
:big
```

A variable that you bind inside `if`, `case` or another block is not visible outside the block. In Python, a variable that you set inside an `if` stays in the scope of the function. To get a value out of a block, bind the result of the block. This code does not do what a Python developer expects:

```elixir
x = 1

if true do
  x = 2
end

x
```

The result is `1`: the inner `x` is a new variable. The compiler warns `variable "x" is unused`, and adds that a variable with the same name is in the context. The correct form is `x = if true, do: 2, else: x`.

### case and cond

`case` takes one value and a list of patterns. This `case` gives the price of a letter or a parcel, as two clauses of section 5 do:

```elixir
price =
  case delivery do
    {:letter, _grams} -> 150
    {:parcel, grams} -> 500 + div(grams, 1_000) * 200
  end
```

The same in Python and in C#:

```python
match delivery:
    case ("letter", _):
        price = 150
    case ("parcel", grams):
        price = 500 + grams // 1000 * 200
```

```csharp
var price = delivery switch
{
    ("letter", _) => 150,
    ("parcel", var grams) => 500 + grams / 1000 * 200,
    _ => throw new ArgumentException("unknown delivery"),
};
```

Clauses and `case` do the same work. Use clauses when the whole function depends on the pattern, and `case` for one step in a function.

`cond` has no value to match. It takes the first condition that is true:

```elixir
defmodule Discount do
  def percent(total) do
    cond do
      total >= 10_000 -> 10
      total >= 5_000 -> 5
      true -> 0
    end
  end
end
```

`case` and `cond` raise an error when no branch matches: `CaseClauseError` and `CondClauseError`. Therefore a `cond` often ends with `true ->`.

| Construct | Use it to | Python | Go | C# |
| --- | --- | --- | --- | --- |
| `case` | match one value against patterns | `match` | type `switch` | `switch` expression |
| `cond` | test conditions in order | `if`/`elif`/`else` | `switch { case x < 0: }` | `if`/`else if` |

### Loops: Enum, Comprehensions and Stream

Elixir has no `while`, and no variable that changes from one step of a loop to the next. Most code uses the `Enum` module or a comprehension, and not the recursion of section 5.

A comprehension starts with `for`. This one takes each number from 1 to 10, keeps the even numbers, and returns a list of their squares. The same code in Python and C# follows it:

```elixir
iex> for x <- 1..10, rem(x, 2) == 0, do: x * x
[4, 16, 36, 64, 100]
```

```python
[x * x for x in range(1, 11) if x % 2 == 0]
```

```csharp
Enumerable.Range(1, 10).Where(x => x % 2 == 0).Select(x => x * x);
```

A comprehension can also put its results into another collection, or reduce them to one value:

```elixir
iex> for {key, value} <- %{a: 1, b: 2}, into: %{}, do: {key, value * 10}
%{a: 10, b: 20}
iex> for x <- [1, 2, 3], reduce: 0 do
...>   sum -> sum + x
...> end
6
```

In the second comprehension, `reduce: 0` gives `sum` its first value. The result of each step is the `sum` of the next step.

The `Enum` functions that you use most, and their equivalents:

| Elixir | Python | C# LINQ | Go |
| --- | --- | --- | --- |
| `Enum.map/2` | `map`, comprehension | `Select` | a `for` loop |
| `Enum.filter/2` | `filter`, comprehension | `Where` | a `for` loop |
| `Enum.reduce/3` | `functools.reduce` | `Aggregate` | a `for` loop |
| `Enum.find/2` | `next(x for x in xs if ...)` | `FirstOrDefault` | `slices.IndexFunc` |
| `Enum.sort_by/2` | `sorted(xs, key=...)` | `OrderBy` | `slices.SortFunc` |
| `Enum.group_by/2` | `itertools.groupby` (needs sorted input) | `GroupBy` | a loop and a map |
| `Enum.frequencies/1` | `collections.Counter` | `CountBy` | a loop and a map |
| `Enum.chunk_every/2` | `itertools.batched` | `Chunk` | `slices.Chunk` |
| `Enum.zip/2` | `zip` | `Zip` | a `for` loop |

`Enum` is eager. Each step makes a full list before the next step starts. `Stream` is lazy. It makes each element only when the next step asks for it. Compare Python generators, deferred execution in LINQ, and `iter.Seq` in Go 1.23.

```elixir
iex> 1..1_000_000_000 |> Stream.map(&(&1 * 2)) |> Stream.filter(&(rem(&1, 3) == 0)) |> Enum.take(3)
[6, 12, 18]
```

This pipeline reads only the first nine numbers of the range. With `Enum.map/2` and `Enum.filter/2`, the pipeline makes a list of one billion elements first.

The order of the work is different too. With `Enum`, the first step handles each number before the second step starts. With `Stream`, the number 1 goes through all the steps, then the number 2, and the pipeline stops at the third result.

The shop can choose and repeat now. Its item is still the tuple `{"tea", 450}`, which has no place for a quantity. So a customer who wants two packs of tea must add the same item two times.

## 7. Data Models Without Classes

A third value in the tuple looks like the solution. This section shows what goes wrong with it, and gives names to the parts of the data. Then it shows the two Elixir forms of an interface: one for data, and one for modules.

### Structs

`Cart.add/2` takes an item of any kind, so you can put `{"tea", 450, 2}` into a cart. But the total of this cart fails:

```elixir
iex> Cart.total([{"tea", 450, 2}])
** (FunctionClauseError) no function clause matching in anonymous fn/1 in Cart.total/1

    The following arguments were given to anonymous fn/1 in Cart.total/1:

        # 1
        {"tea", 450, 2}
```

The function in `Cart.total/1` matches only a tuple of two values. You must now change this pattern, and each other pattern for an item. Also, nothing in `{"tea", 450, 2}` says that `2` is the quantity.

A struct gives each part a name. It is a map with a name and a fixed set of keys. This is the item of the cart as a struct, in a module of its own:

```elixir
defmodule Item do
  @enforce_keys [:name, :cents]
  defstruct [:name, :cents, quantity: 1]

  def change_quantity(%Item{} = item, quantity), do: %{item | quantity: quantity}
end
```

```elixir
iex> tea = %Item{name: "tea", cents: 450}
iex> tea.quantity
1
iex> two = Item.change_quantity(tea, 2)
iex> {tea.quantity, two.quantity}
{1, 2}
iex> is_map(tea)
true
```

`defstruct` lists the keys and their defaults. `@enforce_keys` names the keys that you must always give. The compiler checks the keys when it expands the struct:

```elixir
iex> %Item{nmae: "tea", cents: 450}
** (KeyError) key :nmae not found
    (shop 0.1.0) expanding struct: Item.__struct__/1
iex> %Item{name: "tea"}
** (ArgumentError) the following keys must also be given when building struct Item: [:cents]
    (shop 0.1.0) expanding struct: Item.__struct__/1
```

`%{item | quantity: quantity}` returns a new struct and leaves `item` as it was. The `|` form changes only keys that exist. The pattern `%Item{} = item` in the head of `change_quantity/2` matches only an `Item`, and tells the compiler the type of `item`. Then the compiler checks the update too: with `quantiy:` in place of `quantity:`, it warns `expected a map with key :quantiy in map update syntax`. C# records have the same operation. This line is C#:

```csharp
var two = tea with { Quantity = 2 };
```

The functions for a struct go into its module and take the struct as the first argument. Compare:

| Language | Call |
| --- | --- |
| Python | `item.change_quantity(2)` |
| Go | `item.ChangeQuantity(2)`, where `func (i Item) ChangeQuantity(n int) Item` |
| C# | `item.ChangeQuantity(2)` |
| Elixir | `Item.change_quantity(item, 2)`, or `item \|> Item.change_quantity(2)` |

A Go method with a value receiver is the closest model. It is a function with the struct as its first argument. Elixir only removes the dot syntax.

### Protocols: One Operation for Many Types of Data

The shop also sells gift cards. A gift card has a value and no quantity, so its price comes from a different calculation. The cart needs one operation, "the price of this thing", that works for both. A protocol defines such an operation. Each data type gives its own implementation, and Elixir selects the implementation from the type of the first argument:

```elixir
defprotocol Price do
  @doc "Returns the price in cents."
  def cents(thing)
end

defmodule GiftCard do
  defstruct [:value]
end

defimpl Price, for: Item do
  def cents(%Item{cents: cents, quantity: quantity}), do: cents * quantity
end

defimpl Price, for: GiftCard do
  def cents(%GiftCard{value: value}), do: value
end
```

```elixir
iex> cart = [%Item{name: "tea", cents: 450, quantity: 2}, %GiftCard{value: 2_000}]
iex> Enum.sum_by(cart, &Price.cents/1)
2900
```

The cart does not need to know which things it holds. A new kind of thing needs only its own `defimpl`. The later sections keep the short tuples of section 2, because they do not depend on the kind of item.

| Language | Nearest feature | Difference |
| --- | --- | --- |
| Go | an interface | a Go method must be in the package of its type. A `defimpl` can be in any module, also for a type that you do not own |
| C# | an interface | the class must declare the interface. An extension method cannot implement an interface |
| Python | `functools.singledispatch` | very close |

The standard library uses protocols for operations that you know from other languages:

| Elixir protocol | Python | Go | C# |
| --- | --- | --- | --- |
| `String.Chars` (`to_string/1`) | `__str__` | `fmt.Stringer` | `ToString()` |
| `Inspect` (`inspect/1`) | `__repr__` | `fmt.GoStringer` | the `DebuggerDisplay` attribute |
| `Enumerable` | `__iter__` | `iter.Seq` | `IEnumerable<T>` |
| `JSON.Encoder` | `json.JSONEncoder.default` | `json.Marshaler` | `JsonConverter<T>` |

A value without an implementation raises `Protocol.UndefinedError` when the program runs, not when it compiles. At the end of `mix compile`, Mix consolidates each protocol: it writes the list of the implementations into the protocol module as function clauses, so that a call finds the implementation with a pattern match. The [tutorial on macros](../elixir-macros/index.md#8-a-protocol-selects-code-from-the-type-of-the-data) shows the generated code.

### Behaviours: a Contract for a Module

A protocol chooses code from the type of the data. Sometimes the caller must choose the code: the shop sends a message by email in production, and only records it in a test. A behaviour is a list of functions that a module promises to define. It is the Elixir form of an interface for a service.

`@callback` puts one function on this list, with its types. A type comes after `::`. `String.t()` is a string, `term()` is any value, and `|` means "or". `@behaviour Notifier` is the promise of a module, and `@impl Notifier` marks a function from the list:

```elixir
defmodule Notifier do
  @callback deliver(to :: String.t(), body :: String.t()) :: :ok | {:error, term()}
end

defmodule EmailNotifier do
  @behaviour Notifier

  @impl Notifier
  def deliver(to, body) do
    IO.puts("Email to #{to}: #{body}")
    :ok
  end
end

defmodule Orders do
  def confirm(notifier, address), do: notifier.deliver(address, "Your order is on its way.")
end
```

```elixir
iex> Orders.confirm(EmailNotifier, "ann@example.com")
Email to ann@example.com: Your order is on its way.
:ok
```

A module name is an atom, so `Orders.confirm/2` gets the module as an ordinary value. Production code can read the module from the configuration. Tests give a mock module, and the Mox library makes mocks from a behaviour. The compiler checks `@behaviour` and `@impl` when it compiles the module, and warns about a callback that the module does not define. The [tutorial on macros](../elixir-macros/index.md#7-a-behaviour-lets-the-library-call-your-functions) shows how libraries call your callbacks.

| | Protocol | Behaviour |
| --- | --- | --- |
| Elixir selects the code from | the type of the data | the module that the caller gives |
| Use it for | one operation on many data types: text output, conversion to JSON | implementations that you can replace: an email or SMS adapter |
| Nearest C# feature | an interface on a value type | an interface for a service, with dependency injection |

### Types

Elixir checks types when the program runs, as Python does. Three tools give more safety:

1. **Typespecs** document a function. They have no effect when the program runs. These lines belong in `Item`. `__MODULE__` is the name of the module around it, here `Item`, and `t` is the usual name for the type of its struct:

   ```elixir
   @type t :: %__MODULE__{}
   @spec change_quantity(t(), integer()) :: t()
   ```

2. **Dialyzer** reads the typespecs and the compiled code, and finds some contradictions. Run it with the `dialyxir` library and `mix dialyzer`.

3. **The compiler** has a gradual, set-theoretic type system since Elixir 1.17: a type is a set of values, and the compiler gives no warning where it does not know the type. In Elixir 1.20, it infers types from patterns, guards and function bodies, with no annotations. It found the error in this function:

   ```elixir
   def label(count) when is_integer(count), do: String.upcase(count)
   ```

   ```text
   warning: incompatible types given to String.upcase/1:

       String.upcase(count)

   given types:

       -integer()-

   but expected one of:

       binary()
   ```

A type warning does not stop the build, as a type error does in Go and C#. Run `mix compile --warnings-as-errors` in CI to make each warning stop the build.

The compiler finds a wrong type before the program runs. It cannot find a customer who does not exist or who has no money, because this data has the correct type. The program sees the problem only when it runs.

## 8. Errors: Tagged Tuples, Exceptions, and Crashes

`Cart.total(["coffee"])` stopped with an error in section 2. That is correct for a mistake in the code. But an unknown customer is not such a mistake, so the caller must handle it. Elixir has three mechanisms for errors, and each one has a different purpose:

| Mechanism | Use it for | Nearest equivalent |
| --- | --- | --- |
| A tagged tuple: `{:ok, value}` or `{:error, reason}` | errors that the caller expects and handles | Go `(value, error)` |
| An exception: `raise` and `rescue` | errors in the code, or input that the caller cannot handle | Python and C# exceptions, but Elixir uses them much less |
| A process that stops | an unexpected state. A supervisor starts the process again | a crashed container that Kubernetes starts again |

### Tagged Tuples

Many functions come in two forms. The form without `!` returns a tuple. The form with `!` raises an exception:

```elixir
iex> File.read("missing.txt")
{:error, :enoent}
iex> File.read!("missing.txt")
** (File.Error) could not read file "missing.txt": no such file or directory
```

| Language | Read a file that does not exist |
| --- | --- |
| Python | `open()` raises `FileNotFoundError` |
| Go | `os.ReadFile` returns an `error` |
| C# | `File.ReadAllText` throws `FileNotFoundException` |
| Elixir | `File.read/1` returns `{:error, :enoent}`. `File.read!/1` raises `File.Error` |

A payment in the shop has two steps that can fail: find the balance of the customer, and compare it with the price. A match with `=` is the simple solution for the first step, because it takes the balance out of the tuple:

```elixir
iex> balances = %{"ann" => 1_000, "bo" => 0}
iex> {:ok, balance} = Map.fetch(balances, "cy")
** (MatchError) no match of right hand side value:

    :error
```

`Map.fetch/2` returns the atom `:error` for a key that does not exist, so the match raises an exception, as for a mistake in the code. But the shop must give this customer an answer.

`with` matches too, but it does not raise. It chains steps that return tuples, and runs each match in order. If one match fails, `with` stops and returns the value that did not match, or gives it to the `else` branch. Each `<-` line does the work of one `if err != nil { return err }` block in Go:

```elixir
defmodule Checkout do
  def pay(balances, customer, cents) do
    with {:ok, balance} <- Map.fetch(balances, customer),
         :ok <- check_balance(balance, cents) do
      {:ok, %{balances | customer => balance - cents}}
    else
      :error -> {:error, :unknown_customer}
      {:error, :insufficient_funds} = error -> error
    end
  end

  defp check_balance(balance, cents) when balance >= cents, do: :ok
  defp check_balance(_balance, _cents), do: {:error, :insufficient_funds}
end
```

```elixir
iex> balances = %{"ann" => 1_000, "bo" => 0}
iex> Checkout.pay(balances, "ann", 450)
{:ok, %{"ann" => 550, "bo" => 0}}
iex> Checkout.pay(balances, "cy", 450)
{:error, :unknown_customer}
iex> Checkout.pay(balances, "bo", 450)
{:error, :insufficient_funds}
```

The `else` branch turns the `:error` of `Map.fetch/2` into `{:error, :unknown_customer}`. If no clause of `else` matches, `with` raises `WithClauseError`.

### Exceptions

An exception stops the function and all its callers, until a `rescue` handles it. You need `rescue` seldom, mostly around a library that raises:

```elixir
iex> try do
...>   String.to_integer("abc")
...> rescue
...>   error in ArgumentError -> {:error, Exception.message(error)}
...> end
{:error, "errors were found at the given arguments:\n\n  * 1st argument: not a textual representation of an integer\n"}
```

`try` also has `after`, which always runs, as `finally` does. To define an exception, use `defexception`. Elixir also has `throw` and `catch`, but code seldom uses them.

### Let It Crash

A mistake in the code is different. No caller can handle it well. In Python and C#, many developers put code in `try` blocks that log an error and continue with a default value. In Elixir, match only the shape that you expect. If the data has a different shape, let the process crash. The two functions of `Settings` read a port from a configuration map:

```elixir
defmodule Settings do
  def port_or_default(config) do
    case Map.fetch(config, :port) do
      {:ok, port} when is_integer(port) -> port
      _ -> 4000
    end
  end

  def port!(%{port: port}) when is_integer(port), do: port
end
```

```elixir
iex> Settings.port_or_default(%{prot: 8080})
4000
iex> Settings.port!(%{prot: 8080})
** (FunctionClauseError) no function clause matching in Settings.port!/1

    The following arguments were given to Settings.port!/1:

        # 1
        %{prot: 8080}

    Attempted function clauses (showing 1 out of 1):

        def port!(-%{port: port}-) when -is_integer(port)-
```

The defensive version hides the typo `prot`, and the server listens on the wrong port. The assertive version stops with the value that did not match. In a process, the crash stops only that process. The process logs the error, and its supervisor starts it again in a known good state. Many errors come from a bad state in memory, and the new start removes that state.

A Go HTTP server recovers from a panic in a handler, and an ASP.NET Core server catches an exception in a request. These servers use the same idea at one boundary: the request. Elixir makes the boundary general. The boundary is the process, and you decide where processes start and stop.

One point is open. Processes share no memory, so a supervisor cannot look into another process. It must learn in some other way that the process stopped.

## 9. Processes and Messages

Processes work together with messages. The `Agent` of section 2 is an example: it is a process that gets messages and answers them. This section shows the parts that it uses: how to start a process, how to send a message, and how to wait for one. Then it shows how a process sees that another process stopped.

### Start a Process and Send a Message

Section 1 started a process with `spawn`. This process sends a message back to the shell:

```elixir
iex> parent = self()
iex> pid = spawn(fn -> send(parent, {:hello, self()}) end)
iex> receive do
...>   {:hello, ^pid} -> :got_it
...> after
...>   1000 -> :timeout
...> end
:got_it
```

- `self/0` returns the pid of the process that calls it. Here it is first the shell and then the new process.
- `spawn/1` starts a process that runs the function, and returns its pid.
- `send/2` puts a copy of the message at the end of the **mailbox** of a process, the place where its messages wait. It returns at once.
- `receive` waits for the first message that matches one of its patterns. `after` sets a timeout in milliseconds.

### The Rules of the Mailbox

- Each process has one mailbox, and only that process reads it.
- `send/2` never waits. The mailbox has no size limit. If you send 10,000 messages to a process that never reads them, all 10,000 wait in its mailbox.
- Messages from one sender to one receiver arrive in the order of the sends. Elixir does not define the order of messages from different senders.
- `receive` skips the messages that match no pattern, and leaves them in the mailbox.
- A process in `receive` with no message that matches waits, and uses no CPU. A new message wakes it up.

The diagram shows a `receive` that waits for one kind of message, while two other messages are in the mailbox:

![A process has two messages in its mailbox. Its receive accepts only a reply, so it skips both messages and waits. Another process sends a reply. The receive takes the reply out of the mailbox, and the two older messages stay there.](steps/selective-receive.svg)

`receive` reads the mailbox from the first message each time. Many old messages that match no pattern make each `receive` slow.

A process can register a name with `Process.register(pid, :name)`. Then `send(:name, message)` works. The `Registry` module registers names with any key, such as a user ID.

### Mailboxes Compared With Go Channels

| | Go channel | Elixir mailbox |
| --- | --- | --- |
| What has an identity | the channel. Goroutines have no ID | the process. The mailbox belongs to it |
| Who reads | each goroutine that has the channel | only the process that owns the mailbox |
| Capacity | fixed. 0 means unbuffered | no limit |
| When the sender waits | when the channel is full | never |
| Wait for more than one source | `select` over channels | one `receive` with more than one pattern |
| What the receiver gets | a copy of the value. Pointers inside share memory | a full copy with no shared memory |

**Trap:** the mailbox has no limit. If a producer sends faster than the consumer works, the mailbox grows until the BEAM uses all the memory of the computer. A Go channel makes the producer wait. In Elixir, you add backpressure yourself. The usual way is a call that makes the sender wait for a reply. The next section shows `GenServer.call/3`, which does this. For data pipelines, use the GenStage or Broadway libraries.

### Links and Monitors

A message does not tell you that a process stopped. For this, a process can watch another process in two ways:

| | Link | Monitor |
| --- | --- | --- |
| Start | `spawn_link/1`, `Process.link/1` | `spawn_monitor/1`, `Process.monitor/1` |
| Direction | both ways | one way |
| When the other process crashes | this process gets an exit signal and crashes too | this process gets a `:DOWN` message |
| Use it to | connect processes that cannot work without each other | watch a process without a dependency on it |

Each process ends with a reason. The reason is `:normal` when its function returns. `exit/1` ends a process with the reason that you give it. `spawn_monitor/1` starts a process and a monitor for it. It returns the pid and a **reference**, a unique value that names this monitor. The `:DOWN` message holds the reference, the word `:process`, the pid and the reason:

```elixir
iex> {pid, ref} = spawn_monitor(fn -> exit(:boom) end)
iex> receive do
...>   {:DOWN, ^ref, :process, ^pid, reason} -> reason
...> end
:boom
```

An exit with the reason `:normal` does not stop a linked process. A supervisor, the process that starts others again, uses links. It calls `Process.flag(:trap_exit, true)`, which turns exit signals into ordinary `{:EXIT, pid, reason}` messages. Therefore the supervisor does not crash with its children.

### Tasks

Often you need only the result of some work that runs at the same time as other work. `Task` starts a process for it and waits for the result, so you write no `send` and no `receive`:

```elixir
iex> task = Task.async(fn -> 1 + 1 end)
iex> Task.await(task)
2
iex> ["a", "b", "c"]
...> |> Task.async_stream(&String.upcase/1, max_concurrency: 2)
...> |> Enum.map(fn {:ok, upper} -> upper end)
["A", "B", "C"]
```

| Elixir | Python | Go | C# |
| --- | --- | --- | --- |
| `Task.async/1`, `Task.await/2` | `asyncio.create_task`, `await` | `go func()` and a channel | `Task.Run`, `await` |
| `Task.await_many/2` | `asyncio.gather` | `errgroup.Group.Wait` | `Task.WhenAll` |
| `Task.async_stream/3` with `max_concurrency` | `ThreadPoolExecutor.map` | `errgroup` with `SetLimit` | `Parallel.ForEachAsync` |

`Task.async/1` links the task to the caller. If the task crashes, the caller crashes too. `Task.await/2` waits 5 seconds by default, then exits the caller. Elixir has no `async` keyword, so a function needs no special form to run concurrently. A function is synchronous inside its process. Concurrency comes from many processes.

Each process that you started in this section ended after its work. The cart of a visitor must stay for the whole visit. And when its process fails, a monitor only reports this, and nothing starts the process again.

## 10. OTP: GenServer, Supervisor, and Application

So a real program needs two more things: processes that keep a state for a long time, and something that starts them again after an error. OTP, the standard library of Erlang for concurrent systems, has ready parts for both. Its name was "Open Telecom Platform".

### A Server Process by Hand

The shop counts its visitors, and a process keeps the number. No value can change, so the process keeps its state in the argument of a function that calls itself:

```elixir
defmodule ManualCounter do
  def start(initial), do: spawn(fn -> loop(initial) end)

  def increment(pid), do: send(pid, :increment)

  def get(pid) do
    send(pid, {:get, self()})

    receive do
      {:count, value} -> value
    end
  end

  defp loop(count) do
    receive do
      :increment ->
        loop(count + 1)

      {:get, caller} ->
        send(caller, {:count, count})
        loop(count)
    end
  end
end
```

```elixir
iex> pid = ManualCounter.start(0)
iex> ManualCounter.increment(pid)
iex> ManualCounter.increment(pid)
iex> ManualCounter.get(pid)
2
```

Each message makes a new state value. The recursive call is a tail call, so the stack does not grow. Without a tail call, the stack grows with each message, until the process uses all memory. The process handles one message at a time, so the state needs no lock. This is how Elixir keeps state without mutation.

The same counter in Go and in C#:

```go
func counter(increment <-chan struct{}, get chan<- int) {
	count := 0
	for {
		select {
		case <-increment:
			count++
		case get <- count:
		}
	}
}
```

```csharp
public sealed class Counter
{
    private readonly object _gate = new();
    private int _count;

    public void Increment() { lock (_gate) { _count++; } }
    public int Get() { lock (_gate) { return _count; } }
}
```

The Go version is the closest model: one goroutine owns the state and handles one request at a time.

### GenServer

Each server of this kind has the same loop. Only the messages and the state are different. `GenServer` (generic server) runs the loop for you. It also gives timeouts, synchronous calls, names and debug tools.

```elixir
defmodule Counter do
  use GenServer

  def start_link(initial), do: GenServer.start_link(__MODULE__, initial, name: __MODULE__)
  def increment, do: GenServer.cast(__MODULE__, :increment)
  def get, do: GenServer.call(__MODULE__, :get)

  @impl true
  def init(initial), do: {:ok, initial}

  @impl true
  def handle_cast(:increment, count), do: {:noreply, count + 1}

  @impl true
  def handle_call(:get, _from, count), do: {:reply, count, count}
end
```

```elixir
iex> Counter.start_link(0)
iex> Counter.increment()
:ok
iex> Counter.get()
1
```

`name: __MODULE__` gives the process the name `Counter`, so the callers need no pid. One module holds the code of two processes. `start_link/1`, `increment/0` and `get/0` are the client API: they run in the process of the caller, and send messages. `init/1`, `handle_cast/2` and `handle_call/3` are callbacks: they run in the `Counter` process. A slow computation in `get/0` blocks the caller, and a slow computation in `handle_call/3` blocks each caller of the server.

`init/1` returns the first state, in `{:ok, initial}`. The other callbacks get the state as their last argument, and return the next state:

- `{:noreply, count + 1}` makes `count + 1` the next state, and sends nothing to the caller.
- `{:reply, count, count}` sends the first `count` to the caller, and keeps the second one as the next state. `_from` identifies the caller. GenServer needs it for the reply, and this code does not.

| Function for the client | Callback in the server | Does the caller wait |
| --- | --- | --- |
| `GenServer.start_link/3` | `init/1` | yes, until `init/1` returns |
| `GenServer.call/3` | `handle_call/3` | yes, for 5 seconds by default |
| `GenServer.cast/2` | `handle_cast/2` | no |
| `send/2`, a timer, a monitor | `handle_info/2` | no |

`GenServer.call/3` sends a message with a unique reference, and waits for the reply with the same reference. If the server stops first, or if no reply comes in 5 seconds, the caller exits. A caller that does not catch the exit crashes too.

**Trap:** one GenServer handles one message at a time. All callers wait in one queue. Do not put data that many processes read often behind one GenServer. Use ETS or `:persistent_term` ([Other OTP Tools](#other-otp-tools)).

<details class="deep">
<summary><strong>Deep dive: the messages of GenServer.call/3.</strong> The monitor, the alias and the two messages of one call, from the source of OTP 29.</summary>

### The Messages of GenServer.call/3

`GenServer.call/3` calls `:gen.call/4` of Erlang. In OTP 29, the function `do_call/4` in `gen.erl` does these steps:

![The caller process on the left and the Counter process on the right, with time from top to bottom. Step 1: the caller monitors Counter with an alias. Step 2: the caller sends the message {:"$gen_call", {caller pid, [:alias | ref]}, :get}. Step 3: the GenServer loop of Counter receives the message and calls handle_call(:get, from, count), which returns {:reply, count, count}. Step 4: Counter sends {[:alias | ref], count} to the alias. Step 5: the receive of the caller matches the reference, removes the monitor and returns the count. Two other outcomes: if Counter stops first, the monitor sends :DOWN and the caller exits with the same reason; after 5,000 ms the caller exits with :timeout, and the alias drops a late reply.](images/genserver-call.svg)

- The monitor tells the caller when the server stops. Without it, a call to a dead server waits until the timeout.
- The alias is an address that stops working when the caller removes the monitor. A late reply after the timeout goes nowhere, so it does not stay in the mailbox of the caller.
- The caller made the reference just before. The compiler knows this, and lets `receive` skip all the messages that were in the mailbox before the reference.
- A process can also run on another node, a BEAM on another computer. A call to it sends the same messages. If the connection stops, the caller exits with `{:nodedown, node}`.

</details>

### Supervisor

`Counter` runs, but when it fails, nothing starts it again. This is the work of a supervisor. `mix new shop --sup` made one: the function `start/2` in `lib/shop/application.ex` runs when the project starts, and it starts a supervisor with the processes in the list `children`. The list is empty. Put `Counter` into it:

```elixir
children = [
  {Counter, 0}
]
```

`{Counter, 0}` tells the supervisor to call `Counter.start_link(0)`. This works because `use GenServer` adds the function `child_spec/1` to the module:

```elixir
iex> Counter.child_spec(0)
%{id: Counter, start: {Counter, :start_link, [0]}}
```

Stop the shell, and start it again with `iex -S mix`. `Counter` runs now, and you did not start it. Kill it, and call it again:

```elixir
iex> Counter.increment()
iex> Counter.get()
1
iex> Process.exit(Process.whereis(Counter), :kill)
true
iex> Process.sleep(10)
iex> Counter.get()
0
```

The supervisor started a new `Counter` process, with a new pid and the first state, `0`. The old state and the messages in the old mailbox are gone. The `Process.sleep/1` gives the supervisor time to start the new process. Without it, the call can come before the new process registers the name `Counter`, and the call exits with `:noproc`.

The diagram shows the same, with an error in place of the kill:

![A supervisor starts Counter with the count 0. A caller sends three increments, and the count is 3. An error stops Counter, and its state and its mailbox are gone. The supervisor gets an exit signal and calls start_link again. The new Counter has a new pid, the same name and the count 0.](steps/supervisor-restart.svg)

A supervisor has a strategy for its children:

| Strategy | When one child stops, the supervisor |
| --- | --- |
| `:one_for_one` | starts only that child again |
| `:one_for_all` | stops all other children, and starts all of them again |
| `:rest_for_one` | stops the children that started after that child, and starts that child and them again |

By default, a supervisor accepts 3 restarts in 5 seconds. At the fourth crash of a child in this time, the supervisor stops with the reason `:shutdown`, and its own supervisor reacts. The failure goes up the tree of supervisors until one level can fix it, or the application stops.

The supervisor itself logs nothing by default. The process that failed writes its error to the log. The `Logger` option `handle_sasl_reports` turns on the reports of the supervisor.

Kubernetes starts a crashed pod again, and systemd starts a crashed service again. A supervisor does the same for one process inside the BEAM, in microseconds, while the rest of the system continues to run.

### One Cart for Each Visitor

`Counter` is in the list of children, so it starts with the program. The process for the cart of a visitor must start later, when the visitor comes. A `DynamicSupervisor` starts children at any time. It is a child of the first supervisor, and this is the complete module:

```elixir
defmodule Shop.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      {Counter, 0},
      {DynamicSupervisor, name: Shop.CartSupervisor}
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: Shop.Supervisor)
  end
end
```

`Shop.CartSupervisor` is only the name of the process, and not a module. Stop the shell, and start it again with `iex -S mix`. `recompile` is not enough here: it loads the new code, but it does not start the new supervisor.

Now the shop starts the cart of Ann under a supervisor. Compare it with step 5 of section 2:

```elixir
iex> {:ok, ann} = DynamicSupervisor.start_child(Shop.CartSupervisor, {Agent, fn -> [] end})
iex> Agent.update(ann, fn items -> Cart.add(items, {"tea", 450}) end)
:ok
iex> Agent.get(ann, fn items -> Cart.total(items) end)
450
```

This is the picture of section 1. When the process of one visitor fails, the other carts stay, and the supervisor starts a new process with an empty cart.

The new process has a new pid, and the variable `ann` still holds the old one. A real shop therefore finds the process by the name of the visitor, with a `Registry`. The [tutorial on process design](../process-design/index.md) builds this, and shows when a process for each visitor is a good choice.

### Application

An OTP **application** is a component with a start function and a tree of supervisors. Your Mix project is an application, and each dependency is an application. `mix.exs` names the module `Shop.Application`, and the BEAM calls its `start/2` when the application starts:

```elixir
def application do
  [
    extra_applications: [:logger],
    mod: {Shop.Application, []}
  ]
end
```

Configuration goes into `config/config.exs`, and into `config/runtime.exs` for values that the program reads when it starts, such as environment variables. Code reads it with `Application.fetch_env!/2`. Compare `appsettings.json` with `IOptions<T>` in C#, and a settings module in Python.

### Other OTP Tools

You used `Agent`, `GenServer`, `Supervisor` and `DynamicSupervisor`. These are the other tools that you meet often:

| Tool | What it does | Nearest equivalent |
| --- | --- | --- |
| `Task.Supervisor` | supervises tasks that start when the program runs | a worker pool |
| `Registry` | finds a process by a key | a concurrent map from a key to a worker |
| `:ets` | an in-memory table that many processes can read and write. Data copies in and out | `sync.Map`, `ConcurrentDictionary` |
| `:persistent_term` | global data with very fast reads. An update is expensive | a static read-only field |

The shop is complete now, but it has only the one test of section 2. Nothing checks the delivery prices, and a wrong price raises no error.

## 11. Tests and Daily Tools

This section shows the other parts of ExUnit, and the commands that you use each day.

### Tests With ExUnit

This file tests the delivery prices of section 5:

```elixir
defmodule DeliveryTest do
  use ExUnit.Case, async: true

  describe "price" do
    test "adds 200 cents for each full kilogram of a parcel" do
      assert Delivery.price({:parcel, 2_500}) == 900
    end

    test "raises for a delivery that it does not know" do
      for delivery <- [{:drone, 200}, :balloon] do
        assert_raise FunctionClauseError, fn -> Delivery.price(delivery) end
      end
    end
  end
end
```

- `describe` groups the tests of one function.
- `async: true` runs this test module at the same time as the other async modules. Each test runs in its own process.
- `assert_raise` checks that the code raises an exception. The test gives the deliveries in a list. A literal call `Delivery.price({:drone, 200})` passes too, but the compiler warns about it, as section 5 shows.
- `mix test test/delivery_test.exs:5` runs the test on line 5.
- `doctest Delivery` in a test module runs the `iex>` examples in the documentation of `Delivery` as tests.

When an assertion fails, `assert` shows the code and both sides. This is the test of section 2 with a wrong price:

```text
  1) test the total is the sum of the prices (CartTest)
     test/cart_test.exs:4
     Assertion with == failed
     code:  assert Cart.total(cart) == 600
     left:  650
     right: 600
```

These are the parts of ExUnit next to other test tools:

| Elixir | Python (pytest) | Go | C# (xUnit) |
| --- | --- | --- | --- |
| `test "..." do` | `def test_...():` | `func TestX(t *testing.T)` | `[Fact]` |
| `describe "..." do` | a test class | `t.Run("...", ...)` | a nested class |
| `assert a == b` | `assert a == b` | `if a != b { t.Errorf(...) }`, testify | `Assert.Equal(b, a)` |
| `assert {:ok, _} = result` | `match` and `assert` | a type switch | `Assert.IsType` |
| `assert_raise` | `pytest.raises` | `recover` | `Assert.Throws` |
| `assert_receive {:done, _}` | no equivalent | receive from a channel with a timeout | no equivalent |
| `setup` | fixtures | helper functions | constructor, `IClassFixture` |
| `doctest Delivery` | `doctest` | `Example` functions | no equivalent |
| `async: true` | `pytest-xdist` | `t.Parallel()` | parallel test collections |

### The Shell

These helpers work in `iex`:

| Helper | What it does |
| --- | --- |
| `h Enum.map` | shows the documentation of a function |
| `i value` | shows the type of a value and information about it |
| `exports Enum` | lists the public functions of a module |
| `recompile` | compiles the project again and loads the changed modules |
| `v` | returns the last result |

### The Commands and the Files

| Command | What it does |
| --- | --- |
| `mix compile` | compiles the project |
| `mix test` | runs the tests |
| `mix format` | formats the code |
| `mix deps.get` | gets the dependencies in `mix.exs` from Hex, the package registry |
| `mix release` | makes a package for a server, with the BEAM in it |
| `elixir app.exs` | runs a script |

Elixir has two file extensions:

- **`.ex`:** the compiler writes one file for each module to `_build/`, with the extension `.beam`. Put application code here.
- **`.exs`:** Elixir compiles the file in memory and runs it one time. Use it for scripts, tests and configuration.

## 12. How the BEAM Runs Your Processes

The shop has a process for each visitor, and the text said that one program can have hundreds of thousands of them. This section shows how this works: who gets the CPU, where the memory of a process is, and what a message costs. You do not need it to write Elixir. It explains why some code is fast and some code is slow.

### One OS Process, a Few Schedulers, Many Processes

When the BEAM starts, the operating system sees one OS process. Inside it, the BEAM starts one scheduler thread for each logical processor. A scheduler runs Elixir and Erlang code. Each scheduler has a run queue of the processes that are ready to run. A scheduler with an empty run queue takes processes from the run queue of another scheduler.

The OS process has more threads. By default, it has the same number of dirty CPU schedulers and 10 dirty I/O schedulers, for native code that runs for a long time. It also has threads for I/O and timers. On a computer with 12 logical processors, the first line of `iex` shows these numbers:

```text
Erlang/OTP 29 [erts-17.1] [source] [64-bit] [smp:12:12] [ds:12:12:10] [async-threads:1] [jit]
```

- `smp:12:12`: 12 schedulers, and 12 of them online.
- `ds:12:12:10`: 12 dirty CPU schedulers, 12 of them online, and 10 dirty I/O schedulers.
- `jit`: the BEAM compiles each module to machine code when it loads the module.

An Elixir process is not an OS process and not an OS thread. It is a data structure in the BEAM: a stack and a heap in one block of memory, a mailbox, and some flags. On Erlang/OTP 29, a new process uses 2,624 bytes: 328 words of 8 bytes. 233 of these words are the heap and the stack. One instance of the BEAM is a **node**. By default, a node accepts 1,048,576 processes at the same time. The `+P` flag of `erl` changes this limit.

The diagram shows one node. A **reduction** in it is a unit of work, and a process can use 4,000 of them in one turn. A binary of more than 64 bytes is in an area that all processes share, with a count of the references to it. A NIF is a function written in C that Elixir code can call.

![One OS process, the BEAM node. Inside it, two scheduler threads, each with a run queue. Scheduler 1 runs a process and has two processes in its run queue. Scheduler 2 runs a process and has one in its run queue. Three processes wait in receive outside the run queues and use no CPU. Each process has a stack and a heap in one block, a mailbox, and a count of reductions. Below the schedulers, areas that all processes share: the binaries of more than 64 bytes with a reference count, the atom table, ETS tables, and the code and literals of the loaded modules. Beside them, the dirty CPU and dirty I/O schedulers for long native code.](images/node-schedulers.svg)

| | Python thread | asyncio task | goroutine | C# `Task` | Elixir process |
| --- | --- | --- | --- | --- | --- |
| Who schedules it | the OS, but the GIL lets one thread run Python code at a time | the event loop | the Go runtime | the .NET thread pool | the BEAM |
| When it gives up the CPU | when the OS decides, or when it releases the GIL | at an `await` | when it waits for I/O, a channel or a lock, or when the runtime preempts it | at an `await` | after a fixed amount of work, or when it waits for a message |
| Memory | shared with all threads | shared | shared | shared | private heap |
| Communication | shared objects and locks, `queue.Queue` | shared objects, `asyncio.Queue` | channels, or shared memory and a mutex | shared objects and `lock`, `Channel<T>` | messages to a mailbox |
| An unhandled error | stops the thread. Other threads continue | goes into the task result | a panic stops the whole program | goes into the task result | stops the process. Linked processes get an exit signal |

Since Python 3.13, an optional build of Python has no GIL. The default build still has it.

### Reductions: How the BEAM Preempts a Process

There are many more processes than schedulers, so the processes take turns. A scheduler gives each process a budget of 4,000 reductions. The budget is the constant `CONTEXT_REDS` in `erts/emulator/beam/erl_vm.h` of OTP 29.1. A reduction is a unit of work. A function call costs one reduction, and a built-in function costs reductions in proportion to its work. When a process uses its budget, the scheduler puts it at the end of the run queue and runs the next process. A process that waits in `receive` leaves the run queue and uses no CPU.

The diagram shows one scheduler with three processes. Two of them are loops that never end. The third one is the `Counter` of section 10, which waits for messages:

![One scheduler runs two busy loops, and Counter waits for a message. The message puts Counter at the end of the run queue. Each loop runs until its budget of 4,000 reductions is used, and then goes to the end of the run queue. Counter then runs, handles the message, and waits again.](steps/time-slices.svg)

Therefore a process in an infinite loop does not block the other processes. `Spin.forever/0` loops and never waits:

```elixir
defmodule Spin do
  def forever, do: forever()
end
```

Start two of these loops for each scheduler. Then measure a sleep of 100 ms in the shell:

```elixir
iex> loops = for _ <- 1..(System.schedulers_online() * 2), do: spawn(&Spin.forever/0)
iex> {microseconds, :ok} = :timer.tc(fn -> Process.sleep(100) end)
iex> div(microseconds, 1000)
100
iex> Enum.all?(loops, &Process.alive?/1)
true
iex> Enum.each(loops, &Process.exit(&1, :kill))
:ok
```

`:timer.tc/1` runs a function and returns its time in microseconds. The sleep ends after about 100 ms, and all the loops still run. Without preemption, the sleep never ends. The shell wakes up, goes into a run queue, and runs after the loops ahead of it use one budget each. A trace of one scheduler with two such loops showed about 2 microseconds for one budget.

Compare the other runtimes:

- **Python asyncio:** a coroutine without an `await` blocks the event loop and all other tasks.
- **C#:** a CPU loop in `async` code holds a thread of the thread pool. The pool adds threads slowly.
- **Go:** since Go 1.14, the runtime interrupts a long loop with a signal. Go is close to the BEAM here.

**Trap:** the budget applies only to Elixir and Erlang code. A NIF runs until it returns. The Erlang documentation tells a NIF to return within 1 millisecond. A longer NIF must run on a dirty scheduler. Otherwise it delays all processes in the run queue of its scheduler.

### One Heap for Each Process

The data of a process is in its heap, a block of memory. Each process has its own heap. The garbage collector works on one process at a time: it stops only that process, and the other processes continue to run. The collector is generational, and it copies the live data from one area of memory to a new area. When a process ends, the BEAM frees its whole heap at once, without a collection.

| Runtime | Heap | Garbage collector |
| --- | --- | --- |
| CPython | one heap | reference counts, and a collector for cycles |
| Go | one heap | concurrent mark and sweep, with short pauses for all goroutines |
| CLR | one heap | generational, with background collection and pauses for all threads |
| BEAM | one heap for each process | generational and copies the data, for each process separately |

A new process starts with a heap of 233 words. A short job that needs less memory ends before its first collection. On OTP 29, a process that sums 50 numbers ends with no collection. A process that builds a list of 10,000 numbers collects its own heap. Phoenix, the usual web framework for Elixir, runs each connection in its own process, so most garbage goes away with the process.

A binary of more than 64 bytes is not on a heap. It is in a shared area, with a count of the references to it. The BEAM frees the binary when the last reference goes away.

**Trap:** a part of a binary keeps the whole binary in memory. If a process keeps 10 bytes of a 10 MB binary that it received, the 10 MB stay in memory. `:binary.copy/1` makes an independent copy of the part.

<details class="deep">
<summary><strong>Deep dive: how the BEAM stores each value.</strong> Immediate values, values on the heap, and the size in words of each type.</summary>

### How the BEAM Stores Each Value

The BEAM stores each value as a term of one word. Some values fit inside that word, with a tag. They are immediate, and they use no heap. The other values have a pointer in the word, and their data is on the heap. `:erts_debug.size/1` returns the number of heap words of a value. It is a debug function of the BEAM, not a public API. These sizes come from Erlang/OTP 29 on a 64-bit system:

| Value | How the BEAM stores it | Heap words |
| --- | --- | --- |
| `:increment`, a pid of this node, `2 ** 59 - 1` | immediate: inside the word, with a tag | 0 |
| `2 ** 59` | a large integer: a header word and the digits | 2 |
| `3.14` | a header word and the 64-bit float | 2 |
| `{1, 2, 3}` | a header word and one word for each element | 4 |
| `[1, 2, 3]` | a cell of two words for each element: the value and a pointer to the rest | 6 |
| `%{id: 7, name: "Ann", roles: [:admin, :dev]}` | up to 32 keys: a tuple of the keys, sorted in an internal order, and an array of the values | 17 |
| a map with 33 integer keys | more than 32 keys: a hash array mapped trie (HAMT) | 123 |
| `"hello"` | up to 64 bytes: a header, the size and the bytes, on the heap | 3 |
| a binary of 65 bytes or more | a reference on the heap. The bytes are in the shared area | 8 for the reference |

A small integer has 60 bits on a 64-bit system, so it holds the values from -2<sup>59</sup> to 2<sup>59</sup> - 1. A larger integer moves to the heap. You do not see the change in the code: Elixir integers have no size limit, the same as Python integers.

</details>

### A Message Is a Copy

Separate heaps have a price. When a process sends a message to another process of the same node, the BEAM copies the message into memory that belongs to the receiver. The two processes never share memory that can change, so they need no lock. The Erlang efficiency guide names two exceptions:

- **A binary of more than 64 bytes.** The BEAM copies only the reference, and adds 1 to the reference count. After the send, `Process.info(pid, :binary)` shows the same binary in both processes, with the count 2.
- **A literal, a constant in the code of a module.** The BEAM does not copy it.

A message to a process on another node is different. The BEAM encodes it in the external term format and sends it through a TCP connection.

![On the left, the sender process with its heap. The heap holds a tuple with a short binary of 5 bytes and a reference to a binary of 1,000 bytes. send copies the tuple and the short binary into the mailbox of the receiver on the right. The 1,000 bytes stay in the shared area below, and their reference count goes from 1 to 2. The receiver gets its own reference.](images/message-copy.svg)

| Language | What a send passes |
| --- | --- |
| Python `queue.Queue` | a reference to the same object |
| Python `multiprocessing.Queue` | a pickled copy |
| Go channel | a copy of the value, but pointers, slices and maps inside it share memory |
| C# `Channel<T>` | a reference to the same object, for a class |
| Elixir `send/2` | a full copy, except large binaries and literals |

Send small messages, such as IDs. To send a large map to 10,000 processes costs 10,000 copies.

**Trap:** the copy does not keep shared parts. In `{list, list}`, the tuple holds two pointers to one list of 100 numbers, so the tuple uses 203 words. The receiver gets two separate lists, 403 words. You can see it in the shell:

```elixir
iex> list = Enum.to_list(1..100)
iex> pair = {list, list}
iex> {:erts_debug.size(pair), :erts_debug.flat_size(pair)}
{203, 403}
iex> shell = self()
iex> pid = spawn(fn ->
...>   receive do
...>     message -> send(shell, {:size, :erts_debug.size(message)})
...>   end
...> end)
iex> send(pid, pair)
iex> receive do
...>   {:size, words} -> words
...> end
403
```

`:erts_debug.flat_size/1` gives the size without shared parts: the size after a copy. The new process measures the message that it received, and sends the size back to the shell.

### Atoms Stay Forever

Most memory goes away with its process, but atoms do not. The BEAM keeps the name of each atom in one table for all processes, and never deletes one. The atom table holds 1,048,576 atoms by default, and an atom has a maximum of 255 characters. The `+t` flag of `erl` changes the size of the table. When the table is full, the node stops.

Therefore do not convert input from outside to atoms with `String.to_atom/1`. Use `String.to_existing_atom/1`. It accepts only the names of atoms that exist:

```elixir
iex> String.to_existing_atom("no_atom_has_this_name_7f3a")
** (ArgumentError) errors were found at the given arguments:

  * 1st argument: not an already existing atom
```

## 13. Macros and the Compiler

You used `use`, `test`, `assert` and `|>`, and the text did not say what they are. They are macros: functions that run in the compiler and write code. You can write Elixir for a long time without a macro of your own. This section shows how they work, and then all the steps of the compiler.

### Code Is Data

Elixir code becomes data before it runs. `quote` returns this data, the abstract syntax tree (AST), for an expression:

```elixir
iex> quote do: sum(1, 2)
{:sum, [], [1, 2]}
```

Every call in Elixir has this form: a tuple of the name, some metadata and the arguments.

`def` is also a call. Parentheses around the arguments of a call are optional, and a `do ... end` block becomes the keyword list `[do: ...]`, the last argument. So this function definition is a call of `def` with two arguments:

```elixir
iex> quote do
...>   def price(delivery) do
...>     delivery
...>   end
...> end
{:def, [context: Elixir, imports: [{1, Kernel}, {2, Kernel}]],
 [
   {:price, [context: Elixir], [{:delivery, [], Elixir}]},
   [do: {:delivery, [], Elixir}]
 ]}
```

`{:delivery, [], Elixir}` is a variable and not a call: its third element is an atom, and not a list of arguments. The one-line form `def price(delivery), do: delivery` gives the same AST. The [tutorial on the short forms](../elixir-short-forms/index.md) shows each short form and the call that it stands for.

### A Macro Returns Code

A macro is a function that gets an AST and returns a new AST. The compiler runs it when it compiles the code. This macro prints an expression and its result:

```elixir
defmodule Debug do
  defmacro show(expression) do
    source = Macro.to_string(expression)

    quote do
      result = unquote(expression)
      IO.puts("#{unquote(source)} = #{inspect(result)}")
      result
    end
  end
end
```

```elixir
iex> require Debug
iex> Debug.show(1 + 2 * 3)
1 + 2 * 3 = 7
7
```

A function cannot do this, because a function gets the value `7`, not the code. C# has a similar feature for this one case: the `CallerArgumentExpression` attribute.

These are the parts of the macro:

- `quote` turns code into an AST.
- `unquote` puts a value or an AST into a `quote`.
- `require Debug` makes the compiler compile `Debug` first, so that its macros exist when the caller compiles.
- The variable `result` inside the macro does not collide with a variable `result` in the caller. Elixir macros are hygienic.

Much of the language is macros: `if`, `def`, `defmodule`, `|>` and `use`. `assert` is a macro too, so a failed test can show the code of the assertion. `use GenServer` calls the macro `GenServer.__using__/1`, which adds `@behaviour GenServer`, `child_spec/1` and default callbacks to your module. This is not inheritance. The compiler copies code into your module, and nothing links the two modules when the program runs.

### From Source Code to Machine Code

The macros run in one step of the compiler. Before and after it are more steps:

1. The parser reads the source code and makes the AST.
2. The compiler expands the macros. `if`, `def`, `defmodule` and `|>` are macros.
3. The compiler translates the expanded AST to the Erlang abstract format.
4. The Erlang compiler optimises the code and writes BEAM bytecode: one `.beam` file for each module, in `_build/`.
5. When the BEAM loads a module, its JIT compiler, BeamAsm, translates the bytecode of the whole module to machine code for x86-64 or ARM64. On other processors, the BEAM interprets the bytecode.

![Six boxes from left to right. Compile time, with mix compile: step 1, the parser turns lib/cart.ex into an AST of tuples. Step 2, macro expansion turns the AST into an AST without macros. Step 3, the Elixir compiler translates it to the Erlang abstract format. Step 4, the Erlang compiler optimises the code and writes the bytecode to Elixir.Cart.beam under _build. Load time: step 5, the loader and BeamAsm translate the bytecode of the whole module into machine code for x86-64 or ARM64. Run time: the schedulers run the machine code. Brackets mark steps 1 to 3 as the Elixir compiler and step 4 as the Erlang compiler.](images/compile-pipeline.svg)

The other languages divide this work in a different way:

| Language | What the compiler writes | What runs it |
| --- | --- | --- |
| Python | bytecode (`.pyc`) | the CPython interpreter |
| Go | machine code in one static binary | the processor. The binary contains the Go runtime |
| C# | Intermediate Language (IL) in a `.dll` | the CLR, which compiles IL to machine code with a JIT compiler |
| Elixir | BEAM bytecode, one `.beam` file for each module | the BEAM, which compiles bytecode to machine code with a JIT compiler |

C# is the closest model: portable bytecode and a JIT compiler in the virtual machine. The difference is in the JIT. The CLR compiles a method when it first runs, and compiles a method that runs often again, with more optimisations. BeamAsm compiles each module one time, when it loads the module, and does almost no optimisation across instructions. The Erlang compiler does the optimisations before, when it writes the bytecode.

The [tutorial on macros](../elixir-macros/index.md#1-two-times-compile-time-and-run-time) explains the macro step in depth.

### When to Write a Macro

Write a function first. Write a macro only when a function cannot do the job. For example, a macro can read the code itself, do work when the code compiles, or define a small domain-specific language. The [tutorial on macros](../elixir-macros/index.md#3-a-macro-turns-code-into-other-code) explains macros, `use`, module attributes, behaviours and protocols in depth, with a small router DSL.

These are the nearest features in the other languages:

| Language | Feature | When it runs | What it works on |
| --- | --- | --- | --- |
| Python | decorators, metaclasses | when Python runs the definition, at import | objects |
| Go | `go generate` | before the build, as a separate tool | source text |
| C# | source generators | when the code compiles | syntax trees. It can add code but cannot change code |
| Elixir | macros | when the code compiles | the AST. It returns new AST |

## 14. Elixir Next to Python, Go and C#

You know the parts of Elixir now. This section puts them next to the languages that you know: the ideas, the tools, the libraries, and the habits that go wrong in Elixir.

### The Same Ideas

Each idea of Elixir has a partial equivalent in the other languages:

| Idea | Python | Go | C# |
| --- | --- | --- | --- |
| Immutable data | `tuple`, `frozenset`, frozen `dataclass` | none. Assignment copies a struct, but slices and maps share memory | `record`, `readonly struct`, `ImmutableList<T>` |
| Functions in modules, and no classes | a module of functions | a package of functions | a `static class` |
| Processes with their own memory | `multiprocessing` (OS processes) | goroutines, but with shared memory | actors in Akka.NET or Orleans |
| Supervisors | systemd or Kubernetes, at the level of the OS | none in the standard library | supervision in Akka.NET |

### The Same Tools

Most tools of Elixir are commands of `mix`:

| Task | Python | Go | C# | Elixir |
| --- | --- | --- | --- | --- |
| Interactive shell | `python` | none | C# Interactive (`csi`) | `iex` |
| Run a script | `python app.py` | `go run main.go` | `dotnet run app.cs` | `elixir app.exs` |
| Project file | `pyproject.toml` | `go.mod` | `*.csproj` | `mix.exs` |
| Package registry | PyPI | module proxy | NuGet | Hex (hex.pm) |
| Get dependencies | `uv sync` | `go mod download` | `dotnet restore` | `mix deps.get` |
| Build | none | `go build` | `dotnet build` | `mix compile` |
| Test | `pytest` | `go test ./...` | `dotnet test` | `mix test` |
| Format | `ruff format`, `black` | `gofmt` | `dotnet format` | `mix format` |
| Lint | `ruff`, `pylint` | `go vet`, `staticcheck` | Roslyn analyzers | Credo (`mix credo`) |
| Static type check | `mypy`, `pyright` | the compiler | the compiler | the compiler (gradual types), Dialyzer |
| Package for deployment | wheel, container image | static binary | `dotnet publish` | `mix release` |

### The Same Libraries

You find these libraries on [Hex](https://hex.pm), except `JSON` and `Logger`, which come with Elixir:

| Need | Python | Go | C# | Elixir |
| --- | --- | --- | --- | --- |
| Web framework | Django, FastAPI | `net/http`, chi, Gin | ASP.NET Core | Phoenix |
| Server-rendered interactive UI | HTMX | templ and HTMX | Blazor Server | Phoenix LiveView |
| Database access | SQLAlchemy, Django ORM | `database/sql`, sqlc | Entity Framework Core, Dapper | Ecto |
| Background jobs | Celery | River, asynq | Hangfire | Oban |
| HTTP client | httpx, requests | `net/http` | `HttpClient` | Req, Finch |
| JSON | `json` | `encoding/json` | `System.Text.Json` | `JSON` (standard library since 1.18), Jason |
| Data pipelines | Kafka clients | goroutine pipelines | TPL Dataflow | Broadway, GenStage |
| Numerical work, machine learning | NumPy, PyTorch | gonum | ML.NET | Nx, Axon, Explorer |
| Notebooks | Jupyter | none | Polyglot Notebooks | Livebook |
| Logs | `logging` | `log/slog` | `ILogger` | `Logger` |
| Metrics and traces | OpenTelemetry | OpenTelemetry | OpenTelemetry | Telemetry, OpenTelemetry |
| Mocks | `unittest.mock` | interfaces and fakes | Moq, NSubstitute | Mox |

LiveView works as Blazor Server does. The state of the page stays in a process on the server. The browser gets the changes to the page through a WebSocket.

### Habits That Go Wrong

These lists name the habits of each language that do not work in Elixir, and the section with the details.

#### From Python

- A list is a linked list. `length/1`, `Enum.at/2` and `list ++ [x]` read or copy the whole list (section 4).
- `0`, `""` and `[]` are true, and `/` always returns a float (section 3).
- A map keeps no order (section 3), and a closure keeps the value, not the variable (section 5).
- A JSON decoder gives string keys, and `%{name: n}` and `map.name` do not match them. Do not convert unknown keys to atoms (section 12).
- A `size` function, such as `map_size/1` or `byte_size/1`, takes constant time. A `length` function reads the whole value.

#### From Go

- Processes share no memory, so Elixir has no mutex. A GenServer or an ETS table takes the place of a struct with a `sync.Mutex` (section 10).
- `send/2` never waits, and the mailbox has no limit. A synchronous call gives backpressure (section 9).
- A crash stays inside one process. Supervise the process, and do not recover from each error (section 8).
- Elixir has no zero values. `Map.get(map, :missing)` returns `nil`, `map.missing` raises `KeyError`, and `Map.fetch(map, :missing)` returns `:error`.
- A type warning does not stop the build. Use `--warnings-as-errors` in CI (section 7).
- A release is a directory that contains the runtime, not one static binary.

#### From C#

- Elixir has no classes, no inheritance and no `this`. Functions in a module take the struct as an argument (section 7).
- Elixir has no container for dependency injection. Give a module as an argument, with a behaviour as the contract (section 7).
- LINQ becomes `Enum` (eager) and `Stream` (lazy) (section 6).
- Most code needs no `async` and `await`. Concurrency comes from many processes, and each process runs synchronous code (section 9).
- Exceptions are not for control flow. Return tagged tuples (section 8).
- Elixir selects a clause by the value when the program runs, not an overload by the static type (section 5).
- `item.name` with `item = nil` raises `BadMapError`, not `NullReferenceException`.

## 15. Next Steps

### Resources

- The official guide: <https://hexdocs.pm/elixir/introduction.html>. Read "Getting started" first, then "Mix and OTP", which builds a supervised key-value store.
- Exercism, Elixir track: <https://exercism.org/tracks/elixir>. Practice problems with feedback from mentors.
- Elixir School: <https://elixirschool.com>. Short lessons about the language and the main libraries.
- "Elixir in Action" by Saša Jurić. A book about processes and OTP.
- "Designing Elixir Systems with OTP" by James Edward Gray II and Bruce A. Tate. How to divide a system into layers and processes.
- The Erlang documentation: <https://www.erlang.org/doc/>. Read the efficiency guide for the costs of the runtime, and the internal document on garbage collection in the ERTS source.
