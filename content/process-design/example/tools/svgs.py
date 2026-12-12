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



def lines_in(svg, cx, y, h, lines):
    top = y + h / 2 - (len(lines) - 1) * 8 + 4
    for i, (text, cls) in enumerate(lines):
        svg.text(cx, top + i * 16, text, cls, "middle")


def labelled(svg, x, y, w, h, cls, lines, rx=6):
    svg.box(x, y, w, h, cls, rx)
    lines_in(svg, x + w / 2, y, h, lines)


def arrow(svg, x1, y1, x2, y2, cls="edge", marker="arrow"):
    svg.path(f"M{x1},{y1} L{x2},{y2}", cls, marker)


# 1. Five questions
s = Svg(
    956, 548,
    "Five questions decide whether code needs a process. Five answers of no give a module of functions.",
    "A decision diagram with five questions. Each question has a yes path to a tool and a no path to the next question. Work at the same time: a Task, or a process for each unit of work. State with its own lifetime: a GenServer that holds it, or an ETS table that a process owns. A failure that must stay inside one part: a process under a supervisor. Something that must happen at a time with no caller: a process with a timer. One owner of a resource: one process that owns it. If all five answers are no, the result is a module of functions that run in the process of the caller. Below, a note: most code of an application is in such modules, for example Exchange.Limit and Exchange.Money.",
)
s.text(24, 32, "Five questions before you start a process", "title")
s.text(24, 52, "Answer from the top. The first yes gives the tool. Five answers of no give a module of functions.", "lead")
questions = [
    ("Must work run at the same time as other work?", "Exchange: RateSource.fetch_all/0 fetches four rates at the same time",
     "Task, Task.async_stream/3", "or a process for each unit of work"),
    ("Must state stay between calls, with a lifetime of its own?", "Exchange: the rates in the table of RateTable",
     "A GenServer that holds the state", "or an ETS table that a process owns"),
    ("Must a failure stay inside one part?", "Exchange: one process for each user in UserLimit",
     "A process for that part", "under a supervisor"),
    ("Must something happen at a time, with no caller?", "Exchange: RateTable fetches the rates each minute",
     "A process with a timer", "Process.send_after/3"),
    ("Must one owner control a resource?", "Exchange: LimitTable owns the table of counters",
     "One process that owns it", "a table, a socket, a file, a port"),
]
for i, (question, example, tool, detail) in enumerate(questions):
    y = 76 + i * 76
    s.box(24, y, 470, 48, "you")
    s.text(40, y + 21, question, "head")
    s.text(40, y + 38, example, "s m")
    arrow(s, 494, y + 24, 580, y + 24)
    s.text(537, y + 18, "yes", "label", "middle")
    s.box(584, y, 348, 48, "app")
    s.text(600, y + 21, tool, "b")
    s.text(600, y + 38, detail, "s m")
    arrow(s, 110, y + 48, 110, y + 74, "edge-m", "arrow-m")
    s.text(120, y + 66, "no", "label")
s.box(24, 456, 908, 68, "okbox", 8)
s.text(40, 482, "No to all five: a module of functions", "head")
s.text(40, 502, "The functions run in the process of the caller. Most code of an application is here, for example Exchange.Limit, Exchange.Money and Exchange.Offer.", "s")
s.write("five-questions.svg")


# 2. One server queue
s = Svg(
    956, 470,
    "One server for all callers: each caller waits for the reads of the callers before it, and callers exit after 5,000 ms.",
    "Many callers on the left send a call to one server at the same moment. The messages wait in the mailbox of Exchange.LimitServer, which handles one message at a time. Each read of a plan takes the time W. The caller in position k waits about k times W: the first caller waits W, the second 2 W, the hundredth 100 W. A line at 5,000 ms marks the default timeout of GenServer.call/3. The callers after that line exit with a timeout, but their messages stay in the mailbox, and the server still reads their plans. The server finishes the last read at about the number of callers times W.",
)
s.text(24, 32, "One server: each caller waits for the callers before it", "title")
s.text(24, 52, "500 callers send at the same moment. Each read of a plan takes the time W, here 20 ms, and the server does one read at a time. The chart is the run of the example.", "lead")
callers = ["caller 1", "caller 2", "caller 3", "...", "caller 500"]
for i, name in enumerate(callers):
    y = 76 + i * 26
    if name == "...":
        s.text(74, y + 15, "...", "b", "middle")
        continue
    s.box(24, y, 100, 22, "you", 4)
    s.text(74, y + 15, name, "s", "middle")
    arrow(s, 124, y + 11, 226, 138, "edge-m", "arrow-m")
