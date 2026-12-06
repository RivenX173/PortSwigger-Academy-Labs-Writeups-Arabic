#!/usr/bin/env python3
"""Build a temporary MkDocs source tree without touching the original writeups.

The repository is intentionally kept as-is: all Markdown lab files stay in their
original topic folders.  This script copies them into ``.site-docs`` at build
time, adds the home page and one index page per topic, and lets MkDocs publish
that temporary copy.
"""

from __future__ import annotations

import html
import json
import re
import shutil
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / ".site-docs"
SRC = ROOT / "site-src"

# Folders that must never be copied into the generated docs tree.
EXCLUDED_DIRS = {
    ".git",
    ".github",
    ".site-docs",
    "site",
    "site-src",
    "scripts",
    "overrides",
    "__pycache__",
    "node_modules",
    ".venv",
    "venv",
}

# Order here is the order of the cards on the home page.
# folder: (display title, icon code, search keywords, short Arabic description)
CATEGORIES: dict[str, tuple[str, str, str, str]] = {
    "Cross-site-scripting-XSS": (
        "Cross-Site Scripting (XSS)",
        "XSS",
        "xss cross site scripting cross-site-scripting حقن سكربت جافاسكريبت",
        "حقن أكواد JavaScript داخل صفحات الموقع وتنفيذها في متصفح الضحية.",
    ),
    "HTTP-request-smuggling": (
        "HTTP Request Smuggling",
        "HRS",
        "http request smuggling http-request-smuggling تهريب طلبات",
        "استغلال اختلاف تفسير حدود الطلبات بين الخوادم للتهريب بين الطلبات.",
    ),
    "SQL-injection": (
        "SQL Injection",
        "SQL",
        "sql injection sql-injection sqli حقن sql",
        "التلاعب في استعلامات قواعد البيانات عبر المدخلات غير الآمنة.",
    ),
    "Business-logic-vulnerabilities": (
        "Business Logic Vulnerabilities",
        "BL",
        "business logic vulnerabilities business-logic-vulnerabilities منطق الاعمال",
        "استغلال ثغرات منطق العمل في تدفقات التطبيق وقواعد الأعمال.",
    ),
    "Authentication": (
        "Authentication",
        "AUTH",
        "authentication مصادقة تسجيل دخول 2fa password reset",
        "ثغرات المصادقة، كلمات المرور، والتحقق متعدد العوامل.",
    ),
    "Access-control": (
        "Access Control",
        "AC",
        "access control access-control تحكم وصول صلاحيات idor",
        "تجاوز صلاحيات الوصول والوصول إلى بيانات أو وظائف غير مصرح بها.",
    ),
    "Web-cache-poisoning": (
        "Web Cache Poisoning",
        "WCP",
        "web cache poisoning web-cache-poisoning تسميم كاش",
        "تسميم ذاكرة التخزين المؤقت لخدمة محتوى خبيث لمستخدمين آخرين.",
    ),
    "Cross-site-request-forgery-CSRF": (
        "Cross-Site Request Forgery (CSRF)",
        "CSRF",
        "csrf cross site request forgery cross-site-request-forgery تزوير طلبات",
        "إجبار المتصفح على تنفيذ طلب غير مرغوب باسم المستخدم المسجل.",
    ),
    "Insecure-deserialization": (
        "Insecure Deserialization",
        "DES",
        "insecure deserialization insecure-deserialization فك تسلسل",
        "استغلال فك تسلسل البيانات غير الموثوقة لتنفيذ كود أو التلاعب بالحالة.",
    ),
    "Prototype-pollution": (
        "Prototype Pollution",
        "PP",
        "prototype pollution prototype-pollution تلويث prototype",
        "تلويث خصائص prototype في JavaScript للتأثير على سلوك التطبيق.",
    ),
    "XML-external-entity-XXE-injection": (
        "XML External Entity (XXE)",
        "XXE",
        "xxe xml external entity xml-external-entity-xxe-injection",
        "استغلال كيانات XML الخارجية لقراءة الملفات أو تنفيذ طلبات من الخادم.",
    ),
    "Web-LLM-attacks": (
        "Web LLM Attacks",
        "LLM",
        "web llm attacks web-llm-attacks ai prompt injection هجمات ذكاء اصطناعي",
        "هجمات على تطبيقات الذكاء الاصطناعي مثل Prompt Injection وتسريب الأدوات.",
    ),
    "HTTP-Host-header-attacks": (
        "HTTP Host Header Attacks",
        "HOST",
        "http host header attacks http-host-header-attacks هيدر host",
        "استغلال هيدر Host في الطلبات للتأثير على التوجيه أو توليد الروابط.",
    ),
    "JWT-attacks": (
        "JWT Attacks",
        "JWT",
        "jwt attacks jwt-attacks json web token",
        "ثغرات JSON Web Tokens مثل ضعف التوقيع أو التحقق من الخوارزمية.",
    ),
    "DOM-based-vulnerabilities": (
        "DOM-Based Vulnerabilities",
        "DOM",
        "dom based vulnerabilities dom-based-vulnerabilities ثغرات dom",
        "ثغرات تنشأ داخل JavaScript في المتصفح نتيجة التعامل غير الآمن مع DOM.",
    ),
    "Server-side-request-forgery-SSRF": (
        "Server-Side Request Forgery (SSRF)",
        "SSRF",
        "ssrf server side request forgery server-side-request-forgery-ssrf تزوير طلبات الخادم",
        "دفع الخادم لإرسال طلبات إلى وجهات داخلية أو غير متاحة للمستخدم.",
    ),
    "File-upload-vulnerabilities": (
        "File Upload Vulnerabilities",
        "UP",
        "file upload vulnerabilities file-upload-vulnerabilities رفع ملفات",
        "رفع ملفات خبيثة أو تجاوز قيود التحقق للوصول إلى تنفيذ كود.",
    ),
    "Server-side-template-injection-SSTI": (
        "Server-Side Template Injection (SSTI)",
        "SSTI",
        "ssti server side template injection server-side-template-injection-ssti حقن قوالب",
        "حقن تعبيرات داخل محركات القوالب للوصول إلى بيانات أو تنفيذ أوامر.",
    ),
    "Path-traversal": (
        "Path Traversal",
        "PT",
        "path traversal path-traversal directory traversal اختراق مسار",
        "الخروج من المسار المسموح للوصول إلى ملفات حساسة على الخادم.",
    ),
    "Race-conditions": (
        "Race Conditions",
        "RC",
        "race conditions race-conditions تسابق تزامن",
        "استغلال تزامن الطلبات لتجاوز القيود أو تنفيذ عمليات متعددة.",
    ),
    "OAuth-authentication": (
        "OAuth Authentication",
        "OA",
        "oauth authentication oauth-authentication",
        "ثغرات تدفقات OAuth مثل إعادة التوجيه وضعف التحقق من الحالة.",
    ),
    "MCP-server-vulnerabilities": (
        "MCP Server Vulnerabilities",
        "MCP",
        "mcp server vulnerabilities mcp-server-vulnerabilities model context protocol",
        "ثغرات خوادم Model Context Protocol وتكامل الأدوات مع نماذج الذكاء الاصطناعي.",
    ),
    "GraphQL-API-vulnerabilities": (
        "GraphQL API Vulnerabilities",
        "GQL",
        "graphql api vulnerabilities graphql-api-vulnerabilities",
        "ثغرات GraphQL مثل Introspection المفتوح وتجاوز الصلاحيات.",
    ),
    "Information-disclosure-vulnerabilities": (
        "Information Disclosure",
        "ID",
        "information disclosure information-disclosure-vulnerabilities تسريب معلومات",
        "تسريب بيانات حساسة عبر الرسائل أو الملفات أو سلوك التطبيق.",
    ),
    "Web-cache-deception": (
        "Web Cache Deception",
        "WCD",
        "web cache deception web-cache-deception خداع كاش",
        "خداع ذاكرة التخزين المؤقت لتخزين صفحات تحتوي بيانات خاصة.",
    ),
    "Clickjacking-UI-redressing": (
        "Clickjacking",
        "CJ",
        "clickjacking ui redressing clickjacking-ui-redressing",
        "تضمين الموقع داخل إطار خفي لخداع المستخدم في تنفيذ إجراءات.",
    ),
    "OS-command-injection": (
        "OS Command Injection",
        "OS",
        "os command injection os-command-injection حقن اوامر النظام",
        "حقن أوامر نظام التشغيل عبر مدخلات التطبيق غير المؤمّنة.",
    ),
    "NoSQL-injection": (
        "NoSQL Injection",
        "NSQL",
        "nosql injection nosql-injection حقن nosql",
        "حقن استعلامات في قواعد بيانات NoSQL لتجاوز التحقق أو استخراج البيانات.",
    ),
    "WebSockets": (
        "WebSockets",
        "WS",
        "websockets ws",
        "ثغرات اتصالات WebSockets مثل غياب التحقق أو تسريب البيانات.",
    ),
    "Essential-skills": (
        "Essential Skills",
        "ES",
        "essential skills essential-skills اساسيات",
        "مهارات أساسية في تحليل الطلبات والاستجابات وأدوات الأمن.",
    ),
    "API-testing": (
        "API Testing",
        "API",
        "api testing api-testing واجهات برمجة",
        "اختبار واجهات API واكتشاف ثغرات التوثيق والصلاحيات.",
    ),
    "Cross-origin-resource-sharing-CORS": (
        "CORS",
        "CORS",
        "cors cross origin resource sharing cross-origin-resource-sharing-cors",
        "إعدادات CORS غير الآمنة التي تسمح بقراءة بيانات عبر Origins غير موثوقة.",
    ),
    "Server-side-parameter-pollution": (
        "Server-Side Parameter Pollution (SSPP)",
        "SSPP",
        "sspp server side parameter pollution server-side-parameter-pollution تلويث معاملات",
        "تلويث معاملات الطلب للتأثير على استعلامات داخلية أو منطق الخادم.",
    ),
}

