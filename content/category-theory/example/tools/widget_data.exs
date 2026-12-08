defmodule WidgetData do
  @lib Path.expand("../lib", __DIR__)

  def build do
    %{
      functor: functor(),
      order: order(),
      monoid: monoid(),
      nest: nest(),
      monad: monad(),
      desk: desk()
    }
  end

  def describe(list) when is_list(list), do: %{kind: "list", items: Enum.map(list, &describe/1)}
  def describe({:ok, value}), do: %{kind: "ok", items: [describe(value)]}
  def describe({:error, reason}), do: %{kind: "error", text: inspect(reason)}

  def describe(map) when is_map(map) and not is_struct(map) do
    pairs = for {key, value} <- Enum.sort(map), do: %{key: inspect(key), value: describe(value)}
    %{kind: "map", pairs: pairs}
  end

  def describe(value), do: %{kind: "value", text: inspect(value)}

  defp run(code, binding) do
    {value, _binding} = Code.eval_string("import Numbers, warn: false\n" <> code, binding)
    value
  end

  @containers [
    %{
      id: "list",
      label: "[1, 2, 3]",
      var: "list",
      input: [1, 2, 3],
      one: "Enum.map(list, &F/1)",
      two: "list |> Enum.map(&F/1) |> Enum.map(&G/1)",
      fused: "Enum.map(list, &(&1 |> F() |> G()))",
      stays: "3 values in the same order"
    },
    %{
      id: "map",
      label: ~s(%{"ann" => 1, "bob" => 2}),
      var: "map",
      input: %{"ann" => 1, "bob" => 2},
      one: "Map.new(map, fn {key, value} -> {key, F(value)} end)",
      two:
        "map\n|> Map.new(fn {key, value} -> {key, F(value)} end)\n|> Map.new(fn {key, value} -> {key, G(value)} end)",
      fused: "Map.new(map, fn {key, value} -> {key, value |> F() |> G()} end)",
      stays: "the same keys"
    },
    %{
      id: "ok",
      label: "{:ok, 4}",
      var: "result",
      input: {:ok, 4},
      one: "Result.map(result, &F/1)",
      two: "result |> Result.map(&F/1) |> Result.map(&G/1)",
      fused: "Result.map(result, &(&1 |> F() |> G()))",
      stays: "the tag :ok"
    },
    %{
      id: "error",
      label: "{:error, :not_found}",
      var: "result",
      input: {:error, :not_found},
      one: "Result.map(result, &F/1)",
      two: "result |> Result.map(&F/1) |> Result.map(&G/1)",
      fused: "Result.map(result, &(&1 |> F() |> G()))",
      stays: "all of it: Result.map/2 does not call the function"
    }
  ]

  @firsts ["double", "add_one"]
  @seconds ["add_one", "square", "Integer.to_string"]

  defp functor do
    cases =
      for container <- @containers, f <- @firsts, g <- @seconds, into: %{} do
        binding = [{String.to_atom(container.var), container.input}]
        one = String.replace(container.one, "F", f)
        two = container.two |> String.replace("F", f) |> String.replace("G", g)
        fused = container.fused |> String.replace("F", f) |> String.replace("G", g)
        after_f = run(one, binding)
        after_g = run(two, binding)
        after_fused = run(fused, binding)

        {"#{container.id} #{f} #{g}",
         %{
           one: one,
           two: two,
           fused: fused,
           after_f: describe(after_f),
           after_g: describe(after_g),
           after_fused: describe(after_fused),
           text: inspect(after_g),
           equal: after_g == after_fused
         }}
      end

    %{
      containers:
        Enum.map(@containers, fn container ->
          %{
            id: container.id,
            label: container.label,
            var: container.var,
            input: describe(container.input),
            stays: container.stays
          }
        end),
      firsts: @firsts,
      seconds: @seconds,
      cases: cases
    }
  end

  defp order do
    forms = [
      %{
        id: "enum",
        label: "Enum.map |> Enum.map",
        code: "[1, 2, 3] |> Enum.map(&Trace.double/1) |> Enum.map(&Trace.add_one/1)",
        between: inspect(Enum.map([1, 2, 3], &Numbers.double/1))
      },
      %{
        id: "stream",
        label: "Stream.map |> Stream.map",
        code:
          "[1, 2, 3]\n|> Stream.map(&Trace.double/1)\n|> Stream.map(&Trace.add_one/1)\n|> Enum.to_list()",
        between: nil
      },
      %{
        id: "fused",
        label: "One Enum.map",
        code: "Enum.map([1, 2, 3], &(&1 |> Trace.double() |> Trace.add_one()))",
        between: nil
      }
    ]

    for form <- forms do
      result = run(form.code, [])
      calls = Enum.map(Trace.calls(), &call_row/1)
      Map.merge(form, %{result: inspect(result), calls: calls})
    end
  end

  defp call_row("double(" <> rest = call) do
    %{
      call: call,
      fun: "double",
      element: rest |> String.trim_trailing(")") |> String.to_integer()
    }
  end

  defp call_row("add_one(" <> rest = call) do
    doubled = rest |> String.trim_trailing(")") |> String.to_integer()
    %{call: call, fun: "add_one", element: div(doubled, 2)}
  end

  @numbers "[3, 1, 4, 1, 5, 9]"

  defp monoid_ops do
    [
      %{
        id: "sum",
        label: "+ and 0",
        values: @numbers,
        empty: "0",
        combine: "A + B",
        fun: &+/2,
        monoid: true
      },
      %{
        id: "concat",
        label: ~s(<> and ""),
        values: ~s(["a", "b", "c", "d", "e", "f"]),
        empty: ~s(""),
        combine: "A <> B",
        fun: &<>/2,
        monoid: true
      },
      %{
        id: "totals",
        label: "Totals.combine/2 and %{}",
        values: "[%{ann: 5}, %{bob: 2}, %{ann: 3}, %{cy: 1}, %{bob: 1}, %{ann: 2}]",
        empty: "Totals.empty()",
        combine: "Totals.combine(A, B)",
        fun: &Totals.combine/2,
        monoid: true
      },
      %{
        id: "mean",
        label: "Mean.combine/2 and {0, 0}",
        values: "Enum.map(#{@numbers}, &Mean.from/1)",
        empty: "Mean.empty()",
        combine: "Mean.combine(A, B)",
        fun: &Mean.combine/2,
        finish: "Mean.value()",
        monoid: true
      },
      %{
        id: "subtract",
        label: "- and 0",
        values: @numbers,
        empty: "0",
        combine: "A - B",
        fun: &-/2,
        monoid: false
      }
    ]
  end

  @groupings [
    {"reduce", "Enum.reduce(values, EMPTY, fn value, acc -> COMBINE(acc, value) end)"},
    {"foldr", "List.foldr(values, EMPTY, fn value, acc -> COMBINE(value, acc) end)"},
    {"chunks of 2",
     "values\n|> Enum.chunk_every(2)\n|> Enum.map(fn chunk ->\n  Enum.reduce(chunk, EMPTY, fn value, acc -> COMBINE(acc, value) end)\nend)\n|> Enum.reduce(EMPTY, fn part, acc -> COMBINE(acc, part) end)"},
    {"chunks of 4",
     "values\n|> Enum.chunk_every(4)\n|> Enum.map(fn chunk ->\n  Enum.reduce(chunk, EMPTY, fn value, acc -> COMBINE(acc, value) end)\nend)\n|> Enum.reduce(EMPTY, fn part, acc -> COMBINE(acc, part) end)"}
  ]

  defp combine_code(op, left, right) do
    op.combine |> String.replace("A", left) |> String.replace("B", right)
  end

  defp grouping_code(op, template) do
    body =
      template
      |> String.replace("EMPTY", op.empty)
      |> String.replace("COMBINE(acc, value)", combine_code(op, "acc", "value"))
      |> String.replace("COMBINE(value, acc)", combine_code(op, "value", "acc"))
      |> String.replace("COMBINE(acc, part)", combine_code(op, "acc", "part"))

    finish = if op[:finish], do: "\n|> #{op.finish}", else: ""
    "values = #{op.values}\n" <> body <> finish
  end

  defp leaf(value), do: %{raw: value, v: inspect(value), k: "leaf"}
  defp empty_leaf(value), do: %{raw: value, v: inspect(value), k: "empty"}

  defp node(fun, left, right) do
    %{raw: fun.(left.raw, right.raw), k: "node", c: [left, right]}
  end

  defp fold_left(fun, empty, nodes), do: Enum.reduce(nodes, empty_leaf(empty), &node(fun, &2, &1))
  defp fold_right(fun, empty, nodes), do: List.foldr(nodes, empty_leaf(empty), &node(fun, &1, &2))

  defp tree(fun, empty, "reduce", leaves), do: fold_left(fun, empty, leaves)
  defp tree(fun, empty, "foldr", leaves), do: fold_right(fun, empty, leaves)

  defp tree(fun, empty, "chunks of " <> size, leaves) do
    leaves
    |> Enum.chunk_every(String.to_integer(size))
    |> Enum.map(&fold_left(fun, empty, &1))
    |> then(&fold_left(fun, empty, &1))
  end

  defp public(%{k: "node"} = node),
    do: %{v: inspect(node.raw), k: "node", c: Enum.map(node.c, &public/1)}

  defp public(node), do: %{v: node.v, k: node.k}

  defp monoid do
    for op <- monoid_ops() do
      values = run(op.values, [])
      empty = run(op.empty, [])
      leaves = Enum.map(values, &leaf/1)

      groupings =
        for {id, template} <- @groupings do
          code = grouping_code(op, template)
          result = run(code, [])
          root = tree(op.fun, empty, id, leaves)

          finished =
            if op[:finish],
              do: run("combined |> #{op.finish}", combined: root.raw),
              else: root.raw

          if finished != result,
            do: raise("the tree of #{op.id} #{id} does not give the result of its code")

          %{
            id: id,
            code: code,
            tree: public(root),
            combined: inspect(root.raw),
            result: inspect(result)
          }
        end

      %{
        id: op.id,
        label: op.label,
        monoid: op.monoid,
        empty: inspect(empty),
        groupings: groupings
      }
    end
  end

  @nest_cases [
    %{
      id: "ok",
      label: ~s({:ok, "ann,1250"}),
      binding: [result: {:ok, "ann,1250"}],
      map: "Result.map(result, &Payment.parse/1)",
      bind: "Result.bind(result, &Payment.parse/1)"
    },
    %{
      id: "bad",
      label: ~s({:ok, "dan,500"}),
      binding: [result: {:ok, "dan,500"}],
      map: "Result.map(result, &Payment.parse/1)",
      bind: "Result.bind(result, &Payment.parse/1)"
    },
    %{
      id: "error",
      label: "{:error, :no_file}",
      binding: [result: {:error, :no_file}],
      map: "Result.map(result, &Payment.parse/1)",
      bind: "Result.bind(result, &Payment.parse/1)"
    },
    %{
      id: "list",
      label: ~s(["ann,1250 bob,300", "cy,75"]),
      binding: [lines: ["ann,1250 bob,300", "cy,75"]],
      map: "Enum.map(lines, &String.split/1)",
      bind: "Enum.flat_map(lines, &String.split/1)"
    }
  ]

  defp nest do
    for nest_case <- @nest_cases do
      [{_name, input}] = nest_case.binding
      mapped = run(nest_case.map, nest_case.binding)
      bound = run(nest_case.bind, nest_case.binding)

      %{
        id: nest_case.id,
        label: nest_case.label,
        input: describe(input),
        map: %{code: nest_case.map, value: describe(mapped), text: inspect(mapped)},
        bind: %{code: nest_case.bind, value: describe(bound), text: inspect(bound)}
      }
    end
  end

  @lines ["ann,1250", "ann,12.50", "dan,500", "ann;1250", "dan,abc"]

  defp monad do
    %{
      forms: %{
        with: source("payment.ex", "parse("),
        case: source("payment_forms.ex", "nested_case("),
        bind: source("payment_forms.ex", "bind_pipe("),
        check: source("payment_forms.ex", "check(")
      },
      inputs: Enum.map(@lines, &monad_input/1)
    }
  end

  defp monad_input(line) do
    result = Payment.parse(line)

    forms = %{
      with: inspect(result),
      case: inspect(PaymentForms.nested_case(line)),
      bind: inspect(PaymentForms.bind_pipe(line))
    }

    if Enum.uniq(Map.values(forms)) != [inspect(result)],
      do: raise("the forms of Payment.parse/1 disagree on #{inspect(line)}")

    %{
      line: line,
      steps: steps(line),
      result: inspect(result),
      forms: forms,
      check: %{steps: check_steps(line), result: inspect(PaymentForms.check(line))}
    }
  end

  defp check_steps(line) do
    split = Payment.split(line)

    {customer, cents} =
      case split do
        {:ok, {name, amount}} ->
          {{:ran, name, Payment.customer(name)}, {:ran, amount, Payment.cents(amount)}}

        {:error, _reason} ->
          {:skipped, :skipped}
      end

    [
      step("split", {:ran, line, split}),
      step("customer", customer),
      step("cents", cents),
      build(customer, cents)
    ]
  end

  defp steps(line) do
    split = Payment.split(line)

    customer =
      case split do
        {:ok, {name, _amount}} -> {:ran, name, Payment.customer(name)}
        {:error, _reason} -> :skipped
      end

    cents =
      case {split, customer} do
        {{:ok, {_name, amount}}, {:ran, _customer_name, {:ok, _customer}}} ->
          {:ran, amount, Payment.cents(amount)}

        _earlier_error ->
          :skipped
      end

    [
      step("split", {:ran, line, split}),
      step("customer", customer),
      step("cents", cents),
      build(customer, cents)
    ]
  end

  defp step(name, {:ran, input, {status, _value} = output}),
    do: %{
      name: name,
      input: inspect(input),
      output: inspect(output),
      status: Atom.to_string(status)
    }

  defp step(name, :skipped), do: %{name: name, input: nil, output: nil, status: "skipped"}

  defp build({:ran, _name, {:ok, customer}}, {:ran, _amount, {:ok, cents}}) do
    payment = %Payment{customer: customer, cents: cents}
    %{name: "build", input: nil, output: inspect({:ok, payment}), status: "ok"}
  end

  defp build(_customer, _cents), do: %{name: "build", input: nil, output: nil, status: "skipped"}

  defp source(file, head) do
    lines = @lib |> Path.join(file) |> File.read!() |> String.split("\n")
    start = Enum.find_index(lines, &String.starts_with?(&1, "  def " <> head))
    finish = start + Enum.find_index(Enum.drop(lines, start), &(&1 == "  end"))

    lines
    |> Enum.slice(start..finish)
    |> Enum.map_join("\n", &String.replace_prefix(&1, "  ", ""))
  end

  @presets [
    %{
      id: "good",
      label: "All lines are good",
      lines: ["ann,1250", "bob,300", "ann,450", "cy,75", "bob,1200", "ann,100"]
    },
    %{
      id: "bad",
      label: "Line 3 has bad cents",
      lines: ["ann,1250", "bob,300", "ann,4.50", "cy,75", "bob,1200", "ann,100"]
    },
    %{
      id: "two",
      label: "Lines 2 and 3 are bad",
      lines: ["ann,1250", "dan,300", "ann,4.50", "cy,75", "bob,1200", "ann,100"]
    },
    %{id: "none", label: "No lines", lines: []}
  ]

  @chunk_sizes [1, 2, 4, 6]

  defp desk do
    runs =
      for preset <- @presets, size <- @chunk_sizes, into: %{} do
        {"#{preset.id} #{size}", desk_run(preset.lines, size)}
      end

    %{
      presets: Enum.map(@presets, &Map.take(&1, [:id, :label, :lines])),
      chunk_sizes: @chunk_sizes,
      code: source("payments.ex", "totals("),
      totals_code: source("totals.ex", "of(payments, chunk_size)"),
      runs: runs
    }
  end

  defp desk_run(lines, size) do
    parsed = Enum.map(lines, &Payment.parse/1)
    all = Result.all(parsed)
    final = Payments.totals(lines, size)

    chunks =
      case all do
        {:ok, payments} ->
          for chunk <- Enum.chunk_every(payments, size) do
            %{payments: Enum.map(chunk, &inspect/1), totals: inspect(Totals.of(chunk))}
          end

        {:error, _reason} ->
          nil
      end

    combined =
      with {:ok, payments} <- all do
        payments
        |> Enum.chunk_every(size)
        |> Enum.map(&Totals.of/1)
        |> Enum.reduce(Totals.empty(), &Totals.combine(&2, &1))
        |> Result.ok()
      end

    if combined != final, do: raise("the stages of the desk disagree with Payments.totals/2")

    %{
      parsed:
        Enum.zip_with(lines, parsed, fn line, result ->
          %{line: line, result: inspect(result), ok: match?({:ok, _}, result)}
        end),
      all: %{text: inspect(all), ok: match?({:ok, _}, all)},
      chunks: chunks,
      result: inspect(final),
      same_for_all_sizes:
        Enum.uniq(for other <- @chunk_sizes, do: Payments.totals(lines, other)) == [final]
    }
  end
end
