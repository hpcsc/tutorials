---
title: "Background Jobs in Elixir With Oban"
linkTitle: Oban
deck: "Jobs as Rows in PostgreSQL: Queues, Retries, Crashes and Cron"
topics: [Elixir, Oban, Background jobs, PostgreSQL]
accent: red
series: [Elixir from another language]
weight: 9
---
# Background Jobs in Elixir With Oban: Jobs as Rows in PostgreSQL: Queues, Retries, Crashes and Cron

Some work does not belong in a web request. A call to a payment service can take ten seconds, and an email can fail because the mail server is down. A background job does this work outside the request, and runs it again when it fails. Oban is a library for background jobs in Elixir. It keeps each job as a row in a table of your PostgreSQL database.

This tutorial starts with one small job and shows its way from the request to the last state. Then it adds the parts that a real application needs: a job in the same transaction as the data, retries, a server that stops during a job, jobs at a later time, and tests. You do not need to know Oban or another job library.

<!--more-->

To follow the text, you must be able to read simple Elixir code, and you must know what a database transaction is. Each section shows all the code that it needs. The links to other tutorials give more detail, but you can skip them.

The code runs with Elixir 1.20.4, Erlang/OTP 29, Oban 2.24.3, Ecto SQL 3.15.0 and PostgreSQL 17.

## Contents

