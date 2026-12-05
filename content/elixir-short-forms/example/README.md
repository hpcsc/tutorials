# Example for the Tutorial on Elixir Short Forms

This project is the example for `../index.md`. Its modules are the code blocks of the tutorial: `Greeter` and `LongGreeter`, `Echo`, `MyIf`, `SafeParse`, `Listing`, `MySigils`, `Defaults` and `Stamp`.

## Run the Example

```console
mix test
```

The project needs only Elixir. It has no dependencies and no database.

## What the Tests Check

| Test | What it checks |
| --- | --- |
| `test/tutorial_test.exs` | Runs each IEx block of `../index.md` as a doctest |
| `test/desk_test.exs` | Parses each step of the long-form explorer and each line of the parser widgets in `../app.js`, and checks that the trees, the expansions and the readings are real |
| `test/same_tree_test.exs` | Checks that the short forms and the long forms in the text give the same tree |
| `test/greeter_test.exs` | Checks that `Greeter` and `LongGreeter` compile to the same Erlang code |
| The other tests | Check the behaviour of the modules that the text describes |

The type checker of Elixir 1.20 prints some warnings while the doctests compile. A doctest is a function, so the type checker sees the literal values, and some IEx blocks raise an error on purpose. IEx does not print these warnings.

## Regenerate the Widget Data and the Diagrams

The scripts in `tools/` make the data block of `../app.js` and the SVG files in `../images/`. Run them from this folder:

```console
mix run tools/desk.exs
mix run tools/gen.exs
python3 -I tools/build_data.py
python3 -I tools/svgs.py
```

| Script | What it does |
| --- | --- |
| `tools/desk.exs` | Parses each step of the long-form explorer, and writes `_build/tools/desk.json` |
| `tools/gen.exs` | Runs the code of the widgets with Elixir, and writes `_build/tools/widgets.json` |
| `tools/build_data.py` | Runs the Python comparisons, puts all data into `tools/app.template.js`, and writes `../app.js` |
| `tools/svgs.py` | Writes the five diagrams into `../images/` |

Change the code of the widgets in `tools/app.template.js`, not in `../app.js`. After a change, run `mix test`: `test/desk_test.exs` checks the data in `../app.js` again.
