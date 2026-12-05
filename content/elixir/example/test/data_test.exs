defmodule DataTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureIO

  defp warnings(source) do
    {_result, diagnostics} = Code.with_diagnostics(fn -> Code.compile_string(source) end)
    Enum.map(diagnostics, & &1.message)
  end

  describe "structs" do
    test "a struct has defaults and is a map" do
      user = %User{email: "ann@example.com"}

      assert user.name == "Anonymous"
      assert is_map(user)
      assert user.__struct__ == User
    end

    test "an update returns a new struct and leaves the old one" do
      user = %User{email: "ann@example.com"}
      admin = User.promote(user)

      assert {user.role, admin.role} == {:member, :admin}
    end

    test "an unknown key does not compile" do
      error = assert_raise KeyError, fn -> Code.eval_string(~s(%User{emial: "x"})) end

      assert Exception.message(error) =~ "key :emial not found"
    end

    test "a missing enforced key raises" do
      error = assert_raise ArgumentError, fn -> Code.eval_string("%User{}") end

      assert Exception.message(error) =~
               "the following keys must also be given when building struct User: [:email]"
    end

    test "the compiler checks the keys of an update when the pattern gives the type" do
      [message] =
        warnings("""
        defmodule TypoUser do
          def promote(%User{} = user), do: %{user | rol: :admin}
        end
        """)

      assert message =~ "expected a map with key :rol in map update syntax"
    end
  end

  describe "protocols" do
    test "Elixir selects the implementation from the type of the data" do
      assert Enum.map([%Circle{radius: 1}, %Square{side: 2}], &Shape.area/1) == [3.14, 4]
    end

    test "a type without an implementation raises when the program runs" do
      assert_raise Protocol.UndefinedError, fn -> Shape.area(Enum.random([%{side: 2}])) end
    end

    test "Mix consolidates the protocol" do
      assert Protocol.consolidated?(Shape)
    end
  end

  describe "behaviours" do
    test "the caller gives the module as a value" do
      output =
        capture_io(fn ->
          assert Alerts.send_alert(EmailNotifier, %User{email: "ann@example.com"}) == :ok
        end)

      assert output == "Email to ann@example.com: Your plan changed.\n"
    end
  end

  describe "types" do
    test "the compiler finds a type error with no annotations" do
      [message] =
        warnings("""
        defmodule Labels do
          def label(count) when is_integer(count), do: String.upcase(count)
        end
        """)

      assert message =~ "incompatible types given to String.upcase/1"
    end

    test "the compiler finds a call that no clause accepts" do
      [message] =
        warnings("""
        defmodule Hexagons do
          def area, do: Geometry.area({:hexagon, 1})
        end
        """)

      assert message =~ "incompatible types given to Geometry.area/1"
    end

    test "the compiler warns about < on structs when it knows the type" do
      [message] =
        warnings("""
        defmodule Dates do
          def earlier?(%Date{} = a, %Date{} = b), do: a < b
        end
        """)

      assert message =~ "comparison with structs found"
    end
  end
end
