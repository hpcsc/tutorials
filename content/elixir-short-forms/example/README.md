# Example for the Tutorial on Elixir Short Forms

This project holds the code of `../index.md`, so that its tests can check the text. The tutorial does not refer to the project. Its modules are the code blocks of the tutorial. `PriceList` is the module that section 1 shows as the goal, and section 16 compares it with `LongPriceList`. The other modules each show one form: `Listing`, `Echo`, `MyIf`, `SafeParse`, `Greeter` and `LongGreeter`, `MySigils`, `Stamp`, `Clause` and `Defaults`.

## Run the Example

```console
mix test
```

The project needs only Elixir. It has no dependencies and no database.

## What the Tests Check

| Test | What it checks |
| --- | --- |
| `test/tutorial_test.exs` | Runs each IEx block of `../index.md` as a doctest, and checks that the text shows each module as it is in `lib/` |
| `test/same_tree_test.exs` | Checks that the short forms and the long forms in the text give the same tree |
| `test/tables_test.exs` | Checks the results in the tables of the text. It reads the table of `Clause.first_match/2` and the table of `\|\|` from `../index.md` |
| `test/greeter_test.exs` | Checks that `Greeter` and `LongGreeter` compile to the same Erlang code |
| The other tests | Check the behaviour of the modules that the text describes |

The type checker of Elixir 1.20 prints some warnings while the doctests compile. A doctest is a function, so the type checker sees the literal values, and some IEx blocks raise an error on purpose. IEx does not print these warnings.

No test runs the Python blocks. To check them, run each one with Python 3.14.

## The Diagrams

`tools/svgs.py` writes the six diagrams into `../images/`:

```console
python3 -I tools/svgs.py
```
