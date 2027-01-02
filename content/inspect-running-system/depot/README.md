# Example for the Tutorial on the Inspection of a Live Elixir Node

This project holds the code of `../index.md`, so that its tests can check the text. The tutorial does not refer to the project. It is an application for a parcel depot, with three problems to find with the tools of the tutorial.

| Module | What it holds |
| --- | --- |
| `Depot.Application` | The supervision tree: a `Registry`, a `DynamicSupervisor` and four GenServers |
| `Depot.Traffic` | Ships a parcel every 10 ms: starts a `Depot.Parcel`, gets a price and notifies the Mailer. It does not start in the tests. |
| `Depot.Parcel` | One process for each parcel, which stops 2 seconds after it starts |
| `Depot.Mailer` | Problem 1: sends one email at a time, and each email takes 20 ms, so its mailbox grows |
| `Depot.MailServer` | The mail server of the example, which takes 20 ms for each email |
| `Depot.Quotes` | Problem 2: a cache whose key holds the time of the request, so it grows with each request |
| `Depot.RateTable` | Problem 3: reads `rates/current.csv`, which does not exist, and tries again at once after each failure |
| `Depot.Rates` | The default rates, the parse of the rates file, and the price of a parcel |

## Run the Example

```console
mix deps.get
mix test
elixir --name depot@127.0.0.1 --cookie depot -S mix run --no-halt
```

The last command starts the node with the three problems. Connect a remote shell to it from a second terminal:

```console
iex --name ops@127.0.0.1 --cookie depot --remsh depot@127.0.0.1
```

The tests start other nodes on `127.0.0.1` with Erlang distribution, so they need `epmd` and the local network. The only dependency is `recon`.

## What the Tests Check

| Test | What it checks |
| --- | --- |
| `test/tutorial_test.exs` | Runs each `iex>` block of `../index.md` as a doctest. Checks that each other Elixir block is code from the project, that each session with the prompt `iex(depot@127.0.0.1)` is in `tools/recorded_run.json`, and that the session of section 1 on `demo@127.0.0.1` gives the output in the text. |
| `test/recorded_run_test.exs` | Runs the node again, and checks that the facts of the new run are the facts of `tools/recorded_run.json` |
| `test/remote_test.exs` | Starts other nodes, and checks epmd, the cookie, the end of the input of a remote shell, `--rpc-eval`, `runtime_tools`, `nl/2` and a fix that loads into a live node |
| `test/inspection_test.exs` | Checks the claims about `Process.info/2`, `:sys`, `:dbg`, two versions of a module, crash reports and crash dumps |
| `test/depot_test.exs` | Checks the behaviour of the modules |

## Record a New Run, and Write the Diagrams

`tools/recorded_run.json` holds the outputs of one run of the node. Only the session for the dirty I/O scheduler comes from another run. The sessions in `../index.md` and the numbers in two of the diagrams come from it. Run the scripts from this folder:

```console
mix run --no-start tools/record.exs
python3 -I tools/svgs.py
```

| Script | What it does |
| --- | --- |
| `tools/live_node.exs` | Starts the application as a peer node, and runs commands in it as a remote shell does |
| `tools/recorded_run.exs` | Runs the node for 30 seconds, runs the commands of the tutorial, and returns the outputs and the facts of the run |
| `tools/record.exs` | Writes the result into `tools/recorded_run.json` |
| `tools/svgs.py` | Reads `tools/recorded_run.json`, and writes the five diagrams into `../images/` |

Each run gives new pids, sizes and counts. After a new run, copy the new outputs into the sessions of `../index.md`, then run `mix test`.

The step diagrams are in `../steps/`. `task steps -- inspect-running-system` in the root of the repository builds them from their `.json` files.
