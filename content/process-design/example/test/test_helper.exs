ExUnit.start()

defmodule Wait do
  def until(fun, attempts \\ 200) do
    case fun.() do
      result when result in [nil, false] and attempts > 0 ->
        Process.sleep(5)
        until(fun, attempts - 1)

      result ->
        result
    end
  end

  def milliseconds(fun) do
    {microseconds, result} = :timer.tc(fun)
    {microseconds / 1_000, result}
  end
end
