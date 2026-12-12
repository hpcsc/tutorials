{
const DATA = {"extra":[{"input":":erlang.memory() |> Keyword.take([:total, :processes, :binary, :code, :ets])","transcript":":erlang.memory() |> Keyword.take([:total, :processes, :binary, :code, :ets])\n[\n  total: 60357395,\n  processes: 18153848,\n  binary: 131624,\n  code: 9476034,\n  ets: 908992\n]"},{"input":":erlang.statistics(:total_run_queue_lengths)","transcript":":erlang.statistics(:total_run_queue_lengths)\n2"},{"input":"(for pid <- Process.list(), {:memory, bytes} <- [Process.info(pid, :memory)], do: {bytes, pid}) |> Enum.sort(:desc) |> Enum.take(3)","transcript":"(for pid <- Process.list(), {:memory, bytes} <- [Process.info(pid, :memory)], do: {bytes, pid}) |> Enum.sort(:desc) |> Enum.take(3)\n[{1945472, #PID<0.128.0>}, {775856, #PID<0.129.0>}, {689488, #PID<0.50.0>}]"},{"input":":scheduler.utilization(1) |> Enum.take(4)","transcript":":scheduler.utilization(1) |> Enum.take(4)\n[\n  {:total, 0.007133350717173132, ~c\"0.7%\"},\n  {:weighted, 0.014266701434346264, ~c\"1.4%\"},\n  {:normal, 1, 0.15773091612679954, ~c\"15.8%\"},\n  {:normal, 2, 0.01342639277982797, ~c\"1.3%\"}\n]"},{"input":"Supervisor.which_children(Depot.Supervisor)","transcript":"Supervisor.which_children(Depot.Supervisor)\n[\n  {Depot.Traffic, #PID<0.130.0>, :worker, [Depot.Traffic]},\n  {Depot.Mailer, #PID<0.129.0>, :worker, [Depot.Mailer]},\n  {Depot.Quotes, #PID<0.128.0>, :worker, [Depot.Quotes]},\n  {Depot.RateTable, #PID<0.127.0>, :worker, [Depot.RateTable]},\n  {Depot.ParcelSupervisor, #PID<0.126.0>, :supervisor, [DynamicSupervisor]},\n  {Depot.Parcels, #PID<0.124.0>, :supervisor, [Registry]}\n]"},{"input":"Registry.count(Depot.Parcels)","transcript":"Registry.count(Depot.Parcels)\n200"},{"input":":sys.get_status(Depot.Quotes)","transcript":":sys.get_status(Depot.Quotes)\n{:status, #PID<0.128.0>, {:module, :gen_server},\n [\n   [\n     \"$initial_call\": {Depot.Quotes, :init, 1},\n     \"$ancestors\": [Depot.Supervisor, #PID<0.122.0>]\n   ],\n   :running,\n   #PID<0.123.0>,\n   [],\n   [\n     header: ~c\"Status for generic server Elixir.Depot.Quotes\",\n     data: [\n       {~c\"Status\", :running},\n       {~c\"Parent\", #PID<0.123.0>},\n       {~c\"Logged events\", []}\n     ],\n     data: [{~c\"State\", %{entries: 3836}}]\n   ]\n ]}"},{"input":":recon.proc_count(:reductions, 3)","transcript":":recon.proc_count(:reductions, 3)\n[\n  {#PID<0.127.0>, 104223079,\n   [\n     Depot.RateTable,\n     {:current_function, {:gen, :do_call, 4}},\n     {:initial_call, {:proc_lib, :init_p, 5}}\n   ]},\n  {#PID<0.53.0>, 57277137,\n   [\n     :file_server_2,\n     {:current_function, {:prim_file, :read_file_nif, 1}},\n     {:initial_call, {:proc_lib, :init_p, 5}}\n   ]},\n  {#PID<0.130.0>, 738692,\n   [\n     Depot.Traffic,\n     {:current_function, {:gen_server, :loop, 5}},\n     {:initial_call, {:proc_lib, :init_p, 5}}\n   ]}\n]"}],"trace":{"dbg":{"memory":2760,"waiting":0,"printed":21266},"recon":{"limit":10,"printed":10},"rates":[{"function":"Depot.RateTable.handle_info/2","per_second":50344},{"function":"Depot.Quotes.handle_call/3","per_second":100},{"function":"Depot.MailServer.send_email/2","per_second":48}]},"sort":{"memory":[{"count":1,"memory":1945472,"name":"Depot.Quotes","reductions":6813,"queue":0},{"count":1,"memory":746640,"name":"Depot.Mailer","reductions":1441,"queue":1646},{"count":1,"memory":689488,"name":":code_server","reductions":12017,"queue":0},{"count":1,"memory":426848,"name":":application_controller","reductions":0,"queue":0},{"count":1,"memory":197064,"name":"#PID<0.3145.0>","reductions":418818,"queue":0},{"count":1,"memory":152752,"name":"Depot.ParcelSupervisor","reductions":13166,"queue":0},{"count":1,"memory":34408,"name":":init","reductions":0,"queue":0},{"count":1,"memory":26112,"name":"#PID<0.132.0>","reductions":2020,"queue":0}],"reductions":[{"count":1,"memory":16872,"name":"Depot.RateTable","reductions":2997162,"queue":0},{"count":1,"memory":8968,"name":":file_server_2","reductions":1647353,"queue":0},{"count":1,"memory":197064,"name":"#PID<0.3145.0>","reductions":418818,"queue":0},{"count":1,"memory":5864,"name":"Depot.Traffic","reductions":19444,"queue":0},{"count":1,"memory":152752,"name":"Depot.ParcelSupervisor","reductions":13166,"queue":0},{"count":1,"memory":689488,"name":":code_server","reductions":12017,"queue":0},{"count":1,"memory":1945472,"name":"Depot.Quotes","reductions":6813,"queue":0},{"count":1,"memory":18688,"name":"Depot.Parcels.PIDPartition0","reductions":3301,"queue":0}],"queue":[{"count":1,"memory":746640,"name":"Depot.Mailer","reductions":1441,"queue":1646},{"count":1,"memory":34408,"name":":init","reductions":0,"queue":0},{"count":1,"memory":2624,"name":":erts_code_purger","reductions":0,"queue":0},{"count":1,"memory":2624,"name":"#PID<0.2.0>","reductions":0,"queue":0},{"count":1,"memory":2624,"name":"#PID<0.3.0>","reductions":0,"queue":0},{"count":1,"memory":2624,"name":"#PID<0.4.0>","reductions":0,"queue":0},{"count":1,"memory":2624,"name":"#PID<0.5.0>","reductions":0,"queue":0},{"count":1,"memory":2624,"name":"#PID<0.6.0>","reductions":0,"queue":0}]},"remote":{"command":"iex --name ops@127.0.0.1 --cookie COOKIE --remsh depot_remsh@127.0.0.1","eof":"*** ERROR: Shell process terminated! Read EOF ***","origin":"ops@127.0.0.1","stopped":true,"target":"depot_remsh@127.0.0.1","lines":[{"input":"node()","output":":\"depot_remsh@127.0.0.1\""},{"input":"System.pid()","output":"\"10946\""},{"input":"self()","output":"#PID<0.161.0>"},{"input":"node(Process.group_leader())","output":":\"ops@127.0.0.1\""}]},"desk":{"seconds":30,"table":[{"count":1,"memory":3280,"name":"Depot.Supervisor","reductions":0,"queue":0},{"count":1,"memory":2096,"name":"Depot.Parcels","reductions":0,"queue":0},{"count":1,"memory":152752,"name":"Depot.ParcelSupervisor","reductions":13166,"queue":0},{"count":199,"memory":558792,"name":"Depot.Parcel","reductions":6300,"queue":0},{"count":1,"memory":16872,"name":"Depot.RateTable","reductions":2997162,"queue":0},{"count":1,"memory":1945472,"name":"Depot.Quotes","reductions":6813,"queue":0},{"count":1,"memory":746640,"name":"Depot.Mailer","reductions":1441,"queue":1646},{"count":1,"memory":5864,"name":"Depot.Traffic","reductions":19444,"queue":0},{"count":1,"memory":689488,"name":":code_server","reductions":12017,"queue":0},{"count":1,"memory":8968,"name":":file_server_2","reductions":1647353,"queue":0},{"count":1,"memory":426848,"name":":application_controller","reductions":0,"queue":0}],"every":10,"problems":[{"id":"late","title":"Emails arrive late","symptom":"Customers get the email for a parcel minutes after the parcel ships.","focus":"Depot.Mailer","steps":[{"input":":recon.proc_count(:message_queue_len, 3)","title":"Sort the processes by the length of the mailbox","found":"Depot.Mailer has a long queue of messages. The next two processes have empty mailboxes.","cost":"Safe. recon reads one field of each process and keeps only the top 3.","transcript":":recon.proc_count(:message_queue_len, 3)\n[\n  {#PID<0.129.0>, 1647,\n   [\n     Depot.Mailer,\n     {:current_function, {Process, :sleep, 1}},\n     {:initial_call, {:proc_lib, :init_p, 5}}\n   ]},\n  {#PID<0.3252.0>, 0,\n   [\n     current_function: {:gen_server, :loop, 5},\n     initial_call: {:proc_lib, :init_p, 5}\n   ]},\n  {#PID<0.3251.0>, 0,\n   [\n     current_function: {:gen_server, :loop, 5},\n     initial_call: {:proc_lib, :init_p, 5}\n   ]}\n]"},{"input":"Depot.Mailer |> Process.whereis() |> Process.info([:message_queue_len, :status, :current_stacktrace])","title":"Read the Mailer without a stop","found":"The Mailer waits in Process.sleep/1, inside Depot.MailServer.send_email/2. It handles one email at a time.","cost":"Safe. The BEAM reads the process. The messages stay in the mailbox, and :message_queue_len reads only their number.","transcript":"Depot.Mailer |> Process.whereis() |> Process.info([:message_queue_len, :status, :current_stacktrace])\n[\n  message_queue_len: 1647,\n  status: :waiting,\n  current_stacktrace: [\n    {Process, :sleep, 1, [file: ~c\"lib/process.ex\", line: 330]},\n    {Depot.MailServer, :send_email, 2,\n     [file: ~c\"lib/depot/mail_server.ex\", line: 5]},\n    {Depot.Mailer, :handle_cast, 2, [file: ~c\"lib/depot/mailer.ex\", line: 13]},\n    {:gen_server, :try_handle_cast, 3, [file: ~c\"gen_server.erl\", line: 2460]},\n    {:gen_server, :handle_msg, 3, [file: ~c\"gen_server.erl\", line: 2418]},\n    {:proc_lib, :init_p_do_apply, 3, [file: ~c\"proc_lib.erl\", line: 333]}\n  ]\n]"},{"input":":sys.get_state(Depot.Mailer)","title":"Ask the Mailer for its state","found":"The request waits behind all messages in the mailbox. After 5 seconds, the shell stops the wait. The Mailer continues to work.","cost":"Your shell waits up to 5 seconds. The request stays in the mailbox of the Mailer until the Mailer reaches it.","transcript":":sys.get_state(Depot.Mailer)\n** (exit) exited in: :sys.get_state(Depot.Mailer)\n    ** (EXIT) time out"},{"input":":recon_trace.calls({Depot.MailServer, :send_email, :return_trace}, 4)","title":"Trace 4 calls of send_email/2","found":"Each email takes 20 ms, so the Mailer sends 50 emails each second. The traffic asks for 100 emails each second.","cost":"Safe. recon_trace stops the trace after 4 trace messages.","transcript":":recon_trace.calls({Depot.MailServer, :send_email, :return_trace}, 4)\n1\n17:13:28.210628 <0.129.0> 'Elixir.Depot.MailServer':send_email(<<\"P1697\">>, <<\"Parcel P1697 costs 550 cents.\">>)\n\n17:13:28.231583 <0.129.0> 'Elixir.Depot.MailServer':send_email/2 --> ok\n\n17:13:28.231607 <0.129.0> 'Elixir.Depot.MailServer':send_email(<<\"P1698\">>, <<\"Parcel P1698 costs 1200 cents.\">>)\n\n17:13:28.252580 <0.129.0> 'Elixir.Depot.MailServer':send_email/2 --> ok\nRecon tracer rate limit tripped."}]},{"id":"memory","title":"The memory grows","symptom":"The memory of the node grows by a few megabytes each minute, with a steady traffic.","focus":"Depot.Quotes","steps":[{"input":":recon.proc_count(:memory, 3)","title":"Sort the processes by memory","found":"Depot.Quotes uses the most memory. Depot.Mailer is second, because its mailbox holds the messages.","cost":"Safe. recon reads one field of each process and keeps only the top 3.","transcript":":recon.proc_count(:memory, 3)\n[\n  {#PID<0.128.0>, 1945472,\n   [\n     Depot.Quotes,\n     {:current_function, {:gen_server, :loop, 5}},\n     {:initial_call, {:proc_lib, :init_p, 5}}\n   ]},\n  {#PID<0.129.0>, 771280,\n   [\n     Depot.Mailer,\n     {:current_function, {Process, :sleep, 1}},\n     {:initial_call, {:proc_lib, :init_p, 5}}\n   ]},\n  {#PID<0.50.0>, 689488,\n   [\n     :code_server,\n     {:current_function, {:code_server, :loop, 1}},\n     {:initial_call, {:erlang, :apply, 2}}\n   ]}\n]"},{"input":":sys.get_state(Depot.Quotes) |> map_size()","title":"Count the entries of the cache","found":"The cache has about one entry for each request since the start: 100 each second.","cost":":sys.get_state/1 copies the whole state into the shell process. Here, the state is a map with thousands of entries.","transcript":":sys.get_state(Depot.Quotes) |> map_size()\n3635"},{"input":":sys.get_state(Depot.Quotes) |> Map.keys() |> Enum.take(2)","title":"Read two keys of the cache","found":"Each key holds the time of the request in :at. No two requests have the same key, so no lookup finds an entry.","cost":"The same copy of the state as the last step.","transcript":":sys.get_state(Depot.Quotes) |> Map.keys() |> Enum.take(2)\n[\n  %{at: ~U[2026-12-12 06:13:15.766724Z], from: \"SYD\", grams: 750, to: \"PER\"},\n  %{at: ~U[2026-12-12 06:13:13.336838Z], from: \"SYD\", grams: 2000, to: \"ADL\"}\n]"}]},{"id":"cpu","title":"The CPU is busy","symptom":"The operating system shows the node at about 100% of one core, with only 100 parcels each second.","focus":"Depot.RateTable","steps":[{"input":":recon.proc_window(:reductions, 3, 1000)","title":"Find the processes that work the most now","found":"Depot.RateTable did the most reductions in the last second. :file_server_2 is second, because it reads the files for Depot.RateTable.","cost":"Safe. recon reads the reductions of each process two times, 1 second apart.","transcript":":recon.proc_window(:reductions, 3, 1000)\n[\n  {#PID<0.127.0>, 3578077,\n   [\n     Depot.RateTable,\n     {:current_function, {:gen, :do_call, 4}},\n     {:initial_call, {:proc_lib, :init_p, 5}}\n   ]},\n  {#PID<0.53.0>, 1964263,\n   [\n     :file_server_2,\n     {:current_function, {:prim_file, :read_file_nif, 1}},\n     {:initial_call, {:proc_lib, :init_p, 5}}\n   ]},\n  {#PID<0.130.0>, 19251,\n   [\n     Depot.Traffic,\n     {:current_function, {:gen_server, :loop, 5}},\n     {:initial_call, {:proc_lib, :init_p, 5}}\n   ]}\n]"},{"input":"Depot.RateTable |> Process.whereis() |> Process.info(:current_stacktrace)","title":"Read the stack of the RateTable","found":"Depot.RateTable waits for :file_server_2, in a call from line 21 of rate_table.ex: the File.read/1 of the rates file.","cost":"Safe. The BEAM reads the stack of the process.","transcript":"Depot.RateTable |> Process.whereis() |> Process.info(:current_stacktrace)\n{:current_stacktrace,\n [\n   {:gen, :do_call, 4, [file: ~c\"gen.erl\", line: 243]},\n   {:gen_server, :call, 3, [file: ~c\"gen_server.erl\", line: 1297]},\n   {:file, :call, 2, [file: ~c\"file.erl\", line: 3026]},\n   {Depot.RateTable, :handle_info, 2,\n    [file: ~c\"lib/depot/rate_table.ex\", line: 21]},\n   {:gen_server, :try_handle_info, 3, [file: ~c\"gen_server.erl\", line: 2434]},\n   {:gen_server, :handle_msg, 3, [file: ~c\"gen_server.erl\", line: 2420]},\n   {:proc_lib, :init_p_do_apply, 3, [file: ~c\"proc_lib.erl\", line: 333]}\n ]}"},{"input":":sys.get_state(Depot.RateTable)","title":"Read the state of the RateTable","found":"The process failed to load the rates millions of times, and loaded_at is nil.","cost":"Safe here. The state is small, and the process handles each message fast.","transcript":":sys.get_state(Depot.RateTable)\n%{path: \"rates/current.csv\", failures: 1981673, loaded_at: nil}"},{"input":"File.exists?(\"rates/current.csv\")","title":"Check the file","found":"The file does not exist. After each failure, Depot.RateTable sends :refresh to itself at once, with no delay.","cost":"Safe. The shell runs on the node, so the path is relative to the directory of the node.","transcript":"File.exists?(\"rates/current.csv\")\nfalse"}]}]},"mailbox":{"runs":[{"queue":99,"outcome":{"text":"returned 100","kind":"ok"},"requested":100,"get_state_ms":2162,"info_us":3},{"queue":299,"outcome":{"text":"exited in: :sys.get_state(Depot.Mailer)\n    ** (EXIT) time out","kind":"exit"},"requested":300,"get_state_ms":5003,"info_us":11}],"reply_ms":20,"timeout_ms":5000},"facts":{"remote":{"group_leader":true,"node":true,"same_os_process":true,"local_pid":true,"stopped_after_eof":true},"desk":{"get_state":true,"queue_top":"Depot.Mailer","mailer_stack":["Process.sleep/1","Depot.MailServer.send_email/2","Depot.Mailer.handle_cast/2"],"mailer_status":"waiting","trace_calls":2,"trace_returns":2,"trace_limit":true,"email_times_measured":2,"email_time_at_least_20_ms":true,"memory_top":"Depot.Quotes","cache_size_between_3000_and_4500":true,"keys_differ_only_in_at":true,"window_top":["Depot.RateTable",":file_server_2"],"rates_stack":[":file.call/2","Depot.RateTable.handle_info/2"],"rates_state":{"loaded_at":null,"failures_over_100_000":true},"file_exists":false,"parcels_alive":true,"sort_tops":{"memory":"Depot.Quotes","reductions":"Depot.RateTable","queue":"Depot.Mailer"},"busy_function_over_10_000_per_second":true,"quotes_calls_about_100":true,"emails_about_50":true,"dbg_printed_over_10_000":true,"recon_printed":10},"mailbox":[{"queue":100,"outcome":"ok","waited_for_each_message":true,"stopped_at_timeout":false,"info_under_a_millisecond":true},{"queue":300,"outcome":"exit","waited_for_each_message":false,"stopped_at_timeout":true,"info_under_a_millisecond":true}]}};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = n => Number(n).toLocaleString('en-AU');
const kb = bytes => `${num(Math.round(bytes / 1024))} KB`;

const seg = (root, items, current, pick) => {
  root.innerHTML = items.map(([value, label]) =>
    `<button type="button" data-v="${esc(value)}" aria-pressed="${value === current}">${label}</button>`).join('');
  root.addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b || !root.contains(b)) return;
    for (const x of $$('button[data-v]', root)) x.setAttribute('aria-pressed', String(x === b));
    pick(b.dataset.v);
  });
};