H1_LINK_RE = re.compile(r"^#\s+\[(.+?)\]\([^)]*\)\s*$", re.MULTILINE)
H1_TEXT_RE = re.compile(r"^#\s+(.+?)\s*$", re.MULTILINE)
MD_LINK_RE = re.compile(r"\[([^\]]+)\]\([^)]*\)")
INLINE_CODE_RE = re.compile(r"`([^`]*)`")
STRONG_RE = re.compile(r"(\*\*|__)(.+?)\1")
EM_RE = re.compile(r"(?<![A-Za-z0-9])([*_])([^*_]+)\1(?![A-Za-z0-9])")


def copy_lab_folders() -> list[Path]:
    """Copy every topic folder into the generated docs directory."""
    if DOCS.exists():
        shutil.rmtree(DOCS)
    DOCS.mkdir(parents=True)

    copied: list[Path] = []
    for entry in sorted(ROOT.iterdir()):
        if not entry.is_dir() or entry.name in EXCLUDED_DIRS or entry.name.startswith("."):
            continue
        target = DOCS / entry.name
        shutil.copytree(
            entry,
            target,
            ignore=shutil.ignore_patterns("README.md", ".pages", "__pycache__"),
        )
        copied.append(target)
    return copied


def clean_title(raw: str) -> str:
    """Turn a Markdown H1 into plain text suitable for nav, cards and search."""
    text = html.unescape(raw)
    text = MD_LINK_RE.sub(r"\1", text)
    text = INLINE_CODE_RE.sub(r"\1", text)
    text = STRONG_RE.sub(r"\2", text)
    text = EM_RE.sub(r"\2", text)
    text = re.sub(r"<[^>]+>", "", text)
    # Non-breaking and directional marks show up in some upstream headings.
    text = text.replace("\u00a0", " ").replace("\u200e", "").replace("\u200f", "")
    text = text.replace("`", "")
    return re.sub(r"\s+", " ", text).strip()


