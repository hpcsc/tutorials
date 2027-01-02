---
title: "Functional Thinking in Elixir and Phoenix"
linkTitle: Functional Thinking
deck: "How the functional core reshapes web application design, compared to Ruby on Rails"
topics: [Elixir, Phoenix, Ruby, Rails, Functional programming]
accent: purple
series: [Elixir from another language]
weight: 6
---
# Functional Thinking in Elixir and Phoenix: How the Functional Core Reshapes Web Application Design, Compared to Ruby on Rails

A web application takes data in, changes it and sends data out. In functional programming, you write this work as functions that take data and return new data. Only a few functions write to the database or send an email, and you can see each of these calls in the code. The language Elixir and its web framework Phoenix are made for this way of thinking.

This tutorial starts with one sign-up form and two small functions. Then it shows what the same idea does to the other parts of a web application: changes to data, validation, requests, errors, and the folders of a project. It compares each part with Ruby on Rails, which solves the same problems with objects. You do not need to know functional programming, Ruby or Rails.

<!--more-->

To follow the text, you must be able to read simple Elixir code: functions, maps, and tuples such as `{:ok, value}`. The [Elixir tutorial](../elixir/index.md) explains them. The Ruby blocks are comparisons, and the text says what each one does. The links to other tutorials give more detail, but you can skip them.

The text does not cover recursion, LiveView (pages that change without a reload), or the steps to build a Phoenix application. The [Phoenix tutorial](../phoenix/index.md) shows these steps.

The code runs with Elixir 1.20.4, Erlang/OTP 29, Phoenix 1.8.17 and Ecto 3.15.0. The Ruby code runs with Ruby 3.4 and Rails 8.1.

## Contents