const mark = (text, words) => words.reduce(
  (html, word) => html.split(esc(word)).join(`<mark>${esc(word)}</mark>`), esc(text));

/* A live node, one command at a time */
{
  const D = DATA.desk;
  const PROMPT = 'iex(depot@127.0.0.1)';
  let problem = D.problems[0], step = 0;

  $('#lv-problem').innerHTML = D.problems.map((p, i) =>
    `<button class="btn" type="button" data-v="${p.id}" aria-pressed="${i === 0}"><b>${esc(p.title)}</b><small>${esc(p.focus)}</small></button>`).join('');
  $('#lv-problem').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    for (const x of $$('button', $('#lv-problem'))) x.setAttribute('aria-pressed', String(x === b));
    problem = D.problems.find(p => p.id === b.dataset.v);
    step = 0;
    draw();
  });

  const table = () => D.table.map(row => {
    const name = row.count > 1 ? `${row.name} × ${row.count}` : row.name;
    const on = row.name === problem.focus ? ' class="on"' : '';
    return `<tr${on}><td><code>${esc(name)}</code></td><td>${kb(row.memory)}</td><td>${num(row.reductions)}</td><td>${num(row.queue)}</td></tr>`;
  }).join('');

  const draw = () => {
    const s = problem.steps[step];
    const [input, ...rest] = s.transcript.split('\n');
    $('#lv-flow').innerHTML = problem.steps.map((x, i) =>
      `<li class="${i === step ? 'on' : ''}">${i + 1} · ${esc(x.title.split(' ').slice(0, 3).join(' '))}</li>`).join('');
    $('#lv-title').textContent = s.title;
    $('#lv-shell').innerHTML = `<span class="lvp">${esc(PROMPT)}${step + 1}&gt; </span><b>${esc(input)}</b>\n${mark(rest.join('\n'), [problem.focus])}`;
    $('#lv-found').textContent = s.found;
    $('#lv-cost').textContent = s.cost;
    $('#lv-symptom').textContent = problem.symptom;
    $('#lv-table').innerHTML = table();
    $('#lv-count').textContent = `Command ${step + 1} of ${problem.steps.length}`;
    $('#lv-prev').disabled = step === 0;
    $('#lv-next').disabled = step === problem.steps.length - 1;
  };

  $('#lv-prev').addEventListener('click', () => { if (step > 0) { step--; draw(); } });
  $('#lv-next').addEventListener('click', () => { if (step < problem.steps.length - 1) { step++; draw(); } });
  draw();
}

