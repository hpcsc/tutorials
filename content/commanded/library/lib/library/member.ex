defmodule Library.Member do
  alias Library.{EndLoan, LoanEnded, LoanRecorded, LoanRefused, Member}
  alias Library.{MemberRegistered, RecordLoan, RegisterMember}

  @loan_limit 3

  defstruct [:member_id, :name, loan_ids: []]

  def execute(%Member{member_id: nil}, %RegisterMember{} = command) do
    %MemberRegistered{member_id: command.member_id, name: command.name}
  end

  def execute(%Member{}, %RegisterMember{}), do: {:error, :member_already_registered}

  def execute(%Member{member_id: nil}, %RecordLoan{} = command) do
    %LoanRefused{member_id: command.member_id, loan_id: command.loan_id, reason: "not_registered"}
  end

  def execute(%Member{} = member, %RecordLoan{} = command) do
    cond do
      command.loan_id in member.loan_ids ->
        []

      length(member.loan_ids) >= @loan_limit ->
        %LoanRefused{member_id: member.member_id, loan_id: command.loan_id, reason: "loan_limit"}

      true ->
        %LoanRecorded{member_id: member.member_id, loan_id: command.loan_id}
    end
  end

  def execute(%Member{} = member, %EndLoan{} = command) do
    if command.loan_id in member.loan_ids do
      %LoanEnded{member_id: member.member_id, loan_id: command.loan_id}
    else
      []
    end
  end

  def apply(%Member{} = member, %MemberRegistered{} = event) do
    %{member | member_id: event.member_id, name: event.name}
  end

  def apply(%Member{} = member, %LoanRecorded{} = event) do
    %{member | loan_ids: [event.loan_id | member.loan_ids]}
  end

  def apply(%Member{} = member, %LoanRefused{}), do: member

  def apply(%Member{} = member, %LoanEnded{} = event) do
    %{member | loan_ids: List.delete(member.loan_ids, event.loan_id)}
  end
end
