# Example for the Tutorial on Functors, Monoids and Monads

This project is the example for `../index.md`. Its modules are the code blocks of the tutorial:

| Module | What it holds |
| --- | --- |
| `Result` | `map/2`, `bind/2`, `ok/1`, `all/1` and `collect/1` for `{:ok, value}` and `{:error, reason}` |
| `Payment` | `parse/1`: three steps in a `with` |
| `PaymentForms` | The same parse as nested `case` expressions, as `Result.bind/2` calls, and as two `with` expressions. `check/1` runs the independent steps and collects all errors. |
| `Totals` | The monoid of the totals of each customer, and `of/2`, which splits the work across processes |
| `Payments` | `totals/2`, which uses all three patterns |
| `Mean` | The mean as the monoid `{sum, count}`, and the mean of chunk means, which is wrong for chunks of different sizes |
| `Numbers` | `double/1`, `add_one/1` and `square/1` for the functor rules |
| `Trace` | `double/1` and `add_one/1` that record each call, and `calls/0` |

## Run the Example

```console
mix test
```

The project needs only Elixir. It has no dependencies and no database.

## What the Tests Check

| Test | What it checks |
| --- | --- |
| `test/tutorial_test.exs` | Runs each IEx block of `../index.md` as a doctest, and checks that each other Elixir block of `../index.md` is code from `lib/` or `test/` |
| `test/laws_test.exs` | Checks the rules of each functor, monoid and monad of the tutorial on 200 random inputs, and checks the counterexamples |
| `test/widget_data_test.exs` | Checks that the data in `../app.js` is the output of `tools/widget_data.exs` |
| The other tests | Check the behaviour of the modules |

`test/test_helper.exs` defines `Samples`, which makes the random inputs from a fixed seed.

## Regenerate the Widget Data and the Diagrams

The scripts in `tools/` make `../app.js` and the SVG files in `../images/`. Run them from this folder:

```console
mix run tools/gen.exs
python3 -I tools/svgs.py
```

| Script | What it does |
| --- | --- |
| `tools/widget_data.exs` | Runs the code that each widget shows, and returns the data of the widgets |
| `tools/gen.exs` | Puts the data into `tools/app.template.js`, and writes `../app.js` |
| `tools/svgs.py` | Writes the seven diagrams into `../images/` |

Change the code of the widgets in `tools/app.template.js`, not in `../app.js`. After a change, run `mix run tools/gen.exs` and then `mix test`.
