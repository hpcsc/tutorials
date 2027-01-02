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


MONO = 6.9


def seq(svg, x, y, pieces, cls="mono"):
    for text, is_value in pieces:
        width = len(text) * MONO
        if is_value:
            svg.box(x - 2, y - 13, width + 4, 18, "hl", 3)
        svg.text(x, y, text, cls)
        x += width


def seq_width(pieces):
    return sum(len(text) for text, _ in pieces) * MONO


def seq_centered(svg, cx, y, pieces, cls="mono"):
    seq(svg, cx - seq_width(pieces) / 2, y, pieces, cls)


# 1. Three patterns
s = Svg(
    956, 460,
    "Three patterns in Elixir code: a monoid combines, a functor maps, a monad binds.",
    "Three panels. Monoid, combine: two values in, one value of the same type out. (3 + 1) + 4 and 3 + (1 + 4) both give 8, and the identity element 0 changes nothing. The signatures are combine(m, m) :: m and empty() :: m. In Elixir: + and 0, <> and the empty string, ++ and the empty list, Totals.combine/2 and the empty map. Functor, map: change the values and keep the structure. Enum.map with a function that doubles turns [1, 2, 3] into [2, 4, 6]: three values in the same order. The signature is map(container(a), (a -> b)) :: container(b). In Elixir: Enum.map/2, Stream.map/2, Map.new/2 and Result.map/2. Monad, bind: chain steps that return a container. With the step Payment.parse/1, Result.map/2 turns {:ok, \"ann,1250\"} into the nested {:ok, {:ok, %Payment{}}}, and Result.bind/2 gives one container: {:ok, %Payment{}}. The signature is bind(container(a), (a -> container(b))) :: container(b). In Elixir: with, Result.bind/2, Enum.flat_map/2 and for.",
)
s.text(24, 32, "Three patterns in Elixir code", "title")
s.text(24, 52, "Each pattern has a function with a fixed signature, and rules for that function. The highlights show the groups for combine and the values for map.", "lead")
panels = [24, 330, 636]
for x0 in panels:
    s.box(x0, 72, 296, 368, "module", 8)

x0 = panels[1]
s.text(x0 + 16, 100, "Functor: map", "head")
s.text(x0 + 16, 120, "Change the values, keep the structure.", "s m")
cx = x0 + 70
s.box(cx - 50, 136, 100, 30, "you")
seq_centered(s, cx, 156, [("[", False), ("1", True), (", ", False), ("2", True), (", ", False), ("3", True), ("]", False)])
s.path(f"M{cx},170 L{cx},208", "edge", "arrow")
s.text(cx + 12, 194, "Enum.map(&(&1 * 2))", "mono")
s.box(cx - 50, 214, 100, 30, "you")
seq_centered(s, cx, 234, [("[", False), ("2", True), (", ", False), ("4", True), (", ", False), ("6", True), ("]", False)])
s.text(cx + 62, 234, "3 values, same order", "s m")

x0 = panels[0]
s.text(x0 + 16, 100, "Monoid: combine", "head")
s.text(x0 + 16, 120, "Two values in, one value of the same type out.", "s m")
for y, pieces, middle in [
    (158, [("(3 + 1)", True), (" + 4", False)], "4 + 4"),
    (194, [("3 + ", False), ("(1 + 4)", True)], "3 + 5"),
]:
    seq(s, x0 + 16, y, pieces)
    s.path(f"M{x0 + 100},{y - 4} L{x0 + 128},{y - 4}", "edge", "arrow")
    s.text(x0 + 136, y, middle, "mono")
    s.path(f"M{x0 + 180},{y - 4} L{x0 + 208},{y - 4}", "edge", "arrow")
    s.text(x0 + 216, y, "8", "monob")
s.text(x0 + 234, 180, "same", "ok")
s.path(f"M{x0 + 230},{150} L{x0 + 226},{150} L{x0 + 226},{190} L{x0 + 230},{190}", "bracket")
s.text(x0 + 16, 222, "The identity element 0 changes nothing:", "s m")
s.text(x0 + 16, 242, "0 + 3 == 3 + 0 == 3", "mono")

