defmodule Toolkit.AggregateTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureIO

  test "use Toolkit.Aggregate gives the module an init/0 that builds its struct" do
    assert Lending.Book.init() == %Lending.Book{}
  end

  test "a struct literal in the generated init/0 needs defstruct before use" do
    assert compile_book("%__MODULE__{}", use: :after_defstruct) == "%Sample.Book{book_id: nil}"

    assert compile_book("struct(__MODULE__)", use: :after_defstruct) ==
             "%Sample.Book{book_id: nil}"

    assert compile_book("struct(__MODULE__)", use: :before_defstruct) ==
             "%Sample.Book{book_id: nil}"

    assert compile_book("%__MODULE__{}", use: :before_defstruct) =~
             "Sample.Book.__struct__/1 is undefined, cannot expand struct Sample.Book."
  end

  defp compile_book(init, use: place) do
    lines = ["use Sample.Aggregate", "defstruct [:book_id]"]
    body = if place == :before_defstruct, do: lines, else: Enum.reverse(lines)

    code = """
    defmodule Sample.Aggregate do
      defmacro __using__(_opts) do
        quote do
          def init, do: #{init}
        end
      end
    end

    defmodule Sample.Book do
      #{Enum.join(body, "\n")}
    end

    inspect(Sample.Book.init())
    """

    capture_io(:stderr, fn ->
      result =
        try do
          code |> Code.eval_string() |> elem(0)
        rescue
          CompileError -> :failed
        end

      send(self(), result)
    end)
    |> then(fn errors ->
      receive do
        :failed -> errors
        result -> result
      end
    end)
  after
    for module <- [Sample.Aggregate, Sample.Book] do
      :code.purge(module)
      :code.delete(module)
    end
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
