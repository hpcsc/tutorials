defmodule Studio.Workers.RefundCharge do
  use Oban.Worker, queue: :payments, max_attempts: 10

  @impl Oban.Worker
  def perform(%Oban.Job{args: %{"charge_id" => charge_id}}) do
    Studio.Gateway.refund(charge_id, "refund-#{charge_id}")
  end
end