x0 = panels[2]
s.text(x0 + 16, 100, "Monad: bind", "head")
s.text(x0 + 16, 120, "Chain steps that return a container.", "s m")
s.box(x0 + 16, 134, 134, 28, "you")
s.text(x0 + 83, 153, '{:ok, "ann,1250"}', "mono", "middle")
s.text(x0 + 162, 142, "the step", "s m")
s.text(x0 + 162, 158, "Payment.parse/1", "mono")
s.text(x0 + 16, 188, "Result.map/2", "mono m")
s.text(x0 + 16 + 12 * MONO + 8, 188, "nests the containers", "s m")
s.box(x0 + 16, 196, 204, 28, "gen")
s.text(x0 + 118, 215, "{:ok, {:ok, %Payment{...}}}", "mono m", "middle")
s.text(x0 + 16, 248, "Result.bind/2", "monob")
s.text(x0 + 16 + 13 * 7.2 + 8, 248, "gives one container", "s ok")
s.box(x0 + 16, 256, 204, 28, "okbox")
s.text(x0 + 118, 275, "{:ok, %Payment{...}}", "mono", "middle")

signatures = [
    ["combine(m, m) :: m", "empty() :: m"],
    ["map(container(a), (a -> b))", "  :: container(b)"],
    ["bind(container(a),", "     (a -> container(b)))", "  :: container(b)"],
]
in_elixir = [
    (80, [["+ and 0", '<> and ""'], ["++ and []", "Totals.combine/2 and %{}"]]),
    (110, [["Enum.map/2", "Stream.map/2"], ["Map.new/2", "Result.map/2"]]),
    (50, [["with", "Result.bind/2"], ["for", "Enum.flat_map/2"]]),
]
for x0, sig, ex in zip(panels, signatures, in_elixir):
    s.path(f"M{x0 + 16},298 L{x0 + 280},298", "divider")
    s.text(x0 + 16, 318, "Signature", "s b")
    for j, line in enumerate(sig):
        s.text(x0 + 16, 336 + j * 16, line, "mono")
    s.text(x0 + 16, 390, "In Elixir", "s b")
    column, rows = ex
    for j, (first, second) in enumerate(rows):
        s.text(x0 + 16, 408 + j * 16, first, "mono")
        s.text(x0 + 16 + column, 408 + j * 16, second, "mono")
s.write("three-patterns.svg")


# 2. Functions are arrows between types
s = Svg(
    956, 510,
    "Functions are arrows between types. Composition joins two arrows, and the pipe can group its steps in any way.",
    "Top: three types, String.t(), a list of String.t() and non_neg_integer(). The arrow String.split/1 goes from the first type to the second, and the arrow length/1 goes from the second to the third. Function.identity/1 is a loop on the middle type: it returns its input. A long arrow below joins the first type to the third: fn text -> text |> String.split() |> length() end, the composition of the two arrows. Bottom: the pipeline text |> String.trim() |> String.split() |> length(), drawn twice. The first time, a frame groups String.trim() and String.split() into the named function words/1. The second time, a frame groups String.split() and length() into word_count/1. Any group of steps can become a named function, and the result does not change. For the text \"  a b c \", both forms return 3.",
)
s.text(24, 32, "Functions are arrows between types", "title")
s.text(24, 52, "In code, the objects of a category are types and the arrows are functions. The pipe joins the arrows.", "lead")
nodes = [(60, "String.t()"), (403, "[String.t()]"), (746, "non_neg_integer()")]
for x, name in nodes:
    s.box(x, 120, 150, 32, "lib")
    s.text(x + 75, 141, name, "monob", "middle")
s.path("M214,136 L399,136", "edge", "arrow")
s.text(306, 128, "String.split/1", "label", "middle")
s.path("M557,136 L742,136", "edge", "arrow")
s.text(650, 128, "length/1", "label", "middle")
s.path("M455,120 C443,82 515,82 503,118", "edge-m", "arrow-m")
s.text(478, 82, "Function.identity/1", "label", "middle")
s.path("M135,154 C135,214 821,214 821,158", "edge", "arrow")
s.text(478, 226, "fn text -> text |> String.split() |> length() end", "label", "middle")
s.text(478, 246, "Composition gives one arrow from two arrows. The identity arrow returns its input.", "s m", "middle")
s.path("M24,264 L932,264", "divider")
s.text(24, 292, "The pipe is associative: you can group its steps in any way", "head")


