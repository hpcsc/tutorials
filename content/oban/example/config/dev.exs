import Config

config :studio, Studio.Repo,
  username: "postgres",
  password: "postgres",
  hostname: "localhost",
  database: "oban_example_dev",
  pool_size: 10
