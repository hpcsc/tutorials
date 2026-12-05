defmodule Lending.RegistryTest do
  use ExUnit.Case, async: true

  test "a via tuple finds the process through its name in the registry" do
    start_supervised!({Registry, keys: :unique, name: Lending.Registry})
    name = {:via, Registry, {Lending.Registry, "book-b1"}}

    pid =
      start_supervised!(%{
        id: :book,
        start: {Agent, :start_link, [fn -> Lending.Book.init() end, [name: name]]}
      })

    assert Agent.get(name, & &1) == %Lending.Book{}
    assert Registry.lookup(Lending.Registry, "book-b1") == [{pid, nil}]
  end
end