/* Where each line of a remote shell runs */
if ($('#rs')) {
  const R = DATA.remote;
  const STEPS = [
    {
      code: `$ ${R.command}`,
      text: `Your shell starts the node ${R.origin}. It connects to ${R.target} and starts the IEx shell there. The prompt shows the name of the target.`,
      on: ['you', 'link', 'them']
    },
    ...R.lines.map((line, i) => ({
      code: `iex(${R.target})${i + 1}> ${line.input}\n${line.output}`,
      text: [
        'node/0 returns the name of the node that runs the line: the target.',
        'System.pid/0 returns the ID of the operating system process of the target, not of your node. A test compares it with the ID that the target gave before the session.',
        'The shell process is on the target. Its pid starts with 0, and 0 means a process of the node that shows the pid.',
        'The group leader of the shell process is on your node. Each IO.puts and each result goes there, and your terminal shows it.'
      ][i],
      on: i === 3 ? ['you', 'link'] : ['them']
    })),
    {
      code: `iex(${R.target})5> ${R.eof}`,
      text: R.stopped
        ? 'The input ends, for example at the end of a pipe. The target node stops too. The tests of the example check this. Leave a remote shell in another way: section 3 shows how.'
        : 'The input ends.',
      on: ['them', 'down']
    }
  ];
  let step = 0;

  const nodes = on => `
    <div class="rsnode${on.includes('you') ? ' on' : ''}"><b>Your node</b><code>${esc(R.origin)}</code><span>reads the keys, prints the results</span></div>
    <div class="rslink${on.includes('link') ? ' on' : ''}" aria-hidden="true">distribution<br>over TCP</div>
    <div class="rsnode${on.includes('them') ? ' on' : ''}${on.includes('down') ? ' down' : ''}"><b>The target node</b><code>${esc(R.target)}</code><span>${on.includes('down') ? 'stopped' : 'runs each line'}</span></div>`;

  const draw = () => {
    const s = STEPS[step];
    $('#rs-nodes').innerHTML = nodes(s.on);
    $('#rs-code').textContent = s.code;
    $('#rs-text').textContent = s.text;
    $('#rs-count').textContent = `Step ${step + 1} of ${STEPS.length}`;
    $('#rs-prev').disabled = step === 0;
    $('#rs-next').disabled = step === STEPS.length - 1;
  };
  $('#rs-prev').addEventListener('click', () => { if (step > 0) { step--; draw(); } });
  $('#rs-next').addEventListener('click', () => { if (step < STEPS.length - 1) { step++; draw(); } });
  draw();
}

