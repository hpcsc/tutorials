defmodule LiveNode do
  @host ~c"127.0.0.1"

  @runner """
  {:ok, io} = StringIO.open("")
  Process.group_leader(self(), io)

  result =
    try do
      {value, _binding} = Code.eval_string(input, [], file: "iex")
      {:value, value, inspect(value, pretty: true, width: 80)}
    catch
      kind, reason -> {:error, kind, Exception.format_banner(kind, reason, __STACKTRACE__)}
    end

  Process.sleep(wait)
  {_input, printed} = StringIO.contents(io)
  {result, printed}
  """

  def start_origin(name) do
    unless Node.alive?() do
      {_output, 0} = System.cmd("epmd", ["-daemon"])
      {:ok, _pid} = Node.start(:"#{name}@127.0.0.1", :longnames)
    end

    :ok
  end

  def start(name, env) do
    {:ok, peer, node} =
      :peer.start(%{name: name, host: @host, longnames: true, wait_boot: 30_000})

    :ok = :erpc.call(node, :code, :add_pathsa, [:code.get_path()])
    :ok = :erpc.call(node, Application, :load, [:depot])

    for {key, value} <- env do
      :ok = :erpc.call(node, Application, :put_env, [:depot, key, value])
    end

    {:ok, _apps} = :erpc.call(node, Application, :ensure_all_started, [:depot])
    {peer, node}
  end

  def stop(peer), do: :peer.stop(peer)

  def run(node, input, wait \\ 0) do
    {result, printed} =
      :erpc.call(node, Code, :eval_string, [@runner, [input: input, wait: wait]]) |> elem(0)

    %{input: input, printed: printed, result: result}
  end

  def transcript(%{input: input, printed: printed, result: result}) do
    shown =
      case result do
        {:value, _value, text} -> text
        {:error, _kind, banner} -> banner
      end

    Enum.join(Enum.reject([input, shown, String.trim(printed)], &(&1 == "")), "\n")
  end

  def remote_shell(node, input, shell \\ :iex, origin \\ "ops") do
    cookie = Atom.to_string(Node.get_cookie())

    command =
      case shell do
        :iex -> "iex --name #{origin}@127.0.0.1 --cookie #{cookie} --remsh #{node}"
        :erl -> "erl -name #{origin}@127.0.0.1 -setcookie #{cookie} -remsh #{node}"
      end

    script = "printf '%s' \"$INPUT\" | " <> command

    {output, _status} =
      System.cmd("sh", ["-c", script], env: [{"INPUT", input}], stderr_to_stdout: true)

    output
  end

  def stopped?(node, attempts \\ 50) do
    case Node.ping(node) do
      :pang ->
        true

      :pong when attempts > 0 ->
        Process.sleep(100)
        stopped?(node, attempts - 1)

      :pong ->
        false
    end
  end
end
