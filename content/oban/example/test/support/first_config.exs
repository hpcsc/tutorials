import Config

config :studio, Oban,
  repo: Studio.Repo,
  queues: [mailers: 5]