1. [What a Background Job Is](#1-what-a-background-job-is)
2. [Set Up Oban](#2-set-up-oban)
3. [A Worker and a Job](#3-a-worker-and-a-job)
4. [Insert the Job in the Same Transaction as the Data](#4-insert-the-job-in-the-same-transaction-as-the-data)
5. [How a Queue Runs a Job](#5-how-a-queue-runs-a-job)
6. [The Return Value Decides the Next State](#6-the-return-value-decides-the-next-state)
7. [Retries and Backoff](#7-retries-and-backoff)
8. [A Job Can Run More Than One Time](#8-a-job-can-run-more-than-one-time)
9. [A Unique Job Is a Check at the Insert](#9-a-unique-job-is-a-check-at-the-insert)
10. [Scheduled Jobs and Cron](#10-scheduled-jobs-and-cron)
11. [Queues, Limits and the Database Pool](#11-queues-limits-and-the-database-pool)
12. [Tests With Oban.Testing](#12-tests-with-obantesting)
13. [The Jobs Table in Production](#13-the-jobs-table-in-production)
14. [Traps for Each Background](#14-traps-for-each-background)
15. [Quick Reference](#15-quick-reference)
16. [Next Steps](#16-next-steps)

## 1. What a Background Job Is

### Work That a Request Must Not Wait For

A new member signs up on a web page. The application saves the account and sends a welcome email. The simple way is to send the email in the request. This way has two problems:

- The member waits until the mail server answers.
- When the mail server is down, the email is lost, or the whole request fails.

A background job solves both problems. The request does not send the email. It saves a note that says "send a welcome email to this member", and answers at once. Another process reads the note later and sends the email. When the email fails, the note is still there, so the process can try again.

With Oban, the note is a row in the table `oban_jobs`:

![A web request inserts a job as a row in the table oban_jobs and answers at once. A queue process takes the row and starts a new process that sends the email. The first attempt fails, so the row stays in the table, and a second attempt sends the email.](steps/first-job.svg)

### The Code of the First Job

The code has two parts. The first part is a module that does the work:

```elixir
defmodule Studio.Workers.SendWelcome do
  use Oban.Worker, queue: :mailers

  @impl Oban.Worker
  def perform(%Oban.Job{args: %{"email" => email}}) do
    Studio.Mailer.deliver(email, "Welcome to the studio")
  end
end
```

`Studio.Mailer.deliver/2` sends one email. The second part is the line that inserts the row. The request calls it:

```elixir
iex> {:ok, job} = Oban.insert(Studio.Workers.SendWelcome.new(%{email: "ana@example.com"}))
iex> {job.worker, job.state, job.attempt}
{"Studio.Workers.SendWelcome", "available", 0}
```

Oban does the rest: it takes the row, calls `perform/1` in a new process, writes the result into the row, and runs the job again after an error.

These words come back in each section:

| Word | Meaning |
| --- | --- |
| Job | One piece of work to do, stored as one row |
| Worker | The module with the code of the job, in `perform/1` |
| Args | The data of the job, for example the email address. Oban stores it as JSON |
| Queue | A name that groups jobs, such as `mailers`. Your application starts a few processes for each queue, and these processes run its jobs |
| State | The place of the job in its life: `available`, `executing`, `completed` and others |
| Attempt | One run of the job. A job that fails gets another attempt later |
| Node | One running copy of your application. An application that runs on three servers has three nodes |

### Why the Job Is a Row in Your Database

Many job libraries use a second system for the jobs. Celery for Python sends each job to Redis or RabbitMQ, and asynq for Go sends it to Redis. Oban uses the database that the application already has. One transaction can therefore save the data and the job together, so you never have one without the other. Section 4 shows why this matters.

If you know another job library, this table gives the name of each part in Oban:

| Need | Python: Celery | Go: River, asynq | C#: Hangfire | Elixir: Oban |
| --- | --- | --- | --- | --- |
| The place where a job waits | a message in Redis or RabbitMQ | a row in PostgreSQL (River), a key in Redis (asynq) | a row in SQL Server, or a key in Redis | a row in `oban_jobs` in PostgreSQL |
| Enqueue a job | `task.delay(...)` | `client.Insert(...)`, `client.InsertTx(...)` | `BackgroundJob.Enqueue(...)` | `Oban.insert(Worker.new(args))` |
| The code of a job | a function with `@app.task` | a type with a `Work` method | a public method | a module with `use Oban.Worker` and `perform/1` |
| A retry after an error | `autoretry_for`, `self.retry(...)` | return an error | `[AutomaticRetry]` | return `{:error, reason}`, or raise |
| A job at a later time | `apply_async(countdown=...)` | `ScheduledAt` | `BackgroundJob.Schedule(...)` | `scheduled_at:` or `scheduled_in:` |
| A job on a schedule | Celery beat | periodic jobs | `RecurringJob.AddOrUpdate(...)` | the `cron:` option |

## 2. Set Up Oban

### The Application of This Tutorial

The code in this tutorial belongs to one small application, `Studio`, which sells places in fitness classes. A member books a class. The application then charges the card, sends a reminder two hours before the class, and sends a receipt after the payment. Each of these three steps is a job.

The tutorial explains each worker where it needs it. Three other modules come back in many examples:

| Module | What it does |
| --- | --- |
| `Studio.Bookings` | Saves and changes the bookings. A booking has a status: `"pending"`, `"paid"`, `"declined"` or `"cancelled"` |
| `Studio.Gateway` | Stands in for a payment service. The card decides its answer: `"card_ok"` pays, `"card_declined"` declines, `"card_flaky"` times out two times and then pays, and `"card_busy"` asks the caller to wait 30 seconds |
| `Studio.Mailer` | Stands in for a mail service. It saves each email in a table |

### Add Oban to a Project

Oban is a Hex package. It needs Ecto SQL and a database driver:

```elixir
{:oban, "~> 2.24"},
{:ecto_sql, "~> 3.15"},
{:postgrex, "~> 0.23"}
```

A migration makes the tables of Oban. The table `oban_jobs` holds the jobs, and the table `oban_peers` holds the leader of the cluster (section 10):

```elixir
defmodule Studio.Repo.Migrations.AddObanJobsTable do
  use Ecto.Migration

  def up, do: Oban.Migration.up(version: 14)

  def down, do: Oban.Migration.down(version: 1)
end
```

Oban numbers the changes of its tables. Version 14 is the newest version in Oban 2.24.3. A later release of Oban can add version 15, and then you write a new migration with `up(version: 15)`. `mix oban.install` makes the migration and the config for you, if your project uses Igniter.

The config names the repo, the queues and the services. The application of this tutorial has three queues:

```elixir
config :studio, Oban,
  repo: Studio.Repo,
  queues: [payments: 2, mailers: 5, reports: 1],
  pruner: [max_age: {1, :day}],
  lifeline: [rescue_after: {30, :minutes}],
  cron: [crontab: [{"0 6 * * *", Studio.Workers.DailyReport}]]
```

| Key | What it does |
| --- | --- |
| `queues` | Starts three queues on each node. The number is the limit: the maximum number of jobs that run at the same time in that queue on that node |
| `pruner` | Deletes the rows of finished jobs after one day (section 13) |
| `lifeline` | Makes a job available again when it stays `executing` for 30 minutes (section 8) |
| `cron` | Inserts a `DailyReport` job at 06:00 UTC each day (section 10) |

Oban 2.24 gives `pruner`, `lifeline`, `cron` and `reindexer` their own keys. Older Oban versions put the same services in a list `plugins: [...]`, as `Oban.Plugins.Pruner` and other modules. Oban 2.24 still accepts that form. You see it in older projects and in older blog posts.

Oban is one child of the application, after the repo:

```elixir
children = [
  Studio.Repo,
  {Oban, Application.fetch_env!(:studio, Oban)}
]
```

The order matters. Oban needs the repo at its start, so the repo starts first.

## 3. A Worker and a Job

### A Worker Is a Module With `perform/1`

A worker is a module with `use Oban.Worker` and a function `perform/1`. This is the worker that charges the card of a booking:

```elixir
defmodule Studio.Workers.ChargeCard do
  use Oban.Worker, queue: :payments, max_attempts: 10

  alias Studio.{Bookings, Gateway}

  @impl Oban.Worker
  def perform(%Oban.Job{args: %{"booking_id" => booking_id}}) do
    booking = Bookings.get!(booking_id)

    case booking.status do
      "pending" -> charge(booking)
      "paid" -> :ok
      status -> {:cancel, "the booking is #{status}"}
    end
  end

  @impl Oban.Worker
  def timeout(_job), do: :timer.seconds(30)

  defp charge(booking) do
    case Gateway.charge(booking.card, booking.amount_cents, "booking-#{booking.id}") do
      {:ok, charge_id} ->
        Bookings.mark_paid(booking, charge_id)

      {:error, :declined} ->
        with {:ok, _booking} <- Bookings.mark_declined(booking), do: {:cancel, :card_declined}

      {:error, {:rate_limited, seconds}} ->
        {:snooze, seconds}

      {:error, :timeout} ->
        {:error, :gateway_timeout}
    end
  end
end
```

`Bookings.get!/1` reads the booking, and `Bookings.mark_declined/1` changes its status. Section 4 shows `Bookings.mark_paid/2`, and section 7 explains the backoff and `{:snooze, seconds}`.

The worker gets the whole job as an `%Oban.Job{}` struct, not only the args. The pattern takes `booking_id` from the args. The job holds only the id of the booking, not the booking. The worker reads the booking from the database when the job runs. It therefore sees the status at that time, not the status at the insert.

`use Oban.Worker` is a macro. The [tutorial on macros](../elixir-macros/index.md#4-use-inserts-code-at-its-line) shows how `use` works. For a worker, it writes these functions into the module:

| Function | What it does | Can you replace it |
| --- | --- | --- |
| `new/2` | Builds a changeset for a job of this worker, with the options of `use` as defaults | yes |
| `backoff/1` | The seconds before the next attempt after an error (section 7) | yes |
| `timeout/1` | The maximum time of one attempt, in milliseconds. The default is `:infinity` | yes |
| `__opts__/0` | The options of `use`, with the name of the worker | yes, but `new/2` and `Oban.Cron` read it, so keep it |

`use Oban.Worker` also registers an `@after_compile` hook. The hook checks the options when the module compiles. A queue that is not an atom or a string, or a priority outside 0 to 9, stops the compile.

The next diagram shows the whole way of one booking, and the place of `ChargeCard` in it:

![The flow of one booking. Studio.Bookings.book/1 runs one transaction. The transaction inserts a row in bookings, a ChargeCard job in the queue payments, and a SendReminder job in the queue mailers, scheduled two hours before the class. After the commit, the producer of the queue payments fetches the ChargeCard job, and the job calls Studio.Gateway.charge/3 with the idempotency key booking-ID. When the gateway pays, Studio.Bookings.mark_paid/2 runs one more transaction: it sets the booking to paid and inserts a SendReceipt job. When the card is declined, the job sets the booking to declined and returns cancel. At the scheduled time, the SendReminder job checks the status of the booking and sends the email, or cancels itself for a cancelled booking.](images/booking-flow.svg)

### `new/2` Builds a Changeset, Not a Job

```elixir
iex> changeset = Studio.Workers.ChargeCard.new(%{booking_id: 7})
iex> changeset.valid?
true
iex> changeset.changes
%{
  args: %{booking_id: 7},
  max_attempts: 10,
  queue: "payments",
  worker: "Studio.Workers.ChargeCard"
}
iex> Studio.Workers.ChargeCard.new(%{booking_id: 7}, queue: :urgent, priority: 1).changes.queue
"urgent"
```

`new/2` only builds an Ecto changeset. Nothing goes to the database until `Oban.insert/2`. The second argument changes the defaults of the worker for one job. It can set the queue, the priority, the maximum number of attempts, the time to run, the tags and the meta.

`Oban.insert/2` inserts the row:

```elixir
iex> {:ok, job} = Oban.insert(Studio.Workers.ChargeCard.new(%{booking_id: 7}))
iex> {job.state, job.queue, job.attempt, job.max_attempts}
{"available", "payments", 0, 10}
iex> job.args
%{booking_id: 7}
iex> Studio.Repo.reload!(job).args
%{"booking_id" => 7}
```

The state `available` means that the job can run now. The value of `attempt` is 0, because no attempt started yet.

### The Args Come Back With String Keys

The struct that `Oban.insert/2` returns still holds the args from the changeset, with atom keys. The row holds JSON. When the job runs, Oban reads the row, so `perform/1` gets string keys. A pattern with atom keys does not match:

```elixir
iex> args = %{booking_id: 7, starts_at: ~U[2027-01-10 18:00:00Z], status: :pending, card: %{last4: "4242"}}
iex> {:ok, job} = Oban.insert(Studio.Workers.ChargeCard.new(args))
iex> Studio.Repo.reload!(job).args
%{
  "booking_id" => 7,
  "card" => %{"last4" => "4242"},
  "starts_at" => "2027-01-10T18:00:00Z",
  "status" => "pending"
}
```

Each value becomes a JSON value. The `DateTime` becomes a string, and the atom `:pending` becomes the string `"pending"`. `perform/1` must parse the date again with `DateTime.from_iso8601/1`. A tuple, a pid and a struct without a JSON encoder do not go in at all:

```elixir
iex> try do
...>   Oban.insert(Studio.Workers.ChargeCard.new(%{card: {:token, "card_ok"}}))
...> rescue
...>   error in Protocol.UndefinedError -> {error.protocol, error.value}
...> end
{JSON.Encoder, {:token, "card_ok"}}
```

Give the job only ids and plain values. The worker then reads the current data from the database. A struct in the args is a copy from the time of the insert, and the data can change before the job runs.

| You know | In Oban |
| --- | --- |
| Celery serializes the arguments of a task, with JSON by default, and calls the task function with them | The worker gets one map, not the arguments of a function call |
| River encodes the args struct with `encoding/json`, and the worker gets the same Go type back | No type comes back. `perform/1` gets a map with string keys |
| Hangfire serializes the arguments of the method call with JSON | The same idea, but the job does not name a method. The worker module decides what the args mean |

## 4. Insert the Job in the Same Transaction as the Data

### One Transaction for the Booking and Its Jobs

`Studio.Bookings.book/1` inserts the booking and two jobs in one transaction:

```elixir
def book(attrs) do
  Repo.transact(fn ->
    with {:ok, booking} <- Repo.insert(Booking.changeset(attrs)),
         {:ok, _job} <- Oban.insert(ChargeCard.new(%{booking_id: booking.id})),
         {:ok, _job} <- Oban.insert(reminder(booking)) do
      {:ok, booking}
    end
  end)
end
```

`Repo.transact/2` commits when the function returns `{:ok, value}`, and rolls back when it returns `{:error, reason}`. The [Ecto tutorial](../ecto/index.md#9-transactions-belong-to-a-process) explains `Repo.transact/2`. `Oban.insert/2` uses the same repo, in the same process, so it uses the connection of the transaction. The two jobs commit with the booking, or roll back with it:

```elixir
iex> {:ok, booking} =
...>   Studio.Bookings.book(%{
...>     email: "ana@example.com",
...>     class_name: "Yoga",
...>     starts_at: ~U[2027-01-10 18:00:00Z],
...>     amount_cents: 2500,
...>     card: "card_ok"
...>   })
iex> booking.status
"pending"
iex> for job <- Oban.Job |> Studio.Repo.all() |> Enum.sort_by(& &1.id), do: {job.worker, job.state}
[{"Studio.Workers.ChargeCard", "available"}, {"Studio.Workers.SendReminder", "scheduled"}]
```

```elixir
iex> {:error, changeset} =
...>   Studio.Bookings.book(%{
...>     email: "ana@example.com",
...>     class_name: "Yoga",
...>     starts_at: ~U[2027-01-10 18:00:00Z],
...>     amount_cents: 0,
...>     card: "card_ok"
...>   })
iex> changeset.errors
[amount_cents: {"must be greater than %{number}", [validation: :number, kind: :greater_than, number: 0]}]
iex> Studio.Repo.aggregate(Oban.Job, :count)
0
```

The next job of a booking works in the same way. After the payment, `mark_paid/2` changes the status and inserts the job for the receipt, in one transaction:

```elixir
def mark_paid(booking, charge_id) do
  Repo.transact(fn ->
    with {:ok, booking} <- Repo.update(change(booking, status: "paid", charge_id: charge_id)),
         {:ok, _job} <- Oban.insert(SendReceipt.new(%{booking_id: booking.id})) do
      {:ok, booking}
    end
  end)
end
```

### A Broker Is a Second System

With a broker, the data and the job go to two systems, and no transaction covers both. A crash between the two writes leaves one of them without the other:

![Three ways to save a booking and its job, each with the place of a crash. Top: a broker after the commit. The code commits the booking to PostgreSQL, then sends the job to Redis. A crash after the commit and before the send leaves a booking that nobody charges. Middle: a broker before the commit. The code sends the job, then commits. A worker can run the job before the commit and find no booking, and a rollback leaves a job for a booking that does not exist. Bottom: Oban. The code inserts the booking and the job row in one PostgreSQL transaction. A crash before the commit removes both, and after the commit both exist. The producer cannot see the job row before the commit.](images/one-transaction.svg)

Django has `transaction.on_commit()` to send a Celery task after the commit. It closes the second window, but not the first: the process can stop after the commit and before the send. The usual fix is an outbox table, which you write in the transaction and send from later. The table `oban_jobs` is that outbox, and Oban runs the jobs directly from it.

The producers learn about a new job from a notification. `Oban.insert/2` runs `SELECT pg_notify(...)` in the same transaction as the row. PostgreSQL sends a notification only at the commit, and drops it at a rollback. Therefore no producer looks for the job before the row is visible.

### Other Ways to Insert

`Oban.insert/4` adds a job to an `Ecto.Multi`. The function form gets the results of the steps before it. Here, `booking_attrs/0` returns a map such as the one above:

```elixir
Ecto.Multi.new()
|> Ecto.Multi.insert(:booking, Booking.changeset(booking_attrs()))
|> Oban.insert(:charge, fn %{booking: booking} ->
  ChargeCard.new(%{booking_id: booking.id})
end)
|> Repo.transaction()
```

`Oban.insert_all/2` inserts many jobs with one `INSERT` statement. It is much faster than one `Oban.insert/2` for each job. But the Basic engine of Oban does not check the `unique` option of a job in `insert_all/2` (section 9).

| Function | When to use it |
| --- | --- |
| `Oban.insert/2` | One job. It returns `{:ok, job}` or `{:error, changeset}` |
| `Oban.insert!/2` | One job. It raises on an error |
| `Oban.insert/4` | One job as a step of an `Ecto.Multi` |
| `Oban.insert_all/2` | Many jobs at a time, without the unique check |

## 5. How a Queue Runs a Job

The diagram of section 1 shows a queue process that takes a row and starts a job process. This section shows the real processes behind it. Oban calls the queue process a producer.

### The Processes That Oban Starts

The child `{Oban, opts}` is a supervisor. With the config of section 2, it starts this tree of processes:

![The supervision tree of Oban in the application Studio. Studio.Supervisor has two children: Studio.Repo with its pool of connections, and the Oban supervisor. The Oban supervisor, with the strategy one_for_one, has five children. Oban.Notifiers.Postgres holds one connection with LISTEN, and gets the notifications about new jobs. Oban.Peers.Database elects one leader for the cluster in the table oban_peers. Oban.Sonar checks that the notifications reach the other nodes. Oban.Nursery holds Oban.Queues and a DynamicSupervisor with one Oban.Queues.Supervisor for each queue: payments, mailers and reports. Each queue supervisor, with the strategy one_for_all, has three children: a Task.Supervisor that runs each job in its own process, the Oban.Queues.Producer that fetches the jobs, and the Oban.Queues.Watchman that waits at shutdown for the jobs that still run. Oban.Harbor holds the services: Oban.Stager, Oban.Cron, Oban.Pruner and Oban.Lifeline. The stager, Cron, Pruner and Lifeline do their work only on the leader.](images/oban-tree.svg)

| Process | What it does |
| --- | --- |
| `Oban.Notifiers.Postgres` | Holds one database connection with `LISTEN`. It sends a message to the producers when another process inserts a job |
| `Oban.Peers.Database` | Elects one node of the cluster as the leader, through the table `oban_peers` |
| `Oban.Queues.Producer` | One for each queue on each node. It fetches the rows and starts one process for each job |
| `Task.Supervisor` | One for each queue. Each job runs in a task under it |
| `Oban.Queues.Watchman` | Waits for the jobs of its queue that still run when the node stops (section 8) |
| `Oban.Stager` | Each second, on the leader: makes the scheduled jobs and the retries available, and tells the queues |
| `Oban.Cron`, `Oban.Pruner`, `Oban.Lifeline` | The services of the config. Each one does its work on the leader only |

Each job runs in its own process. A crash of one job does not stop the producer or the other jobs. The [tutorial on process design](../process-design/index.md#10-the-supervision-tree-is-part-of-the-design) explains why the tree decides what a crash removes.

Oban 2.24 also sets the label of each job process to the name of the worker, with `Process.set_label/1`. Observer and `:recon` show that label. The [tutorial on live inspection](../inspect-running-system/index.md#4-find-a-process) shows how to find a process.

### From the Insert to `perform/1`

The notifier, the producer and the task work together to run one job. The diagram shows a `ChargeCard` job that can run now:

![The way of one job from the insert to perform/1, as messages between five parts. 1: Studio.Bookings.book/1 inserts the job in the table oban_jobs, runs pg_notify and commits, all in one transaction. The row is available. 2: At the commit, PostgreSQL sends the notification to Oban.Notifiers.Postgres. 3: The notifier sends a message to each producer on its node. The message has only the name of the queue, not the job, and only the producer of payments reacts. 4: The producer waits about 5 ms. 5: The producer fetches from the table with FOR UPDATE SKIP LOCKED, up to its number of free places, and sets the row to executing. 6: PostgreSQL returns the rows, with the worker and the args. 7: The producer starts a new task, and the task calls ChargeCard.perform/1. 8: The task writes the next state of the row, here completed. 9: The task ends, so the producer has a free place and fetches again. Each second, the stager on the leader makes scheduled jobs and retries available at their time, and notifies each queue that has available rows, so a lost notification does not lose the job.](images/insert-to-perform.svg)

The notification has only the name of the queue. The producer gets the job from the table, with its own fetch. The next parts of this section show the SQL of the fetch, and the other events that start one.

A worker is a module, not a process that waits for jobs. The task is a new process for each job, and it ends at step 9.

### The Producer Fetches Rows With One Statement

Each queue on each node has one producer process. The producer knows its limit and the jobs that run now. When it fetches, it asks for the difference: a limit of 2 with 1 job that runs asks for 1 row. This is the SQL of a fetch in the queue `payments`, from the log of the database, with line breaks for this page:

```sql
WITH "subset" AS (
  SELECT so0."id" AS "id"
  FROM "public"."oban_jobs" AS so0
  WHERE (so0."state" = 'available') AND (so0."queue" = $1)
  ORDER BY so0."priority", so0."scheduled_at", so0."id"
  LIMIT $2
  FOR UPDATE SKIP LOCKED
)
UPDATE "public"."oban_jobs" AS o0
SET "state" = $3, "attempted_at" = $4, "attempted_by" = $5, "attempt" = o0."attempt" + $6
FROM "subset" AS f1
WHERE (o0."id" = f1."id") AND (o0."attempt" < o0."max_attempts")
RETURNING o0."id", o0."state", o0."queue", o0."worker", o0."args", ...
-- ["payments", 2, "executing", ~U[2026-12-15 09:07:16.286325Z], ["node-a", "72423539-..."], 1]
```

| Part | What it does |
| --- | --- |
| `WHERE state = 'available' AND queue = $1` | Only jobs that can run now, in this queue |
| `ORDER BY priority, scheduled_at, id` | Priority 0 first. In one priority, the oldest time first. The index `oban_jobs_state_queue_priority_scheduled_at_id_index` has the same order |
| `LIMIT $2` | The free places of the producer: its limit minus the jobs that it runs now |
| `FOR UPDATE SKIP LOCKED` | Locks the selected rows. A second fetch at the same time does not wait for these rows: it skips them and takes the next rows |
| `UPDATE ... SET state = 'executing'` | Marks the rows in the same statement. When the transaction commits, no other producer sees them as available |
| `attempt = attempt + 1` | The attempt starts at the fetch, not at the end of the job |
| `attempted_by` | The name of the node and the id of the producer. Section 8 uses it |

![Two producers fetch from one table at the same time. The table oban_jobs holds six available rows in the queue payments, with ids 1 to 6. The producer of node-a has a limit of 2 and no job that runs, so it asks for 2 rows. Its statement locks rows 1 and 2 with FOR UPDATE SKIP LOCKED, and sets them to executing. At the same time, the producer of node-b asks for 2 rows. Rows 1 and 2 are locked, so its statement skips them and takes rows 3 and 4. Rows 5 and 6 stay available. No producer waits for a lock, and no row goes to two producers.](images/skip-locked.svg)

Without `SKIP LOCKED`, the second statement waits until the first transaction ends, and then it finds no available rows in its first places. With `SKIP LOCKED`, many nodes fetch from one table at the same time, and each row goes to one producer only.

### What Starts a Fetch

The producer does not ask the database in a loop. These events start a fetch:

| Event | Where it comes from |
| --- | --- |
| A job of the queue ends | The producer itself. A free place means a new fetch |
| A new available job in the queue | The notification of `Oban.insert/2` at the commit (section 4) |
| A scheduled job or a retry becomes available | The stager on the leader, each second. It runs one `UPDATE` and then sends a notification to the queues that have available jobs |
| A command | `Oban.resume_queue/2`, `Oban.scale_queue/2` and other functions send a signal |
| A timer | Each producer refreshes its state about each 60 seconds, and fetches again |

The producer waits 5 ms after each event before it fetches, with random jitter. Many events in a short time therefore cause one fetch.

<details class="deep">
<summary>Deep dive: when the notifications do not arrive</summary>

### When the Notifications Do Not Arrive

`Oban.Notifiers.Postgres` uses `LISTEN` and `NOTIFY` on one connection of its own. PgBouncer in transaction mode does not keep the `LISTEN` of a connection, so the notifications do not arrive. `Oban.Sonar` sends a ping notification and checks that it comes back. When it does not come back, the stager changes to a local mode. In that mode, each node, not only the leader, sends a message to its own producers each second. The jobs still run, but a new job waits up to one second, and each node asks the database each second.

With PgBouncer, use `notifier: Oban.Notifiers.PG`. It sends the notifications between the nodes with distributed Erlang, so the nodes must form a cluster. The notifications of `Oban.Notifiers.PG` do not wait for the commit.

</details>

### Each Job Runs in Its Own Process

For each row that the fetch returns, the producer starts a task under the `Task.Supervisor` of the queue. The task does these steps:

1. It sends the telemetry event `[:oban, :job, :start]`.
2. It finds the module from the string in `worker`, with `Oban.Worker.from_string/1`.
3. It starts a timer for `timeout/1`, if the worker gives a number.
4. It calls `perform/1`, and catches each exception, exit and throw.
5. It writes the next state of the row with one `UPDATE` (section 6).
6. It sends `[:oban, :job, :stop]` or `[:oban, :job, :exception]`.

The producer monitors each task. When a task process stops before step 5, for example at the timeout, the producer writes the failure. Then it starts a new fetch.

The worker is a string in the row, not a module. Oban finds the module when the job runs, maybe days after the insert. If you rename a worker module, the rows with the old name fail with `unknown worker`, and they retry until they reach `max_attempts`. The same applies to a change of the args: a row from before a deploy has the old args. Keep the old name and the old args until no row uses them.

### One Queue Runs Many Workers

A queue does not belong to one worker. In `Studio`, the queue `mailers` runs the jobs of `SendWelcome`, `SendReminder` and `SendReceipt`:

![The queue mailers has two jobs with different workers. The producer fetches both rows by their queue and starts one task for each row. Each task reads the name of the worker in its row, finds the module with this name and calls its perform/1. The row in the queue payments stays for another producer.](steps/one-queue-many-workers.svg)

The queue decides which producer fetches the row. The name of the worker decides which code runs. Each node that runs a queue must therefore have the code of every worker in that queue.

All workers of a queue share its limit. Section 11 shows when a worker needs a queue of its own.

## 6. The Return Value Decides the Next State

### The States of a Job

![The states of a job and the changes between them. Oban.insert/2 makes a job available, or scheduled when it has a time in the future. The stager makes a scheduled job available at its time. A producer fetches an available job and makes it executing. From executing: ok or ok with a value makes it completed. An error tuple, an exception, an exit, a throw or a timeout makes it retryable, with a time after the backoff, or discarded when the attempt was the last attempt. A cancel tuple makes it cancelled. A snooze tuple makes it scheduled again, and gives back the attempt. The stager makes a retryable job available at its time. Lifeline makes a job that stays executing too long available again, or discarded at the last attempt. Oban.cancel_job/2 cancels a job in any state before completed. Oban.retry_job/2 makes a completed, cancelled or discarded job available again. The Pruner deletes completed, cancelled and discarded jobs after max_age.](images/job-states.svg)

| State | Meaning | The next change comes from |
| --- | --- | --- |
| `scheduled` | Waits for its `scheduled_at` | the stager |
| `available` | Can run now | a producer |
| `executing` | Runs on a node | the task of the job, or Lifeline |
| `retryable` | Failed, and waits for the backoff | the stager |
| `completed` | Finished | the Pruner |
| `cancelled` | Stopped on purpose | the Pruner, or `Oban.retry_job/2` |
| `discarded` | Failed at the last attempt | the Pruner, or `Oban.retry_job/2` |
| `suspended` | Held by Oban Pro. The open-source Oban does not use it | - |

### Each Return Value

The table shows the row after the first attempt of a job with `max_attempts: 3`. Each line comes from a run in a real queue:

| `perform/1` returns | State | `attempt` | Next run | Added to `errors` |
| --- | --- | --- | --- | --- |
| `:ok` | `completed` | 1 | none | nothing |
| `{:ok, 42}` | `completed` | 1 | none | nothing. Oban ignores the value |
| `{:error, :gateway_timeout}` | `retryable` | 1 | after 17 to 18 s | `** (Oban.PerformError) ... failed with {:error, :gateway_timeout}` |
| `raise ArgumentError, "bad card"` | `retryable` | 1 | after 17 to 18 s | `** (ArgumentError) bad card`, with the stacktrace |
| `exit(:boom)` | `retryable` | 1 | after 17 to 18 s | `** (Oban.CrashError) ** (exit) :boom` |
| `throw(:oops)` | `retryable` | 1 | after 17 to 18 s | `** (Oban.CrashError) ** (throw) :oops` |
| more than `timeout/1` | `retryable` | 1 | after 17 to 18 s | `** (Oban.TimeoutError) ... timed out after 100ms` |
| `{:cancel, :card_declined}` | `cancelled` | 1 | none | `** (Oban.PerformError) ... failed with {:cancel, :card_declined}` |
| `{:snooze, 30}` | `scheduled` | 0 | after 30 s | nothing. `meta` gets `"snoozed" => 1` |
| `{:error, ...}` at the last attempt | `discarded` | 1 of 1 | none | the error |
| `:error`, `nil` or another value that Oban does not know | `completed` | 1 | none | nothing, and a warning in the log |

The last row is a trap. Oban treats an unknown return value as a success. It logs a warning, but the job is `completed` and never runs again. A function that returns `:error` or `false` for a failure must not be the last expression of `perform/1`. Convert its result to `{:error, reason}`. `Oban.Testing.perform_job/3` fails a test on such a return value (section 12).

### Exceptions Retry, Unlike in Celery

In Celery, an exception fails the task, and the task retries only if you ask for it with `autoretry_for` or `self.retry()`. In Oban, each exception, exit and throw counts as an error, and the job retries until `max_attempts`. The default is 20 attempts, over about 13 days (section 7). A bug in a worker therefore runs again many times. Use `{:cancel, reason}` for an error that the next attempt cannot fix, such as a declined card. Set `max_attempts` for each worker to the number of attempts that makes sense for its work.

Each error goes into the column `errors` of the row, with the number of the attempt and the time. `Oban.drain_queue/1` runs the available jobs of one queue in the current process, so it shows an attempt without a queue that runs. The card `"card_flaky"` makes the gateway time out:

```elixir
iex> {:ok, _booking} =
...>   Studio.Bookings.book(%{
...>     email: "ana@example.com",
...>     class_name: "Yoga",
...>     starts_at: ~U[2027-01-10 18:00:00Z],
...>     amount_cents: 2500,
...>     card: "card_flaky"
...>   })
iex> Oban.drain_queue(queue: :payments)
%{cancelled: 0, discard: 0, failure: 1, snoozed: 0, success: 0}
iex> [job] = Studio.Repo.all(Oban.Job.query(worker: Studio.Workers.ChargeCard))
iex> {job.state, job.attempt}
{"retryable", 1}
iex> [error] = job.errors
iex> error["error"]
"** (Oban.PerformError) Studio.Workers.ChargeCard failed with {:error, :gateway_timeout}"
```

The list grows with each attempt, so the row holds the history of the job. The Pruner deletes the row with its errors (section 13).

### The Timeout Kills the Process

`timeout/1` of `ChargeCard` returns 30 seconds. Oban starts a timer with `:timer.exit_after/2`. When the time ends, the timer sends an exit signal to the process of the job. The process stops at once, in the middle of its work. No `after` block and no `rescue` runs. The default is `:infinity`, so a job with no timeout can run for hours. Section 8 shows why a timeout matters for Lifeline.

## 7. Retries and Backoff

### The Default Backoff

After an error, the row becomes `retryable`, and its `scheduled_at` moves into the future by the backoff of the worker. The default backoff in seconds is `15 + 2^attempt`, plus a random part of 0 to 10 percent:

| After attempt | Wait | Time since the first attempt, about |
| --- | --- | --- |
| 1 | 17 to 18 s | 17 s |
| 2 | 19 to 20 s | 36 s |
| 5 | 47 to 51 s | 2.3 min |
| 9 | 527 to 579 s | 19 min |
| 10 | 17 to 19 min | 37 min |
| 15 | 9.1 to 10 h | 18 h |
| 19 | 6.1 to 6.7 days | 12 to 13 days |

The random part spreads the retries of many jobs that failed at the same time. For example, many charges fail when the payment service is down for a minute. Without it, all jobs retry in the same second, and they can make the service fail again.

The stager makes a retryable job available when its time passed, at its next run. It runs each second, so a retry starts up to one second after its time.

```elixir
iex> Studio.Workers.SendReminder.backoff(%Oban.Job{attempt: 1, max_attempts: 20}) in 17..18
true
iex> Studio.Workers.SendReminder.backoff(%Oban.Job{attempt: 10, max_attempts: 20}) in 1039..1142
true
```

When `max_attempts` is more than 20, Oban scales the attempt to the range 0 to 20 before the formula. With `max_attempts: 40`, attempt 20 waits like attempt 10. The longest wait is about 6 days with up to 39 attempts, and about 12 days with 40 attempts or more.

`ChargeCard` has `max_attempts: 10`. Its last attempt starts about 19 to 21 minutes after the first attempt. After that attempt, the job is `discarded`, and the booking stays `pending`.

### Run the Retries in a Test

A test cannot wait 17 seconds for each retry. `Oban.drain_queue/1` with `with_scheduled: true` makes the scheduled and retryable jobs of the queue available before each run. `with_recursion: true` runs the queue again until nothing changes:

```elixir
iex> {:ok, booking} =
...>   Studio.Bookings.book(%{
...>     email: "ana@example.com",
...>     class_name: "Yoga",
...>     starts_at: ~U[2027-01-10 18:00:00Z],
...>     amount_cents: 2500,
...>     card: "card_flaky"
...>   })
iex> Oban.drain_queue(queue: :payments, with_scheduled: true, with_recursion: true)
%{cancelled: 0, discard: 0, failure: 2, snoozed: 0, success: 1}
iex> Studio.Bookings.get!(booking.id).status
"paid"
```

The gateway timed out two times, and the third attempt paid.

### A Backoff of Your Own

A worker can replace `backoff/1`. The function gets the job and returns seconds. The daily report retries after 5 minutes, then after 10 minutes:

```elixir
@impl Oban.Worker
def backoff(%Oban.Job{attempt: attempt}), do: attempt * 300
```

The job also holds the error of the attempt in `unsaved_error`, a map with `:kind`, `:reason` and `:stacktrace`. A `backoff/1` can wait longer for one kind of error than for another.

### A Snooze Does Not Use an Attempt

The card `"card_busy"` makes the gateway answer that it is busy, and that the caller must wait 30 seconds. `ChargeCard` returns `{:snooze, 30}`:

```elixir
iex> {:ok, _booking} =
...>   Studio.Bookings.book(%{
...>     email: "ana@example.com",
...>     class_name: "Yoga",
...>     starts_at: ~U[2027-01-10 18:00:00Z],
...>     amount_cents: 2500,
...>     card: "card_busy"
...>   })
iex> Oban.drain_queue(queue: :payments)
%{cancelled: 0, discard: 0, failure: 0, snoozed: 1, success: 0}
iex> [job] = Studio.Repo.all(Oban.Job.query(worker: Studio.Workers.ChargeCard))
iex> {job.state, job.attempt, job.meta}
{"scheduled", 0, %{"snoozed" => 1}}
```

A snooze is not an error. The row gets no error, and Oban gives back the attempt, so `attempt` is 0 again. A job can therefore snooze many times and keep all its attempts. The count in `meta["snoozed"]` lets `perform/1` stop after too many snoozes. Before Oban 2.24, a snooze added 1 to `max_attempts` instead. Code that reads `max_attempts` after a snooze can behave differently after an upgrade.

### Change a Job by Hand

| Function | What it does |
| --- | --- |
| `Oban.retry_job/2` | Makes a `completed`, `cancelled`, `discarded`, `retryable` or `scheduled` job available now. It adds one attempt when the job has no attempts left |
| `Oban.cancel_job/2` | Cancels a job that did not finish. If the job runs now, its producer stops the process of the job |
| `Oban.cancel_all_jobs/2` | Cancels all jobs of an `Ecto` query, for example `Oban.Job.query(worker: SendReminder)` |
| `Oban.delete_job/2` | Deletes the row. It does not delete an `executing` job |

## 8. A Job Can Run More Than One Time

### What Happens When a Node Stops

A deploy stops each node. The node gets `SIGTERM`, and the application stops its supervision tree. Each queue has three children: the task supervisor, the producer and the watchman. A supervisor stops its children in the reverse order of their start, so the watchman stops first:

1. The producer stops to fetch.
2. The watchman waits for the jobs that still run, up to `shutdown_grace_period`. The default is 15 seconds.
3. A job that ends in that time writes its state as usual.
4. When the time ends, the supervisor stops the processes of the jobs that still run. Their rows stay `executing`, with `attempted_by` set to the stopped node.

A crash of the host, `kill -9` and an out-of-memory kill skip steps 1 to 3. Each job that ran at that moment stays `executing`.

![A timeline of one job across a stop of its node. At 0 s, node-b fetches the job: state executing, attempt 1, attempted_by node-b. At 2 s, the deploy stops node-b. Its producer stops to fetch, and the watchman waits for the job during the grace period of 15 seconds. The job needs more time, so at 17 s the supervisor stops the process of the job, and the row stays executing. No process works on the row now. Lifeline on the leader, node-a, runs each minute. When attempted_at is older than rescue_after, Lifeline sets the row to available. node-a fetches it: executing, attempt 2, attempted_by node-a. The job starts again from the beginning, so each step of the job that ran in attempt 1 runs a second time.](images/node-stop.svg)

### Lifeline Makes an Orphan Available Again

Oban calls a row that stays `executing` with no process an orphan. The service `Oban.Lifeline` runs each minute on the leader. It sets each `executing` row with an `attempted_at` older than `rescue_after` to `available`, or to `discarded` when the job has no attempts left. A producer then fetches the row, and the job runs again from the start.

Lifeline does not ask the node of the job. It only compares times. The open-source Oban does not start Lifeline unless the config has the key `lifeline`, and the default `rescue_after` is 60 minutes. The config of section 2 sets 30 minutes.

A test with two Oban instances shows the result. `node-b` stops during a job of 1 second. These are the values of the row:

| Time | `state` | `attempt` | `attempted_by` |
| --- | --- | --- | --- |
| After the stop of `node-b` | `executing` | 1 | `node-b` |
| After Lifeline ran on `node-a`, and the job ran again | `completed` | 2 | `node-a` |

### A Short `rescue_after` Runs a Job Two Times at Once

Lifeline cannot tell an orphan from a slow job. If `rescue_after` is shorter than a job, Lifeline makes the job available while it still runs, and a producer starts it a second time:

![A job needs 2.5 minutes, but rescue_after is 2 minutes. Lifeline makes the row available while attempt 1 still runs, so the queue starts attempt 2, and the two attempts run at the same time.](steps/rescue-too-early.svg)

Set `rescue_after` longer than the longest time that any job can run. A `timeout/1` on each worker makes that time known. Without a timeout, a job can run for any time, and no `rescue_after` is safe.

When an old attempt ends after a rescue, its last `UPDATE` has the condition `attempted_at = <its own start time>`. The new attempt has a new `attempted_at`, so the old attempt does not change the row. The work of the old attempt, such as an email or a charge, still happened.

### Make Each Job Safe to Run Two Times

A job that can run two times must give the same result when it runs two times. `ChargeCard` does this in two ways:

- **It checks the state first.** A booking with the status `"paid"` returns `:ok` and does nothing.
- **It gives the payment service an idempotency key.** The key `"booking-ID"` is the same in each attempt. The gateway keeps one charge for each key, and returns the same charge for the same key.

The state check is not enough by itself. The node can stop after the gateway charged the card and before `mark_paid/2` wrote the status. The next attempt then finds `"pending"` and calls the gateway again. The key makes that second call safe. `Studio.Gateway.Charge` is the table of the charges:

```elixir
iex> {:ok, first} = Studio.Gateway.charge("card_ok", 2500, "booking-41")
iex> {:ok, second} = Studio.Gateway.charge("card_ok", 2500, "booking-41")
iex> first == second
true
iex> Studio.Repo.aggregate(Studio.Gateway.Charge, :count)
1
```

```elixir
iex> {:ok, _charge} = Studio.Gateway.charge("card_ok", 2500, nil)
iex> {:ok, _charge} = Studio.Gateway.charge("card_ok", 2500, nil)
iex> Studio.Repo.aggregate(Studio.Gateway.Charge, :count)
2
```

Stripe, Adyen and most other payment services accept such a key. For your own tables, a unique index or an upsert does the same work. Some outside services have no key, for example most email services. A reminder can then go out two times, and you must decide if that is acceptable.

| Technique | Example |
| --- | --- |
| Check the current state before the work | `"paid" -> :ok` in `ChargeCard` |
| An idempotency key for an outside service | `"booking-#{booking.id}"` for the gateway |
| A unique index and an upsert in your tables | the unique index on `charges.idempotency_key` |
| The change and the next job in one transaction | `mark_paid/2` updates the booking and inserts `SendReceipt` together |

## 9. A Unique Job Is a Check at the Insert

### The Receipt Goes Out One Time

`SendReceipt` must run one time for each booking. The option `unique` tells `Oban.insert/2` to look for an equal job before it inserts a new one:

```elixir
use Oban.Worker, queue: :mailers, unique: [keys: [:booking_id], period: :infinity]
```

```elixir
iex> {:ok, first} = Oban.insert(Studio.Workers.SendReceipt.new(%{booking_id: 7}))
iex> {:ok, second} = Oban.insert(Studio.Workers.SendReceipt.new(%{booking_id: 7}))
iex> {first.conflict?, second.conflict?, second.id == first.id}
{false, true, true}
iex> Studio.Repo.aggregate(Oban.Job, :count)
1
```

The second insert returns `{:ok, job}`, not an error. The job is the row that already exists, with `conflict?: true`.

| Option | Default | What it compares |
| --- | --- | --- |
| `fields` | `[:args, :queue, :worker]` | The columns that must be equal |
| `keys` | `[]`, all keys | The keys of `args` or `meta` that must be equal. `SendReceipt` compares only `booking_id` |
| `period` | 60 seconds. `unique: true` gives `:infinity` | How old the other job can be. `:infinity` has no limit |
| `timestamp` | `:inserted_at` | The column that `period` applies to |
| `states` | `:successful`: all states except `cancelled` and `discarded` | The states of the other job that count |

### How the Basic Engine Checks

The Basic engine is the engine for PostgreSQL. For a unique job, `Oban.insert/2` runs these steps in one transaction:

1. `SELECT pg_try_advisory_xact_lock(key)`, with a key from the unique values.
2. If another transaction holds the lock, it returns at once with `conflict?: true` and a job that has no id. It inserts nothing.
3. Else, it selects one row with the same values, in the states, in the period.
4. If it finds a row, it returns that row with `conflict?: true`. Else, it inserts the new row.

Step 2 does not wait for the other transaction. If the other transaction rolls back after step 2, no job exists. For the receipt, this cannot happen. `mark_paid/2` in section 4 updates the booking before it inserts the receipt. The `UPDATE` locks the row of the booking. A second run therefore waits for the commit of the first run, and then finds its receipt in step 3.

### What the Check Does Not Do

The check is a query, not a constraint of the database. These cases insert a second job:

| Case | Why |
| --- | --- |
| The Pruner deleted the first job | `period: :infinity` only covers the rows that exist. The config of section 2 prunes finished jobs after one day |
| `Oban.insert_all/2` | The Basic engine does not check `unique` in `insert_all/2` |
| A row that `Repo.insert/2` or SQL wrote | Only `Oban.insert/2` runs the check |
| The other job is `cancelled` or `discarded` | The default `:successful` states leave them out |

```elixir
iex> {:ok, first} = Oban.insert(Studio.Workers.SendReceipt.new(%{booking_id: 7}))
iex> Studio.Repo.delete!(first)
iex> {:ok, again} = Oban.insert(Studio.Workers.SendReceipt.new(%{booking_id: 7}))
iex> again.conflict?
false
```

```elixir
iex> jobs = Oban.insert_all([Studio.Workers.SendReceipt.new(%{booking_id: 7}), Studio.Workers.SendReceipt.new(%{booking_id: 7})])
iex> length(jobs)
2
```

A unique job also does not stop two runs at the same time. It only stops a second insert. For an effect that must happen one time, use the techniques of section 8, or a unique index in your own table.

## 10. Scheduled Jobs and Cron

### A Job for a Later Time

`book/1` inserts the reminder with a time two hours before the class:

```elixir
defp reminder(booking) do
  SendReminder.new(%{booking_id: booking.id},
    scheduled_at: DateTime.add(booking.starts_at, -2, :hour)
  )
end
```

```elixir
iex> {:ok, booking} =
...>   Studio.Bookings.book(%{
...>     email: "ana@example.com",
...>     class_name: "Yoga",
...>     starts_at: ~U[2027-01-10 18:00:00Z],
...>     amount_cents: 2500,
...>     card: "card_ok"
...>   })
iex> [reminder] = Studio.Repo.all(Oban.Job.query(worker: Studio.Workers.SendReminder))
iex> {reminder.state, reminder.scheduled_at}
{"scheduled", ~U[2027-01-10 16:00:00.000000Z]}
iex> booking.starts_at
~U[2027-01-10 18:00:00Z]
```

The row is `scheduled`. The stager on the leader makes it `available` at its time, and the producer of `mailers` runs it. `scheduled_in: {2, :hours}` sets a time relative to now. A time in the past also gives `scheduled`, and the stager makes it available within a second.

### The Data Can Change Before the Job Runs

The class is weeks away, and the member can cancel the booking before the reminder runs. `cancel/1` changes the booking and cancels the reminder in one transaction:

```elixir
def cancel(booking) do
  Repo.transact(fn ->
    reminders = Oban.Job.query(worker: SendReminder, args: %{booking_id: booking.id})

    with {:ok, booking} <- Repo.update(change(booking, status: "cancelled")),
         {:ok, _cancelled} <- Oban.cancel_all_jobs(reminders) do
      {:ok, booking}
    end
  end)
end
```

```elixir
iex> {:ok, booking} =
...>   Studio.Bookings.book(%{
...>     email: "ana@example.com",
...>     class_name: "Yoga",
...>     starts_at: ~U[2027-01-10 18:00:00Z],
...>     amount_cents: 2500,
...>     card: "card_ok"
...>   })
iex> {:ok, _booking} = Studio.Bookings.cancel(booking)
iex> for job <- Oban.Job |> Studio.Repo.all() |> Enum.sort_by(& &1.id), do: {job.worker, job.state}
[{"Studio.Workers.ChargeCard", "available"}, {"Studio.Workers.SendReminder", "cancelled"}]
```

`SendReminder` also reads the booking and checks the status when it runs. The two defenses cover different cases. The cancel stops a reminder that has not started. The check stops a reminder for a booking that another path cancelled, for example an `UPDATE` that does not call `cancel/1`. `ChargeCard` checks the status in the same way, so a charge for a cancelled booking returns `{:cancel, "the booking is cancelled"}`.

### Cron Inserts a Job Each Time

`DailyReport` is a worker that sends the number of paid bookings to the owner each morning. The config has one cron entry for it:

```elixir
cron: [crontab: [{"0 6 * * *", Studio.Workers.DailyReport}]]
```

`Oban.Cron` runs on each node, but only the leader inserts. At the start of each minute, the leader checks each entry against the time, and inserts a normal job for each entry that matches. The job has `meta` with `"cron" => true` and the expression.

| Fact | Consequence |
| --- | --- |
| The time zone is `Etc/UTC` by default | `"0 6 * * *"` is 06:00 UTC. An entry can name a time zone, and the project then needs a time zone database such as `tz` |
| The leader checks only the current minute | When no leader runs at 06:00, for example during a deploy, the 06:00 job is not inserted later |
| A cron job is a normal job | It retries, it can run two times, and it gets the backoff of its worker |
| `scheduled_at` moves at each retry | `DailyReport` uses `inserted_at`, the time of the cron insert, to choose its day |

Celery beat is one extra process, and you must run exactly one beat. With Oban, each node runs `Oban.Cron`, and the election in `oban_peers` gives one leader. The leader can change when a node stops, and the next leader continues at the next minute.

## 11. Queues, Limits and the Database Pool

### The Limit Applies to Each Node

`queues: [payments: 2]` starts the queue `payments` with a limit of 2 on each node that has this config. Three nodes run up to six charges at the same time. The open-source Oban has no limit across nodes. Oban Pro has a global limit and a rate limit for a queue.

A node with `queues: []` runs no jobs. It can still insert jobs. Many projects run the web nodes with `queues: []`, and separate worker nodes with the queues. The config of each node decides, for example from an environment variable in `config/runtime.exs`.

### One Queue for Each Kind of Work

Each queue has its own producer and its own limit. A slow job takes one place in its own queue, not in the other queues. `Studio` has three queues:

| Queue | Limit | Why |
| --- | --- | --- |
| `payments` | 2 | The payment service accepts few calls at the same time |
| `mailers` | 5 | Emails are fast and many |
| `reports` | 1 | A report reads many rows, and one at a time is enough |

With one queue for all work, ten slow reports fill all places, and the charges wait behind them. The [tutorial on process design](../process-design/index.md#4-one-server-makes-all-callers-wait-in-one-queue) shows the same effect with one process.

Inside one queue, `priority` orders the jobs: 0 first, 9 last. A steady flow of priority 0 jobs can make a priority 9 job wait for a long time.

### Each Running Job Can Use a Connection

A job that runs a query takes a connection from the pool of the repo for the time of the query. A job that calls `Repo.transact/2` keeps the connection for the whole transaction. The web requests of the same node use the same pool. `Studio` has limits of 2, 5 and 1, so up to 8 jobs on each node, and a pool of 10. Oban also uses the pool for each fetch, each acknowledgement, the stager, the Pruner and Lifeline. The notifier opens one more connection of its own, outside the pool.

When the sum of the limits is near the size of the pool, the jobs and the requests wait for connections. The [Ecto tutorial](../ecto/index.md#when-all-connections-are-busy) shows what a caller does when all connections are busy.

### Change a Queue While It Runs

| Function | What it does |
| --- | --- |
| `Oban.pause_queue(queue: :payments)` | Stops the fetches of the queue. The jobs that run now continue |
| `Oban.resume_queue(queue: :payments)` | Starts the fetches again |
| `Oban.scale_queue(queue: :payments, limit: 4)` | Changes the limit |
| `Oban.start_queue(queue: :exports, limit: 2)` | Starts a queue that the config does not have |
| `Oban.stop_queue(queue: :exports)` | Stops a queue, with the grace period |
| `Oban.check_queue(queue: :payments)` | Returns the limit, the paused flag and the ids of the jobs that run now on this node |

The functions that change a queue act on all nodes by default: they send a signal through the notifier. The option `local_only: true` limits the change to the current node. A change does not stay after a restart, because each node reads its config again.

## 12. Tests With Oban.Testing

### Manual Mode

The test config sets `testing: :manual`:

```elixir
config :studio, Oban, testing: :manual
```

In manual mode, Oban starts no queues, no stager and no services. `Oban.insert/2` still writes the row in the database, inside the transaction of the SQL sandbox. A test then checks the rows, or runs the jobs by itself. `use Oban.Testing, repo: Studio.Repo` imports the helpers. The function `booking_attrs/1` of these tests returns the map for `book/1`:

```elixir
test "a booking enqueues a charge now and a reminder two hours before the class" do
  {:ok, booking} = Bookings.book(booking_attrs())

  assert_enqueued worker: ChargeCard, args: %{booking_id: booking.id}, queue: :payments
  assert_enqueued worker: SendReminder, scheduled_at: ~U[2027-01-10 16:00:00Z]
end
```

```elixir
test "a declined card cancels the job and marks the booking as declined" do
  {:ok, booking} = Bookings.book(booking_attrs(card: "card_declined"))

  assert {:cancel, :card_declined} = perform_job(ChargeCard, %{booking_id: booking.id})
  assert Bookings.get!(booking.id).status == "declined"
end
```

| Helper | What it does |
| --- | --- |
| `assert_enqueued/1`, `refute_enqueued/1` | Checks for a job in the states `available` or `scheduled` that matches the options |
| `all_enqueued/1` | Returns the jobs that match, for a match with a pattern |
| `perform_job/3` | Builds a job with the args as JSON, calls `perform/1`, and fails the test on a return value that is not valid |
| `Oban.drain_queue/1` | Runs the available jobs of one queue in the test process, and writes their states |

`perform_job/3` converts the args to JSON and back, as a real run does. A test with atom keys in the args therefore finds the bug of section 3. It also fails the test when `perform/1` returns `nil` or `:error`, the trap of section 6.

### Inline Mode

`testing: :inline` runs each job inside `Oban.insert/2`, in the process of the caller, and writes no row. `Oban.Testing.with_testing_mode/2` turns it on for one test. It is fast, but it changes the order of events:

- A job runs inside the transaction of the insert, before the commit. A test in inline mode does not see the effects of section 4.
- A scheduled job also runs at once. In inline mode, `book/1` sends the reminder at the time of the booking, not two hours before the class.

### Tests With Real Queues

The SQL sandbox does not work with real queues. The producers run in their own processes, and the notifications go out only at a commit, which a sandbox test never does. A test with real queues must therefore turn off the sandbox, start an Oban instance with queues, and delete all rows at the end. The [Ecto tutorial](../ecto/index.md#tests-that-need-real-commits) explains tests with real commits.

## 13. The Jobs Table in Production

### The Pruner Keeps the Table Small

Oban does not delete a row when a job ends. Without the `pruner` key, the table keeps each finished job forever. The table and its indexes grow, and the fetch, which reads an index of this table, becomes slower.

With `pruner: [max_age: {1, :day}]`, the leader deletes up to 10,000 `completed`, `cancelled` and `discarded` rows each 30 seconds, when they are older than one day. With the key and no `max_age`, the default is 60 seconds. Choose the age that you need for support and for unique jobs (section 9).

The table gets many updates and deletes, so its indexes can grow even when the number of rows stays the same. The service `reindexer: Oban.Reindexer` rebuilds the indexes on `args` and `meta` each day at midnight UTC, on the leader. It also deletes the indexes of Oban that a failed rebuild left invalid. Its option `indexes` adds other indexes to the list.

### Read the Table

The table is a normal table, so a query answers most questions about the jobs:

```elixir
iex> {:ok, _booking} =
...>   Studio.Bookings.book(%{
...>     email: "ana@example.com",
...>     class_name: "Yoga",
...>     starts_at: ~U[2027-01-10 18:00:00Z],
...>     amount_cents: 2500,
...>     card: "card_ok"
...>   })
iex> import Ecto.Query
iex> Oban.Job
...> |> group_by([j], [j.queue, j.state])
...> |> select([j], {j.queue, j.state, count(j.id)})
...> |> order_by([j], [j.queue, j.state])
...> |> Studio.Repo.all()
[{"mailers", "scheduled", 1}, {"payments", "available", 1}]
```

`Oban.Job.query/1` builds such a query from a keyword list, for example `Oban.Job.query(state: :retryable, worker: ChargeCard)`.

### Telemetry and a Dashboard

Oban sends telemetry events for each job and each service. `Oban.Telemetry.attach_default_logger()` logs one structured line for each event.

| Event | When | Useful values |
| --- | --- | --- |
| `[:oban, :job, :start]` | The job process starts | `job`, `queue`, `worker`, `attempt` |
| `[:oban, :job, :stop]` | The job ended with success, cancel or snooze, and Oban wrote the row | `duration`, `queue_time`, `state` |
| `[:oban, :job, :exception]` | The job failed, and Oban wrote the row | `kind`, `reason`, `stacktrace`, `state` |
| `[:oban, :plugin, :stop]` | A service such as Lifeline ended a run | for example `rescued_jobs` |

`queue_time` is the time between `scheduled_at` and the start of the attempt. When it grows, the queue has too few places for its jobs.

Oban Web is a dashboard for the jobs, as a Phoenix LiveView page. It is a separate Hex package, `oban_web`, with the Apache 2.0 license.

## 14. Traps for Each Background

### From Python

- Celery acknowledges a task message before the task runs, unless you set `acks_late`. A crash then loses the task. An Oban job stays in the table until it ends, so it runs again after a crash. Write each job for two runs.
- In Celery, an exception does not retry unless you ask for it. In Oban, each exception retries, up to 20 attempts by default.
- Django code often calls `transaction.on_commit(lambda: task.delay(...))`. With Oban, insert the job in the transaction. Do not move the insert after the commit.
- Celery beat must run as one process. Oban Cron runs on each node, and only the leader inserts.

### From Go

- River works like Oban: jobs in PostgreSQL, an insert in a transaction, `SKIP LOCKED`. The names differ: `JobSnooze` is `{:snooze, seconds}`, and `JobCancel` is `{:cancel, reason}`.
- The args are not a typed struct. `perform/1` gets a map with string keys, and you match the keys with a pattern.
- A panic in a goroutine can stop a whole Go program. In Oban, each job runs in its own process. A crash fails only that job, and Oban writes the error into the row.

### From C#

- Hangfire calls a method with its arguments. Oban calls `perform/1` with the job, and the args are a JSON map.
- `[AutomaticRetry(Attempts = 10)]` is `max_attempts: 10` in `use Oban.Worker`. The worker module holds the retry settings, and `new/2` can change them for one job.
- A `CancellationToken` lets a Hangfire job stop itself. An Oban timeout or cancel stops the process at once, and no cleanup code runs.

### For Everyone

- `perform/1` gets string keys. A pattern with atom keys does not match, and the job fails with a `FunctionClauseError`.
- Any return value except the valid ones counts as a success.
- The limit of a queue applies to each node. Three nodes with `limit: 2` run six jobs at the same time.
- `rescue_after` must be longer than the longest job. Give each worker a `timeout/1`.
- A unique job is a query at the insert. The Pruner, `insert_all/2` and a cancel let a second job in.
- A rename of a worker module, or a change of its args, breaks the rows that wait in the table.
- `scheduled_at` moves at each retry and each snooze. Use `inserted_at` or a value in the args for the time that the job is about.

## 15. Quick Reference

| Task | Code |
| --- | --- |
| Define a worker | `use Oban.Worker, queue: :payments, max_attempts: 10` and `perform/1` |
| Insert a job | `Oban.insert(Worker.new(%{booking_id: id}))` |
| Insert in a transaction | `Oban.insert/2` inside `Repo.transact/2`, or `Oban.insert/4` in an `Ecto.Multi` |
| Insert many jobs | `Oban.insert_all/2`, with no unique check |
| Run later | `new(args, scheduled_at: time)` or `new(args, scheduled_in: {2, :hours})` |
| Retry | return `{:error, reason}`, or raise |
| Stop the retries | return `{:cancel, reason}` |
| Try again later without an attempt | return `{:snooze, seconds}` |
| Limit the time of an attempt | `def timeout(_job), do: :timer.seconds(30)` |
| Change the wait between attempts | `def backoff(%Oban.Job{attempt: attempt}), do: ...` |
| One job for each key | `unique: [keys: [:booking_id], period: :infinity]` |
| A job on a schedule | `cron: [crontab: [{"0 6 * * *", Worker}]]` |
| Rescue orphans | `lifeline: [rescue_after: {30, :minutes}]` |
| Delete old rows | `pruner: [max_age: {1, :day}]` |
| Test a worker | `perform_job(Worker, args)` |
| Test an insert | `assert_enqueued worker: Worker, args: args` |
| Run a queue in a test | `Oban.drain_queue(queue: :payments, with_scheduled: true)` |

| Default | Value |
| --- | --- |
| `max_attempts` | 20 |
| `priority` | 0, the highest |
| `queue` | `:default` |
| `timeout/1` | `:infinity` |
| Backoff after attempt `n` | `15 + 2^n` seconds, plus 0 to 10 percent |
| Stager interval | 1 second |
| `shutdown_grace_period` | 15 seconds |
| Lifeline `rescue_after` | 60 minutes, with the key `lifeline` |
| Pruner `max_age` | 60 seconds, with the key `pruner` |
| `unique` period | 60 seconds |
| Cron time zone | `Etc/UTC` |

## 16. Next Steps

### Resources

- The [Oban documentation](https://hexdocs.pm/oban), with the guides "Ready for Production", "Unique Jobs", "Periodic Jobs" and "Testing".
- The [changelog of Oban 2.24](https://github.com/oban-bg/oban/blob/main/CHANGELOG.md): the service keys, `scheduled_in`, and the snooze that gives back the attempt.
- [Oban Web](https://hexdocs.pm/oban_web), the dashboard.
- The PostgreSQL documentation of [`SELECT ... FOR UPDATE SKIP LOCKED`](https://www.postgresql.org/docs/17/sql-select.html#SQL-FOR-UPDATE-SHARE) and of [`NOTIFY`](https://www.postgresql.org/docs/17/sql-notify.html).
- [River](https://riverqueue.com), the job queue for Go with the same design.
