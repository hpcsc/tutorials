import json
import re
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
    .monos { font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace; font-size: 10.5px; }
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


def badge(svg, cx, cy, n):
    svg.add(f'<circle cx="{cx}" cy="{cy}" r="10" class="dot-bad"/>')
    svg.text(cx, cy + 4, str(n), "dot-t", "middle")


def lines(svg, x, y, texts, cls="", step=16, anchor=None):
    for i, t in enumerate(texts):
        svg.text(x, y + i * step, t, cls, anchor)


script = (out_dir.parent / "app.js").read_text()
DATA = json.loads(re.search(r"^const DATA = (.*);$", script, re.M).group(1))
rows = {row["name"]: row for row in DATA["desk"]["table"]}
queue = rows["Depot.Mailer"]["queue"]
quotes_kb = round(rows["Depot.Quotes"]["memory"] / 1024)
rate_reds = rows["Depot.RateTable"]["reductions"]
file_reds = rows[":file_server_2"]["reductions"]
parcels = rows["Depot.Parcel"]["count"]
rates = {r["function"]: r["per_second"] for r in DATA["trace"]["rates"]}
busy_calls = rates["Depot.RateTable.handle_info/2"]
dbg_lines = DATA["trace"]["dbg"]["printed"]
recon_lines = DATA["trace"]["recon"]["printed"]
big = DATA["mailbox"]["runs"][-1]


def n(value):
    return f"{value:,}"


# 1. The supervision tree of the example
s = Svg(
    956, 470,
    "The supervision tree of the example node Depot, with its three problems.",
    f"The supervision tree of the example node. Depot.Supervisor, with the strategy one_for_one, has six children: the Registry Depot.Parcels, the DynamicSupervisor Depot.ParcelSupervisor with about {parcels} Depot.Parcel processes under it, Depot.RateTable, Depot.Quotes, Depot.Mailer and Depot.Traffic. Every 10 ms, Depot.Traffic starts a parcel, calls Depot.Quotes for a price and casts a message to Depot.Mailer. Problem 1 is on Depot.Mailer: it calls Depot.MailServer.send_email/2, which takes 20 ms for each email, so its mailbox grows. Problem 2 is on Depot.Quotes: its cache keeps one entry for each request, because the key holds the time of the request. Problem 3 is on Depot.RateTable: it reads the rates file through :file_server_2, the file does not exist, and it tries again at once, with no delay. Depot.RateTable owns the ETS table :depot_rates, and Depot.Quotes reads the rates from it.",
)
s.text(24, 32, "The supervision tree of the example node", "title")
s.text(24, 52, "Six children under Depot.Supervisor. A red number marks the process of each problem. A dashed arrow is a message or a call.", "lead")
s.box(380, 72, 196, 44, "app", 8)
s.text(478, 92, "Depot.Supervisor", "monob", "middle")
s.text(478, 108, "one_for_one", "s m", "middle")
xs = [24, 176, 328, 480, 632, 784]
w = 146
children = [
    ("Depot.Parcels", "Registry"),
    ("Depot.ParcelSupervisor", "DynamicSupervisor"),
    ("Depot.RateTable", "GenServer"),
    ("Depot.Quotes", "GenServer"),
    ("Depot.Mailer", "GenServer"),
    ("Depot.Traffic", "GenServer"),
]
s.path(f"M478,116 L478,136 M{xs[0] + w / 2},136 L{xs[-1] + w / 2},136", "tree")
for x, (name, kind) in zip(xs, children):
    s.path(f"M{x + w / 2},136 L{x + w / 2},156", "tree")
    cls = "badbox" if name in ("Depot.RateTable", "Depot.Quotes", "Depot.Mailer") else "you"
    s.box(x, 156, w, 56, cls, 8)
    s.text(x + w / 2, 180, name, "monos" if len(name) > 19 else "mono", "middle")
    s.text(x + w / 2, 198, kind, "s m", "middle")
badge(s, xs[4] + w - 4, 158, 1)
badge(s, xs[3] + w - 4, 158, 2)
badge(s, xs[2] + w - 4, 158, 3)

x = xs[1]
s.path(f"M{x + w / 2},212 L{x + w / 2},262", "tree")
for k in (2, 1, 0):
    s.box(x + k * 5, 262 + k * 5, w - 10, 46, "you", 6)
s.text(x + w / 2 - 5, 282, "Depot.Parcel", "mono", "middle")
s.text(x + w / 2 - 5, 300, f"× {parcels}", "s m", "middle")
s.text(x + w / 2, 336, "each stops 2 s after its start", "s m", "middle")

