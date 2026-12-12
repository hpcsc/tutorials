import Config

config :depot, rates_path: "rates/current.csv", traffic_every: 10

if config_env() == :test do
  config :depot, rates_path: "test/rates.csv", traffic_every: nil
end
