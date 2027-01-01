from pathlib import Path
from xml.sax.saxutils import escape

out_dir = Path(__file__).resolve().parent.parent.parent / "images"

style = """  <style>
    .bg { fill: #FFFFFF; }
    text { font-family: "IBM Plex Sans", "Segoe UI", system-ui, -apple-system, sans-serif; font-size: 12.5px; fill: #16201B; }
    .title { font-size: 17px; font-weight: 600; }
    .lead { font-size: 12px; fill: #5A6861; }
    .head { font-size: 12.5px; font-weight: 600; }
    .b { font-weight: 600; }
    .m { fill: #5A6861; }
    .s { font-size: 11px; }
    .mono { font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace; font-size: 11.5px; }
    .monob { font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace; font-size: 12px; font-weight: 600; }
    .ok { fill: #14705A; font-weight: 600; }
    .bad { fill: #A33A2A; font-weight: 600; }
    .label { font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace; font-size: 11px; paint-order: stroke; stroke: #FFFFFF; stroke-width: 5px; stroke-linejoin: round; }

    .you { fill: #FFFFFF; stroke: #16201B; stroke-width: 1.3; }
    .gen { fill: #EEF1F5; stroke: #5A6577; stroke-width: 1.3; stroke-dasharray: 5 3; }
    .lib { fill: #E6EAF0; stroke: #3B4656; stroke-width: 1.3; }
    .module { fill: #ECEFED; stroke: #5A6861; stroke-width: 1.3; }
    .app { fill: #DDEBF7; stroke: #2F5E8C; stroke-width: 1.6; }
    .agg { fill: #FFF4C2; stroke: #9A7B00; stroke-width: 1.3; }
    .pm { fill: #F1ECF7; stroke: #7A5A9A; stroke-width: 1.3; }
    .rm { fill: #DBF1E2; stroke: #2E8753; stroke-width: 1.3; }
    .event { fill: #FFE0C0; stroke: #B44E12; stroke-width: 1.3; }
    .okbox { fill: #E3F4EA; stroke: #2E8753; stroke-width: 1.3; }
    .badbox { fill: #FBE5E5; stroke: #BF3434; stroke-width: 1.3; }
    .off { fill: none; stroke: #93A199; stroke-width: 1.2; stroke-dasharray: 4 3; }
    .frame { fill: none; stroke: #5A6577; stroke-width: 1.2; stroke-dasharray: 6 4; }
    .window { fill: #FBE5E5; stroke: none; }
    .dot-ok { fill: #2E8753; }
    .dot-bad { fill: #BF3434; }
    .dot-t { font-size: 11px; font-weight: 600; fill: #FFFFFF; }
    .tree { stroke: #93A199; stroke-width: 1.3; fill: none; }

    .edge { stroke: #16201B; stroke-width: 1.5; fill: none; }
    .edge-m { stroke: #5A6861; stroke-width: 1.3; fill: none; stroke-dasharray: 4 3; }
    .edge-bad { stroke: #A33A2A; stroke-width: 1.5; fill: none; stroke-dasharray: 5 4; }
    .ah { fill: #16201B; }
    .ah-m { fill: #5A6861; }
    .ah-bad { fill: #A33A2A; }

    .hl { fill: #FFF1C2; }
    .divider { stroke: #93A199; stroke-width: 1.3; stroke-dasharray: 6 4; }
    .bracket { stroke: #5A6861; stroke-width: 1.3; fill: none; }

    @media (prefers-color-scheme: dark) {
      .hl { fill: #3A3416; }
      .bracket { stroke: #93A199; }
      .bg { fill: #151C19; }
      text { fill: #E2E9E5; }
      .lead, .m { fill: #93A199; }
      .ok { fill: #53C3A1; }
      .bad { fill: #E88C78; }
      .label { stroke: #151C19; }
      .you { fill: #151C19; stroke: #E2E9E5; }
      .gen { fill: #1E2530; stroke: #93A1B4; }
      .lib { fill: #232B36; stroke: #A9B4C4; }
      .module { fill: #1E2723; stroke: #93A199; }
      .app { fill: #172636; stroke: #7FB0DE; }
      .agg { fill: #332B0A; stroke: #E0C356; }
      .pm { fill: #2A2233; stroke: #B79BD6; }
      .rm { fill: #13261E; stroke: #6FC3A0; }
      .event { fill: #40260F; stroke: #F2A868; }
      .okbox { fill: #13261E; stroke: #6FC3A0; }
      .badbox { fill: #3A1A16; stroke: #E88C78; }
      .off { stroke: #5A6861; }
      .frame { stroke: #93A1B4; }
      .window { fill: #3A1A16; }
      .dot-ok { fill: #3E9C7C; }
      .dot-bad { fill: #C4574A; }
      .tree { stroke: #5A6861; }
      .edge { stroke: #E2E9E5; }
      .edge-m { stroke: #93A199; }
      .edge-bad { stroke: #E88C78; }
      .ah { fill: #E2E9E5; }
      .ah-m { fill: #93A199; }
      .ah-bad { fill: #E88C78; }
    }
  </style>
"""

