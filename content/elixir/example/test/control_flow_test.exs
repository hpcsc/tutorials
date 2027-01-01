defmodule ControlFlowTest do
  use ExUnit.Case, async: true

  defp received(tag, values \\ []) do
    receive do
      {^tag, value} -> received(tag, [value | values])
    after
      0 -> Enum.reverse(values)
    end
  end

  defp compile(source) do
    {[{module, _binary}], diagnostics} =
      Code.with_diagnostics(fn -> Code.compile_string(source) end)

    {module, Enum.map(diagnostics, & &1.message)}
  end

  describe "if" do
    test "if is an expression" do
      size = if Enum.random([5]) > 3, do: :big, else: :small

      assert size == :big
    end

    test "if without else returns nil" do
      assert if(Enum.random([false]), do: :yes) == nil
    end

    test "a variable bound inside if is not visible outside" do
      {module, [message]} =
        compile("""
        defmodule ScopeExample do
          def run do
            x = 1

            if true do
              x = 2
            end

            x
          end
        end
        """)

      assert message =~ ~s(variable "x" is unused)
      assert module.run() == 1
    end
  end

  describe "cond" do
    test "cond runs the first branch whose condition is true" do
      assert Weather.describe(-5) == :freezing
      assert Weather.describe(10) == :cold
      assert Weather.describe(25) == :warm
    end
  end

  describe "comprehensions" do
    test "for filters and maps" do
      assert for(x <- 1..10, rem(x, 2) == 0, do: x * x) == [4, 16, 36, 64, 100]
    end

    test "for collects into a map or reduces to one value" do
      assert for({key, value} <- %{a: 1, b: 2}, into: %{}, do: {key, value * 10}) == %{
               a: 10,
               b: 20
             }

      sum =
        for x <- [1, 2, 3], reduce: 0 do
          sum -> sum + x
        end

      assert sum == 6
    end
  end

  describe "Enum and Stream" do
    test "Enum runs each step for all numbers, and Stream runs all steps for each number" do
      parent = self()

      trace = fn step, value, x ->
        send(parent, {:step, {step, x}})
        value
      end

      run = fn module ->
        1..4
        |> module.map(&trace.(:map, &1 * 2, &1))
        |> module.filter(&trace.(:filter, rem(&1, 4) == 0, div(&1, 2)))
        |> Enum.take(1)

        received(:step)
      end

      assert run.(Enum) ==
               for(n <- 1..4, do: {:map, n}) ++ for(n <- 1..4, do: {:filter, n})

      assert run.(Stream) == [map: 1, filter: 1, map: 2, filter: 2]
    end

    test "a stream reads only the elements that the last step needs" do
      parent = self()

      result =
        1..1_000_000_000
        |> Stream.each(&send(parent, {:read, &1}))
        |> Stream.map(&(&1 * 2))
        |> Stream.filter(&(rem(&1, 3) == 0))
        |> Enum.take(3)

      assert result == [6, 12, 18]
      assert received(:read) == Enum.to_list(1..9)
    end

    test "Enum finishes each step for all elements before the next step" do
      parent = self()

      result =
        1..10
        |> Enum.map(fn x ->
          send(parent, {:map, x})
          x * 2
        end)
        |> Enum.filter(&(rem(&1, 3) == 0))
        |> Enum.take(3)

      assert result == [6, 12, 18]
      assert received(:map) == Enum.to_list(1..10)
    end
  end
end
