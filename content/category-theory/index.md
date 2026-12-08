---
title: "Functors, Monoids and Monads in Elixir"
linkTitle: Category theory
deck: "Three Shapes From Category Theory Behind map, reduce and with"
topics: [Elixir, Functional programming, Category theory]
series: [Elixir from another language]
weight: 8
---
# Functors, Monoids and Monads in Elixir: Three Shapes From Category Theory Behind map, reduce and with

Category theory is the mathematics of composition. Elixir has no types that name a functor or a monad, but three shapes from category theory are in everyday Elixir code. `Enum.map/2` is a functor, `Enum.reduce/3` with an empty value is a monoid, and `with` is a monad. Each shape has laws, and the laws tell you which changes to your code are safe.

This tutorial shows each shape as a picture first, then as Elixir code, then as laws. For each law, it shows the change that the law allows, and the bug that comes when the law is not true. The last sections join the three shapes in one function and list the limits of the laws.

<!--more-->

The example project is in the `example/` folder beside the Markdown file of this tutorial. Each Elixir code block comes from that project, or ran in IEx with the output shown. `mix test` in the project runs each IEx block of this file as a doctest, and checks each law of this tutorial on random values. The Python, Go and C# blocks are comparisons. Where the text shows the output of a Python block, the block ran with Python 3.15.

```console
cd example
mix test
```

| Software | Version |
| --- | --- |
| Elixir | 1.20.4 |
| Erlang/OTP | 29 |

