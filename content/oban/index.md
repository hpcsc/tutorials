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

This tutorial first follows one small job from the insert to the end, with all its code and its row at each moment. Then each section takes one part of this way and goes deeper: the worker, the queue, transactions, results, retries, a server that stops during a job, schedules and tests. You do not need to know Oban or another job library.

<!--more-->

To follow the text, you must be able to read simple Elixir code, and you must know what a database transaction is. The page shows the code that it needs, or says what it does. The links to other tutorials give more detail, but you can skip them.

The text does not cover Oban Pro with its workflows and batches, Oban with MySQL or SQLite, or the installation of the dashboard Oban Web.

The code runs with Elixir 1.20.4, Erlang/OTP 29, Oban 2.24.3, Ecto SQL 3.15.0 and PostgreSQL 17.

## Contents

1. [What a Background Job Is](#1-what-a-background-job-is)
2. [One Job From Start to End](#2-one-job-from-start-to-end)
3. [The Worker and Its Args](#3-the-worker-and-its-args)
4. [How the Queue Runs the Job](#4-how-the-queue-runs-the-job)
5. [The Job and the Data in One Transaction](#5-the-job-and-the-data-in-one-transaction)
6. [The Return Value Decides the Next State](#6-the-return-value-decides-the-next-state)
7. [Retries and Backoff](#7-retries-and-backoff)
8. [A Job Can Run More Than One Time](#8-a-job-can-run-more-than-one-time)
9. [A Unique Job Is a Check at the Insert](#9-a-unique-job-is-a-check-at-the-insert)
10. [Scheduled Jobs and Cron](#10-scheduled-jobs-and-cron)
11. [Queues, Limits and the Database Pool](#11-queues-limits-and-the-database-pool)
12. [Tests With Oban.Testing](#12-tests-with-obantesting)
13. [Oban in Production](#13-oban-in-production)
14. [Oban Next to Other Job Libraries](#14-oban-next-to-other-job-libraries)
15. [Quick Reference](#15-quick-reference)
16. [Next Steps](#16-next-steps)

## 1. What a Background Job Is

### Work That a Request Must Not Wait For

A new member signs up on a web page. The application saves the account and sends a welcome email. The simple way is to send the email in the request. This way has two problems:

- The member waits until the mail server answers.
- When the mail server is down, the email is lost, or the whole request fails.

A background job solves both problems. The request does not send the email. Instead, it saves a note that says "send a welcome email to this member", so it can answer at once. Another process reads the note later and sends the email. When the email fails, the note is still there, so the process can try again.

With Oban, the note is a row in the table `oban_jobs`. The row has a state, which changes from `available` to `executing` and then to `completed`. In this diagram, `SendWelcome` is the module that sends the email, and `perform/1` is its function that does the work:

![A web request inserts a job as a row in the table oban_jobs and answers at once. A queue process takes the row and starts a new process that sends the email. The first attempt fails, so the row stays in the table, and a second attempt sends the email.](steps/first-job.svg)

### The Words

| Word | Meaning |
| --- | --- |
| Job | One piece of work to do, stored as one row |
| Worker | The module with the code of the job |
| Queue | A name that groups jobs, such as `mailers`. Each queue has a process that takes its rows |
| State | The place of the job in its life, such as `available`, `executing` or `completed` |
| Attempt | One run of the job. A job that fails gets another attempt later |

### Why the Job Is a Row in Your Database

Many job libraries use a second system for the jobs. Celery for Python sends each job to Redis or RabbitMQ, and asynq for Go sends it to Redis. But Oban uses the database that the application already has. One transaction can therefore save the data and the job together (section 5).

A row is only data, so it sends no email. The application still needs the code that sends the email, the code that writes the row, and a process that runs the job.

## 2. One Job From Start to End

This section builds all three for the welcome email. It has five steps, and it shows the row of the job after each one.

### Step 1: Install Oban

Oban is a Hex package. It needs a database driver and Ecto SQL, the database library of Elixir. So `mix.exs` gets three packages:

```elixir
{:oban, "~> 2.24"},
{:ecto_sql, "~> 3.15"},
{:postgrex, "~> 0.23"}
```

A migration makes the table `oban_jobs`, which holds the jobs:

```elixir
defmodule Studio.Repo.Migrations.AddObanJobsTable do
  use Ecto.Migration

  def up, do: Oban.Migration.up(version: 14)

  def down, do: Oban.Migration.down(version: 1)
end
```

The command `mix ecto.migrate` runs it. 14 is the newest version of the tables of Oban (section 13).

The config names the queues and the Ecto repo. The repo is the module that the application uses for its database:

```elixir
config :studio, Oban,
  repo: Studio.Repo,
  queues: [mailers: 5]
```

The application now has one queue with the name `mailers`. The number 5 is its limit: at most five jobs of this queue run at the same time on one server.

Oban is one child of the application. It uses the repo, so the repo starts first:

```elixir
children = [
  Studio.Repo,
  {Oban, Application.fetch_env!(:studio, Oban)}
]
```

### Step 2: Write the Worker

The worker is the module that does the work:

```elixir
defmodule Studio.Workers.SendWelcome do
  use Oban.Worker, queue: :mailers

  @impl Oban.Worker
  def perform(%Oban.Job{args: %{"email" => email}}) do
    Studio.Mailer.deliver(email, "Welcome to the studio")
  end
end
```

`queue: :mailers` names the queue of its jobs. When the queue runs a job, Oban calls `perform/1` with this job. The `args` of the job are its data, here the email address, so `perform/1` knows where the email must go. It gives the address to `Studio.Mailer.deliver/2`, a function of the application that sends one email and returns `{:ok, email}` or `{:error, reason}`.

The line `use Oban.Worker` also adds the function `new/2` to the module. It prepares a job of this worker from the args, and step 3 uses it.

A worker is only code. No process starts for it, and nothing waits in it.

### Step 3: Insert the Job

A new member signs up. The web request saves the account, and then calls `Oban.insert/2`:

```elixir
iex> {:ok, job} = Oban.insert(Studio.Workers.SendWelcome.new(%{email: "ana@example.com"}))
iex> {job.worker, job.queue, job.state, job.attempt, job.max_attempts}
{"Studio.Workers.SendWelcome", "mailers", "available", 0, 20}
```

The table `oban_jobs` has a new row now:

| Column | Value | Meaning |
| --- | --- | --- |
| `worker` | `"Studio.Workers.SendWelcome"` | The code to run |
| `args` | `{"email": "ana@example.com"}` | The data for the code |
| `queue` | `"mailers"` | The queue that runs the job |
| `state` | `"available"` | The job can run now |
| `attempt` | 0 | No attempt started yet |
| `max_attempts` | 20 | Oban tries the job at most 20 times |

The request is done with the email, so it sends its page to the browser and does not wait.

### Step 4: Oban Runs the Job

You do not call the worker. Oban does these things by itself:

1. PostgreSQL tells the process of the queue `mailers` that its queue has a new job.
2. The queue process takes the row. It sets the state to `executing` and the attempt to 1.
3. The queue process starts a new process for this job.
4. The new process reads the name of the worker in the row, finds the module, and calls its `perform/1`.
5. `perform/1` sends the email and returns `{:ok, email}`. The process writes `completed` into the row, and ends.

The row changes like this:

| Moment | `state` | `attempt` |
| --- | --- | --- |
| After the insert | `available` | 0 |
| While `perform/1` runs | `executing` | 1 |
| After `perform/1` | `completed` | 1 |

On a laptop, all this took about 20 ms, without the time that a real mail server needs.

### Step 5: An Attempt Fails

Now the mail server is down when another member signs up. `perform/1` cannot send the email, so it returns `{:error, :mail_server_down}`. But the work is not lost. Oban keeps the row, writes the error into it, and sets a time for the next attempt:

| Moment | `state` | `attempt` | What the row holds |
| --- | --- | --- | --- |
| After attempt 1 | `retryable` | 1 | The error, and a time 17 to 18 seconds later |
| After that time | `available` | 1 | The same error |
| While attempt 2 runs | `executing` | 2 | The same error |
| After attempt 2 | `completed` | 2 | The same error |

Each second, Oban looks for rows whose time passed, and makes them `available`. The mail server is up again at attempt 2, so the member gets the email. You wrote no code for this. The return value `{:error, reason}` was enough.

### Where Each Section Goes Deeper

This was the whole way of a job. Each of the next sections takes one part of it:

| Part of the way | The question | Where |
| --- | --- | --- |
| The worker and its args | What can a job hold, and what can you set? | Section 3 |
| The queue | How does a queue find its rows, also with many servers? | Section 4 |
| The insert | How do you save data and its job together? | Section 5 |
| The result | What can `perform/1` return? | Section 6 |
| The next attempt | When does it run? | Section 7 |
| A stop in the middle | What happens when work runs two times? | Section 8 |

Sections 9 to 11 add unique jobs, schedules and limits. Sections 12 and 13 show tests and production.

One part of the code above looks like an error. Step 3 gives the args with the key `email:`, an atom, but `perform/1` matches the key `"email"`, a string. The job works only because the args change on their way through the row.

## 3. The Worker and Its Args

This section follows the args from `new/2` into the row, and back to `perform/1`. It also shows what else a job can hold, because steps 2 and 3 used the shortest form of a worker and of an insert.

### `new/2` Builds a Changeset, Not a Job

`SendWelcome.new/2` came from `use Oban.Worker`. It does not write to the database:

```elixir
iex> changeset = Studio.Workers.SendWelcome.new(%{email: "ana@example.com"})
iex> changeset.valid?
true
iex> changeset.changes
%{
  args: %{email: "ana@example.com"},
  queue: "mailers",
  worker: "Studio.Workers.SendWelcome"
}
```

The result is an Ecto changeset: the values for a new row, and the errors that the checks of these values found. Only `Oban.insert/2` writes the row. The options of `use` are the defaults of the worker, and the second argument of `new/2` changes them for one job:

```elixir
iex> changeset = Studio.Workers.SendWelcome.new(%{email: "ana@example.com"}, priority: 1, max_attempts: 5)
iex> {changeset.changes.priority, changeset.changes.max_attempts}
{1, 5}
```

You can set the queue, the maximum number of attempts, the time to run (section 10), the priority, the tags and the meta. Priority 0 is the default and runs first, and 9 runs last. The tags are a list of labels. The meta is a map with data about the job that does not belong in its args.

### The Args Come Back With String Keys

The row holds the args as JSON, and JSON has no atoms. So the key `email:` becomes the string `"email"`. The job that `Oban.insert/2` returns still has the args of your code. `perform/1` gets the args from the row:

```elixir
iex> args = %{email: "ana@example.com", joined_at: ~U[2027-01-10 18:00:00Z], plan: :yearly, address: %{city: "Perth"}}
iex> {:ok, job} = Oban.insert(Studio.Workers.SendWelcome.new(args))
iex> Studio.Repo.reload!(job).args
%{
  "address" => %{"city" => "Perth"},
  "email" => "ana@example.com",
  "joined_at" => "2027-01-10T18:00:00Z",
  "plan" => "yearly"
}
```

A pattern with the key `email:` does not match this map, so each attempt fails with a `FunctionClauseError`.

Each value becomes a JSON value too. The `DateTime` is a string now, and so is the atom `:yearly`. `perform/1` must parse the date again with `DateTime.from_iso8601/1`. A tuple, a pid and a struct without a JSON encoder do not go in at all:

```elixir
iex> try do
...>   Oban.insert(Studio.Workers.SendWelcome.new(%{email: {:address, "ana@example.com"}}))
...> rescue
...>   error in Protocol.UndefinedError -> {error.protocol, error.value}
...> end
{JSON.Encoder, {:address, "ana@example.com"}}
```

Give the job only ids and plain values. The worker then reads the current data from the database when it runs. A copy of the data in the args is from the time of the insert, and the data can change before the job runs.

### What `use Oban.Worker` Writes

`use Oban.Worker` is a macro. The [tutorial on macros](../elixir-macros/index.md#4-use-inserts-code-at-its-line) shows how `use` works. For a worker, it writes these functions into the module:

| Function | What it does | Can you replace it |
| --- | --- | --- |
| `new/2` | Builds a changeset for a job of this worker, with the options of `use` as defaults | yes |
| `backoff/1` | The seconds before the next attempt after an error (section 7) | yes |
| `timeout/1` | The maximum time of one attempt, in milliseconds. The default is `:infinity` | yes |
| `__opts__/0` | The options of `use`, with the name of the worker | yes, but `new/2` and `Oban.Cron` read it, so keep it |

It also checks the options when the module compiles. A queue that is not an atom or a string, or a priority outside 0 to 9, stops the compile.

The job now has its code, its args and its queue. One problem is left when the application runs on more than one server. Each server has a process for the queue `mailers`, and two of them can look at the table at the same moment. Both see the same `available` row, and the member must not get two emails.

## 4. How the Queue Runs the Job

Step 4 said that a queue process takes the row and starts a process for the job. This section shows how, and why only one server gets each row. Four names are necessary for it:

- Oban calls the queue process a **producer**.
- A **node** is one running copy of your application. An application on three servers has three nodes. Each node has its own producer for each queue, and all producers read the same table.
- The **leader** is one node that Oban elects for all work that must happen one time, and not on each node.
- The **stager** is a process of Oban that makes the scheduled jobs and the retries `available` at their time. Every node has one, but only the stager of the leader works.

To write your first jobs, you need these names, the first diagram and [the last part of this section](#each-job-runs-in-its-own-process). You can skip the other parts now, and read them when you want to know how many nodes share one table.

### From the Insert to `perform/1`

PostgreSQL can send a short message, a notification, to each connection that asked for it with `LISTEN`. `Oban.Notifiers.Postgres` is a process that holds one such connection. The producer knows its limit and the jobs that run now. The difference is its number of free places.

This diagram shows the messages behind step 4, for the same job. The SQL of point 5 comes after it:

![The way of one job from the insert to perform/1, as messages between five parts. 1: Oban.insert/2 inserts the job in the table oban_jobs. The row is available. Then it calls pg_notify. 2: PostgreSQL sends the notification to Oban.Notifiers.Postgres on each node. 3: The notifier sends a message to each producer on its node. The message has only the name of the queue, not the job, and only the producer of mailers reacts. 4: The producer waits about 5 ms. 5: The producer fetches from the table with FOR UPDATE SKIP LOCKED, up to its number of free places, and sets the row to executing. 6: PostgreSQL returns the rows, with the worker and the args. 7: The producer starts a new task, and the task calls SendWelcome.perform/1. 8: The task writes the next state of the row, here completed. 9: The task ends, so the producer has a free place and fetches again. Each second, the stager on the leader makes scheduled jobs and retries available at their time, and notifies each queue that has available rows, so a lost notification does not lose the job.](images/insert-to-perform.svg)

The notification has only the name of the queue. The producer gets the job from the table, with its own fetch.

### The Producer Fetches Rows With One Statement

When the producer fetches, it asks for one row for each free place: a limit of 2 with 1 job that runs asks for 1 row. This is the SQL of a fetch in the queue `mailers`, from the log of the database, with line breaks for this page:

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
-- ["mailers", 5, "executing", ~U[2027-01-01 12:09:42.665215Z], ["node-a", "8b2d6fe5-..."], 1]
```

| Part | What it does |
| --- | --- |
| `WHERE state = 'available' AND queue = $1` | Only jobs that can run now, in this queue |
| `ORDER BY priority, scheduled_at, id` | Priority 0 first. In one priority, the oldest time first. The index `oban_jobs_state_queue_priority_scheduled_at_id_index` has the same order |
| `LIMIT $2` | The free places of the producer |
| `FOR UPDATE SKIP LOCKED` | Locks the selected rows. A second fetch at the same time does not wait for these rows: it skips them and takes the next rows |
| `UPDATE ... SET state = 'executing'` | Marks the rows in the same statement. When the transaction commits, no other producer sees them as available |
| `attempt = attempt + 1` | The attempt starts at the fetch, not at the end of the job |
| `attempted_by` | The name of the node and the id of the producer. Section 8 uses it |

![Two producers fetch from one table at the same time. The table oban_jobs holds six available rows of one queue, with ids 1 to 6. The producer of node-a has a limit of 2 and no job that runs, so it asks for 2 rows. Its statement locks rows 1 and 2 with FOR UPDATE SKIP LOCKED, and sets them to executing. At the same time, the producer of node-b asks for 2 rows. Rows 1 and 2 are locked, so its statement skips them and takes rows 3 and 4. Rows 5 and 6 stay available. No producer waits for a lock, and no row goes to two producers.](images/skip-locked.svg)

Without `SKIP LOCKED`, the second statement waits until the first transaction ends. Then it finds that the other producer took the rows that it waited for. With `SKIP LOCKED`, many nodes fetch from one table at the same time, and each row goes to one producer only.

### What Starts a Fetch

The producer does not ask the database in a loop. These events start a fetch:

| Event | Where it comes from |
| --- | --- |
| A job of the queue ends | The producer itself. A free place means a new fetch |
| A new available job in the queue | The notification of `Oban.insert/2` |
| A scheduled job or a retry becomes available | The stager, each second. It runs one `UPDATE` and then sends a notification to the queues that have available jobs |
| A command | `Oban.resume_queue/2`, `Oban.scale_queue/2` and other functions send a signal |
| A timer | Each producer refreshes its state about each 60 seconds, and fetches again |

After each event, the producer waits about 5 ms before it fetches. The exact time is random. Many events in a short time therefore cause one fetch.

<details class="deep">
<summary>Deep dive: when the notifications do not arrive</summary>

### When the Notifications Do Not Arrive

`Oban.Notifiers.Postgres` uses `LISTEN` and `NOTIFY` on one connection of its own. PgBouncer in transaction mode does not keep the `LISTEN` of a connection, so the notifications do not arrive. `Oban.Sonar` sends a ping notification and checks that it comes back. When it does not come back, the stager changes to a local mode. In that mode, each node, not only the leader, sends a message to its own producers each second. The jobs still run, but a new job waits up to one second, and each node asks the database each second.

With PgBouncer, use `notifier: Oban.Notifiers.PG`. It sends the notifications between the nodes with distributed Erlang, so the nodes must form a cluster. The notifications of `Oban.Notifiers.PG` do not wait for the commit.

</details>

### Each Job Runs in Its Own Process

For each row that the fetch returns, the producer starts a task, which is a process that runs one function and then ends. The `Task.Supervisor` of the queue holds these tasks. A supervisor is a process that starts other processes, and stops them when the application stops. Each task does this work:

1. It sends the telemetry event `[:oban, :job, :start]`.
2. It finds the module from the string in `worker`, with `Oban.Worker.from_string/1`.
3. It starts a timer for `timeout/1`, if the worker gives a number.
4. It calls `perform/1`, and catches each exception, exit and throw.
5. It writes the next state of the row with one `UPDATE` (section 6).
6. It sends `[:oban, :job, :stop]` or `[:oban, :job, :exception]`.

The producer monitors each task. When a task process stops before point 5, for example at the timeout, the producer writes the failure. Then it starts a new fetch. A crash of one job does not stop the producer or the other jobs.

The worker is a string in the row, not a module. Oban finds the module when the job runs, maybe days after the insert. If you rename a worker module, the rows with the old name fail with `unknown worker`, and they retry until they reach `max_attempts`. The same applies to a change of the args: a row from before a deploy has the old args. Keep the old name and the old args until no row uses them.

All this starts only when the row exists. In step 3, the request saved the account, and then it inserted the job. If the server stops between the two, the member has an account but never gets the email.

## 5. The Job and the Data in One Transaction

The account and its job belong in one transaction: then both rows exist, or none of them. This section shows it with a larger example, which the rest of the tutorial uses.

### A Booking Needs Two Jobs

The application `Studio` sells places in fitness classes. When a member books a class, two things must happen later: the application charges the card, and it sends a reminder two hours before the class. Each one is a job with its own worker:

| Worker | What it does | Queue |
| --- | --- | --- |
| `ChargeCard` | Charges the card (section 6) | `payments`, a second queue with a limit of 2 |
| `SendReminder` | Sends an email two hours before the class (section 10) | `mailers` |

`Studio.Bookings.book/1` inserts the booking and both jobs in one transaction:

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

`reminder/1` builds the second job with a later time. `Repo.transact/2` commits when the function returns `{:ok, value}`, and rolls back when it returns `{:error, reason}`. `Oban.insert/2` runs in the same process and with the same repo, so it uses the connection of this transaction. The [Ecto tutorial](../ecto/index.md#a-transaction-belongs-to-one-process) explains why.

This example and the next ones run in a test. Each one starts with empty tables, and no queue runs in the test (section 12). The jobs therefore stay as `book/1` wrote them. After a good booking, all three rows exist:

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

With an amount of 0, the booking is not valid. The transaction rolls back, and no job exists:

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

The jobs hold only the id of the booking. Each worker reads the booking when it runs, so it sees the booking as it is at that time.

### A Broker Is a Second System

A broker is a system that takes jobs and gives them to workers, such as Redis or RabbitMQ. With a broker, the data and the job go to two systems, and no transaction covers both. A crash between the two writes leaves one of them without the other:

![Three ways to save a booking and its job, each with the place of a crash. Top: a broker after the commit. The code commits the booking to PostgreSQL, then sends the job to Redis. A crash after the commit and before the send leaves a booking that nobody charges. Middle: a broker before the commit. The code sends the job, then commits. A worker can run the job before the commit and find no booking, and a rollback leaves a job for a booking that does not exist. Bottom: Oban. The code inserts the booking and the job row in one PostgreSQL transaction. A crash before the commit removes both, and after the commit both exist. The producer cannot see the job row before the commit.](images/one-transaction.svg)

Django has `transaction.on_commit()` to send a Celery task after the commit. It solves the second case of the diagram, but not the first: the process can still stop after the commit and before the send. The usual fix is an outbox table, which you write in the transaction and send from later. The table `oban_jobs` is that outbox, and Oban runs the jobs directly from it.

### The Notification Waits for the Commit

Inside a transaction, the notification of section 4 is a part of the transaction too. PostgreSQL sends it only at the commit, and drops it at a rollback. Therefore no producer looks for the job before the row is visible.

Without a transaction, as in step 3, the insert commits first and the notification follows. If the process stops between the two, the row still exists, and the stager tells the queue within a second.

### Other Ways to Insert

An `Ecto.Multi` is a list of steps with names, and `Repo.transaction/1` runs all steps in one transaction. `Oban.insert/4` adds a job as one more step. The function form gets the results of the steps before it. Here, `booking_attrs/0` returns a map for `book/1`:

```elixir
Ecto.Multi.new()
|> Ecto.Multi.insert(:booking, Booking.changeset(booking_attrs()))
|> Oban.insert(:charge, fn %{booking: booking} ->
  ChargeCard.new(%{booking_id: booking.id})
end)
|> Repo.transaction()
```

`Oban.insert_all/2` inserts many jobs with one `INSERT` statement. It is much faster than one `Oban.insert/2` for each job. But it does not check the `unique` option of a job (section 9).

| Function | When to use it |
| --- | --- |
| `Oban.insert/2` | One job. It returns `{:ok, job}` or `{:error, changeset}` |
| `Oban.insert!/2` | One job. It raises on an error |
| `Oban.insert/4` | One job as a step of an `Ecto.Multi` |
| `Oban.insert_all/2` | Many jobs at a time, without the unique check |

After `book/1`, the job `ChargeCard` is in the table, but it has no code yet. Its work is harder than an email, because a payment can end in more than two ways. For example, the bank declines the card, or the payment service asks the application to come back later.

## 6. The Return Value Decides the Next State

`SendWelcome` had two results: the email went out, or it did not. This section builds `ChargeCard` one result at a time.

### The Worker That Charges a Card

`Studio.Gateway` stands in for a payment service. Its function `charge/3` gets the card, the amount and a key, and returns `{:ok, charge_id}` or an error. The key prevents a second charge for the same booking (section 8). This is the first part of the worker:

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
```

`perform/1` reads the booking, and charges the card only when the booking still waits for its payment. `charge/1` calls the gateway and gives the answer to `finish/2`:

```elixir
defp charge(booking) do
  booking.card
  |> Gateway.charge(booking.amount_cents, "booking-#{booking.id}")
  |> finish(booking)
end

defp finish({:ok, charge_id}, booking), do: Bookings.mark_paid(booking, charge_id)
```

`finish/2` has one clause for each answer. This first clause is for a charge that worked. `Bookings.mark_paid/2` saves the result:

```elixir
def mark_paid(booking, charge_id) do
  Repo.transact(fn ->
    booking |> lock_row!() |> record_charge(charge_id)
  end)
end

defp record_charge(%{status: "pending"} = booking, charge_id) do
  with {:ok, booking} <- Repo.update(change(booking, status: "paid", charge_id: charge_id)),
       {:ok, _job} <- Oban.insert(SendReceipt.new(%{booking_id: booking.id})) do
    {:ok, booking}
  end
end
```

In one transaction, the booking becomes paid, and a job for the receipt goes into the table. `lock_row!/1` reads the booking again and locks its row until the commit. Section 8 shows why this is necessary.

`mark_paid/2` returns `{:ok, booking}`, and `finish/2` and `perform/1` return the same value. Oban completes the job. It does not use the value after `:ok`.

### `{:error, reason}`: Run It Again Later

Sometimes the gateway does not answer in time. The next attempt can work, so the clause returns an error:

```elixir
defp finish({:error, :timeout}, _booking), do: {:error, :gateway_timeout}
```

With the card `"card_flaky"`, the first two calls to the gateway time out. In a test, `Oban.drain_queue/1` runs the jobs of a queue at once, so you can look at the row after one attempt:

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

An exception has the same effect as `{:error, reason}`: the job runs again. An exit and a throw too. The column `errors` gets one entry for each failed attempt, so the row holds the history of the job.

A bug in a worker therefore runs again many times, because `max_attempts` is 20 by default. Set it for each worker to a number that makes sense for the work. `ChargeCard` has 10.

### `{:cancel, reason}`: Do Not Run It Again

The bank can decline the card. Another attempt gives the same answer, so the clause stops the job:

```elixir
defp finish({:error, :declined}, booking) do
  with {:ok, _booking} <- Bookings.mark_declined(booking), do: {:cancel, :card_declined}
end
```

`Bookings.mark_declined/1` changes the status of the booking. Then the job becomes `cancelled`, and no attempt follows:

```elixir
iex> {:ok, booking} =
...>   Studio.Bookings.book(%{
...>     email: "ana@example.com",
...>     class_name: "Yoga",
...>     starts_at: ~U[2027-01-10 18:00:00Z],
...>     amount_cents: 2500,
...>     card: "card_declined"
...>   })
iex> Oban.drain_queue(queue: :payments)
%{cancelled: 1, discard: 0, failure: 0, snoozed: 0, success: 0}
iex> Studio.Bookings.get!(booking.id).status
"declined"
```

### `{:snooze, seconds}`: Wait, Without an Error

A busy gateway can ask the caller to come back later. This is not a failure:

```elixir
defp finish({:error, {:rate_limited, seconds}}, _booking), do: {:snooze, seconds}
```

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

### All Return Values

The table shows the row after the first attempt of a job with `max_attempts: 3`, or `max_attempts: 1` for the line of the last attempt. Each line comes from a run in a real queue:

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

### The States of a Job

Each result is a change of the state. This diagram shows all states, with the parts of Oban that change them. Two of these parts come later: Lifeline in section 8, and the Pruner in section 13.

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

### The Timeout Kills the Process

An attempt can also take too long. `ChargeCard` has a limit for it:

```elixir
@impl Oban.Worker
def timeout(_job), do: :timer.seconds(30)
```

Oban starts a timer with `:timer.exit_after/2`. When the time ends, the timer sends an exit signal to the process of the job. The process stops at once, in the middle of its work. No `after` block and no `rescue` runs. The default is `:infinity`, so a job with no timeout can run for hours. Section 8 shows why a timeout matters for Lifeline.

### The Whole Flow of One Booking

This diagram puts the parts together. It shows one booking with the four answers of the gateway:

![The flow of one booking. Studio.Bookings.book/1 runs one transaction. The transaction inserts a row in bookings, a ChargeCard job in the queue payments, and a SendReminder job in the queue mailers, scheduled two hours before the class. After the commit, the producer of the queue payments fetches the ChargeCard job, and the job calls Studio.Gateway.charge/3 with the idempotency key booking-ID. When the gateway pays, Studio.Bookings.mark_paid/2 runs one more transaction: it sets the booking to paid and inserts a SendReceipt job. When the card is declined, the job sets the booking to declined and returns cancel. After a timeout, the job returns an error and runs again after the backoff. When the gateway is busy, the job returns a snooze of 30 seconds. At the scheduled time, the SendReminder job checks the status of the booking and sends the email, or cancels itself for a cancelled booking.](images/booking-flow.svg)

After a timeout, `ChargeCard` returns only `{:error, :gateway_timeout}`. This value does not say when the next attempt runs. An attempt in the same second probably fails again, because the payment service is still down.

## 7. Retries and Backoff

Step 5 waited 17 to 18 seconds for the second attempt. This section shows where that number comes from, and how to change it.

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

`ChargeCard` has `max_attempts: 10`. Its last attempt starts about 19 to 21 minutes after the first attempt. After that attempt, the job is `discarded`.

### A Backoff of Your Own

A worker can replace `backoff/1`. The function gets the job and returns seconds. A daily report (section 10) retries after 5 minutes, then after 10 minutes:

```elixir
@impl Oban.Worker
def backoff(%Oban.Job{attempt: attempt}), do: attempt * 300
```

The job also holds the error of the attempt in `unsaved_error`, a map with `:kind`, `:reason` and `:stacktrace`. A `backoff/1` can wait longer for one kind of error than for another.

### Change a Job by Hand

| Function | What it does |
| --- | --- |
| `Oban.retry_job/2` | Makes a `completed`, `cancelled`, `discarded`, `retryable` or `scheduled` job available now. It adds one attempt when the job has no attempts left |
| `Oban.cancel_job/2` | Cancels a job that did not finish. If the job runs now, its producer stops the process of the job |
| `Oban.cancel_all_jobs/2` | Cancels all jobs of an `Ecto` query, for example `Oban.Job.query(worker: SendReminder)` |
| `Oban.delete_job/2` | Deletes the row. It does not delete an `executing` job |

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

The gateway timed out two times, and the third attempt paid. In this test, the gateway takes no money when it times out. A real payment service can take the money, and then only its answer gets lost. The next attempt does not know this, so it must not simply charge the card again.

## 8. A Job Can Run More Than One Time

A server that stops in the middle of `perform/1` gives the same problem. Oban runs the job again from its first line, and it cannot know how far the last attempt came. This section shows how `ChargeCard` stays correct, and then how Oban finds a job whose server stopped.

### What Each Stop Leaves Behind

`ChargeCard` reads the booking, charges the card and writes the result. No transaction can hold all three, because PostgreSQL cannot take back a charge at the payment service. So look at each place where an attempt can end:

| The attempt ends | The booking after it | The next attempt |
| --- | --- | --- |
| Before the charge | `pending`, no charge | Charges the card |
| With a timeout of the gateway | `pending`, and nobody knows if the charge happened | Sends the same key again. The gateway makes no second charge |
| After the charge, before `mark_paid/2` | `pending`, and the card is charged | Gets the same charge from the gateway, then writes `paid` |
| Inside `mark_paid/2` | The transaction rolls back: no `paid`, and no job for the receipt | The same as the line above |
| After `mark_paid/2`, before Oban completes the job | `paid` | Sees `paid` and returns `:ok` |

In each case, the member pays one time, and the table gets one job for the receipt. A job with this property is **idempotent**: two runs give the same result as one run.

### The Key Makes the Charge Safe

The first part of this property is the check of the status: `perform/1` returns `:ok` for a booking that is `"paid"`, and does nothing. This check looks like enough, but it is not. In the third line of the table, the booking is still `pending`, so the worker calls the gateway again. `Studio.Gateway.Charge` is the table of the charges, and two calls without a key take the money two times:

```elixir
iex> {:ok, _charge} = Studio.Gateway.charge("card_ok", 2500, nil)
iex> {:ok, _charge} = Studio.Gateway.charge("card_ok", 2500, nil)
iex> Studio.Repo.aggregate(Studio.Gateway.Charge, :count)
2
```

The second part is therefore the **idempotency key**. `charge/1` sends the key `"booking-ID"`, the same in each attempt. The gateway keeps one charge for each key, so the second call returns the charge of the first one:

```elixir
iex> {:ok, first} = Studio.Gateway.charge("card_ok", 2500, "booking-41")
iex> {:ok, second} = Studio.Gateway.charge("card_ok", 2500, "booking-41")
iex> first == second
true
iex> Studio.Repo.aggregate(Studio.Gateway.Charge, :count)
1
```

Stripe, Adyen and most other payment services accept such a key. For your own tables, a unique index or an upsert does the same work. Some services have no key, for example most email services. A reminder can then go out two times, and you must decide if that is acceptable.

### One Outside Effect for Each Job

`mark_paid/2` does not send the receipt. It inserts a job for it, in the transaction that writes `paid`. This is a good rule for all jobs: one effect outside your database for each job, and the next job in the transaction that saves the result.

With both effects in one job, an email that fails also runs the charge again. With two jobs, only the email runs again.

### The Data Can Change During the Job

The gateway needs some seconds. In this time, the member can cancel the booking. The worker still holds the booking that it read before, with the status `pending`. Without a second look, it writes `paid` over `cancelled`, and the member pays for a class that they cancelled. This diagram shows how `mark_paid/2` prevents that:

![ChargeCard reads a pending booking and sends the charge. While the gateway works, the member cancels the booking. When the charge succeeds, mark_paid/2 locks the row and reads it again. It sees the cancelled booking, so it does not write paid. It saves the charge and inserts a RefundCharge job in the same transaction.](steps/cancel-during-charge.svg)

The second look is `lock_row!/1`. It reads the booking again with `SELECT ... FOR UPDATE`. This statement locks the row until the commit, so the status cannot change between the check and the write:

```elixir
defp lock_row!(booking), do: Booking |> lock("FOR UPDATE") |> Repo.get!(booking.id)
```

The status that it finds selects the clause of `record_charge/2`. Section 6 showed the clause for `pending`. These are the other two:

```elixir
defp record_charge(%{status: "cancelled"} = booking, charge_id) do
  with {:ok, booking} <- Repo.update(change(booking, charge_id: charge_id)),
       {:ok, _job} <- refund(booking) do
    {:ok, booking}
  end
end

defp record_charge(booking, _charge_id), do: {:ok, booking}
```

For a cancelled booking, `refund/1` inserts the job `RefundCharge`, which gives the money back with a key of its own. The last clause is for a booking that is already paid, for example when two attempts ran at the same time. It changes nothing.

### What the Retries Cannot Repair

After its last attempt, a job becomes `discarded`. If each attempt of `ChargeCard` ended with a timeout, the booking stays `pending`, and the card can still be charged. Oban does not tell anyone. Send an alert for discarded payment jobs, or compare the bookings with the payment service once a day.

### What Happens When a Node Stops

The parts above looked at the work of one job. Now look at the server that stops. The usual reason is a deploy, which stops each node. The node gets `SIGTERM`, and the application stops its processes. Each queue has three: the supervisor of its tasks, the producer and the watchman. The watchman has work only at this moment. A supervisor stops its processes in the reverse order of their start. The watchman started last, so its stop comes first. The stop has these steps:

1. The watchman tells the producer to fetch no more jobs.
2. The watchman waits for the jobs that still run, up to `shutdown_grace_period`. The default is 15 seconds.
3. A job that ends in that time writes its state as usual.
4. When the time ends, the supervisor stops the processes of the jobs that still run. Their rows stay `executing`, with `attempted_by` set to the stopped node.

A crash of the host, `kill -9` and an out-of-memory kill skip steps 1 to 3. Each job that ran at that moment stays `executing`. Oban calls such a row an orphan: its state is `executing`, but no process works on it.

This diagram shows the steps for one job. At the end, the service `Oban.Lifeline` makes the orphan available again, because its attempt started longer ago than the time in `rescue_after`:

![A timeline of one job across a stop of its node. At 0 s, node-b fetches the job: state executing, attempt 1, attempted_by node-b. At 2 s, the deploy stops node-b. Its producer fetches no more jobs, and the watchman waits for the job during the grace period of 15 seconds. The job needs more time, so at 17 s the supervisor stops the process of the job, and the row stays executing. No process works on the row now. Lifeline on the leader, node-a, runs each minute. When attempted_at is older than rescue_after, Lifeline sets the row to available. node-a fetches it: executing, attempt 2, attempted_by node-a. The job starts again from the beginning, so each step of the job that ran in attempt 1 runs a second time.](images/node-stop.svg)

### Lifeline Makes an Orphan Available Again

`Oban.Lifeline` runs each minute on the leader. It sets each `executing` row with an `attempted_at` older than `rescue_after` to `available`, or to `discarded` when the job has no attempts left. A producer then fetches the row, and the job runs again from the start.

Lifeline does not ask the node of the job. It only compares times. The open-source Oban does not start Lifeline unless the config has the key `lifeline`:

```elixir
lifeline: [rescue_after: {30, :minutes}],
```

With the key and no time, the default is 60 minutes.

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

All these attempts belong to one row, and an idempotent job is safe for them. A second row for the same work is another problem, because each row runs by itself.

## 9. A Unique Job Is a Check at the Insert

The receipt of a booking can get such a second row. This section shows how that happens, and how the option `unique` stops it at the insert.

### The Receipt Goes Out One Time

`mark_paid/2` inserts one receipt for each booking. An admin page of the application can insert the same job again. Oban does not compare the two jobs, unless the worker asks for it. `SendReceipt` asks for it, so `unique: false` turns this off here to show what happens without it:

```elixir
iex> {:ok, booking} =
...>   Studio.Bookings.book(%{
...>     email: "ana@example.com",
...>     class_name: "Yoga",
...>     starts_at: ~U[2027-01-10 18:00:00Z],
...>     amount_cents: 2500,
...>     card: "card_ok"
...>   })
iex> receipt = Studio.Workers.SendReceipt.new(%{booking_id: booking.id}, unique: false)
iex> {:ok, _from_mark_paid} = Oban.insert(receipt)
iex> {:ok, _from_admin_page} = Oban.insert(receipt)
iex> Oban.drain_queue(queue: :mailers)
%{cancelled: 0, discard: 0, failure: 0, snoozed: 0, success: 2}
```

Both jobs completed, so the member gets two receipts. Each job ran only one time, so no retry caused this.

The option `unique` of `SendReceipt` tells `Oban.insert/2` to look for an equal job before it inserts a new one:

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

An engine is the part of Oban that writes the SQL for one kind of database. The Basic engine is the one for PostgreSQL. For a unique job, `Oban.insert/2` does this work in one transaction:

1. `SELECT pg_try_advisory_xact_lock(key)`, with a key from the unique values. This is a lock on a number, not on a row. The transaction holds it until its end.
2. If another transaction holds the lock, it returns at once with `conflict?: true` and a job that has no id. It inserts nothing.
3. Else, it selects one row with the same values, in the states, in the period.
4. If it finds a row, it returns that row with `conflict?: true`. Else, it inserts the new row.

Point 2 does not wait for the other transaction. If the other transaction rolls back after that, no job exists. For the receipt, this cannot happen in `mark_paid/2`: it locks the row of the booking first, so a second run waits for the commit of the first run.

### What the Check Does Not Do

The check is a query, not a constraint of the database. These cases insert a second job:

| Case | Why |
| --- | --- |
| The Pruner deleted the first job | `period: :infinity` only covers the rows that exist. `Studio` deletes finished jobs after one day (section 13) |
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

The charge and the receipt run as soon as their queue has a free place. For the reminder, this is too early: the member needs it two hours before the class, and not at the time of the booking.

## 10. Scheduled Jobs and Cron

In section 5, the reminder had the state `scheduled`, and not `available`. This section shows how a job waits for its time, and how a job comes back each day.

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

### Cancel a Job That Waits

The class is weeks away, and the member can cancel the booking before the reminder runs. `cancel/1` changes the booking and cancels the reminder in one transaction:

```elixir
def cancel(booking) do
  Repo.transact(fn ->
    booking = lock_row!(booking)
    reminders = Oban.Job.query(worker: SendReminder, args: %{booking_id: booking.id})

    with {:ok, booking} <- Repo.update(change(booking, status: "cancelled")),
         {:ok, _cancelled} <- Oban.cancel_all_jobs(reminders),
         {:ok, _job} <- refund(booking) do
      {:ok, booking}
    end
  end)
end
```

`Oban.cancel_all_jobs/1` gets a query for the jobs. `refund/1` is the function of section 8. It inserts a refund when the booking already has a charge.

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

`DailyReport` is a worker that sends the number of paid bookings to the owner each morning. It uses the queue `reports`. The config has one cron entry for it:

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

Celery beat is one extra process, and you must run exactly one beat. With Oban, each node runs `Oban.Cron`, and the election in `oban_peers`, a second table of Oban, gives one leader. The leader can change when a node stops, and the next leader continues at the next minute.

`DailyReport` is a slower job than the ones before it, because it reads many rows. In the queue `mailers`, jobs like this one take the places of the emails, and a reminder can come too late.

## 11. Queues, Limits and the Database Pool

For this reason, `DailyReport` has a queue of its own, and `Studio` has three queues now: `payments`, `mailers` and `reports`. This section shows what a queue can hold, and how to choose its limit.

### One Queue Runs Many Workers

A queue does not belong to one worker. The queue `mailers` runs the jobs of `SendWelcome`, `SendReminder` and `SendReceipt`:

![The queue mailers has two jobs with different workers. The producer fetches both rows by their queue and starts one task for each row. Each task reads the name of the worker in its row, finds the module with this name and calls its perform/1. The row in the queue payments stays for another producer.](steps/one-queue-many-workers.svg)

The queue decides which producer fetches the row. The name of the worker decides which code runs. Each node that runs a queue must therefore have the code of every worker in that queue.

All workers of a queue share its limit. The next parts show when a worker needs a queue of its own.

### The Limit Applies to Each Node

`queues: [payments: 2]` starts the queue `payments` with a limit of 2 on each node that has this config. Three nodes run up to six charges at the same time. The open-source Oban has no limit across nodes. Oban Pro has a global limit and a rate limit for a queue.

A node with `queues: []` runs no jobs. It can still insert jobs. Many projects run the web nodes with `queues: []`, and separate worker nodes with the queues. The config of each node decides, for example from an environment variable in `config/runtime.exs`.

### One Queue for Each Kind of Work

Each queue has its own producer and its own limit. A slow job takes one place in its own queue, not in the other queues. These are the limits of `Studio`:

| Queue | Limit | Why |
| --- | --- | --- |
| `payments` | 2 | The payment service accepts few calls at the same time |
| `mailers` | 5 | Emails are fast and many |
| `reports` | 1 | A report reads many rows, and one at a time is enough |

With one queue for all work, ten slow reports fill all places, and the charges wait behind them. The [tutorial on process design](../process-design/index.md#3-one-server-makes-all-callers-wait-in-one-queue) shows the same effect with one process.

Inside one queue, `priority` orders the jobs: 0 first, 9 last. A steady flow of priority 0 jobs can make a priority 9 job wait for a long time.

### Each Running Job Can Use a Connection

A job that runs a query takes a connection from the pool of the repo for the time of the query. A job that calls `Repo.transact/2` keeps the connection for the whole transaction. The web requests of the same node use the same pool. `Studio` has limits of 2, 5 and 1, so up to 8 jobs on each node, and a pool of 10. Oban also uses the pool for each fetch, each update at the end of a job, the stager, the Pruner and Lifeline. The notifier opens one more connection of its own, outside the pool.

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

Queues run in the background, and a test must not wait for them. `Oban.Testing` lets a test look at the jobs, and run them when it wants.

### Manual Mode

The test config sets `testing: :manual`:

```elixir
config :studio, Oban, testing: :manual
```

In manual mode, Oban starts no queues, no stager and no services. `Oban.insert/2` still writes the row in the database. A test then checks the rows, or runs the jobs by itself. The SQL sandbox of Ecto runs each test in one transaction and rolls it back at the end, so the next test starts with empty tables. `use Oban.Testing, repo: Studio.Repo` imports the helpers. The function `booking_attrs/1` of these tests returns the map for `book/1`:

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

`perform_job/3` converts the args to JSON and back, as a real run does. A pattern with atom keys, the mistake of section 3, therefore fails in the test too. `perform_job/3` also fails the test when `perform/1` returns `nil` or `:error`, the trap of section 6.

### Inline Mode

`testing: :inline` runs each job inside `Oban.insert/2`, in the process of the caller, and writes no row. `Oban.Testing.with_testing_mode/2` turns it on for one test. It is fast, but it changes the order of events:

- A job runs inside the transaction of the insert, before the commit. A test in inline mode does not see the effects of section 5.
- A scheduled job also runs at once. In inline mode, `book/1` sends the reminder at the time of the booking, not two hours before the class.

### Tests With Real Queues

The SQL sandbox does not work with real queues. The producers run in their own processes, and the notifications go out only at a commit, which a sandbox test never does. A test with real queues must therefore turn off the sandbox, start an Oban instance with queues, and delete all rows at the end. The [Ecto tutorial](../ecto/index.md#tests-that-need-real-commits) explains tests with real commits.

## 13. Oban in Production

The parts of Oban are complete now. This section puts them together, and shows how to look after the table.

### The Whole Config

The config grew with each section. This is all of it:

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
| `queues` | Starts three queues on each node, each with its limit (section 11) |
| `pruner` | Deletes the rows of finished jobs after one day (see below) |
| `lifeline` | Makes a job available again when it stays `executing` for 30 minutes (section 8) |
| `cron` | Inserts a `DailyReport` job at 06:00 UTC each day (section 10) |

Oban 2.24 gives `pruner`, `lifeline`, `cron` and `reindexer` their own keys. Older Oban versions put the same services in a list `plugins: [...]`, as `Oban.Plugins.Pruner` and other modules. Oban 2.24 still accepts that form. You see it in older projects and in older blog posts.

### The Processes That Oban Starts

You know most of these processes from the sections before. `Oban.Queues` starts the queues of the config. `Oban.Nursery`, `Oban.Harbor`, `DynamicSupervisor` and `Oban.Queues.Supervisor` only hold other processes: they are supervisors. The child `{Oban, opts}` of step 1 is the supervisor at the top.

A supervisor starts a process again when it crashed. Its strategy says which other processes it starts again too: none with `one_for_one`, all with `one_for_all`, and the processes that started later with `rest_for_one`.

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

The [tutorial on process design](../process-design/index.md#9-the-supervision-tree-is-part-of-the-design) explains why the tree decides what a crash removes.

Oban 2.24 also sets the label of each job process to the name of the worker, with `Process.set_label/1`. Observer and `:recon` show that label. The [tutorial on live inspection](../inspect-running-system/index.md#4-find-a-process) shows how to find a process.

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

### New Versions of the Tables

The migration of step 1 has the line `up(version: 14)`. Oban numbers the changes of its tables. Version 14 is the newest version in Oban 2.24.3. A later release of Oban can add version 15, and then you write a new migration with `up(version: 15)`. `mix oban.install` makes the migration and the config for you, if your project uses Igniter.

## 14. Oban Next to Other Job Libraries

If you know another job library, these tables give the name of each part in Oban, and the lists show where a habit from that library goes wrong.

### The Same Parts in Other Libraries

| Need | Python: Celery | Go: River, asynq | C#: Hangfire | Elixir: Oban |
| --- | --- | --- | --- | --- |
| The place where a job waits | a message in Redis or RabbitMQ | a row in PostgreSQL (River), a key in Redis (asynq) | a row in SQL Server, or a key in Redis | a row in `oban_jobs` in PostgreSQL |
| Enqueue a job | `task.delay(...)` | `client.Insert(...)`, `client.InsertTx(...)` | `BackgroundJob.Enqueue(...)` | `Oban.insert(Worker.new(args))` |
| The code of a job | a function with `@app.task` | a type with a `Work` method | a public method | a module with `use Oban.Worker` and `perform/1` |
| A retry after an error | `autoretry_for`, `self.retry(...)` | return an error | `[AutomaticRetry]` | return `{:error, reason}`, or raise |
| A job at a later time | `apply_async(countdown=...)` | `ScheduledAt` | `BackgroundJob.Schedule(...)` | `scheduled_at:` or `scheduled_in:` |
| A job on a schedule | Celery beat | periodic jobs | `RecurringJob.AddOrUpdate(...)` | the `cron:` option |

The args differ most:

| You know | In Oban |
| --- | --- |
| Celery serializes the arguments of a task, with JSON by default, and calls the task function with them | The worker gets one map, not the arguments of a function call |
| River encodes the args struct with `encoding/json`, and the worker gets the same Go type back | No type comes back. `perform/1` gets a map with string keys |
| Hangfire serializes the arguments of the method call with JSON | The same idea, but the job does not name a method. The worker module decides what the args mean |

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