x = xs[2]
s.box(x, 262, w, 44, "lib", 6)
s.text(x + w / 2, 282, ":file_server_2", "mono", "middle")
s.text(x + w / 2, 298, "part of OTP", "s m", "middle")
s.path(f"M{x + 26},212 L{x + 26},258", "edge-bad", "arrow-bad")
s.text(x + 32, 236, "File.read/1", "label")
s.path(f"M{x + 122},262 L{x + 122},216", "edge-bad", "arrow-bad")
s.text(x + 20, 326, "no file: try again at once", "s bad")

x = xs[3]
s.box(x, 262, w, 44, "lib", 6)
s.text(x + w / 2, 282, ":depot_rates", "mono", "middle")
s.text(x + w / 2, 298, "ETS, owner RateTable", "s m", "middle")
s.path(f"M{x + w / 2},212 L{x + w / 2},258", "edge-m", "arrow-m")
s.text(x + w / 2 + 6, 238, "rate/1", "label")
s.text(x + 20, 326, "cache: one entry", "s bad")
s.text(x + 20, 342, "for each request", "s bad")

x = xs[4]
s.box(x, 262, w, 44, "module", 6)
s.text(x + w / 2, 282, "Depot.MailServer", "mono", "middle")
s.text(x + w / 2, 298, "20 ms for each email", "s m", "middle")
s.path(f"M{x + w / 2},212 L{x + w / 2},258", "edge", "arrow")
s.text(x + w / 2 + 6, 238, "send_email/2", "label")

x = xs[5]
s.box(x, 262, w, 92, "gen", 6)
lines(s, x + 10, 282, ["every 10 ms:", "start a parcel,", "call Depot.Quotes,", "cast to Depot.Mailer"], "s")

s.path("M24,372 L932,372", "divider")
badge(s, 36, 398, 1)
s.text(54, 402, "Emails arrive late: 100 casts arrive each second, and the Mailer sends 50 emails each second.", "s")
badge(s, 36, 424, 2)
s.text(54, 428, "The memory grows: each cache key holds the time of the request, so no key repeats.", "s")
badge(s, 36, 450, 3)
s.text(54, 454, "The CPU is busy: the rates file does not exist, and the process reads it again at once after each failure.", "s")
s.write("depot-tree.svg")


# 2. A remote shell
s = Svg(
    956, 420,
    "A remote shell: your node reads the lines, the target node runs them.",
    "Two computers. On the left, your computer runs the node ops@127.0.0.1 from the command iex --name ops@127.0.0.1 --cookie COOKIE --remsh depot@127.0.0.1. Its group leader reads the keys and prints each result in your terminal. On the right, the server runs epmd on port 4369 and the node depot@127.0.0.1 with the IEx shell process and the application. Step 1: ops asks epmd for the port of the name depot. Step 2: ops opens a TCP connection to that port, and both nodes check that they have the same cookie. Step 3: ops starts an IEx shell process on depot. Step 4: each line that you type goes to that shell process, and depot runs it. Step 5: each result and each IO.puts goes back to the group leader on ops. The shell process runs inside depot, so System.halt/0 in the shell stops depot, and the end of the input of the shell stops depot too.",
)
s.text(24, 32, "A remote shell: your node reads the lines, the target node runs them", "title")
s.text(24, 52, "The two nodes connect with Erlang distribution. The numbers give the order of the steps.", "lead")
s.box(24, 72, 330, 300, "frame", 10)
s.text(40, 96, "Your computer", "head")
s.box(40, 106, 298, 64, "you", 6)
s.text(52, 124, "$ iex --name ops@127.0.0.1", "mono")
s.text(52, 141, "      --cookie COOKIE", "mono")
s.text(52, 158, "      --remsh depot@127.0.0.1", "mono")
s.box(40, 190, 298, 150, "app", 8)
s.text(56, 214, "node ops@127.0.0.1", "monob")
s.box(56, 228, 266, 56, "you", 6)
s.text(68, 248, "the group leader", "b")
s.text(68, 266, "reads the keys, prints each result", "s m")
s.text(56, 312, "No application runs here.", "s m")
s.text(56, 328, "The terminal belongs to this node.", "s m")

s.box(602, 72, 330, 300, "frame", 10)
s.text(618, 96, "The server", "head")
s.box(618, 110, 298, 46, "lib", 6)
s.text(630, 130, "epmd, port 4369", "monob")
s.text(630, 146, "depot → the port of the node", "s m")
s.box(618, 190, 298, 150, "app", 8)
s.text(634, 214, "node depot@127.0.0.1", "monob")
s.box(634, 228, 266, 44, "badbox", 6)
s.text(646, 246, "IEx shell process", "b")
s.text(646, 262, "runs each line here", "s m")
s.box(634, 282, 266, 44, "you", 6)
s.text(646, 300, "Depot.Mailer, Depot.Quotes, …", "mono")
s.text(646, 316, "the application", "s m")