def lab_title(path: Path) -> str:
    """Read the first H1 of a writeup and return a clean title."""
    text = path.read_text(encoding="utf-8", errors="replace")
    match = H1_LINK_RE.search(text)
    if match:
        return clean_title(match.group(1))
    match = H1_TEXT_RE.search(text)
    if match:
        return clean_title(match.group(1))
    return clean_title(path.stem.replace("-", " "))


def add_page_title(path: Path, title: str) -> None:
    """Add a clean title to the generated copy only.

    The original Markdown H1 keeps its inline-code formatting, while MkDocs
    uses this front-matter title for the sidebar and browser title, so
    backticks no longer appear there.
    """
    text = path.read_text(encoding="utf-8", errors="replace").lstrip("\ufeff")
    title_line = f"title: {json.dumps(title, ensure_ascii=False)}"

    # Preserve an existing front matter block, if a future lab file has one.
    if text.startswith("---\n"):
        end = text.find("\n---", 4)
        if end != -1:
            existing = re.sub(
                r"^title:.*$", "", text[4:end], flags=re.MULTILINE
            ).strip("\n")
            block = f"{title_line}\n{existing}".strip("\n")
            path.write_text(
                f"---\n{block}\n---{text[end + 4:]}", encoding="utf-8"
            )
            return

    path.write_text(f"---\n{title_line}\n---\n\n{text}", encoding="utf-8")


def apply_page_titles(folders: list[Path]) -> None:
    """Give every copied lab a clean front-matter title for the sidebar."""
    for folder in folders:
        for lab in folder.glob("*.md"):
            if lab.name == "index.md":
                continue
            add_page_title(lab, lab_title(lab))


