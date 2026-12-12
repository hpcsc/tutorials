# Example for the Tutorial on Process Design

This project is the example for `../index.md`. It is a small service with the name `Exchange`. The service converts an amount of money from one currency to another, and it limits the number of conversions of each user. It has five designs of the limit, so the tutorial can compare them on the same load.

| Module | What it holds |
| --- | --- |
| `Exchange` | `convert/3`, which runs in the process of the caller and sends no message |
| `Exchange.Limit` | The rule of the limit, as pure functions |
| `Exchange.Plans` | The read of the plan of a user. `Process.sleep/1` takes the place of a read from the database |
| `Exchange.LimitServer` | Design 1: one GenServer for all users |
| `Exchange.SlowStartUserLimit` | Design 2: one process for each user, which reads the plan in `init/1` |
| `Exchange.UserLimit` | Design 3: one process for each user, which reads the plan in `handle_continue/2` |
| `Exchange.LimitPartitions` | Design 4: a `PartitionSupervisor` with eight `LimitServer` processes, in `Exchange.Application` |
| `Exchange.LimitTable` | Design 5: an ETS table with `:ets.update_counter/4`, and the process that owns it |
| `Exchange.RateSource` | The outside service of rates. `Process.sleep/1` takes the place of an HTTP call |
| `Exchange.RateTable` | The table of rates, and the process that owns it and fetches the rates each minute |
| `Exchange.BlockingRateServer`, `Exchange.RateServer` | A cache in a GenServer: with the fetch in `handle_call/3`, and with a reply from a task |
| `Exchange.Offer`, `Exchange.OfferServer` | A concept as a struct, and the same concept as a process |
| `Exchange.AuditLog` | A log with a cast and a call, for the measurements of backpressure |
| `Exchange.Users` | The supervisor of the Registry and the `DynamicSupervisor`, with `:rest_for_one` |
| `Exchange.Load`, `Exchange.Cost`, `Exchange.Shared` | The code that measures the designs, the cost of one read, the counter race and the update of a persistent term |

## Run the Example

```console
mix test
iex -S mix
```

The project needs only Elixir 1.20 and Erlang/OTP 29. It has no dependencies and no database. Some tests check numbers of the runtime, such as the memory of a process in bytes, so they can fail on another version of Erlang/OTP.

## What the Tests Check

| Test | What it checks |
| --- | --- |
| `test/tutorial_test.exs` | Runs each IEx block of `../index.md` as a doctest, and checks that each other Elixir block of `../index.md` is code from `lib/` or `test/` |
| `test/runs_test.exs` | Checks that the stored runs in `tools/runs.json` follow the rules of the queue, and that the numbers in `../index.md` are the numbers of the stored runs |
| `test/load_test.exs` | Runs each design again with a small load, and checks the same rules |
| `test/widget_data_test.exs` | Checks that the data in `../app.js` is the output of `tools/widget_data.exs` |
| The other tests | Check each claim of the text about the runtime: the memory of a process, the self-call, the calls between two servers, the races, the restarts and the defaults |

The tests that use the named processes of the application, or that change the application environment, run with `async: false`.

## Measure Again, and Make the Widget Data and the Diagrams

The scripts in `tools/` make `tools/runs.json`, `../app.js` and the SVG files in `../images/`. Run them from this folder:

```console
mix run tools/measure.exs
mix run tools/gen.exs
python3 -I tools/svgs.py
```

| Script | What it does |
| --- | --- |
| `tools/measure.exs` | Runs each design with each load, and the other measurements, and writes `tools/runs.json`. It takes about two minutes |
| `tools/widget_data.exs` | Makes the data of the widgets from `tools/runs.json` |
| `tools/gen.exs` | Puts the data into `tools/app.template.js`, and writes `../app.js` |
| `tools/svgs.py` | Writes the five diagrams into `../images/` |

A new measurement gives other times. After `mix run tools/measure.exs`, run `mix test`: `test/runs_test.exs` shows each number of `../index.md` that you must change. The diagrams `one-server-queue.svg` and `five-designs.svg` also show numbers of the run.

Change the code of the widgets in `tools/app.template.js`, not in `../app.js`. After a change, run `mix run tools/gen.exs` and then `mix test`.
