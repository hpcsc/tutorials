{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const lines = s => esc(s).replace(/\n/g, '<br>');
const cells = rows => rows.map(([title, text, cls]) => `<div${cls ? ` class="${cls}"` : ''}><b>${esc(title)}</b>${lines(text)}</div>`).join('');
const seg = (root, attr, pick) => {
  root.addEventListener('click', e => {
    const b = e.target.closest(`button[${attr}]`);
    if (!b || !root.contains(b)) return;
    for (const x of $$(`button[${attr}]`, root)) x.setAttribute('aria-pressed', String(x === b));
    pick(b.getAttribute(attr));
  });
};

const FORMS = [
 {
  "id": "if",
  "label": "if count > 0 do … end",
  "group": "Language",
  "expand": null,
  "ast": "{:if, [],\n [{:>, [], [{:count, [], nil}, 0]}, [do: :some, else: :none]]}",
  "steps": [
   {
    "code": "if count > 0 do\n  :some\nelse\n  :none\nend",
    "name": "Written form",
    "note": "This is the code that you write. `if` looks like a keyword, but it is a call."
   },
   {
    "code": "if count > 0, do: :some, else: :none",
    "name": "4 · do … end",
    "note": "Short form 4: the block `do ... else ... end` is a keyword list with the keys `:do` and `:else`. It is the last argument."
   },
   {
    "code": "if count > 0, [do: :some, else: :none]",
    "name": "3 · Brackets",
    "note": "Short form 3: a keyword list in the last place needs no brackets. Here the brackets come back."
   },
   {
    "code": "if(count > 0, [do: :some, else: :none])",
    "name": "1 · Parentheses",
    "note": "Short form 1: the parentheses come back. `if` is now a call with two arguments: `count > 0` and a list."
   },
   {
    "code": "if(count > 0, [{:do, :some}, {:else, :none}])",
    "name": "2 · Keyword syntax",
    "note": "Short form 2: each entry `key: value` is a tuple `{:key, value}`. This is the long form."
   }
  ],
  "callee": "`if` calls `Kernel.if/2`, a macro. When the code compiles, it returns a `case` that sends `false` and `nil` to the `else` value.",
  "expanded": null,
  "astNote": "`count > 0` is a call with the name `:>` (short form 5). `inspect` prints the list of tuples in keyword syntax again."
 },
 {
  "id": "def",
  "label": "def greet(name) when … do … end",
  "group": "Language",
  "expand": null,
  "ast": "{:def, [],\n [\n   {:when, [],\n    [\n      {:greet, [], [{:name, [], nil}]},\n      {:is_binary, [], [{:name, [], nil}]}\n    ]},\n   [do: {:<>, [], [\"Hello, \", {:name, [], nil}]}]\n ]}",
  "steps": [
   {
    "code": "def greet(name) when is_binary(name) do\n  \"Hello, \" <> name\nend",
    "name": "Written form",
    "note": "A function definition with a guard and a `do` block."
   },
   {
    "code": "def greet(name) when is_binary(name), do: \"Hello, \" <> name",
    "name": "4 · do … end",
    "note": "Short form 4: the block becomes the value of the key `:do`."
   },
   {
    "code": "def greet(name) when is_binary(name), [do: \"Hello, \" <> name]",
    "name": "3 · Brackets",
    "note": "Short form 3: the brackets of the keyword list come back."
   },
   {
    "code": "def(greet(name) when is_binary(name), [do: \"Hello, \" <> name])",
    "name": "1 · Parentheses",
    "note": "Short form 1: `def` gets its parentheses. It has two arguments: the function head and a list."
   },
   {
    "code": "def(greet(name) when is_binary(name), [{:do, \"Hello, \" <> name}])",
    "name": "2 · Keyword syntax",
    "note": "Short form 2: the entry `do: ...` becomes the tuple `{:do, ...}`."
   }
  ],
  "callee": "`def` calls `Kernel.def/2`, a macro. It defines the function `greet/1` in the module that contains it.",
  "expanded": null,
  "astNote": "The first argument of `def` is the operator `when` with two arguments: the head `greet(name)` and the guard `is_binary(name)`. The macro reads the head as data. Nothing calls `greet` here."
 },
 {
  "id": "for",
  "label": "for {name, stock} <- products, …",
  "group": "Language",
  "expand": null,
  "ast": "{:for, [],\n [\n   {:<-, [],\n    [\n      {{:name, [], nil}, {:stock, [], nil}},\n      {:products, [], nil}\n    ]},\n   {:>, [], [{:stock, [], nil}, 0]},\n   [do: {:name, [], nil}]\n ]}",
  "steps": [
   {
    "code": "for {name, stock} <- products, stock > 0, do: name",
    "name": "Written form",
    "note": "A comprehension with a generator, a filter and the keyword `do:`."
   },
   {
    "code": "for {name, stock} <- products, stock > 0, [do: name]",
    "name": "3 · Brackets",
    "note": "Short form 3: the brackets of the keyword list come back."
   },
   {
    "code": "for({name, stock} <- products, stock > 0, [do: name])",
    "name": "1 · Parentheses",
    "note": "Short form 1: `for` is a call with three arguments: the generator, the filter and the list."
   },
   {
    "code": "for({name, stock} <- products, stock > 0, [{:do, name}])",
    "name": "2 · Keyword syntax",
    "note": "Short form 2: the entry `do: name` becomes the tuple `{:do, name}`."
   }
  ],
  "callee": "`for` is a special form. The compiler handles it, and no macro runs. `<-` and the filter have a meaning only inside `for`.",
  "expanded": null,
  "astNote": "`<-` is an operator: a call with the pattern and the collection as arguments. A tuple with two elements is a literal in the AST, so `{name, stock}` stays a tuple."
 },
 {
  "id": "split",
  "label": "String.split(text, \",\", trim: true)",
  "group": "Calls",
  "expand": null,
  "ast": "{{:., [], [{:__aliases__, [], [:String]}, :split]}, [],\n [{:text, [], nil}, \",\", [trim: true]]}",
  "steps": [
   {
    "code": "String.split(text, \",\", trim: true)",
    "name": "Written form",
    "note": "A function call with an option at the end."
   },
   {
    "code": "String.split(text, \",\", [trim: true])",
    "name": "3 · Brackets",
    "note": "Short form 3: the option is a keyword list in the last place, so its brackets are optional."
   },
   {
    "code": "String.split(text, \",\", [{:trim, true}])",
    "name": "2 · Keyword syntax",
    "note": "Short form 2: `trim: true` is the tuple `{:trim, true}`."
   }
  ],
  "callee": "`String.split/3` is a function. It gets the list `[trim: true]` as its third argument.",
  "expanded": null,
  "astNote": "The name of a remote call is itself a call of `.` with the module and the function name. The module name `String` is an `:__aliases__` node."
 },
 {
  "id": "pipe",
  "label": "text |> String.trim() |> String.upcase()",
  "group": "Calls",
  "expand": "all",
  "ast": "{:|>, [],\n [\n   {:|>, [],\n    [\n      {:text, [], nil},\n      {{:., [], [{:__aliases__, [], [:String]}, :trim]}, [], []}\n    ]},\n   {{:., [], [{:__aliases__, [], [:String]}, :upcase]}, [], []}\n ]}",
  "steps": [
   {
    "code": "text |> String.trim() |> String.upcase()",
    "name": "Written form",
    "note": "A pipeline with two pipes."
   },
   {
    "code": "(text |> String.trim()) |> String.upcase()",
    "name": "Operator order",
    "note": "`|>` groups from the left. The first pipe is the left argument of the second pipe. The parentheses do not change the AST."
   }
  ],
  "callee": "`|>` calls `Kernel.|>/2`, a macro. When the code compiles, it puts the value on the left into the call on the right, as the first argument.",
  "expanded": "String.upcase(String.trim(text))",
  "astNote": "The parser keeps both pipes. Each `|>` is a call with two arguments. `String.trim()` has no arguments in the AST."
 },
 {
  "id": "capture",
  "label": "Enum.map(names, &String.upcase/1)",
  "group": "Calls",
  "expand": null,
  "ast": "{{:., [], [{:__aliases__, [], [:Enum]}, :map]}, [],\n [\n   {:names, [], nil},\n   {:&, [],\n    [\n      {:/, [],\n       [\n         {{:., [], [{:__aliases__, [], [:String]}, :upcase]},\n          [], []},\n         1\n       ]}\n    ]}\n ]}",
  "steps": [
   {
    "code": "Enum.map(names, &String.upcase/1)",
    "name": "Written form",
    "note": "A call with a captured function as its second argument."
   },
   {
    "code": "Enum.map(names, &(String.upcase / 1))",
    "name": "Operator /",
    "note": "`String.upcase/1` is the operator `/` with two arguments: the call `String.upcase` and the integer `1`. The spaces and the parentheses do not change the AST."
   }
  ],
  "callee": "`&` is a special form. The compiler reads the division as a function name and an arity, and makes the function value `&String.upcase/1`. `Enum.map/2` is a function.",
  "expanded": null,
  "astNote": "`&` is a call with one argument. `String.upcase` without parentheses is a remote call with no arguments."
 },
 {
  "id": "sigil",
  "label": "~w(pen ink)a",
  "group": "Calls",
  "expand": "once",
  "ast": "{:sigil_w, [], [{:<<>>, [], [\"pen ink\"]}, ~c\"a\"]}",
  "steps": [
   {
    "code": "~w(pen ink)a",
    "name": "Written form",
    "note": "A sigil that makes a list of atoms."
   },
   {
    "code": "sigil_w(<<\"pen ink\">>, [?a])",
    "name": "Sigil call",
    "note": "A sigil is a call to `sigil_w/2`. The first argument is the text as a binary. The second argument is the list of modifiers. `?a` is the integer code of the letter `a`."
   }
  ],
  "callee": "`~w` calls `Kernel.sigil_w/2`, a macro. When the code compiles, it returns a literal list.",
  "expanded": "[:pen, :ink]",
  "astNote": "`inspect` prints the list `[97]` as the charlist `~c\"a\"`."
 },
 {
  "id": "scope",
  "label": "scope \"/\", ShopWeb do … end",
  "group": "Libraries",
  "expand": null,
  "ast": "{:scope, [],\n [\n   \"/\",\n   {:__aliases__, [], [:ShopWeb]},\n   [\n     do: {:__block__, [],\n      [\n        {:pipe_through, [], [:browser]},\n        {:get, [],\n         [\"/\", {:__aliases__, [], [:PageController]}, :home]}\n      ]}\n   ]\n ]}",
  "steps": [
   {
    "code": "scope \"/\", ShopWeb do\n  pipe_through :browser\n  get \"/\", PageController, :home\nend",
    "name": "Written form",
    "note": "Three lines of a Phoenix router."
   },
   {
    "code": "scope \"/\", ShopWeb, do: (pipe_through :browser; get \"/\", PageController, :home)",
    "name": "4 · do … end",
    "note": "Short form 4: the block becomes the value of `:do`. A block of two lines is the two expressions in parentheses, with `;` between them."
   },
   {
    "code": "scope \"/\", ShopWeb, [do: (pipe_through :browser; get \"/\", PageController, :home)]",
    "name": "3 · Brackets",
    "note": "Short form 3: the brackets of the keyword list come back."
   },
   {
    "code": "scope(\"/\", ShopWeb, [do: (pipe_through(:browser); get(\"/\", PageController, :home))])",
    "name": "1 · Parentheses",
    "note": "Short form 1: each of the three calls gets its parentheses."
   },
   {
    "code": "scope(\"/\", ShopWeb, [{:do, (pipe_through(:browser); get(\"/\", PageController, :home))}])",
    "name": "2 · Keyword syntax",
    "note": "Short form 2: the entry `do: ...` becomes the tuple `{:do, ...}`."
   }
  ],
  "callee": "`scope` calls `Phoenix.Router.scope/3`, a macro from `use Phoenix.Router`. `pipe_through/1` and `get/3` are macros too. They store the routes in module attributes, and a `@before_compile` hook writes the functions of the router.",
  "expanded": null,
  "astNote": "A block of more than one expression is a `:__block__` node with the list of the expressions."
 },
 {
  "id": "use",
  "label": "use ShopWeb, :controller",
  "group": "Libraries",
  "expand": "once",
  "ast": "{:use, [], [{:__aliases__, [], [:ShopWeb]}, :controller]}",
  "steps": [
   {
    "code": "use ShopWeb, :controller",
    "name": "Written form",
    "note": "The first line of a Phoenix controller."
   },
   {
    "code": "use(ShopWeb, :controller)",
    "name": "1 · Parentheses",
    "note": "Short form 1: `use` is a call with two arguments."
   }
  ],
  "callee": "`use` calls `Kernel.use/2`, a macro. When the code compiles, it returns two lines.",
  "expanded": "require ShopWeb\nShopWeb.__using__(:controller)",
  "astNote": "`ShopWeb` is an `:__aliases__` node. `:controller` is an atom, so it is a literal."
 },
 {
  "id": "from",
  "label": "from p in Product, where: …",
  "group": "Libraries",
  "expand": null,
  "ast": "{:from, [],\n [\n   {:in, [], [{:p, [], nil}, {:__aliases__, [], [:Product]}]},\n   [\n     where: {:<, [],\n      [{{:., [], [{:p, [], nil}, :stock]}, [], []}, 10]},\n     select: {{:., [], [{:p, [], nil}, :name]}, [], []}\n   ]\n ]}",
  "steps": [
   {
    "code": "from p in Product, where: p.stock < 10, select: p.name",
    "name": "Written form",
    "note": "An Ecto query."
   },
   {
    "code": "from p in Product, [where: p.stock < 10, select: p.name]",
    "name": "3 · Brackets",
    "note": "Short form 3: the brackets of the keyword list come back."
   },
   {
    "code": "from(p in Product, [where: p.stock < 10, select: p.name])",
    "name": "1 · Parentheses",
    "note": "Short form 1: `from` is a call with two arguments: `p in Product` and a list."
   },
   {
    "code": "from(p in Product, [{:where, p.stock < 10}, {:select, p.name}])",
    "name": "2 · Keyword syntax",
    "note": "Short form 2: each clause of the query is a tuple."
   }
  ],
  "callee": "`from` calls `Ecto.Query.from/2`, a macro. When the code compiles, it turns the nodes into code that builds an `Ecto.Query` struct.",
  "expanded": null,
  "astNote": "`p in Product` is the operator `in`. `p.stock` is a call of `.` with no arguments. The macro reads these nodes as a query, so `p` is never a variable that holds a value."
 }
];
const READINGS = {
 "block": [
  {
   "code": "if x, do: 2",
   "reading": "if(x, [do: 2])",
   "result": "returns: 2",
   "bad": false
  },
  {
   "code": "if x do 2 end",
   "reading": "if(x, [do: 2])",
   "result": "returns: 2",
   "bad": false
  },
  {
   "code": "if x do: 2",
   "reading": "if(x([do: 2]))",
   "result": "the compile fails:\nerror: undefined function if/1 (there is no such import)",
   "bad": true
  },
  {
   "code": "IO.inspect if x do 2 end",
   "reading": "IO.inspect(if(x), [do: 2])",
   "result": "the compile fails:\nerror: undefined function if/1 (there is no such import)",
   "bad": true
  },
  {
   "code": "IO.inspect(if x do 2 end)",
   "reading": "IO.inspect(if(x, [do: 2]))",
   "result": "prints: 2\nreturns: 2",
   "bad": false
  },
  {
   "code": "IO.inspect if(x, do: 2)",
   "reading": "IO.inspect(if(x, [do: 2]))",
   "result": "prints: 2\nreturns: 2",
   "bad": false
  }
 ],
 "parens": [
  {
   "code": "IO.puts \"a\" <> \"b\"",
   "reading": "IO.puts(\"a\" <> \"b\")",
   "result": "prints: ab\nreturns: :ok",
   "bad": false
  },
  {
   "code": "String.upcase \"abc\" |> String.reverse()",
   "reading": "String.upcase(\"abc\" |> String.reverse())",
   "result": "returns: \"CBA\"",
   "bad": false
  },
  {
   "code": "Enum.map [1, 2], fn n -> n * 2 end |> Enum.sum()",
   "reading": "Enum.map([1, 2], fn n -> n * 2 end |> Enum.sum())",
   "result": "raises:\n** (Protocol.UndefinedError) protocol Enumerable not implemented for Function, only anonymous functions of arity 2 are enumerable.",
   "bad": true
  },
  {
   "code": "Enum.map([1, 2], fn n -> n * 2 end) |> Enum.sum()",
   "reading": "(Enum.map([1, 2], fn n -> n * 2 end)) |> Enum.sum()",
   "result": "returns: 6",
   "bad": false
  },
  {
   "code": "Enum.sum Enum.map [1, 2], fn n -> n * 2 end",
   "reading": "Enum.sum(Enum.map([1, 2], fn n -> n * 2 end))",
   "result": "returns: 6",
   "bad": false
  }
 ]
};
const BRANCHES = {"function:": {"code": "MyIf.function_if condition do\n  IO.puts(\"then branch ran\")\n  :then\nelse\n  IO.puts(\"else branch ran\")\n  :else\nend", "printed": "then branch ran\nelse branch ran", "value": ":else"}, "function:true": {"code": "MyIf.function_if condition do\n  IO.puts(\"then branch ran\")\n  :then\nelse\n  IO.puts(\"else branch ran\")\n  :else\nend", "printed": "then branch ran\nelse branch ran", "value": ":then"}, "kernel:": {"code": "if condition do\n  IO.puts(\"then branch ran\")\n  :then\nelse\n  IO.puts(\"else branch ran\")\n  :else\nend", "printed": "else branch ran", "value": ":else"}, "kernel:true": {"code": "if condition do\n  IO.puts(\"then branch ran\")\n  :then\nelse\n  IO.puts(\"else branch ran\")\n  :else\nend", "printed": "then branch ran", "value": ":then"}, "macro:": {"code": "MyIf.macro_if condition do\n  IO.puts(\"then branch ran\")\n  :then\nelse\n  IO.puts(\"else branch ran\")\n  :else\nend", "printed": "else branch ran", "value": ":else"}, "macro:true": {"code": "MyIf.macro_if condition do\n  IO.puts(\"then branch ran\")\n  :then\nelse\n  IO.puts(\"else branch ran\")\n  :else\nend", "printed": "then branch ran", "value": ":then"}};
const KEYWORD = [{"code": "[separator: \" / \"]", "ok": true, "long": "[{:separator, \" / \"}]", "get": "nil", "map": "%{separator: \" / \"}", "join": "\"pen / ink / cap\"", "joinBad": false}, {"code": "[separator: \" / \", limit: 2]", "ok": true, "long": "[{:separator, \" / \"}, {:limit, 2}]", "get": "2", "map": "%{limit: 2, separator: \" / \"}", "join": "\"pen / ink\"", "joinBad": false}, {"code": "[{:limit, 2}, separator: \"-\"]", "ok": true, "long": "[{:limit, 2}, {:separator, \"-\"}]", "get": "2", "map": "%{limit: 2, separator: \"-\"}", "join": "\"pen-ink\"", "joinBad": false}, {"code": "[limit: 2, limit: 1]", "ok": true, "long": "[{:limit, 2}, {:limit, 1}]", "get": "2", "map": "%{limit: 1}", "join": "** (ArgumentError) duplicate keys [:limit] in [limit: 2, limit: 1]", "joinBad": true}, {"code": "[sep: \"/\"]", "ok": true, "long": "[{:sep, \"/\"}]", "get": "nil", "map": "%{sep: \"/\"}", "join": "** (ArgumentError) unknown keys [:sep] in [sep: \"/\"], the allowed keys are: [:separator, :limit]", "joinBad": true}, {"code": "[separator: \"-\", {:limit, 2}]", "ok": false, "error": "unexpected expression after keyword list. Keyword lists must always come last in lists and maps."}];
const DOT = {"values": [{"text": "String", "key": "module"}, {"text": "%{upcase: \"UP\"}", "key": "map"}, {"text": "%URI{}", "key": "struct"}, {"text": "&String.upcase/1", "key": "fun"}, {"text": "nil", "key": "nil"}], "forms": [{"text": "x.upcase", "key": "field"}, {"text": "x.upcase()", "key": "call0"}, {"text": "x.upcase(\"a\")", "key": "call1"}, {"text": "x.(\"a\")", "key": "anon"}, {"text": "x[:upcase]", "key": "access"}], "cells": {"fun:access": {"ok": false, "text": "** (FunctionClauseError) no function clause matching in Access.get/3", "warnings": []}, "fun:anon": {"ok": true, "text": "\"A\"", "warnings": []}, "fun:call0": {"ok": false, "text": "** (ArgumentError) you attempted to apply a function named :upcase on &String.upcase/1. If you are using Kernel.apply/3, make sure the module is an atom. If you are using the dot syntax, such as module.function(), make sure the left-hand side of the dot is an atom representing a module", "warnings": []}, "fun:call1": {"ok": false, "text": "** (ArgumentError) you attempted to apply a function on &String.upcase/1. Modules (the first argument of apply) must always be an atom", "warnings": []}, "fun:field": {"ok": false, "text": "** (BadMapError) expected a map, got: &String.upcase/1", "warnings": []}, "map:access": {"ok": true, "text": "\"UP\"", "warnings": []}, "map:anon": {"ok": false, "text": "** (BadFunctionError) expected a function, got: %{upcase: \"UP\"}", "warnings": []}, "map:call0": {"ok": true, "text": "\"UP\"", "warnings": ["using module.function() notation (with parentheses) to fetch map field :upcase is deprecated, you must remove the parentheses: map.field"]}, "map:call1": {"ok": false, "text": "** (ArgumentError) you attempted to apply a function named :upcase on a map/struct. If you are using Kernel.apply/3, make sure the module is an atom. If you are using the dot syntax, ensure there are no parentheses after the field name, such as map.upcase", "warnings": []}, "map:field": {"ok": true, "text": "\"UP\"", "warnings": []}, "module:access": {"ok": false, "text": "** (FunctionClauseError) no function clause matching in Access.get/3", "warnings": []}, "module:anon": {"ok": false, "text": "** (BadFunctionError) expected a function, got: String", "warnings": []}, "module:call0": {"ok": false, "text": "** (UndefinedFunctionError) function String.upcase/0 is undefined or private", "warnings": []}, "module:call1": {"ok": true, "text": "\"A\"", "warnings": []}, "module:field": {"ok": false, "text": "** (UndefinedFunctionError) function String.upcase/0 is undefined or private", "warnings": ["using map.field notation (without parentheses) to invoke function String.upcase() is deprecated, you must add parentheses instead: remote.function()"]}, "nil:access": {"ok": true, "text": "nil", "warnings": []}, "nil:anon": {"ok": false, "text": "** (BadFunctionError) expected a function, got: nil", "warnings": []}, "nil:call0": {"ok": false, "text": "** (UndefinedFunctionError) function nil.upcase/0 is undefined", "warnings": []}, "nil:call1": {"ok": false, "text": "** (UndefinedFunctionError) function nil.upcase/1 is undefined", "warnings": []}, "nil:field": {"ok": false, "text": "** (BadMapError) expected a map, got: nil", "warnings": []}, "struct:access": {"ok": false, "text": "** (UndefinedFunctionError) function URI.fetch/2 is undefined (URI does not implement the Access behaviour)", "warnings": []}, "struct:anon": {"ok": false, "text": "** (BadFunctionError) expected a function, got: %URI{scheme: nil, userinfo: nil, host: nil, port: nil, path: nil, query: nil, fragment: nil}", "warnings": []}, "struct:call0": {"ok": false, "text": "** (ArgumentError) you attempted to apply a function named :upcase on %URI{scheme: nil, userinfo: nil, host: nil, port: nil, path: nil, query: nil, fragment: nil}. If you are using Kernel.apply/3, make sure the module is an atom. If you are using the dot syntax, such as module.function(), make sure the left-hand side of the dot is an atom representing a module", "warnings": []}, "struct:call1": {"ok": false, "text": "** (ArgumentError) you attempted to apply a function on %URI{scheme: nil, userinfo: nil, host: nil, port: nil, path: nil, query: nil, fragment: nil}. Modules (the first argument of apply) must always be an atom", "warnings": []}, "struct:field": {"ok": false, "text": "** (KeyError) key :upcase not found in: %URI{scheme: nil, userinfo: nil, host: nil, port: nil, path: nil, query: nil, fragment: nil}", "warnings": []}}};
const CAPTURE = [{"code": "&String.upcase/1", "ok": true, "long": "fn text -> String.upcase(text) end", "arity": 1, "type": ":external", "inspect": "&String.upcase/1", "call": "f.(\"ann\")", "result": "\"ANN\"", "same": true}, {"code": "&String.upcase(&1)", "ok": true, "long": "fn text -> String.upcase(text) end", "arity": 1, "type": ":external", "inspect": "&String.upcase/1", "call": "f.(\"ann\")", "result": "\"ANN\"", "same": true}, {"code": "&(&1 * 2)", "ok": true, "long": "fn x -> x * 2 end", "arity": 1, "type": ":local", "inspect": "#Function<...>", "call": "f.(21)", "result": "42", "same": true}, {"code": "&(&1 + &2)", "ok": true, "long": "fn a, b -> a + b end", "arity": 2, "type": ":external", "inspect": "&:erlang.+/2", "call": "f.(1, 2)", "result": "3", "same": true}, {"code": "&(&2 - &1)", "ok": true, "long": "fn a, b -> b - a end", "arity": 2, "type": ":local", "inspect": "#Function<...>", "call": "f.(1, 10)", "result": "9", "same": true}, {"code": "&{&1, &2}", "ok": true, "long": "fn a, b -> {a, b} end", "arity": 2, "type": ":local", "inspect": "#Function<...>", "call": "f.(1, 2)", "result": "{1, 2}", "same": true}, {"code": "& &1", "ok": true, "long": "fn x -> x end", "arity": 1, "type": ":local", "inspect": "#Function<...>", "call": "f.(:same)", "result": ":same", "same": true}, {"code": "&(&2 + 1)", "ok": false, "error": "capture argument &2 cannot be defined without &1 (you cannot skip arguments, all arguments must be numbered)"}, {"code": "&(1 + 2)", "ok": false, "error": "invalid args for &, expected one of:\n\n  * &Mod.fun/arity to capture a remote function, such as &Enum.map/2\n  * &fun/arity to capture a local or imported function, such as &is_atom/1\n  * &some_code(&1, ...) containing at least one argument as &1, such as &List.flatten(&1)\n\nGot: 1 + 2"}, {"code": "&(&1 + &(&1))", "ok": false, "error": "nested captures are not allowed. You cannot define a function using the capture operator & inside another function defined via &. Got invalid nested capture: & &1"}];
const TRUTHY = [{"value": "nil", "elixir": [{"expr": "nil || \"default\"", "ok": true, "text": "\"default\""}, {"expr": "!nil", "ok": true, "text": "true"}, {"expr": "nil or \"default\"", "ok": false, "text": "** (BadBooleanError) expected a boolean on left-side of \"or\", got: nil"}, {"expr": "if nil, do: \"then\", else: \"else\"", "ok": true, "text": "\"else\""}], "python": [{"expr": "None or \"default\"", "text": "'default'"}, {"expr": "not None", "text": "True"}, {"expr": "\"then\" if None else \"else\"", "text": "'else'"}]}, {"value": "false", "elixir": [{"expr": "false || \"default\"", "ok": true, "text": "\"default\""}, {"expr": "!false", "ok": true, "text": "true"}, {"expr": "false or \"default\"", "ok": true, "text": "\"default\""}, {"expr": "if false, do: \"then\", else: \"else\"", "ok": true, "text": "\"else\""}], "python": [{"expr": "False or \"default\"", "text": "'default'"}, {"expr": "not False", "text": "True"}, {"expr": "\"then\" if False else \"else\"", "text": "'else'"}]}, {"value": "0", "elixir": [{"expr": "0 || \"default\"", "ok": true, "text": "0"}, {"expr": "!0", "ok": true, "text": "false"}, {"expr": "0 or \"default\"", "ok": false, "text": "** (BadBooleanError) expected a boolean on left-side of \"or\", got: 0"}, {"expr": "if 0, do: \"then\", else: \"else\"", "ok": true, "text": "\"then\""}], "python": [{"expr": "0 or \"default\"", "text": "'default'"}, {"expr": "not 0", "text": "True"}, {"expr": "\"then\" if 0 else \"else\"", "text": "'else'"}]}, {"value": "\"\"", "elixir": [{"expr": "\"\" || \"default\"", "ok": true, "text": "\"\""}, {"expr": "!\"\"", "ok": true, "text": "false"}, {"expr": "\"\" or \"default\"", "ok": false, "text": "** (BadBooleanError) expected a boolean on left-side of \"or\", got: \"\""}, {"expr": "if \"\", do: \"then\", else: \"else\"", "ok": true, "text": "\"then\""}], "python": [{"expr": "'' or \"default\"", "text": "'default'"}, {"expr": "not ''", "text": "True"}, {"expr": "\"then\" if '' else \"else\"", "text": "'else'"}]}, {"value": "[]", "elixir": [{"expr": "[] || \"default\"", "ok": true, "text": "[]"}, {"expr": "![]", "ok": true, "text": "false"}, {"expr": "[] or \"default\"", "ok": false, "text": "** (BadBooleanError) expected a boolean on left-side of \"or\", got: []"}, {"expr": "if [], do: \"then\", else: \"else\"", "ok": true, "text": "\"then\""}], "python": [{"expr": "[] or \"default\"", "text": "'default'"}, {"expr": "not []", "text": "True"}, {"expr": "\"then\" if [] else \"else\"", "text": "'else'"}]}, {"value": "\"Ann\"", "elixir": [{"expr": "\"Ann\" || \"default\"", "ok": true, "text": "\"Ann\""}, {"expr": "!\"Ann\"", "ok": true, "text": "false"}, {"expr": "\"Ann\" or \"default\"", "ok": false, "text": "** (BadBooleanError) expected a boolean on left-side of \"or\", got: \"Ann\""}, {"expr": "if \"Ann\", do: \"then\", else: \"else\"", "ok": true, "text": "\"then\""}], "python": [{"expr": "'Ann' or \"default\"", "text": "'Ann'"}, {"expr": "not 'Ann'", "text": "False"}, {"expr": "\"then\" if 'Ann' else \"else\"", "text": "'then'"}]}, {"value": "true", "elixir": [{"expr": "true || \"default\"", "ok": true, "text": "true"}, {"expr": "!true", "ok": true, "text": "false"}, {"expr": "true or \"default\"", "ok": true, "text": "true"}, {"expr": "if true, do: \"then\", else: \"else\"", "ok": true, "text": "\"then\""}], "python": [{"expr": "True or \"default\"", "text": "True"}, {"expr": "not True", "text": "False"}, {"expr": "\"then\" if True else \"else\"", "text": "'then'"}]}];
const MATCH = {"clauses": ["[head | tail] ->", "%{name: name} ->", "\"GET \" <> path ->", "{:ok, result} ->", "^expected ->", "<<size::8, rest::binary>> ->", "_ ->"], "values": [{"value": "[1, 2, 3]", "clause": 1, "binds": "head = 1, tail = [2, 3]"}, {"value": "[]", "clause": 7, "binds": "no new name"}, {"value": "%{name: \"Ann\", role: :admin}", "clause": 2, "binds": "name = \"Ann\""}, {"value": "\"GET /users\"", "clause": 3, "binds": "path = \"/users\""}, {"value": "{:ok, 42}", "clause": 4, "binds": "result = 42"}, {"value": "1", "clause": 5, "binds": "no new name"}, {"value": "<<3, \"abc\">>", "clause": 6, "binds": "size = 3, rest = \"abc\""}, {"value": ":error", "clause": 7, "binds": "no new name"}]};

const tokens = s => s.match(/\s+|:[A-Za-z_][\w?!]*|[A-Za-z_][\w?!]*:(?!:)|[A-Za-z_][\w?!.]*|"(?:[^"\\]|\\.)*"|\d+|./g) || [];
const marked = (before, after) => {
  const a = tokens(before);
  const b = tokens(after);
  const table = Array.from({length: a.length + 1}, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const added = new Array(b.length).fill(true);
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) { added[j] = false; i += 1; j += 1; }
    else if (table[i + 1][j] >= table[i][j + 1]) i += 1;
    else j += 1;
  }
  let html = '';
  let open = false;
  b.forEach((t, j) => {
    const on = added[j] && !/^\s+$/.test(t);
    if (on && !open) { html += '<mark>'; open = true; }
    if (!on && open && !/^\s+$/.test(t)) { html += '</mark>'; open = false; }
    html += esc(t);
  });
  return open ? `${html}</mark>` : html;
};

