import Config

config :studio, ecto_repos: [Studio.Repo]

config :postgrex, :json_library, JSON

config :studio, Oban,
  repo: Studio.Repo,
  queues: [payments: 2, mailers: 5, reports: 1],
  pruner: [max_age: {1, :day}],
  lifeline: [rescue_after: {30, :minutes}],
  cron: [crontab: [{"0 6 * * *", Studio.Workers.DailyReport}]]

import_config "#{config_env()}.exs"
