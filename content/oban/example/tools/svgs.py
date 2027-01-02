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




def arrow(svg, d, cls="edge", marker="arrow"):
    svg.path(d, cls, marker)


def node(svg, x, y, w, h, cls, title, sub=None, title_cls="mono", rx=8):
    svg.box(x, y, w, h, cls, rx)
    if sub is None:
        svg.text(x + w / 2, y + h / 2 + 4, title, title_cls, "middle")
    else:
        svg.text(x + w / 2, y + h / 2 - 3, title, title_cls, "middle")
        svg.text(x + w / 2, y + h / 2 + 13, sub, "s m", "middle")


# 1. The flow of one booking
BOOKING_FLOW = "The flow of one booking. Studio.Bookings.book/1 runs one transaction. The transaction inserts a row in bookings, a ChargeCard job in the queue payments, and a SendReminder job in the queue mailers, scheduled two hours before the class. After the commit, the producer of the queue payments fetches the ChargeCard job, and the job calls Studio.Gateway.charge/3 with the idempotency key booking-ID. When the gateway pays, Studio.Bookings.mark_paid/2 runs one more transaction: it sets the booking to paid and inserts a SendReceipt job. When the card is declined, the job sets the booking to declined and returns cancel. After a timeout, the job returns an error and runs again after the backoff. When the gateway is busy, the job returns a snooze of 30 seconds. At the scheduled time, the SendReminder job checks the status of the booking and sends the email, or cancels itself for a cancelled booking."
s = Svg(956, 476, "The flow of one booking in the example Studio.", BOOKING_FLOW)
s.text(24, 32, "The flow of one booking", "title")
s.text(24, 52, "One transaction writes the booking and its jobs. The queues run the jobs after the commit.", "lead")
s.box(24, 72, 300, 236, "frame", 10)
s.text(40, 96, "Transaction: Bookings.book/1", "head")
node(s, 40, 108, 268, 44, "rm", "bookings", 'status "pending"')
node(s, 40, 160, 268, 44, "event", "oban_jobs: ChargeCard", "queue payments · available")
node(s, 40, 212, 268, 44, "event", "oban_jobs: SendReminder", "queue mailers · scheduled, class − 2 h")
s.text(40, 288, "COMMIT: three rows, or no row", "b")
node(s, 372, 160, 200, 44, "lib", "producer of payments", "fetches after the commit")
arrow(s, "M308,182 L368,182")
node(s, 372, 236, 200, 44, "you", "ChargeCard.perform/1", "reads the booking first")
arrow(s, "M472,204 L472,232")
node(s, 652, 236, 240, 44, "module", "Studio.Gateway.charge/3", "a fake payment service")
arrow(s, "M572,258 L648,258")
s.text(578, 230, 'key "booking-ID"', "label")
s.path("M472,280 L472,322 M130,322 L826,322", "tree")
outcomes = [
    ("okbox", 'card_ok: paid', ["mark_paid/2: status \"paid\" and a", "SendReceipt job, in one transaction"], "ok"),
    ("badbox", "card_declined", ['status "declined"', "{:cancel, :card_declined}"], "bad"),
    ("agg", "card_flaky: a timeout", ["{:error, :gateway_timeout}", "a retry after the backoff"], "b"),
    ("agg", "card_busy: wait 30 s", ["{:snooze, 30}", "the attempt does not count"], "b"),
]
for i, (cls, head, body, head_cls) in enumerate(outcomes):
    x = 24 + i * 232
    s.path(f"M{x + 106},322 L{x + 106},338", "edge", "arrow")
    s.box(x, 342, 212, 72, cls, 8)
    s.text(x + 12, 364, head, head_cls)
    lines(s, x + 12, 384, body, "s mono" if False else "s")
s.box(24, 432, 14, 14, "event", 3)
s.text(46, 444, "SendReminder: at the time of the class minus 2 hours, the stager makes the row available. The job reads the booking,", "s")
s.text(46, 462, "and returns {:cancel, :booking_cancelled} for a cancelled booking. Else it sends the email.", "s")
s.write("booking-flow.svg")