def pipe_row(svg, y, group, name, code):
    steps = [(40, 56, "text"), (140, 112, "String.trim()"), (296, 118, "String.split()"), (458, 74, "length()")]
    left, right = group
    fx0 = steps[left][0] - 6
    fx1 = steps[right][0] + steps[right][1] + 6
    svg.box(fx0, y - 8, fx1 - fx0, 44, "frame", 8)
    svg.text((fx0 + fx1) / 2, y + 54, name, "monob", "middle")
    for x, w, label in steps:
        svg.box(x, y, w, 28, "you")
        svg.text(x + w / 2, y + 19, label, "mono", "middle")
    for cx in [118, 274, 436]:
        svg.text(cx, y + 19, "|>", "mono m", "middle")
    for j, line in enumerate(code):
        svg.text(560, y + 6 + j * 18, line, "monob" if j == 0 else "mono")


pipe_row(s, 322, (1, 2), "words/1",
         ["text |> words() |> length()", "defp words(text),", "  do: text |> String.trim() |> String.split()"])
pipe_row(s, 402, (2, 3), "word_count/1",
         ["text |> String.trim() |> word_count()", "defp word_count(text),", "  do: text |> String.split() |> length()"])
s.box(24, 474, 908, 26, "hl", 4)
s.text(36, 491, "Any group of steps can become a named function. The result does not change. For the text \"  a b c \", both forms return 3.", "s")
s.write("pipe-composition.svg")


# 3. map keeps the structure
s = Svg(
    956, 436,
    "A functor map changes the values and keeps the structure of the container.",
    "Four rows show a value before and after the call of a map function. [1, 2, 3] with Enum.map(list, &(&1 * 2)) gives [2, 4, 6]: three values stay in the same order. %{\"ann\" => 1250, \"bob\" => 300} with Map.new(map, fn {k, v} -> {k, v * 2} end) gives %{\"ann\" => 2500, \"bob\" => 600}: the keys stay. {:ok, 1250} with Result.map(result, &(&1 * 2)) gives {:ok, 2500}: the tag :ok stays. {:error, :not_found} with the same call stays {:error, :not_found}, and the function does not run. A last row in red shows the trap: Enum.map(map, fn {k, v} -> {k, v * 2} end) on the same map gives [{\"ann\", 2500}, {\"bob\", 600}], a list. The structure changed, because Enum.map/2 is the map of lists, not of maps.",
)
s.text(24, 32, "map changes the values and keeps the structure", "title")
s.text(24, 52, "The highlighted parts are the values. map changes them. The rest is the structure of the container, and it stays.", "lead")
for x, head in [(24, "Before"), (376, "The call"), (492, "After"), (740, "What stays")]:
    s.text(x, 84, head, "head", "middle" if head == "The call" else None)


def map_row(svg, y, before, call, after, stays, after_cls="you", stays_cls="b"):
    svg.box(24, y, 236, 40, "you")
    seq_centered(svg, 142, y + 25, before)
    svg.box(492, y, 236, 40, after_cls)
    seq_centered(svg, 610, y + 25, after)
    if len(call) == 1:
        svg.text(376, y + 16, call[0], "mono", "middle")
        svg.path(f"M266,{y + 26} L486,{y + 26}", "edge", "arrow")
    else:
        svg.text(376, y + 6, call[0], "mono", "middle")
        svg.text(376, y + 21, call[1], "mono", "middle")
        svg.path(f"M266,{y + 31} L486,{y + 31}", "edge", "arrow")
    for j, line in enumerate(stays):
        svg.text(740, y + 18 + j * 17, line, stays_cls if j == 0 else "s")


ann_bob = [('%{"ann" => ', False), ("1250", True), (', "bob" => ', False), ("300", True), ("}", False)]
map_row(s, 96,
        [("[", False), ("1", True), (", ", False), ("2", True), (", ", False), ("3", True), ("]", False)],
        ["Enum.map(list, &(&1 * 2))"],
        [("[", False), ("2", True), (", ", False), ("4", True), (", ", False), ("6", True), ("]", False)],
        ["3 values in the same order"])
map_row(s, 158, ann_bob, ["Map.new(map, fn {k, v} ->", "{k, v * 2} end)"],
        [('%{"ann" => ', False), ("2500", True), (', "bob" => ', False), ("600", True), ("}", False)],
        ["the same keys"])
map_row(s, 220, [("{:ok, ", False), ("1250", True), ("}", False)], ["Result.map(result, &(&1 * 2))"],
        [("{:ok, ", False), ("2500", True), ("}", False)], ["the tag :ok"])
