import Config

config :shop, ecto_repos: [Shop.Repo]

config :postgrex, :json_library, JSON

import_config "#{config_env()}.exs"
