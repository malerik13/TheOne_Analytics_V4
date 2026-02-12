from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'docs' / 'DEV_JOURNAL.md'
TARGET = ROOT / 'client' / 'src' / 'content' / 'devJournalTimeline.json'

ENTRY_RE = re.compile(r'^##\s+(\d{4}-\d{2}-\d{2})\s+\[([^\]]+)\]\s+\[([^\]]+)\]\s*$')
GOAL_RE = re.compile(r'\*\*Goal\*\*:\s*(.+)')
STATUS_RE = re.compile(r'\*\*Status\*\*:\s*(.+)')


def normalize_line(line: str) -> str:
    return line.strip().replace('\u00a0', ' ')


def parse_entries(text: str) -> list[dict]:
    lines = text.splitlines()
    entries: list[dict] = []
    current: dict | None = None
    body: list[str] = []

    def flush() -> None:
        nonlocal current, body
        if not current:
            return
        content_lines = [ln.rstrip() for ln in body if ln.strip()]
        goal = None
        status = None
        changes: list[str] = []

        for raw in content_lines:
            line = normalize_line(raw)
            if goal is None:
                m_goal = GOAL_RE.search(line)
                if m_goal:
                    goal = m_goal.group(1).strip()
            if status is None:
                m_status = STATUS_RE.search(line)
                if m_status:
                    status = m_status.group(1).strip()

        in_changes = False
        for raw in content_lines:
            line = normalize_line(raw)
            if '**Changes**' in line or '**Fix**' in line:
                in_changes = True
                continue
            if (
                line.startswith('**Impact**')
                or line.startswith('**Status**')
                or line.startswith('- **Impact**')
                or line.startswith('- **Status**')
            ):
                in_changes = False
                continue
            if in_changes and line.startswith('- '):
                cleaned = line[2:].strip()
                if cleaned.startswith('**Status**') or cleaned.startswith('**Impact**'):
                    continue
                if cleaned:
                    changes.append(cleaned)
            elif in_changes and line.startswith('1. '):
                cleaned = line[3:].strip()
                if cleaned:
                    changes.append(cleaned)

        if not changes:
            for raw in content_lines:
                line = normalize_line(raw)
                if line.startswith('- '):
                    cleaned = line[2:].strip()
                    if cleaned:
                        changes.append(cleaned)

        current['goal'] = goal
        current['status'] = status
        current['changes'] = changes[:8]
        current['body_markdown'] = '\n'.join(content_lines[:40])
        entries.append(current)
        current = None
        body = []

    for line in lines:
        match = ENTRY_RE.match(line)
        if match:
            flush()
            current = {
                'date': match.group(1),
                'author': match.group(2).strip(),
                'title': match.group(3).strip(),
            }
            body = []
            continue
        if current is not None:
            body.append(line)

    flush()
    return entries


def main() -> None:
    text = SOURCE.read_text(encoding='utf-8')
    entries = parse_entries(text)
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(json.dumps({'entries': entries}, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'written {TARGET} ({len(entries)} entries)')


if __name__ == '__main__':
    main()
