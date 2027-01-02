# Shop: the Code of the Phoenix Tutorial

This project holds the code blocks of `../index.md`, and its tests check the facts of the text. The published tutorial does not include the project and does not refer to it.

`mix phx.new shop` and the Phoenix generators wrote most of the code. The text first builds a small version of the supplier pages by hand, and then replaces it with the generated version, which is here. The other parts are the page `/hello/:name`, a plug for an API key, a plug for the name of the shop, two function components, a real check in the channel, and the tests for the facts.

| Part | Generator | Path |
| --- | --- | --- |
| Accounts and log-in | `mix phx.gen.auth Accounts User users --live` | `lib/shop/accounts/`, `lib/shop_web/user_auth.ex` |
| Products, a LiveView with scopes | `mix phx.gen.live Catalog Product products name:string price:decimal stock:integer` | `lib/shop/catalog.ex`, `lib/shop_web/live/product_live/` |
| Suppliers, HTML pages | `mix phx.gen.html Inventory Supplier suppliers name:string email:string --no-scope` | `lib/shop/inventory.ex`, `lib/shop_web/controllers/supplier_*` |
| Orders, a JSON API | `mix phx.gen.json Orders Order orders reference:string total:decimal --no-scope` | `lib/shop/orders.ex`, `lib/shop_web/controllers/order_*` |
| A channel | `mix phx.gen.channel Room` | `lib/shop_web/channels/` |
| The page of Section 2 | none | `lib/shop_web/controllers/hello_*.ex` |

These tests check facts of the text:

| Test | What it checks |
| --- | --- |
| `test/shop_web/controllers/hello_controller_test.exs` | The first page, and the fields of its conn |
| `test/shop_web/request_path_test.exs` | The statuses, the supplier form, the params, the test conn and a sent response |
| `test/shop_web/connection_process_test.exs` | The process of each connection, and its end after an exception |
| `test/shop_web/plugs/plug_init_mode_test.exs` | When `init/1` of a plug runs |
| `test/shop_web/components/` | The two function components |
| `test/shop/catalog_scope_test.exs` | The scope of each context function, and the broadcast |
| `test/shop/simple_way_test.exs` | The insert without a changeset, and the product query without a scope |
| `test/shop_web/channels/room_channel_refusal_test.exs` | The refusal of a join |

## Run the Project

The project needs PostgreSQL on `localhost:5432` with the user `postgres` and the password `postgres`. The databases are `phoenix_example_dev` and `phoenix_example_test`.

```console
mix setup
mix test
iex -S mix phx.server
```

Then open <http://localhost:4000/suppliers>. The JSON API needs the key of `config/dev.exs`:

```console
curl -H "authorization: Bearer dev-key" http://localhost:4000/api/orders
```