map_row(s, 282, [("{:error, :not_found}", False)], ["Result.map(result, &(&1 * 2))"],
        [("{:error, :not_found}", False)], ["all of it", "The function does not run."])
s.path("M24,342 L932,342", "divider")
s.text(24, 364, "The trap", "bad")
map_row(s, 374, ann_bob, ["Enum.map(map, fn {k, v} ->", "{k, v * 2} end)"],
        [('[{"ann", ', False), ("2500", True), ('}, {"bob", ', False), ("600", True), ("}]", False)],
        ["A list: the structure changed.", "Enum.map/2 is the map of lists,", "not of maps."], "badbox", "bad")
s.write("functor-keeps-structure.svg")


# 4. Split the work, then combine the parts
s = Svg(
    956, 478,
    "A monoid lets you split the work into chunks, compute each chunk in its own process, and combine the parts.",
    "Six payments from the lines ann,1250, bob,300, ann,450, cy,75, bob,1200 and ann,100. Enum.chunk_every(payments, 2) gives three chunks of two payments. Task.async_stream/2 runs Totals.of/1 on each chunk in its own process, and each process starts from the empty map. The three partial totals are %{\"ann\" => 1250, \"bob\" => 300}, %{\"ann\" => 450, \"cy\" => 75} and %{\"ann\" => 100, \"bob\" => 1200}. Enum.reduce/3 with Totals.combine/2, from the empty map, combines them into %{\"ann\" => 1800, \"bob\" => 1500, \"cy\" => 75}. This is correct because Totals.combine/2 is associative and the empty map changes nothing. Chunk sizes 1, 2, 4 and 6 give the same totals.",
)
s.text(24, 32, "Split the work, then combine the parts", "title")
s.text(24, 52, "Task.async_stream/2 runs Totals.of/1 on each chunk in its own process. Enum.reduce/3 combines the parts.", "lead")
s.text(40, 80, "Enum.chunk_every(payments, 2)", "mono")
s.text(40 + 29 * MONO + 8, 80, "gives three chunks of two payments.", "s m")
lanes = [40, 340, 640]
chunks = [('"ann,1250"', '"bob,300"'), ('"ann,450"', '"cy,75"'), ('"bob,1200"', '"ann,100"')]
partials = ['%{"ann" => 1250, "bob" => 300}', '%{"ann" => 450, "cy" => 75}', '%{"ann" => 100, "bob" => 1200}']
for i, (x0, pair, partial) in enumerate(zip(lanes, chunks, partials)):
    cx = x0 + 138
    s.box(x0, 90, 276, 56, "frame", 8)
    s.text(x0 + 10, 104, f"chunk {i + 1}", "s m")
    for j, line in enumerate(pair):
        s.box(x0 + 18 + j * 128, 110, 112, 26, "you")
        s.text(x0 + 74 + j * 128, 128, line, "mono", "middle")
    s.path(f"M{cx},146 L{cx},170", "edge", "arrow")
    s.box(x0 + 38, 174, 200, 44, "app")
    s.text(cx, 192, "Totals.of(chunk)", "monob", "middle")
    s.text(cx, 209, "one Task process, starts from %{}", "s m", "middle")
    s.path(f"M{cx},218 L{cx},240", "edge", "arrow")
    s.box(x0 + 20, 244, 236, 28, "module")
    s.text(cx, 263, partial, "mono", "middle")
for x_from, x_to in [(178, 420), (478, 478), (778, 536)]:
    s.path(f"M{x_from},272 L{x_to},314", "edge", "arrow")
s.box(268, 318, 420, 46, "lib")
s.text(478, 337, "Enum.reduce/3 with Totals.combine/2", "mono", "middle")
s.text(478, 354, "starts from %{}", "s m", "middle")
s.path("M478,364 L478,388", "edge", "arrow")
s.box(298, 392, 360, 28, "okbox")
s.text(478, 411, '%{"ann" => 1800, "bob" => 1500, "cy" => 75}', "monob", "middle")
s.box(24, 436, 908, 26, "hl", 4)
s.text(36, 453, "This is correct because Totals.combine/2 is associative and %{} changes nothing. Chunk sizes 1, 2, 4 and 6 give the same totals.", "s")
s.write("monoid-chunks.svg")


