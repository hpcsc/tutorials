defmodule Shop.QueryLog do
  def capture(fun) do
    ref = make_ref()
    handler_id = {__MODULE__, ref}

    :telemetry.attach(
      handler_id,
      [:shop, :repo, :query],
      &__MODULE__.handle_event/4,
      {self(), ref}
    )

    try do
      result = fun.()
      {result, collect(ref, [])}
    after
      :telemetry.detach(handler_id)
    end
  end

  def handle_event(_event, _measurements, metadata, {caller, ref}) do
    if self() == caller, do: send(caller, {ref, metadata.query})
  end

  defp collect(ref, queries) do
    receive do
      {^ref, query} -> collect(ref, [query | queries])
    after
      0 -> Enum.reverse(queries)
    end
  end
end
