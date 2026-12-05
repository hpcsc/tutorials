lines = fn
  {:__block__, _, expressions}, again -> Enum.flat_map(expressions, &again.(&1, again))
  expression, _ -> [expression]
end

to_text = fn ast -> ast |> lines.(lines) |> Enum.map_join("\n", &Macro.to_string/1) end

strip = fn ast -> Macro.prewalk(ast, &Macro.update_meta(&1, fn _ -> [] end)) end
parse = fn code -> code |> Code.string_to_quoted!() |> strip.() end

forms = [
  %{
    id: "if",
    group: "Language",
    label: "if count > 0 do … end",
    steps: [
      {"Written form", "if count > 0 do\n  :some\nelse\n  :none\nend",
       "This is the code that you write. `if` looks like a keyword, but it is a call."},
      {"4 · do … end", "if count > 0, do: :some, else: :none",
       "Short form 4: the block `do ... else ... end` is a keyword list with the keys `:do` and `:else`. It is the last argument."},
      {"3 · Brackets", "if count > 0, [do: :some, else: :none]",
       "Short form 3: a keyword list in the last place needs no brackets. Here the brackets come back."},
      {"1 · Parentheses", "if(count > 0, [do: :some, else: :none])",
       "Short form 1: the parentheses come back. `if` is now a call with two arguments: `count > 0` and a list."},
      {"2 · Keyword syntax", "if(count > 0, [{:do, :some}, {:else, :none}])",
       "Short form 2: each entry `key: value` is a tuple `{:key, value}`. This is the long form."}
    ],
    ast_note:
      "`count > 0` is a call with the name `:>` (short form 5). `inspect` prints the list of tuples in keyword syntax again.",
    callee:
      "`if` calls `Kernel.if/2`, a macro. When the code compiles, it returns a `case` that sends `false` and `nil` to the `else` value."
  },
  %{
    id: "def",
    group: "Language",
    label: "def greet(name) when … do … end",
    steps: [
      {"Written form", "def greet(name) when is_binary(name) do\n  \"Hello, \" <> name\nend",
       "A function definition with a guard and a `do` block."},
      {"4 · do … end", "def greet(name) when is_binary(name), do: \"Hello, \" <> name",
       "Short form 4: the block becomes the value of the key `:do`."},
      {"3 · Brackets", "def greet(name) when is_binary(name), [do: \"Hello, \" <> name]",
       "Short form 3: the brackets of the keyword list come back."},
      {"1 · Parentheses", "def(greet(name) when is_binary(name), [do: \"Hello, \" <> name])",
       "Short form 1: `def` gets its parentheses. It has two arguments: the function head and a list."},
      {"2 · Keyword syntax",
       "def(greet(name) when is_binary(name), [{:do, \"Hello, \" <> name}])",
       "Short form 2: the entry `do: ...` becomes the tuple `{:do, ...}`."}
    ],
    ast_note:
      "The first argument of `def` is the operator `when` with two arguments: the head `greet(name)` and the guard `is_binary(name)`. The macro reads the head as data. Nothing calls `greet` here.",
    callee:
      "`def` calls `Kernel.def/2`, a macro. It defines the function `greet/1` in the module that contains it."
  },
  %{
    id: "for",
    group: "Language",
    label: "for {name, stock} <- products, …",
    steps: [
      {"Written form", "for {name, stock} <- products, stock > 0, do: name",
       "A comprehension with a generator, a filter and the keyword `do:`."},
      {"3 · Brackets", "for {name, stock} <- products, stock > 0, [do: name]",
       "Short form 3: the brackets of the keyword list come back."},
      {"1 · Parentheses", "for({name, stock} <- products, stock > 0, [do: name])",
       "Short form 1: `for` is a call with three arguments: the generator, the filter and the list."},
      {"2 · Keyword syntax", "for({name, stock} <- products, stock > 0, [{:do, name}])",
       "Short form 2: the entry `do: name` becomes the tuple `{:do, name}`."}
    ],
    ast_note:
      "`<-` is an operator: a call with the pattern and the collection as arguments. A tuple with two elements is a literal in the AST, so `{name, stock}` stays a tuple.",
    callee:
      "`for` is a special form. The compiler handles it, and no macro runs. `<-` and the filter have a meaning only inside `for`."
  },
  %{
    id: "split",
    group: "Calls",
    label: "String.split(text, \",\", trim: true)",
    steps: [
      {"Written form", "String.split(text, \",\", trim: true)",
       "A function call with an option at the end."},
      {"3 · Brackets", "String.split(text, \",\", [trim: true])",
       "Short form 3: the option is a keyword list in the last place, so its brackets are optional."},
      {"2 · Keyword syntax", "String.split(text, \",\", [{:trim, true}])",
       "Short form 2: `trim: true` is the tuple `{:trim, true}`."}
    ],
    ast_note:
      "The name of a remote call is itself a call of `.` with the module and the function name. The module name `String` is an `:__aliases__` node.",
    callee:
      "`String.split/3` is a function. It gets the list `[trim: true]` as its third argument."
  },
  %{
    id: "pipe",
    group: "Calls",
    label: "text |> String.trim() |> String.upcase()",
    steps: [
      {"Written form", "text |> String.trim() |> String.upcase()", "A pipeline with two pipes."},
      {"Operator order", "(text |> String.trim()) |> String.upcase()",
       "`|>` groups from the left. The first pipe is the left argument of the second pipe. The parentheses do not change the AST."}
    ],
    ast_note:
      "The parser keeps both pipes. Each `|>` is a call with two arguments. `String.trim()` has no arguments in the AST.",
    callee:
      "`|>` calls `Kernel.|>/2`, a macro. When the code compiles, it puts the value on the left into the call on the right, as the first argument.",
    expand: "all"
  },
  %{
    id: "capture",
    group: "Calls",
    label: "Enum.map(names, &String.upcase/1)",
    steps: [
      {"Written form", "Enum.map(names, &String.upcase/1)",
       "A call with a captured function as its second argument."},
      {"Operator /", "Enum.map(names, &(String.upcase / 1))",
       "`String.upcase/1` is the operator `/` with two arguments: the call `String.upcase` and the integer `1`. The spaces and the parentheses do not change the AST."}
    ],
    ast_note:
      "`&` is a call with one argument. `String.upcase` without parentheses is a remote call with no arguments.",
    callee:
      "`&` is a special form. The compiler reads the division as a function name and an arity, and makes the function value `&String.upcase/1`. `Enum.map/2` is a function."
  },
  %{
    id: "sigil",
    group: "Calls",
    label: "~w(pen ink)a",
    steps: [
      {"Written form", "~w(pen ink)a", "A sigil that makes a list of atoms."},
      {"Sigil call", "sigil_w(<<\"pen ink\">>, [?a])",
       "A sigil is a call to `sigil_w/2`. The first argument is the text as a binary. The second argument is the list of modifiers. `?a` is the integer code of the letter `a`."}
    ],
    ast_note: "`inspect` prints the list `[97]` as the charlist `~c\"a\"`.",
    callee:
      "`~w` calls `Kernel.sigil_w/2`, a macro. When the code compiles, it returns a literal list.",
    expand: "once"
  },
  %{
    id: "scope",
    group: "Libraries",
    label: "scope \"/\", ShopWeb do … end",
    steps: [
      {"Written form",
       "scope \"/\", ShopWeb do\n  pipe_through :browser\n  get \"/\", PageController, :home\nend",
       "Three lines of a Phoenix router."},
      {"4 · do … end",
       "scope \"/\", ShopWeb, do: (pipe_through :browser; get \"/\", PageController, :home)",
       "Short form 4: the block becomes the value of `:do`. A block of two lines is the two expressions in parentheses, with `;` between them."},
      {"3 · Brackets",
       "scope \"/\", ShopWeb, [do: (pipe_through :browser; get \"/\", PageController, :home)]",
       "Short form 3: the brackets of the keyword list come back."},
      {"1 · Parentheses",
       "scope(\"/\", ShopWeb, [do: (pipe_through(:browser); get(\"/\", PageController, :home))])",
       "Short form 1: each of the three calls gets its parentheses."},
      {"2 · Keyword syntax",
       "scope(\"/\", ShopWeb, [{:do, (pipe_through(:browser); get(\"/\", PageController, :home))}])",
       "Short form 2: the entry `do: ...` becomes the tuple `{:do, ...}`."}
    ],
    ast_note:
      "A block of more than one expression is a `:__block__` node with the list of the expressions.",
    callee:
      "`scope` calls `Phoenix.Router.scope/3`, a macro from `use Phoenix.Router`. `pipe_through/1` and `get/3` are macros too. They store the routes in module attributes, and a `@before_compile` hook writes the functions of the router."
  },
  %{
    id: "use",
    group: "Libraries",
    label: "use ShopWeb, :controller",
    steps: [
      {"Written form", "use ShopWeb, :controller", "The first line of a Phoenix controller."},
      {"1 · Parentheses", "use(ShopWeb, :controller)",
       "Short form 1: `use` is a call with two arguments."}
    ],
    ast_note:
      "`ShopWeb` is an `:__aliases__` node. `:controller` is an atom, so it is a literal.",
    callee: "`use` calls `Kernel.use/2`, a macro. When the code compiles, it returns two lines.",
    expand: "once"
  },
  %{
    id: "from",
    group: "Libraries",
    label: "from p in Product, where: …",
    steps: [
      {"Written form", "from p in Product, where: p.stock < 10, select: p.name",
       "An Ecto query."},
      {"3 · Brackets", "from p in Product, [where: p.stock < 10, select: p.name]",
       "Short form 3: the brackets of the keyword list come back."},
      {"1 · Parentheses", "from(p in Product, [where: p.stock < 10, select: p.name])",
       "Short form 1: `from` is a call with two arguments: `p in Product` and a list."},
      {"2 · Keyword syntax", "from(p in Product, [{:where, p.stock < 10}, {:select, p.name}])",
       "Short form 2: each clause of the query is a tuple."}
    ],
    ast_note:
      "`p in Product` is the operator `in`. `p.stock` is a call of `.` with no arguments. The macro reads these nodes as a query, so `p` is never a variable that holds a value.",
    callee:
      "`from` calls `Ecto.Query.from/2`, a macro. When the code compiles, it turns the nodes into code that builds an `Ecto.Query` struct."
  }
]

out =
  for form <- forms do
    [{_, first, _} | _] = form.steps
    ast = parse.(first)

    for {_, code, _} <- form.steps do
      if parse.(code) != ast, do: raise("not the same AST: #{form.id}: #{code}")
    end

    expanded =
      case form[:expand] do
        "once" ->
          Code.string_to_quoted!(first) |> Macro.expand_once(__ENV__) |> to_text.()

        "all" ->
          Code.string_to_quoted!(first)
          |> Macro.prewalk(&Macro.expand(&1, __ENV__))
          |> to_text.()

        nil ->
          nil
      end

    %{
      id: form.id,
      group: form.group,
      label: form.label,
      steps:
        Enum.map(form.steps, fn {name, code, note} -> %{name: name, code: code, note: note} end),
      ast: inspect(ast, pretty: true, width: 64),
      astNote: form.ast_note,
      callee: form.callee,
      expand: form[:expand],
      expanded: expanded
    }
  end

out_dir = Path.expand("../_build/tools", __DIR__)
File.mkdir_p!(out_dir)
File.write!(Path.join(out_dir, "desk.json"), JSON.encode!(out))
