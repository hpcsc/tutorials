---
title: "Inspect a Live Elixir Node Without a Restart"
linkTitle: Live inspection
deck: "A Remote Shell, the State of Each Process, Call Traces and Crash Dumps"
topics: [Elixir, OTP, Debugging, Operations]
series: [Elixir from another language]
weight: 10
---
# Inspect a Live Elixir Node Without a Restart: A Remote Shell, the State of Each Process, Call Traces and Crash Dumps

An application in production has a problem: it is slow, or its memory grows. Its logs do not show the reason. Usually, you add more logs, deploy again and wait until the problem comes back. An Elixir application lets you connect a shell to it while it runs, and look at its parts one by one. This needs no restart and no deploy, and the main tools are part of Erlang/OTP.

This tutorial starts with one small process and one shell that looks into it. Then it uses an application with three problems: emails arrive late, the memory grows, and the CPU is busy. For each problem, it goes from the symptom to the process, and from the process to the cause. It also shows which commands are safe in production, and which commands can stop the application.

<!--more-->

To follow the text, you must be able to read simple Elixir code, and you must know how to start `iex`, the Elixir shell. The links to other tutorials give more detail, but you can skip them.

The outputs come from Elixir 1.20.4, Erlang/OTP 29.1 and `recon` 2.5.6, a library for nodes in production.

## Contents