/* Sort all processes of the node by one key */
if ($('#so')) {
  const KEYS = [
    ['memory', 'Memory', kb, 'Depot.Quotes'],
    ['reductions', 'Reductions in 1 s', num, 'Depot.RateTable'],
    ['queue', 'Messages in the mailbox', num, 'Depot.Mailer']
  ];
  const PROBLEM = {
    'Depot.Quotes': 'the memory grows',
    'Depot.RateTable': 'the CPU is busy',
    'Depot.Mailer': 'emails arrive late'
  };
  let key = 'memory';

  const draw = () => {
    const [, , format] = KEYS.find(k => k[0] === key);
    const rows = DATA.sort[key];
    const max = Math.max(1, ...rows.map(r => r[key]));
    $('#so-rows').innerHTML = rows.map(r => {
      const width = Math.max(0.5, 100 * r[key] / max);
      const hit = PROBLEM[r.name] ? ' hit' : '';
      return `<div class="meter${hit}"><code>${esc(r.name)}</code><div class="bar"><i style="width:${width}%"></i></div><span>${format(r[key])}</span></div>`;
    }).join('');
    const top = rows[0].name;
    $('#so-v').textContent = PROBLEM[top]
      ? `The first process is ${top}. This key finds the problem "${PROBLEM[top]}".`
      : `The first process is ${top}.`;
  };
  seg($('#so-key'), KEYS.map(([v, label]) => [v, label]), key, v => { key = v; draw(); });
  draw();
}

