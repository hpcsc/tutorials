defmodule RunsTest do
  use ExUnit.Case, async: true

  @runs Path.expand("../tools/runs.json", __DIR__) |> File.read!() |> JSON.decode!()
  @tutorial File.read!(Path.expand("../../index.md", __DIR__))

  defp load(design, callers, work) do
    Enum.find(
      @runs["load"],
      &(&1["design"] == design and &1["callers"] == callers and &1["work"] == work)
    )
  end

  defp text(number) when is_integer(number), do: number |> Integer.to_string() |> group()

  defp text(number) when is_float(number) do
    [whole, part] = number |> :erlang.float_to_binary(decimals: 1) |> String.split(".")
    group(whole) <> "." <> part
  end

  defp group(digits) do
    digits
    |> String.reverse()
    |> String.to_charlist()
    |> Enum.chunk_every(3)
    |> Enum.join(",")
    |> String.reverse()
  end

  defp seconds(milliseconds),
    do: "#{:erlang.float_to_binary(milliseconds / 1_000, decimals: 1)} s"

  describe "the stored load runs" do
    test "with one process for all reads, the reply k comes after at least k reads" do
      for run <- @runs["load"], run["design"] in ["one_server", "slow_start"] do
        for {replied, k} <- Enum.with_index(run["replies"], 1) do
          assert replied >= k * run["work"],
                 inspect({run["design"], run["callers"], run["work"], k})
        end

        assert run["idle"] >= run["callers"] * run["work"]
      end
    end

    test "callers exit only at the timeout of 5,000 ms" do
      for run <- @runs["load"], exit <- run["exits"] do
        assert exit >= 5_000 and exit < 5_200
      end

      assert length(load("one_server", 500, 40)["exits"]) > 0
    end

    test "with no process for all reads, the last caller waits about one read" do
      for run <- @runs["load"], run["design"] in ["user_process", "table"] do
        assert List.last(run["replies"]) < 2 * run["work"] + 20
      end
    end

    test "with partitions, the busiest partition decides the last reply" do
      for run <- @runs["load"], run["design"] == "partitions" do
        assert List.last(run["replies"]) >= Enum.max(run["max_queue"]) * run["work"]
      end
    end

    test "all callers sent within 5 ms" do
      assert Enum.all?(@runs["load"], &(&1["sent_max"] < 5))
    end
  end

  describe "the other stored runs" do
    test "a cast fills the queue, and a call keeps one message for each sender" do
      [cast, one, ten] = @runs["write_entries"]

      assert cast["max_queue"] >= 900
      assert one["max_queue"] <= 1
      assert ten["max_queue"] <= 10
    end

    test "the race lost increments, and update_counter lost none" do
      race = @runs["race"]

      assert race["update_counter"] == race["total"]
      assert race["lookup_insert"] < race["total"]
    end

    test "the cost of a call is more than 20 times the cost of a function call" do
      cost = Map.new(@runs["cost"], &{&1["id"], &1["ns"]})

      assert cost["call"] > 20 * cost["function"]
      assert cost["call_list"] > 10 * cost["call"]
    end
  end

  describe "the numbers in the text" do
    test "are the numbers of the stored runs" do
      for callers <- [10, 100, 500] do
        run = load("one_server", callers, 20)

        row =
          "| #{text(callers)} | #{text(hd(run["replies"]))} ms | #{text(List.last(run["replies"]))} ms | #{length(run["exits"])} | #{text(run["idle"])} ms |"

        assert @tutorial =~ row
      end

      one = load("one_server", 500, 20)

      assert @tutorial =~
               "#{length(one["replies"])} callers got a reply, and #{length(one["exits"])} callers exited"

      assert @tutorial =~ "It finished the last read at #{seconds(one["idle"])}"

      forty = load("one_server", 500, 40)

      assert @tutorial =~
               "#{length(forty["replies"])} callers of 500 got a reply, and the server worked until #{seconds(forty["idle"])}"

      slow = load("slow_start", 500, 20)
      fast = load("user_process", 500, 20)

      assert @tutorial =~
               "| #{text(List.last(slow["replies"]))} ms | 0 | #{hd(slow["max_queue"])} |"

      assert @tutorial =~
               "| #{text(List.last(fast["replies"]))} ms | 0 | #{hd(fast["max_queue"])} |"

      names = %{
        "one_server" => "One server for all users (section 2)",
        "slow_start" => "One process for each user, read in `init/1` (section 5)",
        "user_process" => "One process for each user, read in `handle_continue/2` (section 5)",
        "partitions" => "Eight partitions (section 4)",
        "table" => "An ETS table (section 6)"
      }

      for {design, name} <- names do
        run = load(design, 500, 20)
        queue = if run["max_queue"] == [], do: "no queue", else: Enum.max(run["max_queue"])

        assert @tutorial =~
                 "| #{name} | #{text(List.last(run["replies"]))} ms | #{length(run["exits"])} | #{queue} | #{text(run["idle"])} ms |"
      end

      parts = load("partitions", 500, 20)
      assert @tutorial =~ "reached #{Enum.max(parts["max_queue"])} messages"
      assert @tutorial =~ "the last reply came after #{text(List.last(parts["replies"]))} ms"

      assert @tutorial =~
               "all reads at #{seconds(parts["idle"])}, against #{seconds(one["idle"])} for one server"

      assert @tutorial =~ "That is #{Float.round(one["idle"] / parts["idle"], 1)} times faster"

      race = @runs["race"]

      assert @tutorial =~
               "The table counted #{text(race["lookup_insert"])} of #{text(race["total"])}"

      term = @runs["persistent_term"]
      assert @tutorial =~ "from #{term["heap_before"]} words to #{text(term["heap_after"])} words"
      assert @tutorial =~ "`:persistent_term.put/2` returned in #{term["put_us"]} µs"
      assert @tutorial =~ "about #{div(term["memory_kb"], 1024)} MB"

      sent = @runs["load"] |> Enum.map(& &1["sent_max"]) |> Enum.max()
      assert @tutorial =~ "the last send at most #{sent} ms after the first"

      for entries <- @runs["write_entries"] do
        assert @tutorial =~
                 "| #{text(entries["sent"])} ms | #{text(entries["written"])} ms | #{text(entries["max_queue"])} |"
      end
    end
  end
end
