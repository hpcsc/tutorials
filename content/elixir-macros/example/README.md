# Example for the Tutorial on Elixir Macros

This project holds the code of `../index.md`, so that its tests can check the text. The tutorial does not refer to the project. `Toolkit` is a small library of macros. The `Lending` modules are an application that lends books and uses `Toolkit`.

| Module | What it holds |
| --- | --- |
| `Toolkit.Greeter`, `Lending.Desk` | A `use` line that adds the function `hello/0`. The tutorial starts with a smaller version, and a test compiles that version from the text |
| `Lending.NightDesk`, `Lending.VisitorDesk` | An option of the `use` line, and a function that replaces the default |
| `Toolkit.Twice` | A macro that returns its code two times |
| `Toolkit.Debug` | The macro `show/1`, which prints code and its value |
| `Toolkit.Aggregate`, `Lending.Book` | A behaviour with a default function from `use` |
| `Toolkit.DirectRouter` | A router that writes each clause at its `route` line, with the clause for an unknown command first. A test shows that it refuses each command |
| `Toolkit.Router`, `Lending.Router` | A DSL that collects routes and writes `dispatch/2` |
| `Lending.ManualRouter` | The same `dispatch/2`, written by hand |
| `Toolkit.Describe` | A protocol, with one `defimpl`, one for `Any` and one `@derive` |
| `Lending.Limits`, `Lending.Hours` | Module attributes, one of them with `persist: true` and one with `accumulate: true` |

## Run the Example

```console
mix test
```

The project needs only Elixir. It has no dependencies and no database.

## What the Tests Check

| Test | What it checks |
| --- | --- |
| `test/tutorial_test.exs` | The text shows the code of each module as it is in `lib/` |
| `test/toolkit/expansion_test.exs` | The code that each macro call in the text expands to, and the order of the expansion, the module body and the hook |
| The other files in `test/toolkit/` and `test/lending/` | The results that the text shows for each module |

## The Diagrams

The diagrams in `../images/` have no script: edit the SVG files. The step diagrams are in `../steps/`. `task steps -- elixir-macros` in the root of the repository builds them from their `.json` files.