/* A request for the state waits behind the mailbox */
if ($('#mb')) {
  const M = DATA.mailbox;
  const SCALE = 6000;
  let pick = String(M.runs[0].requested);

  const draw = () => {
    const run = M.runs.find(r => String(r.requested) === pick);
    const needed = run.queue * M.reply_ms;
    const pct = ms => `${Math.min(100, 100 * ms / SCALE)}%`;
    const ok = run.outcome.kind === 'ok';
    $('#mb-line').innerHTML = `
      <div class="mbtrack">
        <i class="mbneed" style="width:${pct(needed)}"></i>
        <i class="mbgot${ok ? '' : ' bad'}" style="width:${pct(run.get_state_ms)}"></i>
        <span class="mbtimeout" style="left:${pct(M.timeout_ms)}">timeout 5 s</span>
      </div>
      <div class="mbaxis"><span>0 s</span><span>2 s</span><span>4 s</span><span>6 s</span></div>
      <p class="legend"><b>Dark bar:</b> the wait of <code>:sys.get_state/1</code>. <b>Light bar:</b> ${num(run.queue)} messages × ${M.reply_ms} ms = ${num(needed)} ms.</p>`;
    $('#mb-table').innerHTML = `
      <tr><td><code>Process.info(pid, :message_queue_len)</code></td><td>${num(run.info_us)} µs</td><td>${num(run.queue)}</td></tr>
      <tr><td><code>:sys.get_state(Depot.Mailer)</code></td><td>${num(run.get_state_ms)} ms</td><td class="${ok ? '' : 'bad'}">${esc(run.outcome.text.split('\n')[0])}${ok ? '' : ' … time out'}</td></tr>`;
    $('#mb-v').textContent = ok
      ? `The answer came after the ${num(run.queue)} messages before it: ${num(run.get_state_ms)} ms.`
      : `The ${num(run.queue)} messages need ${num(needed)} ms, so the call stopped at the timeout. The request stays in the mailbox, and the Mailer continues.`;
  };
  seg($('#mb-queue'), M.runs.map(r => [String(r.requested), `${r.requested} messages`]), pick, v => { pick = v; draw(); });
  draw();
}

