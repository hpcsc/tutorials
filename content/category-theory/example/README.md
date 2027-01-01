# Example for the Tutorial on Functors, Monoids and Monads

This project holds the code of `../index.md`, so that its tests can check the text. The tutorial does not refer to the project. Its modules are the code blocks of the tutorial:

| Module | What it holds |
| --- | --- |
| `Result` | `map/2`, `bind/2`, `ok/1`, `all/1` and `collect/1` for `{:ok, value}` and `{:error, reason}` |
| `Payment` | `parse/1`: three steps in a `with` |
| `PaymentForms` | The same parse as nested `case` expressions, as `Result.bind/2` calls, and as two `with` expressions. `check/1` runs the independent steps and collects all errors. |
| `Totals` | The monoid of the totals of each customer, and `of/2`, which splits the work across processes |
| `Payments` | `totals/2`, which uses all three patterns |
| `Mean` | The mean as the monoid `{sum, count}`, and the mean of chunk means, which is wrong for chunks of different sizes |
| `Numbers` | `double/1` and `add_one/1` for the functor rules |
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
| The other tests | Check the behaviour of the modules |

`test/test_helper.exs` defines `Samples`, which makes the random inputs from a fixed seed.

## The Diagrams

`tools/svgs.py` writes the seven diagrams into `../images/`:

```console
python3 -I tools/svgs.py
```

The step diagrams are in `../steps/`. `task steps -- category-theory` in the root of the repository builds them from their `.json` files.
