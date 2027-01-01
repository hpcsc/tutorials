# Example for the Tutorial on Ecto

This project holds the code of `../index.md`, so that its tests can check the text. The tutorial does not refer to the project. It is a small shop with Ecto and PostgreSQL, and no Phoenix:

- `lib/shop/product.ex` has the small schema of section 1.
- `lib/shop/catalog/` has the schemas `Product`, `Category`, `Tag` and the embedded schema `Dimensions`.
- `lib/shop/catalog.ex` has the Repo calls and the queries.
- `lib/shop/orders.ex` has the transactions, with `Repo.transact/2` and with `Ecto.Multi`.
- `priv/repo/migrations/` has the migrations.
- `test/` checks the claims of the tutorial: the SQL, the errors, the transactions and the pool.

## Run the Example

The project expects PostgreSQL on `localhost:5432`, with the user `postgres` and the password `postgres`. Change `config/dev.exs` and `config/test.exs` for other values.

```console
mix deps.get
mix test
```

`mix test` makes and migrates the database `ecto_example_test`. `mix setup` makes and migrates `ecto_example_dev`.

## Reproduce the Outputs of the Tutorial

The tests check most outputs of the tutorial. The scripts in `tools/` print the other outputs. Run them from this folder, after `mix setup`. They use the database `ecto_example_dev`. A script that writes to it removes what it adds, so the database stays in its migrated state.

| Script | Command | Part of the tutorial |
| --- | --- | --- |
| `tools/json_trap.sh` | `sh tools/json_trap.sh` | Section 2, the trap of the JSON library. It runs in a temporary copy of this folder without the `:json_library` line |
| `tools/pool_busy.exs` | `mix run tools/pool_busy.exs` | Section 3, the step diagram `busy-pool`: four callers on a pool of 2 connections |
| `tools/pool_drop.exs` | `mix run tools/pool_drop.exs` | Section 3, "When All Connections Are Busy": the query that the default pool drops after some seconds |
| `tools/pool_overload.exs` | `mix run tools/pool_overload.exs` | Section 3, the deep dive "How the Pool Decides to Drop a Caller": 60 callers on a pool of 2 connections |
| `tools/query_log.exs` | `mix run tools/query_log.exs` | Section 3, "Measurements and Logs": the debug log line of a query |
| `tools/reflection.exs` | `mix run tools/reflection.exs` | Section 2, the functions of `Shop.Repo`, and section 4, `%Product{}`, `__info__/1`, `__schema__/1` and the states of `__meta__` |
| `tools/cast_table.exs` | `mix run tools/cast_table.exs` | Section 4, the table of "Cast: From Outside Data to a Field Type" |
| `tools/transaction_endings.exs` | `mix run tools/transaction_endings.exs` | Section 9, the results of `Repo.transact/2` |
| `tools/migration_rollback.exs` | `mix run tools/migration_rollback.exs` | Section 10, the table of "What a Rollback Can Reverse" |

The times in the outputs of the pool scripts change from run to run. `tools/pool_drop.exs` waits 4 to 6 seconds. The counts of `tools/pool_overload.exs` are near 32 served and 28 dropped, for example 33 and 27. On a busy machine, the callers arrive later, and the pool drops fewer of them.

## The Diagrams

The static diagrams are in `../images/`. The step diagrams are in `../steps/`. `task steps -- ecto` in the root of the repository builds them from their `.json` files.