/* How much output one trace makes */
if ($('#tr')) {
  const T = DATA.trace;
  let fn = T.rates[0].function;

  const draw = () => {
    const rate = T.rates.find(r => r.function === fn);
    const busy = fn === T.rates[0].function;
    const rows = [
      ['Calls in one second', rate.per_second, ''],
      [':dbg, no limit: lines in one second', busy ? T.dbg.printed : rate.per_second, 'bad'],
      [`:recon_trace, limit ${T.recon.limit}: lines in total`, Math.min(T.recon.limit, rate.per_second), 'ok']
    ];
    const max = Math.log10(Math.max(...rows.map(r => r[1])) + 1);
    $('#tr-rows').innerHTML = rows.map(([label, value, cls]) =>
      `<div class="meter ${cls}"><span>${esc(label)}</span><div class="bar"><i style="width:${Math.max(0.5, 100 * Math.log10(value + 1) / max)}%"></i></div><span>${num(value)}</span></div>`).join('') +
      '<p class="legend">The bars use a log scale.</p>';
    $('#tr-v').textContent = busy
      ? `The example printed ${num(T.dbg.printed)} lines with :dbg in one second. :recon_trace printed ${T.recon.printed} lines and stopped the trace.`
      : `:dbg prints one line for each call: about ${num(rate.per_second)} lines each second, until you stop it. :recon_trace stops after ${T.recon.limit}.`;
  };
  seg($('#tr-fn'), T.rates.map(r => [r.function, `<code>${esc(r.function)}</code>`]), fn, v => { fn = v; draw(); });
  draw();
}
}