defs = """  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="ah"/></marker>
    <marker id="arrow-m" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="ah-m"/></marker>
    <marker id="arrow-bad" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="ah-bad"/></marker>
  </defs>
"""


def attr(s):
    return escape(s, {'"': "&quot;"})


class Svg:
    def __init__(self, w, h, comment, label):
        self.w, self.h, self.comment, self.label = w, h, comment, label
        self.parts = [f'  <rect x="0" y="0" width="{w}" height="{h}" class="bg"/>']

    def add(self, s):
        self.parts.append("  " + s)

    def text(self, x, y, s, cls="", anchor=None):
        a = f' text-anchor="{anchor}"' if anchor else ""
        c = f' class="{cls}"' if cls else ""
        p = ' xml:space="preserve"' if s.startswith(" ") else ""
        self.add(f'<text x="{x}" y="{y}"{c}{a}{p}>{escape(s)}</text>')

    def box(self, x, y, w, h, cls, rx=6):
        self.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" class="{cls}"/>')

    def path(self, d, cls, marker=None):
        m = f' marker-end="url(#{marker})"' if marker else ""
        self.add(f'<path d="{d}" class="{cls}"{m}/>')

    def write(self, name):
        head = (
            '<?xml version="1.0" encoding="UTF-8"?>\n<!--\n  ' + self.comment + "\n-->\n"
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" width="{self.w}" height="{self.h}" role="img"\n'
            f'     aria-label="{attr(self.label)}">\n'
        )
        body = "\n".join(self.parts)
        open(f"{out_dir}/{name}", "w").write(head + style + defs + body + "\n</svg>\n")


# 0. One line and its long form
s = Svg(
    956, 262,
    "One line of Elixir above its long form: a name, a first argument and a list as the second argument.",
    "The line if ready, do: \"go\", else: \"wait\" above its long form if(ready, [{:do, \"go\"}, {:else, \"wait\"}]). Each part of the line is above the same part of the long form. The word if is the name of the call. The word ready is argument 1. The parts do: \"go\" and else: \"wait\" are two tuples in one list, and this list is argument 2.",
)
s.text(24, 32, "One line, one call", "title")
s.text(24, 52, "The short form leaves out the parentheses, the brackets and the braces. The values are the same.", "lead")
s.text(24, 100, "Short form", "head")
s.text(24, 176, "Long form", "head")
parts = [
    (130, 100, "if", "if(", "lib"),
    (262, 130, "ready,", "ready,", "app"),
    (424, 220, 'do: "go",', '[{:do, "go"},', "agg"),
    (676, 256, 'else: "wait"', '{:else, "wait"}])', "agg"),
]
for x, w, short, long, cls in parts:
    s.box(x, 78, w, 36, "you")
    s.text(x + w / 2, 101, short, "monob", "middle")
    s.path(f"M{x + w / 2},118 L{x + w / 2},150", "edge-m", "arrow-m")
    s.box(x, 154, w, 36, cls)
    s.text(x + w / 2, 177, long, "monob", "middle")
for x1, x2, name, what in [(130, 230, "the name", "a macro"), (262, 392, "argument 1", "the condition"),
                           (424, 932, "argument 2", "a list with two tuples")]:
    s.path(f"M{x1},200 L{x1},208 L{x2},208 L{x2},200", "bracket")
    s.text((x1 + x2) / 2, 228, name, "b", "middle")
    s.text((x1 + x2) / 2, 246, what, "s m", "middle")
s.write("one-call.svg")

