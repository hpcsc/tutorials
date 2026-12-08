Code.require_file("widget_data.exs", __DIR__)

template = File.read!(Path.expand("app.template.js", __DIR__))
json = WidgetData.build() |> JSON.encode!()
[before, rest] = String.split(template, "__DATA__")
File.write!(Path.expand("../../app.js", __DIR__), before <> json <> rest)
IO.puts("wrote ../app.js")