You do not need to know category theory. This tutorial uses four words from it: category, functor, monoid and monad. It explains each word with Elixir code. For the basics of the language, read [Elixir for Python, Go, and C# Developers](../elixir/index.md). Its sections on [the pipe operator](../elixir/index.md#the-pipe-operator), [`with`](../elixir/index.md#case-cond-and-with) and [tasks](../elixir/index.md#tasks) are the base of this tutorial.

## Contents

1. [Three Questions for Each Line of Code](#1-three-questions-for-each-line-of-code)
2. [Composition: Functions Are Arrows](#2-composition-functions-are-arrows)
3. [Functors: Map and Keep the Shape](#3-functors-map-and-keep-the-shape)
4. [Monoids: Combine in Any Grouping](#4-monoids-combine-in-any-grouping)
5. [Monads: Chain Steps That Can Fail](#5-monads-chain-steps-that-can-fail)
6. [All Three Shapes in One Function](#6-all-three-shapes-in-one-function)
7. [Where the Laws Do Not Help](#7-where-the-laws-do-not-help)
8. [Quick Reference](#8-quick-reference)

## 1. Three Questions for Each Line of Code

To find the shape of a line of code, ask three questions:

| Question | Shape | In Elixir | The law lets you |
| --- | --- | --- | --- |
| Does each value in a container change, and the container stay? | Functor | `Enum.map/2`<br>`Map.new/2`<br>`Stream.map/2` | join two maps into one, or split one map into two |
| Do many values of one type become one value of the same type? | Monoid | `Enum.reduce/3`<br>`Enum.sum/1`<br>`Map.merge/2` | split the values into chunks, combine each chunk in its own process, and then combine the parts |
| Does each step return `{:ok, value}` or `{:error, reason}`, and the work stop at the first error? | Monad | `with`<br>`Enum.flat_map/2`<br>`for` | move any group of steps into a function of its own |

![Three panels. Functor, map: change the values and keep the shape. Enum.map with a function that doubles turns [1, 2, 3] into [2, 4, 6]: three values in the same order. The signature is map(container(a), (a -> b)) :: container(b). In Elixir: Enum.map/2, Stream.map/2, Map.new/2 and Result.map/2. Monoid, combine: two values in, one value of the same type out. (3 + 1) + 4 and 3 + (1 + 4) both give 8, and the empty value 0 changes nothing. The signatures are combine(m, m) :: m and empty() :: m. In Elixir: + and 0, <> and the empty string, ++ and the empty list, Totals.combine/2 and the empty map. Monad, bind: chain steps that return a container. With the step Payment.parse/1, Result.map/2 turns {:ok, "ann,1250"} into the nested {:ok, {:ok, %Payment{}}}, and Result.bind/2 gives one container: {:ok, %Payment{}}. The signature is bind(container(a), (a -> container(b))) :: container(b). In Elixir: with, Result.bind/2, Enum.flat_map/2 and for.](images/three-shapes.svg)

This tutorial uses two words for all three shapes:

- A **container** is the data structure around the values: a list, a map, a stream, or a result. A **result** is `{:ok, value}` or `{:error, reason}`.
- The **shape** of a container is all of the container except its values: the length and the order of a list, the keys of a map, and the tag `:ok` or `:error` of a result.

A **law** is an equation that is true for all inputs. Elixir does not check the laws. The tests of the example project check them on random values, and Section 7 shows how.

The same shapes are in the languages that you know:

| Shape | Python | Go | C# |
| --- | --- | --- | --- |
| Functor | `map(f, xs)`, `[f(x) for x in xs]` | a `for` loop that appends to a new slice | `xs.Select(f)` |
| Monoid | `sum`, `functools.reduce`, `Counter` with `+` | a `for` loop with a total | `Sum()`, `Aggregate(seed, f)` |
| Monad | a list comprehension with two `for` clauses | `if err != nil { return err }` after each call | `SelectMany`, a query with two `from` clauses, the `?.` operator |

<!-- @d-desk -->

## 2. Composition: Functions Are Arrows

A category has objects and arrows. Each arrow goes from one object to an object. In Elixir code, the objects are types and the arrows are functions. `String.split/1` is an arrow from `String.t()` to `[String.t()]`.

Two rules make a set of objects and arrows into a category:

1. **Composition.** An arrow from A to B and an arrow from B to C give an arrow from A to C. In Elixir, the pipe writes the composition.
2. **Identity.** Each object has an arrow that changes nothing. In Elixir, this arrow is `Function.identity/1`.

![Top: three types, String.t(), a list of String.t() and non_neg_integer(). The arrow String.split/1 goes from the first type to the second, and the arrow length/1 goes from the second to the third. Function.identity/1 is a loop on the middle type: it returns its input. A long arrow below joins the first type to the third: fn text -> text |> String.split() |> length() end, the composition of the two arrows. Bottom: the pipeline text |> String.trim() |> String.split() |> length(), drawn twice. The first time, a frame groups String.trim() and String.split() into the named function words/1. The second time, a frame groups String.split() and length() into word_count/1. Any group of steps can become a named function, and the result does not change. For the text "  a b c ", both forms return 3.](images/pipe-composition.svg)

Two laws come with these rules:

- **The identity law.** A pipe through `Function.identity/1` gives the same result as the pipe without it.
- **The associative law.** The grouping of the steps in a pipeline does not change the result.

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

The associative law is the reason why you can cut a pipeline at any step and give each part a name. `words` groups the first two steps, and `word_count` groups the last two steps. The result stays the same. Each refactor that extracts a part of a pipeline into a `defp` uses this law.

Elixir has no operator that composes two functions into a new function. The pipe `|>` gives a value to a function. To get the composed function as a value, write an anonymous function or a `defp` that contains the pipe.

In Python and C#, a chain of method calls reads in the same order as the pipe, but only for methods of the type. The pipe of Elixir works with each function whose first argument is the value. In Go, you write one statement for each step.

## 3. Functors: Map and Keep the Shape

A functor is a container with a map function. The map function calls a function on each value in the container, and returns a container with the same shape.

![Four rows show a value before and after a map. [1, 2, 3] with Enum.map(list, &(&1 * 2)) gives [2, 4, 6]: three values stay in the same order. %{"ann" => 1250, "bob" => 300} with Map.new(map, fn {k, v} -> {k, v * 2} end) gives %{"ann" => 2500, "bob" => 600}: the keys stay. {:ok, 1250} with Result.map(result, &(&1 * 2)) gives {:ok, 2500}: the tag :ok stays. {:error, :not_found} with the same call stays {:error, :not_found}, and the function does not run. A last row in red shows the trap: Enum.map(map, fn {k, v} -> {k, v * 2} end) on the same map gives [{"ann", 2500}, {"bob", 600}], a list. The shape changed, because Enum.map/2 is the map of lists, not of maps.](images/functor-keeps-shape.svg)

| Container | Map function | The shape that stays |
| --- | --- | --- |
| A list | `Enum.map/2` | The length and the order |
| A map | `Map.new(map, fn {key, value} -> {key, f.(value)} end)` | The keys |
| A result | `Result.map/2` from the example project | The tag `:ok` or `:error` |
| A stream | `Stream.map/2` | The length and the order. The calls run later. |

Elixir has no map function for results. The example project has a small `Result` module:

```elixir
defmodule Result do
  def ok(value), do: {:ok, value}

  def map({:ok, value}, fun), do: {:ok, fun.(value)}
  def map({:error, _reason} = error, _fun), do: error

  def bind({:ok, value}, fun), do: fun.(value)
  def bind({:error, _reason} = error, _fun), do: error

  def all(results) do
    results
    |> Enum.reduce_while({:ok, []}, fn
      {:ok, value}, {:ok, values} -> {:cont, {:ok, [value | values]}}
      {:error, _reason} = error, _values -> {:halt, error}
    end)
    |> map(&Enum.reverse/1)
  end

  def collect(results) do
    reasons = for {:error, reason} <- results, do: reason

    if reasons == [] do
      {:ok, for({:ok, value} <- results, do: value)}
    else
      {:error, reasons}
    end
  end
end
```

This section uses `Result.map/2`. Section 5 explains `Result.ok/1`, `Result.bind/2` and `Result.collect/1`, and Section 6 explains `Result.all/1`.

```elixir
iex> Enum.map([1, 2, 3], &(&1 * 2))
[2, 4, 6]
iex> Map.new(%{"ann" => 1250, "bob" => 300}, fn {key, value} -> {key, value * 2} end)
%{"ann" => 2500, "bob" => 600}
iex> Result.map({:ok, 1250}, &(&1 * 2))
{:ok, 2500}
iex> Result.map({:error, :not_found}, &(&1 * 2))
{:error, :not_found}
iex> [1, 2, 3] |> Stream.map(&(&1 * 2)) |> Enum.to_list()
[2, 4, 6]
```

### The Two Laws of a Functor

- **The identity law.** A map with `Function.identity/1` returns the same container.
- **The composition law.** A map with `f` and then a map with `g` give the same container as one map. The function of that one map calls `f` and then `g`.

The module `Numbers` of the example project has the functions `double/1`, `add_one/1` and `square/1`:

```elixir
iex> Enum.map([1, 2, 3], &Function.identity/1)
[1, 2, 3]
iex> [1, 2, 3] |> Enum.map(&Numbers.double/1) |> Enum.map(&Numbers.add_one/1)
[3, 5, 7]
iex> Enum.map([1, 2, 3], &(&1 |> Numbers.double() |> Numbers.add_one()))
[3, 5, 7]
```

<!-- @w-functor -->

The composition law lets you change the code in two directions:

- **Join two maps into one.** One `Enum.map/2` reads the list one time and makes no intermediate list.
- **Split one map into two.** A long anonymous function becomes two short functions with names. Each one is easy to test.

The identity law means that map has no effect of its own. It does not drop values, add values or change their order. If a function in your code does one of these things, it is not a map, and the laws do not apply to it.

### Fusion and the Order of Calls

The name of this join of two maps into one is fusion. Fusion keeps the values of the result. It changes the order of the calls. The functions `Trace.double/1` and `Trace.add_one/1` of the example project record each call, and `Trace.calls/0` returns the record:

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

Two calls of `Enum.map/2` run all calls of the first function, and then all calls of the second function. `Stream.map/2` joins the two functions for you: it runs both functions on one element before the next element.

<!-- @w-order -->

If the functions are pure, the order of the calls does not matter. If a function writes a log line, sends a message or writes to the database, fusion changes the order of these effects. Section 7 comes back to this limit.

### `Enum.map/2` on a Map Returns a List

`Enum.map/2` works on each enumerable, but it always returns a list. On a map, it gives a list of tuples:

```elixir
iex> Enum.map(%{"ann" => 1250, "bob" => 300}, fn {key, value} -> {key, value * 2} end)
[{"ann", 2500}, {"bob", 600}]
iex> Map.new(%{"ann" => 1250, "bob" => 300}, fn {key, value} -> {key, value * 2} end)
%{"ann" => 2500, "bob" => 600}
```

`Enum.map/2` is the map function of lists. For a map, it first turns the map into a list of tuples. The shape changes, so the code after it gets a list. To keep a map, use `Map.new/2`. The function `Map.map/2` exists, but Elixir 1.20 marks it as deprecated and points to `Map.new/2`.

<details class="deep">
<summary><strong>Deep dive: functors inside functors.</strong> A list of results is a container inside a container, and the two map functions join.</summary>

### Functors Inside Functors

A list of results has two levels: the list, and the result in each element. To change the value inside each ok result, map the list with a function that maps the result:

```elixir
iex> results = [{:ok, 1250}, {:error, :not_found}, {:ok, 300}]
iex> Enum.map(results, &Result.map(&1, fn cents -> cents * 2 end))
[{:ok, 2500}, {:error, :not_found}, {:ok, 600}]
```

The result keeps both shapes: three elements in the same order, and the same tag in each element. Two functors, one inside the other, make a functor. The two laws are true for the joined map too.

</details>

In other languages, the map function also keeps the shape:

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

## 4. Monoids: Combine in Any Grouping

A monoid is a type with two parts:

- a **combine function**, which takes two values of the type and returns one value of the same type
- an **empty value** of the type, which changes nothing when you combine it with a value

Two laws connect the parts:

- **The associative law.** `combine(combine(a, b), c) == combine(a, combine(b, c))`. The grouping does not change the result.
- **The empty-value law.** `combine(empty, a) == a` and `combine(a, empty) == a`.

Many types of Elixir are monoids:

| Type | Combine function | Empty value |
| --- | --- | --- |
| Integers | `+` | `0` |
| Integers | `*` | `1` |
| Strings | `<>` | `""` |
| Lists | `++` | `[]` |
| Maps | `Map.merge/2`. The value of the right map wins. | `%{}` |
| Sets | `MapSet.union/2` | `MapSet.new()` |
| Booleans | `and` | `true` |
| Totals of payments | `Totals.combine/2` from the example project | `%{}` |

`Totals` adds the cents of each customer. `Totals.combine/2` merges two maps and adds the values of a key that is in both maps:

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

`Totals.of/1` uses the usual form of a monoid in Elixir code. It maps each value into the monoid, and then reduces from the empty value with the combine function.

```elixir
iex> (3 + 1) + 4 == 3 + (1 + 4)
true
iex> ("ann" <> ",") <> "1250" == "ann" <> ("," <> "1250")
true
iex> Totals.combine(Totals.combine(%{"ann" => 5}, %{"bob" => 2}), %{"ann" => 3})
%{"ann" => 8, "bob" => 2}
iex> Totals.combine(%{"ann" => 5}, Totals.combine(%{"bob" => 2}, %{"ann" => 3}))
%{"ann" => 8, "bob" => 2}
iex> Totals.combine(Totals.empty(), %{"ann" => 5})
%{"ann" => 5}
```

<!-- @w-monoid -->

### Split the Work Across Processes

The associative law is the reason why you can split a reduce across processes. `Totals.of/2` splits the payments into chunks. `Task.async_stream/2` runs `Totals.of/1` on each chunk in its own process. Then `Enum.reduce/3` combines the totals of the chunks.

![Six payments from the lines ann,1250, bob,300, ann,450, cy,75, bob,1200 and ann,100. Enum.chunk_every(payments, 2) gives three chunks of two payments. Task.async_stream/2 runs Totals.of/1 on each chunk in its own process, and each process starts from the empty map. The three partial totals are %{"ann" => 1250, "bob" => 300}, %{"ann" => 450, "cy" => 75} and %{"ann" => 100, "bob" => 1200}. Enum.reduce/3 with Totals.combine/2, from the empty map, combines them into %{"ann" => 1800, "bob" => 1500, "cy" => 75}. This is correct because Totals.combine/2 is associative and the empty map changes nothing. Chunk sizes 1, 2, 4 and 6 give the same totals.](images/monoid-chunks.svg)

`Result.all/1` turns a list of results into one result. Section 6 explains it.

```elixir
iex> lines = ["ann,1250", "bob,300", "ann,450", "cy,75", "bob,1200", "ann,100"]
iex> {:ok, payments} = Result.all(Enum.map(lines, &Payment.parse/1))
iex> Totals.of(payments)
%{"ann" => 1800, "bob" => 1500, "cy" => 75}
iex> for size <- 1..6, do: Totals.of(payments, size) == Totals.of(payments)
[true, true, true, true, true, true]
iex> Totals.of([], 2)
%{}
```

The chunk size changes the grouping, and the associative law says that the grouping does not change the result. The empty-value law has two jobs:

- Each chunk and the last reduce start from the empty value. The empty value must not change the result, so the start value adds nothing.
- An empty input has a correct answer: the empty value. `Totals.of([], 2)` returns `%{}`, not an error.

### Add New Payments to Old Totals

The associative law also lets you add new values to an old result. Keep the totals of the old payments. When new payments come in, compute the totals of the new payments only, and combine them with the old totals:

![On Monday, Totals.of/1 turns the lines ann,1250 and bob,300 into %{"ann" => 1250, "bob" => 300}, the stored totals. On Tuesday, Totals.of/1 turns only the new lines ann,450 and cy,75 into %{"ann" => 450, "cy" => 75}. Totals.combine/2 joins the two maps into %{"ann" => 1700, "bob" => 300, "cy" => 75}, the totals after Tuesday. The law is Totals.of(monday ++ tuesday) == Totals.combine(Totals.of(monday), Totals.of(tuesday)). The code does not read the payments of Monday again.](images/monoid-incremental.svg)

```elixir
iex> {:ok, monday} = Result.all(Enum.map(["ann,1250", "bob,300"], &Payment.parse/1))
iex> {:ok, tuesday} = Result.all(Enum.map(["ann,450", "cy,75"], &Payment.parse/1))
iex> totals = Totals.of(monday)
%{"ann" => 1250, "bob" => 300}
iex> Totals.combine(totals, Totals.of(tuesday))
%{"ann" => 1700, "bob" => 300, "cy" => 75}
iex> Totals.of(monday ++ tuesday)
%{"ann" => 1700, "bob" => 300, "cy" => 75}
```

The work for each day is the work for the payments of that day. The same method combines the totals of two servers, two files or two months.

This method works because `Totals.of/1` turns one monoid into another monoid. Lists with `++` and `[]` are a monoid, and `Totals.of/1` turns them into totals with `Totals.combine/2` and `%{}`:

- `Totals.of(a ++ b) == Totals.combine(Totals.of(a), Totals.of(b))`
- `Totals.of([]) == Totals.empty()`

Mathematics calls a function with these two properties a monoid homomorphism. A test of the example project checks both properties on random lists of payments. To keep a mean in the same way, keep the pair `{sum, count}`, not the mean. [Turn a Value Into a Monoid](#turn-a-value-into-a-monoid) shows why.

### Associative Is Not Commutative

The associative law is about the grouping, not the order. `<>` is associative, but `"ann" <> "bob"` and `"bob" <> "ann"` are different strings. A combine function that gives the same result in each order is commutative.

```elixir
iex> "ann" <> "bob" == "bob" <> "ann"
false
iex> Totals.combine(%{"ann" => 5}, %{"ann" => 3, "bob" => 2}) ==
...>   Totals.combine(%{"ann" => 3, "bob" => 2}, %{"ann" => 5})
true
```

`Task.async_stream/3` returns the results in the order of the input by default. With the option `ordered: false`, it returns each result when its task ends. Use `ordered: false` only when the combine function is also commutative. `Totals.combine/2` is commutative, because `+` is commutative. `<>` and `++` are not.

### Turn a Value Into a Monoid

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

The fix is to combine a value that is a monoid, and to compute the mean at the end. The pair `{sum, count}` is a monoid:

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

This is a general method for work that you want to split: map each value into a monoid, combine, and then compute the answer from the combined value. The same method works for a minimum with a maximum, a histogram, or a count with a set of distinct values.

### Not Every Reduce Is a Monoid

`Enum.reduce/3` accepts each function with two arguments. The laws apply only when the function is the combine function of a monoid. Two common cases are not:

- **Subtraction.** `-` takes two integers and returns an integer, but it is not associative:

  ```elixir
  iex> (10 - 4) - 3
  3
  iex> 10 - (4 - 3)
  9
  ```

- **Event replay.** [The Commanded tutorial](../commanded/index.md#5-the-aggregate-is-a-pure-core) rebuilds a book from its events with `Enum.reduce(events, %Book{}, &Book.apply(&2, &1))`. `Book.apply/2` takes a book and an event: the two arguments have different types. Therefore `Book.apply/2` is not a combine function, and the laws of this section do not let you split the replay into chunks. The replay must start at the first event, or at a snapshot, and go in order.

In other languages, the monoid is in the library functions that sum or merge:

```python
from collections import Counter

print(Counter({"ann": 1250}) + Counter({"ann": 450, "bob": 300}))
```

```text
Counter({'ann': 1700, 'bob': 300})
```

```csharp
var total = numbers.AsParallel().Aggregate(
    0,
    (sum, n) => sum + n,
    (left, right) => left + right,
    sum => sum);
```

The PLINQ overload of `Aggregate` takes four arguments: the start value, a function for one item, a function that combines two partitions, and a function for the final result. The result is correct only if the combine function is associative. The C# compiler does not check this law, and the Elixir compiler does not check it either.

## 5. Monads: Chain Steps That Can Fail

A step is a function that returns a container. In this section, the container is a result. `Payment` parses one line of text into a payment, in three steps:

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

### `map` Gives a Container Inside a Container

`Result.map/2` calls a function on the value of an ok result. If the function is a step, the step returns a result too. Then the value has two levels of results:

```elixir
iex> Result.map({:ok, "ann,1250"}, &Payment.parse/1)
{:ok, {:ok, %Payment{customer: "ann", cents: 1250}}}
iex> Result.bind({:ok, "ann,1250"}, &Payment.parse/1)
{:ok, %Payment{customer: "ann", cents: 1250}}
iex> Result.bind({:ok, "dan,500"}, &Payment.parse/1)
{:error, {:unknown_customer, "dan"}}
iex> Result.bind({:error, :no_file}, &Payment.parse/1)
{:error, :no_file}
```

`Result.bind/2` gives the value to the step and returns the result of the step. It does not add a second level. On an error, it returns the error and does not call the step. Lists have the same pair of functions: `Enum.map/2` with a function that returns a list gives a list of lists, and `Enum.flat_map/2` gives one list:

```elixir
iex> Enum.map(["ann,1250 bob,300", "cy,75"], &String.split/1)
[["ann,1250", "bob,300"], ["cy,75"]]
iex> Enum.flat_map(["ann,1250 bob,300", "cy,75"], &String.split/1)
["ann,1250", "bob,300", "cy,75"]
```

<!-- @w-nest -->

A monad is a container with two functions:

- a function that puts a value into the container: `Result.ok/1` for results, `&[&1]` for lists
- **bind**, which gives each value to a step and returns one container with no second level: `Result.bind/2` for results, `Enum.flat_map/2` for lists

### Two Levels: Values and Containers

The functions of this section move a value or a function between two levels. A value such as `1250` is on the lower level. A container such as `{:ok, 1250}` is on the upper level. F# for Fun and Profit calls the two levels the normal world and the elevated world.

![Two horizontal bands: containers, {:ok, a} or {:error, reason}, on top, and values, a, below. Four columns. Result.ok/1 puts a value into a container: 1250 below goes up to {:ok, 1250}. Its signature is a -> result(a). Result.map/2 lifts a function: below, &(&1 * 2) turns 1250 into 2500. A dashed arrow labelled lift goes up to the same function in the top band, where Result.map turns {:ok, 1250} into {:ok, 2500}. Its signature is (a -> b) -> (result(a) -> result(b)). Result.bind/2 lifts a function that crosses the levels: Payment.parse/1 goes from "ann,1250" below up to {:ok, %Payment{...}} above, and in the top band Result.bind(&Payment.parse/1) turns {:ok, "ann,1250"} into {:ok, %Payment{...}}. Its signature is (a -> result(b)) -> (result(a) -> result(b)). Result.all/1 swaps two containers: in the top band, the list of results [{:ok, 1}, {:ok, 2}] becomes the result of a list {:ok, [1, 2]}. Enum.map/2 and then Result.all/1 is traverse. Its signature is [result(a)] -> result([a]).](images/two-levels.svg)

| Function | It takes | It returns | Name in F# for Fun and Profit |
| --- | --- | --- | --- |
| `Result.ok/1` | a value | a container with the value | `return` |
| `Result.map/2` | a function from a value to a value | a function from a container to a container | `map` |
| `Result.bind/2` | a function from a value to a container | a function from a container to a container | `bind` |
| `Result.all/1` | a list of containers | a container with a list | `sequence` |

In Elixir, `Result.map/2` takes the container and the function in one call. Without the container, `&Result.map(&1, fun)` is the function on the upper level: it takes a container and returns a container. `Result.bind/2` works in the same way. The name of `Enum.map/2` with a step and then `Result.all/1` is traverse. `Payments.totals/2` in Section 6 uses it.

### `with` Is bind With Names

`Payment.parse/1` uses `with`. The example project has two other forms of the same function. The first form uses nested `case` expressions. The second form uses `Result.bind/2`:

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

All three forms do the same work. Each one gives the value of an ok result to the next step, and stops at the first error. A test of the example project checks that the three forms give the same result for each test line.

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

In `"dan,abc"`, the cents are bad too, but `Payment.cents/1` does not run. The customer step fails first, and the error goes to the end.

![Two examples of Payment.parse/1, each with an ok path on top and an error path below. The steps are Payment.split/1, Payment.customer/1 and Payment.cents/1, then the result. Example 1, the input "ann,1250": split returns {:ok, {"ann", "1250"}}, customer returns {:ok, "ann"}, cents returns {:ok, 1250}, and the result is {:ok, %Payment{customer: "ann", cents: 1250}}. No step returns an error. Example 2, the input "dan,500": split returns {:ok, {"dan", "500"}}, then customer returns {:error, {:unknown_customer, "dan"}}. The error goes down to the error path and along it to the result, {:error, {:unknown_customer, "dan"}}. Payment.cents/1 does not run. Each step returns {:ok, value} or {:error, reason}. bind gives the value to the next step. An error goes to the end, and no other step runs.](images/monad-two-paths.svg)

`bind_pipe/1` shows why `with` exists. The last step needs the customer and the cents, so each `Result.bind/2` must be inside the function of the step before it. `with` writes the same nested binds as a flat list, and gives each value a name for the steps after it.

<!-- @w-monad -->

### The Three Laws of a Monad

| Law | Equation for results | The change that the law allows |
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

The right identity law in a `with`: these two expressions give the same result for each line.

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

The associative law in a `with`: `grouped/1` moves the first two steps into `customer_and_amount/1`. The two functions give the same result as `Payment.parse/1` for each line:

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

### One Return Shape for Each Step

The laws need one container for all steps. `with` does not check this. A value that does not match a clause goes to the end, whatever its shape. `Integer.parse/1` returns `{integer, rest}` or `:error`, so a `with` over it can return three shapes:

```elixir
iex> with {cents, ""} <- Integer.parse("1250"), do: {:ok, cents}
{:ok, 1250}
iex> with {cents, ""} <- Integer.parse("12.50"), do: {:ok, cents}
{12, ".50"}
iex> with {cents, ""} <- Integer.parse("abc"), do: {:ok, cents}
:error
```

The caller of this code must handle `{:ok, 1250}`, `{12, ".50"}` and `:error`. `Payment.cents/1` converts the return value of `Integer.parse/1` in the step itself, so the step returns only `{:ok, cents}` or `{:error, {:bad_cents, text}}`. Convert each other shape in the step that makes it. Do not convert it in an `else` clause at the end of the `with`. An `else` clause must know the error shapes of all steps, so each change to a step also changes the `else` clause.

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

The list monad gives each combination of values. The result monad gives one value or the first error. The two monads do different work, but the three laws are the same, and the tests of the example project check both.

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

`PaymentForms.check/1` runs `Payment.split/1` first, because the other two steps need its fields. Then it runs the two independent steps and collects their results. Each error result holds a list of reasons, also for an error of the split, so the caller handles one shape:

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

IEx prints a list of two-element tuples with an atom first as a keyword list. `[unknown_customer: "dan", bad_cents: "abc"]` is the list `[{:unknown_customer, "dan"}, {:bad_cents, "abc"}]`. In the step widget of this section, select the form **check: all errors** and the line `"dan,abc"`, then compare it with the form **with**.

The reasons are a monoid: `++` joins two lists of reasons, and `[]` is the empty value. A function that runs independent steps and joins their errors is the `apply` of an applicative functor. This shape is between a functor and a monad:

- It does more than `map`, because it joins the results of more than one step.
- It does less than `bind`, because no step can use the value of another step.

F# for Fun and Profit shows this shape as validation functions that run in parallel. This tutorial does not cover the laws of an applicative functor.

## 6. All Three Shapes in One Function

`Payments.totals/2` reads lines of text and returns the totals of each customer. Each line of the function has one of the three shapes:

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

| Line | Shape | What the law lets you change |
| --- | --- | --- |
| `Enum.map(&Payment.parse/1)` | Functor on the list. Inside each element, `Payment.parse/1` is a chain of steps of the result monad. | Add a step before or after `Payment.parse/1` in the same map. The list keeps its length and order. |
| `Result.all/1` | Monad. With the `Enum.map/2` before it, this line is a traverse: a list of results becomes one result. | Use `Result.collect/1` to get all errors. `Result.all/1` returns the first error in the order of the lines. |
| `Result.map(&Totals.of(&1, chunk_size))` | Functor on the result. Inside it, `Totals.of/2` is the monoid of totals. | The chunk size. Each chunk size gives the same totals. |

<!-- @d-desk -->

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

`Result.all/1` stops at the first bad line. The caller sees one error, and the totals do not start. The lines are independent: no line needs the value of another line. Therefore `Result.collect/1` can report all bad lines, as Section 5 shows for the steps of one line:

```elixir
iex> results = Enum.map(["ann,1250", "dan,300", "ann,4.50"], &Payment.parse/1)
iex> Result.all(results)
{:error, {:unknown_customer, "dan"}}
iex> Result.collect(results)
{:error, [unknown_customer: "dan", bad_cents: "4.50"]}
```

A changeset of Ecto uses the same idea. Each validation function adds its errors to the changeset and does not stop the pipeline. Therefore the caller gets all errors of a form at one time. [The Ecto tutorial](../ecto/index.md#5-changesets-check-a-change-before-the-write) shows the changeset pipeline.

## 7. Where the Laws Do Not Help

### Side Effects

The laws are true for pure functions. A function can write a log line, send a message or write to a database. For such a function, the laws still give the same return value, but not always the same order of effects:

- **Functor.** Fusion changes the order of the calls. Section 3 shows it.
- **Monad.** When you move a group of steps of a `with` into a function, the steps keep their order. The order of the effects stays the same.
- **Monoid.** A split across processes runs the chunks at the same time. The order of the effects in different chunks is not fixed.

### Floats

Float addition is not associative:

```elixir
iex> (0.1 + 0.2) + 0.3
0.6000000000000001
iex> 0.1 + (0.2 + 0.3)
0.6
```

A sum of floats in chunks can give a different result for each chunk size. The difference is small, but a test that compares two sums with `==` fails. `Payment` keeps money as integer cents for this reason. Integer addition is associative.

### The Compiler Does Not Check the Laws

Elixir does not check that a function is associative, or that a map keeps the shape. The tests must check the laws. `test/laws_test.exs` in the example project checks each law on 200 random inputs. This helper checks the two laws of a monoid:

```elixir
defp assert_monoid(samples, combine, empty) do
  for [a, b, c] <- samples do
    assert combine.(combine.(a, b), c) == combine.(a, combine.(b, c))
    assert combine.(empty, a) == a
    assert combine.(a, empty) == a
  end
end
```

```elixir
test "Totals.combine/2 and Totals.empty/0 form a monoid" do
  assert_monoid(triples(&Samples.totals/0), &Totals.combine/2, Totals.empty())
end
```

A property-based test library, for example StreamData, generates the inputs and shrinks a failure to a small input. The example project generates its inputs with `:rand`, so it needs no dependency.

### No Abstraction for the Shapes

In Haskell, `Functor`, `Monoid` and `Monad` are type classes. One function, for example `fmap`, works for each functor, and the compiler finds the implementation from the type. Elixir has no such abstraction:

- A protocol of Elixir chooses the implementation from the type of one value at run time. A protocol can define `map` for lists and maps. It cannot give a result tuple its own implementation, because all tuples share one implementation of a protocol.
- The type system of Elixir 1.20 uses set-theoretic types: unions, intersections and negations of types. It checks the types of values, not the laws of functions.
- Libraries such as Witchcraft add type classes to Elixir. Few Elixir projects use them. Idiomatic Elixir code calls the concrete function: `Enum.map/2`, `Map.new/2`, `with`.

Therefore, in Elixir, you do not write the abstraction. You use the shapes to read the code, and you test the laws of the functions that you write.

### Other Pictures of the Same Shapes

[F# for Fun and Profit](https://fsharpforfunandprofit.com/) by Scott Wlaschin explains the same shapes in F#, with other pictures:

- [Monoids without tears](https://fsharpforfunandprofit.com/posts/monoids-without-tears/) starts from integer addition and states three rules: closure, associativity and identity. It gives the benefits of each rule. Closure turns an operation on two values into an operation on a list. Associativity gives divide and conquer, parallel work and incremental work. Identity gives an answer for empty input.
- [Railway Oriented Programming](https://fsharpforfunandprofit.com/rop/) draws each function that can fail with two output tracks: success and failure. `bind` and `map` let each function fit into a pipeline with two tracks.
- [Map and Bind and Apply, Oh my!](https://fsharpforfunandprofit.com/posts/elevated-world/) draws the normal world and the elevated world of the two-level picture in Section 5. It also explains `apply`, `traverse` and `sequence`.

## 8. Quick Reference

| Shape | The question | Elixir | Laws | What the laws let you change | Trap |
| --- | --- | --- | --- | --- | --- |
| Composition | Does the value go through a sequence of functions? | `\|>`, `Function.identity/1` | identity, associativity | extract any group of steps into a function | none for pure functions |
| Functor | Does each value change, and the container stay? | `Enum.map/2`, `Map.new/2`, `Stream.map/2`, `Result.map/2` | identity, composition | join two maps into one, or split one map into two | `Enum.map/2` on a map returns a list. Fusion changes the order of effects. |
| Monoid | Do many values become one value of the same type? | `Enum.reduce/3` with an empty value, `Enum.sum/1`, `Map.merge/2`, `++`, `<>` | associativity, empty value | split the values into chunks and combine in processes. Add new values to an old result. Empty input returns the empty value. | `-`, the mean, and floats are not associative. `ordered: false` needs a commutative combine function. |
| Monad | Does each step return a container, and the next step need its value? | `with`, `Result.bind/2`, `Enum.flat_map/2`, `for` | left identity, right identity, associativity | move a group of steps into a function. Remove a last clause that only wraps the value. | A step that returns another shape, for example `:error` or `{12, ".50"}` |
| Applicative | Do the steps not need the values of each other? | `Result.collect/1`, an Ecto changeset | the applicative laws, which this tutorial does not cover | run all steps and return all errors | A step that needs the value of another step needs bind |
