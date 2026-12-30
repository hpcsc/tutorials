import Config

config :studio, Studio.Repo,
  username: "postgres",
  password: "postgres",
  hostname: "localhost",
  database: "oban_example_test",
  pool: Ecto.Adapters.SQL.Sandbox,
  pool_size: 20

config :studio, Oban, testing: :manual

config :logger, level: :warning
