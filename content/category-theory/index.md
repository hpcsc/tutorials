---
title: "Functors, Monoids and Monads in Elixir"
linkTitle: Category theory
deck: "Three Patterns Behind Enum.reduce, Enum.map and with"
topics: [Elixir, Functional programming, Category theory]
series: [Elixir from another language]
weight: 12
---
# Functors, Monoids and Monads in Elixir: Three Patterns Behind Enum.reduce, Enum.map and with

Three small tasks come back in almost every Elixir program: combine many values into one, change each value of a list, and run steps that can fail. `Enum.reduce/3`, `Enum.map/2` and `with` do this work. Each of these tasks is a pattern with a name in functional programming: monoid, functor and monad.

The names sound difficult, but the ideas are small. Each pattern has a few rules, and the rules tell you which changes to your code are safe. For example, you can split work across processes, join two passes over a list into one, or move steps into a function of their own. This tutorial first shows each pattern in a few lines of code that you know. Then it builds one small program, which reads payments from text and calculates a total for each customer. Each part of the program uses one pattern. You do not need the mathematics behind the names.

<!--more-->

To follow the text, you must be able to read simple Elixir code: lists, maps, tuples such as `{:ok, value}`, functions such as `fn a -> a + 1 end`, and the pipe operator `|>`. The [tutorial on Elixir](../elixir/index.md) explains them. You can skip the links to other tutorials.

The text does not cover monads for other work, such as State and Reader, the use of libraries that add these patterns to Elixir, or proofs of the rules.

The code ran with Elixir 1.20.4 and Erlang/OTP 29.

## Contents