s.text(232, 100, "the mailbox of Exchange.LimitServer", "s b")
s.box(230, 108, 380, 60, "gen", 8)
queue = ["500", "...", "5", "4", "3", "2"]
for i, name in enumerate(queue):
    x = 244 + i * 60
    if name == "...":
        s.text(x + 22, 144, "...", "b", "middle")
        continue
    s.box(x, 124, 44, 28, "you", 4)
    s.text(x + 22, 143, name, "mono", "middle")
arrow(s, 612, 138, 636, 138)
labelled(s, 640, 92, 292, 92, "app", [
    ("Exchange.LimitServer", "head"),
    ("handle_call/3 for caller 1:", "s"),
    ("read the plan, W ms", "s"),
    ("then take the next message", "s m"),
])
x0, x1, yb, yt = 90, 900, 430, 250


def tx(ms):
    return x0 + (x1 - x0) * ms / 11_000


def ty(n):
    return yb - (yb - yt) * n / 500


s.box(tx(5000), yt, tx(10594) - tx(5000), yb - yt, "window", 0)
s.path(f"M{x0},{yb} L{x1},{yb}", "edge")
s.path(f"M{x0},{yb} L{x0},{yt - 6}", "edge")
for sec in range(0, 12, 2):
    s.text(tx(sec * 1000), yb + 16, f"{sec} s", "s m", "middle")
for n in (0, 250, 500):
    s.text(x0 - 8, ty(n) + 4, str(n), "s m", "end")
s.text(x0 - 8, yt - 12, "callers", "s m", "end")
s.path(f"M{x0},{yb} L{tx(4994.6):.1f},{ty(235):.1f} L{tx(10594):.1f},{ty(235):.1f}", "edge")
s.text(tx(400), ty(190), "caller k gets its reply after about k × W", "s b")
s.path(f"M{x0},{yb - 1} L{tx(5000):.1f},{yb - 1} L{tx(5000):.1f},{ty(265):.1f} L{tx(10594):.1f},{ty(265):.1f}", "edge-bad")
s.path(f"M{tx(5000):.1f},{yt - 6} L{tx(5000):.1f},{yb}", "divider")
s.text(tx(5000) + 6, yt + 8, "5,000 ms: the default timeout of GenServer.call/3", "s bad")
s.text(tx(5200), ty(205), "235 callers got a reply", "s ok")
s.text(tx(5200), ty(300) + 10, "265 callers exited", "s bad")
s.text(tx(5200), ty(80), "the server still reads the plans of the 265 callers", "s")
s.text(tx(5200), ty(80) + 16, "that exited, until 10.6 s", "s")
s.write("one-server-queue.svg")


# 3. Reply later
s = Svg(
    956, 440,
    "RateServer replies later from a task, so the server is free for the calls that the cache can answer.",
    "A sequence diagram with four columns: caller A, Exchange.RateServer, a task, and caller B. Caller A calls fetch for GBP to USD, which is not in the cache. The server starts a task under Exchange.TaskSupervisor and returns noreply, so it is free again. The task calls RateSource.fetch, which takes 100 ms. During that time, caller B calls fetch for EUR to USD. The server finds it in the cache and replies at once. After 100 ms, the task calls GenServer.reply with the from of caller A, so caller A gets its rate, and the task sends the message fetched to the server, which puts the rate into the cache.",
)
s.text(24, 32, "Reply later from a task", "title")
s.text(24, 52, "Time goes from top to bottom. The server is free while the task waits for the outside service.", "lead")
heads = [(110, "caller A", "you"), (360, "Exchange.RateServer", "app"), (600, "the task", "gen"), (840, "caller B", "you")]
for x, name, cls in heads:
    labelled(s, x - 80, 70, 160, 32, cls, [(name, "b")])
    s.path(f"M{x},102 L{x},424", "off")
s.box(104, 140, 12, 190, "hl", 2)
s.text(96, 240, "A waits", "s m", "end")
s.box(594, 184, 12, 188, "agg", 2)
arrow(s, 110, 140, 354, 140)
s.text(232, 134, 'fetch(server, {"GBP", "USD"})', "label", "middle")
s.text(352, 160, "not in the cache", "s m", "end")
arrow(s, 360, 184, 594, 184, "edge-m", "arrow-m")
s.text(477, 178, "Task.Supervisor.start_child/2", "label", "middle")
s.text(368, 206, "returns {:noreply, rates}: the server is free", "s ok")
arrow(s, 840, 232, 366, 232)
s.text(830, 226, 'fetch(server, {"EUR", "USD"})', "label", "end")
arrow(s, 360, 262, 834, 262)
s.text(830, 256, "{:ok, 10850}", "label", "end")
s.text(368, 282, "in the cache: the server replies at once", "s ok")
s.text(612, 300, "RateSource.fetch/1", "mono")
s.text(612, 316, "takes 100 ms", "s m")
arrow(s, 594, 338, 116, 338)
s.text(355, 332, "GenServer.reply(from, {:ok, 12710})", "label", "middle")
arrow(s, 600, 372, 366, 372, "edge-m", "arrow-m")
s.text(483, 366, "{:fetched, pair, {:ok, 12710}}", "label", "middle")
s.text(368, 398, "handle_info/2 puts the rate into the cache", "s")
s.write("reply-later.svg")