def make_topic_index(folder: Path, display: str, description: str) -> int:
    labs = sorted(p for p in folder.glob("*.md") if p.name != "index.md")
    lines = [
        "---",
        f"title: {display}",
        "---",
        "",
        f"# {display}",
        "",
        f'<p class="topic-intro">{html.escape(description)}</p>',
        "",
        f'<p class="topic-count">عدد اللابات: <strong>{len(labs)}</strong></p>',
        "",
        '<ul class="lab-list">',
    ]
    for lab in labs:
        # Raw HTML links are used here because some lab filenames contain
        # backticks/parentheses that confuse Markdown link destinations.
        url = quote(lab.stem) + "/"
        lines.append(f'  <li><a href="{url}">{html.escape(lab_title(lab))}</a></li>')
    lines.append("</ul>")

    (folder / "index.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    (folder / ".pages").write_text(f"title: {display}\n", encoding="utf-8")
    return len(labs)


def make_home(cards: str, labs_count: int, topics_count: int, labs_json: str) -> None:
    template = (SRC / "homepage.html").read_text(encoding="utf-8")
    page = (
        template.replace("{{CARDS}}", cards)
        .replace("{{LABS_COUNT}}", str(labs_count))
        .replace("{{TOPICS_COUNT}}", str(topics_count))
        .replace("{{LABS_JSON}}", labs_json)
    )
    front_matter = """---
title: الرئيسية
# لا تُضاف الصفحة الرئيسية إلى فهرس البحث الشامل:
search:
  exclude: true
hide:
  - navigation
  - toc
  - footer
---

"""
    (DOCS / "index.md").write_text(front_matter + page, encoding="utf-8")


def make_assets() -> None:
    target = DOCS / "stylesheets"
    target.mkdir(parents=True, exist_ok=True)
    shutil.copy2(SRC / "extra.css", target / "extra.css")
    js = DOCS / "javascripts"
    js.mkdir(parents=True, exist_ok=True)
    shutil.copy2(SRC / "homepage.js", js / "homepage.js")

    # Optional Google Search Console HTML verification file(s).
    for verification in list(ROOT.glob("google*.html")) + list(SRC.glob("google*.html")):
        shutil.copy2(verification, DOCS / verification.name)


def make_robots() -> None:
    (DOCS / "robots.txt").write_text(
        "User-agent: *\n"
        "Allow: /\n\n"
        "Sitemap: https://rivenx173.github.io/PortSwigger-Academy-Labs-Writeups-Arabic/sitemap.xml\n",
        encoding="utf-8",
    )


def main() -> None:
    folders = copy_lab_folders()
    make_assets()
    apply_page_titles(folders)

    by_name = {folder.name: folder for folder in folders}
    ordered = [by_name[name] for name in CATEGORIES if name in by_name]
    ordered += [folder for folder in folders if folder.name not in CATEGORIES]

    labs_count = 0
    topics_count = 0
    card_parts: list[str] = []
    lab_index: list[dict[str, str]] = []

    for folder in ordered:
        labs = sorted(p for p in folder.glob("*.md") if p.name != "index.md")
        if not labs:
            continue

        display, code, keywords, description = CATEGORIES.get(
            folder.name,
            (folder.name.replace("-", " "), folder.name[:4].upper(), folder.name, ""),
        )
        count = make_topic_index(folder, display, description)
        labs_count += count
        topics_count += 1

        for lab in labs:
            lab_index.append(
                {
                    "t": lab_title(lab),
                    "u": f"{folder.name}/{quote(lab.stem)}/",
                    "c": display,
                    "k": keywords,
                }
            )

        index = topics_count - 1
        card_parts.append(
            f'        <a class="card" style="--i:{index}" href="{folder.name}/" '
            f'data-keywords="{html.escape(keywords, quote=True)}">\n'
            f'          <span class="card-icon">{html.escape(code)}</span>\n'
            '          <span class="card-main">\n'
            f'            <span class="card-title" dir="ltr">{html.escape(display)}</span>\n'
            "          </span>\n"
            f'          <span class="card-count" title="عدد ملفات الشرح">{count}</span>\n'
            "        </a>"
        )

    labs_json = json.dumps(lab_index, ensure_ascii=False, separators=(",", ":"))
    # Keep the JSON safe inside a <script> element.
    labs_json = (
        labs_json.replace("<", "\\u003c")
        .replace(">", "\\u003e")
        .replace("&", "\\u0026")
    )

    make_home("\n\n".join(card_parts), labs_count, topics_count, labs_json)

    # Any topic not listed in CATEGORIES still gets a readable .pages file.
    for folder in folders:
        pages = folder / ".pages"
        if not pages.exists():
            pages.write_text(f"title: {folder.name.replace('-', ' ')}\n", encoding="utf-8")

    make_robots()
    print(f"Prepared {labs_count} lab pages in {topics_count} topics at {DOCS}")


if __name__ == "__main__":
    main()
