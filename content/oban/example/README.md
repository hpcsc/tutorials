# Example for the Tutorial on Oban

This project holds the code of `../index.md`, so that its tests can check the text. The tutorial does not refer to the project. It is a small application with the name `Studio`, which sells places in fitness classes. A booking charges a card through a fake payment service, sends a reminder two hours before the class, and sends a receipt.

| Module | What it holds |
| --- | --- |
| `Studio.Bookings` | `book/1` inserts a booking and two jobs in one transaction. `cancel/1`, `mark_paid/2` and `mark_declined/1` lock the row of a booking and change it |
| `Studio.Booking` | The schema of a booking |
| `Studio.Gateway` | A fake payment service with an idempotency key. The card decides the answer: `"card_ok"`, `"card_declined"`, `"card_flaky"` and `"card_busy"` |
| `Studio.Mailer` | A fake mail service that writes each email to the table `emails`. `config :studio, mail_server: :down` makes it fail |
| `Studio.Workers.SendWelcome` | Sends the welcome email of sections 1 to 4, in the queue `mailers` |
| `Studio.Workers.ChargeCard` | Charges the card of a booking, in the queue `payments` |
| `Studio.Workers.RefundCharge` | Gives the money back for a cancelled booking, in the queue `payments` |
| `Studio.Workers.SendReminder` | Sends a reminder two hours before the class, in the queue `mailers` |
| `Studio.Workers.SendReceipt` | Sends a receipt one time for each booking, with `unique` |
| `Studio.Workers.DailyReport` | Sends the number of paid bookings each morning, from the `cron` config |

## Run the Example

The project needs PostgreSQL on `localhost:5432`, with the user `postgres` and the password `postgres`. It uses the databases `oban_example_dev` and `oban_example_test`.

```console
mix setup
mix test
iex -S mix
```

## What the Tests Check

| Test | What it checks |
| --- | --- |
| `test/tutorial_test.exs` | Runs each IEx block of `../index.md` as a doctest, and checks that each other Elixir block of `../index.md` is code from this project |
| `test/first_job_test.exs` | The walk of section 2 with its config in a real queue: the row of a job that works and of a job that fails. Also a cancel and a `mark_paid/2` at the same time |
| `test/bookings_test.exs`, `test/charge_card_test.exs` | The transaction of a booking, the cancel, the refund, and each answer of the gateway in `ChargeCard` |
| `test/results_test.exs` | The row after each return value of `perform/1`, in a real queue |
| `test/queues_test.exs` | Two Oban instances that share one table: the limit, the fetch order and the SQL of the fetch |
| `test/node_stop_test.exs` | The stop of a node during a job, Lifeline, a `rescue_after` that is too short, and the lock of a unique insert |
| `test/backoff_test.exs`, `test/unique_test.exs`, `test/cron_test.exs`, `test/cron_live_test.exs` | The numbers of the backoff, the unique options and the cron jobs |
| `test/testing_modes_test.exs` | The manual mode, the inline mode, `perform_job/3` and `Oban.drain_queue/2` |
| `test/tree_test.exs` | The processes that the config of the project starts, as the diagram of section 13 shows |

The tests that run real queues use `Studio.LiveCase`. It turns off the SQL sandbox for the test, starts Oban instances with the names `{:node, "node-a"}` and `{:node, "node-b"}`, and deletes all rows of the tables after the test. These tests take about 20 seconds.

## The Diagrams

`tools/svgs.py` writes six diagrams into `../images/`. `insert-to-perform.svg` has no script: edit the file itself.

```console
python3 -I tools/svgs.py
```

The step diagrams are in `../steps/`. `task steps -- oban` in the root of the repository builds them from their `.json` files.
