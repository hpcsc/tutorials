# Lending Library Example for Commanded

This project is the example for the tutorial `../event-sourcing-with-commanded.md`. It has two aggregates, `Book` and `Member`, a process manager that cancels a loan over the member limit, a projector for the catalog, and an event handler for refused loans.

## Run the Example

The project expects PostgreSQL on `localhost:5432`, with the user `postgres` and the password `postgres`. Change `config/config.exs` for other values.

```console
mix deps.get
mix setup
mix test
```

`mix setup` makes two databases: one for the events and one for the read model. `mix test` uses the in-memory event store of Commanded and the read model database.
