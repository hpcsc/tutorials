defmodule PartitionsTest do
  use ExUnit.Case, async: false

  defp partition_pid(name, index) do
    name
    |> PartitionSupervisor.which_children()
    |> Enum.find_value(fn {id, pid, _type, _modules} -> if id == index, do: pid end)
  end

  describe "route" do
    test "a string key goes to the partition of :erlang.phash2/2" do
      for user <- ["ann", "bea", "cy", "dan", "eve"] do
        via = {:via, PartitionSupervisor, {Exchange.LimitPartitions, user}}

        assert GenServer.whereis(via) ==
                 partition_pid(Exchange.LimitPartitions, :erlang.phash2(user, 8))
      end
    end

    test "an integer key goes to the partition of rem(abs(key), partitions)" do
      via = {:via, PartitionSupervisor, {Exchange.LimitPartitions, -13}}

      assert GenServer.whereis(via) == partition_pid(Exchange.LimitPartitions, 5)
    end
  end

  describe "start" do
    test "without the partitions option, the number of partitions is the number of schedulers" do
      name = :"partitions_#{System.unique_integer([:positive])}"
      start_supervised!({PartitionSupervisor, child_spec: {Agent, fn -> 0 end}, name: name})

      assert PartitionSupervisor.partitions(name) == System.schedulers_online()
    end

    test "a PartitionSupervisor can split a DynamicSupervisor" do
      name = :"dynamic_#{System.unique_integer([:positive])}"

      start_supervised!(
        {PartitionSupervisor, child_spec: DynamicSupervisor, name: name, partitions: 4}
      )

      assert {:ok, pid} =
               DynamicSupervisor.start_child(
                 {:via, PartitionSupervisor, {name, "ann"}},
                 {Agent, fn -> 0 end}
               )

      assert Agent.get(pid, & &1) == 0
    end
  end
end
