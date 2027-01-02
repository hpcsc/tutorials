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

This tutorial starts with one small process and one shell that looks into it. Then it follows one problem of a live application from the symptom to the line of code: emails arrive late. After that, each section takes one part of this search and goes deeper. Two other problems of the same application, a memory that grows and a busy CPU, show the tools that the first search did not need. You also learn which commands are safe in production, and which commands can stop the application.

<!--more-->

To follow the text, you must be able to read simple Elixir code, and you must know how to start `iex`, the Elixir shell. The links to other tutorials give more detail, but you can skip them.

The text does not cover metrics and alerts that run all the time, profilers such as `fprof` and `eprof`, or a crash in C code that the node loads.

The outputs come from Elixir 1.20.4, Erlang/OTP 29.1 and `recon` 2.5.6, a library for nodes in production.

## Contents

1. [What Live Inspection Is](#1-what-live-inspection-is)
2. [One Problem From the Symptom to the Cause](#2-one-problem-from-the-symptom-to-the-cause)
3. [Connect a Shell to a Live Node](#3-connect-a-shell-to-a-live-node)
4. [Find a Process](#4-find-a-process)
5. [Read a Process Without a Stop](#5-read-a-process-without-a-stop)
6. [The Memory Grows](#6-the-memory-grows)
7. [The CPU Is Busy](#7-the-cpu-is-busy)
8. [Trace the Calls of a Live Node](#8-trace-the-calls-of-a-live-node)
9. [Change a Live Node With Care](#9-change-a-live-node-with-care)
10. [Breakpoints in Development](#10-breakpoints-in-development)
11. [Tools With a Window](#11-tools-with-a-window)
12. [Crash Reports and Crash Dumps](#12-crash-reports-and-crash-dumps)
13. [Safety Rules for Production](#13-safety-rules-for-production)
14. [Live Inspection Next to Other Tools](#14-live-inspection-next-to-other-tools)
15. [Quick Reference](#15-quick-reference)
16. [Next Steps](#16-next-steps)

## 1. What Live Inspection Is

### The Problem

A web application runs in production. Each day it gets slower, and a restart makes it fast again. The logs show nothing, because nobody wrote a log line for this problem. To learn more, you can add log lines and deploy, but this way has two costs:

- You must guess the place of the problem before you write the log line.
- A deploy starts the application again, so the problem goes away at the moment when you can look at it.

Live inspection is another way. The application continues to serve its users, and you ask it questions while it runs: which part uses the most memory, what does this part do now, and what data does it hold?

### Nodes and Processes

The BEAM is the virtual machine that runs Elixir and Erlang code. One BEAM that runs, with the application in it, is a **node**. When you start `iex`, you also start a node.

All code of a node runs in **processes**. A process of the BEAM is not a process of the operating system. It is small, so one node can run many thousands of them. Each process has these parts:

- **A pid**, its ID, such as `#PID<0.129.0>`. A process can also have a name.
- **A state**, the data that it holds in its own memory.
- **A mailbox**, a queue of messages from other processes. The process handles one message at a time.

An Elixir application is a group of such processes. You can therefore ask about one process, and the others continue to run. The [tutorial on Elixir](../elixir/index.md#9-processes-and-messages) explains processes and messages in detail.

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

The counter above lives in the node of your own shell, but the application in production is another node, on a server. A **remote shell** is a shell in your terminal that runs each line on another node.

Two nodes can connect when each one has a name, and both have the same **cookie**, a shared password. You can try this on one computer. In a first terminal, start a node with the name `demo`, and a counter in it:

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

The prompt in the second terminal shows `demo`, and `node/0` returns `demo`. So you type on one node, and the line runs on the other node:

![A remote shell. You type a line in a terminal of the node ops. The line goes to a shell process on the node demo, and this process runs it. It asks the process :counter for its state, and the result goes back to your terminal. System.halt/0 also runs on demo, so it stops demo and not ops.](steps/remote-line.svg)

To leave the remote shell, press Ctrl+G, type `q` and press Enter. This stops `ops`, and `demo` continues to run.

You can now look into a process of another node. But you knew the name of the counter, and you started it yourself. In production, you only know that something is slow, and the node runs hundreds of processes.

## 2. One Problem From the Symptom to the Cause

This section follows one such search, from the complaint of a customer to the line of code. It needs a remote shell and three commands.

### The Symptom

`Depot` is an application for a parcel depot. It ships 100 parcels each second, and it sends one email to the customer for each parcel. Now customers complain: the email arrives long after the parcel ships, and the delay grows. The log of the application shows no error.

The application runs on a node with the name `depot@127.0.0.1`. The outputs come from a recorded session on this node, about 30 seconds after its start. The pids, sizes and times belong to that session, so your own nodes show other numbers.

### Step 1: Connect

The command is the same as in section 1, with the name and the cookie of this node:

```console
iex --name ops@127.0.0.1 --cookie depot --remsh depot@127.0.0.1
```

The prompt changes to `iex(depot@127.0.0.1)1>`. Each line now runs inside the application.

### Step 2: Find the Process

Work that waits is in a mailbox, because a process handles one message at a time. The first question is therefore: which process has the longest mailbox?

`recon` is a library with tools for nodes in production, and the application has it as a dependency. `:recon.proc_count/2` sorts all processes by one key, and returns the first ones. The key `:message_queue_len` is the number of messages in the mailbox:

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
```

Each entry holds the pid, the number of messages, and some facts about the process. The first process has the name `Depot.Mailer`, and 1,647 messages wait in its mailbox. The second process has 0 messages, so no other process has a queue. The search has one candidate.

### Step 3: See What the Process Does Now

`Process.info/2` reads facts about one process. Ask the Mailer for its status and for its stack, the list of the calls that it is in:

```console
iex(depot@127.0.0.1)2> Depot.Mailer |> Process.whereis() |> Process.info([:message_queue_len, :status, :current_stacktrace])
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

The first line of the stack is the current call, and each line after it is the caller of the line before. The Mailer is in `Process.sleep/1`, inside `Depot.MailServer.send_email/2`, inside its own function `handle_cast/2`. So the Mailer is not idle: it sends an email at this moment. In this application, the sleep stands in for the answer of a real mail server.

One look cannot tell if the Mailer hangs in this call, or if it sends emails slowly.

### Step 4: Measure One Call

`:recon_trace.calls/2` prints the calls of a function while the node runs, and you do not change the code. This command prints the calls of `send_email` with the return values, and stops after 4 messages:

```console
iex(depot@127.0.0.1)3> :recon_trace.calls({Depot.MailServer, :send_email, :return_trace}, 4)
1
17:13:28.210628 <0.129.0> 'Elixir.Depot.MailServer':send_email(<<"P1697">>, <<"Parcel P1697 costs 550 cents.">>)

17:13:28.231583 <0.129.0> 'Elixir.Depot.MailServer':send_email/2 --> ok

17:13:28.231607 <0.129.0> 'Elixir.Depot.MailServer':send_email(<<"P1698">>, <<"Parcel P1698 costs 1200 cents.">>)

17:13:28.252580 <0.129.0> 'Elixir.Depot.MailServer':send_email/2 --> ok
Recon tracer rate limit tripped.
```

The `1` is the number of functions that match. The last line says that the trace reached its limit of 4 messages and stopped. The output uses the syntax of Erlang: `<<"P1697">>` is the string `"P1697"`, and `'Elixir.Depot.MailServer'` is the module `Depot.MailServer`.

Look at the times. The Mailer sent the email for parcel `P1697` and got `ok` after 21 ms. Then it started with parcel `P1698`, which also took 21 ms.

The Mailer does not hang: it sends one email after the other, about 50 each second. But the depot ships 100 parcels each second, so about 50 more messages stay in the mailbox each second. An email that enters the mailbox now waits behind 1,647 others, which takes about 35 seconds, and this time grows. This is the cause of the late emails.

### Step 5: Read the Code

Three commands told you which lines to read. This is the process:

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

`Depot.Mailer` is a GenServer: a process that waits for messages and runs a callback function for each one. For each parcel, the application calls `notify/2`, which sends a **cast**. A cast is a message whose sender does not wait for an answer. The callback `handle_cast/2` sends the email, and only then the process takes the next message.

`Depot.MailServer` stands in for a mail server that needs 20 ms for each email:

```elixir
defmodule Depot.MailServer do
  @reply_time 20

  def send_email(_parcel_id, _text) do
    Process.sleep(@reply_time)
    :ok
  end
end
```

Each line of this code is correct, and no line fails. Therefore no log line shows the problem. Only the numbers show it: 100 messages in and 50 out. To fix it, let more than one process send emails, or make the sender wait. The [tutorial on process design](../process-design/index.md#8-backpressure-make-the-sender-wait) explains how.

### Try It on a Node of Your Own

These two modules are all that you need to repeat the search. Start a node, and install `recon` in it:

```console
$ iex --name demo@127.0.0.1 --cookie secret
iex(demo@127.0.0.1)1> Mix.install([{:recon, "~> 2.5"}])
:ok
```

Paste `Depot.MailServer` and `Depot.Mailer` into this shell. Then start the Mailer and send it 3,000 messages:

```console
iex(demo@127.0.0.1)4> Depot.Mailer.start_link([])
{:ok, #PID<0.297.0>}
iex(demo@127.0.0.1)5> Enum.each(1..3000, &Depot.Mailer.notify("P#{&1}", 550))
:ok
```

The Mailer needs about one minute for these messages. Run the last line again when its mailbox is empty. Open a remote shell to this node from a second terminal, and run the commands of steps 2 to 4.

### Where Each Section Goes Deeper

Each command of this search ran in the node that serves the customers. These three were safe: two of them read a few facts, and the third stopped after 4 messages. Not every command is safe. A command can copy a large state, wait for a busy process, or print thousands of lines each second. The next sections take one part of the search at a time, and give the cost of each command:

| Part of the search | The question | Where |
| --- | --- | --- |
| Connect | What do two nodes need, and how do you leave? | Section 3 |
| Find the process | How does the sort work, and which process is behind a pid? | Section 4 |
| Read the process | What else can you read, and when does your shell wait? | Section 5 |
| Another symptom | What do you sort by when the memory grows or the CPU is busy? | Sections 6 and 7 |
| Measure a call | How does a trace work, and why does it need a limit? | Section 8 |
| The fix | Can you change the node without a deploy? | Section 9 |

Sections 10 to 12 show breakpoints, tools with a window, and what stays after a crash. Section 13 collects the rules for production.

The depot has more processes than the two modules of this section. You can read the examples that use them, but you cannot run them on your own node. The commands work on each node: use the names and the pids of your own processes.

The search started with a shell that opened at once, because both nodes ran on one computer. A production node runs on a server, and there the same command can fail.

## 3. Connect a Shell to a Live Node

To find out why the command of step 1 fails, you must know what the two nodes need. This section shows that first, then the same connection for a release, and then how to leave without damage to the node.

### Names, Cookies and epmd

A node accepts connections from other nodes only when it has a name. Three things must work for a connection:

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

**Trap:** the cookie gives full access, and it does not encrypt the data. A node with the cookie can run any code on the node. The connection between two nodes is the **distribution** of Erlang. It sends its data over plain TCP, unless you configure TLS with `-proto_dist inet_tls`. Keep the cookie secret, and do not open the distribution ports to the internet.

<details class="deep">
<summary><strong>Deep dive: why the nodes use 127.0.0.1.</strong> Short host names, DNS, and a name that works on one computer with no network setup.</summary>

### Why the Nodes Use 127.0.0.1

`--sname depot` gives the node the name `depot@` and the short host name of the computer. Another node must resolve that host name to connect. On the computer of the recorded sessions, the short host name resolved to the address of a VPN. Each connection between two nodes failed, and `Node.connect/1` returned `false`.

`--name depot@127.0.0.1` gives a long name with an IP address. The nodes need no DNS, so the commands of this tutorial work on one computer with no setup. In production, use the host name or the IP address that the other nodes can reach. A node with a short name cannot connect to a node with a long name. Therefore all nodes of a cluster use the same kind of name.

</details>

### A Remote Shell With `iex --remsh`

Look at the command of step 1 again:

```console
iex --name ops@127.0.0.1 --cookie depot --remsh depot@127.0.0.1
```

The command starts a second node, `ops@127.0.0.1`, on your computer. That node connects to the target, `depot@127.0.0.1`, and starts an IEx shell process there. The prompt shows the name of the target, `iex(depot@127.0.0.1)1>`.

Each line that you type runs on the target. The output goes back to the group leader of the shell, which is on your node. The **group leader** is the process that reads the input and prints the output for other processes:

![A remote shell: your node reads the lines, the target node runs them. Two computers. On the left, your computer runs the node ops@127.0.0.1 from the command iex --name ops@127.0.0.1 --cookie COOKIE --remsh depot@127.0.0.1. Its group leader reads the keys and prints each result in your terminal. On the right, the server runs epmd on port 4369 and the node depot@127.0.0.1 with the IEx shell process and the application. Step 1: ops asks epmd for the port of the name depot. Step 2: ops opens a TCP connection to that port, and both nodes check that they have the same cookie. Step 3: ops starts an IEx shell process on depot. Step 4: each line that you type goes to that shell process, and depot runs it. Step 5: each result and each IO.puts goes back to the group leader on ops. The shell process runs inside depot, so System.halt/0 in the shell stops depot, and the end of the input of the shell stops depot too.](images/remote-shell.svg)

This session ran on a target with the name `depot_remsh@127.0.0.1`:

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
53690
$ _build/prod/rel/depot/bin/depot rpc "Process.info(Process.whereis(Depot.Mailer), :message_queue_len)"
$ _build/prod/rel/depot/bin/depot rpc "IO.inspect(Process.info(Process.whereis(Depot.Mailer), :message_queue_len))"
{:message_queue_len, 278}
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
| `bin/depot stop` | Stops the node. First, the processes of the application stop, one after the other |

The release reads the cookie from `RELEASE_COOKIE`, or from the file `releases/COOKIE`, which `mix release` writes with a random value. By default, a release uses a short name: `RELEASE_DISTRIBUTION` and `RELEASE_NODE` change that. The [tutorial on Phoenix](../phoenix/index.md#run-a-release) builds a release of a web application.

### Leave the Shell and Keep the Node Alive

When the search is over, you leave the shell. In a shell of your own node, `System.halt()` is one way to do this. In the remote shell, the same line gives this output:

```text
iex(depot@127.0.0.1)1> System.halt()
*** ERROR: Shell process terminated! (^G to start new job) ***
```

The shell process runs inside the target, so this line stopped the node `depot` with all its processes. Your own node still runs. These are the ways to stop production by mistake:

- `System.halt/0`, `System.stop/0` and `:init.stop/0` stop the target node, not your node.
- **The end of the input stops the target node.** This happens when a script sends lines through a pipe to `iex --remsh`. When the pipe ends, the shell prints `*** ERROR: Shell process terminated! Read EOF ***`, and the target node stops. `bin/depot remote` of a release does the same. A remote shell of `erl -remsh` does not stop the target at the end of its input. Ctrl+D in the terminal is not the end of the input: the shell and the target node continue to run.

To leave a remote shell, press Ctrl+G, type `q` and press Enter. Ctrl+G opens the menu of the shell on your node, and `q` stops your node. Ctrl+C also acts on your node: it opens the break menu of your BEAM, and `a` and Enter stop your node. The target also continues to run when the process of the remote shell gets `kill -TERM` or `kill -9`.

For one command from a script, use `bin/depot rpc` or `elixir --rpc-eval`. They run the expression, and the node continues to run:

```console
elixir --name rpc@127.0.0.1 --cookie depot --rpc-eval depot@127.0.0.1 "IO.inspect(Process.info(Process.whereis(Depot.Mailer), :message_queue_len))"
```

You can now open a shell on a node, and leave it without damage. In the shell, step 2 found the Mailer with a command of `recon`. On a node without this library, the command fails, and you have only what Elixir and Erlang give you.

## 4. Find a Process

This section first does the sort of step 2 without a library, and shows what `recon` adds to it. Then it shows how to find out which process is behind a pid, and how to find one of many processes that have no name.

### Sort All Processes by One Key

`Process.list/0` returns all pids, and `Process.info/2` reads one key of each process. Together they make the sort of step 2, without a library. This line sorts by memory:

```console
iex(depot@127.0.0.1)1> (for pid <- Process.list(), {:memory, bytes} <- [Process.info(pid, :memory)], do: {bytes, pid}) |> Enum.sort(:desc) |> Enum.take(3)
[{1945472, #PID<0.128.0>}, {775856, #PID<0.129.0>}, {689488, #PID<0.50.0>}]
```

A process can stop between the two calls, and then `Process.info/2` returns `nil`. The pattern `{:memory, bytes}` skips these processes.

Ask for one key, and keep only the top of the list. `Process.info/1` with all keys of each process builds a large list in your shell process. On a node with 100,000 processes, this list used 102 MB and took 180 ms.

### `recon` Adds the Names

The list above has only pids. `:recon.proc_count/2` of step 2 does the same sort, and adds the name, the current function and the initial call of each process. It reads one key of each process and keeps only the top of the list in memory, so it is safe on a large node.

A release has only the code that you built into it. Add `recon` to the dependencies before you need it:

```elixir
defp deps do
  [
    {:recon, "~> 2.5"}
  ]
end
```

### From a Pid to a Name

Without `recon`, you have only the pid. The sort by memory put `#PID<0.128.0>` first. To find out which process this is, ask the supervisor of the application. A **supervisor** is a process that starts other processes, and starts one again after a crash. It knows its children:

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
```

`#PID<0.128.0>` is `Depot.Quotes`. The list is in the reverse order of the start. It also shows the other parts of the depot:

| Process | What it does |
| --- | --- |
| `Depot.Traffic` | Every 10 ms, it ships a parcel: it starts a `Depot.Parcel`, asks `Depot.Quotes` for a price, and sends a message to `Depot.Mailer` |
| `Depot.Mailer` | Sends one email for each parcel |
| `Depot.Quotes` | Calculates the price of a parcel, and keeps each price in a cache |
| `Depot.RateTable` | Reads the rate for each city from a file into the table `:depot_rates`. This is an ETS table: a table in memory that all processes of the node can read |
| `Depot.ParcelSupervisor` | Starts one `Depot.Parcel` process for each parcel. Each one stops after 2 seconds, so about 200 run at a time |
| `Depot.Parcels` | A `Registry`: a table that gives the pid for a key, here the ID of a parcel |

The diagram shows how they work together. It also has `:file_server_2`, a process of Erlang that reads files for other processes. `one_for_one` means that the supervisor starts only the child again that crashed:

![The supervision tree of the depot. Depot.Supervisor, with the strategy one_for_one, has six children: the Registry Depot.Parcels, the DynamicSupervisor Depot.ParcelSupervisor with about 200 Depot.Parcel processes under it, Depot.RateTable, Depot.Quotes, Depot.Mailer and Depot.Traffic. Every 10 ms, Depot.Traffic starts a parcel, calls Depot.Quotes for a price and casts a message to Depot.Mailer. Depot.Mailer calls Depot.MailServer.send_email/2, which takes 20 ms for each email. Depot.RateTable reads the rates file through :file_server_2. It owns the ETS table :depot_rates, and Depot.Quotes reads the rates from it.](images/depot-tree.svg)

### One of Many Processes

The 200 parcels have no name, and `which_children/1` of `Depot.ParcelSupervisor` shows each one as `:undefined`. Use the `Registry` for them. It knows how many parcels there are:

```console
iex(depot@127.0.0.1)1> Registry.count(Depot.Parcels)
200
```

It also finds one parcel from its ID. `Depot.Parcel.start/1` starts the process of one parcel:

```elixir
iex> {:ok, pid} = Depot.Parcel.start("P7")
iex> Registry.lookup(Depot.Parcels, "P7") == [{pid, nil}]
true
```

Sometimes you have only a pid, and no supervisor or registry that you know. A process that `proc_lib` starts, such as a GenServer, a supervisor or a task, keeps two keys in its process dictionary, a small store of keys and values inside each process. `$initial_call` is the function that started it. `$ancestors` lists the process that started it, then the process that started that one, up to the application master. The application master is the process of Erlang that starts an application. The two keys tell you where an unknown pid comes from:

```elixir
iex> {:ok, pid} = Depot.Parcel.start("P8")
iex> {:dictionary, dictionary} = Process.info(pid, :dictionary)
iex> dictionary[:"$initial_call"]
{Depot.Parcel, :init, 1}
iex> dictionary[:"$ancestors"] |> Enum.take(2)
[Depot.ParcelSupervisor, Depot.Supervisor]
```

The third ancestor is the pid of the application master of `:depot`. A process from a plain `spawn/1` has neither key.

### All Ways to a Process

| You have | Command |
| --- | --- |
| A registered name | `Process.whereis(Depot.Mailer)`, or the name itself in most functions |
| A key in a `Registry` | `Registry.lookup(Depot.Parcels, "P7")` |
| A pid from a log line | `pid("0.129.0")` or `pid(0, 129, 0)`, helpers of IEx |
| A supervisor | `Supervisor.which_children(Depot.Supervisor)` |
| Nothing | `:recon.proc_count/2` or `Process.list/0`, and a sort |

Each way ends with a pid or a name. This tells you where to look, and not what the process does at this moment or which data it holds.

## 5. Read a Process Without a Stop

Step 3 read three facts about the Mailer, and the Mailer did not stop. This section shows the other facts. Then it asks for the one thing that `Process.info/2` cannot give: the state.

### The Facts of `Process.info/2`

`Process.info/2` takes the keys that you need as a list. The keys that help most:

| Key | What it returns |
| --- | --- |
| `:memory` | The bytes of the process: its heap, its stack, its mailbox and its internal data |
| `:message_queue_len` | The number of messages in the mailbox |
| `:status` | `:running`, `:runnable`, `:waiting` or another status |
| `:current_function` | The function that the process runs now |
| `:current_stacktrace` | The stack of calls, the current call first |
| `:reductions` | The work of the process since it started |
| `:links`, `:monitors` | The processes that this one is linked to, and the processes that it monitors. Both tell a process that another one stopped |
| `:dictionary` | The process dictionary, with `$ancestors` and `$initial_call` |
| `:registered_name` | The name, or `[]` |
| `:binary` | The large binaries that the process refers to |
| `:messages` | A copy of each message in the mailbox. On a long mailbox, this copies a lot of memory into your shell. |

`Process.info/1` returns many of them, but it leaves out `:memory`:

```elixir
iex> Process.info(self()) |> Keyword.has_key?(:memory)
false
iex> {:memory, bytes} = Process.info(self(), :memory)
iex> bytes > 0
true
```

These facts come from the BEAM. It reads them without a message to the process, so you get them at once, also from a busy process.

### The State Waits Behind the Mailbox

Section 1 read the state of a counter with `:sys.get_state/1`. The state is a value inside the code of the process, and the BEAM does not know which value it is. So the process itself must answer. `:sys.get_state/1` sends a message to the process and waits for the answer. Ask the Mailer, which has a long mailbox:

```console
iex(depot@127.0.0.1)1> :sys.get_state(Depot.Mailer)
** (exit) exited in: :sys.get_state(Depot.Mailer)
    ** (EXIT) time out
```

The request goes to the end of the mailbox, and the Mailer answers only after all messages before it. After 5 seconds, the shell stops the wait:

![A request for the state waits behind the mailbox. Process.info/2 gets the number of messages from the BEAM at once. :sys.get_state/1 puts a message at the end of the mailbox of Depot.Mailer, behind 299 messages of 20 ms each. After 5 seconds the shell stops the wait and exits with time out. The Mailer reaches the request later, and nobody waits for its answer.](steps/state-behind-mailbox.svg)

The time depends on the length of the mailbox. These are the times of both calls, with two lengths of the mailbox of `Depot.Mailer`:

| Messages before the request | `Process.info(pid, :message_queue_len)` | `:sys.get_state(Depot.Mailer)` |
| --- | --- | --- |
| 99 | 3 µs | returned the state after 2.2 s |
| 299 | 11 µs | exited after 5.0 s with `time out` |

The exit ends only the wait of your shell. The Mailer continues to work, and it handles the request later. `:sys.get_state/2` takes a longer timeout as its second argument. Use it with care: your shell waits for the whole time.

### What Else an OTP Process Answers

OTP is the set of libraries that comes with Erlang. It has the code for the common kinds of processes, such as a GenServer or a supervisor. Each process of this kind answers all requests of the module `:sys`:

| Function | What it does |
| --- | --- |
| `:sys.get_state/1` | Returns the state of the process, the same value as the last argument of each callback |
| `:sys.get_status/1` | Returns the state and more: the process dictionary, the parent and the status |
| `:sys.statistics/2` | Counts the messages and the reductions after you turn it on |
| `:sys.log/2` | Keeps the last events of the process in memory |
| `:sys.replace_state/2` | Changes the state with a function |

For example, `:sys.statistics/2` counts the messages of a process from the moment when you turn it on:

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

All of these wait behind the mailbox too. For a process with a long mailbox, use `Process.info/2` first.

The late emails had a clear sign: a long mailbox. But a process with an empty mailbox can also cause a problem, and then the sort of step 2 does not find it.

## 6. The Memory Grows

The second problem of the depot is of this kind. The memory of the node grows by a few megabytes each minute, and the number of parcels stays the same. This section goes the same way as section 2, with other commands: first the process, then what it holds, then the code.

### Which Memory Grows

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

Run the command two times, some minutes apart, and compare. When `:processes` grows, look for one large process or for too many processes. When `:ets` grows, look at the tables. When `:binary` grows, look for large binaries, as the end of this section shows. On this node, `:processes` grows. In one run, it was 17 MB after 30 seconds, and 22 MB one minute later.

### Which Process Is Large

The sort by hand in section 4 put `Depot.Quotes` first. `recon` shows the same, with the names:

```console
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

`Depot.Quotes` uses 1.9 MB after about 30 seconds. `Depot.Mailer` is second, because its mailbox holds 1,647 messages.

### What the Process Holds

The memory of a GenServer is mostly its state. `Depot.Quotes` keeps prices in a cache, and the cache is a map. Its mailbox is empty, so it answers at once:

```console
iex(depot@127.0.0.1)3> :sys.get_state(Depot.Quotes) |> map_size()
3635
iex(depot@127.0.0.1)4> :sys.get_state(Depot.Quotes) |> Map.keys() |> Enum.take(2)
[
  %{at: ~U[2026-12-12 06:13:15.766724Z], from: "SYD", grams: 750, to: "PER"},
  %{at: ~U[2026-12-12 06:13:13.336838Z], from: "SYD", grams: 2000, to: "ADL"}
]
```

The cache has one entry for each request since the start: 100 each second. Look at the keys. Each key holds `at`, the time of the request. No two requests have the same time, so no two keys are the same. Each request adds an entry, and no request ever finds one.

`:sys.get_state/1` copies the whole state into your shell process. Here, the state is a few megabytes at most. A cache of a few gigabytes makes the memory of the node grow by the same size again.

### The Code of the Cache

The code uses the whole request as the key:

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

`Depot.Rates.price/1` reads the rate of the city from the table `:depot_rates`, and multiplies it by the weight of the parcel. The time has no effect on the price, so it does not belong in the key. Section 9 removes it while the node runs.

### Show a Summary of a Large State

The author of a GenServer can make a large state cheap to read. The callback `format_status/1` decides what `:sys.get_status/1` shows. `Depot.Quotes` shows the number of entries in place of the whole cache:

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

`:sys.get_state/1` does not use `format_status/1`. It always returns the whole state.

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

The cache explains why the memory grows, but it does not explain the CPU. The operating system shows the node at about 100% of one core, and 100 prices each second are not that much work.

## 7. The CPU Is Busy

This is the third problem of the depot. The two sorts do not find it, because its process has a short mailbox and uses little memory. This section measures work, and not messages or memory.

### The CPU of the Whole Node

A **scheduler** is a thread of the BEAM that runs processes. `:scheduler.utilization/1` measures the part of the time that each scheduler runs code, during the given number of seconds. If your node does not know this function, the end of this section shows how to add it:

```console
iex(depot@127.0.0.1)1> :scheduler.utilization(1) |> Enum.take(4)
[
  {:total, 0.007133350717173132, ~c"0.7%"},
  {:weighted, 0.014266701434346264, ~c"1.4%"},
  {:normal, 1, 0.15773091612679954, ~c"15.8%"},
  {:normal, 2, 0.01342639277982797, ~c"1.3%"}
]
```

The node has 12 normal schedulers, and only scheduler 1 is busy. This number does not show the whole cost of the problem. The operating system showed the node at 108% CPU, and `:scheduler.utilization(1)` showed 0.7% in total. Two things are not in its result.

The first one is the work of the **dirty I/O schedulers**. They are other threads of the BEAM, for long work such as file reads. `:scheduler.sample_all/0` takes a sample that includes them. This line shows the busiest one in one second:

```console
iex(depot@127.0.0.1)2> before = :scheduler.sample_all(); Process.sleep(1000); :scheduler.utilization(before) |> Enum.filter(&(elem(&1, 0) == :io)) |> Enum.max_by(&elem(&1, 2))
{:io, 27, 0.16595512719528369, ~c"16.6%"}
```

The second one is the wait of a thread that has no work. Such a thread runs in a loop for a short time before it sleeps, so that it can start new work fast. The operating system counts this loop as CPU time, and `:scheduler` does not. The flags `+sbwt none +sbwtdcpu none +sbwtdio none` of the BEAM turn the loop off. These numbers come from three runs for each row, and 100% is one core:

| | The operating system | All threads of the BEAM together |
| --- | --- | --- |
| With the loop | 96% to 100% | 31% to 34% |
| Without the loop | 72% to 88% | 56% to 67% |

So the loop is a large part of the difference, but not all of it.

The dirty I/O scheduler gives the clue: something on this node reads or writes files all the time. To find the process, use another measure.

### Which Process Works Now

The BEAM counts the work of each process in **reductions**. One reduction is about one function call. `:recon.proc_window/3` reads the reductions of each process two times, here 1,000 ms apart, and sorts by the difference:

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

`Depot.RateTable` did 3.6 million reductions in one second. `:file_server_2` is second. It is a process of OTP: `File.read/1` sends it a call, and it reads the file. Therefore the loop of one process keeps a second process busy too.

`:recon.proc_count/2` can also sort by `:reductions`, but it reads the total since the start of each process. A process that did much work an hour ago then comes first. For the work of this moment, use `proc_window/3`. It has the same low cost as `proc_count/2`.

### What the Process Does

Read the stack and the state of `Depot.RateTable`, and check the file that the state names:

```console
iex(depot@127.0.0.1)2> Depot.RateTable |> Process.whereis() |> Process.info(:current_stacktrace)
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
iex(depot@127.0.0.1)3> :sys.get_state(Depot.RateTable)
%{path: "rates/current.csv", failures: 1981673, loaded_at: nil}
iex(depot@127.0.0.1)4> File.exists?("rates/current.csv")
false
```

The process calls `File.read/1` from its `handle_info/2`. It failed almost two million times in less than a minute, because the file does not exist. The path is relative to the directory of the node, because the shell runs on the node.

`:sys.get_state/1` returned at once. This process is busy, but it handles each message in about 20 microseconds, so its mailbox stays short.

### The Code of the Loop

Line 21 of `rate_table.ex` is the `File.read/1` in this function:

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

After a good read, the process reads the file again in one minute. After a failure, it sends the message `:refresh` to itself at once, with no delay, and so it tries again as fast as it can. The prices still worked, because the process puts default rates into the table when it starts. With the file in its place, the operating system showed the node at 1.2% CPU. The fix for the code is a delay after a failure too.

### The Tools Must Be in the Release

The first command of this section can fail on your node. `:scheduler` is in the application `runtime_tools`, and so are the trace tools of OTP. Mix puts into the code path only the applications that the project lists. Without `runtime_tools`, the call fails on the node:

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

### Three Problems, One Path

The three searches used the same path. Only the key of the sort was different:

| Symptom | Sort by | The first process |
| --- | --- | --- |
| Something arrives late | `:recon.proc_count(:message_queue_len, 3)` | `Depot.Mailer` |
| The memory grows | `:recon.proc_count(:memory, 3)` | `Depot.Quotes` |
| The CPU is busy | `:recon.proc_window(:reductions, 3, 1000)` | `Depot.RateTable` |

Go from the whole node to one process, and from the process to one function. Do not start with the code. A symptom of the whole node almost always comes from one process, or from one group of processes:

![A table with four rows and three columns. The rows are the four steps of an inspection: the whole node, all processes sorted by one key, one process, and one function or one line of code. The columns are the three problems. Emails arrive late: the symptom comes from the customers; :recon.proc_count(:message_queue_len, 3) puts Depot.Mailer first; Process.info/2 shows it in Depot.MailServer.send_email/2; :recon_trace.calls/2 shows 20 ms for each email, so 50 emails each second for 100 parcels each second. The memory grows: :erlang.memory/0 shows the memory of the processes; :recon.proc_count(:memory, 3) puts Depot.Quotes first; :sys.get_state/1 shows thousands of entries; each key holds :at, the time of the request. The CPU is busy: the operating system shows one busy core; :recon.proc_window(:reductions, 3, 1000) puts Depot.RateTable first, and :file_server_2 second; Process.info/2 shows a call from File.read/1, and :sys.get_state/1 shows about two million failures; the code sends :refresh again at once, with no delay.](images/symptom-to-cause.svg)

For the cache and the rate table, the state and the stack were enough to see the cause. The stack of the Mailer showed only that it sends an email. The time of each call showed that it is too slow, and you need a trace to measure this time.

## 8. Trace the Calls of a Live Node

The trace of step 4 showed that each email takes 21 ms, and it stopped after 4 messages. This section shows how a trace works, what you can trace, and why each trace needs a limit.

### What a Trace Is

A trace tells the BEAM to send a message for each event of interest. An event is a call of a function, a return, or a message that a process sends or receives. The BEAM sends each trace message to a tracer process, and the tracer prints it. Your code does not change.

A trace needs two settings. A **flag** selects the processes, and a **pattern** selects the functions.

OTP has its own trace tool, `:dbg`, so the natural start is a trace without a library. The second line sets the flag for calls on the busy `Depot.RateTable`, and the third line sets the pattern:

```text
:dbg.tracer()
:dbg.p(Process.whereis(Depot.RateTable), [:c])
:dbg.tp(Depot.RateTable, :handle_info, 2, [])
```

This trace is correct, but it printed 21,266 lines in one second, and only `:dbg.stop()` ends it. `:recon_trace` has a limit, and it stops the trace itself. This diagram shows both tools on the same function:

![A trace sends a message for each call. A trace needs two settings: a trace flag on the processes, with :dbg.p/2, and a trace pattern on the function, with :dbg.tp/4. Then, for each call of Depot.RateTable.handle_info/2 by Depot.RateTable, the BEAM sends a trace message to the tracer process. The function got about 50,000 calls in one second. Top lane, :dbg with no limit: the tracer formats each message and writes a line to your shell, about 21,000 lines in one second, until :dbg.stop/0. Bottom lane, :recon_trace.calls/2 with a limit of 10: the tracer counts the messages, prints 10 lines and turns the trace off.](images/trace-path.svg)

### `recon_trace`: a Trace With a Limit

`:recon_trace.calls/2` sets the flag and the pattern in one call, and turns the trace off after a number of trace messages. Step 4 used it with the limit 4:

```text
:recon_trace.calls({Depot.MailServer, :send_email, :return_trace}, 4)
```

- `:return_trace` also prints the return value, and so you can read the time of each call.
- The command first printed `1`, the number of functions that match the pattern.
- At the limit, the trace stopped, and recon printed `Recon tracer rate limit tripped.`

The limit can also be a rate: `{100, 1000}` allows 100 trace messages in each 1,000 ms, and stops the trace above that rate. The option `[{:args, :arity}]` prints the arity in place of the arguments. Use it for a function with large arguments, such as `Depot.Quotes.handle_call/3`, whose third argument is the whole cache:

```text
:recon_trace.calls({Depot.Quotes, :handle_call, 3}, 10, [{:args, :arity}])
```

`:recon_trace.clear()` stops all traces of `recon`.

The tracer of `recon` prints to the group leader of the process that called `calls/2`. In a remote shell, that is your terminal.

### `:dbg` and Match Specifications

`recon_trace` uses the trace functions of the BEAM. `:dbg` is the trace tool of OTP for the same functions, in `runtime_tools`. It can do more, but it has no limit. A trace with `:dbg` has four steps:

| Step | Command | What it does |
| --- | --- | --- |
| 1 | `:dbg.tracer()` | Starts the tracer process, which prints each trace message |
| 2 | `:dbg.p(pid, [:c])` | Sets the flag for calls on one process. `:all` sets it on all processes. |
| 3 | `:dbg.tp(Module, :function, arity, spec)` | Sets the pattern on a function. `:dbg.tpl/4` also catches local calls. |
| 4 | `:dbg.stop()` | Removes all trace flags and trace patterns, and stops the tracer |

The last argument of `tp/4` is a match specification: a list of `{head, guards, actions}`. The head matches the list of arguments. The specification in this trace matches only the prices for Perth, and also prints each return value. A call with another city gives no trace message:

```text
:dbg.tracer()
:dbg.p(Process.whereis(Depot.Quotes), [:c])
:dbg.tp(Depot.Rates, :price, 1, [{[%{to: "PER"}], [], [{:return_trace}]}])
:dbg.stop()
```

Until you type the last line, the shell prints each call with its argument, and then a line such as `returned from 'Elixir.Depot.Rates':price/1 -> 1200`.

Where the lines go depends on where you start the tracer. In a remote shell, `:dbg.tracer/0` prints to the group leader of the shell, so your terminal shows the lines. From other code, it prints to `user`, the standard output of the node. The function `dhandler_default_out/0` in `dbg.erl` of OTP 29 makes this choice.

**Trap:** a pattern with no limit traces each call until you stop it. The 21,266 lines of `Depot.RateTable.handle_info/2` went to another node, as in a remote shell.

The number of lines depends on the function. These are the calls in one second on the node, counted by a tracer that prints nothing:

| Function | Calls in one second |
| --- | --- |
| `Depot.RateTable.handle_info/2` | 50,344 |
| `Depot.Quotes.handle_call/3` | 100 |
| `Depot.MailServer.send_email/2` | 48 |

### `:sys.trace/2` for One OTP Process

The two tools above trace functions. `:sys.trace(pid, true)` traces one OTP process: it prints each message that the process gets, and each state after it. The traced process prints each event to its own group leader. In a release, that is the standard output of the node, not your remote shell. The events are in Erlang syntax, and each one holds the whole state. For `Depot.Quotes`, each event holds a cache of thousands of entries.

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

All commands until now only read, so the depot still has its three problems. The cache of section 6 grows by 100 entries each second until somebody deploys the fix.

## 9. Change a Live Node With Care

This section loads the fix for the cache into the live node, and then it cleans the cache. Each change in this section changes production. So read the state first, and write down what you change.

### Load a Fixed Module Into the Node

The fix removes the time from the key of the cache:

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

`Depot.Quotes` uses the new code at its next message, because a GenServer calls each callback with the name of the module. Before the fix, the cache grew by about 100 entries each second. After the fix, it grew by at most 32 entries in total: one for each city and each weight.

The change lives only in the memory of the node. At the next start, the node loads the `.beam` files of the release again, without the fix. Deploy the fix as usual too.

### Replace the State of a Process

The fix stops the growth, but the old entries are still in the cache. `:sys.replace_state/2` calls a function with the state, and keeps its result as the new state. It waits in the mailbox, the same as `:sys.get_state/1`. This command empties the cache of `Depot.Quotes`:

```elixir
iex> :sys.replace_state(Depot.Quotes, fn _cache -> %{} end)
%{}
```

The memory of the old cache goes away at the next garbage collection of the process. `:erlang.garbage_collect(pid)` starts one at once.

### Two Versions of One Module

The BEAM keeps two versions of each module: the current version and the old version. When it loads a new version, the current version becomes old. A process that runs code of the old version continues in it, until it makes a call with the name of the module.

There is no place for a third version. Before the BEAM loads one, it removes the old version, and kills each process that still runs it. In this diagram, a process waits in version 1 of the module `Depot.Waiter`:

![Two versions of one module. Three stages from left to right. Stage 1, load version 1 of Depot.Waiter: the current version is 1, and there is no old version. A process calls Depot.Waiter.wait/0 and waits in receive, in version 1. Stage 2, load version 2: version 2 is current, and version 1 is old. The process still runs version 1, because it waits inside a function of version 1. :erlang.check_process_code/2 returns true, and :code.soft_purge/1 returns false. Stage 3, load version 3: before the load, the BEAM purges version 1, and it kills each process that still runs it. The process stops with the reason :killed. Version 3 is current, and version 2 is old. A call with the module name runs the current version, and a local call stays in its version. A GenServer calls its callbacks with the module name, so it moves to the new version at its next message.](images/two-versions.svg)

In production, the node starts with version 1 of each module, and your first load makes version 2. A second load can therefore kill a process that still runs version 1. Call `:code.soft_purge/1` before the second load. It returns `false` while a process runs the old version, and removes the old version only when no process runs it.

Large Erlang systems can upgrade a whole release on a live node, with `appup` and `relup` files. Most Elixir teams start new nodes with the new release and stop the old nodes, as the [tutorial on Phoenix](../phoenix/index.md#clusters) says.

### Change the Log Level of One Module

Some problems need more logs, and not a fix. `Logger.put_module_level/2` changes the level of one module. The other modules keep the level of the node, so you get more logs from one place, not from the whole node:

```elixir
iex> Logger.put_module_level(Depot.RateTable, :debug)
:ok
iex> Logger.get_module_level(Depot.RateTable)
[{Depot.RateTable, :debug}]
iex> Logger.delete_module_level(Depot.RateTable)
:ok
```

`Logger.configure(level: :debug)` changes the level of the whole node.

The three searches end here. The cache of the live node does not grow with each parcel now, and the next deploy must bring the fixes for all three problems. The sections after this one are for look-up: breakpoints, tools with a window, crash reports, safety rules and a comparison with other languages.

## 10. Breakpoints in Development

The commands until now let the processes run. A breakpoint stops a process, so that you can look at its variables. It is a tool for your own computer, not for production. It stops one process, not the node, and the other processes continue to run. A process that waits for the stopped process reaches its timeout.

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

`dbg/2` is a macro of Elixir, and not a part of the trace tool `:dbg`. It prints the code, the value of each step of a pipe, and the result. It returns the value, so you can add it to the end of a pipe. With `iex --dbg pry -S mix`, each `dbg/2` call in the code stops the process as a breakpoint does.

## 11. Tools With a Window

The same facts are also in tools with a window or a page. They help when you want to look around, and do not have a question yet.

| Tool | Where it runs | What it shows |
| --- | --- | --- |
| `:observer.start()` | A window on your computer, from a node with the applications `:observer` and `:wx` | The processes, the applications as trees, the ETS tables, and charts of memory and schedulers. Its **Nodes** menu connects it to another node. |
| `observer_cli` | A terminal, on the node or connected to it | The same data as `:observer`, as text. It is a Hex package, built on `recon`. |
| Phoenix LiveDashboard | A browser page of your Phoenix application | Metrics, processes, ETS tables and the request logger. The [tutorial on Phoenix](../phoenix/index.md#18-development-and-observability-tools) shows it. |

A release does not include `:observer` and `:wx`: they need a graphical desktop. Run `:observer` on your computer, in a node with the same cookie, and select the production node in the **Nodes** menu.

## 12. Crash Reports and Crash Dumps

A remote shell needs a node that runs, and a process that lives. When one of them stops, two reports stay: the crash report of a process, and the crash dump of a node.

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

The state can be large, or it can hold personal data. `format_status/1` of section 6 also decides what the crash report shows. A crash of `Depot.Quotes` shows the size of the cache, not the cache:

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

## 13. Safety Rules for Production

This table collects the cost of each command:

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
| A loaded module | With care | Lasts until the next restart. A second load kills each process that still runs the version from before the first load. |
| `System.halt/0`, `:init.stop/0` | No | Stops the target node, not your node |
| The end of the input of `iex --remsh` | No | Stops the target node. Use `bin/depot rpc` from a script. |

## 14. Live Inspection Next to Other Tools

If you debug services in another language, this table shows the tool for the same task. The lists after it show where a habit from that language goes wrong.

| Task | Python | Go | C# | Elixir |
| --- | --- | --- | --- | --- |
| Connect to a service while it runs | `debugpy`, a remote debugger | `dlv attach` | the Visual Studio debugger | `iex --remsh`, or the script of the release (section 3) |
| See all threads or tasks | `py-spy dump` | the goroutine profile of `pprof` | `dotnet-dump analyze` | `Process.list/0`, `:recon.proc_count/2` (section 4) |
| Read the state of one object | a debugger, which stops the program | `dlv`, which stops the program | a debugger or a dump | `:sys.get_state/1`, and the process continues (section 5) |
| Find the busy code | `py-spy top` | the CPU profile of `pprof` | `dotnet-trace` | `:recon.proc_window/3` (section 7) |
| See each call of one function | add a log and deploy | add a log and deploy | `dotnet-trace` with events | `:recon_trace.calls/2` (section 8) |
| Change the code | deploy | deploy | deploy | load one module into the node (section 9) |

### From Python

- A breakpoint stops one process, not the program. The callers of that process reach their timeouts (section 10).
- `py-spy dump` shows the stacks of the threads. On the BEAM, sort the processes first, then read the stack of one (section 2).
- A remote shell runs your code inside production. The end of its input stops the node (section 3).

### From Go

- `dlv attach` stops the program. `:sys.get_state/1` does not stop the node, but it waits behind the mailbox of a busy process (section 5).
- `pprof` measures CPU time. The BEAM counts work in reductions, and `:recon.proc_window/3` sorts by them. The CPU that the operating system shows can be much higher than `:scheduler.utilization/1` (section 7).
- A mailbox has no limit. `Depot.Mailer` had 1,647 messages after 30 seconds. Sort by `:message_queue_len` first (section 2).

### From C#

- `dotnet-dump` analyses a copy of the process at one time. A remote shell reads the live node. A crash dump is the BEAM version of a dump (section 12).
- The debugger of Visual Studio stops all threads at a breakpoint. `IEx.break!/4` stops one process (section 10).
- A module that you load into the node lasts only until the next restart of the node. The release on the disk still has the old code (section 9).

### For Everyone

- Add `:runtime_tools` to `extra_applications`, and `recon` to the dependencies, before you need them. A release has only the code that you built into it (sections 4 and 7).
- A trace has no limit until you stop it. Use `:recon_trace.calls/2` with a limit (section 8).
- `:sys.trace/2` and the default tracer of `:dbg` outside a shell print to the standard output of the node, not to your shell (section 8).

## 15. Quick Reference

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

## 16. Next Steps

### Resources

- [Erlang in Anger](https://www.erlang-in-anger.com/) by Fred Hébert: a free book about Erlang systems in production. Chapters 4 to 9 cover remote shells, memory, CPU and traces.
- [The documentation of `recon`](https://ferd.github.io/recon/): `recon`, `recon_trace` and `recon_alloc`.
- [Debugging](https://hexdocs.pm/elixir/debugging.html) in the guides of Elixir: `IO.inspect/2`, `dbg/2`, breakpoints and `:observer`.
- The Erlang documentation of [`dbg`](https://www.erlang.org/doc/apps/runtime_tools/dbg.html), [`sys`](https://www.erlang.org/doc/apps/stdlib/sys.html) and [`trace`](https://www.erlang.org/doc/apps/kernel/trace.html).
- [Releases](https://hexdocs.pm/mix/Mix.Tasks.Release.html) in the documentation of Mix: the commands of `bin/depot`, the cookie and the node name.
