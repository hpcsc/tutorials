defmodule LoadTest do
  use ExUnit.Case, async: false

  alias Exchange.Load

  defp replies(result), do: result.callers |> Enum.map(& &1.replied) |> Enum.sort()

  defp largest(result) do
    result.samples
    |> Enum.flat_map(fn {_time, lengths} -> lengths end)
    |> Enum.max(fn -> 0 end)
  end

  describe "one process for the reads of all callers" do
    for design <- [:one_server, :slow_start] do
      test "#{design}: caller k gets its reply after at least k reads" do
        result = Load.run(unquote(design), 20, 10)

        for {replied, k} <- Enum.with_index(replies(result), 1) do
          assert replied >= k * 10_000
        end

        assert Enum.all?(result.callers, &(&1.outcome == :ok))
        assert largest(result) >= 15
      end
    end
  end

  describe "reads in the processes of the callers or of the users" do
    for design <- [:user_process, :table] do
      test "#{design}: the last caller waits about one read" do
        result = Load.run(unquote(design), 20, 10)

        assert List.last(replies(result)) < 30_000
      end
    end
  end

  describe "partitions" do
    test "the busiest partition decides the wait of the last caller" do
      result = Load.run(:partitions, 40, 10)
      busiest = largest(result)

      assert List.last(replies(result)) >= busiest * 10_000
      assert List.last(replies(result)) < 40 * 10_000
      assert result.watched == 8
    end
  end
end
