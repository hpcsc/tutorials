import Config

config :library, ecto_repos: [Library.Repo], event_stores: [Library.EventStore]

config :library, Library.App,
  event_store: [
    adapter: Commanded.EventStore.Adapters.EventStore,
    event_store: Library.EventStore
  ],
  pubsub: :local,
  registry: :local

config :library, Library.EventStore,
  serializer: Commanded.Serialization.JsonSerializer,
  username: "postgres",
  password: "postgres",
  hostname: "localhost",
  database: "library_eventstore_#{config_env()}"

config :library, Library.Repo,
  username: "postgres",
  password: "postgres",
  hostname: "localhost",
  database: "library_readstore_#{config_env()}"

import_config "#{config_env()}.exs"
