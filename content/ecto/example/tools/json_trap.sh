#!/bin/sh
set -eu

example=$(cd "$(dirname "$0")/.." && pwd)
copy=$(mktemp -d)
trap 'rm -rf "$copy"' EXIT

rsync -a --exclude tools "$example"/ "$copy"/
cd "$copy"
grep -v 'config :postgrex, :json_library, JSON' config/config.exs > config/config.exs.new
mv config/config.exs.new config/config.exs

echo "config/config.exs of the copy:"
cat config/config.exs
mix deps.compile postgrex --force > /dev/null
mix run -e '
Logger.configure(level: :warning)

try do
  Shop.Catalog.create_product(%{
    name: "Pen",
    sku: "PEN-0009",
    price: "1",
    dimensions: %{width_cm: 1, height_cm: 2}
  })
rescue
  error -> IO.puts(:error |> Exception.format_banner(error) |> String.split("\n") |> hd())
end
'
