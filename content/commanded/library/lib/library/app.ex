defmodule Library.App do
  use Commanded.Application, otp_app: :library

  router Library.Router
end
