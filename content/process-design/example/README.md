# Example for the Tutorial on Process Design

This project holds the code of `../index.md`, so that its tests can check the text. The tutorial does not refer to the project. It is a small service with the name `Exchange`. The service converts an amount of money from one currency to another, and it limits the number of conversions of each user. It has five designs of the limit, so that the measurements can compare them under the same load.

| Module | What it holds |
| --- | --- |
| `OrderNumbers` | The small server of section 1, which gives out numbers in order |
| `Exchange` | `convert/3`, which runs in the process of the caller and waits for the write of the log |
| `Exchange.Limit` | The rule of the limit, as pure functions |
| `Exchange.Plans` | The read of the plan of a user. `Process.sleep/1` takes the place of a read from the database |
| `Exchange.LimitServer` | Design 1: one GenServer for all users |
| `Exchange.LimitPartitions` | Design 2: a `PartitionSupervisor` with eight `LimitServer` processes, in `Exchange.Application` |
| `Exchange.SlowStartUserLimit` | Design 3: one process for each user, which reads the plan in `init/1` |
| `Exchange.UserLimit` | Design 4: one process for each user, which reads the plan in `handle_continue/2` |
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
| `test/convert_test.exs` | Checks `convert/3`, and holds its first version, which has no log |
| `test/load_test.exs` | Runs each design again with a small load, and checks the same rules |
| `test/order_numbers_test.exs` | Checks the small server of section 1, the waits of its callers, and the memory of a new process |
| The other tests | Check each claim of the text about the runtime: the memory of a process, the self-call, the calls between two servers, the races, the restarts and the defaults |

The tests that use the named processes of the application, or that change the application environment, run with `async: false`.

## Measure Again, and Make the Diagrams

The scripts in `tools/` make `tools/runs.json` and the SVG files in `../images/`. Run them from this folder:

```console
mix run tools/measure.exs
python3 -I tools/svgs.py
```

| Script | What it does |
| --- | --- |
| `tools/measure.exs` | Runs each design with each load, and the other measurements, and writes `tools/runs.json`. It takes some minutes |
| `tools/svgs.py` | Writes the five static diagrams into `../images/` |

A new measurement gives other times. After `mix run tools/measure.exs`, run `mix test`: `test/runs_test.exs` shows each number of `../index.md` that you must change. The diagrams `one-server-queue.svg` and `five-designs.svg` also show numbers of the run.

The step diagrams come from the JSON files in `../steps/`. `node scripts/steps.mjs process-design` in the root of the repository makes them.
