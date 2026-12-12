defmodule Exchange.Load do
  alias Exchange.{AuditLog, LimitServer, LimitTable, SlowStartUserLimit, UserLimit}

  @designs [:one_server, :slow_start, :user_process, :partitions, :table]

  def designs, do: @designs

  def run(design, callers, work_ms) when design in @designs do
    previous = Application.get_env(:exchange, :plan_read_ms)
    Application.put_env(:exchange, :plan_read_ms, work_ms)

    try do
      measure(design, users(callers))
    after
      restore(:plan_read_ms, previous)
      clean_up(design)
    end
  end

  defp restore(key, nil), do: Application.delete_env(:exchange, key)
  defp restore(key, value), do: Application.put_env(:exchange, key, value)

  defp users(count) do
    prefix = "load-#{System.unique_integer([:positive])}-"
    for index <- 1..count, do: prefix <> Integer.to_string(index)
  end

  defp measure(design, users) do
    watched = watched(design)
    parent = self()

    callers =
      for user <- users do
        spawn(fn ->
          receive do
            {:go, start} ->
              sent = now_us() - start
              outcome = call(design, user)
              send(parent, {:done, self(), sent, now_us() - start, outcome})
          end
        end)
      end

    sampler = start_sampler(watched)
    start = now_us()
    Enum.each(callers, &send(&1, {:go, start}))

    results =
      for pid <- callers do
        receive do
          {:done, ^pid, sent, replied, outcome} ->
            %{sent: sent, replied: replied, outcome: outcome}
        end
      end

    Enum.each(watched, &:sys.get_state(&1, :infinity))
    idle = now_us() - start
    samples = stop_sampler(sampler, start)

    %{design: design, callers: results, samples: samples, idle: idle, watched: length(watched)}
  end

  defp call(design, user) do
    check(design, user)
    :ok
  catch
    :exit, {:timeout, _call} -> :timeout
  end

  defp check(:one_server, user), do: LimitServer.check(user)
  defp check(:slow_start, user), do: SlowStartUserLimit.check(user)
  defp check(:user_process, user), do: UserLimit.check(user)
  defp check(:partitions, user), do: LimitServer.check(partition(user), user)
  defp check(:table, user), do: LimitTable.check(user)

  def partition(user), do: {:via, PartitionSupervisor, {Exchange.LimitPartitions, user}}

  defp watched(:one_server), do: [Process.whereis(LimitServer)]
  defp watched(:slow_start), do: [Process.whereis(Exchange.UserSupervisor)]
  defp watched(:user_process), do: [Process.whereis(Exchange.UserSupervisor)]
  defp watched(:table), do: []

  defp watched(:partitions) do
    Exchange.LimitPartitions
    |> PartitionSupervisor.which_children()
    |> Enum.sort()
    |> Enum.map(fn {_partition, pid, _type, _modules} -> pid end)
  end

  defp clean_up(design) when design in [:slow_start, :user_process] do
    for {_id, pid, _type, _modules} <- DynamicSupervisor.which_children(Exchange.UserSupervisor) do
      DynamicSupervisor.terminate_child(Exchange.UserSupervisor, pid)
    end

    :ok
  end

  defp clean_up(_design), do: :ok

  def write_entries(mode, messages, producers) when mode in [:cast, :call] do
    {:ok, log} = AuditLog.start_link(write_ms: 1)
    sampler = start_sampler([log])
    parent = self()
    start = now_us()

    for producer <- 1..producers do
      spawn_link(fn ->
        for entry <- 1..div(messages, producers), do: add(mode, log, {producer, entry})
        send(parent, {:sent, producer})
      end)
    end

    for producer <- 1..producers, do: receive(do: ({:sent, ^producer} -> :ok))
    sent = now_us() - start
    ^messages = AuditLog.count(log)
    written = now_us() - start
    samples = stop_sampler(sampler, start)
    GenServer.stop(log)

    %{mode: mode, producers: producers, sent: sent, written: written, samples: samples}
  end

  defp add(:cast, log, entry), do: AuditLog.add(log, entry)
  defp add(:call, log, entry), do: AuditLog.add_and_wait(log, entry)

  defp start_sampler(pids) do
    parent = self()
    spawn_link(fn -> sample(pids, parent, []) end)
  end

  defp sample(pids, parent, samples) do
    receive do
      {:stop, ^parent} -> send(parent, {:samples, self(), Enum.reverse(samples)})
    after
      1 ->
        lengths = Enum.map(pids, &queue_length/1)
        sample(pids, parent, [{now_us(), lengths} | samples])
    end
  end

  defp stop_sampler(sampler, start) do
    send(sampler, {:stop, self()})

    receive do
      {:samples, ^sampler, samples} ->
        for {time, lengths} <- samples, time >= start, do: {time - start, lengths}
    end
  end

  defp queue_length(pid) do
    case Process.info(pid, :message_queue_len) do
      {:message_queue_len, length} -> length
      nil -> 0
    end
  end

  defp now_us, do: System.monotonic_time(:microsecond)
end