let lForm = 0;
let lStep = 0;
const lDraw = () => {
  const f = FORMS[lForm];
  const last = f.steps.length;
  lStep = Math.max(0, Math.min(lStep, last));
  const names = [...f.steps.map(s => s.name), 'Tree'];
  $('#l-flow').innerHTML = names.map((n, i) => `<li class="${i === lStep ? 'on' : i < lStep ? 'done' : ''}">${esc(n)}</li>`).join('');
  const code = $('#l-code');
  if (lStep < last) {
    const s = f.steps[lStep];
    $('#l-title').textContent = lStep === 0 ? 'The written form' : `Step ${lStep}: ${s.name.replace(/^\d · /, '')}`;
    code.innerHTML = lStep === 0 ? esc(s.code) : marked(f.steps[lStep - 1].code, s.code);
    $('#l-note').innerHTML = fmt(s.note);
    $('#l-callee').hidden = true;
  } else {
    $('#l-title').textContent = 'The tree that the parser makes';
    code.textContent = f.ast;
    $('#l-note').innerHTML = fmt(f.astNote);
    const callee = $('#l-callee');
    callee.hidden = false;
    callee.innerHTML = `<p><b>After the parser:</b> ${fmt(f.callee)}</p>` +
      (f.expanded ? `<p class="lnext">The macro returns this code:</p><div class="code"><pre><code class="lang-elixir">${esc(f.expanded)}</code></pre></div>` : '');
  }
  $('#l-count').textContent = `Step ${lStep + 1} of ${last + 1}`;
  $('#l-prev').disabled = lStep === 0;
  $('#l-next').disabled = lStep === last;
};
const lPick = id => {
  const i = FORMS.findIndex(f => f.id === id);
  if (i < 0) return;
  lForm = i;
  lStep = 0;
  for (const b of $$('#l-list button')) b.setAttribute('aria-pressed', String(b.dataset.l === id));
  lDraw();
};
if ($('#explorer')) {
  const groups = [...new Set(FORMS.map(f => f.group))];
  $('#l-list').innerHTML = groups.map(g => `<p class="lgroup">${esc(g)}</p>` + FORMS.filter(f => f.group === g).map(f => `<button type="button" data-l="${esc(f.id)}" aria-pressed="${f.id === FORMS[0].id}">${esc(f.label)}</button>`).join('')).join('');
  seg($('#l-list'), 'data-l', lPick);
  $('#l-prev').addEventListener('click', () => { lStep -= 1; lDraw(); });
  $('#l-next').addEventListener('click', () => { lStep += 1; lDraw(); });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-pick]');
    if (a) lPick(a.dataset.pick);
  });
  lDraw();
}

