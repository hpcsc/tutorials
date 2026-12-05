Application.ensure_all_started(:ex_unit)

defmodule Gen do
  def run(code, binding \\ []) do
    {{{{kind, text}, printed}, stderr}, diagnostics} =
      Code.with_diagnostics(fn ->
        ExUnit.CaptureIO.with_io(:stderr, fn ->
          ExUnit.CaptureIO.with_io(fn -> eval(code, binding) end)
        end)
      end)

    %{
      kind: kind,
      text: text,
      printed: printed,
      stderr: stderr,
      diagnostics: Enum.map(diagnostics, &%{severity: &1.severity, message: &1.message})
    }
  end

  defp eval(code, binding) do
    {value, _} = Code.eval_string(code, binding)
    {:ok, inspect(value)}
  rescue
    e in [CompileError, SyntaxError, TokenMissingError, MismatchedDelimiterError] ->
      {:compile_error, Exception.message(e)}

    e ->
      {:error, Exception.format_banner(:error, e, __STACKTRACE__)}
  end
end

out = %{}

readings = fn lines ->
  for {code, reading, binding} <- lines do
    %{code: code, reading: reading, result: Gen.run(code, binding)}
  end
end

block =
  readings.([
    {"if x, do: 2", "if(x, [do: 2])", [x: true]},
    {"if x do 2 end", "if(x, [do: 2])", [x: true]},
    {"if x do: 2", "if(x([do: 2]))", [x: true]},
    {"IO.inspect if x do 2 end", "IO.inspect(if(x), [do: 2])", [x: true]},
    {"IO.inspect(if x do 2 end)", "IO.inspect(if(x, [do: 2]))", [x: true]},
    {"IO.inspect if(x, do: 2)", "IO.inspect(if(x, [do: 2]))", [x: true]}
  ])

parens =
  readings.([
    {"IO.puts \"a\" <> \"b\"", "IO.puts(\"a\" <> \"b\")", []},
    {"String.upcase \"abc\" |> String.reverse()", "String.upcase(\"abc\" |> String.reverse())",
     []},
    {"Enum.map [1, 2], fn n -> n * 2 end |> Enum.sum()",
     "Enum.map([1, 2], fn n -> n * 2 end |> Enum.sum())", []},
    {"Enum.map([1, 2], fn n -> n * 2 end) |> Enum.sum()",
     "(Enum.map([1, 2], fn n -> n * 2 end)) |> Enum.sum()", []},
    {"Enum.sum Enum.map [1, 2], fn n -> n * 2 end",
     "Enum.sum(Enum.map([1, 2], fn n -> n * 2 end))", []}
  ])

out = Map.merge(out, %{block: block, parens: parens})

branch_code = %{
  "function" =>
    "MyIf.function_if condition do\n  IO.puts(\"then branch ran\")\n  :then\nelse\n  IO.puts(\"else branch ran\")\n  :else\nend",
  "macro" =>
    "MyIf.macro_if condition do\n  IO.puts(\"then branch ran\")\n  :then\nelse\n  IO.puts(\"else branch ran\")\n  :else\nend",
  "kernel" =>
    "if condition do\n  IO.puts(\"then branch ran\")\n  :then\nelse\n  IO.puts(\"else branch ran\")\n  :else\nend"
}

branches =
  for {k, code} <- branch_code, c <- [true, nil], into: %{} do
    r = Gen.run("require MyIf\n" <> code, condition: c)
    {"#{k}:#{c}", %{code: code, printed: r.printed, value: r.text}}
  end

out = Map.put(out, :branches, branches)

kw_lists = [
  "[separator: \" / \"]",
  "[separator: \" / \", limit: 2]",
  "[{:limit, 2}, separator: \"-\"]",
  "[limit: 2, limit: 1]",
  "[sep: \"/\"]",
  "[separator: \"-\", {:limit, 2}]"
]

keyword =
  for code <- kw_lists do
    parse = Code.string_to_quoted(code)

    entry =
      case parse do
        {:ok, ast} ->
          {list, _} = Code.eval_quoted(ast)

          %{
            ok: true,
            long:
              "[" <>
                Enum.map_join(list, ", ", fn {k, v} -> "{#{inspect(k)}, #{inspect(v)}}" end) <>
                "]",
            keyword?: inspect(Keyword.keyword?(list)),
            get: Gen.run("Keyword.get(options, :limit)", options: list).text,
            map: Gen.run("Map.new(options)", options: list).text,
            join: Gen.run("Listing.join([\"pen\", \"ink\", \"cap\"], options)", options: list)
          }

        {:error, _} ->
          r = Gen.run(code)
          %{ok: false, error: r}
      end

    Map.put(entry, :code, code)
  end

out = Map.put(out, :keyword, keyword)

