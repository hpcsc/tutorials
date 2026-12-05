defmodule Lending.Limits do
  @moduledoc "The loan limits of the library."

  Module.register_attribute(__MODULE__, :policy_version, persist: true)
  @policy_version 2

  @max_loans 3
  def member_max_loans, do: @max_loans

  @max_loans 5
  def staff_max_loans, do: @max_loans
end