s.path("M338,128 L614,128", "edge-m", "arrow-m")
s.text(476, 120, "1  where is depot?", "label", "middle")
s.path("M338,206 L630,206", "edge", "arrow")
s.text(476, 198, "2  TCP, same cookie on both", "label", "middle")
s.path("M338,236 L630,236", "edge", "arrow")
s.text(476, 230, "3  start an IEx shell", "label", "middle")
s.path("M322,262 L630,256", "edge", "arrow")
s.text(476, 252, "4  each line", "label", "middle")
s.path("M634,268 L326,276", "edge", "arrow")
s.text(476, 290, "5  each result, each IO.puts", "label", "middle")
s.text(24, 396, "The shell process runs inside depot. System.halt/0 in this shell stops depot. The end of the input stops depot too.", "s bad")
s.write("remote-shell.svg")


# 3. :sys.get_state/1 and the mailbox
s = Svg(
    956, 340,
    ":sys.get_state/1 is a message, and it waits behind the mailbox.",
    f"The process Depot.Mailer handles one message at a time, and each message takes 20 ms in Depot.MailServer.send_email/2. Its mailbox holds {big['queue']} notify messages. :sys.get_state/1 puts the message {{:system, from, :get_state}} at the end of the mailbox. The Mailer reaches it only after all messages before it: {big['queue']} × 20 ms, about {round(big['queue'] * 20 / 1000)} seconds. The caller waits 5 seconds, then exits with time out. The Mailer continues, and it still handles the request later. Process.info(pid, :message_queue_len) does not use the mailbox. In the example, it returned in {big['info_us']} microseconds.",
)
s.text(24, 32, ":sys.get_state/1 waits behind the mailbox", "title")
s.text(24, 52, f"The example sent {big['requested']} messages to Depot.Mailer, then asked for its state.", "lead")
s.box(24, 84, 170, 70, "badbox", 8)
s.text(109, 108, "Depot.Mailer", "monob", "middle")
s.text(109, 126, "handles one message", "s m", "middle")
s.text(109, 142, "20 ms each", "s m", "middle")
s.text(214, 78, "the mailbox, oldest message first", "s m")
cells = ['{:notify, "P1", 1125}', '{:notify, "P2", 1125}', "…"]
x = 214
for c in cells:
    cw = 156 if c != "…" else 50
    s.box(x, 88, cw, 30, "you", 4)
    s.text(x + cw / 2, 108, c, "mono", "middle")
    x += cw + 6
s.box(x, 88, 196, 30, "hl", 4)
s.box(x, 88, 196, 30, "off", 4)
s.text(x + 98, 108, "{:system, from, :get_state}", "mono", "middle")
s.text(x + 98, 136, f"message {big['queue'] + 1}", "s b", "middle")
s.path("M214,103 L198,103", "edge", "arrow")

s.text(24, 190, "Time for the caller of :sys.get_state/1", "head")
x0, x1 = 24, 932
scale = (x1 - x0) / 6000
s.path(f"M{x0},230 L{x1},230", "edge-m")
for t in range(0, 7):
    x = x0 + t * 1000 * scale
    s.path(f"M{x},224 L{x},236", "edge-m")
    s.text(x, 252, f"{t} s", "s m", "middle")
need = big["queue"] * 20
s.box(x0, 202, need * scale, 14, "okbox", 3)
s.text(x0 + 6, 213, f"{big['queue']} messages × 20 ms = {n(need)} ms", "s")
tx = x0 + 5000 * scale
s.path(f"M{tx},196 L{tx},244", "edge-bad")
s.text(tx - 6, 276, "5 s: the call exits with time out", "s bad", "end")
s.text(tx + 6, 276, "the Mailer continues", "s m")
s.box(24, 296, 908, 30, "you", 6)
s.text(36, 316, f"Process.info(pid, :message_queue_len) does not use the mailbox. In the example, it returned in {big['info_us']} µs.", "s")
s.write("get-state-mailbox.svg")