defmodule DotRun do
  def field(x), do: x.upcase
  def call0(x), do: x.upcase()
  def call1(x), do: x.upcase("a")
  def anon(x), do: x.("a")
  def access(x), do: x[:upcase]
end

dot_values = [
  {"module", "String", String},
  {"map", "%{upcase: \"UP\"}", %{upcase: "UP"}},
  {"struct", "%URI{}", %URI{}},
  {"fun", "&String.upcase/1", &String.upcase/1},
  {"nil", "nil", nil}
]

dot_forms = [
  {"field", "x.upcase"},
  {"call0", "x.upcase()"},
  {"call1", "x.upcase(\"a\")"},
  {"anon", "x.(\"a\")"},
  {"access", "x[:upcase]"}
]

dot =
  for {vk, _vt, v} <- dot_values, {fk, _ft} <- dot_forms, into: %{} do
    r = Gen.run("DotRun.#{fk}(x)", x: v)

    {"#{vk}:#{fk}",
     %{kind: r.kind, text: r.text, warnings: Enum.map(r.diagnostics, & &1.message)}}
  end

out =
  Map.merge(out, %{
    dot: dot,
    dot_values: Enum.map(dot_values, fn {k, t, _} -> %{key: k, text: t} end),
    dot_forms: Enum.map(dot_forms, fn {k, t} -> %{key: k, text: t} end)
  })

captures = [
  {"&String.upcase/1", "fn text -> String.upcase(text) end", ["\"ann\""]},
  {"&String.upcase(&1)", "fn text -> String.upcase(text) end", ["\"ann\""]},
  {"&(&1 * 2)", "fn x -> x * 2 end", ["21"]},
  {"&(&1 + &2)", "fn a, b -> a + b end", ["1", "2"]},
  {"&(&2 - &1)", "fn a, b -> b - a end", ["1", "10"]},
  {"&{&1, &2}", "fn a, b -> {a, b} end", ["1", "2"]},
  {"& &1", "fn x -> x end", [":same"]},
  {"&(&2 + 1)", nil, []},
  {"&(1 + 2)", nil, []},
  {"&(&1 + &(&1))", nil, []}
]

capture =
  for {code, long, args} <- captures do
    r = Gen.run("f = #{code}\n{:erlang.fun_info(f, :arity), Function.info(f, :type), inspect(f)}")

    entry =
      case r.kind do
        :ok ->
          call = "f.(#{Enum.join(args, ", ")})"
          short_result = Gen.run("f = #{code}\n#{call}").text
          long_result = Gen.run("f = #{long}\n#{call}").text
          {info, _} = Code.eval_string(r.text)
          {{:arity, arity}, {:type, type}, ins} = info

          %{
            ok: true,
            long: long,
            arity: arity,
            type: inspect(type),
            inspect: if(type == :external, do: ins, else: "#Function<...>"),
            call: call,
            result: short_result,
            same: short_result == long_result
          }

        _ ->
          %{ok: false, error: r.text, diagnostics: r.diagnostics}
      end

    Map.put(entry, :code, code)
  end

out = Map.put(out, :capture, capture)

truthy_values = ["nil", "false", "0", "\"\"", "[]", "\"Ann\"", "true"]

truthy =
  for v <- truthy_values do
    rows =
      for {k, expr} <- [
            {"or_or", "#{v} || \"default\""},
            {"not", "!#{v}"},
            {"or", "#{v} or \"default\""},
            {"if", "if #{v}, do: \"then\", else: \"else\""}
          ],
          into: %{} do
        r = Gen.run(expr)
        {k, %{expr: expr, kind: r.kind, text: r.text}}
      end

    %{value: v, rows: rows}
  end

out = Map.put(out, :truthy, truthy)

case_code = ~S"""
case value do
  [head | tail] -> {1, "head = #{inspect(head)}, tail = #{inspect(tail)}"}
  %{name: name} -> {2, "name = #{inspect(name)}"}
  "GET " <> path -> {3, "path = #{inspect(path)}"}
  {:ok, result} -> {4, "result = #{inspect(result)}"}
  ^expected -> {5, "no new name"}
  <<size::8, rest::binary>> -> {6, "size = #{inspect(size)}, rest = #{inspect(rest)}"}
  _ -> {7, "no new name"}
end
"""

match_values = [
  "[1, 2, 3]",
  "[]",
  "%{name: \"Ann\", role: :admin}",
  "\"GET /users\"",
  "{:ok, 42}",
  "1",
  "<<3, \"abc\">>",
  ":error"
]

match =
  for v <- match_values do
    {value, _} = Code.eval_string(v)
    {{n, binds}, _} = Code.eval_string(case_code, value: value, expected: 1)
    %{value: v, clause: n, binds: binds}
  end

out = Map.put(out, :match, match)

out_dir = Path.expand("../_build/tools", __DIR__)
File.mkdir_p!(out_dir)
File.write!(Path.join(out_dir, "widgets.json"), JSON.encode!(out))
