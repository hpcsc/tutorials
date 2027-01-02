# Lending Library Example for Commanded

This project holds the code of `../index.md`, so that its tests can check the text. The tutorial does not refer to the project. It has two aggregates, `Book` and `Member`, a process manager that cancels a loan over the member limit, a projector for the catalog, and an event handler that sends messages about loans.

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
| `test/library/tutorial_test.exs` | The code blocks of `../index.md`. It compiles and runs the walk of section 2, and it checks that the modules in their last form (sections 5 and 9 to 12) are code from this project |
| `test/library/tiny_book_test.exs` | The small module of section 1, `Library.TinyBook` |
| `test/library/book_test.exs`, `test/library/loan_process_test.exs` | The decisions of `Book` and `LoanProcess`, as function calls |
| `test/library/lending_test.exs` | The catalog after a strong dispatch, and the cancel of a loan over the limit |
| `test/library/event_position_test.exs` | What a handler with a new name reads (section 7), and that the projector skips events with a number that it stored before (section 9) |
| `test/library/mistakes_test.exs` | The two solutions that fail in the text: a message from `execute/2` (section 7), and a limit that the caller checks (section 9). It runs the code blocks of the text |
| `test/library/streams_test.exs` | The streams in the step diagram `loan-limit`, and the retry in the step diagram `version-conflict` |

The project holds the last form of each module. Sections 2 to 8 of the tutorial show smaller forms of `Book`, `LendBook`, `BookLent`, the router, the projector and the handler.

## The Diagrams

The static diagrams are in `../images/`. The step diagrams are in `../steps/`. `task steps -- commanded` in the root of the repository builds them from their `.json` files.
