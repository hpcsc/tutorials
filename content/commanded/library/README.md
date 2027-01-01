# Lending Library Example for Commanded

This project holds the code of `../index.md`, so that its tests can check the text. The tutorial does not refer to the project. It has two aggregates, `Book` and `Member`, a process manager that cancels a loan over the member limit, a projector for the catalog, and an event handler for refused loans.

## Run the Example

The project expects PostgreSQL on `localhost:5432`, with the user `postgres` and the password `postgres`. Change `config/config.exs` for other values.

```console
mix deps.get
mix setup
mix test
```

`mix setup` makes two databases: one for the events and one for the read model. `mix test` uses the in-memory event store of Commanded and the read model database.

## What the Tests Check

| Test | What it checks |
| --- | --- |
| `test/library/tiny_book_test.exs` | The small module of section 1, `Library.TinyBook` |
| `test/library/lending/book_test.exs`, `test/library/lending/loan_process_test.exs` | The decisions of `Book` and `LoanProcess`, as function calls |
| `test/library/lending/lending_test.exs` | The catalog after a strong dispatch, and the cancel of a loan over the limit |
| `test/library/lending/streams_test.exs` | The streams in the step diagram `loan-limit`, and the retry in the step diagram `version-conflict` |

## The Diagrams

The static diagrams are in `../images/`. The step diagrams are in `../steps/`. `task steps -- commanded` in the root of the repository builds them from their `.json` files.
