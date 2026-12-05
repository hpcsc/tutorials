import {CookieJar, JSDOM, VirtualConsole} from "jsdom";
import {execFileSync} from "node:child_process";

const base = process.env.BASE || "http://localhost:4078";
const serverNode = process.env.NODE_NAME || "lvtest@127.0.0.1";
const lines = [];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const note = text => lines.push(`-- ${text}`);
const shorten = frame =>
  frame
    .replace(/"(session|static|flash|_csrf_token)":"[^"]+"/g, '"$1":"…"')
    .replace(/_csrf_token=[^&]+/, "_csrf_token=…");

const rpc = (module, fun, args) =>
  execFileSync("elixir", [
    "--name", `recorder${process.pid}@127.0.0.1`, "--cookie", "lvexample", "-e",
    `IO.inspect(:rpc.call(:"${serverNode}", ${module}, :${fun}, ${args}))`
  ]).toString().trim();

function logFrames(window) {
  const NativeWebSocket = window.WebSocket;
  function LoggedWebSocket(url, protocols) {
    const socket = new NativeWebSocket(url, protocols);
    lines.push(`CONNECT ${shorten(url)}`);
    socket.addEventListener("message", event => lines.push(`SERVER  ${shorten(event.data)}`));
    const send = socket.send.bind(socket);
    socket.send = data => {
      lines.push(`BROWSER ${shorten(data)}`);
      send(data);
    };
    return socket;
  }
  LoggedWebSocket.prototype = NativeWebSocket.prototype;
  Object.assign(LoggedWebSocket, {CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3});
  window.WebSocket = LoggedWebSocket;
}

function addMissingBrowserApis(window) {
  window.CSS = {escape: text => String(text).replace(/[^a-zA-Z0-9_-]/g, c => "\\" + c)};
  window.HTMLCanvasElement.prototype.getContext = () =>
    new Proxy({}, {get: () => () => ({addColorStop() {}}), set: () => true});
  window.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}});
}

async function open(path, cookieJar = new CookieJar()) {
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", error => {
    if (!/Could not parse CSS|Not implemented: window.scroll/.test(error.message)) lines.push(`JSDOM ${error.message}`);
  });
  const dom = await JSDOM.fromURL(base + path, {
    virtualConsole, cookieJar,
    runScripts: "dangerously", resources: "usable", pretendToBeVisual: true,
    beforeParse(window) {
      addMissingBrowserApis(window);
      logFrames(window);
    }
  });
  await sleep(1200);
  return dom;
}

async function signIn(userId) {
  const cookieJar = new CookieJar();
  const home = await JSDOM.fromURL(base + "/", {cookieJar});
  const token = home.window.document.querySelector("meta[name=csrf-token]").content;
  const response = await fetch(base + "/session", {
    method: "POST",
    redirect: "manual",
    headers: {"content-type": "application/x-www-form-urlencoded", cookie: cookieJar.getCookieStringSync(base)},
    body: `_csrf_token=${encodeURIComponent(token)}&user_id=${userId}`
  });
  for (const cookie of response.headers.getSetCookie()) cookieJar.setCookieSync(cookie, base);
  return cookieJar;
}

const find = (dom, selector) => dom.window.document.querySelector(selector);
const showHtml = (dom, selector) => note(`${selector}: ${find(dom, selector).outerHTML.replace(/\s+/g, " ")}`);

function click(dom, selector) {
  note(`click ${selector}`);
  find(dom, selector).click();
}

function type(dom, selector, value) {
  note(`type "${value}" into ${selector}`);
  const input = find(dom, selector);
  input.focus();
  input.value = value;
  input.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
}

function blur(dom, selector) {
  note(`blur ${selector}`);
  find(dom, selector).dispatchEvent(new dom.window.FocusEvent("focusout", {bubbles: true}));
}

const scenarios = {
  async stock() {
    const dom = await open("/stock");
    click(dom, "button");
    await sleep(300);
    note("ShopWeb.StockLive.restock(2) in another process");
    rpc("ShopWeb.StockLive", "restock", "[2]");
    await sleep(300);
    for (let sale = 0; sale < 4; sale++) {
      click(dom, "button");
      await sleep(300);
    }
    click(dom, "button");
    await sleep(1800);
    showHtml(dom, "[data-phx-main]");
  },

  async counter() {
    const dom = await open("/counter");
    click(dom, "button");
    await sleep(300);
  },

  async announcements() {
    await open("/announcements");
    await sleep(2100);
    note('ShopWeb.AnnouncementLive.announce("Sale starts at 9") in another process');
    rpc("ShopWeb.AnnouncementLive", "announce", '["Sale starts at 9"]');
    await sleep(300);
  },

  async suppliers() {
    rpc("Shop.Repo", "delete_all", "[Shop.Inventory.Supplier]");
    rpc("Shop.Inventory", "create_supplier", '[1, %{name: "Beta", email: "a@example.com"}]');
    rpc("Shop.Inventory", "create_supplier", '[1, %{name: "Alpha", email: "z@example.com"}]');
    const dom = await open("/suppliers", await signIn(1));
    showHtml(dom, "#suppliers");
    note('Shop.Inventory.create_supplier(1, %{name: "Gamma", ...}) in another process');
    rpc("Shop.Inventory", "create_supplier", '[1, %{name: "Gamma", email: "g@example.com"}]');
    await sleep(300);
    click(dom, "nav a:nth-of-type(2)");
    await sleep(400);
    showHtml(dom, "#suppliers");
    click(dom, "#suppliers li:first-child button");
    await sleep(400);
    showHtml(dom, "#suppliers");
    rpc("Shop.Repo", "delete_all", "[Shop.Inventory.Supplier]");
  },

  async form() {
    const dom = await open("/suppliers/new", await signIn(1));
    type(dom, "#supplier_name", "A");
    await sleep(600);
    type(dom, "#supplier_name", "");
    await sleep(600);
    type(dom, "#supplier_email", "acme");
    blur(dom, "#supplier_email");
    await sleep(500);
    type(dom, "#supplier_name", "Acme");
    type(dom, "#supplier_email", "sales@acme.example");
    note("submit the form");
    find(dom, "#supplier-form").dispatchEvent(new dom.window.Event("submit", {bubbles: true, cancelable: true}));
    await sleep(1500);
    note(`location: ${dom.window.location.href}`);
    rpc("Shop.Repo", "delete_all", "[Shop.Inventory.Supplier]");
  },

  async stats() {
    await open("/stats", await signIn(1));
    await sleep(300);
  },

  async ratings() {
    const dom = await open("/ratings");
    click(dom, "#speed button");
    await sleep(300);
  },

  async shipment() {
    const dom = await open("/shipment");
    note(`the text of #shipped-at after the hook: ${find(dom, "#shipped-at").textContent}`);
    click(dom, "#toggle");
    await sleep(300);
    note(`the style of #details after the click: ${find(dom, "#details").getAttribute("style")}`);
  }
};

const scenario = scenarios[process.argv[2]];
if (!scenario) {
  console.error(`usage: node record_frames.mjs ${Object.keys(scenarios).join("|")}`);
  process.exit(1);
}
await scenario();
await sleep(200);
console.log(lines.join("\n"));
process.exit(0);