# 2. The processes of Oban
OBAN_TREE = "The supervision tree of Oban in the example. Studio.Supervisor has two children: Studio.Repo with its pool of connections, and the Oban supervisor. The Oban supervisor, with the strategy one_for_one, has five children. Oban.Notifiers.Postgres holds one connection with LISTEN, and gets the notifications about new jobs. Oban.Peers.Database elects one leader for the cluster in the table oban_peers. Oban.Sonar checks that the notifications reach the other nodes. Oban.Nursery holds Oban.Queues and a DynamicSupervisor with one Oban.Queues.Supervisor for each queue: payments, mailers and reports. Each queue supervisor, with the strategy one_for_all, has three children: a Task.Supervisor that runs each job in its own process, the Oban.Queues.Producer that fetches the jobs, and the Oban.Queues.Watchman that waits at shutdown for the jobs that still run. Oban.Harbor holds the services: Oban.Stager, Oban.Cron, Oban.Pruner and Oban.Lifeline. The stager, Cron, Pruner and Lifeline do their work only on the leader."
s = Svg(956, 574, "The processes that Oban starts in the example Studio.", OBAN_TREE)
s.text(24, 32, "The processes of Oban in the example", "title")
s.text(24, 52, "The tree with the config of section 13. Each box is a process. A label in grey is the strategy or the work of the process.", "lead")
node(s, 378, 70, 200, 40, "app", "Studio.Supervisor", None, "monob")
s.path("M478,110 L478,124 M114,124 L478,124", "tree")
s.path("M114,124 L114,136", "tree")
node(s, 24, 136, 180, 44, "module", "Studio.Repo", "a pool of 10 connections")
s.path("M478,124 L478,136", "tree")
node(s, 378, 136, 200, 44, "app", "Oban", "one_for_one", "monob")
xs = [(24, 200), (238, 172), (424, 160), (598, 150), (762, 170)]
s.path("M478,180 L478,194 M124,194 L847,194", "tree")
level2 = [
    ("Oban.Nursery", "rest_for_one", "lib"),
    ("Oban.Notifiers.Postgres", "LISTEN, own connection", "lib"),
    ("Oban.Peers.Database", "elects the leader", "lib"),
    ("Oban.Sonar", "checks notifications", "lib"),
    ("Oban.Harbor", "the services", "lib"),
]
for (x, w), (name, sub, cls) in zip(xs, level2):
    s.path(f"M{x + w / 2},194 L{x + w / 2},206", "tree")
    node(s, x, 206, w, 44, cls, name, sub, "monos" if len(name) > 18 else "mono")
s.path("M124,250 L124,264 M104,264 L325,264 M104,264 L104,276 M325,264 L325,276", "tree")
node(s, 24, 276, 160, 44, "lib", "DynamicSupervisor", "starts each queue", "monos")
node(s, 244, 276, 162, 44, "lib", "Oban.Queues", "the queues of the config", "monos")
s.path("M104,320 L104,334 M120,334 L614,334", "tree")
queues = [("payments", 2), ("mailers", 5), ("reports", 1)]
for i, (queue, limit) in enumerate(queues):
    x = 24 + i * 238
    s.path(f"M{x + 114},334 L{x + 114},346", "tree")
    s.box(x, 346, 228, 196, "frame", 10)
    s.text(x + 12, 366, "Oban.Queues.Supervisor", "monos")
    s.text(x + 12, 382, f"queue {queue} · limit {limit} · one_for_all", "s m")
    kids = [("Task.Supervisor", "one task for each job"), ("Oban.Queues.Producer", "fetches the rows"), ("Oban.Queues.Watchman", "waits at shutdown")]
    for k, (name, sub) in enumerate(kids):
        y = 394 + k * 48
        cls = "you" if k == 0 else "lib"
        node(s, x + 12, y, 204, 40, cls, name, sub, "monos")
s.path("M847,250 L847,264 L752,264 L752,520", "tree")
services = [("Oban.Stager", "each 1 s"), ("Oban.Cron", "each minute"), ("Oban.Pruner", "each 30 s"), ("Oban.Lifeline", "each 60 s")]
for k, (name, sub) in enumerate(services):
    y = 276 + k * 64
    s.path(f"M752,{y + 22} L762,{y + 22}", "tree")
    node(s, 762, y, 170, 44, "pm", name, sub)
s.text(932, 562, "Each service works on the leader only.", "s m", "end")
s.write("oban-tree.svg")


