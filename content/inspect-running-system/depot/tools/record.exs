Code.require_file("recorded_run.exs", __DIR__)

json = RecordedRun.build() |> JSON.encode!() |> :json.decode() |> :json.format()
File.write!(Path.expand("recorded_run.json", __DIR__), json)
IO.puts("wrote tools/recorded_run.json")
