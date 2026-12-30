defmodule Studio.CronTest do
  use Studio.DataCase, async: false

  alias Studio.Workers.DailyReport

  test "the crontab of the config runs the daily report at 06:00 UTC" do
    crontab = Application.fetch_env!(:studio, Oban)[:cron][:crontab]

    assert crontab == [{"0 6 * * *", DailyReport}]
    assert {:ok, _expression} = Oban.Cron.parse("0 6 * * *")
  end

  test "the daily report counts the paid bookings of the day before the insert of the job" do
    {:ok, booking} = Bookings.book(booking_attrs())
    {:ok, _paid} = Bookings.mark_paid(booking, "ch_1")

    inserted_at = DateTime.add(DateTime.utc_now(), 1, :hour)
    scheduled_at = DateTime.add(DateTime.utc_now(), 3, :day)

    assert {:ok, email} =
             perform_job(DailyReport, %{}, inserted_at: inserted_at, scheduled_at: scheduled_at)

    assert email.subject =~ "1 paid bookings since"
  end
end