# 3. One transaction or two systems
ONE_TX = "Three ways to save a booking and its job, each with the place of a crash. Top: a broker after the commit. The code commits the booking to PostgreSQL, then sends the job to Redis. A crash after the commit and before the send leaves a booking that nobody charges. Middle: a broker before the commit. The code sends the job, then commits. A worker can run the job before the commit and find no booking, and a rollback leaves a job for a booking that does not exist. Bottom: Oban. The code inserts the booking and the job row in one PostgreSQL transaction. A crash before the commit removes both, and after the commit both exist. The producer cannot see the job row before the commit."
s = Svg(956, 462, "Where a crash can happen when the data and the job go to one system or to two systems.", ONE_TX)
s.text(24, 32, "Two systems, or one transaction", "title")
s.text(24, 52, "A red area is a time when a crash leaves the data and the job out of step.", "lead")
lanes = [
    (72, "Broker, send after the commit", "Django: on_commit, then delay()", [("PostgreSQL", "COMMIT booking", "rm"), ("Redis", "send the job", "event")], (468, 560), "A crash here: a booking that nobody charges.", "bad"),
    (196, "Broker, send before the commit", "send, then commit", [("Redis", "send the job", "event"), ("PostgreSQL", "COMMIT booking", "rm")], (468, 560), "A worker runs before the commit and finds no booking. A rollback leaves a job without a booking.", "bad"),
    (320, "Oban", "one transaction", [("PostgreSQL", "INSERT booking, INSERT job, COMMIT", "rm")], None, "A crash before the commit removes both rows. After the commit, both rows exist.", "ok"),
]
for y, title, sub, steps, window, result, result_cls in lanes:
    s.box(24, y, 908, 108, "frame", 10)
    s.text(40, y + 26, title, "head")
    s.text(40, y + 44, sub, "s m")
    node(s, 40, y + 56, 120, 36, "you", "the app")
    if len(steps) == 2:
        node(s, 240, y + 40, 220, 44, steps[0][2], steps[0][0], steps[0][1])
        s.box(window[0], y + 34, window[1] - window[0], 56, "window", 4)
        node(s, 568, y + 40, 220, 44, steps[1][2], steps[1][0], steps[1][1])
        arrow(s, f"M160,{y + 74} L200,{y + 74} L200,{y + 62} L236,{y + 62}")
        arrow(s, f"M460,{y + 62} L564,{y + 62}", "edge-bad", "arrow-bad")
        s.text(514, y + 30, "crash", "s bad", "middle")
    else:
        node(s, 240, y + 40, 548, 44, steps[0][2], steps[0][0], steps[0][1])
        arrow(s, f"M160,{y + 74} L200,{y + 74} L200,{y + 62} L236,{y + 62}")
    s.text(240, y + 102, result, "s " + result_cls)
s.text(24, 452, "PostgreSQL sends the notification of a new job only at the commit, so no producer looks for the row before it is visible.", "s")
s.write("one-transaction.svg")


# 4. SKIP LOCKED
SKIP = "Two producers fetch from one table at the same time. The table oban_jobs holds six available rows of one queue, with ids 1 to 6. The producer of node-a has a limit of 2 and no job that runs, so it asks for 2 rows. Its statement locks rows 1 and 2 with FOR UPDATE SKIP LOCKED, and sets them to executing. At the same time, the producer of node-b asks for 2 rows. Rows 1 and 2 are locked, so its statement skips them and takes rows 3 and 4. Rows 5 and 6 stay available. No producer waits for a lock, and no row goes to two producers."
s = Svg(956, 392, "Two producers fetch rows from one table with FOR UPDATE SKIP LOCKED.", SKIP)
s.text(24, 32, "Two producers, one table, no wait", "title")
s.text(24, 52, "Both statements run at the same time. Each one locks the rows that it takes, and skips the rows that another statement locked.", "lead")
tx, tw = 334, 288
s.box(tx, 76, tw, 30, "module", 4)
s.text(tx + 14, 96, "id", "b")
s.text(tx + 60, 96, "state after the fetch", "b")
s.text(tx + 216, 96, "attempt", "b")
rows = [(1, "executing", "app", "1"), (2, "executing", "app", "1"), (3, "executing", "agg", "1"), (4, "executing", "agg", "1"), (5, "available", "you", "0"), (6, "available", "you", "0")]
for i, (id_, state, cls, attempt) in enumerate(rows):
    y = 108 + i * 34
    s.box(tx, y, tw, 30, cls, 4)
    s.text(tx + 18, y + 20, str(id_), "mono")
    s.text(tx + 60, y + 20, state, "mono")
    s.text(tx + 236, y + 20, attempt, "mono")
