defmodule Library.LoanNotifier do
  use Commanded.Event.Handler,
    application: Library.App,
    name: "Library.LoanNotifier",
    start_from: :current

  require Logger

  alias Library.{LoanRecorded, LoanRefused}

  def handle(%LoanRecorded{} = event, _metadata) do
    Logger.info("To #{event.member_id}: your loan #{event.loan_id} is complete")
    :ok
  end

  def handle(%LoanRefused{} = event, _metadata) do
    Logger.info("To #{event.member_id}: your loan #{event.loan_id} is refused, #{event.reason}")
    :ok
  end
end
