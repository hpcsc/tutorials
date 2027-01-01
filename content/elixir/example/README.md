# Example for the Tutorial on Elixir for Python, Go and C# Developers

This project holds the code of `../index.md`, so that its tests can check the text. The tutorial does not refer to the project. It is the project that `mix new greeter --sup` makes, with the modules of the tutorial in `lib/`. The application starts `Counter` under `Greeter.Supervisor`.

The tests check the outputs and the claims of the tutorial: the values that the examples return, the errors and the compiler warnings, and the facts about the BEAM, such as the size of a new process, the budget of a busy loop, and the copy of a message.

## Run the Example

```console
mix test
iex -S mix
```

The project needs only Elixir 1.20 and Erlang/OTP 29. It has no dependencies and no database. Some tests check numbers of the runtime, such as the size of a process in words, so they can fail on another version of Erlang/OTP.
