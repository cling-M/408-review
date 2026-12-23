#!/usr/bin/env python3
"""408 复习站本地服务：动态扫描资料目录并生成复习节点索引。"""

import argparse
import json
import os
import re
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CONFIG_PATH = ROOT / "config.json"
SNAPSHOT_PATH = ROOT / "data" / "snapshot.json"

SUPPORTED_EXT = {
    ".md", ".markdown", ".txt", ".cpp", ".h", ".hpp", ".c", ".cc",
    ".py", ".java", ".go", ".js", ".ts", ".json", ".yml", ".yaml", ".sh",
}
IGNORE_DIRS = {".git", ".vscode", ".idea", "__pycache__", "node_modules"}
IGNORE_NAMES = {".DS_Store", ".gitkeep", "Thumbs.db", "head.h"}
# 前导编号 + 任意分隔符（下划线、空格、连字符或无分隔） + 标题
NUMBERED_RE = re.compile(r"^\s*(\d{1,4})\s*[_\-\s]*\s*(.+?)\s*$")
SEPARATOR_RE = re.compile(r"[_\-\s]+")


def load_config():
    cfg = {"sourceDir": "~/408-learning", "port": 8765}
    if CONFIG_PATH.exists():
        try:
            cfg.update(json.loads(CONFIG_PATH.read_text(encoding="utf-8")))
        except (OSError, ValueError):
            pass
    return cfg


def resolve_source(raw):
    return Path(os.path.expanduser(str(raw))).resolve()


def normalize_title(text):
    """下划线、空格、连字符视为等价分隔符；用于归并和搜索。"""
    return SEPARATOR_RE.sub("", text).casefold()


def parse_filename(filename):
    stem, ext = os.path.splitext(filename)
    match = NUMBERED_RE.match(stem)
    if not match:
        return None
    number = int(match.group(1))
    raw_title = match.group(2)
    title = SEPARATOR_RE.sub(" ", raw_title).strip()
    return number, title, normalize_title(title)


def read_text(path):
    data = path.read_bytes()
    for enc in ("utf-8-sig", "utf-8", "gb18030", "latin-1"):
        try:
            return data.decode(enc)
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", errors="replace")


def build_snapshot(source_dir):
    source_dir = resolve_source(source_dir)
    if not source_dir.is_dir():
        raise FileNotFoundError(f"资料目录不存在: {source_dir}")

    nodes = {}
    orphans = []
    subjects = set()
    file_count = 0

    for dirpath, dirnames, filenames in os.walk(source_dir):
        dirnames[:] = sorted(
            d for d in dirnames
            if d not in IGNORE_DIRS and not d.startswith(".") and not d.endswith(".dSYM")
        )
        rel_dir = Path(dirpath).relative_to(source_dir)
        subject = rel_dir.parts[0] if rel_dir.parts else "根目录"
        if subject != "根目录":
            subjects.add(subject)

        for filename in sorted(filenames):
            if filename in IGNORE_NAMES or filename.startswith("."):
                continue
            path = Path(dirpath) / filename
            if not path.is_file() or path.suffix.lower() not in SUPPORTED_EXT:
                continue
            rel_path = path.relative_to(source_dir).as_posix()
            file_count += 1
            content = read_text(path)
            file_entry = {
                "path": rel_path,
                "name": filename,
                "ext": path.suffix.lower(),
                "size": path.stat().st_size,
                "content": content,
            }
            parsed = parse_filename(filename)
            if parsed is None:
                orphans.append({
                    "id": "orphan:" + rel_path,
                    "subject": subject,
                    "path": rel_path,
                    "name": filename,
                    "ext": path.suffix.lower(),
                    "size": file_entry["size"],
                    "content": content,
                })
                continue

            number, title, norm_title = parsed
            node_id = f"{subject}::{number:04d}"
            if node_id not in nodes:
                nodes[node_id] = {
                    "id": node_id,
                    "subject": subject,
                    "number": number,
                    "code": f"{number:02d}",
                    "title": title,
                    "normTitle": norm_title,
                    "searchText": "",
                    "files": [],
                }
            node = nodes[node_id]
            # 同一编号下若出现多个标题变体，优先保留信息量更大的标题
            if len(title) > len(node["title"]):
                node["title"] = title
                node["normTitle"] = norm_title
            node["files"].append(file_entry)

    node_list = []
    for node in nodes.values():
        node["files"].sort(key=lambda f: f["name"])
        node["searchText"] = "\n".join(
            [node["title"], node["normTitle"], str(node["number"])]
            + [f["name"] + "\n" + f["content"] for f in node["files"]]
        ).casefold()
        node_list.append(node)

    node_list.sort(key=lambda n: (n["subject"], n["number"], n["title"]))
    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sourceDir": str(source_dir),
        "subjects": sorted(subjects),
        "nodes": node_list,
        "orphans": orphans,
        "stats": {
            "files": file_count,
            "nodes": len(node_list),
            "subjects": len({n["subject"] for n in node_list}),
            "directories": len(subjects),
            "orphans": len(orphans),
        },
    }


