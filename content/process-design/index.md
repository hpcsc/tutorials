---
title: "When to Use a Process in Elixir, and When a Module Is Enough"
linkTitle: Process design
deck: "Queues, Shared Tables, One Process for Each Key, and Backpressure"
topics: [Elixir, OTP, Concurrency]
series: [Elixir from another language]
weight: 7
---
# When to Use a Process in Elixir, and When a Module Is Enough: Queues, Shared Tables, One Process for Each Key, and Backpressure

In C#, a class gives the code its structure. In Elixir, a module does that, and a process is a different thing: a unit of run time. A process gives work at the same time as other work, a failure that stays inside it, and state with its own lifetime. It also handles one message at a time. Each process in the path of a request is a queue with one worker.

This tutorial shows how to decide when code needs a process, and what to use when it does not. It measures five designs of one service on the same load. The designs are one server for all users, two forms of one process for each user, eight partitions and an ETS table.

<!--more-->

Read the [Elixir tutorial](../elixir/index.md) first. Its sections on [processes and messages](../elixir/index.md#10-processes-and-messages) and on [GenServer, Supervisor and Application](../elixir/index.md#11-otp-genserver-supervisor-and-application) explain how these tools work. This tutorial explains when to use each of them.

The example project is in the `example/` folder beside the Markdown file of this tutorial. It is a small service with the name `Exchange`. The service converts an amount of money from one currency to another, and it limits the number of conversions of each user. Each Elixir code block comes from that project, or ran in IEx with the output shown. `mix test` in the project runs each IEx block of this file as a doctest, and checks each claim of the text.

```console
cd example
mix test
```

| Software | Version |
| --- | --- |
| Elixir | 1.20.4 |
| Erlang/OTP | 29 |

The times in this tutorial come from runs on one laptop, an Apple M6 with 12 schedulers. On another computer the times are different. The tests of the example check the rules that the times follow, not the times. `mix run tools/measure.exs` runs all measurements again.

## Contents

1. [Five Ideas That Change How You Design With Processes](#1-five-ideas-that-change-how-you-design-with-processes)
2. [Ask Why the Code Needs a Process](#2-ask-why-the-code-needs-a-process)
3. [A Process for Each Object Costs Time and Memory](#3-a-process-for-each-object-costs-time-and-memory)
4. [One Server Makes All Callers Wait in One Queue](#4-one-server-makes-all-callers-wait-in-one-queue)
5. [Slow Work Inside a Server Blocks Each Caller](#5-slow-work-inside-a-server-blocks-each-caller)
6. [Shared Data Without a Process in the Path](#6-shared-data-without-a-process-in-the-path)
7. [One Process for Each Key](#7-one-process-for-each-key)
8. [Split One Busy Server Into Partitions](#8-split-one-busy-server-into-partitions)
9. [Backpressure: Make the Sender Wait](#9-backpressure-make-the-sender-wait)
10. [The Supervision Tree Is Part of the Design](#10-the-supervision-tree-is-part-of-the-design)
11. [Tests for Code With Processes](#11-tests-for-code-with-processes)
12. [Traps for Each Background](#12-traps-for-each-background)
13. [Quick Reference](#13-quick-reference)
14. [Next Steps](#14-next-steps)

## 1. Five Ideas That Change How You Design With Processes

1. **A process is a unit of run time, not a unit of code.** Modules and functions give the code its structure. A process gives concurrency, a failure that stays inside it, and state with a lifetime of its own. Code that needs none of these needs no process.
2. **A process handles one message at a time.** Each process in the path of a request is a queue with one worker. When many callers use one process, each caller waits for the callers before it.
3. **Data that many processes read does not go behind one process.** An ETS table, `:persistent_term` and `:atomics` let each caller read and change the data in its own process, with no message.
4. **One process for each key keeps the keys apart.** `Registry` and `DynamicSupervisor` give each user, each game or each page its own process, its own queue and its own failure.
5. **The supervision tree is part of the design.** The order of the children, the strategy of each supervisor and the place of each state decide what a crash removes and what stays.

This table gives the Elixir tool for each need that you know. It compares concepts. It is not code from the example.

| Need | C# | Go | Python | Elixir |
| --- | --- | --- | --- | --- |
| State that many threads change | a class with `lock` | a struct with a `sync.Mutex` | an object with a `threading.Lock` | a GenServer, or ETS with atomic operations |
| A cache that many threads read | `ConcurrentDictionary`, `IMemoryCache` | `sync.Map` | a `dict` | an ETS table with `read_concurrency`, `:persistent_term` |
| A counter | `Interlocked.Increment` | `atomic.Int64` | a value behind a lock | `:atomics`, `:counters`, `:ets.update_counter/4` |
| A job that runs on a timer | `BackgroundService` and `PeriodicTimer` | a goroutine with a `time.Ticker` | a thread or an `asyncio` task | a GenServer with `Process.send_after/3` |
| One worker for each key | an actor, such as an Orleans grain | a goroutine and a channel for each key | no common pattern | a process for each key, with `Registry` |
| A limit on the work in flight | `SemaphoreSlim`, a bounded `Channel<T>` | a buffered channel | `asyncio.Semaphore` | `GenServer.call/3`, `Task.async_stream/3` with `max_concurrency` |

The model at the top of the page, **Callers and the processes in their path**, shows the five designs of `Exchange` under the same load. Sections 4 to 8 explain each design. You can use the model now, or after Section 4.

## 2. Ask Why the Code Needs a Process

### The Five Questions

Before you start a process, find the row of this table that applies. If no row applies, write a module of functions.

| Question | If the answer is yes | In `Exchange` |
| --- | --- | --- |
| Must work run at the same time as other work? | a process for each unit of work, usually a `Task` | `RateSource.fetch_all/0` fetches four rates at the same time |
| Must state stay between calls, with a lifetime of its own? | a process that holds the state, or a table that a process owns | the rates in the table of `RateTable` |
| Must a failure stay inside one part? | a process for that part, under a supervisor | one process for each user in `UserLimit` |
| Must something happen at a time, with no caller? | a process with a timer | `RateTable` fetches the rates again each minute |
| Must one owner control a resource? | one process that owns it | `LimitTable` owns an ETS table. A socket, a file and a port also have one owner |

![A decision diagram with five questions. Each question has a yes path to a tool and a no path to the next question. Work at the same time: a Task, or a process for each unit of work. State with its own lifetime: a GenServer that holds it, or an ETS table that a process owns. A failure that must stay inside one part: a process under a supervisor. Something that must happen at a time with no caller: a process with a timer. One owner of a resource: one process that owns it. If all five answers are no, the result is a module of functions that run in the process of the caller. Below, a note: most code of an application is in such modules, for example Exchange.Limit and Exchange.Money.](images/five-questions.svg)

Most code of an Elixir application is in modules of functions: the rules, the parse of the input, the calculations. These functions run in the process of the caller. A web request in Phoenix already runs in [its own process](../phoenix/index.md#one-process-for-each-connection). The code of a request needs no extra process to run at the same time as other requests.

### The Rules Are Functions

`Exchange.Limit` holds the rule of the limit. A user can do `max` conversions in each window of `window_ms` milliseconds:

```elixir
defmodule Exchange.Limit do
  @enforce_keys [:max, :window_ms]
  defstruct [:max, :window_ms, window: nil, count: 0]

  def new(max, window_ms), do: %__MODULE__{max: max, window_ms: window_ms}

  def check(%__MODULE__{} = limit, now_ms) do
    window = div(now_ms, limit.window_ms)
    count = if window == limit.window, do: limit.count, else: 0

    if count < limit.max do
      {:ok, %{limit | window: window, count: count + 1}}
    else
      {:error, :limit_reached}
    end
  end
end
```

```elixir
iex> limit = Exchange.Limit.new(2, 60_000)
iex> {:ok, limit} = Exchange.Limit.check(limit, 1_000)
iex> {:ok, limit} = Exchange.Limit.check(limit, 2_000)
iex> Exchange.Limit.check(limit, 3_000)
{:error, :limit_reached}
iex> {:ok, limit} = Exchange.Limit.check(limit, 61_000)
iex> limit.count
1
```

The module has no process and no clock. The caller gives the time, so a test needs no wait. Each design in this tutorial uses `Exchange.Limit`. The designs differ only in where the state of each user lives, and which process runs the code.

### The Processes of the Example

`Exchange.convert/3` is the function that a web request calls:

```elixir
defmodule Exchange do
  alias Exchange.{LimitTable, Money, RateTable}

  def convert(user, pair, cents) do
    with :ok <- LimitTable.check(user),
         {:ok, rate} <- RateTable.fetch(pair) do
      {:ok, Money.convert(cents, rate)}
    end
  end
end
```

```elixir
iex> Exchange.convert("ann", {"EUR", "USD"}, 10_000)
{:ok, 10850}
iex> Exchange.convert("ann", {"USD", "JPY"}, 2_500)
{:ok, 375575}
iex> Exchange.convert("ann", {"EUR", "XXX"}, 10_000)
{:error, :unknown_pair}
```

A rate is an integer in units of 1/10,000, so `10_850` is 1.085 and the code needs no floats. The call to `Exchange.convert/3` runs in the process of the caller, and it sends no message. `LimitTable.check/1` adds one to a counter in an ETS table, and `RateTable.fetch/1` reads another ETS table. The processes `LimitTable` and `RateTable` exist for two rows of the table above: each one owns a table, and each one runs a timer. Section 6 shows both modules.

The example also has the other designs of the limit, so the model at the top can compare them on the same load.

## 3. A Process for Each Object Costs Time and Memory

### A Class Becomes a Process

A developer from C# often makes a GenServer from each class. An offer is an amount, a rate and the time when the offer expires. In C#, it is a class with methods. This is the same design in Elixir:

```elixir
defmodule Exchange.OfferServer do
  use GenServer

  alias Exchange.Offer

  def start_link(offer), do: GenServer.start_link(__MODULE__, offer)

  def total(pid), do: GenServer.call(pid, :total)

  def expired?(pid, now_ms), do: GenServer.call(pid, {:expired?, now_ms})

  @impl true
  def init(offer), do: {:ok, offer}

  @impl true
  def handle_call(:total, _from, offer), do: {:reply, Offer.total(offer), offer}

  def handle_call({:expired?, now_ms}, _from, offer),
    do: {:reply, Offer.expired?(offer, now_ms), offer}
end
```

The data and the functions need no process. A struct and a module do the same work:

```elixir
defmodule Exchange.Offer do
  alias Exchange.Money

  @enforce_keys [:pair, :cents, :rate, :expires_at]
  defstruct @enforce_keys

  def new(pair, cents, rate, now_ms) do
    %__MODULE__{pair: pair, cents: cents, rate: rate, expires_at: now_ms + 30_000}
  end

  def total(%__MODULE__{} = offer), do: Money.convert(offer.cents, offer.rate)

  def expired?(%__MODULE__{} = offer, now_ms), do: now_ms >= offer.expires_at
end
```

```elixir
iex> offer = Exchange.Offer.new({"EUR", "USD"}, 10_000, 10_850, 0)
iex> Exchange.Offer.total(offer)
10850
iex> {:ok, server} = Exchange.OfferServer.start_link(offer)
iex> Exchange.OfferServer.total(server)
10850
```

### What the Process Costs

The process gives the same answer, at a cost:

- **Time.** Each `OfferServer.total/1` is a `GenServer.call/3`: two messages, a monitor, and a switch to another process and back. The example measured about 650 ns for each call, against about 6 ns for `Offer.total/1`. That is more than 100 times slower.
- **Copies.** A message copies its data into the heap of the receiver ([part 1](../elixir/index.md#a-message-is-a-copy)). A call that returns a list of 10,000 integers took about 34 µs. A function call returns the same list with no copy.
- **Memory.** An idle `OfferServer` uses 2,760 bytes, and the data of the offer is a small part of this. A million offers in processes use about 2.8 GB.
- **A lifetime to manage.** A process that nobody stops stays in memory until the node stops. Each process needs a supervisor, a name or a pid that someone keeps, and code that stops it.

<!-- @w-cost -->

```elixir
iex> offer = Exchange.Offer.new({"EUR", "USD"}, 10_000, 10_850, 0)
iex> {:ok, server} = Exchange.OfferServer.start_link(offer)
iex> Process.info(server, :memory)
{:memory, 2760}
```

### The Data Goes Away With the Process

The state of a process lives only as long as the process. A crash, a deploy and a restart of the node remove it. A supervisor starts a new process with the first state, not with the last state ([part 1](../elixir/index.md#supervisor)). For an offer that a user accepts, the database is the place of the data. A process can hold a copy for speed, or a state that is useful only for a short time.

Use a struct and a module for each concept of your domain. Start a process only for a row of the table in Section 2.

## 4. One Server Makes All Callers Wait in One Queue

### One Server for All Users

The first design of the limit keeps the `Exchange.Limit` of each user in the state of one GenServer:

```elixir
defmodule Exchange.LimitServer do
  use GenServer

  alias Exchange.{Limit, Plans}

  @window_ms 60_000

  def start_link(opts), do: GenServer.start_link(__MODULE__, :ok, Keyword.take(opts, [:name]))

  def check(server \\ __MODULE__, user), do: GenServer.call(server, {:check, user})

  @impl true
  def init(:ok), do: {:ok, %{}}

  @impl true
  def handle_call({:check, user}, _from, limits) do
    limit = Map.get_lazy(limits, user, fn -> Limit.new(Plans.limit(user), @window_ms) end)

    case Limit.check(limit, System.system_time(:millisecond)) do
      {:ok, limit} -> {:reply, :ok, Map.put(limits, user, limit)}
      {:error, reason} -> {:reply, {:error, reason}, limits}
    end
  end
end
```

The first request of each user reads the plan of the user, which gives the maximum. In a real service, this read goes to the database. The example uses `Process.sleep/1` in its place, so each run does the same work:

```elixir
defmodule Exchange.Plans do
  def limit(user) do
    Process.sleep(Application.get_env(:exchange, :plan_read_ms, 5))
    if String.starts_with?(user, "pro-"), do: 1_000, else: 100
  end
end
```

The read runs inside `handle_call/3`, in the process of the server. While the server reads, it handles no other message.

### The Wait Grows With Each Caller

`Exchange.Load.run/3` in the example starts a number of caller processes. Each caller is a new user, and all callers send at the same moment. This is the load after a deploy, when no user has a state yet. The callers measured these waits for one server and a read of 20 ms:

| Callers | First reply | Last reply | Callers that exited | The server finished at |
| --- | --- | --- | --- | --- |
| 10 | 20.6 ms | 209.4 ms | 0 | 209.4 ms |
| 100 | 21.4 ms | 2,101.2 ms | 0 | 2,101.3 ms |
| 500 | 23.6 ms | 4,994.6 ms | 265 | 10,593.8 ms |

![Many callers on the left send a call to one server at the same moment. The messages wait in the mailbox of Exchange.LimitServer, which handles one message at a time. Each read of a plan takes the time W. The caller in position k waits about k times W: the first caller waits W, the second 2 W, the hundredth 100 W. A line at 5,000 ms marks the default timeout of GenServer.call/3. The callers after that line exit with a timeout, but their messages stay in the mailbox, and the server still reads their plans. The server finishes the last read at about the number of callers times W.](images/one-server-queue.svg)

The server handles one call, then the next. The caller in position *k* waits for *k* reads, so the last caller of 100 waits 100 reads: about 2.1 s. `Process.sleep(20)` waits at least 20 ms, and on this laptop about 21 ms, so the waits are a little longer than *k* × 20 ms.

<details class="deep">
<summary><strong>Deep dive: how the example measures a design.</strong> The callers, the sampler of the queues, and the time when the work ends.</summary>

### How Exchange.Load Measures a Design

`Exchange.Load.run/3` takes a design, a number of callers and the time of one read. It does these steps:

1. It sets the time of the read in the application environment. It makes a new name of a user for each caller, so each request is the first request of its user.
2. It spawns the callers. Each caller waits for the message `{:go, start}`, so all callers send at the same moment. The run measured the last send at most 0.6 ms after the first.
3. Each caller calls the design and records the time of the reply. A caller that exits after 5,000 ms records `:timeout`:

```elixir
defp call(design, user) do
  check(design, user)
  :ok
catch
  :exit, {:timeout, _call} -> :timeout
end
```

4. A sampler process reads the length of the queue of each process in the path, about every 2 ms:

```elixir
defp sample(pids, parent, samples) do
  receive do
    {:stop, ^parent} -> send(parent, {:samples, self(), Enum.reverse(samples)})
  after
    1 ->
      lengths = Enum.map(pids, &queue_length/1)
      sample(pids, parent, [{now_us(), lengths} | samples])
  end
end
```

5. After the last caller, it calls `:sys.get_state/2` on each process in the path. That call waits for each earlier message. It returns when the work of all callers is done, also the work of the callers that exited. This time is "the server finished at" in the tables.

`receive ... after 1` waits at least 1 ms, so the sampler reads each queue about every 2 ms. A queue that grows and shrinks again in less time can be longer than the largest value that the sampler saw.

</details>

### A Caller Exits After 5,000 ms, and the Server Continues

`GenServer.call/3` waits 5,000 ms by default. Then the caller exits with the reason `{:timeout, {GenServer, :call, ...}}`. With 500 callers and a read of 20 ms, 235 callers got a reply, and 265 callers exited after 5,000 ms.

The server does not know that a caller exited. The messages of the 265 callers stay in its mailbox, and the server reads each of their plans. It finished the last read at 10.6 s, more than 5 s after the last caller exited. The work for a caller that exited is lost, and the server is busy with it while new callers wait. The [deep dive on the messages of a call](../elixir/index.md#the-messages-of-genservercall3) in part 1 shows how the caller drops a reply that comes too late.

With a read of 40 ms, 121 callers of 500 got a reply, and the server worked until 20.5 s.

<!-- @d-queue -->

### See the Queue

`Process.info(pid, :message_queue_len)` gives the number of messages in the mailbox of a process. After `:sys.suspend/1`, a GenServer reads no message until `:sys.resume/1`, so this example can fill the mailbox in a known way:

```elixir
iex> {:ok, log} = Exchange.AuditLog.start_link(write_ms: 1)
iex> :sys.suspend(log)
iex> for entry <- 1..10, do: Exchange.AuditLog.add(log, entry)
iex> Process.info(log, :message_queue_len)
{:message_queue_len, 10}
iex> :sys.resume(log)
iex> Exchange.AuditLog.count(log)
10
```

In production, a mailbox that grows is the first sign of this problem. The [next part of this series](../inspect-running-system/index.md#6-find-the-process-that-uses-the-most) shows how to find such a process in production.

### What to Do Instead

A server for all callers is correct when all calls must run one after the other, for example to give out numbers in order. Otherwise, these options remove the queue:

1. Move the slow work out of the server (Section 5).
2. Put the data in a table that each caller reads and changes itself (Section 6).
3. Give each key its own process (Section 7), or split the keys over a few processes (Section 8).
4. If the server must stay, set a timeout that fits the work, and decide what a timeout means for the caller.

## 5. Slow Work Inside a Server Blocks Each Caller

### A Fetch Inside handle_call/3

A cache in a GenServer is a common first design. `Exchange.BlockingRateServer` keeps the rates that it fetched. On a miss, it fetches the rate from the outside service in `handle_call/3`:

```elixir
@impl true
def handle_call({:fetch, pair}, _from, rates) do
  case Map.fetch(rates, pair) do
    {:ok, rate} ->
      {:reply, {:ok, rate}, rates}

    :error ->
      case RateSource.fetch(pair) do
        {:ok, rate} -> {:reply, {:ok, rate}, Map.put(rates, pair, rate)}
        :error -> {:reply, {:error, :unknown_pair}, rates}
      end
  end
end
```

The fetch of one pair blocks the server. A caller that asks for a pair in the cache waits for the fetch of a different pair. A test in the example makes each fetch take 100 ms. During the fetch of `{"GBP", "USD"}`, a call for `{"EUR", "USD"}`, which is in the cache, waited for the rest of the fetch: more than 80 ms.

### Reply Later From a Task

`Exchange.RateServer` starts the fetch in a task, and returns `{:noreply, rates}` at once. The task sends the reply with `GenServer.reply/2`, and then sends the rate to the server for the cache:

```elixir
@impl true
def handle_call({:fetch, pair}, from, rates) do
  case Map.fetch(rates, pair) do
    {:ok, rate} ->
      {:reply, {:ok, rate}, rates}

    :error ->
      server = self()

      Task.Supervisor.start_child(Exchange.TaskSupervisor, fn ->
        result = RateSource.fetch(pair)
        GenServer.reply(from, reply(result))
        send(server, {:fetched, pair, result})
      end)

      {:noreply, rates}
  end
end

@impl true
def handle_info({:fetched, pair, {:ok, rate}}, rates),
  do: {:noreply, Map.put(rates, pair, rate)}

def handle_info({:fetched, _pair, :error}, rates), do: {:noreply, rates}
```

![A sequence diagram with four columns: caller A, Exchange.RateServer, a task, and caller B. Caller A calls fetch for GBP to USD, which is not in the cache. The server starts a task under Exchange.TaskSupervisor and returns noreply, so it is free again. The task calls RateSource.fetch, which takes 100 ms. During that time, caller B calls fetch for EUR to USD. The server finds it in the cache and replies at once. After 100 ms, the task calls GenServer.reply with the from of caller A, so caller A gets its rate, and the task sends the message fetched to the server, which puts the rate into the cache.](images/reply-later.svg)

- `from` identifies the caller and the call. Any process can reply with it.
- Caller A still waits for its own rate. Only the server is free.
- In the same test, the call for the pair in the cache returned in less than 10 ms.
- The task runs under `Exchange.TaskSupervisor`, so it stops when the application stops. If the task crashes, no reply comes, and caller A exits after its timeout.
- Two callers that miss the same pair start two fetches. Exercise 1 at the end fixes this.

### Slow Work in init/1 Blocks the Supervisor

A supervisor calls `start_link`, and `start_link` waits until `init/1` returns. Slow work in `init/1` therefore blocks the supervisor. Two designs of the example give each user a process. `Exchange.SlowStartUserLimit` reads the plan in `init/1`:

```elixir
@impl true
def init(user), do: {:ok, Limit.new(Plans.limit(user), @window_ms), @idle_ms}
```

`Exchange.UserLimit` returns from `init/1` at once, and reads the plan in `handle_continue/2`:

```elixir
@impl true
def init(user), do: {:ok, user, {:continue, :read_plan}}

@impl true
def handle_continue(:read_plan, user) do
  {:noreply, Limit.new(Plans.limit(user), @window_ms), @idle_ms}
end
```

The process runs `handle_continue/2` before it reads its mailbox. A call that arrives during the read waits in the mailbox of the user process, so the caller still gets a correct answer.

Both designs start each process with `DynamicSupervisor.start_child/2`. A `DynamicSupervisor` is one process, so it starts one child at a time. `start_child/2` also waits with the timeout `:infinity`. These are the waits of 500 new users, with a read of 40 ms:

| Design | Last reply | Callers that exited | Largest queue of `Exchange.UserSupervisor` |
| --- | --- | --- | --- |
| `SlowStartUserLimit`, read in `init/1` | 21,171.0 ms | 0 | 499 |
| `UserLimit`, read in `handle_continue/2` | 45.4 ms | 0 | 381 |

With the read in `init/1`, the supervisor waited for 500 reads, one after the other. No caller exited, because `start_child/2` has no timeout, but the last caller waited 21 s. With `handle_continue/2`, the supervisor only started processes, and the 500 reads ran at the same time in 500 processes.

The same rule applies when the application starts. The supervisor starts its children one after the other, so a slow `init/1` delays each child after it. Section 10 shows when this delay is what you want.

<!-- @d-start -->

### Two Servers That Call Each Other

A GenServer that calls itself does not wait. `GenServer.call/3` sees that the pid is its own, and exits at once with the reason `{:calling_self, ...}`. The server then crashes, because the exit happens inside its callback.

Two servers that call each other wait. A test in the example has two servers, `Pricing` and `Fees`. `Pricing` calls `Fees` inside `handle_call/3`, and `Fees` calls `Pricing` back:

```elixir
def handle_call(:price, _from, state),
  do: {:reply, GenServer.call(Fees, :fee, 200) + 100, state}
```

```elixir
def handle_call(:fee, _from, state),
  do: {:reply, GenServer.call(Pricing, :base, 200) - 95, state}
```

`Pricing` waits for `Fees`, and `Fees` waits for `Pricing`, which is busy with the first call. Neither server can continue. After the timeout, the calls exit, both servers crash, and the first caller exits with a reason that contains `:timeout`. The test uses a timeout of 200 ms. With the default timeout, the same chain takes 5 s. To remove the cycle, keep the calls in one direction, or reply later from a task.

## 6. Shared Data Without a Process in the Path

### An ETS Table That Each Caller Reads

ETS (Erlang Term Storage) is an in-memory table of tuples in the BEAM. Many processes can read and write one table, and no message goes to the owner. `Exchange.RateTable` owns the table of rates:

```elixir
defmodule Exchange.RateTable do
  use GenServer

  alias Exchange.RateSource

  @table __MODULE__
  @refresh_ms :timer.minutes(1)

  def start_link(opts), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)

  def fetch(pair) do
    case :ets.lookup(@table, pair) do
      [{^pair, rate}] -> {:ok, rate}
      [] -> {:error, :unknown_pair}
    end
  end

  @impl true
  def init(_opts) do
    :ets.new(@table, [:named_table, :protected, read_concurrency: true])
    refresh()
    {:ok, nil}
  end

  @impl true
  def handle_info(:refresh, state) do
    refresh()
    {:noreply, state}
  end

  defp refresh do
    :ets.insert(@table, RateSource.fetch_all())
    Process.send_after(self(), :refresh, @refresh_ms)
  end
end
```

- `fetch/1` runs in the process of the caller. It reads the table directly. The process `RateTable` gets no message for a read.
- The fetch from the outside service runs in the process `RateTable`. It blocks no reader, because no reader waits for that process.
- `:protected` lets only the owner write, and each process read. `:public` lets each process write. `:private` lets only the owner read and write.
- The Erlang documentation says that `read_concurrency: true` makes reads at the same time faster, and a change from reads to a write slower. `write_concurrency: true` lets writes to different keys run at the same time.
- A lookup copies the tuple from the table into the heap of the caller. A read of a large value costs a copy, the same as a message.

### The Table Goes Away With Its Owner

A table belongs to the process that made it. When that process stops, the BEAM deletes the table:

```elixir
iex> {pid, ref} = spawn_monitor(fn -> :ets.new(:short_lived, [:named_table, :public]) end)
iex> receive do
...>   {:DOWN, ^ref, :process, ^pid, :normal} -> :ets.whereis(:short_lived)
...> end
:undefined
```

Therefore a table needs an owner process that lives as long as the table must live, usually a GenServer under a supervisor. The owner also does the work that belongs to the table: `RateTable` fetches the rates each minute, and `LimitTable` deletes old counters each minute. This is the row "one owner of a resource" in the table of Section 2.

### Check, Then Act Is a Race

A change of one object in an ETS table is atomic. A sequence of two functions is not. This version of a counter reads the count, and then writes the count plus one:

```elixir
def increment(:lookup_insert, table, user) do
  [{^user, count}] = :ets.lookup(table, user)
  :ets.insert(table, {user, count + 1})
end
```

Two processes can both read 4, and both write 5. One increment is lost. In the example, 12 processes each did 10,000 increments on one key. The table counted 24,985 of 120,000. `:ets.update_counter/4` does the read, the add and the write as one atomic step, and it counted 120,000:

```elixir
def increment(:update_counter, table, user), do: :ets.update_counter(table, user, 1)
```

<!-- @w-race -->

`LimitTable.check/1` uses `:ets.update_counter/4` with a default tuple, so the first request of a window also needs no check:

```elixir
def check(user) do
  window = div(System.system_time(:millisecond), @window_ms)
  count = :ets.update_counter(@table, {user, window}, 1, {{user, window}, 0})
  if count <= max_of(user), do: :ok, else: {:error, :limit_reached}
end

defp max_of(user) do
  case :ets.lookup(@table, {:plan, user}) do
    [{_key, max}] ->
      max

    [] ->
      max = Plans.limit(user)
      :ets.insert(@table, {{:plan, user}, max})
      max
  end
end
```

`max_of/1` is a check, then an act. Two first requests of one user can both miss the plan, and both read it. Both reads give the same value, so the race costs one more read and gives no wrong answer. If two writers can write different values, use `:ets.insert_new/2`, which writes only when the key is not in the table:

```elixir
iex> table = :ets.new(:counts, [:public])
iex> :ets.update_counter(table, "ann", 1, {"ann", 0})
1
iex> :ets.update_counter(table, "ann", 1, {"ann", 0})
2
iex> :ets.insert_new(table, {"bob", 0})
true
iex> :ets.insert_new(table, {"bob", 99})
false
iex> :ets.lookup(table, "bob")
[{"bob", 0}]
```

For a change that needs more than one atomic function, send all changes to one process that owns the data. That process makes the changes one after the other, which is the reason to use a GenServer.

### :persistent_term for Data That Almost Never Changes

`:persistent_term` is a global store of terms for each node. A read copies nothing. A test in the example reads one term two times and gets the same term in memory. Two ETS lookups give two copies. In the example, a read took about 16 ns, against about 35 ns for an ETS lookup.

An update is expensive. The BEAM must find each process that holds the old term, and give that process its own copy. With 1,000 processes that held a list of 1,000 integers, one update added about 20 MB to the memory of the processes.

<details class="deep">
<summary><strong>Deep dive: what an update of a persistent term costs.</strong> The time of the put, and the copy in each process that holds the old term.</summary>

### What an Update of a Persistent Term Costs

`Exchange.Shared.persistent_term_update/2` started 1,000 processes. Each process read a list of 1,000 integers with `:persistent_term.get/1`, and kept it. Then the function replaced the term:

- `:persistent_term.put/2` returned in 6 µs. The caller of the update does not wait for the copies.
- After that, the heap of each process grew from 233 words to 2,819 words, because the old list became part of the heap.
- The memory of all processes grew by about 20 MB.

Before the update, the list used no word of the heap of a process, because a read copies nothing. The update moves the cost from each read to one moment, and to each process that holds the term.

</details>

Use `:persistent_term` for data that you write when the application starts and almost never change, such as the configuration or compiled rules. Do not use it for data that changes while the application runs.

### :atomics and :counters

`:atomics` is an array of 64-bit integers that each process can read and change with atomic operations. A call of `:atomics.add_get/3` took about 6 ns. `:counters` is the same idea, with an option for counters that many processes change at the same time, for metrics. Both hold only integers, and you find a value by its index, not by a key.

### The Tools Compared

| Tool | Where the code of a read runs | A read in the example | Reads at the same time | An atomic read, change and write | The data goes away when |
| --- | --- | --- | --- | --- | --- |
| Function and struct | the caller | about 6 ns | yes: each caller has its own copy | not shared | the caller drops it |
| `GenServer` | the server, one message at a time | about 650 ns | no | yes: each callback | the server stops |
| `Agent` | the agent, one message at a time | about 720 ns | no | `Agent.get_and_update/3` | the agent stops |
| ETS | the caller | about 35 ns | yes | `:ets.update_counter/4`, `:ets.insert_new/2` | the owner stops |
| `:persistent_term` | the caller | about 16 ns | yes | no: each update is expensive | the node stops, or `:persistent_term.erase/1` |
| `:atomics`, `:counters` | the caller | about 6 ns | yes | `:atomics.add_get/3`, `:atomics.compare_exchange/4` | no process holds a reference |

An `Agent` is a GenServer with a general API. It has the same queue, so it is not a faster way to share data.

## 7. One Process for Each Key

### UserLimit

`Exchange.UserLimit` gives each user a process. The process holds the `Exchange.Limit` of that user:

```elixir
defmodule Exchange.UserLimit do
  use GenServer, restart: :transient

  alias Exchange.{Limit, Plans}

  @window_ms 60_000
  @idle_ms :timer.minutes(10)

  def start_link(user), do: GenServer.start_link(__MODULE__, user, name: via(user))

  def check(user), do: user |> whereis_or_start() |> GenServer.call(:check)

  defp via(user), do: {:via, Registry, {Exchange.UserRegistry, user}}

  defp whereis_or_start(user) do
    case Registry.lookup(Exchange.UserRegistry, user) do
      [{pid, _value}] -> pid
      [] -> start(user)
    end
  end

  defp start(user) do
    case DynamicSupervisor.start_child(Exchange.UserSupervisor, {__MODULE__, user}) do
      {:ok, pid} -> pid
      {:error, {:already_started, pid}} -> pid
    end
  end

  @impl true
  def init(user), do: {:ok, user, {:continue, :read_plan}}

  @impl true
  def handle_continue(:read_plan, user) do
    {:noreply, Limit.new(Plans.limit(user), @window_ms), @idle_ms}
  end

  @impl true
  def handle_call(:check, _from, limit) do
    case Limit.check(limit, System.system_time(:millisecond)) do
      {:ok, limit} -> {:reply, :ok, limit, @idle_ms}
      {:error, reason} -> {:reply, {:error, reason}, limit, @idle_ms}
    end
  end

  @impl true
  def handle_info(:timeout, limit), do: {:stop, :normal, limit}
end
```

| Part | What it does |
| --- | --- |
| `{:via, Registry, {Exchange.UserRegistry, user}}` | A name with any key. `GenServer.start_link/3` registers the process under the user, and `GenServer.call/3` can use the same tuple |
| `Registry.lookup/2` | Finds the pid for a key in an ETS table, in the process of the caller, with no message |
| `DynamicSupervisor.start_child/2` | Starts a child when the program runs, and supervises it |
| `restart: :transient` | The supervisor starts the process again after a crash, but not after a stop with the reason `:normal` |
| `@idle_ms` in each return value | A GenServer timeout. If no message comes for 10 minutes, the process gets `:timeout` and stops |

![Five panels, one for each design of the limit. One server: all callers send to Exchange.LimitServer, which holds a map of all users and reads each plan itself. Slow start: each caller first calls Exchange.UserSupervisor, which runs init/1 of each new user process and reads the plan there, one after the other. One process for each user: Exchange.UserSupervisor only starts the processes, and each UserLimit process reads its own plan in handle_continue/2, so the reads run at the same time. Eight partitions: a hash of the user selects one of eight LimitServer processes, so each partition holds about one eighth of the users. ETS table: no process in the path; each caller reads the plan and changes its counter in the table of Exchange.LimitTable.](images/five-designs.svg)

```elixir
iex> Exchange.UserLimit.check("bea")
:ok
iex> [{pid, nil}] = Registry.lookup(Exchange.UserRegistry, "bea")
iex> DynamicSupervisor.start_child(Exchange.UserSupervisor, {Exchange.UserLimit, "bea"}) == {:error, {:already_started, pid}}
true
iex> Process.info(pid, :memory)
{:memory, 2808}
```

### Two Races at the Start and at the Stop

- **At the start.** Two first requests of one user can both find no process, and both call `start_child/2`. The Registry allows one process for each key. The second start returns `{:error, {:already_started, pid}}` with the pid of the first process, and `start/1` uses that pid.
- **At the stop.** A caller can find the pid just before the process stops after its idle time. If the process stops before the call arrives, `GenServer.call/3` exits with the reason `{:noproc, ...}`. If the call waits in the mailbox when the process stops, the call exits with `{:normal, ...}`. The tests of the example show both. Catch that exit and call `check/1` again. Exercise 2 at the end adds this retry.

### What One Process for Each Key Gives

With 500 new users and a read of 40 ms, the last caller of `UserLimit` waited 45.4 ms. One server needed 20.5 s for the same load. The 500 reads ran at the same time, in 500 processes.

The costs:

- **Memory.** The process of `"bea"` uses 2,808 bytes after one check. A longer name of a user adds a few bytes. A million users that were active in the last 10 minutes use about 2.8 GB. The idle stop keeps this number in proportion to the active users.
- **One supervisor for all starts.** Each new user goes through `Exchange.UserSupervisor`. In the run with 500 users, its queue reached 381 messages, but each start was short. The `PartitionSupervisor` of Section 8 can also split a `DynamicSupervisor`.
- **A lookup for each call.** `Registry.lookup/2` reads an ETS table of the Registry in the process of the caller. A test in the example suspends the process of the Registry, and the lookup still returns the pid.

A process for each key fits when each key needs more than a counter:

- its own sequence of steps
- its own timers
- a failure that must stay inside one key
- work for one key that must run in order

These parts of the series use the same pattern:

- [Phoenix](../phoenix/index.md#one-process-for-each-connection) runs one process for each connection.
- [LiveView](../phoenix-liveview/index.md#3-the-lifecycle-of-a-liveview) runs one process for each page.
- [Commanded](../commanded/index.md#7-one-process-for-each-aggregate) runs one process for each aggregate, and stops it after an idle time.
- [Ecto](../ecto/index.md#a-transaction-belongs-to-one-process) gives a database connection to one process for a transaction.

For one counter for each user, the ETS table of Section 6 is simpler and faster. The model at the top shows both.

<!-- @d-users -->

## 8. Split One Busy Server Into Partitions

`PartitionSupervisor` starts a number of copies of one child. A key always selects the same copy. The example starts eight copies of `LimitServer`:

```elixir
{PartitionSupervisor,
 child_spec: Exchange.LimitServer, name: Exchange.LimitPartitions, partitions: 8},
```

A caller names a partition with a `:via` tuple and a key. All calls with the same key go to the same partition:

```elixir
iex> PartitionSupervisor.partitions(Exchange.LimitPartitions)
8
iex> :erlang.phash2("ann", 8)
5
iex> Exchange.LimitServer.check({:via, PartitionSupervisor, {Exchange.LimitPartitions, "ann"}}, "ann")
:ok
```

- For an integer key, the partition is `rem(abs(key), partitions)`. For any other key, it is `:erlang.phash2(key, partitions)`.
- Without the `partitions` option, the number is `System.schedulers_online()`: 12 on this laptop. The example sets 8, so the number of partitions is the same on each computer.
- The children have no name. `LimitServer.start_link/1` registers a name only when the options have one.

A hash does not split the keys into equal groups. With 500 users and 8 partitions, an equal split gives 62 or 63 users to each partition. In the run with a read of 40 ms, the queue of the busiest partition reached 75 messages. The busiest partition decides the wait of the last caller: 3,121.5 ms. The partitions finished all reads at 3.1 s, against 20.5 s for one server. That is 6.6 times faster, not 8 times.

<!-- @w-partition -->

Partitions fit when the state of each key is small and independent, and when the work for each key is fast. They keep the order of the calls for one key, because one key always goes to one process. They do not keep keys apart: a slow read for one user still blocks the other users of its partition.

## 9. Backpressure: Make the Sender Wait

### A Cast Does Not Wait

`GenServer.cast/2` puts a message into the mailbox and returns at once. If the senders send faster than the server works, the mailbox grows with no limit. `Exchange.AuditLog` is a log of conversions with a slow write. It has two functions to add an entry:

```elixir
def add(server \\ __MODULE__, entry), do: GenServer.cast(server, {:add, entry})

def add_and_wait(server \\ __MODULE__, entry), do: GenServer.call(server, {:add, entry})
```

In the example, each write took about 2 ms. The senders added 1,000 entries in total:

| Function | Senders | All entries sent at | All entries written at | Largest queue |
| --- | --- | --- | --- | --- |
| `add/2`, a cast | 1 | 0.2 ms | 2,000.0 ms | 1,000 |
| `add_and_wait/2`, a call | 1 | 1,999.7 ms | 1,999.7 ms | 0 |
| `add_and_wait/2`, a call | 10 | 1,999.7 ms | 1,999.7 ms | 9 |

<!-- @w-entries -->

- With the cast, the sender finished in 0.2 ms, and the log needed 2 s to write the entries. All 1,000 messages waited in the mailbox at the same time. With a sender that never stops, the mailbox grows until the node uses all its memory.
- With the call, each sender waits for its write. The queue can hold at most one message for each sender. This is backpressure: the slow part makes the fast part wait.
- The total time is the same. The call moves the wait from the mailbox of the log to the senders.

Use a cast only when the server is faster than its senders, or when the number of messages has a limit.

### Task.async_stream/3 Limits the Work in Flight

`RateSource.fetch_all/0` fetches all rates from the outside service, at most four at the same time:

```elixir
def fetch_all do
  pairs()
  |> Task.async_stream(&{&1, fetch(&1)},
    max_concurrency: 4,
    timeout: 2_000,
    on_timeout: :kill_task
  )
  |> Enum.flat_map(fn
    {:ok, {pair, {:ok, rate}}} -> [{pair, rate}]
    _failed -> []
  end)
end
```

| Option | Default | In `fetch_all/0` |
| --- | --- | --- |
| `max_concurrency` | `System.schedulers_online()`, 12 on this laptop | 4: the outside service sees at most four requests at the same time |
| `timeout` | 5,000 ms for each task | 2,000 ms |
| `on_timeout` | `:exit`: the caller exits | `:kill_task`: the stream gives `{:exit, :timeout}` for that element, and continues |

```elixir
iex> [50, 100, 400]
...> |> Task.async_stream(&Process.sleep/1, timeout: 250, on_timeout: :kill_task)
...> |> Enum.to_list()
[ok: :ok, ok: :ok, exit: :timeout]
```

For a pipeline of many stages, use the GenStage or Broadway libraries. In GenStage, each consumer asks for a number of events, and the producer sends at most that number. Broadway builds on GenStage, and reads from queues such as Amazon SQS, RabbitMQ and Kafka.

## 10. The Supervision Tree Is Part of the Design

### The Tree of the Example

```elixir
children = [
  {Task.Supervisor, name: Exchange.TaskSupervisor},
  Exchange.RateTable,
  Exchange.LimitTable,
  {Exchange.LimitServer, name: Exchange.LimitServer},
  {PartitionSupervisor,
   child_spec: Exchange.LimitServer, name: Exchange.LimitPartitions, partitions: 8},
  Exchange.Users,
  {Exchange.AuditLog, name: Exchange.AuditLog}
]

Supervisor.start_link(children, strategy: :one_for_one, name: Exchange.Supervisor)
```

![The supervision tree of the example. Exchange.Supervisor, with the strategy one_for_one, starts seven children from left to right: Exchange.TaskSupervisor, which starts the tasks of RateServer; Exchange.RateTable, which owns the protected table of rates and fills it in init/1; Exchange.LimitTable, which owns the public table of counters; Exchange.LimitServer; Exchange.LimitPartitions, a PartitionSupervisor with eight LimitServer children; Exchange.Users; and Exchange.AuditLog. Exchange.Users has the strategy rest_for_one and two children: Exchange.UserRegistry and Exchange.UserSupervisor, which starts one UserLimit process for each user. Each UserLimit process registers in UserRegistry and has a link to it. A note says that rest_for_one stops UserSupervisor and its children after a stop of UserRegistry, and starts both again in this order.](images/supervision-tree.svg)

### The Start Order

The supervisor starts its children from top to bottom, and each `start_link` waits for `init/1`. `RateTable` fills its table in `init/1`, not in `handle_continue/2`. The readers of the table do not call `RateTable`: they read the table directly. With an empty table after the start, the first readers get `{:error, :unknown_pair}`. The wait in `init/1` makes sure that each child after `RateTable` sees a full table.

The rule from both sections:

- When callers send messages to the process, do the slow work in `handle_continue/2`. The callers wait in the mailbox until the work ends.
- When callers read the data without a message, do the work in `init/1`. The children after it then start only when the data is ready.

In a Phoenix application, the endpoint is the last child for the same reason ([Phoenix](../phoenix/index.md#the-supervision-tree)).

### :rest_for_one for a Dependency

`Exchange.Users` has its own supervisor with the strategy `:rest_for_one`:

```elixir
defmodule Exchange.Users do
  use Supervisor

  def start_link(opts), do: Supervisor.start_link(__MODULE__, opts, name: __MODULE__)

  @impl true
  def init(_opts) do
    children = [
      {Registry, keys: :unique, name: Exchange.UserRegistry},
      {DynamicSupervisor, name: Exchange.UserSupervisor}
    ]

    Supervisor.init(children, strategy: :rest_for_one)
  end
end
```

The `DynamicSupervisor` and its children need the Registry: each `UserLimit` registers in it when it starts. `:rest_for_one` puts this dependency into the tree. If the Registry stops, the supervisor stops the `DynamicSupervisor` and its children, and then starts the Registry and the `DynamicSupervisor` again, in this order. A child after the Registry never runs without it.

Each process that registers in a Registry also gets a link to a process of the Registry. The tests of the example kill that process of `Exchange.UserRegistry`:

- With one user, the `UserLimit` process of the user stops with the reason `:killed`. Its restart is `:transient`, and `:killed` is not `:normal`, so the `DynamicSupervisor` starts it again.
- With ten users, all ten processes stop at the same moment. Their restarts go past the limit of the `DynamicSupervisor`: 3 restarts in 5 seconds. The `DynamicSupervisor` stops, and `Exchange.Users` starts it again with no children. The next `UserLimit.check/1` of each user starts a new process.

A failure that stops many processes at the same time goes past the restart limit of their supervisor. Then the restart moves one level up the tree. Choose the limits and the strategy of each supervisor for this case.

### Where Each State Lives After a Crash

| State | Where it lives | After a crash of its process |
| --- | --- | --- |
| The rates | the table of `RateTable` | The table goes away. The new `RateTable` fetches all rates again in `init/1`. Until then, a reader finds no table or an empty table. |
| The counters of the limit | the table of `LimitTable` | The table goes away. Each user gets a new window of requests. |
| The limit of one user | the state of a `UserLimit` process | Only that user gets a new window. |
| An offer that a user accepted | the database | Nothing changes. |

The new `RateTable` registers its name before it calls `init/1`, and `init/1` makes the table before it fetches the rates. A test in the example reads the rates just after a crash of `RateTable`. The read raises `ArgumentError`, because the table does not exist yet, or it gets `{:error, :unknown_pair}` from the empty table. When `init/1` ends, the read gets the rate again. A caller that must not fail in this time can catch the error and try again.

Choose the place of each state by what a crash can lose. A cache that you can fetch again can live in a process. A count that must survive a crash needs a store outside the process: the database, or another node. The `heir` option of an ETS table gives the table to a second process when the owner stops. It protects the table against a crash of the owner, but not against a stop of the node.

By default, a supervisor allows 3 restarts in 5 seconds. Part 1 [explains the restart limit](../elixir/index.md#supervisor).

## 11. Tests for Code With Processes

### Test the Rules as Functions

The rules in `Exchange.Limit` need no process and no clock:

```elixir
test "a new window starts a new count" do
  limit = Limit.new(1, 60_000)
  {:ok, limit} = Limit.check(limit, 59_999)

  assert {:ok, %Limit{count: 1, window: 1}} = Limit.check(limit, 60_000)
end
```

### Start a Server for Each Test

`start_supervised!/1` starts a process under the supervisor of the test, and stops it when the test ends. A server with no name belongs to one test, so the test file can use `async: true`:

```elixir
test "each test gets its own server, with no name" do
  server = start_supervised!(LimitServer)

  assert LimitServer.check(server, "ann") == :ok
  assert :sys.get_state(server) |> Map.keys() == ["ann"]
end
```

`:sys.get_state/1` sends a message to the server and waits for the reply. The server handles the messages in order, so when `get_state` returns, each earlier message is done. A test can use it in place of `Process.sleep/1`.

### Named Processes Are Global State

`Exchange.LimitServer`, `Exchange.UserRegistry` and the other named processes of the application are global: each test in the node sees the same process. `Application.put_env/3` also changes global state. A test file that uses them sets `async: false`:

```elixir
use ExUnit.Case, async: false
```

The tests of the example follow this rule. The tests of `Exchange.Limit` and of a `LimitServer` with no name run with `async: true`. The tests that kill the Registry, or that change the time of the read, run with `async: false`.

## 12. Traps for Each Background

### From C#

- A class does not become a process. A struct and a module do the work of a class with no process (Section 3).
- A singleton service with a lock becomes one GenServer, and the GenServer is a queue for all callers (Section 4). Use ETS for data that many callers read.
- A field of a static class becomes `:persistent_term` only for data that almost never changes (Section 6).
- `async` and `await` around a slow call do not free a GenServer. A slow call inside a callback blocks the server. Reply later from a task (Section 5).

### From Go

- A struct with a `sync.Mutex` becomes ETS with atomic operations, or one GenServer. A read, then a write is a race in ETS, the same as two operations under two locks (Section 6).
- A channel with a capacity makes the sender wait. A mailbox has no capacity, so `cast` never waits. Use `call` for backpressure (Section 9).
- Go starts a goroutine for each request, and Phoenix starts a process for each connection. Both are cheap. The cost comes from a process that lives long and holds data (Section 7).

### From Python

- A module-level `dict` that many threads change becomes an ETS table, not a GenServer (Section 6).
- An `asyncio` task that awaits I/O does not block the event loop. A GenServer that waits for I/O blocks each of its callers (Section 5).
- `functools.lru_cache` becomes an ETS table that a process owns, and the table goes away with its owner (Section 6).

### For Everyone

- `GenServer.call/3` waits 5,000 ms by default, and then the caller exits. The server still does the work of a caller that exited (Section 4).
- `DynamicSupervisor.start_child/2` waits with no timeout, and a slow `init/1` blocks the supervisor (Section 5).
- A mailbox that grows is the first sign of a server that cannot keep up. Read `:message_queue_len` (Section 4).

## 13. Quick Reference

| You need | Use |
| --- | --- |
| A rule, a calculation, a parse | a module of functions, with no process |
| A concept of the domain | a struct and a module |
| Work at the same time as other work | `Task`, `Task.async_stream/3` with `max_concurrency` |
| Slow work that a server starts | a task under a `Task.Supervisor`, and `GenServer.reply/2` |
| Slow work after the start of a process | `handle_continue/2`, when callers send messages to the process |
| Data that many processes read | ETS with `read_concurrency`, owned by a process |
| A counter that many processes change | `:ets.update_counter/4`, `:atomics`, `:counters` |
| Configuration that almost never changes | `:persistent_term` |
| Changes that must happen one after the other | one GenServer that owns the data |
| A process for each key | `Registry`, `DynamicSupervisor`, `restart: :transient`, an idle timeout |
| Fewer processes than keys | `PartitionSupervisor` |
| A limit on a fast sender | `GenServer.call/3`, not `cast` |
| A pipeline with demand | GenStage, Broadway |
| A process that other children need | a child before them, and `:rest_for_one` |

| Measured in the example | Value |
| --- | --- |
| A function call | about 6 ns |
| `GenServer.call/3` to a local process | about 650 ns |
| A call that returns a list of 10,000 integers | about 34 µs |
| An ETS lookup of a small struct | about 35 ns |
| `:persistent_term.get/1` | about 16 ns |
| An idle `OfferServer` | 2,760 bytes |
| The default timeout of `GenServer.call/3` and `Task.async_stream/3` | 5,000 ms |

## 14. Next Steps

### Resources

- [Process-related anti-patterns](https://hexdocs.pm/elixir/process-anti-patterns.html) in the Elixir documentation, with "Code organization by process" and "Scattered process interfaces".
- The [GenServer documentation](https://hexdocs.pm/elixir/GenServer.html), with its section "When (not) to use a GenServer".
- The documentation of [`ets`](https://www.erlang.org/doc/apps/stdlib/ets.html), [`persistent_term`](https://www.erlang.org/doc/apps/erts/persistent_term.html) and [`atomics`](https://www.erlang.org/doc/apps/erts/atomics.html) in Erlang/OTP.
- [`PartitionSupervisor`](https://hexdocs.pm/elixir/PartitionSupervisor.html) and [`Registry`](https://hexdocs.pm/elixir/Registry.html) in the Elixir documentation.
- *Elixir in Action* by Saša Jurić, for the design of systems with processes.
- *Designing Elixir Systems With OTP* by James Edward Gray II and Bruce A. Tate, for the split between the functional core and the processes around it.

### Exercises

1. Two callers that miss the same pair in `RateServer` start two fetches. Keep a map from each pair to the callers that wait for it, start one task, and reply to each caller with `GenServer.reply/2`.
2. Add a retry to `UserLimit.check/1`: catch an exit with the reason `{:noproc, _}` or `{:normal, _}`, and call `check/1` again one time. Write a test that sends `:timeout` to the process of a user before the call.
3. Change `partitions: 8` to `partitions: 16` in the application, and run `Exchange.Load.run(:partitions, 500, 40)` in `iex -S mix`. Compare the last reply with the value in Section 8.
4. Write a test for the race in `LimitTable.max_of/1`. Start 12 processes that send the first request of one user at the same time. Count the calls of `Plans.limit/1`.
