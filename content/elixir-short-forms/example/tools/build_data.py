import json
import re
import subprocess
import sys
from pathlib import Path

tools = Path(__file__).resolve().parent
data = tools.parent / "_build" / "tools"
template = tools / "app.template.js"
out = tools.parent.parent / "app.js"
desk = json.load(open(data / "desk.json"))
w = json.load(open(data / "widgets.json"))


def first_part(text):
    parts = text.strip().split("\n\n")
    keep = parts[0]
    if len(parts) > 1 and parts[1].startswith("    "):
        keep += " " + parts[1]
    keep = re.sub(r"\s+", " ", keep).strip()
    keep = re.sub(r"\{ ", "{", re.sub(r" \}", "}", keep))
    keep = keep.split(" This protocol is implemented for")[0]
    if keep.count("(") > keep.count(")"):
        keep += ")"
    return keep


def result_text(r):
    if r["kind"] == "ok":
        lines = []
        if r["printed"]:
            lines.append("prints: " + r["printed"].strip())
        lines.append("returns: " + r["text"])
        return "\n".join(lines), False
    if r["kind"] == "compile_error":
        if r["diagnostics"]:
            return "the compile fails:\nerror: " + r["diagnostics"][0]["message"].split("\n")[0], True
        m = re.search(r"error: (.*?)\. Therefore", r["text"], re.S)
        return "the compile fails:\nerror: " + re.sub(r"\s+", " ", m.group(1)) + ".", True
    return "raises:\n" + first_part(r["text"]), True


readings = {}
for key in ["block", "parens"]:
    readings[key] = []
    for item in w[key]:
        text, bad = result_text(item["result"])
        readings[key].append({"code": item["code"], "reading": item["reading"], "result": text, "bad": bad})

branches = {k: {"code": v["code"], "printed": v["printed"].strip(), "value": v["value"]} for k, v in w["branches"].items()}

keyword = []
for item in w["keyword"]:
    if item["ok"]:
        join_text, join_bad = result_text(item["join"])
        keyword.append({
            "code": item["code"], "ok": True, "long": item["long"], "get": item["get"],
            "map": item["map"], "join": join_text.replace("returns: ", "").replace("raises:\n", ""), "joinBad": join_bad,
        })
    else:
        text, _ = result_text(item["error"])
        keyword.append({"code": item["code"], "ok": False, "error": text.replace("the compile fails:\nerror: ", "")})

dot = {"values": w["dot_values"], "forms": w["dot_forms"], "cells": {}}
for k, v in w["dot"].items():
    dot["cells"][k] = {
        "ok": v["kind"] == "ok",
        "text": v["text"] if v["kind"] == "ok" else first_part(v["text"]),
        "warnings": v["warnings"],
    }

capture = []
for item in w["capture"]:
    if item["ok"]:
        capture.append({k: item[k] for k in ["code", "ok", "long", "arity", "type", "inspect", "call", "result", "same"]})
    else:
        capture.append({"code": item["code"], "ok": False, "error": item["diagnostics"][0]["message"]})

py = subprocess.run(
    [sys.executable, "-I", "-c", """
import json
out = {}
for name, v in [("nil", None), ("false", False), ("0", 0), ('""', ""), ("[]", []), ('"Ann"', "Ann"), ("true", True)]:
    out[name] = {"or": repr(v or "default"), "not": repr(not v), "if": repr("then" if v else "else"), "py": repr(v)}
print(json.dumps(out))
"""],
    capture_output=True, text=True, check=True,
)
python = json.loads(py.stdout)

truthy = []
for item in w["truthy"]:
    rows = item["rows"]
    v = item["value"]
    truthy.append({
        "value": v,
        "elixir": [
            {"expr": rows[k]["expr"], "ok": rows[k]["kind"] == "ok",
             "text": rows[k]["text"] if rows[k]["kind"] == "ok" else first_part(rows[k]["text"])}
            for k in ["or_or", "not", "or", "if"]
        ],
        "python": [
            {"expr": f'{python[v]["py"]} or "default"', "text": python[v]["or"]},
            {"expr": f'not {python[v]["py"]}', "text": python[v]["not"]},
            {"expr": f'"then" if {python[v]["py"]} else "else"', "text": python[v]["if"]},
        ],
    })

match = {
    "clauses": [
        "[head | tail] ->", "%{name: name} ->", "\"GET \" <> path ->", "{:ok, result} ->",
        "^expected ->", "<<size::8, rest::binary>> ->", "_ ->",
    ],
    "values": w["match"],
}

forms = json.dumps(desk, indent=1, ensure_ascii=False)
readings_js = json.dumps(readings, indent=1, ensure_ascii=False)
compact = lambda x: json.dumps(x, ensure_ascii=False, separators=(", ", ": "))

block = "\n".join([
    f"const FORMS = {forms};",
    f"const READINGS = {readings_js};",
    f"const BRANCHES = {compact(branches)};",
    f"const KEYWORD = {compact(keyword)};",
    f"const DOT = {compact(dot)};",
    f"const CAPTURE = {compact(capture)};",
    f"const TRUTHY = {compact(truthy)};",
    f"const MATCH = {compact(match)};",
])

text = open(template).read()
assert "/*@DATA@*/" in text
open(out, "w").write(text.replace("/*@DATA@*/", block))
print(f"wrote {out}")