# 1. Where each short form goes
s = Svg(
    956, 372,
    "Where each short form goes: the parser removes four of them, macros and the compiler handle the rest.",
    "Four stages from left to right: the source text, the parser, macro expansion and the compiler. The parser removes short forms 1 to 4: optional parentheses, keyword syntax, optional brackets and do-end blocks. It writes each operator as a call with the operator as its name, which is short form 5. Macro expansion runs if, def, the pipe and the DSL macros of libraries. The compiler finds the function behind each call that is left, for example Kernel.> for the operator >, and writes BEAM bytecode. This tutorial is about the parser, and the tutorial on macros is about macro expansion.",
)
s.text(24, 32, "Where each short form goes", "title")
s.text(24, 52, "The parser removes four short forms before any macro runs. Macros and the compiler handle the calls that are left.", "lead")
xs = [24, 260, 496, 732]
w = 200
names = [("Source text", "the code that you write", "module"), ("Parser", "text to AST", "app"),
         ("Macro expansion", "macros run: AST to AST", "lib"), ("Compiler", "AST to BEAM bytecode", "lib")]
s.path(f"M{xs[1]},94 L{xs[1]},86 L{xs[1] + w},86 L{xs[1] + w},94", "bracket")
s.text(xs[1] + w / 2, 78, "this tutorial", "b", "middle")
s.path(f"M{xs[2]},94 L{xs[2]},86 L{xs[2] + w},86 L{xs[2] + w},94", "bracket")
s.text(xs[2] + w / 2, 78, "the tutorial on macros", "b", "middle")
for i, (x, (n, sub, cls)) in enumerate(zip(xs, names)):
    s.box(x, 104, w, 60, cls)
    s.text(x + w / 2, 130, n, "b", "middle")
    s.text(x + w / 2, 147, sub, "s m", "middle")
    if i < 3:
        s.path(f"M{x + w + 4},134 L{xs[i + 1] - 4},134", "edge", "arrow")
col = [
    ["if count > 0 do", "  :some", "else", "  :none", "end", "", "IO.puts \"hi\"", "String.split(t, \",\", trim: true)"],
    [],
    [],
    [],
]
y0 = 192
for j, line in enumerate(col[0]):
    if line:
        s.text(xs[0] + 8, y0 + j * 18, line, "mono")
parser = [("removes", "b"), ("1  optional parentheses", "s"), ("2  keyword syntax", "s"), ("3  optional brackets", "s"),
          ("4  do … end blocks", "s"), ("writes", "b"), ("5  a > b as {:>, meta, [a, b]}", "mono")]
for j, (line, cls) in enumerate(parser):
    s.text(xs[1] + 8, y0 + j * 19, line, cls)
macro = [("runs the macros", "b"), ("if, unless, def, defmodule", "mono"), ("|>, &&, ||, <>, @, use", "mono"),
         ("scope, get, field, from, test", "mono"), ("each one returns other code", "s m")]
for j, (line, cls) in enumerate(macro):
    s.text(xs[2] + 8, y0 + j * 19, line, cls)
comp = [("finds each function", "b"), ("> is Kernel.>/2 (imported)", "mono"), ("for, case, & are special", "mono"),
        ("forms of the compiler", "s m"), ("writes .beam files", "s m")]
for j, (line, cls) in enumerate(comp):
    s.text(xs[3] + 8, y0 + j * 19, line, cls)
s.box(24, 332, 908, 30, "hl", 4)
s.text(36, 352, "Short forms 1 to 4 give the same tree as their long forms. An operator stays a call node until a macro expands it or the compiler finds its function.", "s")
s.write("where-short-forms-go.svg")

# 2. The block goes to the outermost call
s = Svg(
    956, 372,
    "A do-end block becomes the last argument of the outermost call without parentheses.",
    "Two parse trees for the same line. Top: IO.inspect if true do :a end. The do block attaches to the outermost call without parentheses, IO.inspect, which gets two arguments: if(true) and [do: :a]. The call if(true) has one argument, and the compile fails with undefined function if/1. Bottom: IO.inspect(if true do :a end). The parentheses close IO.inspect, so the block goes to if, which gets two arguments: true and [do: :a]. IO.inspect gets one argument and prints :a.",
)
s.text(24, 32, "The block goes to the outermost call without parentheses", "title")
s.text(24, 52, "The parser gives a do ... end block to the first call on the line that has no parentheses.", "lead")