node(s, 24, 120, 240, 52, "app", "node-a: producer", "limit 2, 0 jobs run: asks for 2")
arrow(s, "M264,146 L330,140")
s.text(24, 194, "locks rows 1 and 2", "label")
node(s, 692, 186, 240, 52, "agg", "node-b: producer", "limit 2, 0 jobs run: asks for 2")
arrow(s, "M692,212 L626,208")
s.text(692, 258, "skips rows 1 and 2, takes 3 and 4", "label")
s.text(tx, 334, "Rows 5 and 6 wait for a free place.", "s m")
s.text(24, 366, "FOR UPDATE SKIP LOCKED: no statement waits for a lock, and each row goes to one producer.", "s")
s.text(24, 384, "The same UPDATE sets state, attempt, attempted_at and attempted_by, so the change is visible to all at the commit.", "s")
s.write("skip-locked.svg")


# 5. The states of a job
STATES = "The states of a job and the changes between them. Oban.insert/2 makes a job available, or scheduled when it has a time in the future. The stager makes a scheduled job available at its time. A producer fetches an available job and makes it executing. From executing: ok or ok with a value makes it completed. An error tuple, an exception, an exit, a throw or a timeout makes it retryable, with a time after the backoff, or discarded when the attempt was the last attempt. A cancel tuple makes it cancelled. A snooze tuple makes it scheduled again, and gives back the attempt. The stager makes a retryable job available at its time. Lifeline makes a job that stays executing too long available again, or discarded at the last attempt. Oban.cancel_job/2 cancels a job in any state before completed. Oban.retry_job/2 makes a completed, cancelled or discarded job available again. The Pruner deletes completed, cancelled and discarded jobs after max_age."
s = Svg(956, 520, "The states of an Oban job, and what moves a job from one state to the next.", STATES)
s.text(24, 32, "The states of a job", "title")
s.text(24, 52, "A solid arrow comes from the job itself. A dashed arrow comes from another process: the stager, a producer, Lifeline or the Pruner.", "lead")
s.add('<circle cx="40" cy="270" r="9" class="dot-ok"/>')
s.text(40, 296, "insert", "s m", "middle")
node(s, 170, 100, 140, 44, "agg", "scheduled")
node(s, 170, 248, 140, 44, "agg", "available")
node(s, 430, 248, 150, 44, "app", "executing", None, "monob")
node(s, 430, 420, 150, 44, "badbox", "retryable")
node(s, 690, 100, 140, 44, "okbox", "completed")
node(s, 690, 248, 140, 44, "module", "cancelled")
node(s, 690, 396, 140, 44, "badbox", "discarded")
node(s, 868, 248, 64, 44, "gen", "row", "deleted")
arrow(s, "M49,266 L166,266")
s.text(60, 258, "Oban.insert/2", "label")
arrow(s, "M44,262 C60,150 100,122 166,122")
s.text(24, 88, "with scheduled_at", "label")
arrow(s, "M240,144 L240,244", "edge-m", "arrow-m")
s.text(232, 214, "stager, at the time", "label", "end")
arrow(s, "M310,262 L426,262", "edge-m", "arrow-m")
s.text(318, 254, "fetch, attempt + 1", "label")
arrow(s, "M426,282 L314,282", "edge-m", "arrow-m")
s.text(322, 302, "Lifeline: rescue_after", "label")
arrow(s, "M560,248 L560,122 L686,122")
s.text(568, 176, ":ok, {:ok, value}", "label")
arrow(s, "M580,270 L686,270")
s.text(592, 262, "{:cancel, reason}", "label")
arrow(s, "M505,292 L505,416")
s.text(497, 340, "{:error, reason}, raise,", "label", "end")
s.text(497, 356, "exit, throw, timeout", "label", "end")
arrow(s, "M560,292 L560,418 L686,418")
s.text(568, 384, "the same, at the last attempt", "label")
arrow(s, "M455,248 L455,196 L290,196 L290,148")
s.text(300, 188, "{:snooze, seconds}, attempt − 1", "label")
arrow(s, "M430,442 L240,442 L240,296", "edge-m", "arrow-m")
s.text(254, 436, "stager, after the backoff", "label")
for y in (122, 418):
    arrow(s, f"M830,{y} L900,{y} L900,296", "edge-m", "arrow-m")
