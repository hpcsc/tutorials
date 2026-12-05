defmodule Library.Lending.MemberRegistered do
  @derive Jason.Encoder
  defstruct [:member_id, :name]
end