def tree_panel(svg, x, code, root, kids, grand, verdict, verdict_cls, bad_kid=None):
    svg.box(x, 72, 440, 36, "you", 6)
    svg.text(x + 14, 95, code, "monob")
    svg.box(x + 150, 130, 140, 34, "lib")
    svg.text(x + 220, 152, root, "monob", "middle")
    n = len(kids)
    kxs = [x + 220] if n == 1 else [x + 110, x + 330]
    for kx, (k, cls) in zip(kxs, kids):
        svg.path(f"M{x + 220},164 L{kx},194", "tree")
        svg.box(kx - 75, 194, 150, 34, cls)
        svg.text(kx, 216, k, "mono", "middle")
    if grand:
        gx = kxs[0]
        for gx2, (g, cls) in zip([gx - 85, gx + 85], grand):
            svg.path(f"M{gx},228 L{gx2},258", "tree")
            svg.box(gx2 - 70, 258, 140, 34, cls)
            svg.text(gx2, 280, g, "mono", "middle")
    svg.text(x, 326, verdict, verdict_cls)


tree_panel(s, 24, "IO.inspect if true do :a end", "IO.inspect", [("if(true)", "badbox"), ("[do: :a]", "gen")], None,
           "error: undefined function if/1", "bad")
s.text(24, 346, "if got one argument. The block went to IO.inspect.", "s m")
s.path("M478,72 L478,352", "divider")
tree_panel(s, 492, "IO.inspect(if true do :a end)", "IO.inspect", [("if", "okbox")], [("true", "gen"), ("[do: :a]", "gen")],
           "prints :a and returns :a", "ok")
s.text(492, 346, "The parentheses close IO.inspect, so the block goes to if.", "s m")
s.write("block-goes-outermost.svg")

# 3. The dot decision
s = Svg(
    956, 430,
    "How Elixir reads x.name, x.name() and x.(1): the parentheses decide between a key and a call.",
    "A decision chart for the expression x.name. First question: what comes after the dot? A parenthesis directly after the dot, as in x.(1), calls an anonymous function. A name with parentheses, as in x.name(), means a call: if x holds a module, the function name/0 runs; if x holds a map, Elixir returns the value of the key and gives a deprecation warning. A name without parentheses, as in x.name, means a key: if x holds a map, Elixir returns the value of the key, or raises KeyError; if x holds a module, Elixir calls name/0 and gives a deprecation warning. Any other value raises BadMapError or an error about apply.",
)
s.text(24, 32, "The text after the dot decides", "title")
s.text(24, 52, "The text after the dot selects the meaning. When the compiler does not know the type of x, the check runs when the program runs.", "lead")
s.box(378, 70, 200, 40, "app")
s.text(478, 95, "What follows the dot?", "b", "middle")
cols = [
    (40, "x.(1)", "an anonymous function", [
        ("x holds a function", "the function runs", "okbox"),
        ("any other value", "BadFunctionError", "badbox"),
    ]),
    (348, "x.name()", "a call", [
        ("x holds a module", "name/0 runs", "okbox"),
        ("x holds a map", "the value, with a deprecation warning", "gen"),
        ("any other value", "an error: x is not a module", "badbox"),
    ]),
    (656, "x.name", "a key", [
        ("x holds a map", "the value, or KeyError", "okbox"),
        ("x holds a module", "name/0 runs, with a deprecation warning", "gen"),
        ("any other value", "BadMapError", "badbox"),
    ]),
]
for cx, code, meaning, outs in cols:
    s.path(f"M478,110 L{cx + 130},146", "edge", "arrow")
    s.box(cx, 150, 260, 46, "lib")
    s.text(cx + 130, 170, code, "monob", "middle")
    s.text(cx + 130, 187, meaning, "s m", "middle")
    for j, (when, result, cls) in enumerate(outs):
        y = 216 + j * 66
        s.path(f"M{cx + 130},{y - 20} L{cx + 130},{y}", "edge-m", "arrow-m")
        s.box(cx, y + 2, 260, 48, cls)
        s.text(cx + 12, y + 21, when, "b")
        s.text(cx + 12, y + 39, result, "s")
s.text(24, 418, "The parser writes x.name and x.name() as the same node. Only the metadata no_parens: true is different.", "s m")
s.write("dot-decision.svg")