# 4. The path of a trace
s = Svg(
    956, 370,
    "A trace: the BEAM sends a trace message for each call, and the tracer prints each one.",
    f"A trace needs two settings: a trace flag on the processes, with :dbg.p/2, and a trace pattern on the function, with :dbg.tp/2 or :dbg.tpl/4. Then, for each call of Depot.RateTable.handle_info/2 by Depot.RateTable, the BEAM sends a trace message to the tracer process. The function gets {n(busy_calls)} calls in one second. Top lane, :dbg with no limit: the tracer formats each message and writes a line to your shell. In one second, the example printed {n(dbg_lines)} lines, until :dbg.stop/0. Bottom lane, :recon_trace.calls/2 with a limit of 10: the tracer counts the messages, prints {recon_lines} lines and turns the trace off.",
)
s.text(24, 32, "A trace sends a message for each call", "title")
s.text(24, 52, "The flag selects the processes, and the pattern selects the functions. The tracer writes each message to your shell.", "lead")
s.box(24, 84, 200, 120, "badbox", 8)
s.text(124, 108, "Depot.RateTable", "monob", "middle")
s.text(124, 128, "trace flag :c", "s", "middle")
s.text(124, 146, "calls", "s m", "middle")
s.text(124, 162, "handle_info/2", "mono", "middle")
s.text(124, 180, "trace pattern", "s", "middle")
s.text(124, 196, f"{n(busy_calls)} calls in 1 s", "s b", "middle")
s.path("M224,144 L300,144", "edge", "arrow")
s.text(262, 136, "BEAM", "label", "middle")
s.box(304, 84, 184, 120, "lib", 8)
s.text(396, 108, "trace messages", "b", "middle")
lines(s, 316, 132, ["{:trace, pid, :call,", " {Depot.RateTable,", "  :handle_info, args}}"], "mono", 15)
s.path("M488,120 C532,120 532,104 572,104", "edge-bad", "arrow-bad")
s.path("M488,168 C532,168 532,250 572,250", "edge", "arrow")
s.box(576, 72, 356, 90, "badbox", 8)
s.text(592, 96, ":dbg, no limit", "monob")
s.text(592, 116, "the tracer formats each message", "s")
s.text(592, 134, "and writes one line to your shell", "s")
s.text(592, 152, f"{n(dbg_lines)} lines in 1 s, until :dbg.stop()", "s bad")
s.box(576, 206, 356, 90, "okbox", 8)
s.text(592, 230, ":recon_trace.calls/2, limit 10", "monob")
s.text(592, 250, "the tracer counts the messages", "s")
s.text(592, 268, "and turns the trace off at the limit", "s")
s.text(592, 286, f"{recon_lines} lines, then the trace stops", "s ok")
s.text(24, 236, "Set the flag:", "s b")
s.text(24, 254, ":dbg.p(pid, [:c])", "mono")
s.text(24, 280, "Set the pattern:", "s b")
s.text(24, 298, ":dbg.tp(Depot.RateTable, :handle_info, 2, [])", "mono")
s.text(24, 342, "A trace has no limit until you stop it. Without a limit, each matched call writes a line, and a busy function writes thousands of lines each second.", "s bad")
s.write("trace-path.svg")


# 5. From the symptom to the cause
s = Svg(
    956, 470,
    "From the symptom to the cause in four steps, for each of the three problems.",
    f"A table with four rows and three columns. The rows are the four steps of an inspection: the whole node, all processes sorted by one key, one process, and one function or one line of code. The columns are the three problems. Emails arrive late: the symptom comes from the customers; :recon.proc_count(:message_queue_len, 3) puts Depot.Mailer first with {n(queue)} messages; Process.info/2 shows it in Depot.MailServer.send_email/2; :recon_trace.calls/2 shows 20 ms for each email, so 50 emails each second for 100 parcels each second. The memory grows: :erlang.memory/0 shows the memory of the processes; :recon.proc_count(:memory, 3) puts Depot.Quotes first with {n(quotes_kb)} KB; :sys.get_state/1 shows thousands of entries; each key holds :at, the time of the request. The CPU is busy: the operating system shows one busy core; :recon.proc_window(:reductions, 3, 1000) puts Depot.RateTable first with {n(rate_reds)} reductions in one second, and :file_server_2 second with {n(file_reds)}; Process.info/2 shows a call from File.read/1, and :sys.get_state/1 shows millions of failures; the code sends :refresh again at once, with no delay.",
)
s.text(24, 32, "From the symptom to the cause", "title")
s.text(24, 52, "Go from the whole node to one process, then to one function. Each step uses the result of the step before it.", "lead")
cols = [208, 450, 692]
cw = 236
heads = ["Emails arrive late", "The memory grows", "The CPU is busy"]
for i, (x, h) in enumerate(zip(cols, heads)):
    badge(s, x + 14, 82, i + 1)
    s.text(x + 30, 86, h, "head")