let brKind = 'function';
let brCond = 'true';
const BR_VERDICT = {
  function: 'Both branches ran before the call. The function returned the correct value, but the other branch printed its line too.',
  macro: 'Only one branch ran. The macro put a `case` in place of the call, and the `case` ran one clause.',
  kernel: 'Only one branch ran. `if` is a macro in `Kernel`, and it works the same way as `macro_if`.'
};
const brDraw = () => {
  const d = BRANCHES[`${brKind}:${brCond === 'true' ? 'true' : ''}`];
  $('#br-code').textContent = `condition = ${brCond}\n\n${d.code}`;
  $('#br-out').innerHTML = cells([['Printed', d.printed || '(nothing)'], ['Returned', d.value]]);
  $('#br-v').innerHTML = fmt(BR_VERDICT[brKind]);
};
if ($('#br')) {
  seg($('#br'), 'data-k', v => { brKind = v; brDraw(); });
  seg($('#br'), 'data-c', v => { brCond = v; brDraw(); });
  brDraw();
}

const readingWidget = (root, rows) => {
  if (!root) return;
  const opts = $('.ropts', root);
  opts.innerHTML = rows.map((r, i) => `<button type="button" data-r="${i}" aria-pressed="${i === 0}">${esc(r.code)}</button>`).join('');
  const draw = i => {
    const r = rows[i];
    $('.rout', root).innerHTML = cells([['You write', r.code], ['The parser reads', r.reading], ['Result', r.result, r.bad ? 'bad' : '']]);
  };
  seg(opts, 'data-r', v => draw(Number(v)));
  draw(0);
};
readingWidget($('#blk'), READINGS.block);
readingWidget($('#par'), READINGS.parens);