# 5. with: the ok path and the error path
s = Svg(
    956, 472,
    "with gives each ok value to the next step and stops at the first error.",
    "Two examples of Payment.parse/1, each with an ok path on top and an error path below. The steps are Payment.split/1, Payment.customer/1 and Payment.cents/1, then the result. Example 1, the input \"ann,1250\": split returns {:ok, {\"ann\", \"1250\"}}, customer returns {:ok, \"ann\"}, cents returns {:ok, 1250}, and the result is {:ok, %Payment{customer: \"ann\", cents: 1250}}. No step returns an error. Example 2, the input \"dan,500\": split returns {:ok, {\"dan\", \"500\"}}, then customer returns {:error, {:unknown_customer, \"dan\"}}. The error goes down to the error path and along it to the result, {:error, {:unknown_customer, \"dan\"}}. Payment.cents/1 does not run. Each step returns {:ok, value} or {:error, reason}. bind gives the value to the next step. An error goes to the end, and no other step runs.",
)
s.text(24, 32, "with gives each ok value to the next step and stops at the first error", "title")
s.text(24, 52, "Payment.parse/1 runs three steps. Each step gets the value inside the {:ok, value} of the step before it.", "lead")
cols = [206, 378, 550]
steps = ["Payment.split/1", "Payment.customer/1", "Payment.cents/1"]


def lanes_frame(svg, y0, title, line):
    svg.text(24, y0, title, "head")
    svg.box(24, y0 + 10, 908, 76, "okbox", 8)
    svg.box(24, y0 + 94, 908, 52, "window", 8)
    svg.text(32, y0 + 38, "ok path", "s ok")
    svg.text(32, y0 + 124, "error path", "s bad")
    svg.box(96, y0 + 20, 96, 28, "you")
    svg.text(144, y0 + 39, line, "mono", "middle")
    svg.path(f"M192,{y0 + 34} L{cols[0] + 6},{y0 + 34}", "edge", "arrow")


y0 = 84
lanes_frame(s, y0, "Example 1: each step returns {:ok, value}", '"ann,1250"')
outputs = ['{:ok, {"ann", "1250"}}', '{:ok, "ann"}', "{:ok, 1250}"]
for i, (c, step, out) in enumerate(zip(cols, steps, outputs)):
    s.box(c + 10, y0 + 20, 140, 28, "you")
    s.text(c + 80, y0 + 39, step, "mono", "middle")
    s.text(c + 80, y0 + 72, out, "mono", "middle")
    nxt = cols[i + 1] + 6 if i < 2 else 712
    s.path(f"M{c + 150},{y0 + 34} L{nxt},{y0 + 34}", "edge", "arrow")
s.box(716, y0 + 16, 208, 64, "you")
for j, line in enumerate(["{:ok,", '%Payment{customer: "ann",', "cents: 1250}}"]):
    s.text(726, y0 + 34 + j * 16, line, "mono ok")
s.text(cols[0], y0 + 125, "No step returns an error, so the error path stays empty.", "s m")

y0 = 262
lanes_frame(s, y0, "Example 2: Payment.customer/1 returns {:error, reason}", '"dan,500"')
s.box(cols[0] + 10, y0 + 20, 140, 28, "you")
s.text(cols[0] + 80, y0 + 39, steps[0], "mono", "middle")
s.text(cols[0] + 80, y0 + 72, '{:ok, {"dan", "500"}}', "mono", "middle")
s.path(f"M{cols[0] + 150},{y0 + 34} L{cols[1] + 6},{y0 + 34}", "edge", "arrow")
s.box(cols[1] + 10, y0 + 20, 140, 28, "you")
s.text(cols[1] + 80, y0 + 39, steps[1], "mono", "middle")
s.path(f"M{cols[1] + 80},{y0 + 48} L{cols[1] + 80},{y0 + 102}", "edge-bad", "arrow-bad")
s.box(cols[2] + 10, y0 + 20, 140, 28, "off")
s.text(cols[2] + 80, y0 + 39, steps[2], "mono m", "middle")
s.text(cols[2] + 80, y0 + 72, "does not run", "s m", "middle")
s.box(cols[1], y0 + 106, 272, 28, "badbox")
s.text(cols[1] + 136, y0 + 125, '{:error, {:unknown_customer, "dan"}}', "mono", "middle")
s.path(f"M{cols[1] + 272},{y0 + 120} L712,{y0 + 120}", "edge-bad", "arrow-bad")
s.box(716, y0 + 100, 208, 42, "badbox")
s.text(726, y0 + 117, "{:error,", "mono bad")
s.text(726, y0 + 133, '{:unknown_customer, "dan"}}', "mono bad")

