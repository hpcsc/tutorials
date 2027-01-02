# Shop: the Code of the Phoenix LiveView Tutorial

This project holds the code blocks of `../index.md`, and its tests check the facts of the text. The published tutorial does not include the project and does not refer to it. The project is a small Phoenix application, `Shop`, with one LiveView page for each topic.

| Path | Page | Topic |
| --- | --- | --- |
| `/counter` | `ShopWeb.CounterLive` | The smallest LiveView |
| `/stock` | `ShopWeb.StockLive` | The two renders, the wire, a PubSub update and a crash |
| `/suppliers` | `ShopWeb.SupplierListLive` | Streams, `patch` links, PubSub and a scoped event |
| `/suppliers/new` | `ShopWeb.SupplierFormLive` | A form with `phx-change` validation |
| `/clock` | `ShopWeb.ClockLive` | A timer |
| `/stats` | `ShopWeb.StatsLive` | `assign_async/3` |
| `/ratings` | `ShopWeb.RatingLive` | LiveComponents |
| `/shipment` | `ShopWeb.ShipmentLive` | A JS command and a colocated hook |
| `/logo` | `ShopWeb.LogoUploadLive` | An upload |

Some code blocks are in `test/support/`, because they have no page of their own:

| File | Topic |
| --- | --- |
| `test/support/first_list_pages.ex` | The first versions of the supplier list: with an assign, with a stream, with a sort that only the process knows, and with a delete that does not check the user |
| `test/support/tracking_examples.ex` | The holes that render again after a change |
| `test/support/report_pages.ex` | A slow call in a callback, and the same call in a task |
| `test/support/memory_pages.ex` | The memory of a stream and of an assign |

## Run the Tests

The project expects PostgreSQL on `localhost:5432` with the user `postgres` and the password `postgres`. The databases are `liveview_example_dev` and `liveview_example_test`.

```console
mix deps.get
mix test
```

## Run the Server

```console
mix setup
mix phx.server
```

Open <http://localhost:4000>. The supplier pages need a user ID in the session. The form on the home page puts one there. It stands in for a real sign-in, for example from `mix phx.gen.auth`.

## Record the WebSocket Frames

`scripts/record_frames.mjs` loads a page in jsdom with the real `app.js` of the project, and prints each WebSocket frame. The frames in the text come from this script. The script needs Node.js 22 or later, and a server that runs as a named node:

```console
mix assets.build
MIX_ENV=test PHX_SERVER=true PORT=4078 elixir --name lvtest@127.0.0.1 --cookie lvexample -S mix phx.server
```

In a second terminal:

```console
cd scripts
npm install jsdom@26
NODE_NAME=lvtest@127.0.0.1 node record_frames.mjs stock
```

The server runs in the test environment because that environment has no debug annotations in the HTML, the same as production. The scenarios are `stock`, `counter`, `clock`, `suppliers`, `form`, `stats`, `ratings` and `shipment`.
