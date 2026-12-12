Code.require_file("live_node.exs", __DIR__)

defmodule WidgetData do
  @seconds 30
  @every 10
  @missing_rates "rates/current.csv"

  @problems [
    %{
      id: "late",
      title: "Emails arrive late",
      symptom: "Customers get the email for a parcel minutes after the parcel ships.",
      focus: "Depot.Mailer",
      steps: [
        %{
          title: "Sort the processes by the length of the mailbox",
          input: ":recon.proc_count(:message_queue_len, 3)",
          found:
            "Depot.Mailer has a long queue of messages. The next two processes have empty mailboxes.",
          cost: "Safe. recon reads one field of each process and keeps only the top 3."
        },
        %{
          title: "Read the Mailer without a stop",
          input:
            "Depot.Mailer |> Process.whereis() |> Process.info([:message_queue_len, :status, :current_stacktrace])",
          found:
            "The Mailer waits in Process.sleep/1, inside Depot.MailServer.send_email/2. It handles one email at a time.",
          cost:
            "Safe. The BEAM reads the process. The messages stay in the mailbox, and :message_queue_len reads only their number."
        },
        %{
          title: "Ask the Mailer for its state",
          input: ":sys.get_state(Depot.Mailer)",
          found:
            "The request waits behind all messages in the mailbox. After 5 seconds, the shell stops the wait. The Mailer continues to work.",
          cost:
            "Your shell waits up to 5 seconds. The request stays in the mailbox of the Mailer until the Mailer reaches it."
        },
        %{
          title: "Trace 4 calls of send_email/2",
          input: ":recon_trace.calls({Depot.MailServer, :send_email, :return_trace}, 4)",
          found:
            "Each email takes 20 ms, so the Mailer sends 50 emails each second. The traffic asks for 100 emails each second.",
          cost: "Safe. recon_trace stops the trace after 4 trace messages."
        }
      ]
    },
    %{
      id: "memory",
      title: "The memory grows",
      symptom:
        "The memory of the node grows by a few megabytes each minute, with a steady traffic.",
      focus: "Depot.Quotes",
      steps: [
        %{
          title: "Sort the processes by memory",
          input: ":recon.proc_count(:memory, 3)",
          found:
            "Depot.Quotes uses the most memory. Depot.Mailer is second, because its mailbox holds the messages.",
          cost: "Safe. recon reads one field of each process and keeps only the top 3."
        },
        %{
          title: "Count the entries of the cache",
          input: ":sys.get_state(Depot.Quotes) |> map_size()",
          found:
            "The cache has about one entry for each request since the start: 100 each second.",
          cost:
            ":sys.get_state/1 copies the whole state into the shell process. Here, the state is a map with thousands of entries."
        },
        %{
          title: "Read two keys of the cache",
          input: ":sys.get_state(Depot.Quotes) |> Map.keys() |> Enum.take(2)",
          found:
            "Each key holds the time of the request in :at. No two requests have the same key, so no lookup finds an entry.",
          cost: "The same copy of the state as the last step."
        }
      ]
    },
    %{
      id: "cpu",
      title: "The CPU is busy",
      symptom:
        "The operating system shows the node at about 100% of one core, with only 100 parcels each second.",
      focus: "Depot.RateTable",
      steps: [
        %{
          title: "Find the processes that work the most now",
          input: ":recon.proc_window(:reductions, 3, 1000)",
          found:
            "Depot.RateTable did the most reductions in the last second. :file_server_2 is second, because it reads the files for Depot.RateTable.",
          cost: "Safe. recon reads the reductions of each process two times, 1 second apart."
        },
        %{
          title: "Read the stack of the RateTable",
          input: "Depot.RateTable |> Process.whereis() |> Process.info(:current_stacktrace)",
          found:
            "Depot.RateTable waits for :file_server_2, in a call from line 21 of rate_table.ex: the File.read/1 of the rates file.",
          cost: "Safe. The BEAM reads the stack of the process."
        },
        %{
          title: "Read the state of the RateTable",
          input: ":sys.get_state(Depot.RateTable)",
          found: "The process failed to load the rates millions of times, and loaded_at is nil.",
          cost: "Safe here. The state is small, and the process handles each message fast."
        },
        %{
          title: "Check the file",
          input: ~s|File.exists?("#{@missing_rates}")|,
          found:
            "The file does not exist. After each failure, Depot.RateTable sends :refresh to itself at once, with no delay.",
          cost:
            "Safe. The shell runs on the node, so the path is relative to the directory of the node."
        }
      ]
    }
  ]

  @extra [
    ":erlang.memory() |> Keyword.take([:total, :processes, :binary, :code, :ets])",
    ":erlang.statistics(:total_run_queue_lengths)",
    "(for pid <- Process.list(), {:memory, bytes} <- [Process.info(pid, :memory)], do: {bytes, pid}) |> Enum.sort(:desc) |> Enum.take(3)",
    ":scheduler.utilization(1) |> Enum.take(4)",
    "Supervisor.which_children(Depot.Supervisor)",
    "Registry.count(Depot.Parcels)",
    ":sys.get_status(Depot.Quotes)",
    ":recon.proc_count(:reductions, 3)"
  ]

  @traced [
    {"Depot.RateTable.handle_info/2", {Depot.RateTable, :handle_info, 2}},
    {"Depot.Quotes.handle_call/3", {Depot.Quotes, :handle_call, 3}},
    {"Depot.MailServer.send_email/2", {Depot.MailServer, :send_email, 2}}
  ]

  @queues [100, 300]

  @table_order ~w(Depot.Supervisor Depot.Parcels Depot.ParcelSupervisor Depot.Parcel Depot.RateTable Depot.Quotes Depot.Mailer Depot.Traffic :code_server :file_server_2 :application_controller)

  @remote_inputs ["node()", "System.pid()", "self()", "node(Process.group_leader())"]

  def build do
    LiveNode.start_origin("tools")

    [desk, mailbox, remote] =
      [&desk_run/0, &mailbox_run/0, &remote_run/0]
      |> Enum.map(&Task.async/1)
      |> Task.await_many(180_000)

    %{
      desk: desk.desk,
      sort: desk.sort,
      extra: desk.extra,
      trace: desk.trace,
      mailbox: mailbox.mailbox,
      remote: remote.remote,
      facts: Map.merge(desk.facts, Map.merge(mailbox.facts, remote.facts))
    }
  end

  def transcripts(data) do
    steps = for problem <- data.desk.problems, step <- problem.steps, do: step.transcript
    steps ++ Enum.map(data.extra, & &1.transcript)
  end

  defp desk_run do
    {peer, node} = LiveNode.start(:depot, rates_path: @missing_rates, traffic_every: @every)
    Process.sleep(:timer.seconds(@seconds))

    rows = LiveNode.run(node, snapshot_code()) |> value()
    sort = sort(rows)

    problems =
      for problem <- @problems do
        steps =
          for step <- problem.steps do
            wait = if String.starts_with?(step.input, ":recon_trace"), do: 300, else: 0
            run = LiveNode.run(node, step.input, wait)
            step |> Map.put(:transcript, LiveNode.transcript(run)) |> Map.put(:run, run)
          end

        %{problem | steps: steps}
      end

    extra =
      for input <- @extra do
        run = LiveNode.run(node, input)
        %{input: input, transcript: LiveNode.transcript(run)}
      end

    rates =
      for {label, mfa} <- @traced, do: %{function: label, per_second: count_calls(node, mfa)}

    dbg = dbg_backlog(node)
    recon = LiveNode.run(node, ":recon_trace.calls({Depot.RateTable, :handle_info, 2}, 10)", 300)
    LiveNode.stop(peer)

    shown =
      rows
      |> Enum.filter(& &1.shown)
      |> Enum.sort_by(&Enum.find_index(@table_order, fn name -> name == &1.name end))

    desk = %{
      seconds: @seconds,
      every: @every,
      table: Enum.map(shown, &Map.delete(&1, :shown)),
      problems: Enum.map(problems, &strip_runs/1)
    }

    trace = %{
      rates: rates,
      dbg: dbg,
      recon: %{limit: 10, printed: count_lines(recon.printed, "handle_info(")}
    }

    %{
      desk: desk,
      sort: sort,
      extra: extra,
      trace: trace,
      facts: desk_facts(problems, rows, sort, rates, dbg, recon)
    }
  end

  defp strip_runs(problem) do
    %{problem | steps: Enum.map(problem.steps, &Map.delete(&1, :run))}
  end

  defp value(%{result: {:value, value, _text}}), do: value

  defp snapshot_code do
    """
    before = Map.new(Process.list(), fn pid -> {pid, elem(Process.info(pid, :reductions) || {:reductions, 0}, 1)} end)
    Process.sleep(1000)

    rows =
      for pid <- Process.list(),
          info = Process.info(pid, [:registered_name, :memory, :reductions, :message_queue_len, :dictionary]),
          info != nil do
        initial = info[:dictionary][:"$initial_call"]

        name =
          case {info[:registered_name], initial} do
            {[], {Depot.Parcel, :init, 1}} -> "Depot.Parcel"
            {[], _} -> inspect(pid)
            {name, _} -> inspect(name)
          end

        %{
          name: name,
          memory: info[:memory],
          reductions: info[:reductions] - Map.get(before, pid, 0),
          queue: info[:message_queue_len]
        }
      end

    {parcels, others} = Enum.split_with(rows, &(&1.name == "Depot.Parcel"))

    parcel_row = %{
      name: "Depot.Parcel",
      count: length(parcels),
      memory: parcels |> Enum.map(& &1.memory) |> Enum.sum(),
      reductions: parcels |> Enum.map(& &1.reductions) |> Enum.sum(),
      queue: parcels |> Enum.map(& &1.queue) |> Enum.sum()
    }

    shown = ~w(Depot.Supervisor Depot.Parcels Depot.ParcelSupervisor Depot.RateTable Depot.Quotes Depot.Mailer Depot.Traffic :code_server :file_server_2 :application_controller)

    for row <- [parcel_row | others] do
      row |> Map.put_new(:count, 1) |> Map.put(:shown, row.name in shown or row.name == "Depot.Parcel")
    end
    """
  end

  defp sort(rows) do
    keys = [memory: :memory, reductions: :reductions, queue: :queue]

    for {label, key} <- keys, into: %{} do
      top =
        rows
        |> Enum.reject(&(&1.name == "Depot.Parcel"))
        |> Enum.sort_by(&Map.fetch!(&1, key), :desc)
        |> Enum.take(8)
        |> Enum.map(&Map.delete(&1, :shown))

      {label, top}
    end
  end

  defp count_calls(node, {module, function, arity}) do
    code = """
    parent = self()

    counter =
      spawn(fn ->
        loop = fn loop, count ->
          receive do
            {:get, from} -> send(from, {:count, count})
            _trace -> loop.(loop, count + 1)
          end
        end

        loop.(loop, 0)
      end)

    session = :trace.session_create(:count, counter, [])
    :trace.function(session, {#{inspect(module)}, #{inspect(function)}, #{arity}}, true, [:local])
    :trace.process(session, :all, true, [:call, :arity])
    Process.sleep(1000)
    :trace.session_destroy(session)
    send(counter, {:get, parent})

    receive do
      {:count, count} -> count
    end
    """

    LiveNode.run(node, code) |> value()
  end

  defp dbg_backlog(node) do
    {:ok, terminal} = StringIO.open("")
    device = terminal |> :erlang.term_to_binary() |> Base.encode64()

    code = """
    terminal = "#{device}" |> Base.decode64!() |> :erlang.binary_to_term()
    {:ok, tracer} = :dbg.tracer(:process, {&:dbg.dhandler/2, terminal})
    :dbg.p(Process.whereis(Depot.RateTable), [:c])
    :dbg.tp(Depot.RateTable, :handle_info, 2, [])
    Process.sleep(1000)
    {:message_queue_len, waiting} = Process.info(tracer, :message_queue_len)
    {:memory, memory} = Process.info(tracer, :memory)
    :dbg.stop()
    %{waiting: waiting, memory: memory}
    """

    result = LiveNode.run(node, code) |> value()
    {_input, printed} = StringIO.contents(terminal)
    StringIO.close(terminal)
    Map.put(result, :printed, count_lines(printed, "handle_info("))
  end

  defp count_lines(text, pattern) do
    text |> String.split("\n") |> Enum.count(&String.contains?(&1, pattern))
  end

  defp mailbox_run do
    {peer, node} = LiveNode.start(:depot_quiet, rates_path: "test/rates.csv", traffic_every: nil)

    runs =
      for queue <- @queues do
        code = """
        pid = Process.whereis(Depot.Mailer)
        for number <- 1..#{queue}, do: Depot.Mailer.notify("P\#{number}", 1125)
        {info_time, {:message_queue_len, length}} = :timer.tc(fn -> Process.info(pid, :message_queue_len) end)

        {time, result} =
          :timer.tc(fn ->
            try do
              {:ok, :sys.get_state(Depot.Mailer)}
            catch
              :exit, reason -> {:exit, reason}
            end
          end)

        Process.sleep(2_000)
        %{requested: #{queue}, queue: length, info_us: info_time, get_state_ms: div(time, 1000), result: result}
        """

        LiveNode.run(node, code) |> value()
      end

    LiveNode.stop(peer)

    shown =
      for run <- runs do
        outcome =
          case run.result do
            {:ok, sent} -> %{kind: "ok", text: "returned #{sent}"}
            {:exit, reason} -> %{kind: "exit", text: Exception.format_exit(reason)}
          end

        run |> Map.delete(:result) |> Map.put(:outcome, outcome)
      end

    facts = %{
      mailbox:
        for run <- runs do
          %{
            queue: run.requested,
            outcome: elem(run.result, 0),
            waited_for_each_message: run.get_state_ms >= (run.requested - 1) * 20,
            stopped_at_timeout: run.get_state_ms in 5000..5200,
            info_under_a_millisecond: run.info_us < 1000
          }
        end
    }

    %{mailbox: %{reply_ms: 20, timeout_ms: 5000, runs: shown}, facts: facts}
  end

  defp remote_run do
    {_peer, node} = LiveNode.start(:depot_remsh, rates_path: "test/rates.csv", traffic_every: nil)
    os_pid = :erpc.call(node, System, :pid, [])
    input = Enum.map_join(@remote_inputs, "", &(&1 <> "\n"))
    output = LiveNode.remote_shell(node, input)
    stopped = LiveNode.stopped?(node)

    lines =
      output
      |> String.split("\n")
      |> Enum.map(&String.trim_trailing/1)
      |> Enum.filter(&String.starts_with?(&1, "iex("))
      |> Enum.map(&String.replace(&1, ~r/^iex\([^)]*\)\d+> ?/, ""))
      |> Enum.reject(&(&1 == ""))

    pairs =
      Enum.zip(@remote_inputs, lines)
      |> Enum.map(fn {input, out} -> %{input: input, output: out} end)

    eof =
      output
      |> String.split("\n")
      |> Enum.find("", &String.contains?(&1, "EOF"))
      |> String.replace(~r/^iex\([^)]*\)\d+> ?/, "")

    facts = %{
      remote: %{
        node: Enum.at(lines, 0) == inspect(node),
        same_os_process: Enum.at(lines, 1) == inspect(os_pid),
        local_pid: String.starts_with?(Enum.at(lines, 2, ""), "#PID<0."),
        group_leader: Enum.at(lines, 3) == inspect(:"ops@127.0.0.1"),
        stopped_after_eof: stopped
      }
    }

    remote = %{
      origin: "ops@127.0.0.1",
      target: Atom.to_string(node),
      command: "iex --name ops@127.0.0.1 --cookie COOKIE --remsh #{node}",
      lines: pairs,
      eof: eof,
      stopped: stopped
    }

    %{remote: remote, facts: facts}
  end

  defp desk_facts(problems, rows, sort, rates, dbg, recon) do
    runs = for problem <- problems, step <- problem.steps, into: %{}, do: {step.input, step.run}

    [queue_step, info_step, state_step, trace_step] =
      Enum.map(Enum.at(problems, 0).steps, &runs[&1.input])

    [memory_step, size_step, keys_step] = Enum.map(Enum.at(problems, 1).steps, &runs[&1.input])

    [window_step, stack_step, rates_step, file_step] =
      Enum.map(Enum.at(problems, 2).steps, &runs[&1.input])

    %{
      desk: %{
        queue_top: queue_step |> value() |> top_name(),
        mailer_stack:
          info_step
          |> value()
          |> Keyword.fetch!(:current_stacktrace)
          |> Enum.take(3)
          |> Enum.map(&mfa/1),
        mailer_status: info_step |> value() |> Keyword.fetch!(:status),
        get_state:
          elem(state_step.result, 0) == :error and state_step.result |> elem(2) =~ "time out",
        trace_calls: count_lines(trace_step.printed, "send_email("),
        trace_returns: count_lines(trace_step.printed, "--> ok"),
        trace_limit: trace_step.printed =~ "rate limit tripped",
        email_times_measured: length(email_times(trace_step.printed)),
        email_time_at_least_20_ms: email_times(trace_step.printed) |> Enum.all?(&(&1 >= 20_000)),
        memory_top: memory_step |> value() |> top_name(),
        cache_size_between_3000_and_4500: (size_step |> value()) in 3_000..4_500,
        keys_differ_only_in_at:
          keys_step |> value() |> Enum.map(&Map.delete(&1, :at)) |> Enum.uniq() |> length() == 2,
        window_top: window_step |> value() |> Enum.take(2) |> Enum.map(&top_name([&1])),
        rates_stack:
          stack_step
          |> value()
          |> elem(1)
          |> Enum.map(&mfa/1)
          |> Enum.filter(&(&1 in ["Depot.RateTable.handle_info/2", ":file.call/2"])),
        rates_state:
          rates_step
          |> value()
          |> then(&%{loaded_at: &1.loaded_at, failures_over_100_000: &1.failures > 100_000}),
        file_exists: value(file_step),
        parcels_alive: Enum.find(rows, &(&1.name == "Depot.Parcel")).count in 150..250,
        sort_tops: Map.new(sort, fn {key, top} -> {key, hd(top).name} end),
        busy_function_over_10_000_per_second: hd(rates).per_second > 10_000,
        quotes_calls_about_100: Enum.at(rates, 1).per_second in 80..120,
        emails_about_50: Enum.at(rates, 2).per_second in 40..55,
        dbg_printed_over_10_000: dbg.printed > 10_000,
        recon_printed: count_lines(recon.printed, "handle_info(")
      }
    }
  end

  defp top_name([{_pid, _value, [name | _rest]} | _others]) when is_atom(name), do: inspect(name)

  defp mfa({module, function, arity, _location}), do: "#{inspect(module)}.#{function}/#{arity}"

  defp email_times(printed) do
    stamps =
      ~r/^(\d+):(\d+):(\d+)\.(\d{6}) /m
      |> Regex.scan(printed, capture: :all_but_first)
      |> Enum.map(fn [h, m, s, us] ->
        ((String.to_integer(h) * 60 + String.to_integer(m)) * 60 + String.to_integer(s)) *
          1_000_000 + String.to_integer(us)
      end)

    stamps |> Enum.chunk_every(2) |> Enum.map(fn [call, return] -> return - call end)
  end
end
