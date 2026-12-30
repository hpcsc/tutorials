defmodule Studio.BackoffTest do
  use ExUnit.Case, async: true

  alias Studio.Workers.{ChargeCard, DailyReport, SendReminder}

  defp range(attempt, max_attempts \\ 20) do
    for _ <- 1..200, uniq: true do
      SendReminder.backoff(%Oban.Job{attempt: attempt, max_attempts: max_attempts})
    end
  end

  test "the default backoff is 15 + 2^attempt seconds, plus 0 to 10 percent" do
    for attempt <- 1..19 do
      base = 15 + Integer.pow(2, attempt)
      assert Enum.all?(range(attempt), &(&1 in base..(base + div(base, 10))))
    end
  end

  test "the table of section 7 gives the wait after each attempt" do
    assert Enum.min_max(range(1)) |> elem(0) == 17
    assert Enum.all?(range(1), &(&1 in 17..18))
    assert Enum.all?(range(2), &(&1 in 19..20))
    assert Enum.all?(range(5), &(&1 in 47..51))
    assert Enum.all?(range(9), &(&1 in 527..579))
    assert Enum.all?(range(10), &(&1 in 1039..1142))
    assert Enum.all?(range(15), &(&1 in 32_783..36_061))
    assert Enum.all?(range(19), &(&1 in 524_303..576_733))
  end

  test "the default backoff spreads the retries of jobs that failed at the same time" do
    assert length(range(10)) > 20
  end

  test "the table of section 7 gives the time since the first attempt" do
    since = fn attempt -> Enum.sum(for a <- 1..attempt, do: 15 + Integer.pow(2, a)) end

    assert since.(1) == 17
    assert since.(2) == 36
    assert since.(5) == 137
    assert since.(9) == 1157
    assert since.(10) == 2196
    assert since.(15) == 65_759
    assert div(since.(19), 86_400) == 12
  end

  test "with more than 20 attempts, the attempt scales to the range 0 to 20" do
    assert Enum.all?(range(20, 40), &(&1 in 1039..1142))
    assert Enum.all?(range(38, 39), &(&1 in 524_303..576_733))
    assert Enum.all?(range(39, 40), &(&1 in 1_048_591..1_153_450))
    assert Enum.all?(range(1, 100), &(&1 in 16..17))
  end

  test "the last attempt of ChargeCard starts about 19 to 21 minutes after the first" do
    waits = for attempt <- 1..9, do: 15 + Integer.pow(2, attempt)
    total = Enum.sum(waits)

    assert ChargeCard.__opts__()[:max_attempts] == 10
    assert total == 1157
    assert div(total, 60) == 19
    assert div(total + div(total, 10), 60) == 21
  end

  test "the default of 20 attempts spreads over about 13 days" do
    total = Enum.sum(for attempt <- 1..19, do: 15 + Integer.pow(2, attempt))

    assert div(total, 86_400) == 12
    assert div(total + div(total, 10), 86_400) == 13
  end

  test "the daily report waits 5 minutes, then 10 minutes" do
    assert DailyReport.backoff(%Oban.Job{attempt: 1}) == 300
    assert DailyReport.backoff(%Oban.Job{attempt: 2}) == 600
  end
end
