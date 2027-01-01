defmodule Library.TinyBookTest do
  use ExUnit.Case, async: true

  alias Library.TinyBook

  defp state(events) do
    Enum.reduce(events, nil, fn event, state -> TinyBook.apply(state, event) end)
  end

  test "the state is a fold of the events" do
    assert state([{:added, "Dune"}]) == :available
    assert state([{:added, "Dune"}, {:lent, "Ada"}]) == {:lent_to, "Ada"}
    assert state([{:added, "Dune"}, {:lent, "Ada"}, {:returned, "Ada"}]) == :available
  end

  test "a command gives an event or an error" do
    assert TinyBook.execute(:available, {:lend, "Ada"}) == {:lent, "Ada"}
    assert TinyBook.execute({:lent_to, "Ada"}, {:lend, "Ben"}) == {:error, :book_already_lent}
  end
end