1. [What Functional Thinking Is](#1-what-functional-thinking-is)
2. [Data Does Not Change](#2-data-does-not-change)
3. [Data and Functions Are Separate](#3-data-and-functions-are-separate)
4. [A Pipeline Shows the Steps](#4-a-pipeline-shows-the-steps)
5. [Patterns Select the Code](#5-patterns-select-the-code)
6. [Validation Returns Data](#6-validation-returns-data)
7. [A Web Request Is Data](#7-a-web-request-is-data)
8. [Expected Errors Are Values, and Other Errors Stop a Process](#8-expected-errors-are-values-and-other-errors-stop-a-process)
9. [The Folders Keep Side Effects in One Layer](#9-the-folders-keep-side-effects-in-one-layer)
10. [Rails and Phoenix in One Table](#10-rails-and-phoenix-in-one-table)

## 1. What Functional Thinking Is

### Two Kinds of Steps

A visitor signs up with an email address. The application then does four things:

1. It cleans the address: no spaces at the ends, and no capital letters.
2. It checks the address.
3. It saves the user in the database.
4. It sends a welcome email.

These steps are of two kinds. Steps 1 and 2 only calculate: data goes in, and new data comes out. But steps 3 and 4 change something outside the program: after them, the database has a new row, and a person has a new email. Such a change is a **side effect**.

A function is **pure** when it has no side effect, and when its result depends only on its arguments. Functional thinking keeps the two kinds of steps apart, so most of the program is pure functions, and the side effects stay in a few places:

![A sign-up form sends an email address. The pure functions clean/1 and check/1 return new data and change nothing else. Then the function save/1 writes a row, and send_welcome/1 sends an email. In a second sign-up, check/1 returns an error, so no side effect happens.](steps/sign-up.svg)

### The Code

The two pure steps are two small functions. In `clean/1`, the operator `|>` gives the value on its left to the function on its right. Section 4 says more about it:

```elixir
defmodule SignUp do
  def clean(params) do
    Map.update!(params, "email", fn email -> email |> String.trim() |> String.downcase() end)
  end

  def check(params) do
    if String.contains?(params["email"], "@") do
      {:ok, params}
    else
      {:error, "the email needs an @"}
    end
  end
end
```

`clean/1` returns a new map, and the map that you gave to it stays the same:

```elixir
iex> params = %{"email" => " Ann@Example.com "}
iex> SignUp.clean(params)
%{"email" => "ann@example.com"}
iex> params
%{"email" => " Ann@Example.com "}
```

These two functions save nothing and send nothing. So a third function of the module joins them with the side effects:

```elixir
def register(params) do
  with {:ok, user} <- params |> clean() |> check() do
    Accounts.save(user)
    Mailer.send_welcome(user)
    {:ok, user}
  end
end
```

`Accounts.save/1` writes the row, and `Mailer.send_welcome/1` sends the email. `with` runs these two lines only when `check/1` returns `{:ok, user}`. Else, `register/1` returns the error, and nothing outside the program changed:

```elixir
iex> SignUp.register(%{"email" => " Ann@Example.com "})
{:ok, %{"email" => "ann@example.com"}}
iex> SignUp.register(%{"email" => "ann"})
{:error, "the email needs an @"}
```

To stay small, this `register/1` does not look at the result of `Accounts.save/1`. Section 9 shows a version that does.

Because the pure steps and the side effects are apart, you get three things:

- **Short tests.** A test of `clean/1` or `check/1` is one call and one comparison. It needs no database and no mail server.
- **No hidden work.** You read `register/1` from top to bottom, and you see each side effect.
- **Parts that you can use again.** An import of old users can call `clean/1`, `check/1` and `Accounts.save/1`, and send no email.

### The Same Sign-Up as an Object

Rails, the web framework of Ruby, does not keep the two kinds apart. There, a user is an object, and its class holds the data, the rules and the side effects:

```ruby
class User < ApplicationRecord
  before_validation { self.email = email.to_s.strip.downcase }
  validates :email, format: { with: /@/ }
  after_create_commit { WelcomeMailer.with(user: self).welcome.deliver_later }
end

User.new(email: " Ann@Example.com ").save
```

The last line has one call, `save`, but this call does all four steps. It cleans the address, checks it, writes the row and puts the email into a job queue. This works because Rails runs the blocks after `before_validation` and `after_create_commit` by itself, each at a fixed moment. Such a block is a **callback**.

The class is short, and no caller can forget a step. But the line with `save` does not show the email. An import of old users therefore also sends a welcome email to each of them, unless the author of the import knows about the callback.

So Rails puts the work of a user into one place and runs it for you, and in Elixir you write each step as a call.

### The Words That Come Back

| Word | Meaning |
| --- | --- |
| Pure function | A function that only returns a value. The same arguments always give the same result |
| Side effect | A change outside the function, such as a row in the database or an email |
| Functional core | The part of an application that is made of pure functions. The side effects are around it |
| Immutable | Immutable data cannot change. A change makes a new value |
| Struct | A map with a name and a fixed set of fields, such as `%User{}`. It holds data, and no functions |
| Callback | In Rails, code that the framework runs by itself at a fixed moment, for example after an insert |

### Where Each Section Goes Deeper

The module `SignUp` already holds the main ideas of this tutorial. Each of the next sections takes one part of it:

| In the sign-up | The question | Where |
| --- | --- | --- |
| `clean/1` returned a new map | Why does the old map never change? | Section 2 |
| The user was a plain map | Where do the functions of a user live? | Section 3 |
| `params \|> clean() \|> check()` | How do small functions join? | Section 4 |
| `{:ok, user}` in `with` | How does the code choose between results? | Section 5 |
| `check/1` had one rule | What about a form with many rules? | Section 6 |
| The form came from a browser | What is a web request in this way of thinking? | Section 7 |
| `register/1` returned the error | Which errors do you handle, and which not? | Section 8 |
| `Accounts` and `Mailer` were other modules | Where does each module go in a project? | Section 9 |

After `clean/1` ran, `params` was still the old map. But `register/1` also gives the user to `Accounts` and `Mailer`, and its code does not show what these modules do with the map.

## 2. Data Does Not Change

They cannot change it. In Elixir, no function can change the data that it gets, so this is not a property of `clean/1`.

### A Change Makes a New Value

No Elixir code can change a value that exists. This code "changes" the city of a user:

```elixir
iex> user = %{name: "Ann", city: "Perth"}
iex> moved = %{user | city: "Oslo"}
iex> moved.city
"Oslo"
iex> user.city
"Perth"
```

`moved` is a new map, and `user` is the same as before. In Ruby, two names can refer to one object, and a change through one name shows through the other:

```ruby
user = { name: "Ann", city: "Perth" }
admin = user
admin[:city] = "Oslo"
user[:city]
# => "Oslo"
```

Ruby can protect one object with `freeze`. In Elixir, all data is protected, and you do nothing for it.

### What This Gives You

When you call a function with a map, you know that your map is the same after the call. To know the value of `user` on line 20, you read only the lines that give a value to the name `user`. You do not read each function that got the map.

It also makes work at the same time safe. Two parts of a program can read the same data without a lock, because nobody can change it.

### The Cost Is Small

A new value does not copy everything. It shares the parts that are the same with the old value. For example, a map with 100,000 numbers uses about 3 MB of memory. A second map with one changed entry needs only about 600 bytes more.

A map stays as it is, but it also accepts each key. In the sign-up, the user was a plain map. A user with the wrong key `"emial"` is a correct map too, so the mistake makes an error only when other code looks for `"email"`.

## 3. Data and Functions Are Separate

Elixir has a better form for a user: a struct, with a fixed set of fields. Its data never changes, so it needs no methods that protect it. This section shows where the functions of a struct are, and compares this with the class of Rails.

### A Struct Has No Methods

A struct holds data, and a field that is not in its list is an error when the code compiles. The functions for the struct are in a module, and they get the struct as an argument:

```elixir
defmodule User do
  defstruct [:name, :email, role: "member"]

  def admin?(%User{role: role}), do: role == "admin"
end
```

```elixir
iex> ann = %User{name: "Ann", email: "ann@example.com"}
iex> User.admin?(ann)
false
```

There is no `ann.save`. A struct does not know the database, and it cannot start any work.

[Ecto](../ecto/index.md) is the database library of most Phoenix applications, and `Repo` is the module that talks to the database. A query, which you write with `from`, is only data until `Repo` runs it. The rules are in a function with the name `changeset/2`, which section 6 shows. This diagram shows the same user in both designs:

![The same user in two designs. Left: in Rails, the class User holds the data, the rules, the queries and the work that runs by itself after an insert, and user.save checks the rules, writes the row and starts that work. Right: in Elixir, the struct %User{} holds only the data. User.changeset/2 holds the rules, and a query is data too. These parts are pure. Repo.insert/1, Repo.all/1 and Mailer.send_welcome/1 are side effects, and you write each call.](images/data-vs-object.svg)

### What Moves Where

| Part | Rails | Phoenix with Ecto |
| --- | --- | --- |
| The data of a user | the object | the struct `%User{}` |
| The rules | `validates` in the class | `User.changeset/2`, which returns data (section 6) |
| A query | `User.where(...)` | a query, as data, and `Repo.all/1` to run it |
| The write | `user.save` | `Repo.insert/1` |
| The email after a sign-up | `after_create_commit` in the class | a call in the function that registers a user |

When you look for the place where an application writes data, you look for calls of `Repo`.

The separation also changes the tests. A Rails model reads the names of its fields from the table, so `User.new` needs a database. An Ecto schema lists the fields in the code, so a test of the rules needs no database.

The separation also has a cost. A struct has no methods, so you cannot write `user.clean.check`. In normal calls, `check(clean(user))`, the last step comes first.

## 4. A Pipeline Shows the Steps

`register/1` did not have this problem. It joined its steps with `|>`, and they stood in the order in which they run.

### The Pipe Operator

The operator `|>` gives the value on its left to the function on its right, as the first argument:

```elixir
users
|> Enum.filter(fn user -> user.active end)
|> Enum.map(fn user -> user.email end)
|> Enum.uniq()
```

You read the steps in the order in which they run: take the active users, take their emails, remove the duplicates. The compiler turns the pipeline into calls inside calls, `Enum.uniq(Enum.map(Enum.filter(users, ...), ...))`. The pipe therefore costs nothing at run time.

### Methods in a Chain

Ruby has a form that looks almost the same:

```ruby
users.select(&:active?).map(&:email).uniq
```

This Ruby code is functional too: no step changes `users`. The difference is which steps you can use. In a chain, each step must be a method of the object before it. To add a function of your own, you must put it into a block, such as `.then { |emails| clean(emails) }`, or add a method to a class that is not yours. In a pipeline, each function with the data as its first argument is a step. The functions of section 1 therefore fit without a change:

```elixir
params
|> SignUp.clean()
|> SignUp.check()
```

### The Side Effect Comes Last

A typical pipeline in Phoenix has pure steps first, and one side effect at the end:

```elixir
%User{}
|> User.changeset(attrs)
|> Repo.insert()
```

The first two lines make data. Only the last line talks to the database.

A pipeline gives each result to the next function, also when this result is an error. But `SignUp.check/1` has two results, and only one of them can go to `Accounts.save/1`.

## 5. Patterns Select the Code

So `register/1` had to choose between the two results. It did this with a pattern, `{:ok, user}`.

### One Clause for Each Shape

A function in Elixir can have many clauses. Each clause has a pattern, and Elixir runs the first clause whose pattern matches the argument:

```elixir
def message({:ok, user}), do: "Welcome, #{user.name}"
def message({:error, :not_found}), do: "No such user"
def message({:error, _reason}), do: "Try again later"
```

Each line shows one shape of the data and the answer for it. In Ruby, the same function often asks an object about itself, one question after the other:

```ruby
def message(result)
  if result.success?
    "Welcome, #{result.user.name}"
  elsif result.error == :not_found
    "No such user"
  else
    "Try again later"
  end
end
```

Ruby also has patterns, with `case ... in`. In Elixir, patterns are the usual way to make a decision. They work the same in function clauses, `case`, `with`, `receive` and `=`.

### When No Pattern Matches

`message(:error)` matches none of the three clauses. Elixir then raises a `FunctionClauseError` and does not continue with wrong data. In most cases, the compiler does not warn you about a missing clause. Write a last clause for all other values only when you know a good answer for them.

With pipelines and patterns, you can now handle each result of `check/1`. But it has one rule only, and a real form has more fields and more rules.

## 6. Validation Returns Data

The sign-up form gets a second field, the name. The simple way is one function for each rule, joined with `with` as in `register/1`:

```elixir
def check_form(params) do
  with {:ok, params} <- check_name(params) do
    check(params)
  end
end

def check_name(%{"name" => ""}), do: {:error, "the name is empty"}
def check_name(params), do: {:ok, params}
```

A visitor then sends an empty name and an email without an `@`:

```elixir
iex> SignUp.check_form(%{"name" => "", "email" => "ann"})
{:error, "the name is empty"}
```

The form has two errors, but the visitor sees only the first one, because `with` stops there. They correct the name, send the form again, and only then see the second error. The page must show all errors at once, so each rule must add its error to one result.

### The Changeset

Ecto, the database library from section 3, has a struct for this result: the **changeset**. It holds the old data, the changes and the errors:

```elixir
defmodule Shop.Accounts.User do
  use Ecto.Schema
  import Ecto.Changeset

  schema "users" do
    field :name, :string
    field :email, :string
    field :role, :string, default: "member"
  end

  def changeset(user, attrs) do
    user
    |> cast(attrs, [:name, :email])
    |> validate_required([:name, :email])
    |> update_change(:email, fn email -> email |> String.trim() |> String.downcase() end)
    |> validate_format(:email, ~r/@/)
  end
end
```

`schema` connects the struct `%User{}` to the table `users`. `cast/3` takes only the fields in its list from the form. Each function gets a changeset and returns a new one. `update_change/3` does the work of `clean/1`, and `validate_format/3` does the work of `check/1`. `update_change/3` comes after `validate_required/2`, which takes out an empty email.

`changeset/2` is pure, so you can call it with bad data and look at the result:

```elixir
iex> alias Shop.Accounts.User
iex> changeset = User.changeset(%User{}, %{"email" => " Ann ", "role" => "admin"})
iex> changeset.valid?
false
iex> changeset.errors
[
  email: {"has invalid format", [validation: :format]},
  name: {"can't be blank", [validation: :required]}
]
iex> changeset.changes
%{email: "ann"}
```

The form also sent a `role`, but `cast/3` did not take it. A visitor can therefore not become an admin with a changed form.

The changeset is only data, and `Repo.insert/1` is the side effect that comes after it. For a changeset with errors, `Repo.insert/1` writes nothing and returns `{:error, changeset}`. Else, it writes the row and returns `{:ok, user}`.

### Another Use Gets Another Function

An admin page can change the role. It gets a function of its own, which starts with the first one:

```elixir
def admin_changeset(user, attrs) do
  user
  |> changeset(attrs)
  |> cast(attrs, [:role])
  |> validate_inclusion(:role, ["member", "admin"])
end
```

The caller selects the rules with the name of the function. In Rails, the rules are in the class and run at each `save`, so a rule for one page needs a condition such as `if:` or `on:`. `save(validate: false)` skips the rules, but it still runs the other callbacks, such as `before_save`.

### What a Pure Function Cannot Know

Some rules need the database. Only the database knows if another user already has the same email. For this rule, Ecto uses a unique index. `Repo.insert/1` gets the error of the index and puts it into the changeset, next to the other errors. The [Ecto tutorial](../ecto/index.md#4-changesets-check-a-change-before-the-write) shows how.

The form is a map in all these examples, and the answer is a value. A browser sends no map: it sends an HTTP request, and it waits for a response.

## 7. A Web Request Is Data

Phoenix makes data from both, the request and the response. So you can work with them as with the map of the form.

### A Chain of Functions From Conn to Conn

Phoenix puts a request into one struct, `%Plug.Conn{}`, which most code names `conn`. It holds the path, the headers and the parameters. It also holds the response: the status and the body. This is the conn of the sign-up form. `Plug.Test.conn/3` makes it without a browser:

```elixir
iex> conn = Plug.Test.conn(:post, "/users", %{"user" => %{"name" => "Ann", "email" => "ann@example.com"}})
iex> conn.method
"POST"
iex> conn.params
%{"user" => %{"email" => "ann@example.com", "name" => "Ann"}}
```

The map under `"user"` is the data for `register/1`. Section 8 shows the function that takes it out of the parameters.

A **plug** is a function that gets a conn and returns a conn. The router, the module that finds the code for each path, runs plugs before this code. It calls a list of plugs a pipeline. As in section 4, each function gets the result of the one before it, but the list has no `|>`.

A plug can also stop a request. An API, which answers programs in place of browsers, shows this well, because each program must send a secret key. This is the pipeline for an API:

```elixir
pipeline :api do
  plug :accepts, ["json"]
  plug ShopWeb.Plugs.RequireApiKey
end
```

`accepts` is a function of Phoenix. `RequireApiKey` is a module of the application. Such a module has a function `init/1`, which prepares the options of the plug, and this function:

```elixir
def call(conn, _opts) do
  expected = Application.fetch_env!(:shop, :partner_api_key)

  with ["Bearer " <> given] <- get_req_header(conn, "authorization"),
       true <- Plug.Crypto.secure_compare(given, expected) do
    assign(conn, :api_client, :partner)
  else
    _ ->
      conn
      |> put_status(:unauthorized)
      |> Phoenix.Controller.json(%{error: "unauthorized"})
      |> halt()
  end
end
```

`Application.fetch_env!/2` reads the correct key from the configuration. `get_req_header/2` returns a list with the values of a header, and the pattern `"Bearer " <> given` takes the key out of the value. `secure_compare/2` compares the two keys.

With the correct key, the function adds the name of the client to the conn. Without it, the function answers with the status 401, and `halt/1` marks the conn. This diagram shows both cases. The controller is the module that answers the request after the plugs:

![Two API requests go through the same plugs. The first request has the correct key, so the conn goes through accepts and RequireApiKey to the controller, which sets the status 200. The second request has no key. RequireApiKey sets the status 401 and marks the conn as halted, so the controller does not run.](steps/api-request.svg)

### A Test Without a Server

All that the plugs know about a request is in the conn. To test a plug, make a conn and call the function. No server runs:

```elixir
conn = Plug.Test.conn(:get, "/api/products")
conn = ShopWeb.Plugs.RequireApiKey.call(conn, [])

{conn.status, conn.halted}
#=> {401, true}
```

Rails does the same work with Rack middleware and with `before_action`, a callback of the controller. A `before_action` keeps its results in the variables of the controller object, and it stops the request when it sends a response. The [Phoenix tutorial](../phoenix/index.md) follows a request through all its plugs.

Not every plug is pure. `json/2` in the function above sends the response, and that is a side effect. The function also reads the configuration, so its result does not depend only on its arguments.

A missing key and a wrong address have one thing in common: the code knows the answer, a 401 or an error for the page. For a network that fails, it knows no such answer.

## 8. Expected Errors Are Values, and Other Errors Stop a Process

This section shows which of these errors your code handles, and what happens with the rest.

### An Error That You Expect

A wrong email address is not a surprise. A function returns it as a value, `{:error, reason}`, and the caller must decide what to do. Here, `register/1` is in the module `Accounts`, and it uses the changeset of section 6 in place of `clean/1` and `check/1`. Its error is therefore a changeset. Section 9 shows the code of `register/1`, and this function calls it:

```elixir
def create(conn, %{"user" => params}) do
  case Accounts.register(params) do
    {:ok, user} -> redirect(conn, to: ~p"/users/#{user}")
    {:error, changeset} -> render(conn, :new, changeset: changeset)
  end
end
```

This function is an action of a controller, the module that answers a request. After a sign-up, `redirect` sends the browser to the page of the user, and `~p` writes the path of this page. With an error, it shows the form again. The changeset holds the errors for the page.

### An Error That You Do Not Expect

Some errors have no good answer in the code. A shop sends its orders with a carrier, and the service of the carrier makes the label for each parcel. The simple way handles an error of this service as an expected one:

```elixir
def ship(order) do
  case Carrier.create_label(order) do
    {:ok, label} -> label
    {:error, _reason} -> nil
  end
end
```

When the network fails, `create_label/1` returns `{:error, :timeout}`, and `ship/1` returns this:

```elixir
iex> ship(order)
nil
```

Nothing stops, so the program continues with an order that has no label. The error shows only later, in code that needs the label, and the reason `:timeout` is lost. This function does not hide the error:

```elixir
def ship(order) do
  {:ok, label} = Carrier.create_label(order)
  label
end
```

For `{:error, :timeout}`, the pattern `{:ok, label}` does not match, and Elixir raises an error at this line. The function does not catch it. Elixir programmers call this rule "let it crash": do not write code for an error that you cannot correct at that place.

The rule is safe because of **processes**. A process runs code with its own memory, and no other process can read or change that memory. Phoenix runs the requests of each browser connection in a process of their own. After the error, the visitor gets an error page, and that process ends. The other requests continue.

Some processes live longer than one request, for example a process that keeps a list of prices. A **supervisor** watches such a process and starts a new one after an error. The new process starts with a fresh state, and the old state is gone. Keep data that must survive in the database.

Rails also answers an unexpected error with an error page. But the threads of a Ruby server share their memory. When an error stops a request in the middle of a change to a shared object, the next request can find that object half changed. Immutable data and separate processes remove this case. The [tutorial on process design](../process-design/index.md) shows when a process is useful.

The action `create` called `Accounts.register/1`, and the code of this function is still missing. The action can also do its work itself: build the changeset, save the user and send the email. But then an API or an import of old users needs a copy of this code.

## 9. The Folders Keep Side Effects in One Layer

So the work of the sign-up must be outside the controller. Section 1 kept the pure steps and the side effects apart in one module, and a project with a hundred modules needs the same separation. Phoenix does it with two folders.

### Rails Sorts by the Kind of Class

A Rails application has one folder for each kind of class:

```text
app/
├── models/       data, rules, queries, callbacks
├── controllers/  answers to requests
├── views/        templates
├── helpers/      functions for the templates
└── jobs/         background work
```

Rails has no fixed place for work that belongs to more than one model, such as an order that changes the stock and sends an email. Many teams therefore add a folder `services/`, but its name and the form of its classes are different from project to project.

### Phoenix Sorts by Layer

Phoenix has a place for this work, because it does not sort by the kind of class. `mix phx.new shop` makes two folders for the code, one for each layer:

```text
lib/
├── shop/                 the business layer
│   ├── accounts.ex       a context
│   ├── accounts/user.ex  a schema, with its rules
│   └── repo.ex           the database
└── shop_web/             the web layer
    ├── controllers/      answers to requests, and the pages
    ├── components/       parts of pages
    ├── router.ex         the plugs and the code for each path
    └── endpoint.ex       the first module for each request
```

The business layer knows nothing about HTTP, so its functions get plain data and no conn. A **context** is a module of this layer with the functions of one business area. The sign-up belongs to the accounts, so `register/1` from section 1 is in the context `Shop.Accounts`. It now looks like this:

```elixir
defmodule Shop.Accounts do
  alias Shop.Accounts.User
  alias Shop.{Mailer, Repo}

  def register(attrs) do
    with {:ok, user} <- %User{} |> User.changeset(attrs) |> Repo.insert() do
      Mailer.send_welcome(user)
      {:ok, user}
    end
  end
end
```

`User.changeset/2` is the pure part. `Repo.insert/1` and `Mailer.send_welcome/1` are the side effects, and each one is a call in this function. When `Repo.insert/1` returns an error, `with` returns it, and no email goes out.

All parts of the web layer call the context. In this diagram, one part is a LiveView, a page that stays connected to the server:

![Two layers in one Phoenix project. In the web layer, lib/shop_web, two controllers and one LiveView call the same context. In the business layer, lib/shop, the context Shop.Accounts uses the module Accounts.User for the data and the rules, Shop.Repo for the database and Shop.Mailer for emails. No call goes from the business layer back to the web layer.](images/app-structure.svg)

The tests follow the same line, because the business layer works without HTTP. The tests in `test/shop/` call the contexts, with a database and no HTTP. The tests in `test/shop_web/` send a conn through the router and look at the response.

No rule of Elixir forces you to keep the layers apart, so the compiler also accepts a controller that calls `Repo`. The generators of Phoenix, such as `mix phx.gen.html`, write code in this form, but then your team must continue with it.

## 10. Rails and Phoenix in One Table

This table puts the comparisons of all sections next to each other.

| Question | Ruby on Rails | Elixir and Phoenix | Section |
| --- | --- | --- | --- |
| What happens when data changes? | The object changes | The function returns a new value | 2 |
| Where are the rules for a user? | In the class, for each `save` | In a function that the caller selects | 6 |
| How do I find the side effects? | Read the callbacks of the class | Read the calls in the function | 1, 9 |
| How does the code decide? | Conditions and methods of the object, or `case ... in` | Patterns on the shape of the data | 5 |
| What handles a request? | Middleware and callbacks of the controller | Functions from conn to conn | 7 |
| What does an unexpected error stop? | The request, in a thread with shared memory | The process, with its own memory | 8 |
| Where is the business logic? | In the models, and in a folder that the team selects | In the contexts | 9 |

Both designs build good applications. Rails needs less code when a page only writes a form into a table, because `save` does so much. Elixir asks you to write each step. In return, the code of a function shows all that the function does. This helps most when an application grows, and when one action has many effects.

To see these ideas in a full application, read the [Phoenix tutorial](../phoenix/index.md) for requests and contexts, and the [Ecto tutorial](../ecto/index.md) for changesets and queries.
