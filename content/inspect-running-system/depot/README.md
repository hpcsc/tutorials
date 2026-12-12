# Example for the Tutorial on the Inspection of a Live Elixir Node

This project is the example for `../index.md`. It is an application for a parcel depot, with three problems to find with the tools of the tutorial.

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
| `test/tutorial_test.exs` | Runs each `iex>` block of `../index.md` as a doctest. Checks that each other Elixir block is code from the project, and that each session with the prompt `iex(depot@127.0.0.1)` is in the recorded run in `../app.js`. |
| `test/widget_data_test.exs` | Runs the node again, and checks that the facts of the new run are the facts of the run in `../app.js` |
| `test/remote_test.exs` | Starts other nodes, and checks epmd, the cookie, the end of the input of a remote shell, `--rpc-eval`, `runtime_tools`, `nl/2` and a fix that loads into a live node |
| `test/inspection_test.exs` | Checks the claims about `Process.info/2`, `:sys`, `:dbg`, two versions of a module, crash reports and crash dumps |
| `test/depot_test.exs` | Checks the behaviour of the modules |

## Regenerate the Widget Data and the Diagrams

The scripts in `tools/` make `../app.js` and the SVG files in `../images/`. Run them from this folder:

```console
mix run --no-start tools/gen.exs
python3 -I tools/svgs.py
```

| Script | What it does |
| --- | --- |
| `tools/live_node.exs` | Starts the example as a peer node, and runs commands in it as a remote shell does |
| `tools/widget_data.exs` | Runs the node for 30 seconds, runs the commands of the widgets, and returns the data and the facts of the run |
| `tools/gen.exs` | Puts the data into `tools/app.template.js`, and writes `../app.js` |
| `tools/svgs.py` | Reads the data in `../app.js`, and writes the six diagrams into `../images/` |

Each run gives new pids, sizes and counts. After a new run, copy the new outputs into the sessions of `../index.md`, then run `mix test`. Change the code of the widgets in `tools/app.template.js`, not in `../app.js`.
