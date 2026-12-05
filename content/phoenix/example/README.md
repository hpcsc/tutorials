# Example for the Phoenix Tutorial

This project is the example for `../index.md`. `mix phx.new shop` and the Phoenix generators wrote most of it. The tutorial adds a plug for an API key, two function components, a real check in the channel, and tests for the claims of the tutorial.

| Part | Generator | Path |
| --- | --- | --- |
| Accounts and log-in | `mix phx.gen.auth Accounts User users --live` | `lib/shop/accounts/`, `lib/shop_web/user_auth.ex` |
| Products, a LiveView with scopes | `mix phx.gen.live Catalog Product products name:string price:decimal stock:integer` | `lib/shop/catalog.ex`, `lib/shop_web/live/product_live/` |
| Suppliers, HTML pages | `mix phx.gen.html Inventory Supplier suppliers name:string email:string --no-scope` | `lib/shop/inventory.ex`, `lib/shop_web/controllers/supplier_*` |
| Orders, a JSON API | `mix phx.gen.json Orders Order orders reference:string total:decimal --no-scope` | `lib/shop/orders.ex`, `lib/shop_web/controllers/order_*` |
| A channel | `mix phx.gen.channel Room` | `lib/shop_web/channels/` |

## Run the Example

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