s.box(24, 426, 908, 26, "hl", 4)
s.text(36, 443, "Each step returns {:ok, value} or {:error, reason}. bind gives the value to the next step. An error goes to the end, and no other step runs.", "s")
s.write("monad-two-paths.svg")


# 6. Add new payments to old totals
s = Svg(
    956, 420,
    "A monoid lets you keep the totals and add only the new payments.",
    "On Monday, Totals.of/1 turns the lines ann,1250 and bob,300 into %{\"ann\" => 1250, \"bob\" => 300}, the stored totals. On Tuesday, Totals.of/1 turns only the new lines ann,450 and cy,75 into %{\"ann\" => 450, \"cy\" => 75}. Totals.combine/2 joins the two maps into %{\"ann\" => 1700, \"bob\" => 300, \"cy\" => 75}, the totals after Tuesday. The rule is Totals.of(monday ++ tuesday) == Totals.combine(Totals.of(monday), Totals.of(tuesday)). The code does not read the payments of Monday again.",
)
s.text(24, 32, "Add new payments to old totals", "title")
s.text(24, 52, "Totals.of/1 turns ++ on lists into Totals.combine/2 on totals. Keep the totals, and add only the new payments.", "lead")
rows = [
    (82, "Monday", ('"ann,1250"', '"bob,300"'), '%{"ann" => 1250, "bob" => 300}'),
    (150, "Tuesday", ('"ann,450"', '"cy,75"'), '%{"ann" => 450, "cy" => 75}'),
]
for y, day, pair, totals in rows:
    s.text(24, y + 19, day, "head")
    for j, line in enumerate(pair):
        s.box(110 + j * 110, y, 100, 28, "you")
        s.text(160 + j * 110, y + 19, line, "mono", "middle")
    s.path(f"M{322},{y + 14} L{352},{y + 14}", "edge", "arrow")
    s.box(356, y - 4, 120, 36, "app")
    s.text(416, y + 19, "Totals.of/1", "monob", "middle")
    s.path(f"M{476},{y + 14} L{508},{y + 14}", "edge", "arrow")
    s.box(512, y, 230, 28, "module")
    s.text(627, y + 19, totals, "mono", "middle")
s.text(627, 127, "stored totals", "s m", "middle")
s.path("M742,96 L776,96 L776,238 L706,238", "edge", "arrow")
s.path("M627,178 L627,218", "edge", "arrow")
s.box(552, 222, 150, 32, "lib")
s.text(627, 243, "Totals.combine/2", "monob", "middle")
s.path("M627,254 L627,280", "edge", "arrow")
s.box(467, 284, 320, 28, "okbox")
s.text(627, 303, '%{"ann" => 1700, "bob" => 300, "cy" => 75}', "mono", "middle")
s.text(627, 330, "the totals after Tuesday", "s m", "middle")
for j, line in enumerate([
    "1. On Monday, store the totals.",
    "2. On Tuesday, compute the totals of the new payments only.",
    "3. Combine the two maps with Totals.combine/2.",
]):
    s.text(24, 232 + j * 20, line, "s m")
s.box(24, 350, 908, 50, "hl", 4)
s.text(36, 370, "Totals.of(monday ++ tuesday) == Totals.combine(Totals.of(monday), Totals.of(tuesday))", "mono")
s.text(36, 390, "The code does not read the payments of Monday again.", "s")
s.write("monoid-incremental.svg")