levels = [
    ("The node", [":erlang.memory/0,", "the OS"]),
    ("All processes", [":recon.proc_count/2,", ":recon.proc_window/3"]),
    ("One process", ["Process.info/2,", ":sys.get_state/1"]),
    ("One function", [":recon_trace.calls/2,", "the code"]),
]
cells = [
    [["The customers see it.", "The node looks normal."], ["The processes use more", "memory each minute."], ["The OS shows one busy", "core of the CPU."]],
    [["Depot.Mailer is first:", f"{n(queue)} messages"], ["Depot.Quotes is first:", f"{n(quotes_kb)} KB"], ["Depot.RateTable is first:", f"{n(rate_reds)} reductions in 1 s"]],
    [["It waits in", "MailServer.send_email/2."], ["The cache has thousands", "of entries."], ["It calls File.read/1.", "It failed millions of times."]],
    [["20 ms for each email:", "50 emails for 100 parcels."], ["Each key holds :at,", "the time of the request."], ["After a failure, it sends", ":refresh at once."]],
]
for r, (name, tool) in enumerate(levels):
    y = 104 + r * 88
    s.box(24, y, 172, 76, "lib", 8)
    s.text(36, y + 26, name, "b")
    lines(s, 36, y + 46, tool, "s m")
    for c, x in enumerate(cols):
        s.box(x, y, cw, 76, "okbox" if r == 3 else "you", 8)
        lines(s, x + 12, y + 30, cells[r][c], "s")
    if r < 3:
        s.path(f"M110,{y + 76} L110,{y + 88}", "edge", "arrow")
s.write("symptom-to-cause.svg")


# 6. Two versions of a module
s = Svg(
    956, 360,
    "The BEAM keeps two versions of each module: current and old. A third load kills the processes that still run the oldest version.",
    "Three stages from left to right. Stage 1, load version 1 of Depot.Waiter: the current version is 1, and there is no old version. A process calls Depot.Waiter.wait/0 and waits in receive, in version 1. Stage 2, load version 2: version 2 is current, and version 1 is old. The process still runs version 1, because it waits inside a function of version 1. :erlang.check_process_code/2 returns true, and :code.soft_purge/1 returns false. A call with the module name, such as Depot.Waiter.version(), runs version 2. Stage 3, load version 3: before the load, the BEAM purges version 1, and it kills each process that still runs it. The process stops with the reason :killed. Version 3 is current, and version 2 is old. A GenServer calls its callbacks with the module name, so it moves to the new version at its next message.",
)
s.text(24, 32, "Two versions of one module", "title")
s.text(24, 52, "A test of the example loads Depot.Waiter three times while a process waits inside version 1.", "lead")
stages = [
    ("1  Load version 1", "1", "none", "waits in version 1", "you"),
    ("2  Load version 2", "2", "1", "still runs version 1", "gen"),
    ("3  Load version 3", "3", "2", "killed: reason :killed", "badbox"),
]
for i, (title, current, old, proc, cls) in enumerate(stages):
    x = 24 + i * 308
    s.box(x, 72, 292, 218, "frame", 10)
    s.text(x + 16, 96, title, "head")
    s.box(x + 16, 110, 124, 50, "okbox", 6)
    s.text(x + 78, 130, "current", "s m", "middle")
    s.text(x + 78, 150, f"version {current}", "monob", "middle")
    s.box(x + 152, 110, 124, 50, "you" if old != "none" else "off", 6)
    s.text(x + 214, 130, "old", "s m", "middle")
    s.text(x + 214, 150, f"version {old}" if old != "none" else "none", "monob" if old != "none" else "s m", "middle")
    s.box(x + 16, 182, 260, 52, cls, 6)
    s.text(x + 28, 202, "a process in receive", "s b")
    s.text(x + 28, 222, proc, "s bad" if i == 2 else "s")
    if i < 2:
        s.path(f"M{x + 292},180 L{x + 308},180", "edge", "arrow")
s.text(40, 258, "Depot.Waiter.wait/0", "mono")
s.text(348, 258, "check_process_code: true", "mono")
s.text(348, 276, "soft_purge: false", "mono")
s.text(656, 258, "the BEAM purges version 1", "s")
s.text(656, 276, "before the load", "s")
s.text(24, 316, "A call with the module name, such as Depot.Waiter.version(), runs the current version. A local call stays in its version.", "s")
s.text(24, 336, "A GenServer calls its callbacks with the module name, so it moves to the new version at its next message.", "s")
s.write("two-versions.svg")
