defmodule Lending.ManualRouter do
  alias Lending.{Book, LendBook, ReturnBook}

  def dispatch(%LendBook{} = command, state), do: Book.execute(state, command)

  def dispatch(%ReturnBook{} = command, state), do: Book.execute(state, command)

  def dispatch(_command, _state), do: {:error, :unregistered_command}
end