# 7. Two levels: values and containers
s = Svg(
    956, 412,
    "Values live on one level and containers on the level above. Result.ok/1, Result.map/2, Result.bind/2 and Result.all/1 move between them.",
    "Two horizontal bands: containers, {:ok, a} or {:error, reason}, on top, and values, a, below. Four columns. Result.ok/1 puts a value into a container: 1250 below goes up to {:ok, 1250}. Its signature is a -> result(a). Result.map/2 lifts a function: below, &(&1 * 2) turns 1250 into 2500. A dashed arrow labelled lift goes up to the same function in the top band, where Result.map turns {:ok, 1250} into {:ok, 2500}. Its signature is (a -> b) -> (result(a) -> result(b)). Result.bind/2 lifts a function that crosses the levels: Payment.parse/1 goes from \"ann,1250\" below up to {:ok, %Payment{...}} above, and in the top band Result.bind(&Payment.parse/1) turns {:ok, \"ann,1250\"} into {:ok, %Payment{...}}. Its signature is (a -> result(b)) -> (result(a) -> result(b)). Result.all/1 swaps two containers: in the top band, the list of results [{:ok, 1}, {:ok, 2}] becomes the result of a list {:ok, [1, 2]}. Enum.map/2 and then Result.all/1 is traverse. Its signature is [result(a)] -> result([a]).",
)
s.text(24, 32, "Two levels: values and containers", "title")
s.text(24, 52, "F# for Fun and Profit calls the two levels the normal world and the elevated world.", "lead")
TOP, BOT = 124, 270
s.box(24, TOP, 908, 126, "app", 8)
s.box(24, BOT, 908, 84, "module", 8)
s.text(32, TOP + 16, "containers: {:ok, a} or {:error, reason}", "s b")
s.text(32, BOT + 16, "values: a", "s b")
columns = [
    (24, 140, "Result.ok/1", ["puts a value", "into a container"], ["a -> result(a)"]),
    (176, 226, "Result.map/2", ["lifts a function"], ["(a -> b) ->", "  (result(a) -> result(b))"]),
    (414, 300, "Result.bind/2", ["lifts a function that crosses the levels"], ["(a -> result(b)) ->", "  (result(a) -> result(b))"]),
    (726, 206, "Result.all/1", ["swaps two containers"], ["[result(a)] -> result([a])"]),
]
for x0, w, name, sub, signature in columns:
    s.text(x0, 84, name, "monob")
    for j, line in enumerate(sub):
        s.text(x0, 100 + j * 14, line, "s m")
    for j, line in enumerate(signature):
        s.text(x0, 378 + j * 16, line, "mono")


def value_box(svg, x, y, w, text, cls="you"):
    svg.box(x, y, w, 24, cls)
    svg.text(x + w / 2, y + 17, text, "mono", "middle")


x0 = 24
value_box(s, x0 + 30, 200, 86, "{:ok, 1250}")
value_box(s, x0 + 49, 304, 48, "1250")
s.path(f"M{x0 + 73},304 L{x0 + 73},228", "edge", "arrow")

x0 = 176
value_box(s, x0 + 4, 200, 86, "{:ok, 1250}")
value_box(s, x0 + 136, 200, 86, "{:ok, 2500}")
s.text(x0 + 113, 176, "Result.map(", "mono", "middle")
s.text(x0 + 113, 190, "&(&1 * 2))", "mono", "middle")
s.path(f"M{x0 + 92},212 L{x0 + 132},212", "edge", "arrow")
value_box(s, x0 + 20, 304, 48, "1250")
value_box(s, x0 + 158, 304, 48, "2500")
s.text(x0 + 113, 298, "&(&1 * 2)", "mono", "middle")
s.path(f"M{x0 + 70},316 L{x0 + 154},316", "edge", "arrow")
s.path(f"M{x0 + 113},284 L{x0 + 113},218", "edge-m", "arrow-m")
s.text(x0 + 120, 244, "lift", "s b m")

x0 = 414
value_box(s, x0 + 8, 150, 128, '{:ok, "ann,1250"}')
s.text(x0 + 150, 160, "Result.bind(", "mono")
s.text(x0 + 150, 174, "&Payment.parse/1)", "mono")
s.path(f"M{x0 + 72},174 L{x0 + 72},220 L{x0 + 140},220", "edge", "arrow")
value_box(s, x0 + 144, 208, 150, "{:ok, %Payment{...}}")
value_box(s, x0 + 8, 304, 84, '"ann,1250"')
s.path(f"M{x0 + 60},304 L{x0 + 196},236", "edge", "arrow")
s.text(x0 + 112, 296, "Payment.parse/1", "label")

x0 = 726
s.text(x0 + 4, 150, "a list of results", "s m")
value_box(s, x0 + 4, 156, 152, "[{:ok, 1}, {:ok, 2}]")
s.path(f"M{x0 + 40},182 L{x0 + 40},198", "edge", "arrow")
s.text(x0 + 52, 195, "Result.all/1", "mono")
value_box(s, x0 + 4, 202, 104, "{:ok, [1, 2]}")
s.text(x0 + 4, 242, "a result of a list", "s m")
s.text(x0 + 4, 304, "Enum.map/2 and then", "s")
s.text(x0 + 4, 320, "Result.all/1 is traverse.", "s")
s.write("two-levels.svg")