arrow(s, "M830,270 L864,270", "edge-m", "arrow-m")
s.text(932, 92, "Pruner, after max_age", "s m", "end")
s.text(24, 496, "By hand: Oban.cancel_job/2 cancels a job that did not finish, and Oban.retry_job/2 makes a finished job available again.", "s")
s.write("job-states.svg")


# 6. A node stops during a job
STOP = "A timeline of one job across a stop of its node. At 0 s, node-b fetches the job: state executing, attempt 1, attempted_by node-b. At 2 s, the deploy stops node-b. Its producer fetches no more jobs, and the watchman waits for the job during the grace period of 15 seconds. The job needs more time, so at 17 s the supervisor stops the process of the job, and the row stays executing. No process works on the row now. Lifeline on the leader, node-a, runs each minute. When attempted_at is older than rescue_after, Lifeline sets the row to available. node-a fetches it: executing, attempt 2, attempted_by node-a. The job starts again from the beginning, so each step of the job that ran in attempt 1 runs a second time."
s = Svg(956, 404, "One job across the stop of its node: the grace period, the orphan row and the rescue by Lifeline.", STOP)
s.text(24, 32, "A node stops during a job", "title")
s.text(24, 52, "The times are not to scale. The example sets rescue_after to 30 minutes; the default is 60 minutes.", "lead")
s.text(24, 100, "node-b", "head")
s.box(130, 80, 340, 32, "app", 6)
s.text(140, 101, "attempt 1 runs", "s b")
s.box(250, 80, 220, 32, "window", 0)
s.text(260, 101, "grace period: the watchman waits", "s")
s.path("M250,70 L250,124", "edge-bad")
s.text(250, 66, "SIGTERM", "s bad", "middle")
s.path("M470,70 L470,124", "edge-bad")
s.text(470, 66, "process stopped", "s bad", "middle")
s.box(470, 80, 462, 32, "off", 6)
s.text(482, 101, "node-b is down", "s m")
s.text(24, 172, "the row", "head")
segments = [
    (130, 470, "event", "executing · attempt 1 · node-b"),
    (470, 690, "badbox", "executing · no process: an orphan"),
    (690, 742, "agg", "avail."),
    (742, 932, "app", "executing · attempt 2 · node-a"),
]
for x1, x2, cls, label in segments:
    s.box(x1, 152, x2 - x1, 32, cls, 4)
    s.text(x1 + 8, 173, label, "s")
s.text(24, 244, "node-a", "head")
s.text(24, 260, "the leader", "s m")
for x in (230, 400, 570, 690):
    s.path(f"M{x},224 L{x},248", "edge-m")
s.text(230, 266, "Lifeline", "s m", "middle")
s.text(400, 266, "Lifeline", "s m", "middle")
s.text(570, 266, "Lifeline", "s m", "middle")
s.text(690, 266, "Lifeline: rescue", "s b", "middle")
arrow(s, "M690,224 L690,188", "edge-m", "arrow-m")
s.box(742, 228, 190, 32, "app", 6)
s.text(752, 249, "attempt 2 runs from the start", "s b")
arrow(s, "M780,228 L780,188", "edge-m", "arrow-m")
s.path("M130,300 L932,300", "edge-m")
ticks = [(130, "0 s", "fetch on node-b"), (250, "2 s", "deploy"), (470, "17 s", "grace ends"), (690, "attempted_at", "+ rescue_after"), (742, "", "")]
for x, t1, t2 in ticks:
    s.path(f"M{x},294 L{x},306", "edge-m")
    if t1:
        s.text(x, 324, t1, "s b", "middle")
        s.text(x, 340, t2, "s m", "middle")
s.text(24, 376, "Lifeline compares times only. A job that still runs after rescue_after also becomes available, and then two attempts run at the same time.", "s")
s.text(24, 394, "The first attempt can finish later, but its UPDATE needs its own attempted_at, so it does not change the row of attempt 2.", "s")
s.write("node-stop.svg")