# 4. A value from the compile
s = Svg(
    956, 360,
    "A module attribute keeps the value from the compile. A default argument runs at each call.",
    "A timeline with two machines. On the build machine at 10:00, mix compile runs the expression of @compiled_at and puts the value 10:00 into the code of compiled_at/0. The release goes to the production machine. At 12:00 and at 12:05, the calls of compiled_at() return 10:00, because the value is part of the code. The calls of now() return 12:00 and 12:05, because the default argument runs at each call. A note shows the Python contrast: a default argument in Python runs once, when the def statement runs.",
)
s.text(24, 32, "When does the expression run?", "title")
s.text(24, 52, "@compiled_at runs once, on the build machine. The default argument of now/1 runs at each call.", "lead")
s.box(24, 74, 300, 200, "module", 8)
s.text(40, 98, "Build machine", "head")
s.text(40, 126, "10:00  mix compile", "monob")
s.text(40, 150, "@compiled_at DateTime.utc_now()", "mono")
s.text(40, 170, "runs now, and gives 10:00", "s m")
s.box(40, 182, 268, 46, "hl", 4)
s.text(52, 201, "def compiled_at,", "mono")
s.text(52, 219, "  do: ~U[2026-12-05 10:00:00Z]", "mono")
s.text(40, 246, "The value is now part of the code.", "s m")
s.text(40, 264, "The .beam files go into a release.", "s m")
s.path("M328,174 L388,174", "edge", "arrow")
s.text(358, 164, "release", "s m", "middle")
s.box(392, 74, 540, 200, "rm", 8)
s.text(408, 98, "Production machine", "head")
rows = [("12:00", "Stamp.compiled_at()", "10:00", "Stamp.now()", "12:00"),
        ("12:05", "Stamp.compiled_at()", "10:00", "Stamp.now()", "12:05")]
s.text(408, 126, "time", "b")
s.text(470, 126, "call", "b")
s.text(660, 126, "returns", "b")
for j, (t, c1, r1, c2, r2) in enumerate(rows):
    y = 152 + j * 56
    s.text(408, y, t, "monob")
    s.text(470, y, c1, "mono")
    s.text(660, y, r1, "bad")
    s.text(712, y, "the time of the compile", "s m")
    s.text(470, y + 22, c2, "mono")
    s.text(660, y + 22, r2, "ok")
    s.text(712, y + 22, "the time of the call", "s m")
s.box(24, 294, 908, 50, "gen", 6)
s.text(40, 315, "Python is the other way around:", "b")
s.text(250, 315, "def now(at=datetime.datetime.now()): return at", "mono")
s.text(40, 334, "Python runs the default one time, when it runs the def statement. Each call of now() returns that same time.", "s")
s.write("compile-time-value.svg")

# 5. A router as calls
s = Svg(
    956, 380,
    "A Phoenix router is a list of macro calls with the short forms of the language.",
    "On the left, a Phoenix router as you write it: scope \"/\", ShopWeb do, with pipe_through :browser and get \"/\", PageController, :home inside the block. On the right, the same code as calls: scope(\"/\", ShopWeb, [do: block]), where the block holds pipe_through(:browser) and get(\"/\", PageController, :home). Arrows link each line to its call. Below, a note: each call is a macro of Phoenix.Router. The macros store the routes in a module attribute when the router compiles, and a before_compile hook writes the functions that match a request.",
)
s.text(24, 32, "A router is a list of calls", "title")
s.text(24, 52, "Each line of the DSL is a macro call. The block of scope is the value of the key :do.", "lead")
s.box(24, 76, 380, 176, "you", 8)
s.text(40, 100, "What you write", "head")
left = [("scope \"/\", ShopWeb do", 132), ("  pipe_through :browser", 168), ("  get \"/\", PageController, :home", 204), ("end", 236)]
for line, y in left:
    s.text(40, y, line, "mono")
s.box(470, 76, 462, 176, "gen", 8)
s.text(486, 100, "The calls that the parser makes", "head")
right = [("scope(\"/\", ShopWeb, [do: block])", 132), ("pipe_through(:browser)", 168), ("get(\"/\", PageController, :home)", 204)]
for line, y in right:
    x = 486 if line.startswith("scope") else 526
    s.text(x, y, line, "mono")
s.path("M512,150 L506,150 L506,210 L512,210", "bracket")
s.text(506, 236, "block: a :__block__ node with the two calls", "s m")
for (_, y1), (_, y2) in zip(left[:3], right):
    s.path(f"M408,{y1 - 4} L466,{y2 - 4}", "edge-m", "arrow-m")
s.box(24, 272, 908, 92, "lib", 8)
s.text(40, 296, "When the router compiles", "head")
s.text(40, 318, "scope, pipe_through and get are macros of Phoenix.Router. Each route macro adds the route to @phoenix_routes.", "s")
s.text(40, 338, "At the end of the module, the @before_compile hook reads the routes and writes __match_route__/3,", "s")
s.text(40, 356, "with one clause for each route. A request finds its route through a function clause.", "s")
s.write("router-as-calls.svg")
print(f"wrote the diagrams into {out_dir}")