1. [Three Patterns You Already Use](#1-three-patterns-you-already-use)
2. [Monoids: Combine Many Values Into One](#2-monoids-combine-many-values-into-one)
3. [Functors: Change the Values Inside a Container](#3-functors-change-the-values-inside-a-container)
4. [Monads: Chain Steps That Can Fail](#4-monads-chain-steps-that-can-fail)
5. [The Three Patterns in One Function](#5-the-three-patterns-in-one-function)
6. [Where the Rules Do Not Help](#6-where-the-rules-do-not-help)
7. [Where the Names Come From](#7-where-the-names-come-from)
8. [The Patterns in Other Languages](#8-the-patterns-in-other-languages)
9. [Quick Reference](#9-quick-reference)

## 1. Three Patterns You Already Use

A shop takes payments from its customers. Three small tasks with these payments show the three patterns.

### Combine Many Values Into One

A customer pays three times: 1250 cents, 300 cents and 450 cents. The total is one value:

```elixir
iex> Enum.sum([1250, 300, 450])
2000
```

You can group the three amounts in two ways. Add the first two amounts first, or add the last two amounts first:

```elixir
iex> (1250 + 300) + 450
2000
iex> 1250 + (300 + 450)
2000
```

The grouping does not change the total. You know this rule from school, and it is also useful in a program: two processes can each add a part of a long list. Not every operation has this rule. `(10 - 4) - 3` is 3, but `10 - (4 - 3)` is 9.

Values that you can combine in this way are the first pattern. Its name is **monoid**.

### Change Each Value and Keep the List

The shop adds a fee of 30 cents to each payment. `&(&1 + 30)` is a short form of `fn cents -> cents + 30 end`:

```elixir
iex> Enum.map([1250, 300, 450], &(&1 + 30))
[1280, 330, 480]
```

Three values go in, and three values come out, in the same order. `Enum.map/2` changes the values, and the list around them stays the same. This is true for each function that you give to `Enum.map/2`. You therefore know the length and the order of the result before you read that function.

A type that holds other values, such as a list, is a **container**. A container with such a map function is the second pattern. Its name is **functor**.

### Run Steps That Can Fail

Each customer pays from an account, and each account has a balance. To show the balance of a customer, the program finds the account of the customer first, and then the balance of this account. Each step can fail, because a map does not have each key. `Map.fetch/2` returns `{:ok, value}` or `:error`, and `with` runs the two steps one after the other:

```elixir
iex> accounts = %{"ann" => "A17", "bob" => "B23"}
iex> balances = %{"A17" => 1600}
iex> with {:ok, account} <- Map.fetch(accounts, "ann"),
...>      {:ok, cents} <- Map.fetch(balances, account) do
...>   {:ok, "#{account}: #{cents} cents"}
...> end
{:ok, "A17: 1600 cents"}
```

The second step needs the value of the first step. `with` takes the account out of `{:ok, account}`, and gives it to the second step. When a step fails, `with` returns the value of that step at once, and no later step runs:

![A with that runs two steps. For the customer ann, step 1 finds the account A17, step 2 finds the balance 1600, and the result is an ok tuple with both values. For the customer cy, step 1 returns :error, step 2 does not run, and the result is :error. For the customer bob, step 2 returns :error, and this is the result.](steps/with-stops.svg)

The tuple `{:ok, account}` also holds a value, so it is a container too. A chain of steps that each return a container is the third pattern. The value inside one container goes to the next step. The name of this pattern is **monad**.

### What the Names Give You

You can use `Enum.sum/1`, `Enum.map/2` and `with` without these names. The names help because each pattern has a few **rules**. A rule is an equation that is true for all inputs, for example `(a + b) + c == a + (b + c)`. When your code follows the rules, you know that some changes to it are safe:

| Pattern | What the code does | A change that the rules make safe |
| --- | --- | --- |
| Monoid | Combines many values of one type into one value of the same type | Split a long list, and combine each part in its own process |
| Functor | Changes each value inside a container, and keeps the container | Join two passes over a list into one |
| Monad | Runs steps one after the other. Each step returns a container | Move a group of steps into a function of their own |

Functional programmers often call the rules laws, for example the functor laws and the monad laws. Elixir does not check the rules, so your tests must do it.

### The Program of This Tutorial

The next sections build one program for the shop. It gets lines of text, and each line has a customer and an amount in cents:

```text
ann,1250
bob,300
ann,450
```

The program returns the total of each customer, here 1700 cents for `ann` and 300 cents for `bob`. When a line is bad, it returns an error. At the end, this is one function, `Payments.totals/2`. The next sections build its parts, and each part uses a pattern:

| The part of the program | The pattern | Where |
| --- | --- | --- |
| Combine the payments into one total for each customer | Monoid | Section 2 |
| Call a function on a value inside a container, such as `{:ok, payments}` | Functor | Section 3 |
| Read one line of text, which can fail | Monad | Section 4 |
| Join the three parts | All three | Section 5 |

Section 6 shows where the rules stop, and section 7 explains the names.

The sections start with the easiest pattern, the monoid, and not with the first step of the program. `Enum.sum/1` already uses one, but it is not enough for the shop. It makes one number from all amounts, and the shop needs one total for each customer.

## 2. Monoids: Combine Many Values Into One

In section 1, the grouping of three amounts did not change their sum. This section first gives the exact rules behind that. Then it uses the same rules to combine the totals of many customers.

### Start From Addition

Integer addition has three properties. You saw the second one in section 1:

```elixir
iex> 1250 + 300
1550
iex> (1250 + 300) + 450 == 1250 + (300 + 450)
true
iex> 0 + 1250
1250
```

1. **Closure.** Two integers go in, and one integer comes out. The result has the same type as the inputs.
2. **Associativity.** When you add more than two integers, the grouping does not change the sum.
3. **Identity element.** `0` changes nothing: `0 + n == n` and `n + 0 == n`.

Strings with `<>` have the same three properties. Their identity element is the empty string:

```elixir
iex> ("ann" <> ",") <> "1250" == "ann" <> ("," <> "1250")
true
iex> "" <> "ann"
"ann"
```

A **monoid** is a type with a combine operation that follows these three rules. Many types of Elixir are monoids:

| Type | Combine operation | Identity element |
| --- | --- | --- |
| Integers | `+` | `0` |
| Integers | `*` | `1` |
| Strings | `<>` | `""` |
| Lists | `++` | `[]` |
| Maps | `Map.merge/2`. The value of the right map wins. | `%{}` |
| Sets | `MapSet.union/2` | `MapSet.new()` |
| Booleans | `and` | `true` |

### The Totals of Each Customer

A map can hold one total for each customer, for example `%{"ann" => 1700, "bob" => 300}`. To be a monoid, these maps need a combine operation and an identity element. The module `Totals` has both:

```elixir
def empty, do: %{}

def combine(left, right), do: Map.merge(left, right, fn _customer, a, b -> a + b end)
```

`Totals.combine/2` merges two maps, and adds the values of a key that is in both maps. The empty map is the identity element. Try the rules:

```elixir
iex> Totals.combine(Totals.combine(%{"ann" => 5}, %{"bob" => 2}), %{"ann" => 3})
%{"ann" => 8, "bob" => 2}
iex> Totals.combine(%{"ann" => 5}, Totals.combine(%{"bob" => 2}, %{"ann" => 3}))
%{"ann" => 8, "bob" => 2}
iex> Totals.combine(Totals.empty(), %{"ann" => 5})
%{"ann" => 5}
```

Two maps of totals give a map of totals, both groupings give the same map, and the empty map changes nothing. Totals are a monoid.

### Combine a Whole List

`Totals.combine/2` takes two maps, but the program has a list of payments. A payment is a struct, which is a map with a fixed set of fields. The module `Payment` starts with these lines. `@enforce_keys` makes both fields necessary:

```elixir
@enforce_keys [:customer, :cents]
defstruct [:customer, :cents]
```

`Totals.of/1` turns each payment into a small map of totals, and then combines these maps one after the other with `Enum.reduce/3`. This function starts with one value, here the empty map. It calls `fn totals, acc` for each element: `totals` is the element, and `acc` is the result until now. The return value is the next `acc`, and the last one is the result:

```elixir
def of(payments) do
  payments
  |> Enum.map(fn payment -> %{payment.customer => payment.cents} end)
  |> Enum.reduce(empty(), fn totals, acc -> combine(acc, totals) end)
end
```

```elixir
iex> Totals.of([
...>   %Payment{customer: "ann", cents: 1250},
...>   %Payment{customer: "bob", cents: 300},
...>   %Payment{customer: "ann", cents: 450}
...> ])
%{"ann" => 1700, "bob" => 300}
iex> Totals.of([])
%{}
```

Two of the three rules make this work:

- **Closure.** Each combine returns a map of totals, so the next combine can use it, up to the end of the list.
- **Identity element.** The reduce starts from the empty map, which adds nothing to the result. When there are no payments, the empty map is the answer.

`Enum.reduce/2` has no start value, so it has no answer for an empty list:

```elixir
iex> Enum.reduce([], 0, fn value, acc -> value + acc end)
0
iex> Enum.reduce([], fn value, acc -> value + acc end)
** (Enum.EmptyError) empty error
```

### Split the Work

Now the shop has millions of payments, and the computer has many cores. Can some processes share the work? The second rule, associativity, says yes. The grouping does not change the result. So split the list into chunks, combine each chunk in its own process, and then combine the results of the chunks:

```elixir
def of(payments, chunk_size) do
  payments
  |> Enum.chunk_every(chunk_size)
  |> Task.async_stream(&of/1)
  |> Enum.reduce(empty(), fn {:ok, totals}, acc -> combine(acc, totals) end)
end
```

`Task.async_stream/2` runs `Totals.of/1` on each chunk in its own process, and returns `{:ok, totals}` for each chunk. An error is not lost: when one of these processes crashes, the process that called `Totals.of/2` stops too. Then `Enum.reduce/3` combines the totals of the chunks:

![Six payments from the lines ann,1250, bob,300, ann,450, cy,75, bob,1200 and ann,100. Enum.chunk_every(payments, 2) gives three chunks of two payments. Task.async_stream/2 runs Totals.of/1 on each chunk in its own process, and each process starts from the empty map. The three partial totals are %{"ann" => 1250, "bob" => 300}, %{"ann" => 450, "cy" => 75} and %{"ann" => 100, "bob" => 1200}. Enum.reduce/3 with Totals.combine/2, from the empty map, combines them into %{"ann" => 1800, "bob" => 1500, "cy" => 75}. This is correct because Totals.combine/2 is associative and the empty map changes nothing. Chunk sizes 1, 2, 4 and 6 give the same totals.](images/monoid-chunks.svg)

Each chunk size gives another grouping, and each grouping gives the same totals:

```elixir
iex> payments = [
...>   %Payment{customer: "ann", cents: 1250},
...>   %Payment{customer: "bob", cents: 300},
...>   %Payment{customer: "ann", cents: 450},
...>   %Payment{customer: "cy", cents: 75},
...>   %Payment{customer: "bob", cents: 1200},
...>   %Payment{customer: "ann", cents: 100}
...> ]
iex> Totals.of(payments)
%{"ann" => 1800, "bob" => 1500, "cy" => 75}
iex> for size <- 1..6, do: Totals.of(payments, size) == Totals.of(payments)
[true, true, true, true, true, true]
```

### The Order of the Chunks

The chunks do not all end at the same time. Does it matter which one comes first? Associativity does not answer this question: it is about the grouping, not about the order. `<>` is associative, but `"ann" <> "bob"` and `"bob" <> "ann"` are different strings. A combine operation that gives the same result in each order is commutative. A monoid does not need to be commutative.

```elixir
iex> "ann" <> "bob" == "bob" <> "ann"
false
iex> Totals.combine(%{"ann" => 5}, %{"ann" => 3, "bob" => 2}) ==
...>   Totals.combine(%{"ann" => 3, "bob" => 2}, %{"ann" => 5})
true
```

`Task.async_stream/3` returns the results in the order of the input by default. With the option `ordered: false`, it returns each result when its task ends. Use `ordered: false` only when the combine operation is also commutative. `Totals.combine/2` is commutative, because `+` is commutative. `<>` and `++` are not.

### Add New Payments to Old Totals

The next day, new payments come in. Does the program read all old payments again? Associativity helps here too. Keep the totals of the old payments, calculate the totals of the new payments only, and combine the two:

![On Monday, Totals.of/1 turns the lines ann,1250 and bob,300 into %{"ann" => 1250, "bob" => 300}, the stored totals. On Tuesday, Totals.of/1 turns only the new lines ann,450 and cy,75 into %{"ann" => 450, "cy" => 75}. Totals.combine/2 joins the two maps into %{"ann" => 1700, "bob" => 300, "cy" => 75}, the totals after Tuesday. The rule is Totals.of(monday ++ tuesday) == Totals.combine(Totals.of(monday), Totals.of(tuesday)). The code does not read the payments of Monday again.](images/monoid-incremental.svg)

```elixir
iex> monday = [%Payment{customer: "ann", cents: 1250}, %Payment{customer: "bob", cents: 300}]
iex> tuesday = [%Payment{customer: "ann", cents: 450}, %Payment{customer: "cy", cents: 75}]
iex> totals = Totals.of(monday)
%{"ann" => 1250, "bob" => 300}
iex> Totals.combine(totals, Totals.of(tuesday))
%{"ann" => 1700, "bob" => 300, "cy" => 75}
iex> Totals.of(monday ++ tuesday)
%{"ann" => 1700, "bob" => 300, "cy" => 75}
```

The work for each day is the work for the payments of that day. The same method combines the totals of two servers, two files or two months.

The method works because `Totals.of/1` turns one monoid into another monoid. Lists with `++` and `[]` are a monoid, and `Totals.of/1` turns them into totals with `Totals.combine/2` and `%{}`:

- `Totals.of(a ++ b) == Totals.combine(Totals.of(a), Totals.of(b))`
- `Totals.of([]) == Totals.empty()`

Mathematics calls a function with these two properties a monoid homomorphism.

### Check the Rules Before You Split

`Enum.reduce/3` accepts each function with two arguments, also when the function is not the combine operation of a monoid. Subtraction is an example. It takes two integers and returns an integer, but it is not associative. With chunks, the code still runs, and no error shows the problem. Only the result is wrong:

```elixir
iex> subtract = fn numbers -> Enum.reduce(numbers, 0, fn number, acc -> acc - number end) end
iex> subtract.([3, 1, 4, 1, 5, 9])
-23
iex> [3, 1, 4, 1, 5, 9] |> Enum.chunk_every(2) |> Enum.map(subtract) |> subtract.()
23
```

The mean of numbers is a more frequent case. This function of a module `Mean` calculates the mean of each chunk, and then the mean of these means:

```elixir
def of_chunk_means(numbers, chunk_size) do
  numbers
  |> Enum.chunk_every(chunk_size)
  |> Task.async_stream(fn chunk -> Enum.sum(chunk) / length(chunk) end)
  |> Enum.map(fn {:ok, chunk_mean} -> chunk_mean end)
  |> then(fn chunk_means -> Enum.sum(chunk_means) / length(chunk_means) end)
end
```

```elixir
iex> numbers = [3, 1, 4, 1, 5, 9]
iex> Enum.sum(numbers) / length(numbers)
3.8333333333333335
iex> Mean.of_chunk_means(numbers, 2)
3.8333333333333335
iex> Mean.of_chunk_means(numbers, 4)
4.625
```

The bug is easy to miss, because it shows only when the chunks have different sizes. With chunks of 2, all three chunks have 2 numbers, and the mean of the means is correct. With chunks of 4, the chunks have 4 numbers and 2 numbers. The mean of the means gives the 2 numbers of the last chunk the same weight as the 4 numbers of the first chunk.

### Turn a Non-Monoid Into a Monoid

The fix is to combine a value that is a monoid, and to calculate the mean at the end. The pair `{sum, count}` is a monoid, with `{0, 0}` as its identity element. These functions of `Mean` make the pair, combine two pairs, and calculate the mean:

```elixir
def empty, do: {0, 0}

def from(number), do: {number, 1}

def combine({sum_a, count_a}, {sum_b, count_b}), do: {sum_a + sum_b, count_a + count_b}

def value({sum, count}), do: sum / count
```

`Mean.of/2` has the same form as `Totals.of/2`, with one more step at the end:

```elixir
def of(numbers, chunk_size) do
  numbers
  |> Enum.chunk_every(chunk_size)
  |> Task.async_stream(fn chunk ->
    chunk |> Enum.map(&from/1) |> Enum.reduce(empty(), fn pair, acc -> combine(acc, pair) end)
  end)
  |> Enum.reduce(empty(), fn {:ok, pair}, acc -> combine(acc, pair) end)
  |> value()
end
```

```elixir
iex> numbers = [3, 1, 4, 1, 5, 9]
iex> numbers |> Enum.map(&Mean.from/1) |> Enum.reduce(Mean.empty(), &Mean.combine(&2, &1))
{23, 6}
iex> Mean.of(numbers, 4)
3.8333333333333335
```

This is a general method for work that you want to split: turn each value into a monoid, combine, and then calculate the answer from the combined value. The same method works for a minimum with a maximum, a histogram, or a count with a set of distinct values. To keep a mean as an old result, keep the pair `{sum, count}`, not the mean.

<details class="deep">
<summary><strong>Deep dive: event replay is a reduce, but not a monoid.</strong> The two arguments of the function have different types.</summary>

### Event Replay Is Not a Monoid

Some applications save each change of a book as an event, for example "a reader borrowed the book". They rebuild the book from its events with `Enum.reduce(events, %Book{}, &Book.apply(&2, &1))`, as the [tutorial on Commanded](../commanded/index.md#3-the-aggregate-is-a-pure-core) shows. `Book.apply/2` takes a book and an event: the two arguments have different types. Therefore `Book.apply/2` is not a combine operation, and the rules of this section do not let you split the replay into chunks. The replay must start at the first event, or at a saved copy of the book, and go in order.

</details>

The totals are ready, for one process or for many. They need a list of payments, and the program does not have one: it reads text, and a line of this text can be bad. So it has either payments or an error.

## 3. Functors: Change the Values Inside a Container

A container can hold both cases: `{:ok, payments}` or `{:error, reason}`. `Totals.of/2` does not accept such a container. This section shows how to change a value inside a container, and leave the container around it as it is.

### `Enum.map/2` Changes the Values of a List

`Enum.map/2` calls a function on each element of a list, and returns a new list:

```elixir
iex> Enum.map([1, 2, 3], &(&1 * 2))
[2, 4, 6]
```

### A Map Function for Results

The container for a value that can be an error is a **result**: `{:ok, value}` or `{:error, reason}`. Most Elixir functions that can fail return a result. `Map.fetch/2` of section 1 returns `:error` with no reason, because the reason is always the same: the key does not exist.

Take the result `{:ok, 1250}`, and double the value. The value is inside the result, so you cannot call the function on it directly. You need a map function for results. Elixir has none, so this tutorial builds a small module, `Result`. Its first function is `map/2`:

```elixir
def map({:ok, value}, fun), do: {:ok, fun.(value)}
def map({:error, _reason} = error, _fun), do: error
```

On an ok result, `Result.map/2` calls the function on the value, and puts the return value back into an ok result. On an error, it does not call the function.

```elixir
iex> Result.map({:ok, 1250}, &(&1 * 2))
{:ok, 2500}
iex> Result.map({:error, :not_found}, &(&1 * 2))
{:error, :not_found}
```

The program uses it for its last step. The payments are inside a result, and `Totals.of/1` knows nothing about results:

```elixir
iex> payments = [%Payment{customer: "ann", cents: 1250}, %Payment{customer: "bob", cents: 300}]
iex> Result.map({:ok, payments}, &Totals.of/1)
{:ok, %{"ann" => 1250, "bob" => 300}}
iex> Result.map({:error, :bad_line}, &Totals.of/1)
{:error, :bad_line}
```

### Each Container Has Its Map Function

A **functor** is a container with a map function that follows two rules. Before the rules, look at the containers. A stream is like a list, but Elixir calculates an element only when code such as `Enum.to_list/1` reads it. Lists, maps, streams and results are functors:

| Container | Map function |
| --- | --- |
| A list | `Enum.map/2` |
| A map | `Map.new(map, fn {key, value} -> {key, f.(value)} end)` |
| A result | `Result.map/2` |
| A stream | `Stream.map/2`. The calls run when code reads the stream. |

```elixir
iex> Map.new(%{"ann" => 1250, "bob" => 300}, fn {key, value} -> {key, value * 2} end)
%{"ann" => 2500, "bob" => 600}
iex> [1, 2, 3] |> Stream.map(&(&1 * 2)) |> Enum.to_list()
[2, 4, 6]
```

In each row, something stays as it was. The **structure** of a container is all of the container except its values. A map function changes the values and keeps the structure:

| Container | Its structure |
| --- | --- |
| A list or a stream | The length and the order |
| A map | The keys |
| A result | The tag `:ok` or `:error` |

The last row of this diagram shows a frequent mistake, and a later part of this section explains it:

![Four rows show a value before and after the call of a map function. [1, 2, 3] with Enum.map(list, &(&1 * 2)) gives [2, 4, 6]: three values stay in the same order. %{"ann" => 1250, "bob" => 300} with Map.new(map, fn {k, v} -> {k, v * 2} end) gives %{"ann" => 2500, "bob" => 600}: the keys stay. {:ok, 1250} with Result.map(result, &(&1 * 2)) gives {:ok, 2500}: the tag :ok stays. {:error, :not_found} with the same call stays {:error, :not_found}, and the function does not run. A last row in red shows the trap: Enum.map(map, fn {k, v} -> {k, v * 2} end) on the same map gives [{"ann", 2500}, {"bob", 600}], a list. The structure changed, because Enum.map/2 is the map of lists, not of maps.](images/functor-keeps-structure.svg)

### The Two Rules of a Functor

The two rules say exactly that. One call of a map function is a **pass** over the container. The equations are for lists, and the other containers have the same rules:

- **Identity.** A pass with `Function.identity/1` returns the same container: `Enum.map(list, &Function.identity/1) == list`.
- **Composition.** A pass with `f` and then a pass with `g` give the same container as one pass that calls `f` and then `g`: `list |> Enum.map(f) |> Enum.map(g) == Enum.map(list, fn x -> g.(f.(x)) end)`.

Two small functions show both rules:

```elixir
defmodule Numbers do
  def double(number), do: number * 2
  def add_one(number), do: number + 1
end
```

```elixir
iex> Enum.map([1, 2, 3], &Function.identity/1)
[1, 2, 3]
iex> [1, 2, 3] |> Enum.map(&Numbers.double/1) |> Enum.map(&Numbers.add_one/1)
[3, 5, 7]
iex> Enum.map([1, 2, 3], &(&1 |> Numbers.double() |> Numbers.add_one()))
[3, 5, 7]
```

The identity rule means that a pass has no effect of its own. It does not drop values, add values or change their order. If a function in your code does one of these things, it is not a map function, and the rules do not apply to it.

The composition rule lets you change the code in two directions:

- **Join two passes into one.** One `Enum.map/2` reads the list one time and makes no intermediate list.
- **Split one pass into two.** A long anonymous function becomes two short functions with names. Each one is easy to test.

### Fusion and the Order of Calls

The name of this join of two passes into one is fusion. Fusion keeps the values of the result. It changes the order of the calls. To show the order, `Trace.double/1` and `Trace.add_one/1` do the same work as the functions of `Numbers`, and also record each call. `Trace.calls/0` returns the calls since the last time, in their order:

```elixir
iex> [1, 2, 3] |> Enum.map(&Trace.double/1) |> Enum.map(&Trace.add_one/1)
[3, 5, 7]
iex> Trace.calls()
["double(1)", "double(2)", "double(3)", "add_one(2)", "add_one(4)", "add_one(6)"]
iex> [1, 2, 3] |> Stream.map(&Trace.double/1) |> Stream.map(&Trace.add_one/1) |> Enum.to_list()
[3, 5, 7]
iex> Trace.calls()
["double(1)", "add_one(2)", "double(2)", "add_one(4)", "double(3)", "add_one(6)"]
```

Two calls of `Enum.map/2` run all calls of the first function, and then all calls of the second function. `Stream.map/2` joins the two functions for you: it runs both functions on one element before the next element. One `Enum.map/2` with both functions has the same order as the streams:

![The order of six calls in two forms of the same code. With two calls of Enum.map/2, double runs on all three elements first, and then add_one runs on all three results. With two calls of Stream.map/2, both functions run on element 1, then on element 2, then on element 3. Both forms return the list 3, 5, 7.](steps/call-order.svg)

A pure function calculates a value from its arguments, and does nothing else. With pure functions, the order of the calls does not matter. If a function writes a log line, sends a message or writes to the database, fusion changes the order of these effects.

### `Enum.map/2` on a Map Returns a List

One function looks like a map function for each container, but it is not. `Enum.map/2` works on each enumerable, and it always returns a list. On a map, it gives a list of tuples:

```elixir
iex> Enum.map(%{"ann" => 1250, "bob" => 300}, fn {key, value} -> {key, value * 2} end)
[{"ann", 2500}, {"bob", 600}]
iex> Map.new(%{"ann" => 1250, "bob" => 300}, fn {key, value} -> {key, value * 2} end)
%{"ann" => 2500, "bob" => 600}
```

`Enum.map/2` is the map function of lists. For a map, it first turns the map into a list of tuples. The structure changes, so the code after it gets a list. To keep a map, use `Map.new/2`. The function `Map.map/2` exists, but Elixir 1.20 marks it as deprecated and points to `Map.new/2`.

<details class="deep">
<summary><strong>Deep dive: functors inside functors.</strong> A list of results is a container inside a container, and the two map functions join.</summary>

### Functors Inside Functors

A list of results has two levels: the list, and the result in each element. To change the value inside each ok result, map the list with a function that maps the result:

```elixir
iex> results = [{:ok, 1250}, {:error, :not_found}, {:ok, 300}]
iex> Enum.map(results, &Result.map(&1, fn cents -> cents * 2 end))
[{:ok, 2500}, {:error, :not_found}, {:ok, 600}]
```

The result keeps both structures: three elements in the same order, and the same tag in each element. Two functors, one inside the other, make a functor. The two rules are true for the joined map function too.

</details>

The program can now calculate totals from `{:ok, payments}`. In the examples of this section, the payments were in the code. No function makes them from a line of text yet.

## 4. Monads: Chain Steps That Can Fail

A line of text can be bad in more than one way. The line `"ann,1250"` is good. The line `"dan,500"` has a customer that the shop does not know, and the amount in `"ann,12.50"` is not a whole number of cents. This section reads one line in three steps, and each step can fail.

### Three Steps That Can Fail

The module `Payment` has one function for each step:

1. `split/1` splits the line into a name and an amount.
2. `customer/1` checks that the name is a known customer.
3. `cents/1` reads the amount as a whole number of cents.

In this tutorial, a **step** is a function that returns a result:

```elixir
@customers ["ann", "bob", "cy"]

def split(line) do
  case String.split(line, ",") do
    [name, amount] -> {:ok, {String.trim(name), String.trim(amount)}}
    fields -> {:error, {:field_count, length(fields)}}
  end
end

def customer(name) when name in @customers, do: {:ok, name}
def customer(name), do: {:error, {:unknown_customer, name}}

def cents(text) do
  case Integer.parse(text) do
    {cents, ""} when cents > 0 -> {:ok, cents}
    _other -> {:error, {:bad_cents, text}}
  end
end
```

```elixir
iex> Payment.split("ann,1250")
{:ok, {"ann", "1250"}}
iex> Payment.customer("dan")
{:error, {:unknown_customer, "dan"}}
iex> Payment.cents("12.50")
{:error, {:bad_cents, "12.50"}}
```

`Integer.parse/1` returns the number and the rest of the text, here `{12, ".50"}`, or `:error`. The pattern `{cents, ""}` therefore matches only when the whole text is a number.

### The Long Way: One `case` in Another

To read a line, the program must run the three steps in order, and stop at the first error. With only `case`, the code looks like this:

```elixir
def nested_case(line) do
  case Payment.split(line) do
    {:ok, {name, amount}} ->
      case Payment.customer(name) do
        {:ok, customer} ->
          case Payment.cents(amount) do
            {:ok, cents} -> {:ok, %Payment{customer: customer, cents: cents}}
            {:error, reason} -> {:error, reason}
          end

        {:error, reason} ->
          {:error, reason}
      end

    {:error, reason} ->
      {:error, reason}
  end
end
```

The code is correct, but the three steps are hard to see between the error branches. Each new step adds one more level. The next parts remove the error branches. This form and the next one are functions of a module `PaymentForms`.

### `map` Is Not Enough

`Result.map/2` of section 3 already skips errors, so it looks like the tool for this. It gives the value of an ok result to a function. But each step returns a result too. Then you get a result inside a result:

```elixir
iex> Result.map({:ok, "1250"}, &Payment.cents/1)
{:ok, {:ok, 1250}}
```

The next step gets `{:ok, 1250}`, not the number. Each further step adds one more level.

### `bind` Chains the Steps

The second function of `Result` is `bind/2`. It gives the value of an ok result to a step, and returns the result of the step. It does not add a level. On an error, it returns the error and does not call the step:

```elixir
def bind({:ok, value}, fun), do: fun.(value)
def bind({:error, _reason} = error, _fun), do: error
```

The only difference from `map/2` is in the first line. `map/2` puts the return value of the function into a new `{:ok, ...}`, and `bind/2` does not:

```elixir
iex> Result.bind({:ok, "1250"}, &Payment.cents/1)
{:ok, 1250}
iex> Result.bind({:ok, "12.50"}, &Payment.cents/1)
{:error, {:bad_cents, "12.50"}}
iex> Result.bind({:error, :no_file}, &Payment.cents/1)
{:error, :no_file}
```

With `bind/2`, the three steps make one chain:

```elixir
def bind_pipe(line) do
  line
  |> Payment.split()
  |> Result.bind(fn {name, amount} ->
    name
    |> Payment.customer()
    |> Result.bind(fn customer ->
      amount
      |> Payment.cents()
      |> Result.map(fn cents -> %Payment{customer: customer, cents: cents} end)
    end)
  end)
end
```

The error checks are gone: `Result.bind/2` does them. But the last step needs the customer and the cents, so each `Result.bind/2` must be inside the function of the step before it.

### `with` Is `bind` With Names

`with` writes the same nested binds as a flat list, and gives each value a name for the steps after it. A value that does not match its clause, for example an error, goes to the end, and no other step runs. This is the function that the program uses:

```elixir
def parse(line) do
  with {:ok, {name, amount}} <- split(line),
       {:ok, customer} <- customer(name),
       {:ok, cents} <- cents(amount) do
    {:ok, %Payment{customer: customer, cents: cents}}
  end
end
```

```elixir
iex> Payment.parse("ann,1250")
{:ok, %Payment{customer: "ann", cents: 1250}}
iex> Payment.parse("dan,abc")
{:error, {:unknown_customer, "dan"}}
iex> PaymentForms.nested_case("dan,abc")
{:error, {:unknown_customer, "dan"}}
iex> PaymentForms.bind_pipe("dan,abc")
{:error, {:unknown_customer, "dan"}}
```

The three ways give the same result for each line. In `"dan,abc"`, the cents are bad too, but `Payment.cents/1` does not run. The customer step fails first, and the error goes to the end.

[F# for Fun and Profit](https://fsharpforfunandprofit.com/), a site about functional programming, draws a chain of steps as a railway with two tracks: a success track and a failure track. The diagram shows the same idea as an ok path and an error path:

![Two examples of Payment.parse/1, each with an ok path on top and an error path below. The steps are Payment.split/1, Payment.customer/1 and Payment.cents/1, then the result. Example 1, the input "ann,1250": split returns {:ok, {"ann", "1250"}}, customer returns {:ok, "ann"}, cents returns {:ok, 1250}, and the result is {:ok, %Payment{customer: "ann", cents: 1250}}. No step returns an error. Example 2, the input "dan,500": split returns {:ok, {"dan", "500"}}, then customer returns {:error, {:unknown_customer, "dan"}}. The error goes down to the error path and along it to the result, {:error, {:unknown_customer, "dan"}}. Payment.cents/1 does not run. Each step returns {:ok, value} or {:error, reason}. bind gives the value to the next step. An error goes to the end, and no other step runs.](images/monad-two-paths.svg)

### Each Step Must Return a Result

The chain works because all three steps return the same type of container. `with` does not check this. A value that does not match a clause goes to the end, whatever its type. `Integer.parse/1` returns `{integer, rest}` or `:error`, so a `with` over it can return three types of value:

```elixir
iex> with {cents, ""} <- Integer.parse("1250"), do: {:ok, cents}
{:ok, 1250}
iex> with {cents, ""} <- Integer.parse("12.50"), do: {:ok, cents}
{12, ".50"}
iex> with {cents, ""} <- Integer.parse("abc"), do: {:ok, cents}
:error
```

The caller of this code must handle `{:ok, 1250}`, `{12, ".50"}` and `:error`. `Payment.cents/1` converts the return value of `Integer.parse/1` in the step itself, so the step returns only `{:ok, cents}` or `{:error, {:bad_cents, text}}`. Convert each other return value in the step that makes it. Do not convert it in an `else` clause at the end of the `with`. An `else` clause must know the errors of all steps, so each change to a step also changes the `else` clause.

### The Three Rules of a Monad

The chain of steps has the form that section 1 called a monad. Now the exact definition is possible. A **monad** is a container with two functions that follow three rules.

- A function that puts a value into the container: for results, this is `Result.ok/1`, which only returns `{:ok, value}`. Its usual name is `return`.
- **bind**, which gives each value to a step and returns one container with no extra level: for results, this is `Result.bind/2`.

These are the rules for results. In the last equation, `bind` is `Result.bind/2`, `m` is a result, and `f` and `g` are two steps:

| Rule | Equation for results | The change that the rule allows |
| --- | --- | --- |
| Left identity | `Result.bind(Result.ok(x), step) == step.(x)` | A value that cannot fail does not need a clause in `with`. Call the step directly. |
| Right identity | `Result.bind(result, &Result.ok/1) == result` | A last clause that only puts the value back into `{:ok, value}` is not necessary. |
| Associativity | `bind(bind(m, f), g) == bind(m, fn x -> bind(f.(x), g) end)` | Move any group of steps into a function that returns a result. |

```elixir
iex> Result.bind(Result.ok("ann"), &Payment.customer/1)
{:ok, "ann"}
iex> Payment.customer("ann")
{:ok, "ann"}
iex> Result.bind({:ok, 1250}, &Result.ok/1)
{:ok, 1250}
iex> Result.bind({:error, :no_file}, &Result.ok/1)
{:error, :no_file}
```

The right identity rule in a `with`: these two expressions give the same result for each line.

```elixir
iex> line = "ann,1250"
iex> with {:ok, {name, _amount}} <- Payment.split(line),
...>      {:ok, customer} <- Payment.customer(name) do
...>   {:ok, customer}
...> end
{:ok, "ann"}
iex> with {:ok, {name, _amount}} <- Payment.split(line) do
...>   Payment.customer(name)
...> end
{:ok, "ann"}
```

The associativity rule in a `with`: `grouped/1` moves the first two steps into `customer_and_amount/1`. The two functions give the same result as `Payment.parse/1` for each line:

```elixir
def grouped(line) do
  with {:ok, {customer, amount}} <- customer_and_amount(line),
       {:ok, cents} <- Payment.cents(amount) do
    {:ok, %Payment{customer: customer, cents: cents}}
  end
end

def customer_and_amount(line) do
  with {:ok, {name, amount}} <- Payment.split(line),
       {:ok, customer} <- Payment.customer(name) do
    {:ok, {customer, amount}}
  end
end
```

```elixir
iex> for line <- ["ann,1250", "ann,12.50", "dan,500", "ann;1250"] do
...>   PaymentForms.grouped(line) == Payment.parse(line)
...> end
[true, true, true, true]
```

### Lists Are a Monad Too

Results are not the only monad. Lists also have the two functions: `&[&1]` puts a value into a list, and `Enum.flat_map/2` is bind. `Enum.map/2` with a function that returns a list gives a list of lists, and `Enum.flat_map/2` gives one list:

```elixir
iex> Enum.map(["ann,1250 bob,300", "cy,75"], &String.split/1)
[["ann,1250", "bob,300"], ["cy,75"]]
iex> Enum.flat_map(["ann,1250 bob,300", "cy,75"], &String.split/1)
["ann,1250", "bob,300", "cy,75"]
```

`for` with two generators is bind for lists. It calls the second generator for each value of the first generator, and returns one flat list:

```elixir
iex> for customer <- ["ann", "bob"], month <- [1, 2], do: {customer, month}
[{"ann", 1}, {"ann", 2}, {"bob", 1}, {"bob", 2}]
iex> Enum.flat_map(["ann", "bob"], fn customer ->
...>   Enum.map([1, 2], fn month -> {customer, month} end)
...> end)
[{"ann", 1}, {"ann", 2}, {"bob", 1}, {"bob", 2}]
```

The list monad gives each combination of values. The result monad gives one value or the first error. The two monads do different work, but the three rules are the same.

### Collect All Errors of Independent Steps

A chain shows only one error. The person who wrote the line `"dan,abc"` must correct it two times. `with` stops at the first error, because a step can need the value of a step before it. In `Payment.parse/1`, `Payment.customer/1` and `Payment.cents/1` do not need each other. Both need only the fields from `Payment.split/1`. Two independent steps can both run, and the caller can get both errors.

`Result.collect/1` returns the values of all ok results, or the reasons of all errors:

```elixir
def collect(results) do
  reasons = for {:error, reason} <- results, do: reason

  if reasons == [] do
    {:ok, for({:ok, value} <- results, do: value)}
  else
    {:error, reasons}
  end
end
```

`<-` has another effect in `for` than in `with`. When a value does not match the pattern, `for` leaves it out and continues with the next one.

`PaymentForms.check/1` runs `Payment.split/1` first, because the other two steps need its fields. Then it runs the two independent steps and collects their results. Each error result holds a list of reasons, also for an error of the split, so the caller handles one type of error:

```elixir
def check(line) do
  case Payment.split(line) do
    {:ok, {name, amount}} ->
      [Payment.customer(name), Payment.cents(amount)]
      |> Result.collect()
      |> Result.map(fn [customer, cents] -> %Payment{customer: customer, cents: cents} end)

    {:error, reason} ->
      {:error, [reason]}
  end
end
```

```elixir
iex> Payment.parse("dan,abc")
{:error, {:unknown_customer, "dan"}}
iex> PaymentForms.check("dan,abc")
{:error, [unknown_customer: "dan", bad_cents: "abc"]}
iex> PaymentForms.check("ann;1250")
{:error, [field_count: 1]}
iex> PaymentForms.check("ann,1250")
{:ok, %Payment{customer: "ann", cents: 1250}}
```

IEx prints a list of two-element tuples with an atom first as a keyword list. `[unknown_customer: "dan", bad_cents: "abc"]` is the list `[{:unknown_customer, "dan"}, {:bad_cents, "abc"}]`.

The reasons are a monoid: `++` joins two lists of reasons, and `[]` is the identity element.

<details class="deep">
<summary><strong>Deep dive: the name of this pattern.</strong> Steps that do not need each other are an applicative functor.</summary>

### An Applicative Functor

A function that runs independent steps and joins their errors is the `apply` of an applicative functor. This pattern is between a functor and a monad:

- It does more than `map`, because it joins the results of more than one step.
- It does less than `bind`, because no step can use the value of another step.

F# for Fun and Profit shows this pattern as validation functions that run in parallel. This tutorial does not cover the rules of an applicative functor.

</details>

`Payment.parse/1` reads one line and returns one result. For a text of many lines, this gives a list of results, and `Result.map/2` needs one result with a list.

## 5. The Three Patterns in One Function

Three parts of the program are ready: `Payment.parse/1` reads a line, `Totals.of/2` combines the payments, and `Result.map/2` calls it on a value inside a result. This section adds the part between them, and joins all four.

### Many Results Become One

`Enum.map/2` calls `Payment.parse/1` for each line. The short way to a list of payments is to keep only the ok results, with the `for` of section 4:

```elixir
iex> results = Enum.map(["ann,1250", "dan,300", "ann,4.50"], &Payment.parse/1)
iex> Totals.of(for {:ok, payment} <- results, do: payment)
%{"ann" => 1250}
```

The code runs, but its answer is not correct. The third line is a payment of `ann` too, and the total does not contain it. No error shows that two lines are missing.

So the program must return an error when a line is bad. `Result.all/1` turns the list of results into one result with a list. It stops at the first error:

```elixir
def all(results) do
  results
  |> Enum.reduce_while({:ok, []}, fn
    {:ok, value}, {:ok, values} -> {:cont, {:ok, [value | values]}}
    {:error, _reason} = error, _values -> {:halt, error}
  end)
  |> map(&Enum.reverse/1)
end
```

```elixir
iex> Result.all([{:ok, 1}, {:ok, 2}])
{:ok, [1, 2]}
iex> Result.all([{:ok, 1}, {:error, :not_found}, {:ok, 3}])
{:error, :not_found}
```

`Enum.reduce_while/3` is a reduce that can stop early: `{:cont, acc}` continues with the next result, and `{:halt, acc}` stops. `[value | values]` puts each value at the front of the list, so the list has the reverse order at the end. `map` is the function `Result.map/2` of the same module. It puts the list of an ok result in the correct order, and leaves an error as it is.

### The Whole Program

These three steps are the whole function:

```elixir
defmodule Payments do
  def totals(lines, chunk_size) do
    lines
    |> Enum.map(&Payment.parse/1)
    |> Result.all()
    |> Result.map(&Totals.of(&1, chunk_size))
  end
end
```

This is the value after each step, for two lines of text:

```elixir
iex> parsed = Enum.map(["ann,1250", "bob,300"], &Payment.parse/1)
[{:ok, %Payment{customer: "ann", cents: 1250}}, {:ok, %Payment{customer: "bob", cents: 300}}]
iex> all = Result.all(parsed)
{:ok, [%Payment{customer: "ann", cents: 1250}, %Payment{customer: "bob", cents: 300}]}
iex> Result.map(all, &Totals.of(&1, 2))
{:ok, %{"ann" => 1250, "bob" => 300}}
```

| Step | Pattern | What the rules let you change |
| --- | --- | --- |
| `Enum.map(&Payment.parse/1)` | Functor on the list. Each call of `Payment.parse/1` is a chain of steps in the result monad. | Add a step before or after `Payment.parse/1` in the same map. The list keeps its length and order. |
| `Result.all/1` | Monad. It is a chain: it goes to the next line only when no line before it gave an error. | The grouping of the lines. One `Result.all/1` for each half of the lines, and then one for the two answers, gives the same first error. |
| `Result.map(&Totals.of(&1, chunk_size))` | Functor on the result. Inside it, `Totals.of/2` uses the monoid of totals. | The chunk size. Each chunk size gives the same totals. |

More lines, two bad lines, and no lines give these results:

```elixir
iex> lines = ["ann,1250", "bob,300", "ann,450", "cy,75", "bob,1200", "ann,100"]
iex> Payments.totals(lines, 2)
{:ok, %{"ann" => 1800, "bob" => 1500, "cy" => 75}}
iex> Payments.totals(lines, 4) == Payments.totals(lines, 1)
true
iex> Payments.totals(["ann,1250", "dan,300", "ann,4.50"], 2)
{:error, {:unknown_customer, "dan"}}
iex> Payments.totals([], 2)
{:ok, %{}}
```

### All Bad Lines at One Time

`Result.all/1` stops at the first bad line. The caller sees one error, and the totals do not start. The lines are independent: no line needs the value of another line. Therefore `Result.collect/1` can report all bad lines, as Section 4 shows for the steps of one line:

```elixir
iex> results = Enum.map(["ann,1250", "dan,300", "ann,4.50"], &Payment.parse/1)
iex> Result.all(results)
{:error, {:unknown_customer, "dan"}}
iex> Result.collect(results)
{:error, [unknown_customer: "dan", bad_cents: "4.50"]}
```

Ecto, the database library of Elixir, uses the same idea in its changesets. Each validation function adds its errors to the changeset and does not stop the pipeline. Therefore the caller gets all errors of a form at one time. The [tutorial on Ecto](../ecto/index.md#4-changesets-check-a-change-before-the-write) shows the changeset pipeline.

<details class="deep">
<summary><strong>Deep dive: values and containers on two levels.</strong> One picture for the four functions of <code>Result</code>, and their names in F#.</summary>

### Values and Containers on Two Levels

The functions of `Result` move a value or a function between two levels. A value such as `1250` is on the lower level. A container such as `{:ok, 1250}` is on the upper level. F# for Fun and Profit calls the two levels the normal world and the elevated world.

![Two horizontal bands: containers, {:ok, a} or {:error, reason}, on top, and values, a, below. Four columns. Result.ok/1 puts a value into a container: 1250 below goes up to {:ok, 1250}. Its signature is a -> result(a). Result.map/2 lifts a function: below, &(&1 * 2) turns 1250 into 2500. A dashed arrow labelled lift goes up to the same function in the top band, where Result.map turns {:ok, 1250} into {:ok, 2500}. Its signature is (a -> b) -> (result(a) -> result(b)). Result.bind/2 lifts a function that crosses the levels: Payment.parse/1 goes from "ann,1250" below up to {:ok, %Payment{...}} above, and in the top band Result.bind(&Payment.parse/1) turns {:ok, "ann,1250"} into {:ok, %Payment{...}}. Its signature is (a -> result(b)) -> (result(a) -> result(b)). Result.all/1 swaps two containers: in the top band, the list of results [{:ok, 1}, {:ok, 2}] becomes the result of a list {:ok, [1, 2]}. Enum.map/2 and then Result.all/1 is traverse. Its signature is [result(a)] -> result([a]).](images/two-levels.svg)

| Function | It takes | It returns | Name in F# for Fun and Profit |
| --- | --- | --- | --- |
| `Result.ok/1` | a value | a container with the value | `return` |
| `Result.map/2` | a function from a value to a value | a function from a container to a container | `map` |
| `Result.bind/2` | a step: a function from a value to a container | a function from a container to a container | `bind` |
| `Result.all/1` | a list of containers | a container with a list | `sequence` |

In Elixir, `Result.map/2` takes the container and the function in one call. Without the container, `&Result.map(&1, fun)` is the function on the upper level: it takes a container and returns a container. `Result.bind/2` works in the same way. The name of `Enum.map/2` with a step and then `Result.all/1` is traverse. `Payments.totals/2` is an example.

</details>

The program is complete. You can change its chunk size, join its passes and move its steps, because the rules are true for each part. A small change to the payments can end this, and no error shows it.

## 6. Where the Rules Do Not Help

This section shows where the rules are not true, and how your tests find such a place.

### Floats

An amount in euros, such as `12.1`, is easier to read than `1210` cents. `Totals.of/2` accepts floats, but now the same four payments have two totals:

```elixir
iex> payments = for euros <- [12.1, 3.2, 4.3, 0.1], do: %Payment{customer: "ann", cents: euros}
iex> Totals.of(payments, 1)
%{"ann" => 19.700000000000003}
iex> Totals.of(payments, 2)
%{"ann" => 19.7}
```

The chunk size changes the grouping, and float addition is not associative:

```elixir
iex> (0.1 + 0.2) + 0.3
0.6000000000000001
iex> 0.1 + (0.2 + 0.3)
0.6
```

The difference is small, but a test that compares two totals with `==` fails. `Payment` keeps money as integer cents for this reason. Integer addition is associative.

### Side Effects

The rules are true for pure functions. A function can write a log line, send a message or write to a database. For such a function, the rules still give the same return value, but not always the same order of effects:

- **Monoid.** A split across processes runs the chunks at the same time. The order of the effects in different chunks is not fixed.
- **Functor.** Fusion changes the order of the calls. Section 3 shows it.
- **Monad.** When you move a group of steps of a `with` into a function, the steps keep their order. The order of the effects stays the same.

### Test the Rules

Elixir does not check that an operation is associative, or that a map function keeps the structure. Your tests must check the rules, and random inputs are a good way to do it. This helper checks the two rules of a monoid that need a test. Closure needs no test of its own, because each check calls the combine operation on its own results.

```elixir
defp assert_monoid(samples, combine, empty) do
  for [a, b, c] <- samples do
    assert combine.(combine.(a, b), c) == combine.(a, combine.(b, c))
    assert combine.(empty, a) == a
    assert combine.(a, empty) == a
  end
end
```

`Samples.totals/0` returns a random map of totals, and `triples/1` calls it to make 200 lists of three maps:

```elixir
test "Totals.combine/2 and Totals.empty/0 form a monoid" do
  assert_monoid(triples(&Samples.totals/0), &Totals.combine/2, Totals.empty())
end
```

A property-based test library, for example StreamData, generates the inputs, and shrinks a failure to a small input. Without a library, `:rand` of Erlang can make the random values. The rules of each functor and each monoid in this tutorial passed such a test with 200 random inputs.

### No Abstraction for the Patterns

In Haskell, `Functor`, `Monoid` and `Monad` are type classes. One function, for example `fmap`, works for each functor, and the compiler finds the implementation from the type. Elixir has no such abstraction:

- A protocol of Elixir chooses the implementation from the type of one value at run time. A protocol can define `map` for lists and maps. It cannot give a result its own implementation, because all tuples share one implementation of a protocol.
- The type system of Elixir 1.20 uses set-theoretic types: unions, intersections and negations of types. It checks the types of values, not the rules of functions.
- Libraries such as Witchcraft add type classes to Elixir. Few Elixir projects use them. Idiomatic Elixir code calls the concrete function: `Enum.map/2`, `Map.new/2`, `with`.

Therefore, in Elixir, you do not write the abstraction. You use the patterns to read the code, and you test the rules of the functions that you write.

## 7. Where the Names Come From

You used monoids, functors and monads without the mathematics behind them. This section is for readers who want to know why the names sound like they do.

Category theory is the mathematics of composition. A category has objects and arrows. Each arrow goes from one object to an object. In code, the objects are types and the arrows are functions: `String.split/1` is an arrow from `String.t()` to `[String.t()]`.

![Top: three types, String.t(), a list of String.t() and non_neg_integer(). The arrow String.split/1 goes from the first type to the second, and the arrow length/1 goes from the second to the third. Function.identity/1 is a loop on the middle type: it returns its input. A long arrow below joins the first type to the third: fn text -> text |> String.split() |> length() end, the composition of the two arrows. Bottom: the pipeline text |> String.trim() |> String.split() |> length(), drawn twice. The first time, a frame groups String.trim() and String.split() into the named function words/1. The second time, a frame groups String.split() and length() into word_count/1. Any group of steps can become a named function, and the result does not change. For the text "  a b c ", both forms return 3.](images/pipe-composition.svg)

Two rules make a set of objects and arrows into a category:

1. **Composition.** An arrow from A to B and an arrow from B to C give an arrow from A to C. In Elixir, the pipe writes the composition.
2. **Identity.** Each object has an arrow that changes nothing. In Elixir, this arrow is `Function.identity/1`.

Composition is associative, so you can cut a pipeline at any step and give each part a name. The result stays the same:

```elixir
iex> text = " ann bob  cy "
iex> text |> String.trim() |> String.split() |> length()
3
iex> words = fn text -> text |> String.trim() |> String.split() end
iex> text |> words.() |> length()
3
iex> word_count = fn text -> text |> String.split() |> length() end
iex> text |> String.trim() |> word_count.()
3
iex> text |> String.trim() |> Function.identity() |> String.split() |> length()
3
```

The three patterns of this tutorial get their names from this view:

- A **monoid** is a category with one object. Each arrow combines with each other arrow, and the identity arrow is the identity element.
- A **functor** maps one category to another. It maps each type to a container type, and each function to a function on containers. `Result.map/2` maps a function on integers to a function on results.
- A **monad** is a functor with two more functions, `return` and `bind`. In this tutorial, they are `Result.ok/1` and `Result.bind/2`.

You do not need these definitions to use the patterns. The rules of Sections 2 to 4 are the parts that matter in code.

### Other Explanations of the Patterns

[F# for Fun and Profit](https://fsharpforfunandprofit.com/) by Scott Wlaschin explains the same patterns in F#:

- [Monoids without tears](https://fsharpforfunandprofit.com/posts/monoids-without-tears/) starts from integer addition and states the three rules: closure, associativity and identity. Section 2 follows its order.
- [Map and Bind and Apply, Oh my!](https://fsharpforfunandprofit.com/posts/elevated-world/) explains `map`, `return`, `apply`, `bind`, `traverse` and `sequence` with the normal world and the elevated world.
- [Railway Oriented Programming](https://fsharpforfunandprofit.com/rop/) draws each function that can fail with two output tracks: success and failure. `bind` and `map` let each function fit into a pipeline with two tracks.

## 8. The Patterns in Other Languages

The same patterns are in the languages that you know, with other names:

| Pattern | Elixir | C# | Go | Python |
| --- | --- | --- | --- | --- |
| Monoid | `Enum.reduce/3`, `Enum.sum/1`, `Map.merge/2` | `Sum()`, `Aggregate()` | a `for` loop with a total | `sum`, `functools.reduce` |
| Functor | `Enum.map/2`, `Map.new/2`, `Stream.map/2` | `Select()` | a `for` loop that appends to a new slice | `map`, a list comprehension |
| Monad | `with`, `Enum.flat_map/2`, `for` | `SelectMany()`, the `?.` operator | `if err != nil { return err }` after each call | a list comprehension with two `for` clauses |

These types are containers too: `List<T>`, `Task<T>` and `Nullable<T>` in C#, and a slice `[]T` in Go.

### Monoids

In Python, `+` on two `Counter` objects adds the counts of each key:

```python
from collections import Counter

print(Counter({"ann": 1250}) + Counter({"ann": 450, "bob": 300}))
```

Python 3.15 prints this:

```text
Counter({'ann': 1700, 'bob': 300})
```

In C#, PLINQ can run `Aggregate` in parallel:

```csharp
var total = numbers.AsParallel().Aggregate(
    0,
    (sum, n) => sum + n,
    (left, right) => left + right,
    sum => sum);
```

This form of `Aggregate` takes four arguments: the start value, a function for one item, a function that combines two partitions, and a function for the final result. The result is correct only if the combine function is associative. The C# compiler does not check this rule, and the Elixir compiler does not check it either.

### Functors

The map function keeps the structure in each language:

```python
doubled = [n * 2 for n in numbers]
doubled_values = {key: value * 2 for key, value in totals.items()}
```

```csharp
var doubled = numbers.Select(n => n * 2);
```

```go
doubled := make([]int, 0, len(numbers))
for _, n := range numbers {
	doubled = append(doubled, n*2)
}
```

The Python dict comprehension is the map function of a dict: it keeps the keys. The Go loop is a map function only if it appends one value for each input value, in order.

### Monads

In Go, each step returns a value and an error, and you write the bind by hand after each call. This is `Payment.parse/1` in Go:

```go
func Parse(line string) (Payment, error) {
	name, amount, err := split(line)
	if err != nil {
		return Payment{}, err
	}
	customer, err := checkCustomer(name)
	if err != nil {
		return Payment{}, err
	}
	cents, err := parseCents(amount)
	if err != nil {
		return Payment{}, err
	}
	return Payment{Customer: customer, Cents: cents}, nil
}
```

In C#, `SelectMany` is bind for sequences. The compiler turns a query with two `from` clauses into a call of `SelectMany`. In Python, a list comprehension with two `for` clauses is the list monad:

```csharp
var pairs = from customer in customers
            from month in months
            select (customer, month);
```

```python
pairs = [(customer, month) for customer in ["ann", "bob"] for month in [1, 2]]
```

## 9. Quick Reference

![Three panels. Monoid, combine: two values in, one value of the same type out. (3 + 1) + 4 and 3 + (1 + 4) both give 8, and the identity element 0 changes nothing. The signatures are combine(m, m) :: m and empty() :: m. In Elixir: + and 0, <> and the empty string, ++ and the empty list, Totals.combine/2 and the empty map. Functor, map: change the values and keep the structure. Enum.map with a function that doubles turns [1, 2, 3] into [2, 4, 6]: three values in the same order. The signature is map(container(a), (a -> b)) :: container(b). In Elixir: Enum.map/2, Stream.map/2, Map.new/2 and Result.map/2. Monad, bind: chain steps that return a container. With the step Payment.parse/1, Result.map/2 turns {:ok, "ann,1250"} into the nested {:ok, {:ok, %Payment{}}}, and Result.bind/2 gives one container: {:ok, %Payment{}}. The signature is bind(container(a), (a -> container(b))) :: container(b). In Elixir: with, Result.bind/2, Enum.flat_map/2 and for.](images/three-patterns.svg)

| Pattern | The question | Elixir | Rules | What the rules let you change | Trap |
| --- | --- | --- | --- | --- | --- |
| Monoid | Do many values become one value of the same type? | `Enum.reduce/3` with an identity element, `Enum.sum/1`, `Map.merge/2`, `++`, `<>` | closure, associativity, identity element | Split the values into chunks and combine in processes. Add new values to an old result. Empty input returns the identity element. | `-`, the mean, and floats are not associative. `ordered: false` needs a commutative combine operation. |
| Functor | Does each value change, and the container stay? | `Enum.map/2`, `Map.new/2`, `Stream.map/2`, `Result.map/2` | identity, composition | Join two passes into one, or split one pass into two. | `Enum.map/2` on a map returns a list. Fusion changes the order of effects. |
| Monad | Does each step return a container, and the next step need its value? | `with`, `Result.bind/2`, `Enum.flat_map/2`, `for` | left identity, right identity, associativity | Move a group of steps into a function. Remove a last clause that only wraps the value. | A step that returns another type of value, for example `:error` or `{12, ".50"}` |
| Applicative | Do the steps not need the values of each other? | `Result.collect/1`, an Ecto changeset | the applicative rules, which this tutorial does not cover | Run all steps and return all errors. | A step that needs the value of another step needs bind. |