const kwDraw = i => {
  const k = KEYWORD[i];
  const out = $('#kw-out');
  out.innerHTML = k.ok
    ? cells([['The long form', k.long], ['Keyword.get(options, :limit)', k.get], ['Map.new(options)', k.map], ['Listing.join(~w(pen ink cap), options)', k.join, k.joinBad ? 'bad' : '']])
    : cells([['The parser', k.error, 'bad']]);
};
if ($('#kw')) {
  $('#kw-opts').innerHTML = KEYWORD.map((k, i) => `<button type="button" data-kw="${i}" aria-pressed="${i === 0}">${esc(k.code)}</button>`).join('');
  seg($('#kw-opts'), 'data-kw', v => kwDraw(Number(v)));
  kwDraw(0);
}

let dotValue = DOT.values[0].key;
let dotForm = DOT.forms[0].key;
const dotDraw = () => {
  const c = DOT.cells[`${dotValue}:${dotForm}`];
  const v = DOT.values.find(x => x.key === dotValue).text;
  const f = DOT.forms.find(x => x.key === dotForm).text;
  const out = $('#dot-out');
  out.textContent = [`x = ${v}`, f, ...c.warnings.map(w => `warning: ${w}`), c.ok ? `#=> ${c.text}` : c.text].join('\n');
  out.classList.toggle('bad', !c.ok);
};
if ($('#dot')) {
  $('#dot-v').innerHTML = DOT.values.map((x, i) => `<button type="button" data-dv="${x.key}" aria-pressed="${i === 0}">x = ${esc(x.text)}</button>`).join('');
  $('#dot-f').innerHTML = DOT.forms.map((x, i) => `<button type="button" data-df="${x.key}" aria-pressed="${i === 0}">${esc(x.text)}</button>`).join('');
  seg($('#dot-v'), 'data-dv', v => { dotValue = v; dotDraw(); });
  seg($('#dot-f'), 'data-df', v => { dotForm = v; dotDraw(); });
  dotDraw();
}

