defmodule Exchange.LimitTable do
  use GenServer

  alias Exchange.Plans

  @table __MODULE__
  @window_ms 60_000

  def start_link(opts), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)

  def check(user) do
    window = div(System.system_time(:millisecond), @window_ms)
    count = :ets.update_counter(@table, {user, window}, 1, {{user, window}, 0})
    if count <= max_of(user), do: :ok, else: {:error, :limit_reached}
  end

  defp max_of(user) do
    case :ets.lookup(@table, {:plan, user}) do
      [{_key, max}] ->
        max

      [] ->
        max = Plans.limit(user)
        :ets.insert(@table, {{:plan, user}, max})
        max
    end
  end

  @impl true
  def init(_opts) do
    :ets.new(@table, [:named_table, :public, read_concurrency: true, write_concurrency: true])
    schedule_cleanup()
    {:ok, nil}
  end

  @impl true
  def handle_info(:cleanup, state) do
    delete_windows_before(div(System.system_time(:millisecond), @window_ms))
    schedule_cleanup()
    {:noreply, state}
  end

  def delete_windows_before(window) do
    :ets.select_delete(@table, [
      {{{:"$1", :"$2"}, :_}, [{:is_binary, :"$1"}, {:<, :"$2", window}], [true]}
    ])
  end

  defp schedule_cleanup, do: Process.send_after(self(), :cleanup, @window_ms)
end
