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

The names sound difficult, but the ideas are small. Each pattern has a few rules, and the rules tell you which changes to your code are safe. For example, you can split work across processes, join two passes over a list into one, or move steps into a function of their own. This tutorial starts from code that you know, then gives each pattern its name, and then shows its rules. You do not need the mathematics behind the names.

<!--more-->

To follow the text, you must be able to read simple Elixir code: lists, maps, tuples such as `{:ok, value}`, and the pipe operator `|>`. The [tutorial on Elixir](../elixir/index.md) explains them. You can skip the links to other tutorials.

The code ran with Elixir 1.20.4 and Erlang/OTP 29. The Python, Go and C# blocks are comparisons.

## Contents

1. [Three Patterns You Already Use](#1-three-patterns-you-already-use)
2. [Monoids: Combine Many Values Into One](#2-monoids-combine-many-values-into-one)
3. [Functors: Change the Values Inside a Container](#3-functors-change-the-values-inside-a-container)
4. [Monads: Chain Steps That Can Fail](#4-monads-chain-steps-that-can-fail)
5. [The Three Patterns in One Function](#5-the-three-patterns-in-one-function)
6. [Where the Rules Do Not Help](#6-where-the-rules-do-not-help)
7. [Where the Names Come From](#7-where-the-names-come-from)
8. [Quick Reference](#8-quick-reference)

## 1. Three Patterns You Already Use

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

Values that you can combine in this way are the first pattern. Its name is **monoid**. Section 2 gives the exact rules.

### Change Each Value and Keep the List

This code doubles each amount:

```elixir
iex> Enum.map([1250, 300, 450], &(&1 * 2))
[2500, 600, 900]
```

Three values go in, and three values come out, in the same order. `Enum.map/2` changes the values, and the list around them stays the same. This is true for each function that you give to `Enum.map/2`. You therefore know the length and the order of the result before you read that function.

A type that holds other values, such as a list, is a **container**. A container with such a map function is the second pattern. Its name is **functor**.

### Run Steps That Can Fail

A delivery service must find the city of a customer, and then the price of a delivery to that city. Each step can fail, because a map does not have each key. `Map.fetch/2` returns `{:ok, value}` or `:error`, and `with` runs the two steps one after the other:

```elixir
iex> cities = %{"ann" => "Perth", "bob" => "Oslo"}
iex> prices = %{"Perth" => 1600}
iex> with {:ok, city} <- Map.fetch(cities, "ann"),
...>      {:ok, cents} <- Map.fetch(prices, city) do
...>   {:ok, "#{city}: #{cents} cents"}
...> end
{:ok, "Perth: 1600 cents"}
```

The second step needs the value of the first step. `with` takes the city out of `{:ok, city}`, and gives it to the second step. When a step fails, `with` returns the value of that step at once, and no later step runs:

![A with that runs two steps. For the customer ann, step 1 finds the city Perth, step 2 finds the price 1600, and the result is an ok tuple with both values. For the customer cy, step 1 returns :error, step 2 does not run, and the result is :error. For the customer bob, step 2 returns :error, and this is the result.](steps/with-stops.svg)

The tuple `{:ok, city}` also holds a value, so it is a container too. A chain of steps that each return a container is the third pattern. The value inside one container goes to the next step. The name of this pattern is **monad**.

### What the Names Give You

You can use `Enum.sum/1`, `Enum.map/2` and `with` without these names. The names help because each pattern has a few **rules**. A rule is an equation that is true for all inputs, for example `(a + b) + c == a + (b + c)`. When your code follows the rules, you know that some changes to it are safe:

| Pattern | What the code does | A change that the rules make safe |
| --- | --- | --- |
| Monoid | Combines many values of one type into one value of the same type | Split a long list, and combine each part in its own process |
| Functor | Changes each value inside a container, and keeps the container | Join two passes over a list into one |
| Monad | Runs steps one after the other. Each step returns a container | Move a group of steps into a function of their own |

Functional programmers often call the rules laws, for example the functor laws and the monad laws. Elixir does not check the rules. Section 6 shows how your tests can check them.

### The Same Patterns in Your Language

| Pattern | Elixir | C# | Go | Python |
| --- | --- | --- | --- | --- |
| Monoid | `Enum.reduce/3`, `Enum.sum/1`, `Map.merge/2` | `Sum()`, `Aggregate()` | a `for` loop with a total | `sum`, `functools.reduce` |
| Functor | `Enum.map/2`, `Map.new/2`, `Stream.map/2` | `Select()` | a `for` loop that appends to a new slice | `map`, a list comprehension |
| Monad | `with`, `Enum.flat_map/2`, `for` | `SelectMany()`, the `?.` operator | `if err != nil { return err }` after each call | a list comprehension with two `for` clauses |

Two words come back in the next sections:

- A **container** holds values of another type. In Elixir, a list, a map, a stream and a result are containers. In C#, `List<T>`, `Task<T>` and `Nullable<T>` are containers. In Go, a slice `[]T` is a container.
- A **result** is `{:ok, value}` or `{:error, reason}`. Most Elixir functions that can fail return a result. `Map.fetch/2` returns `:error` with no reason, because the reason is always the same: the key does not exist.

## 2. Monoids: Combine Many Values Into One

### Start From Addition

Integer addition has three properties. They are so common that you do not usually notice them:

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

### A Monoid of Your Own

You can write a monoid for your own data. This tutorial uses payments. A payment is a struct with a customer and an amount, for example `%Payment{customer: "ann", cents: 1250}`. Section 4 shows its module.

The module `Totals` keeps the cents of each customer in a map. `Totals.combine/2` merges two maps, and adds the values of a key that is in both maps. The empty map is the identity element:

```elixir
defmodule Totals do
  def empty, do: %{}

  def combine(left, right), do: Map.merge(left, right, fn _customer, a, b -> a + b end)

  def of(payments) do
    payments
    |> Enum.map(fn payment -> %{payment.customer => payment.cents} end)
    |> Enum.reduce(empty(), fn totals, acc -> combine(acc, totals) end)
  end

  def of(payments, chunk_size) do
    payments
    |> Enum.chunk_every(chunk_size)
    |> Task.async_stream(&of/1)
    |> Enum.reduce(empty(), fn {:ok, totals}, acc -> combine(acc, totals) end)
  end
end
```

```elixir
iex> Totals.combine(Totals.combine(%{"ann" => 5}, %{"bob" => 2}), %{"ann" => 3})
%{"ann" => 8, "bob" => 2}
iex> Totals.combine(%{"ann" => 5}, Totals.combine(%{"bob" => 2}, %{"ann" => 3}))
%{"ann" => 8, "bob" => 2}
iex> Totals.combine(Totals.empty(), %{"ann" => 5})
%{"ann" => 5}
```

`Totals.of/1` and `Totals.of/2` use this monoid to calculate the totals of a list of payments. The next parts explain them, and show what each rule gives you.

### Closure Lets You Combine a List

Each combine returns a value of the same type. Therefore you can combine that value with the next value, and so on to the end of the list. `Enum.reduce/3` does this, two values at a time:

```elixir
iex> [%{"ann" => 1250}, %{"bob" => 300}, %{"ann" => 450}]
...> |> Enum.reduce(Totals.empty(), fn totals, acc -> Totals.combine(acc, totals) end)
%{"ann" => 1700, "bob" => 300}
```

`Totals.of/1` uses the usual form of a monoid in Elixir code. It turns each payment into a small map of totals, and then reduces the maps from the identity element.

### Associativity Lets You Split the Work

The grouping does not change the result. Therefore you can split a list into chunks, combine each chunk, and then combine the results of the chunks. `Totals.of/2` does this. `Task.async_stream/2` runs `Totals.of/1` on each chunk in its own process. Then `Enum.reduce/3` combines the totals of the chunks.

![Six payments from the lines ann,1250, bob,300, ann,450, cy,75, bob,1200 and ann,100. Enum.chunk_every(payments, 2) gives three chunks of two payments. Task.async_stream/2 runs Totals.of/1 on each chunk in its own process, and each process starts from the empty map. The three partial totals are %{"ann" => 1250, "bob" => 300}, %{"ann" => 450, "cy" => 75} and %{"ann" => 100, "bob" => 1200}. Enum.reduce/3 with Totals.combine/2, from the empty map, combines them into %{"ann" => 1800, "bob" => 1500, "cy" => 75}. This is correct because Totals.combine/2 is associative and the empty map changes nothing. Chunk sizes 1, 2, 4 and 6 give the same totals.](images/monoid-chunks.svg)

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

Each chunk size gives another grouping, and each grouping gives the same totals.

### Associativity Lets You Add New Values to an Old Result

For the same reason, you can keep an old result and add new values to it. Keep the totals of the old payments. When new payments come in, compute the totals of the new payments only, and combine them with the old totals:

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

### The Identity Element Gives an Answer for No Values

Each chunk and the last reduce start from the identity element. Because the identity element changes nothing, the start value adds nothing to the result. When there are no values at all, the identity element is the answer:

```elixir
iex> Enum.sum([])
0
iex> Totals.of([])
%{}
iex> Enum.reduce([], fn value, acc -> value + acc end)
** (Enum.EmptyError) empty error
```

`Enum.reduce/2` has no start value, so it has no answer for an empty list. `Enum.reduce/3` with the identity element as the start value always has an answer.

### Order Is a Different Rule

Associativity is about the grouping, not the order. `<>` is associative, but `"ann" <> "bob"` and `"bob" <> "ann"` are different strings. A combine operation that gives the same result in each order is commutative. A monoid does not need to be commutative.

```elixir
iex> "ann" <> "bob" == "bob" <> "ann"
false
iex> Totals.combine(%{"ann" => 5}, %{"ann" => 3, "bob" => 2}) ==
...>   Totals.combine(%{"ann" => 3, "bob" => 2}, %{"ann" => 5})
true
```

`Task.async_stream/3` returns the results in the order of the input by default. With the option `ordered: false`, it returns each result when its task ends. Use `ordered: false` only when the combine operation is also commutative. `Totals.combine/2` is commutative, because `+` is commutative. `<>` and `++` are not.

### Turn a Non-Monoid Into a Monoid

The mean of numbers is not a monoid: the mean of two means is not the mean of all numbers. This bug is easy to miss, because it shows only when the chunks have different sizes:

```elixir
iex> numbers = [3, 1, 4, 1, 5, 9]
iex> Enum.sum(numbers) / length(numbers)
3.8333333333333335
iex> Mean.of_chunk_means(numbers, 2)
3.8333333333333335
iex> Mean.of_chunk_means(numbers, 4)
4.625
```

With chunks of 2, all three chunks have 2 numbers, and the mean of the means is correct. With chunks of 4, the chunks have 4 numbers and 2 numbers. The mean of the means gives the 2 numbers of the last chunk the same weight as the 4 numbers of the first chunk.

The fix is to combine a value that is a monoid, and to compute the mean at the end. The pair `{sum, count}` is a monoid, with `{0, 0}` as its identity element:

```elixir
defmodule Mean do
  def empty, do: {0, 0}

  def from(number), do: {number, 1}

  def combine({sum_a, count_a}, {sum_b, count_b}), do: {sum_a + sum_b, count_a + count_b}

  def value({sum, count}), do: sum / count

  def of(numbers, chunk_size) do
    numbers
    |> Enum.chunk_every(chunk_size)
    |> Task.async_stream(fn chunk ->
      chunk |> Enum.map(&from/1) |> Enum.reduce(empty(), fn pair, acc -> combine(acc, pair) end)
    end)
    |> Enum.reduce(empty(), fn {:ok, pair}, acc -> combine(acc, pair) end)
    |> value()
  end

  def of_chunk_means(numbers, chunk_size) do
    numbers
    |> Enum.chunk_every(chunk_size)
    |> Task.async_stream(fn chunk -> Enum.sum(chunk) / length(chunk) end)
    |> Enum.map(fn {:ok, chunk_mean} -> chunk_mean end)
    |> then(fn chunk_means -> Enum.sum(chunk_means) / length(chunk_means) end)
  end
end
```

```elixir
iex> numbers = [3, 1, 4, 1, 5, 9]
iex> numbers |> Enum.map(&Mean.from/1) |> Enum.reduce(Mean.empty(), &Mean.combine(&2, &1))
{23, 6}
iex> Mean.of(numbers, 4)
3.8333333333333335
```

This is a general method for work that you want to split: turn each value into a monoid, combine, and then compute the answer from the combined value. The same method works for a minimum with a maximum, a histogram, or a count with a set of distinct values. To keep a mean as an old result, keep the pair `{sum, count}`, not the mean.

### Not Every Reduce Is a Monoid

`Enum.reduce/3` accepts each function with two arguments. The rules apply only when the function is the combine operation of a monoid. Two common cases are not:

- **Subtraction.** `-` takes two integers and returns an integer, but it is not associative:

  ```elixir
  iex> (10 - 4) - 3
  3
  iex> 10 - (4 - 3)
  9
  ```

  With chunks, the code still runs, and no error shows the problem. Only the result is wrong:

  ```elixir
  iex> subtract = fn numbers -> Enum.reduce(numbers, 0, fn number, acc -> acc - number end) end
  iex> subtract.([3, 1, 4, 1, 5, 9])
  -23
  iex> [3, 1, 4, 1, 5, 9] |> Enum.chunk_every(2) |> Enum.map(subtract) |> subtract.()
  23
  ```

- **Event replay.** Some applications save each change of a book as an event, for example "a reader borrowed the book". They rebuild the book from its events with `Enum.reduce(events, %Book{}, &Book.apply(&2, &1))`, as the [tutorial on Commanded](../commanded/index.md#5-the-aggregate-is-a-pure-core) shows. `Book.apply/2` takes a book and an event: the two arguments have different types. Therefore `Book.apply/2` is not a combine operation, and the rules of this section do not let you split the replay into chunks. The replay must start at the first event, or at a saved copy of the book, and go in order.

In other languages, the monoid is in the library functions that sum or merge. In Python, `+` on two `Counter` objects adds the counts of each key:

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

## 3. Functors: Change the Values Inside a Container

### Start From `Enum.map/2`

`Enum.map/2` calls a function on each element of a list, and returns a new list:

```elixir
iex> Enum.map([1, 2, 3], &(&1 * 2))
[2, 4, 6]
```

Now take the result `{:ok, 1250}` and the same function. The value is inside the result, so you cannot call the function on it directly. You need a map function for results. Elixir has none, so this tutorial builds a small module, `Result`. Its first function is `map/2`:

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

A **functor** is a container with a map function that follows two rules. The rules come later in this section. Lists, maps, streams and results are functors:

| Container | Map function |
| --- | --- |
| A list | `Enum.map/2` |
| A map | `Map.new(map, fn {key, value} -> {key, f.(value)} end)` |
| A result | `Result.map/2` |
| A stream | `Stream.map/2`. The calls run when you read the stream. |

```elixir
iex> Map.new(%{"ann" => 1250, "bob" => 300}, fn {key, value} -> {key, value * 2} end)
%{"ann" => 2500, "bob" => 600}
iex> [1, 2, 3] |> Stream.map(&(&1 * 2)) |> Enum.to_list()
[2, 4, 6]
```

### Map Keeps the Structure

The **structure** of a container is all of the container except its values. A map function changes the values and keeps the structure:

| Container | Its structure |
| --- | --- |
| A list or a stream | The length and the order |
| A map | The keys |
| A result | The tag `:ok` or `:error` |

![Four rows show a value before and after a map. [1, 2, 3] with Enum.map(list, &(&1 * 2)) gives [2, 4, 6]: three values stay in the same order. %{"ann" => 1250, "bob" => 300} with Map.new(map, fn {k, v} -> {k, v * 2} end) gives %{"ann" => 2500, "bob" => 600}: the keys stay. {:ok, 1250} with Result.map(result, &(&1 * 2)) gives {:ok, 2500}: the tag :ok stays. {:error, :not_found} with the same call stays {:error, :not_found}, and the function does not run. A last row in red shows the trap: Enum.map(map, fn {k, v} -> {k, v * 2} end) on the same map gives [{"ann", 2500}, {"bob", 600}], a list. The structure changed, because Enum.map/2 is the map of lists, not of maps.](images/functor-keeps-structure.svg)

### The Two Rules of a Functor

- **Identity.** A map with `Function.identity/1` returns the same container.
- **Composition.** A map with `f` and then a map with `g` give the same container as one map. The function of that one map calls `f` and then `g`.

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

The identity rule means that a map has no effect of its own. It does not drop values, add values or change their order. If a function in your code does one of these things, it is not a map, and the rules do not apply to it.

The composition rule lets you change the code in two directions:

- **Join two maps into one.** One `Enum.map/2` reads the list one time and makes no intermediate list.
- **Split one map into two.** A long anonymous function becomes two short functions with names. Each one is easy to test.

### Fusion and the Order of Calls

The name of this join of two maps into one is fusion. Fusion keeps the values of the result. It changes the order of the calls. To show the order, `Trace.double/1` and `Trace.add_one/1` do the same work as the functions of `Numbers`, and also record each call. `Trace.calls/0` returns the calls since the last time, in their order:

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

If the functions are pure, the order of the calls does not matter. If a function writes a log line, sends a message or writes to the database, fusion changes the order of these effects. Section 6 comes back to this limit.

### `Enum.map/2` on a Map Returns a List

`Enum.map/2` works on each enumerable, but it always returns a list. On a map, it gives a list of tuples:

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

The result keeps both structures: three elements in the same order, and the same tag in each element. Two functors, one inside the other, make a functor. The two rules are true for the joined map too.

</details>

In other languages, the map function also keeps the structure:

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

## 4. Monads: Chain Steps That Can Fail

### Start From Steps That Can Fail

The module `Payment` parses one line of text, for example `"ann,1250"`, into a payment. It uses three steps, and each step can fail:

1. `split/1` splits the line into a name and an amount.
2. `customer/1` checks that the name is a known customer.
3. `cents/1` reads the amount as a whole number of cents.

Each step returns a result. In this tutorial, a **step** is a function that returns a result.

```elixir
defmodule Payment do
  @enforce_keys [:customer, :cents]
  defstruct [:customer, :cents]

  @customers ["ann", "bob", "cy"]

  def parse(line) do
    with {:ok, {name, amount}} <- split(line),
         {:ok, customer} <- customer(name),
         {:ok, cents} <- cents(amount) do
      {:ok, %Payment{customer: customer, cents: cents}}
    end
  end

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

`parse/1` must run the three steps in order, and stop at the first error. This section builds `parse/1` in three ways, from the longest to the shortest. The first two ways are functions of a module `PaymentForms`. The first way uses only `case`:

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

The code is correct, but the three steps are hard to see between the error branches. Each new step adds one more level. The Go code at the end of this section has the same problem: an error check after each call.

### `map` Is Not Enough

`Result.map/2` gives the value of an ok result to a function. If the function is a step, the step returns a result too. Then you get a result inside a result:

```elixir
iex> Result.map({:ok, "ann,1250"}, &Payment.parse/1)
{:ok, {:ok, %Payment{customer: "ann", cents: 1250}}}
```

The next step gets `{:ok, %Payment{...}}`, not the payment. Each further step adds one more level.

### `bind` Chains the Steps

The second function of `Result` is `bind/2`. It gives the value of an ok result to a step, and returns the result of the step. It does not add a level. On an error, it returns the error and does not call the step:

```elixir
def bind({:ok, value}, fun), do: fun.(value)
def bind({:error, _reason} = error, _fun), do: error
```

The only difference from `map/2` is in the first line. `map/2` puts the return value of the function into a new `{:ok, ...}`, and `bind/2` does not:

```elixir
iex> Result.bind({:ok, "ann,1250"}, &Payment.parse/1)
{:ok, %Payment{customer: "ann", cents: 1250}}
iex> Result.bind({:ok, "dan,500"}, &Payment.parse/1)
{:error, {:unknown_customer, "dan"}}
iex> Result.bind({:error, :no_file}, &Payment.parse/1)
{:error, :no_file}
```

Lists have the same pair of functions. `Enum.map/2` with a function that returns a list gives a list of lists, and `Enum.flat_map/2` gives one list:

```elixir
iex> Enum.map(["ann,1250 bob,300", "cy,75"], &String.split/1)
[["ann,1250", "bob,300"], ["cy,75"]]
iex> Enum.flat_map(["ann,1250 bob,300", "cy,75"], &String.split/1)
["ann,1250", "bob,300", "cy,75"]
```

The second way to write `parse/1` chains the steps with `Result.bind/2`:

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

The third way is `Payment.parse/1` itself. `with` writes the same nested binds as a flat list, and gives each value a name for the steps after it. A value that does not match its clause, for example an error, goes to the end, and no other step runs.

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

A **monad** is a container with two functions that follow three rules. The rules come later in this section.

- A function that puts a value into the container: `Result.ok/1` for results, `&[&1]` for lists. `Result.ok/1` only returns `{:ok, value}`. F# for Fun and Profit calls this function `return`.
- **bind**, which gives each value to a step and returns one container with no extra level: `Result.bind/2` for results, `Enum.flat_map/2` for lists.

### Values and Containers on Two Levels

The functions of this section move a value or a function between two levels. A value such as `1250` is on the lower level. A container such as `{:ok, 1250}` is on the upper level. F# for Fun and Profit calls the two levels the normal world and the elevated world.

![Two horizontal bands: containers, {:ok, a} or {:error, reason}, on top, and values, a, below. Four columns. Result.ok/1 puts a value into a container: 1250 below goes up to {:ok, 1250}. Its signature is a -> result(a). Result.map/2 lifts a function: below, &(&1 * 2) turns 1250 into 2500. A dashed arrow labelled lift goes up to the same function in the top band, where Result.map turns {:ok, 1250} into {:ok, 2500}. Its signature is (a -> b) -> (result(a) -> result(b)). Result.bind/2 lifts a function that crosses the levels: Payment.parse/1 goes from "ann,1250" below up to {:ok, %Payment{...}} above, and in the top band Result.bind(&Payment.parse/1) turns {:ok, "ann,1250"} into {:ok, %Payment{...}}. Its signature is (a -> result(b)) -> (result(a) -> result(b)). Result.all/1 swaps two containers: in the top band, the list of results [{:ok, 1}, {:ok, 2}] becomes the result of a list {:ok, [1, 2]}. Enum.map/2 and then Result.all/1 is traverse. Its signature is [result(a)] -> result([a]).](images/two-levels.svg)

| Function | It takes | It returns | Name in F# for Fun and Profit |
| --- | --- | --- | --- |
| `Result.ok/1` | a value | a container with the value | `return` |
| `Result.map/2` | a function from a value to a value | a function from a container to a container | `map` |
| `Result.bind/2` | a step: a function from a value to a container | a function from a container to a container | `bind` |
| `Result.all/1` | a list of containers | a container with a list | `sequence` |

In Elixir, `Result.map/2` takes the container and the function in one call. Without the container, `&Result.map(&1, fun)` is the function on the upper level: it takes a container and returns a container. `Result.bind/2` works in the same way. The name of `Enum.map/2` with a step and then `Result.all/1` is traverse. Section 5 uses it. `Result.all/1` reads the list, and stops at the first error:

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

### The Three Rules of a Monad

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

### Each Step Must Return a Result

The rules need one container type for all steps. `with` does not check this. A value that does not match a clause goes to the end, whatever its type. `Integer.parse/1` returns `{integer, rest}` or `:error`, so a `with` over it can return three types of value:

```elixir
iex> with {cents, ""} <- Integer.parse("1250"), do: {:ok, cents}
{:ok, 1250}
iex> with {cents, ""} <- Integer.parse("12.50"), do: {:ok, cents}
{12, ".50"}
iex> with {cents, ""} <- Integer.parse("abc"), do: {:ok, cents}
:error
```

The caller of this code must handle `{:ok, 1250}`, `{12, ".50"}` and `:error`. `Payment.cents/1` converts the return value of `Integer.parse/1` in the step itself, so the step returns only `{:ok, cents}` or `{:error, {:bad_cents, text}}`. Convert each other return value in the step that makes it. Do not convert it in an `else` clause at the end of the `with`. An `else` clause must know the errors of all steps, so each change to a step also changes the `else` clause.

### Lists Are a Monad Too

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

In Go, each step returns a value and an error, and you write the bind by hand after each call:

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

### Collect All Errors of Independent Steps

`with` stops at the first error, because a step can need the value of a step before it. In `Payment.parse/1`, `Payment.customer/1` and `Payment.cents/1` do not need each other. Both need only the fields from `Payment.split/1`. Two independent steps can both run, and the caller can get both errors.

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

The reasons are a monoid: `++` joins two lists of reasons, and `[]` is the identity element. A function that runs independent steps and joins their errors is the `apply` of an applicative functor. This pattern is between a functor and a monad:

- It does more than `map`, because it joins the results of more than one step.
- It does less than `bind`, because no step can use the value of another step.

F# for Fun and Profit shows this pattern as validation functions that run in parallel. This tutorial does not cover the rules of an applicative functor.

## 5. The Three Patterns in One Function

`Payments.totals/2` reads lines of text and returns the totals of each customer. It uses only functions from the sections before. Each line of the function uses one of the three patterns:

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

This is the value after each line, for two lines of text:

```elixir
iex> parsed = Enum.map(["ann,1250", "bob,300"], &Payment.parse/1)
[{:ok, %Payment{customer: "ann", cents: 1250}}, {:ok, %Payment{customer: "bob", cents: 300}}]
iex> all = Result.all(parsed)
{:ok, [%Payment{customer: "ann", cents: 1250}, %Payment{customer: "bob", cents: 300}]}
iex> Result.map(all, &Totals.of(&1, 2))
{:ok, %{"ann" => 1250, "bob" => 300}}
```

| Line | Pattern | What the rules let you change |
| --- | --- | --- |
| `Enum.map(&Payment.parse/1)` | Functor on the list. Each call of `Payment.parse/1` is a chain of steps in the result monad. | Add a step before or after `Payment.parse/1` in the same map. The list keeps its length and order. |
| `Result.all/1` | Monad. With the `Enum.map/2` before it, this line is a traverse: a list of results becomes one result. | Use `Result.collect/1` to get all errors. `Result.all/1` returns the first error in the order of the lines. |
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

`Result.all/1` stops at the first bad line. The caller sees one error, and the totals do not start. The lines are independent: no line needs the value of another line. Therefore `Result.collect/1` can report all bad lines, as Section 4 shows for the steps of one line:

```elixir
iex> results = Enum.map(["ann,1250", "dan,300", "ann,4.50"], &Payment.parse/1)
iex> Result.all(results)
{:error, {:unknown_customer, "dan"}}
iex> Result.collect(results)
{:error, [unknown_customer: "dan", bad_cents: "4.50"]}
```

Ecto, the database library of Elixir, uses the same idea in its changesets. Each validation function adds its errors to the changeset and does not stop the pipeline. Therefore the caller gets all errors of a form at one time. The [tutorial on Ecto](../ecto/index.md#5-changesets-check-a-change-before-the-write) shows the changeset pipeline.

## 6. Where the Rules Do Not Help

### Side Effects

The rules are true for pure functions. A function can write a log line, send a message or write to a database. For such a function, the rules still give the same return value, but not always the same order of effects:

- **Monoid.** A split across processes runs the chunks at the same time. The order of the effects in different chunks is not fixed.
- **Functor.** Fusion changes the order of the calls. Section 3 shows it.
- **Monad.** When you move a group of steps of a `with` into a function, the steps keep their order. The order of the effects stays the same.

### Floats

Float addition is not associative:

```elixir
iex> (0.1 + 0.2) + 0.3
0.6000000000000001
iex> 0.1 + (0.2 + 0.3)
0.6
```

A sum of floats in chunks can give a different result for each chunk size. The difference is small, but a test that compares two sums with `==` fails. `Payment` keeps money as integer cents for this reason. Integer addition is associative.

### The Compiler Does Not Check the Rules

Elixir does not check that an operation is associative, or that a map keeps the structure. Your tests must check the rules, and random inputs are a good way to do it. This helper checks the two rules of a monoid that need a test. Closure needs no test of its own, because each check calls the combine operation on its own results.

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

[F# for Fun and Profit](https://fsharpforfunandprofit.com/) by Scott Wlaschin explains the same patterns in F#. This tutorial follows the order of its explanations:

- [Monoids without tears](https://fsharpforfunandprofit.com/posts/monoids-without-tears/) starts from integer addition and states the three rules: closure, associativity and identity. Section 2 follows its order.
- [Map and Bind and Apply, Oh my!](https://fsharpforfunandprofit.com/posts/elevated-world/) explains `map`, `return`, `apply`, `bind`, `traverse` and `sequence` with the normal world and the elevated world.
- [Railway Oriented Programming](https://fsharpforfunandprofit.com/rop/) draws each function that can fail with two output tracks: success and failure. `bind` and `map` let each function fit into a pipeline with two tracks.

## 8. Quick Reference

![Three panels. Monoid, combine: two values in, one value of the same type out. (3 + 1) + 4 and 3 + (1 + 4) both give 8, and the identity element 0 changes nothing. The signatures are combine(m, m) :: m and empty() :: m. In Elixir: + and 0, <> and the empty string, ++ and the empty list, Totals.combine/2 and the empty map. Functor, map: change the values and keep the structure. Enum.map with a function that doubles turns [1, 2, 3] into [2, 4, 6]: three values in the same order. The signature is map(container(a), (a -> b)) :: container(b). In Elixir: Enum.map/2, Stream.map/2, Map.new/2 and Result.map/2. Monad, bind: chain steps that return a container. With the step Payment.parse/1, Result.map/2 turns {:ok, "ann,1250"} into the nested {:ok, {:ok, %Payment{}}}, and Result.bind/2 gives one container: {:ok, %Payment{}}. The signature is bind(container(a), (a -> container(b))) :: container(b). In Elixir: with, Result.bind/2, Enum.flat_map/2 and for.](images/three-patterns.svg)

| Pattern | The question | Elixir | Rules | What the rules let you change | Trap |
| --- | --- | --- | --- | --- | --- |
| Monoid | Do many values become one value of the same type? | `Enum.reduce/3` with an identity element, `Enum.sum/1`, `Map.merge/2`, `++`, `<>` | closure, associativity, identity element | Split the values into chunks and combine in processes. Add new values to an old result. Empty input returns the identity element. | `-`, the mean, and floats are not associative. `ordered: false` needs a commutative combine operation. |
| Functor | Does each value change, and the container stay? | `Enum.map/2`, `Map.new/2`, `Stream.map/2`, `Result.map/2` | identity, composition | Join two maps into one, or split one map into two. | `Enum.map/2` on a map returns a list. Fusion changes the order of effects. |
| Monad | Does each step return a container, and the next step need its value? | `with`, `Result.bind/2`, `Enum.flat_map/2`, `for` | left identity, right identity, associativity | Move a group of steps into a function. Remove a last clause that only wraps the value. | A step that returns another type of value, for example `:error` or `{12, ".50"}` |
| Applicative | Do the steps not need the values of each other? | `Result.collect/1`, an Ecto changeset | the applicative rules, which this tutorial does not cover | Run all steps and return all errors. | A step that needs the value of another step needs bind. |
