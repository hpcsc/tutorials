# Example for the Tutorial on Phoenix LiveView

This project is the example for `../index.md`. It is a small Phoenix application, `Shop`, with one LiveView page for each topic of the tutorial. The tests in `test/shop_web/live/` check the claims of the tutorial.

| Path | Page | Topic |
| --- | --- | --- |
| `/counter` | `ShopWeb.CounterLive` | The smallest LiveView |
| `/stock` | `ShopWeb.StockLive` | The two renders, the wire, a PubSub update and a crash |
| `/suppliers` | `ShopWeb.SupplierListLive` | Streams, `patch` links, PubSub and a scoped event |
| `/suppliers/new` | `ShopWeb.SupplierFormLive` | A form with `phx-change` validation |
| `/announcements` | `ShopWeb.AnnouncementLive` | PubSub and a timer |
| `/stats` | `ShopWeb.StatsLive` | `assign_async/3` |
| `/ratings` | `ShopWeb.RatingLive` | LiveComponents |
| `/shipment` | `ShopWeb.ShipmentLive` | A JS command and a colocated hook |
| `/logo` | `ShopWeb.LogoUploadLive` | An upload |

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

`scripts/record_frames.mjs` loads a page in jsdom with the real `app.js` of the project, and prints each WebSocket frame. The tutorial shows frames from this script. The script needs Node.js 22 or later, and a server that runs as a named node:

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

The server runs in the test environment because that environment has no debug annotations in the HTML, the same as production. The scenarios are `stock`, `counter`, `announcements`, `suppliers`, `form`, `stats`, `ratings` and `shipment`.
