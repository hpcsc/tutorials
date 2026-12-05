defmodule Library.Lending.LoanRefusalNotifier do
  use Commanded.Event.Handler,
    application: Library.App,
    name: "Library.Lending.LoanRefusalNotifier",
    start_from: :current

  require Logger

  alias Library.Lending.LoanRefused

  def handle(%LoanRefused{} = event, _metadata) do
    Logger.info("Loan #{event.loan_id} refused for member #{event.member_id}: #{event.reason}")
    :ok
  end
end