1. [What Live Inspection Is](#1-what-live-inspection-is)
2. [The Example: a Parcel Depot With Three Problems](#2-the-example-a-parcel-depot-with-three-problems)
3. [Connect a Shell to a Live Node](#3-connect-a-shell-to-a-live-node)
4. [Find a Process](#4-find-a-process)
5. [Read a Process Without a Stop](#5-read-a-process-without-a-stop)
6. [Find the Process That Uses the Most](#6-find-the-process-that-uses-the-most)
7. [Trace the Calls of a Live Node](#7-trace-the-calls-of-a-live-node)
8. [Change a Live Node With Care](#8-change-a-live-node-with-care)
9. [Breakpoints in Development](#9-breakpoints-in-development)
10. [Tools With a Window](#10-tools-with-a-window)
11. [Crash Reports and Crash Dumps](#11-crash-reports-and-crash-dumps)
12. [Safety Rules for Production](#12-safety-rules-for-production)
13. [Traps for Each Background](#13-traps-for-each-background)
14. [Quick Reference](#14-quick-reference)
15. [Next Steps](#15-next-steps)

## 1. What Live Inspection Is

### The Problem

A web application runs in production. Each day it gets slower, and a restart makes it fast again. The logs show nothing, because nobody wrote a log line for this problem. To learn more, you can add log lines and deploy. This way has two costs:

- You must guess the place of the problem before you write the log line.
- A deploy starts the application again, so the problem goes away at the moment when you can look at it.

Live inspection is another way. You ask the application questions while it runs: which part uses the most memory, what does this part do now, and what data does it hold? The application continues to serve its users.

### Nodes and Processes

The BEAM is the virtual machine that runs Elixir and Erlang code. One BEAM that runs, with the application in it, is a **node**. When you start `iex`, you also start a node.

All code of a node runs in **processes**. A process of the BEAM is not a process of the operating system. It is small, and one node can run many thousands of them. Each process has these parts:

- **A pid**, its ID, such as `#PID<0.129.0>`. A process can also have a name.
- **A state**, the data that it holds in its own memory.
- **A mailbox**, a queue of messages from other processes. The process handles one message at a time.

An Elixir application is a group of such processes. You can therefore ask about one process, and the others continue to run. The [tutorial on Elixir](../elixir/index.md#10-processes-and-messages) explains processes and messages in detail.

### A Look Into One Process

This code starts one process, and then looks into it. An `Agent` is a process that holds one value:

```elixir
iex> {:ok, counter} = Agent.start_link(fn -> 41 end)
iex> Agent.update(counter, &(&1 + 1))
:ok
iex> :sys.get_state(counter)
42
iex> Process.info(counter, [:status, :message_queue_len])
[status: :waiting, message_queue_len: 0]
```

- `:sys.get_state/1` returns the state of the process: the number 42.
- `Process.info/2` returns facts about the process. This process waits for a message, and its mailbox is empty.

The code of the counter does not know about these questions. The same two functions work on almost every process of a production application, and they return its real data.

### A Shell on Another Node

The counter above lives in the node of your own shell. The application in production is another node, on a server. A **remote shell** is a shell in your terminal that runs each line on another node.

Two nodes can connect when each one has a name, and both have the same **cookie**. The cookie is a shared password. You can try this on one computer. In a first terminal, start a node with the name `demo`, and a counter in it:

```console
$ iex --name demo@127.0.0.1 --cookie secret
iex(demo@127.0.0.1)1> Agent.start_link(fn -> 42 end, name: :counter)
{:ok, #PID<0.118.0>}
```

In a second terminal, start a node with the name `ops`. The option `--remsh` opens the shell on `demo`:

```console
$ iex --name ops@127.0.0.1 --cookie secret --remsh demo@127.0.0.1
iex(demo@127.0.0.1)1> node()
:"demo@127.0.0.1"
iex(demo@127.0.0.1)2> :sys.get_state(:counter)
42
```

The prompt in the second terminal shows `demo`, and `node/0` returns `demo`. You type on one node, and the line runs on the other node:

![A remote shell. You type a line in a terminal of the node ops. The line goes to a shell process on the node demo, and this process runs it. It asks the process :counter for its state, and the result goes back to your terminal. System.halt/0 also runs on demo, so it stops demo and not ops.](steps/remote-line.svg)

To leave the remote shell, press Ctrl+G, type `q` and press Enter. This stops `ops`, and `demo` continues to run. Section 3 explains the connection and the ways to leave in detail.

### Each Command Runs in Production

A remote shell to a production node gives you the same power as the code of the application. Most commands in this tutorial only read, but a read also has a cost. A command can copy a large state, wait for a busy process, or print thousands of lines each second. The text gives the cost of each command, and [section 12](#12-safety-rules-for-production) collects the rules.

### The Tools That You Know

If you debug services in another language, this table shows the tool for the same task:

| Task | Python | Go | C# | Elixir |
| --- | --- | --- | --- | --- |
| Connect to a service while it runs | `debugpy`, a remote debugger | `dlv attach` | the Visual Studio debugger | `iex --remsh`, or the script of the release (section 3) |
| See all threads or tasks | `py-spy dump` | the goroutine profile of `pprof` | `dotnet-dump analyze` | `Process.list/0`, `:recon.proc_count/2` (section 6) |
| Read the state of one object | a debugger, which stops the program | `dlv`, which stops the program | a debugger or a dump | `:sys.get_state/1`, and the process continues (section 5) |
| Find the busy code | `py-spy top` | the CPU profile of `pprof` | `dotnet-trace` | `:recon.proc_window/3` (section 6) |
| See each call of one function | add a log and deploy | add a log and deploy | `dotnet-trace` with events | `:recon_trace.calls/2` (section 7) |
| Change the code | deploy | deploy | deploy | load one module into the node (section 8) |

## 2. The Example: a Parcel Depot With Three Problems

### The Application and the Recorded Sessions

The rest of this tutorial looks into one application, `Depot`, for a parcel depot. A new parcel arrives every 10 ms. For each parcel, the application starts a process, calculates a price and sends an email to the customer.

The application ran for 30 seconds on a node with the name `depot@127.0.0.1`. Then the commands of sections 4 to 7 ran on that node. A block with the prompt `iex(depot@127.0.0.1)` shows one of these commands and its real output. The pids, sizes and counts belong to that run, so your own nodes show other numbers. The last part of this section shows how to make the first problem on a node of your own.

A supervisor is a process that starts other processes, and starts one again after a crash. `Depot.Supervisor` starts these six processes, in this order:

```elixir
children = [
  {Registry, keys: :unique, name: Depot.Parcels},
  {DynamicSupervisor, name: Depot.ParcelSupervisor},
  {Depot.RateTable, Application.fetch_env!(:depot, :rates_path)},
  Depot.Quotes,
  Depot.Mailer,
  {Depot.Traffic, Application.fetch_env!(:depot, :traffic_every)}
]
```

| Process | What it does |
| --- | --- |
| `Depot.Traffic` | Every 10 ms, it ships a parcel: it starts a `Depot.Parcel`, asks `Depot.Quotes` for a price, and sends a message to `Depot.Mailer` |
| `Depot.Parcel` | One process for each parcel. Each one stops 2 seconds after it starts, so about 200 run at a time. `Depot.ParcelSupervisor` starts them, and the `Registry` `Depot.Parcels` finds the pid of a parcel from its ID |
| `Depot.RateTable` | Reads the rate for each city from a file into the table `:depot_rates`. This is an ETS table: a table in memory that all processes of the node can read |
| `Depot.Quotes` | Calculates the price of a parcel from the rates, and keeps each price in a cache |
| `Depot.Mailer` | Sends one email for each parcel |

`Depot.Traffic`, `Depot.Parcel`, `Depot.RateTable`, `Depot.Quotes` and `Depot.Mailer` are GenServers. A GenServer is a process that waits for messages and runs a callback function for each one, such as `handle_call/3`. Another process sends it a **call** and waits for the answer, or a **cast** and does not wait.

Each of the three problems comes from a few lines of ordinary code.

### Problem 1: Emails Arrive Late

`Depot.MailServer` stands in for a mail server. It takes 20 ms for each email:

```elixir
defmodule Depot.MailServer do
  @reply_time 20

  def send_email(_parcel_id, _text) do
    Process.sleep(@reply_time)
    :ok
  end
end
```

`Depot.Mailer` gets one cast for each parcel, and handles one cast at a time. The traffic sends 100 casts each second. At 20 ms for each email, the Mailer can send only 50 emails each second. The other messages wait in its mailbox:

```elixir
defmodule Depot.Mailer do
  use GenServer

  def start_link(_opts), do: GenServer.start_link(__MODULE__, 0, name: __MODULE__)

  def notify(parcel_id, cents), do: GenServer.cast(__MODULE__, {:notify, parcel_id, cents})

  @impl true
  def init(sent), do: {:ok, sent}

  @impl true
  def handle_cast({:notify, parcel_id, cents}, sent) do
    :ok = Depot.MailServer.send_email(parcel_id, "Parcel #{parcel_id} costs #{cents} cents.")
    {:noreply, sent + 1}
  end
end
```

### Problem 2: The Memory Grows

`Depot.Quotes` uses the whole request as the key of its cache. `Depot.Traffic` puts the time of the request into the request, in the field `:at`. Therefore no two keys are the same, no lookup finds an entry, and the cache grows by 100 entries each second.

```elixir
def handle_call({:price, request}, _from, cache) do
  case Map.fetch(cache, request) do
    {:ok, cents} ->
      {:reply, cents, cache}

    :error ->
      cents = Depot.Rates.price(request)
      {:reply, cents, Map.put(cache, request, cents)}
  end
end
```

`Depot.Rates.price/1` reads the rate of the city from the ETS table, and multiplies it by the weight of the parcel.

### Problem 3: The CPU Is Busy

`Depot.RateTable` must read the rates from the file `rates/current.csv`, and read it again each minute. On the node, this file does not exist. After each failure, the process sends the message `:refresh` to itself at once, with no delay. It tries to read the file again and again, as fast as it can.

```elixir
def handle_info(:refresh, state) do
  case File.read(state.path) do
    {:ok, csv} ->
      :ets.insert(@table, Depot.Rates.parse(csv))
      Process.send_after(self(), :refresh, @refresh_every)
      {:noreply, %{state | loaded_at: DateTime.utc_now(), failures: 0}}

    {:error, _reason} ->
      send(self(), :refresh)
      {:noreply, %{state | failures: state.failures + 1}}
  end
end
```

The prices still work, because the process puts default rates into the table when it starts.

### What You See in Production

In production, you do not see this code first. You see a symptom:

| Problem | What the operator sees |
| --- | --- |
| Emails arrive late | Customers get the email for a parcel minutes after the parcel ships. |
| The memory grows | The memory of the node grows by a few megabytes each minute, with a steady traffic. |
| The CPU is busy | The operating system shows the node at about 100% of one core, with only 100 parcels each second. |

This diagram shows all processes of the node, and the place of each problem:

![The supervision tree of the example node. Depot.Supervisor, with the strategy one_for_one, has six children: the Registry Depot.Parcels, the DynamicSupervisor Depot.ParcelSupervisor with about 200 Depot.Parcel processes under it, Depot.RateTable, Depot.Quotes, Depot.Mailer and Depot.Traffic. Every 10 ms, Depot.Traffic starts a parcel, calls Depot.Quotes for a price and casts a message to Depot.Mailer. Problem 1 is on Depot.Mailer: it calls Depot.MailServer.send_email/2, which takes 20 ms for each email, so its mailbox grows. Problem 2 is on Depot.Quotes: its cache keeps one entry for each request, because the key holds the time of the request. Problem 3 is on Depot.RateTable: it reads the rates file through :file_server_2, the file does not exist, and it tries again at once, with no delay. Depot.RateTable owns the ETS table :depot_rates, and Depot.Quotes reads the rates from it.](images/depot-tree.svg)

Sections 4 to 7 start from the symptom, and find the cause of each problem from the shell.

### Make Problem 1 on a Node of Your Own

You can run many of the commands on any node. To get a busy Mailer, start a node and install `recon`, which sections 6 and 7 use:

```console
$ iex --name demo@127.0.0.1 --cookie secret
iex(demo@127.0.0.1)1> Mix.install([{:recon, "~> 2.5"}])
:ok
```

Paste the two modules of problem 1, `Depot.MailServer` and `Depot.Mailer`, into this shell. Then start the Mailer and send it 3,000 messages:

```console
iex(demo@127.0.0.1)4> Depot.Mailer.start_link([])
{:ok, #PID<0.297.0>}
iex(demo@127.0.0.1)5> Enum.each(1..3000, &Depot.Mailer.notify("P#{&1}", 550))
:ok
```

The Mailer needs about one minute for these messages. Run the last line again when its mailbox is empty. Open a remote shell to this node from a second terminal, as section 1 shows. The commands for `Depot.Mailer` in sections 5, 6 and 7 work in this shell.

<details class="deep">
<summary><strong>Deep dive: why the nodes use 127.0.0.1.</strong> Short host names, DNS, and a name that works on one computer with no network setup.</summary>

### Why the Nodes Use 127.0.0.1

`--sname depot` gives the node the name `depot@` and the short host name of the computer. Another node must resolve that host name to connect. On the computer of the recorded sessions, the short host name resolved to the address of a VPN. Each connection between two nodes failed, and `Node.connect/1` returned `false`.

`--name depot@127.0.0.1` gives a long name with an IP address. The nodes need no DNS, so the commands of this tutorial work on one computer with no setup. In production, use the host name or the IP address that the other nodes can reach. A node with a short name cannot connect to a node with a long name. Therefore all nodes of a cluster use the same kind of name.

</details>

## 3. Connect a Shell to a Live Node

### Names, Cookies and epmd

This section explains what happens when `ops` connects to a node, and how a production release does the same. A node accepts connections from other nodes only when it has a name. Three things must work for a connection:

1. **The name.** `--name depot@127.0.0.1` or `--sname depot`.
2. **epmd.** The Erlang Port Mapper Daemon runs on each host, on port 4369. It knows the TCP port of each node of the host. The first node with a name starts it.
3. **The cookie.** Both nodes must have the same cookie. A node with another cookie refuses the connection.

`epmd -names` lists the nodes of the host. This is the output on the host of `depot`:

```console
$ epmd -names
epmd: up and running on port 4369 with data:
name depot at port 64930
```

From Elixir, `:erl_epmd.names/1` returns the same list. When the cookie is different, `Node.connect/1` returns `false`, and the target logs the refused connection:

```text
16:49:11.496 [error] ** Connection attempt from node :"ops@127.0.0.1" rejected. Invalid challenge reply. **
```

**Trap:** the cookie gives full access, and it does not encrypt the data. A node with the cookie can run any code on the node. Distribution sends its data over plain TCP, unless you configure TLS with `-proto_dist inet_tls`. Keep the cookie secret, and do not open the distribution ports to the internet.

### A Remote Shell With `iex --remsh`

This command opened the shell on the node of the recorded sessions. Its cookie is `depot`:

```console
iex --name ops@127.0.0.1 --cookie depot --remsh depot@127.0.0.1
```

The command starts a second node, `ops@127.0.0.1`, on your computer. That node connects to the target, `depot@127.0.0.1`, and starts an IEx shell process there. The prompt shows the name of the target, `iex(depot@127.0.0.1)1>`.

![A remote shell: your node reads the lines, the target node runs them. Two computers. On the left, your computer runs the node ops@127.0.0.1 from the command iex --name ops@127.0.0.1 --cookie COOKIE --remsh depot@127.0.0.1. Its group leader reads the keys and prints each result in your terminal. On the right, the server runs epmd on port 4369 and the node depot@127.0.0.1 with the IEx shell process and the application. Step 1: ops asks epmd for the port of the name depot. Step 2: ops opens a TCP connection to that port, and both nodes check that they have the same cookie. Step 3: ops starts an IEx shell process on depot. Step 4: each line that you type goes to that shell process, and depot runs it. Step 5: each result and each IO.puts goes back to the group leader on ops. The shell process runs inside depot, so System.halt/0 in the shell stops depot, and the end of the input of the shell stops depot too.](images/remote-shell.svg)

Each line that you type runs on the target. The output goes back to the group leader of the shell, which is on your node. The group leader is the process that reads the input and prints the output for other processes. This session ran on a target with the name `depot_remsh@127.0.0.1`:

```console
iex(depot_remsh@127.0.0.1)1> node()
:"depot_remsh@127.0.0.1"
iex(depot_remsh@127.0.0.1)2> System.pid()
"10946"
iex(depot_remsh@127.0.0.1)3> self()
#PID<0.161.0>
iex(depot_remsh@127.0.0.1)4> node(Process.group_leader())
:"ops@127.0.0.1"
```

- `node/0` returns the name of the target.
- `System.pid/0` returns the ID of the operating system process of the target, not of your node.
- The pid of the shell process starts with `0`, so it is a process of the node that runs the line.
- The group leader of the shell is on `ops@127.0.0.1`. Therefore `IO.puts/1` writes to your terminal.

Because the shell runs on the target, a pid such as `#PID<0.129.0>` in the shell is a process of the target. The IEx helpers, such as `h/1` and `pid/1`, work in a remote shell.

### The Remote Shell of a Release

A release is a folder with the compiled application and the BEAM. `mix release` builds it, and most teams deploy it to production. A release has no Mix and no `iex` command. It has a script with commands for a live node, and the script has the name of the application: here, `bin/depot`. These commands ran with `RELEASE_DISTRIBUTION=name` and `RELEASE_NODE=depot@127.0.0.1`:

```console
$ _build/prod/rel/depot/bin/depot daemon
$ _build/prod/rel/depot/bin/depot pid
5020
$ _build/prod/rel/depot/bin/depot rpc "Registry.count(Depot.Parcels)"
$ _build/prod/rel/depot/bin/depot rpc "IO.inspect(Registry.count(Depot.Parcels))"
201
$ _build/prod/rel/depot/bin/depot eval "IO.inspect({node(), Process.whereis(Depot.Mailer)})"
{:nonode@nohost, nil}
$ _build/prod/rel/depot/bin/depot stop
```

| Command | What it does |
| --- | --- |
| `bin/depot start` | Starts the node in the terminal |
| `bin/depot daemon` | Starts the node in the background |
| `bin/depot remote` | Opens a remote shell on the node, the same as `iex --remsh` |
| `bin/depot rpc "EXPR"` | Runs one expression on the node. It shows only what the expression prints, so the first `rpc` above showed nothing. |
| `bin/depot eval "EXPR"` | Starts a new node without the application, and runs the expression there. It cannot see the node that you started. |
| `bin/depot pid` | Prints the ID of the operating system process of the node |
| `bin/depot stop` | Stops the node, and the supervision tree stops each process in order |

The release reads the cookie from `RELEASE_COOKIE`, or from the file `releases/COOKIE`, which `mix release` writes with a random value. By default, a release uses a short name: `RELEASE_DISTRIBUTION` and `RELEASE_NODE` change that. The [tutorial on Phoenix](../phoenix/index.md#run-a-release) builds a release of a web application.

### Leave the Shell and Keep the Node Alive

The shell process runs inside the target. Therefore some commands in a remote shell stop production:

- `System.halt/0`, `System.stop/0` and `:init.stop/0` stop the target node, not your node.
- **The end of the input stops the target node.** This happens when a script sends lines through a pipe to `iex --remsh`. When the pipe ends, the shell prints `*** ERROR: Shell process terminated! Read EOF ***`, and the target node stops. `bin/depot remote` of a release does the same. A remote shell of `erl -remsh` does not stop the target at the end of its input.

To leave a remote shell, press Ctrl+G, type `q` and press Enter. Ctrl+G opens the menu of the shell on your node, and `q` stops your node. Ctrl+C also acts on your node: it opens the break menu of your BEAM, and `a` and Enter stop your node. The target also continues to run when the process of the remote shell gets `kill -TERM` or `kill -9`.

For one command from a script, use `bin/depot rpc` or `elixir --rpc-eval`. They run the expression, and the node continues to run:

```console
elixir --name rpc@127.0.0.1 --cookie depot --rpc-eval depot@127.0.0.1 "IO.puts(Registry.count(Depot.Parcels))"
```

## 4. Find a Process

Each command that reads a process needs its pid or its name. A process can have a registered name, a key in a `Registry`, or only a pid. A `Registry` is a table that gives the pid for a key, such as the ID of a parcel.

| You have | Command |
| --- | --- |
| A registered name | `Process.whereis(Depot.Mailer)`, or the name itself in most functions |
| A key in a `Registry` | `Registry.lookup(Depot.Parcels, "P7")` |
| A pid from a log line | `pid("0.129.0")` or `pid(0, 129, 0)`, helpers of IEx |
| A supervisor | `Supervisor.which_children(Depot.Supervisor)` |
| Nothing | `Process.list/0` and a sort, in section 6 |

The supervisor of an application knows its children. These are the children of `Depot.Supervisor`:

```console
iex(depot@127.0.0.1)1> Supervisor.which_children(Depot.Supervisor)
[
  {Depot.Traffic, #PID<0.130.0>, :worker, [Depot.Traffic]},
  {Depot.Mailer, #PID<0.129.0>, :worker, [Depot.Mailer]},
  {Depot.Quotes, #PID<0.128.0>, :worker, [Depot.Quotes]},
  {Depot.RateTable, #PID<0.127.0>, :worker, [Depot.RateTable]},
  {Depot.ParcelSupervisor, #PID<0.126.0>, :supervisor, [DynamicSupervisor]},
  {Depot.Parcels, #PID<0.124.0>, :supervisor, [Registry]}
]
iex(depot@127.0.0.1)2> Registry.count(Depot.Parcels)
200
```

The list is in the reverse order of the start. A child of a `DynamicSupervisor` has no ID, so `which_children/1` of `Depot.ParcelSupervisor` shows each parcel as `:undefined`. For a parcel, use the `Registry`.

A process that `proc_lib` starts, such as a GenServer, a supervisor or a task, keeps two keys in its process dictionary. `$initial_call` is the function that started it. `$ancestors` lists the process that started it, then the process that started that one, up to the application master. They tell you where an unknown pid comes from. `Depot.Parcel.start/1` starts the process of one parcel:

```elixir
iex> {:ok, pid} = Depot.Parcel.start("P7")
iex> Registry.lookup(Depot.Parcels, "P7") == [{pid, nil}]
true
iex> {:dictionary, dictionary} = Process.info(pid, :dictionary)
iex> dictionary[:"$initial_call"]
{Depot.Parcel, :init, 1}
iex> dictionary[:"$ancestors"] |> Enum.take(2)
[Depot.ParcelSupervisor, Depot.Supervisor]
```

The third ancestor is the pid of the application master of `:depot`. A process from a plain `spawn/1` has neither key.

## 5. Read a Process Without a Stop

### `Process.info/2`

`Process.info/2` reads facts about one process. The process continues to run, and its messages stay in the mailbox. The keys that help most:

| Key | What it returns |
| --- | --- |
| `:memory` | The bytes of the process: its heap, its stack, its mailbox and its internal data |
| `:message_queue_len` | The number of messages in the mailbox |
| `:status` | `:running`, `:runnable`, `:waiting` or another status |
| `:current_function` | The function that the process runs now |
| `:current_stacktrace` | The stack of calls, the current call first |
| `:reductions` | The work of the process since it started |
| `:links`, `:monitors` | The linked processes and the monitors of the process |
| `:dictionary` | The process dictionary, with `$ancestors` and `$initial_call` |
| `:registered_name` | The name, or `[]` |
| `:binary` | The large binaries that the process refers to |
| `:messages` | A copy of each message in the mailbox. Section 12 explains the cost. |

Give the keys that you need as a list. `Process.info/1` leaves out `:memory`:

```elixir
iex> Process.info(self()) |> Keyword.has_key?(:memory)
false
iex> {:memory, bytes} = Process.info(self(), :memory)
iex> bytes > 0
true
```

Emails arrive late, so read the Mailer, the process that sends them:

```console
iex(depot@127.0.0.1)1> Depot.Mailer |> Process.whereis() |> Process.info([:message_queue_len, :status, :current_stacktrace])
[
  message_queue_len: 1647,
  status: :waiting,
  current_stacktrace: [
    {Process, :sleep, 1, [file: ~c"lib/process.ex", line: 330]},
    {Depot.MailServer, :send_email, 2,
     [file: ~c"lib/depot/mail_server.ex", line: 5]},
    {Depot.Mailer, :handle_cast, 2, [file: ~c"lib/depot/mailer.ex", line: 13]},
    {:gen_server, :try_handle_cast, 3, [file: ~c"gen_server.erl", line: 2460]},
    {:gen_server, :handle_msg, 3, [file: ~c"gen_server.erl", line: 2418]},
    {:proc_lib, :init_p_do_apply, 3, [file: ~c"proc_lib.erl", line: 333]}
  ]
]
```

The Mailer has 1,647 messages in its mailbox. It waits in `Process.sleep/1`, inside `Depot.MailServer.send_email/2`, inside its own `handle_cast/2`. One stack shows where the time goes.

### The State of an OTP Process

A GenServer, a supervisor and the other OTP processes answer the requests of the module `:sys`:

| Function | What it returns |
| --- | --- |
| `:sys.get_state/1` | The state of the process, the same value as the last argument of each callback |
| `:sys.get_status/1` | The state and more: the process dictionary, the parent, and the status |
| `:sys.replace_state/2` | Changes the state with a function. Section 8 shows it. |
| `:sys.statistics/2` | Counts the messages and the reductions after you turn it on |
| `:sys.log/2` | Keeps the last events of the process in memory |

`:sys.get_status/1` shows the state through the callback `format_status/1`, if the module has one. `Depot.Quotes` shows the number of entries in place of the whole cache:

```elixir
@impl true
def format_status(status), do: Map.update!(status, :state, &%{entries: map_size(&1)})
```

```console
iex(depot@127.0.0.1)1> :sys.get_status(Depot.Quotes)
{:status, #PID<0.128.0>, {:module, :gen_server},
 [
   [
     "$initial_call": {Depot.Quotes, :init, 1},
     "$ancestors": [Depot.Supervisor, #PID<0.122.0>]
   ],
   :running,
   #PID<0.123.0>,
   [],
   [
     header: ~c"Status for generic server Elixir.Depot.Quotes",
     data: [
       {~c"Status", :running},
       {~c"Parent", #PID<0.123.0>},
       {~c"Logged events", []}
     ],
     data: [{~c"State", %{entries: 3836}}]
   ]
 ]}
```

`:sys.get_state/1` does not use `format_status/1`. It returns the whole state. `:sys.statistics/2` counts the messages of a process:

```elixir
iex> {:ok, agent} = Agent.start_link(fn -> 0 end)
iex> :sys.statistics(agent, true)
:ok
iex> Agent.update(agent, &(&1 + 1))
:ok
iex> {:ok, statistics} = :sys.statistics(agent, :get)
iex> statistics[:messages_in]
1
```

### `:sys.get_state/1` Waits for a Busy Process

`Process.info/2` does not use the mailbox. `:sys.get_state/1` does: it sends a system message to the process and waits for the answer. The message goes to the end of the mailbox, so the process answers only after all messages before it. After 5 seconds, the caller stops the wait and exits.

```console
iex(depot@127.0.0.1)1> :sys.get_state(Depot.Mailer)
** (exit) exited in: :sys.get_state(Depot.Mailer)
    ** (EXIT) time out
```

![A request for the state waits behind the mailbox. Process.info/2 gets the number of messages from the BEAM at once. :sys.get_state/1 puts a message at the end of the mailbox of Depot.Mailer, behind 299 messages of 20 ms each. After 5 seconds the shell stops the wait and exits with time out. The Mailer reaches the request later, and nobody waits for its answer.](steps/state-behind-mailbox.svg)

The time depends on the length of the mailbox. These are the times of both calls, with two lengths of the mailbox of `Depot.Mailer`:

| Messages before the request | `Process.info(pid, :message_queue_len)` | `:sys.get_state(Depot.Mailer)` |
| --- | --- | --- |
| 99 | 3 µs | returned the state after 2.2 s |
| 299 | 11 µs | exited after 5.0 s with `time out` |

The exit ends only the wait of your shell. The Mailer continues to work, and it handles the request later. `:sys.get_state/2` takes a longer timeout as its second argument. Use it with care: your shell waits for the whole time.

<details class="deep">
<summary><strong>Deep dive: memory that Process.info/2 does not count.</strong> A large binary is outside the heap, and <code>:binary</code> lists it.</summary>

### Memory That `Process.info/2` Does Not Count

A binary of more than 64 bytes is not on the heap of a process. It is in a shared area, with a count of its references, as the [tutorial on Elixir](../elixir/index.md#one-heap-for-each-process) explains. `:memory` counts only the reference. `:binary` lists each large binary that the process refers to:

```elixir
iex> holder = spawn(fn ->
...>   big = :binary.copy("x", 1_000_000)
...>   receive do
...>     :stop -> byte_size(big)
...>   end
...> end)
iex> Process.sleep(50)
iex> {:memory, bytes} = Process.info(holder, :memory)
iex> bytes < 10_000
true
iex> {:binary, [{_address, size, _references}]} = Process.info(holder, :binary)
iex> size
1000000
```

The process refers to 1,000,000 bytes, and `:memory` shows less than 10,000. If `:erlang.memory(:binary)` grows and no process grows, look at `:binary` of each process. `:recon.bin_leak/1` collects the garbage of each process and lists the processes that freed the most binaries.

</details>

## 6. Find the Process That Uses the Most

A symptom of the whole node, such as more memory or a busy CPU, almost always comes from one process or from one group of processes. First find the process, then read it.

### Start From the Whole Node

`:erlang.memory/0` shows where the memory of the node goes:

```console
iex(depot@127.0.0.1)1> :erlang.memory() |> Keyword.take([:total, :processes, :binary, :code, :ets])
[
  total: 60357395,
  processes: 18153848,
  binary: 131624,
  code: 9476034,
  ets: 908992
]
```

| Key | What it counts |
| --- | --- |
| `:total` | All memory of the BEAM, in bytes |
| `:processes` | The heaps, stacks and mailboxes of all processes |
| `:binary` | The large binaries in the shared area |
| `:code` | The loaded modules |
| `:ets` | The ETS tables |

When `:processes` grows, look for one large process or for too many processes. When `:binary` grows, look for large binaries: the deep dive of section 5 shows how to find their owner. When `:ets` grows, look at the tables.

For the CPU, `:scheduler.utilization/1` measures the part of the time that each scheduler runs code, during the given number of seconds:

```console
iex(depot@127.0.0.1)1> :scheduler.utilization(1) |> Enum.take(4)
[
  {:total, 0.007133350717173132, ~c"0.7%"},
  {:weighted, 0.014266701434346264, ~c"1.4%"},
  {:normal, 1, 0.15773091612679954, ~c"15.8%"},
  {:normal, 2, 0.01342639277982797, ~c"1.3%"}
]
```

A scheduler is a thread of the BEAM that runs processes. The node has 12 schedulers, and only scheduler 1 is busy. This number does not show the whole cost of problem 3. The operating system showed the node at 108% CPU, and `:scheduler.utilization(1)` showed 0.7% in total.

`:scheduler.utilization/1` counts only the normal schedulers. The BEAM also has dirty schedulers, which are other threads for long work such as file reads. With a sample from `:scheduler.sample_all/0`, which includes them, a dirty I/O scheduler showed 30%: the file reads of problem 3 run there. After the file existed, the operating system showed the node at 1.2% CPU. Therefore the next steps of this section find the process with reductions, not with the CPU. A reduction is the unit of work of the BEAM, about one function call.

**Trap:** `:scheduler` is in the application `runtime_tools`, and so is `:dbg` of section 7. Mix puts into the code path only the applications that the project lists. Without `runtime_tools`, the call fails on the node:

```text
** (UndefinedFunctionError) function :scheduler.utilization/1 is undefined (module :scheduler is not available)
```

Add `runtime_tools` to `extra_applications` in `mix.exs`, so that each release has it. `mix phx.new` does this for a Phoenix project.

```elixir
def application do
  [
    extra_applications: [:logger, :runtime_tools],
    mod: {Depot.Application, []}
  ]
end
```

### Sort the Processes Yourself

`Process.list/0` returns all pids, and `Process.info/2` reads one key of each. A comprehension with a pattern skips the processes that stop between the two calls, because `Process.info/2` returns `nil` for them:

```console
iex(depot@127.0.0.1)1> (for pid <- Process.list(), {:memory, bytes} <- [Process.info(pid, :memory)], do: {bytes, pid}) |> Enum.sort(:desc) |> Enum.take(3)
[{1945472, #PID<0.128.0>}, {775856, #PID<0.129.0>}, {689488, #PID<0.50.0>}]
```

Ask for one key, and keep only the top of the list. `Process.info/1` with all keys on each process builds a large list in your shell process. On a node with 100,000 processes, this list used 102 MB and took 180 ms.

### `recon`: `proc_count/2` and `proc_window/3`

The library `recon` of Fred Hébert collects the tools for a node in production. Add it to the dependencies, so that each release has it:

```elixir
defp deps do
  [
    {:recon, "~> 2.5"}
  ]
end
```

`:recon.proc_count/2` sorts all processes by one key, and returns the top. It adds the name, the current function and the initial call of each process:

```console
iex(depot@127.0.0.1)1> :recon.proc_count(:message_queue_len, 3)
[
  {#PID<0.129.0>, 1647,
   [
     Depot.Mailer,
     {:current_function, {Process, :sleep, 1}},
     {:initial_call, {:proc_lib, :init_p, 5}}
   ]},
  {#PID<0.3252.0>, 0,
   [
     current_function: {:gen_server, :loop, 5},
     initial_call: {:proc_lib, :init_p, 5}
   ]},
  {#PID<0.3251.0>, 0,
   [
     current_function: {:gen_server, :loop, 5},
     initial_call: {:proc_lib, :init_p, 5}
   ]}
]
iex(depot@127.0.0.1)2> :recon.proc_count(:memory, 3)
[
  {#PID<0.128.0>, 1945472,
   [
     Depot.Quotes,
     {:current_function, {:gen_server, :loop, 5}},
     {:initial_call, {:proc_lib, :init_p, 5}}
   ]},
  {#PID<0.129.0>, 771280,
   [
     Depot.Mailer,
     {:current_function, {Process, :sleep, 1}},
     {:initial_call, {:proc_lib, :init_p, 5}}
   ]},
  {#PID<0.50.0>, 689488,
   [
     :code_server,
     {:current_function, {:code_server, :loop, 1}},
     {:initial_call, {:erlang, :apply, 2}}
   ]}
]
```

Two keys find two problems. The Mailer has the longest mailbox, and its mailbox also makes it the second process by memory. `Depot.Quotes` uses the most memory.

Reductions need more care. `:reductions` counts the work of a process since it started, so `proc_count/2` with `:reductions` puts first a process that did much work an hour ago. `:recon.proc_window/3` measures the reductions of each process two times, with the given number of milliseconds between them, and sorts by the difference:

```console
iex(depot@127.0.0.1)1> :recon.proc_window(:reductions, 3, 1000)
[
  {#PID<0.127.0>, 3578077,
   [
     Depot.RateTable,
     {:current_function, {:gen, :do_call, 4}},
     {:initial_call, {:proc_lib, :init_p, 5}}
   ]},
  {#PID<0.53.0>, 1964263,
   [
     :file_server_2,
     {:current_function, {:prim_file, :read_file_nif, 1}},
     {:initial_call, {:proc_lib, :init_p, 5}}
   ]},
  {#PID<0.130.0>, 19251,
   [
     Depot.Traffic,
     {:current_function, {:gen_server, :loop, 5}},
     {:initial_call, {:proc_lib, :init_p, 5}}
   ]}
]
```

`Depot.RateTable` did 3.6 million reductions in one second. `:file_server_2` is second. It is a process of OTP: `File.read/1` sends it a call, and it reads the file. Therefore the loop of one process keeps a second process busy too. Here, the problem started with the node, so `proc_count/2` with `:reductions` puts the same two processes first.

Both functions of `recon` read one key of each process, and keep only the top of the list in memory. They are safe on a large node. Each key finds another problem:

| Symptom | Sort by | The first process |
| --- | --- | --- |
| Something arrives late | `:recon.proc_count(:message_queue_len, 3)` | `Depot.Mailer` |
| The memory grows | `:recon.proc_count(:memory, 3)` | `Depot.Quotes` |
| The CPU is busy | `:recon.proc_window(:reductions, 3, 1000)` | `Depot.RateTable` |

### From the Symptom to the Cause

Each problem follows the same path: the whole node, then all processes, then one process, then one function.

![A table with four rows and three columns. The rows are the four steps of an inspection: the whole node, all processes sorted by one key, one process, and one function or one line of code. The columns are the three problems. Emails arrive late: the symptom comes from the customers; :recon.proc_count(:message_queue_len, 3) puts Depot.Mailer first; Process.info/2 shows it in Depot.MailServer.send_email/2; :recon_trace.calls/2 shows 20 ms for each email, so 50 emails each second for 100 parcels each second. The memory grows: :erlang.memory/0 shows the memory of the processes; :recon.proc_count(:memory, 3) puts Depot.Quotes first; :sys.get_state/1 shows thousands of entries; each key holds :at, the time of the request. The CPU is busy: the operating system shows one busy core; :recon.proc_window(:reductions, 3, 1000) puts Depot.RateTable first, and :file_server_2 second; Process.info/2 shows a call from File.read/1, and :sys.get_state/1 shows about two million failures; the code sends :refresh again at once, with no delay.](images/symptom-to-cause.svg)

For problem 2, read the cache of `Depot.Quotes`:

```console
iex(depot@127.0.0.1)1> :sys.get_state(Depot.Quotes) |> map_size()
3635
iex(depot@127.0.0.1)2> :sys.get_state(Depot.Quotes) |> Map.keys() |> Enum.take(2)
[
  %{at: ~U[2026-12-12 06:13:15.766724Z], from: "SYD", grams: 750, to: "PER"},
  %{at: ~U[2026-12-12 06:13:13.336838Z], from: "SYD", grams: 2000, to: "ADL"}
]
```

The cache has one entry for each request since the start, and each key holds the time of its request. The fix removes `:at` from the key. Section 8 loads the fix into the live node.

For problem 3, read the stack and the state of `Depot.RateTable`:

```console
iex(depot@127.0.0.1)1> Depot.RateTable |> Process.whereis() |> Process.info(:current_stacktrace)
{:current_stacktrace,
 [
   {:gen, :do_call, 4, [file: ~c"gen.erl", line: 243]},
   {:gen_server, :call, 3, [file: ~c"gen_server.erl", line: 1297]},
   {:file, :call, 2, [file: ~c"file.erl", line: 3026]},
   {Depot.RateTable, :handle_info, 2,
    [file: ~c"lib/depot/rate_table.ex", line: 21]},
   {:gen_server, :try_handle_info, 3, [file: ~c"gen_server.erl", line: 2434]},
   {:gen_server, :handle_msg, 3, [file: ~c"gen_server.erl", line: 2420]},
   {:proc_lib, :init_p_do_apply, 3, [file: ~c"proc_lib.erl", line: 333]}
 ]}
iex(depot@127.0.0.1)2> :sys.get_state(Depot.RateTable)
%{path: "rates/current.csv", failures: 1981673, loaded_at: nil}
iex(depot@127.0.0.1)3> File.exists?("rates/current.csv")
false
```

Line 21 of `rate_table.ex` is the `File.read/1` of the rates file. The process failed almost two million times in less than a minute, and the file does not exist. The path is relative to the directory of the node, because the shell runs on the node.

## 7. Trace the Calls of a Live Node

A trace tells the BEAM to send a message for each event of interest. An event is a call of a function, a return, or a message that a process sends or receives. The BEAM sends each trace message to a tracer process, and the tracer prints it. Your code does not change.

![A trace sends a message for each call. A trace needs two settings: a trace flag on the processes, with :dbg.p/2, and a trace pattern on the function, with :dbg.tp/4. Then, for each call of Depot.RateTable.handle_info/2 by Depot.RateTable, the BEAM sends a trace message to the tracer process. The function got about 50,000 calls in one second. Top lane, :dbg with no limit: the tracer formats each message and writes a line to your shell, about 21,000 lines in one second, until :dbg.stop/0. Bottom lane, :recon_trace.calls/2 with a limit of 10: the tracer counts the messages, prints 10 lines and turns the trace off.](images/trace-path.svg)

### `:sys.trace/2` for One OTP Process

`:sys.trace(pid, true)` prints each message that an OTP process gets, and each state after it. The traced process prints each event to its own group leader. In a release, that is the standard output of the node, not your remote shell. The events are in Erlang syntax, and each one holds the whole state. For `Depot.Quotes`, each event holds a cache of thousands of entries.

`:sys.log/2` keeps the events in the memory of the process. You read them with `:sys.log(pid, :get)`, in your shell:

```elixir
iex> {:ok, agent} = Agent.start_link(fn -> 0 end)
iex> :sys.log(agent, true)
:ok
iex> Agent.update(agent, &(&1 + 1))
:ok
iex> {:ok, events} = :sys.log(agent, :get)
iex> length(events)
2
```

One call makes two events: the message in, and the reply out. Turn both tools off with `false` after use.

### `:dbg` and Match Specifications

`:dbg` is the trace tool of OTP, in `runtime_tools`. A trace with `:dbg` has four steps:

| Step | Command | What it does |
| --- | --- | --- |
| 1 | `:dbg.tracer()` | Starts the tracer process, which prints each trace message |
| 2 | `:dbg.p(pid, [:c])` | Sets the flag for calls on one process. `:all` sets it on all processes. |
| 3 | `:dbg.tp(Module, :function, arity, spec)` | Sets the pattern on a function. `:dbg.tpl/4` also catches local calls. |
| 4 | `:dbg.stop()` | Removes all trace flags and trace patterns, and stops the tracer |

The last argument of `tp/4` is a match specification: a list of `{head, guards, actions}`. The head matches the list of arguments. This specification traces only the prices for Perth, and also prints each return value. A call with another city gives no trace message:

```text
:dbg.tp(Depot.Rates, :price, 1, [{[%{to: "PER"}], [], [{:return_trace}]}])
```

Where the lines go depends on where you start the tracer. In a remote shell, `:dbg.tracer/0` prints to the group leader of the shell, so your terminal shows the lines. From other code, it prints to `user`, the standard output of the node. The function `dhandler_default_out/0` in `dbg.erl` of OTP 29 makes this choice.

**Trap:** a pattern with no limit traces each call until you stop it. A trace of `Depot.RateTable.handle_info/2` with `:dbg` ran for one second, with the output to another node, as in a remote shell. The tracer printed 21,266 lines in that second.

The number of lines depends on the function. These are the calls in one second on the node, counted by a tracer that prints nothing:

| Function | Calls in one second |
| --- | --- |
| `Depot.RateTable.handle_info/2` | 50,344 |
| `Depot.Quotes.handle_call/3` | 100 |
| `Depot.MailServer.send_email/2` | 48 |

### `recon_trace`: a Trace With a Limit

`:recon_trace.calls/2` sets the pattern and the flags in one call, and turns the trace off after a number of trace messages:

```console
iex(depot@127.0.0.1)1> :recon_trace.calls({Depot.MailServer, :send_email, :return_trace}, 4)
1
17:13:28.210628 <0.129.0> 'Elixir.Depot.MailServer':send_email(<<"P1697">>, <<"Parcel P1697 costs 550 cents.">>)

17:13:28.231583 <0.129.0> 'Elixir.Depot.MailServer':send_email/2 --> ok

17:13:28.231607 <0.129.0> 'Elixir.Depot.MailServer':send_email(<<"P1698">>, <<"Parcel P1698 costs 1200 cents.">>)

17:13:28.252580 <0.129.0> 'Elixir.Depot.MailServer':send_email/2 --> ok
Recon tracer rate limit tripped.
```

- The `1` is the number of functions that match the pattern.
- Each call took 21 ms, from the call to the return. Therefore the Mailer sends about 50 emails each second, and the traffic asks for 100. This is the cause of problem 1. A cast does not make the sender wait, so the mailbox grows with no limit. The tutorial on process design explains [this behaviour of a cast](../process-design/index.md#9-backpressure-make-the-sender-wait).
- `recon` prints in Erlang syntax. `<<"P1697">>` is the Elixir string `"P1697"`, and `'Elixir.Depot.MailServer'` is the module `Depot.MailServer`.
- After 4 trace messages, the trace stops, and recon prints `Recon tracer rate limit tripped.`

The limit can also be a rate: `{100, 1000}` allows 100 trace messages in each 1,000 ms, and stops the trace above that rate. The option `[{:args, :arity}]` prints the arity in place of the arguments. Use it for a function with large arguments, such as `Depot.Quotes.handle_call/3`, whose third argument is the whole cache. `:recon_trace.clear()` stops all traces of `recon`.

The tracer of `recon` prints to the group leader of the process that called `calls/2`. In a remote shell, that is your terminal.

<details class="deep">
<summary><strong>Deep dive: trace sessions.</strong> OTP 27 adds the module <code>:trace</code>, so that two tools can trace one node at the same time.</summary>

### Trace Sessions

Before OTP 27, a node had one set of trace settings. Two tools that traced at the same time changed the settings of each other. The module `:trace` of OTP 27 makes a session for each tool. A session has its own tracer, its own flags and its own patterns. `:trace.session_destroy/1` removes all settings of the session. `:dbg` can use a session too, with `:dbg.session_create/1`.

This session traces the next process that starts, and gets its call. The table before, with the calls in one second, comes from such a session and a tracer process that only counts:

```elixir
iex> session = :trace.session_create(:example, self(), [])
iex> :trace.function(session, {Depot.Rates, :price, 1}, true, [])
1
iex> :trace.process(session, :new, true, [:call])
0
iex> task = Task.async(fn -> Depot.Rates.price(%{to: "MEL", grams: 2000}) end)
iex> Task.await(task)
1900
iex> receive do
...>   {:trace, _pid, :call, {Depot.Rates, :price, [request]}} -> request.to
...> end
"MEL"
iex> :trace.session_destroy(session)
true
```

The tracer is the shell process itself. The trace is on another process, because a process gets no trace messages for its own calls.

</details>

## 8. Change a Live Node With Care

Each change in this section changes production. Read the state first, and write down what you change.

### Replace the State of a Process

`:sys.replace_state/2` calls a function with the state, and keeps its result as the new state. It waits in the mailbox, the same as `:sys.get_state/1`. This command empties the cache of `Depot.Quotes`:

```elixir
iex> :sys.replace_state(Depot.Quotes, fn _cache -> %{} end)
%{}
```

The memory of the old cache goes away at the next garbage collection of the process. `:erlang.garbage_collect(pid)` starts one at once.

### Change the Log Level of One Module

`Logger.put_module_level/2` changes the level of one module. The other modules keep the level of the node, so you get more logs from one place, not from the whole node:

```elixir
iex> Logger.put_module_level(Depot.RateTable, :debug)
:ok
iex> Logger.get_module_level(Depot.RateTable)
[{Depot.RateTable, :debug}]
iex> Logger.delete_module_level(Depot.RateTable)
:ok
```

`Logger.configure(level: :debug)` changes the level of the whole node.

### Load a Fixed Module Into the Node

The fix for problem 2 removes the time from the key of the cache:

```elixir
def handle_call({:price, request}, _from, cache) do
  key = Map.delete(request, :at)

  case Map.fetch(cache, key) do
    {:ok, cents} ->
      {:reply, cents, cache}

    :error ->
      cents = Depot.Rates.price(request)
      {:reply, cents, Map.put(cache, key, cents)}
  end
end
```

There are two ways to load it into the live node:

- **Paste the whole `defmodule Depot.Quotes` into the remote shell.** The shell compiles the module on the node, and the BEAM loads it.
- **Use `nl/1` from a node on your computer.** In your project with the fix, start a node with `iex --name ops@127.0.0.1 --cookie depot -S mix run --no-start`. Connect it with `Node.connect(:"depot@127.0.0.1")`. Then `nl(Depot.Quotes)` loads your compiled version into each connected node, and returns `{:ok, [{:"depot@127.0.0.1", :loaded, Depot.Quotes}]}`. `nl/2` takes a list of nodes.

`Depot.Quotes` uses the new code at its next message, because a GenServer calls each callback with the name of the module. Before the fix, the cache grew by about 100 entries each second. After the fix, it grew by at most 32 entries in total: one for each city and each weight. The old entries stay in the cache until `:sys.replace_state/2` drops them.

The change lives only in the memory of the node. At the next start, the node loads the `.beam` files of the release again, without the fix. Deploy the fix as usual too.

### Two Versions of One Module

The BEAM keeps two versions of each module: the current version and the old version. When it loads a new version, the current version becomes old. A process that runs code of the old version continues in it, until it makes a call with the name of the module.

![Two versions of one module. Three stages from left to right. Stage 1, load version 1 of Depot.Waiter: the current version is 1, and there is no old version. A process calls Depot.Waiter.wait/0 and waits in receive, in version 1. Stage 2, load version 2: version 2 is current, and version 1 is old. The process still runs version 1, because it waits inside a function of version 1. :erlang.check_process_code/2 returns true, and :code.soft_purge/1 returns false. Stage 3, load version 3: before the load, the BEAM purges version 1, and it kills each process that still runs it. The process stops with the reason :killed. Version 3 is current, and version 2 is old. A call with the module name runs the current version, and a local call stays in its version. A GenServer calls its callbacks with the module name, so it moves to the new version at its next message.](images/two-versions.svg)

In production, two quick loads of one module can therefore kill processes. `:code.soft_purge/1` returns `false` while a process runs the old version, and removes the old version only when no process runs it.

Large Erlang systems can upgrade a whole release on a live node, with `appup` and `relup` files. Most Elixir teams start new nodes with the new release and stop the old nodes, as the [tutorial on Phoenix](../phoenix/index.md#clusters) says.

## 9. Breakpoints in Development

A breakpoint stops one process, not the node. The other processes continue to run. A process that waits for the stopped process reaches its timeout.

### `IEx.break!/4`

`IEx.break!/4` sets a breakpoint on a function in a node that you started with `iex -S mix`. This session ran in the project of the depot, on a node with the name `dev@127.0.0.1`. The typed lines are `IEx.break!(...)`, `Y`, `request.to` and `continue()`:

```console
iex(dev@127.0.0.1)1> IEx.break!(Depot.Quotes, :handle_call, 3)
1
iex(dev@127.0.0.1)2> Request to pry #PID<0.203.0> at Depot.Quotes.handle_call/3 (lib/depot/quotes.ex:13)

   10:
   11:   @impl true
   12:   def handle_call({:price, request}, _from, cache) do
   13:     case Map.fetch(cache, request) do
   14:       {:ok, cents} ->
   15:         {:reply, cents, cache}
   16:

Allow? [Yn] Y
Interactive Elixir (1.20.4) - press Ctrl+C to exit (type h() ENTER for help)

17:19:36.596 [error] GenServer Depot.Traffic terminating
** (stop) exited in: GenServer.call(Depot.Quotes, {:price, %{at: ~U[2026-12-12 06:19:31.592156Z], to: "BNE", from: "SYD", grams: 500}}, 5000)
    ** (EXIT) time out
    (elixir 1.20.4) lib/gen_server.ex:1183: GenServer.call/3
    (depot 0.1.0) lib/depot/traffic.ex:19: Depot.Traffic.ship/1
    (depot 0.1.0) lib/depot/traffic.ex:34: Depot.Traffic.handle_info/2
    (stdlib 8.1.2) gen_server.erl:2434: :gen_server.try_handle_info/3
    (stdlib 8.1.2) gen_server.erl:2420: :gen_server.handle_msg/3
    (stdlib 8.1.2) proc_lib.erl:333: :proc_lib.init_p_do_apply/3
Last message: :ship
State: %{shipped: 0, every: 10}
request.to
"BNE"
continue()
iex(dev@127.0.0.1)3>
```

- The shell asks before it takes over the process. The answer `Y` gives the shell the bindings of the function, such as `request`.
- `Depot.Quotes` stops at the breakpoint. `Depot.Traffic` waits in `GenServer.call/3`, and after 5 seconds it exits with a timeout. Its supervisor starts it again.
- `continue()` lets the process run again. `IEx.remove_breaks/0` removes all breakpoints.

Do not set a breakpoint on a production node. A remote shell can do it, and the process stops for all its callers.

### `dbg/2` and `iex --dbg pry`

`dbg/2` prints the code, the value of each step of a pipe, and the result. It returns the value, so you can add it to the end of a pipe. With `iex --dbg pry -S mix`, each `dbg/2` call in the code stops the process as a breakpoint does.

## 10. Tools With a Window

| Tool | Where it runs | What it shows |
| --- | --- | --- |
| `:observer.start()` | A window on your computer, from a node with the applications `:observer` and `:wx` | The processes, the applications as trees, the ETS tables, and charts of memory and schedulers. Its **Nodes** menu connects it to another node. |
| `observer_cli` | A terminal, on the node or connected to it | The same data as `:observer`, as text. It is a Hex package, built on `recon`. |
| Phoenix LiveDashboard | A browser page of your Phoenix application | Metrics, processes, ETS tables and the request logger. The [tutorial on Phoenix](../phoenix/index.md#16-development-and-observability-tools) shows it. |

A release does not include `:observer` and `:wx`: they need a graphical desktop. Run `:observer` on your computer, in a node with the same cookie, and select the production node in the **Nodes** menu.

## 11. Crash Reports and Crash Dumps

### What a GenServer Crash Report Holds

When a GenServer crashes, Logger writes a crash report. This is the report of `Depot.Mailer` after a cast of `:wrong`, a message that it does not know:

```text
16:54:51.898 [error] GenServer Depot.Mailer terminating
** (FunctionClauseError) no function clause matching in Depot.Mailer.handle_cast/2
    (depot 0.1.0) lib/depot/mailer.ex:12: Depot.Mailer.handle_cast(:wrong, 0)
    (stdlib 8.1.2) gen_server.erl:2460: :gen_server.try_handle_cast/3
    (stdlib 8.1.2) gen_server.erl:2418: :gen_server.handle_msg/3
    (stdlib 8.1.2) proc_lib.erl:333: :proc_lib.init_p_do_apply/3
Last message: {:"$gen_cast", :wrong}
State: 0
```

The report holds the reason, the stack, the last message and the state. For a call, it also holds the process that made the call. With the state and the last message, you can often repeat the crash in a test.

The state can be large, or it can hold personal data. `format_status/1` of section 5 also decides what the crash report shows. A crash of `Depot.Quotes` shows the size of the cache, not the cache:

```text
Last message: {:"$gen_cast", :wrong}
State: %{entries: 1}
```

### Crash Dumps

When the BEAM itself stops because of an error, for example when it cannot get more memory, it writes the file `erl_crash.dump`. The dump holds the reason, the memory, each process with its stack and its mailbox, the ETS tables and the loaded modules. `:erlang.halt/1` with a string also writes a dump. These are the first lines of the dump after `:erlang.halt(~c"depot stopped")`:

```text
=erl_crash_dump:0.5
Sat Dec 12 17:11:30 2026
Slogan: depot stopped
System version: Erlang/OTP 29 [erts-17.1.2] [source] [64-bit] [smp:12:12] [ds:12:12:10] [async-threads:1] [jit]
```

The environment variable `ERL_CRASH_DUMP` sets the path of the dump. The default is `erl_crash.dump` in the directory of the node. `:crashdump_viewer.start/1` opens a dump in a window, from the application `:observer`. The dump is text, so you can also search it: each process starts with a line `=proc:`.

## 12. Safety Rules for Production

| Command | On a production node | Why |
| --- | --- | --- |
| `Process.info(pid, keys)` | Safe | Reads one process, and the process continues |
| `Process.info(pid, :messages)` | Not on a long mailbox | Copies each message into your shell process |
| `Process.list() \|> Enum.map(&Process.info/1)` | No | Builds a large list: 102 MB for 100,000 processes |
| `:recon.proc_count/2`, `:recon.proc_window/3` | Safe | Reads one key of each process, and keeps only the top |
| `:sys.get_state/1` | With care | Waits behind the mailbox, up to 5 seconds, and copies the whole state into your shell |
| `:sys.replace_state/2` | With care | Changes the data of production |
| `:sys.trace(pid, true)` | No | Writes each event, with the whole state, to the log of the node |
| `:dbg` with no limit | No | Prints one line for each call: 21,266 lines in one second for `Depot.RateTable.handle_info/2` |
| `:recon_trace.calls/2` with a limit | Safe | Stops the trace at the limit |
| `IEx.break!/4`, `IEx.pry/0` | No | Stops a process, and its callers reach their timeouts |
| A loaded module | With care | Lasts until the next restart. A third quick load kills the processes in the oldest version. |
| `System.halt/0`, `:init.stop/0` | No | Stops the target node, not your node |
| The end of the input of `iex --remsh` | No | Stops the target node. Use `bin/depot rpc` from a script. |

## 13. Traps for Each Background

### From Python

- A breakpoint stops one process, not the program. The callers of that process reach their timeouts (section 9).
- `py-spy dump` shows the stacks of the threads. On the BEAM, sort the processes first, then read the stack of one (section 6).
- A remote shell runs your code inside production. The end of its input stops the node (section 3).

### From Go

- `dlv attach` stops the program. `:sys.get_state/1` does not stop the node, but it waits behind the mailbox of a busy process (section 5).
- `pprof` measures CPU time. The BEAM counts work in reductions, and `:recon.proc_window/3` sorts by them. The CPU that the operating system shows can be much higher than `:scheduler.utilization/1` (section 6).
- A mailbox has no limit. `Depot.Mailer` had 1,647 messages after 30 seconds. Sort by `:message_queue_len` first (section 6).

### From C#

- `dotnet-dump` analyses a copy of the process at one time. A remote shell reads the live node. A crash dump is the BEAM version of a dump (section 11).
- The debugger of Visual Studio stops all threads at a breakpoint. `IEx.break!/4` stops one process (section 9).
- A module that you load into the node lasts only until the next restart of the node. The release on the disk still has the old code (section 8).

### For Everyone

- Add `:runtime_tools` to `extra_applications`, and `recon` to the dependencies, before you need them. A release has only the code that you built into it (section 6).
- A trace has no limit until you stop it. Use `:recon_trace.calls/2` with a limit (section 7).
- `:sys.trace/2` and the default tracer of `:dbg` outside a shell print to the standard output of the node, not to your shell (section 7).

## 14. Quick Reference

| Task | Command |
| --- | --- |
| Connect a remote shell | `iex --name ops@127.0.0.1 --cookie COOKIE --remsh depot@127.0.0.1` |
| Connect to a release with the name `depot` | `bin/depot remote` |
| Run one command | `bin/depot rpc "IO.inspect(...)"`, `elixir --rpc-eval NODE "EXPR"` |
| Leave the remote shell | Ctrl+G, then `q` and Enter |
| List the nodes of a host | `epmd -names` |
| Find a process | `Process.whereis/1`, `Registry.lookup/2`, `pid/1`, `Supervisor.which_children/1` |
| Read a process | `Process.info(pid, [:memory, :message_queue_len, :current_stacktrace])` |
| Read the state | `:sys.get_state/1`, `:sys.get_status/1` |
| The memory of the node | `:erlang.memory/0` |
| The CPU of the schedulers | `:scheduler.utilization(1)` |
| Sort the processes | `:recon.proc_count(:memory, 5)`, `:recon.proc_count(:message_queue_len, 5)` |
| Find the busy processes now | `:recon.proc_window(:reductions, 5, 1000)` |
| Trace calls with a limit | `:recon_trace.calls({Module, :function, :return_trace}, 10)` |
| Stop all traces | `:recon_trace.clear()`, `:dbg.stop()` |
| Change the state | `:sys.replace_state(pid, fun)` |
| Change the log level of one module | `Logger.put_module_level(Module, :debug)` |
| Load a module into all connected nodes | `nl(Module)` |
| Set a breakpoint in development | `IEx.break!(Module, :function, arity)` |

## 15. Next Steps

### Resources

- [Erlang in Anger](https://www.erlang-in-anger.com/) by Fred Hébert: a free book about Erlang systems in production. Chapters 4 to 9 cover remote shells, memory, CPU and traces.
- [The documentation of `recon`](https://ferd.github.io/recon/): `recon`, `recon_trace` and `recon_alloc`.
- [Debugging](https://hexdocs.pm/elixir/debugging.html) in the guides of Elixir: `IO.inspect/2`, `dbg/2`, breakpoints and `:observer`.
- The Erlang documentation of [`dbg`](https://www.erlang.org/doc/apps/runtime_tools/dbg.html), [`sys`](https://www.erlang.org/doc/apps/stdlib/sys.html) and [`trace`](https://www.erlang.org/doc/apps/kernel/trace.html).
- [Releases](https://hexdocs.pm/mix/Mix.Tasks.Release.html) in the documentation of Mix: the commands of `bin/depot`, the cookie and the node name.