# 4. Five designs
s = Svg(
    988, 420,
    "Five designs of the limit of Exchange, with the process that each caller waits for.",
    "Five panels, one for each design of the limit. One server: all callers send to Exchange.LimitServer, which holds a map of all users and reads each plan itself. Slow start: each caller first calls Exchange.UserSupervisor, which runs init/1 of each new user process and reads the plan there, one after the other. One process for each user: Exchange.UserSupervisor only starts the processes, and each UserLimit process reads its own plan in handle_continue/2, so the reads run at the same time. Eight partitions: a hash of the user selects one of eight LimitServer processes, so each partition holds about one eighth of the users. ETS table: no process in the path; each caller reads the plan and changes its counter in the table of Exchange.LimitTable.",
)
s.text(24, 32, "Five designs of the limit, under the same load", "title")
s.text(24, 52, "500 new users send at the same moment, and the first request of each user reads a plan for 40 ms. The bottom of each panel gives the time of the last work in the run.", "lead")
panels = [
    ("One server", "LimitServer", "20.5 s", "379 callers exited", "bad"),
    ("Read in init/1", "SlowStartUserLimit", "21.2 s", "no exits, a wait of 21 s", "bad"),
    ("Read in handle_continue/2", "UserLimit", "45.4 ms", "500 reads at the same time", "ok"),
    ("Eight partitions", "PartitionSupervisor", "3.1 s", "the busiest partition decides", "m"),
    ("ETS table", "LimitTable", "41.0 ms", "no process in the path", "ok"),
]
for i, (title, sub, value, note, tone) in enumerate(panels):
    x0 = 24 + i * 190
    cx = x0 + 90
    s.box(x0, 72, 180, 326, "module", 8)
    s.text(x0 + 12, 96, title, "head")
    s.text(x0 + 12, 113, sub, "mono m")
    for j in range(3):
        s.add(f'<circle cx="{x0 + 45 + j * 45}" cy="140" r="8" class="you"/>')
    if i == 0:
        for j in range(3):
            arrow(s, x0 + 45 + j * 45, 150, cx, 198)
        labelled(s, x0 + 16, 202, 148, 64, "badbox", [("LimitServer", "b"), ("reads each plan,", "s"), ("one at a time", "s")])
    elif i == 1:
        for j in range(3):
            arrow(s, x0 + 45 + j * 45, 150, cx, 182)
        labelled(s, x0 + 16, 186, 148, 56, "badbox", [("UserSupervisor", "b"), ("init/1 of each child", "s"), ("reads the plan", "s")])
        for j in range(3):
            labelled(s, x0 + 14 + j * 52, 276, 46, 24, "you", [(["ann", "bea", "cy"][j], "s")], 4)
            arrow(s, cx, 242, x0 + 37 + j * 52, 274, "edge-m", "arrow-m")
    elif i == 2:
        labelled(s, x0 + 16, 170, 148, 40, "lib", [("UserSupervisor", "b"), ("only starts", "s")])
        for j in range(3):
            arrow(s, x0 + 45 + j * 45, 150, x0 + 45 + j * 45, 166, "edge-m", "arrow-m")
            labelled(s, x0 + 14 + j * 52, 236, 46, 44, "okbox", [(["ann", "bea", "cy"][j], "s"), ("reads", "s m")], 4)
            arrow(s, x0 + 37 + j * 52, 210, x0 + 37 + j * 52, 234, "edge-m", "arrow-m")
    elif i == 3:
        for j in range(3):
            arrow(s, x0 + 45 + j * 45, 150, cx, 172)
        s.text(cx, 188, ":erlang.phash2(user, 8)", "label", "middle")
        for j in range(8):
            px = x0 + 14 + (j % 4) * 39
            py = 206 + (j // 4) * 40
            labelled(s, px, py, 34, 32, "you", [(str(j), "mono")], 4)
        s.text(cx, 298, "8 LimitServer processes", "s m", "middle")
    else:
        for j in range(3):
            s.path(f"M{x0 + 45 + j * 45},150 L{x0 + 45 + j * 45},164", "edge")
            arrow(s, x0 + 45 + j * 45, 206, x0 + 45 + j * 45, 222)
        s.text(cx, 182, "each caller reads the plan", "s", "middle")
        s.text(cx, 198, "and calls update_counter", "s", "middle")
        labelled(s, x0 + 16, 226, 148, 40, "rm", [("table of LimitTable", "s b")])
        s.box(x0 + 30, 280, 120, 26, "off", 4)
        s.text(cx, 297, "owner: LimitTable", "s m", "middle")
    s.text(x0 + 12, 350, "last work done at", "s m")
    s.text(x0 + 12, 368, value, "monob " + ("bad" if tone == "bad" else "ok" if tone == "ok" else ""))
    s.text(x0 + 12, 386, note, "s m")
s.write("five-designs.svg")


# 5. Supervision tree
s = Svg(
    980, 500,
    "The supervision tree of Exchange, with the tables that the processes own and the link of each user process to the Registry.",
    "The supervision tree of the example. Exchange.Supervisor, with the strategy one_for_one, starts seven children from left to right: TaskSupervisor, which starts the tasks of RateServer; RateTable, which owns the protected table of rates and fills it in init/1; LimitTable, which owns the public table of counters; LimitServer; LimitPartitions, a PartitionSupervisor with eight LimitServer children; Users; and AuditLog. Users has the strategy rest_for_one and two children: UserRegistry and UserSupervisor, which starts one UserLimit process for each user. Each UserLimit process registers in UserRegistry and has a link to it. A note says that rest_for_one stops UserSupervisor and its children after a stop of UserRegistry, and starts both again in order.",
)
s.text(24, 32, "The supervision tree of Exchange", "title")
s.text(24, 52, "All names start with Exchange. A supervisor starts its children from left to right, and each start waits for init/1.", "lead")
labelled(s, 400, 70, 180, 40, "app", [("Supervisor", "b"), (":one_for_one", "mono m")])
children = [
    ("TaskSupervisor", "tasks of RateServer", "lib"),
    ("RateTable", "fills in init/1", "app"),
    ("LimitTable", "deletes old windows", "app"),
    ("LimitServer", "one server", "you"),
    ("LimitPartitions", "PartitionSupervisor", "lib"),
    ("Users", ":rest_for_one", "lib"),
    ("AuditLog", "the log", "you"),
]
for i, (name, sub, cls) in enumerate(children):
    x = 24 + i * 134
    s.path(f"M490,110 L{x + 62},170", "tree")
    labelled(s, x, 170, 124, 44, cls, [(name, "b"), (sub, "s m")])
arrow(s, 24, 136, 200, 136, "edge-m", "arrow-m")
s.text(24, 128, "start order", "s m")
for i, (title, sub) in [(1, ("table of rates", ":protected")), (2, ("table of counters", ":public"))]:
    x = 24 + i * 134
    s.path(f"M{x + 62},214 L{x + 62},244", "edge-m")
    labelled(s, x + 6, 244, 112, 40, "rm", [(title, "s b"), (sub, "mono")])
x = 24 + 4 * 134
for j in range(8):
    px = x + 4 + (j % 4) * 30
    py = 244 + (j // 4) * 30
    s.path(f"M{x + 62},214 L{px + 13},{py}", "tree")
    labelled(s, px, py, 26, 24, "you", [(str(j), "mono")], 4)
s.text(x + 62, 316, "8 LimitServer", "s m", "middle")
ux = 24 + 5 * 134 + 62
s.path(f"M{ux},214 L665,340", "tree")
s.path(f"M{ux},214 L838,340", "tree")
labelled(s, 600, 340, 130, 40, "lib", [("UserRegistry", "b"), ("Registry", "mono m")])
labelled(s, 760, 340, 156, 40, "lib", [("UserSupervisor", "b"), ("DynamicSupervisor", "mono m")])
for j, user in enumerate(["ann", "bea", "..."]):
    px = 770 + j * 54
    s.path(f"M838,380 L{px + 24},404", "tree")
    if user == "...":
        s.text(px + 24, 422, "...", "b", "middle")
        continue
    labelled(s, px, 404, 48, 28, "you", [(user, "s")], 4)
s.path("M770,418 L732,378", "edge-bad")
s.path("M848,432 L848,446 L752,446 L716,382", "edge-bad")
s.text(704, 430, "link", "s bad", "end")
s.text(24, 466, "Each UserLimit process registers in UserRegistry and gets a link to it. :rest_for_one stops UserSupervisor and its children", "s")
s.text(24, 484, "after a stop of UserRegistry, and starts both again in this order. The tables go away with RateTable and LimitTable.", "s")
s.write("supervision-tree.svg")