const capDraw = i => {
  const c = CAPTURE[i];
  $('#cap-out').innerHTML = c.ok
    ? cells([['The same function with fn', c.long], ['Arity', String(c.arity)], ['Function.info(f, :type)', `{:type, ${c.type}}`], ['inspect(f)', c.inspect], ['A call', `${c.call}\n#=> ${c.result}`]])
    : cells([['The compile fails', c.error, 'bad']]);
};
if ($('#cap')) {
  $('#cap-opts').innerHTML = CAPTURE.map((c, i) => `<button type="button" data-cp="${i}" aria-pressed="${i === 0}">${esc(c.code)}</button>`).join('');
  seg($('#cap-opts'), 'data-cp', v => capDraw(Number(v)));
  capDraw(0);
}

const truthyDraw = i => {
  const t = TRUTHY[i];
  const block = rows => rows.map(r => `${r.expr}\n#=> ${r.text}`).join('\n\n');
  $('#tr-out').innerHTML = cells([['Elixir', block(t.elixir)], ['Python 3.14', block(t.python)]]);
};
if ($('#tr')) {
  $('#tr-opts').innerHTML = TRUTHY.map((t, i) => `<button type="button" data-tv="${i}" aria-pressed="${i === 0}">${esc(t.value)}</button>`).join('');
  seg($('#tr-opts'), 'data-tv', v => truthyDraw(Number(v)));
  truthyDraw(0);
}

const clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const timeModel = (compile, start, call) => {
  const s = Math.max(start, compile);
  const c = Math.max(call, s);
  return {compile, start: s, call: c, compiledAt: compile, now: c, pythonNow: s};
};
const timeDraw = () => {
  const m = timeModel(Number($('#tm-compile').value), Number($('#tm-start').value), Number($('#tm-call').value));
  $('#tm-start').value = m.start;
  $('#tm-call').value = m.call;
  $('#tm-compile-v').textContent = clock(m.compile);
  $('#tm-start-v').textContent = clock(m.start);
  $('#tm-call-v').textContent = clock(m.call);
  $('#tm-out').innerHTML = cells([
    ['Stamp.compiled_at()', `${clock(m.compiledAt)}\nThe value of @compiled_at from mix compile.`],
    ['Stamp.now()', `${clock(m.now)}\nThe default argument runs at the call.`],
    ['now() in Python', `${clock(m.pythonNow)}\nThe default ran when Python ran the def statement, at the start.`]
  ]);
};
if ($('#tm')) {
  for (const id of ['#tm-compile', '#tm-start', '#tm-call']) $(id).addEventListener('input', timeDraw);
  timeDraw();
}

const matchDraw = i => {
  const v = MATCH.values[i];
  $('#mt-list').innerHTML = MATCH.clauses.map((c, j) => {
    const n = j + 1;
    const [cls, state] = n < v.clause ? ['miss', 'no match'] : n === v.clause ? ['hit', 'match'] : ['skip', 'not tried'];
    return `<li class="${cls}"><span class="k">${n}</span><span>${esc(c)}</span><span class="s">${state}</span></li>`;
  }).join('');
  $('#mt-out').textContent = `case ${v.value} do ... end runs clause ${v.clause}: ${v.binds}.`;
};
if ($('#mt')) {
  $('#mt-opts').innerHTML = MATCH.values.map((v, i) => `<button type="button" data-mv="${i}" aria-pressed="${i === 0}">${esc(v.value)}</button>`).join('');
  seg($('#mt-opts'), 'data-mv', v => matchDraw(Number(v)));
  matchDraw(0);
}
}
