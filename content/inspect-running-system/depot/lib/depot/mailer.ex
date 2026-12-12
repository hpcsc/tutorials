defmodule Depot.Mailer do
  use GenServer

  def start_link(_opts), do: GenServer.start_link(__MODULE__, 0, name: __MODULE__)

  def notify(parcel_id, cents), do: GenServer.cast(__MODULE__, {:notify, parcel_id, cents})

  @impl true
  def init(sent), do: {:ok, sent}

  @impl true
  def handle_cast({:notify, parcel_id, cents}, sent) do
    :ok = Depot.MailServer.send_email(parcel_id, "Parcel #{parcel_id} costs #{cents} cents.")
    {:noreply, sent + 1}
  end
end
