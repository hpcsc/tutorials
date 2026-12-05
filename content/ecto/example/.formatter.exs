[
  import_deps: [:ecto, :ecto_sql],
  subdirectories: ["priv/*/migrations"],
  inputs: ["{mix,.formatter}.exs", "{config,lib,test,tools}/**/*.{ex,exs}", "priv/*/seeds.exs"]
]