def write_snapshot(source_dir):
    snapshot = build_snapshot(source_dir)
    SNAPSHOT_PATH.parent.mkdir(parents=True, exist_ok=True)
    SNAPSHOT_PATH.write_text(
        json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    return snapshot


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, state=None, **kwargs):
        # SimpleHTTPRequestHandler.__init__ 会直接触发 handle()，state 必须先就位
        self.state = state or {}
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def _json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.split("?", 1)[0] == "/api/health":
            self._json({
                "ok": True,
                "sourceDir": str(self.state["source_dir"]),
                "generatedAt": self.state["snapshot"]["generatedAt"],
                "stats": self.state["snapshot"]["stats"],
            })
            return
        super().do_GET()

    def do_POST(self):
        if self.path.split("?", 1)[0] == "/api/rescan":
            try:
                snapshot = write_snapshot(self.state["source_dir"])
                self.state["snapshot"] = snapshot
                self._json({
                    "ok": True,
                    "generatedAt": snapshot["generatedAt"],
                    "stats": snapshot["stats"],
                })
            except Exception as exc:  # noqa: BLE001 - 返回给前端展示
                self._json({"ok": False, "error": str(exc)}, status=500)
            return
        self._json({"ok": False, "error": "Not found"}, status=404)

    def log_message(self, fmt, *args):
        if self.state.get("verbose"):
            super().log_message(fmt, *args)


def main():
    cfg = load_config()
    parser = argparse.ArgumentParser(description="408 复习站本地服务")
    parser.add_argument("--source", default=cfg["sourceDir"], help="资料目录，默认 ~/408-learning")
    parser.add_argument("--port", type=int, default=cfg["port"], help="本地端口，默认 8765")
    parser.add_argument("--scan", action="store_true", help="仅扫描生成快照后退出")
    parser.add_argument("--verbose", action="store_true", help="输出请求日志")
    args = parser.parse_args()

    source_dir = resolve_source(args.source)
    snapshot = write_snapshot(source_dir)
    print(f"已扫描: {source_dir}")
    print(f"节点 {snapshot['stats']['nodes']} 个，文件 {snapshot['stats']['files']} 个，有内容的学科 {snapshot['stats']['subjects']} 门（目录 {snapshot['stats']['directories']} 个）")
    print(f"快照: {SNAPSHOT_PATH}")
    if args.scan:
        return

    state = {"source_dir": source_dir, "snapshot": snapshot, "verbose": args.verbose}

    class BoundHandler(Handler):
        def __init__(self, *h_args, **h_kwargs):
            super().__init__(*h_args, state=state, **h_kwargs)

    server = ThreadingHTTPServer(("127.0.0.1", args.port), BoundHandler)
    print(f"服务已启动: http://127.0.0.1:{args.port}/  (Ctrl+C 停止)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
