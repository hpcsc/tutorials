defmodule Toolkit.AggregateTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureIO

  test "use Toolkit.Aggregate gives the module an init/0 that builds its struct" do
    assert Lending.Book.init() == %Lending.Book{}
  end

  test "a module without apply/2 compiles with a warning" do
    code = """
    defmodule Half.Book do
      use Toolkit.Aggregate

      defstruct [:book_id]

      @impl Toolkit.Aggregate
      def execute(_state, _command), do: []
    end
    """

    warning = capture_io(:stderr, fn -> Code.compile_string(code) end)

    assert warning =~
             "function apply/2 required by behaviour Toolkit.Aggregate is not implemented"
  end
end
