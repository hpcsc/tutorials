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

  test "a name has one process at a time, and the registry removes the key when it stops" do
    start_supervised!({Registry, keys: :unique, name: Names})
    name = {:via, Registry, {Names, "book-b1"}}
    start = fn -> Agent.start(fn -> Lending.Book.init() end, name: name) end

    assert {:ok, pid} = start.()
    assert start.() == {:error, {:already_started, pid}}

    assert Agent.stop(name) == :ok
    wait_until(fn -> Registry.lookup(Names, "book-b1") == [] end)
    assert {:noproc, _} = catch_exit(Agent.get(name, & &1))

    assert {:ok, new_pid} = start.()
    assert new_pid != pid
  end

  defp wait_until(check) do
    unless check.() do
      Process.sleep(5)
      wait_until(check)
    end
  end
end
