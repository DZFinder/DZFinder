"""
AgentiX Browser Automation Service
===================================
FastAPI microservice wrapping browser-use for CDP-based browser automation.
Provides a unified HTTP API for the AgentiX BrowserAgent tools.

Usage:
    pip install -r requirements.txt
    python run.py

Environment:
    BROWSER_HEADLESS     - Run headless (default: false)
    BROWSER_CDP_URL      - Connect to existing browser via CDP (optional)
    BROWSER_SERVICE_PORT - Port to run the service on (default: 8766)
    BROWSER_USE_LOGGING_LEVEL - Logging level (default: warning)
"""

from __future__ import annotations

import asyncio
import base64
import io
import json
import logging
import os
import re
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

logging.basicConfig(level=os.getenv("BROWSER_USE_LOGGING_LEVEL", "warning").upper())
logger = logging.getLogger("agentix-browser")

BROWSER_HEADLESS = os.getenv("BROWSER_HEADLESS", "false").lower() in ("true", "1", "yes")
BROWSER_SERVICE_PORT = int(os.getenv("BROWSER_SERVICE_PORT", "8766"))
BROWSER_CDP_URL = os.getenv("BROWSER_CDP_URL", None)

browser = None
browser_session = None


async def ensure_browser():
    global browser, browser_session
    if browser_session is not None:
        return browser_session

    try:
        from browser_use import Browser, BrowserProfile
        from browser_use.browser.session import BrowserSession
    except ImportError:
        raise RuntimeError(
            "browser-use is not installed. Run: pip install browser-use"
        )

    profile = BrowserProfile(
        headless=BROWSER_HEADLESS,
        cdp_url=BROWSER_CDP_URL,
    )
    browser = Browser(browser_profile=profile)
    browser_session = BrowserSession(browser_profile=profile)
    await browser_session.start()
    logger.info("Browser session started (headless=%s)", BROWSER_HEADLESS)
    return browser_session


async def get_page():
    session = await ensure_browser()
    page = session.current_page
    if page is None:
        raise HTTPException(status_code=503, detail="No active browser page")
    return page


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("AgentiX Browser Service starting on port %d", BROWSER_SERVICE_PORT)
    yield
    global browser_session, browser
    if browser_session:
        try:
            await browser_session.stop()
        except Exception:
            pass
    if browser:
        try:
            await browser.close()
        except Exception:
            pass


app = FastAPI(title="AgentiX Browser Service", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


# ─── Request/Response Models ────────────────────────────────────────────────

class NavigateRequest(BaseModel):
    url: str
    new_tab: bool = False

class SearchRequest(BaseModel):
    query: str
    engine: str = "duckduckgo"

class ClickRequest(BaseModel):
    selector: str
    index: int = 0

class TypeRequest(BaseModel):
    selector: str
    text: str
    clear: bool = True
    press_enter: bool = False

class SelectRequest(BaseModel):
    selector: str
    option: str

class ScrollRequest(BaseModel):
    direction: str = "down"
    pages: float = 1
    selector: Optional[str] = None

class HoverRequest(BaseModel):
    selector: str

class SendKeysRequest(BaseModel):
    keys: str

class UploadFileRequest(BaseModel):
    selector: str
    file_path: str

class ScreenshotRequest(BaseModel):
    save_path: Optional[str] = None
    full_page: bool = False

class ExtractRequest(BaseModel):
    query: str
    output_schema: Optional[dict] = None
    extract_links: bool = False
    extract_images: bool = False

class FindElementsRequest(BaseModel):
    css_selector: str
    max_results: int = 20

class DropdownOptionsRequest(BaseModel):
    selector: str

class SearchPageRequest(BaseModel):
    pattern: str
    max_results: int = 10

class TabSwitchRequest(BaseModel):
    tab_id: str

class TabCloseRequest(BaseModel):
    tab_id: Optional[str] = None

class WaitRequest(BaseModel):
    seconds: Optional[float] = None
    selector: Optional[str] = None
    navigation: bool = False

class SavePdfRequest(BaseModel):
    path: Optional[str] = None

class HighlightRequest(BaseModel):
    selector: str
    remove: bool = False

class GetStateRequest(BaseModel):
    include_text: bool = True
    max_elements: int = 100


# ─── Helper: Execute JS on page ─────────────────────────────────────────────

async def js_evaluate(page, expression: str) -> Any:
    result = await page.evaluate(expression)
    return result


# ─── Helper: CSS selector → element index mapping ───────────────────────────

_SELECTOR_TO_INDEX_JS = """
(selector, index = 0) => {
    const els = document.querySelectorAll(selector);
    if (els.length === 0) return { found: false, error: 'Element not found: ' + selector };
    if (index >= els.length) return { found: false, error: `Index ${index} out of range (${els.length} elements)` };
    return { found: true, tagName: els[index].tagName, text: els[index].textContent?.slice(0, 200) };
}
"""


# ─── Endpoints ──────────────────────────────────────────────────────────────

@app.post("/navigate")
async def navigate(req: NavigateRequest):
    session = await ensure_browser()
    try:
        if req.new_tab:
            page = await session.create_tab(req.url)
        else:
            page = await get_page()
            await page.goto(req.url, wait_until="domcontentloaded", timeout=30000)

        await page.wait_for_load_state("networkidle", timeout=15000)
        title = await page.title()
        url = page.url
        return {"url": url, "title": title, "tab_id": str(id(page))}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/go-back")
async def go_back():
    page = await get_page()
    try:
        await page.go_back(wait_until="domcontentloaded", timeout=15000)
        title = await page.title()
        return {"url": page.url, "title": title}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/search")
async def search(req: SearchRequest):
    engines = {
        "duckduckgo": "https://duckduckgo.com/?q=",
        "google": "https://www.google.com/search?q=",
        "bing": "https://www.bing.com/search?q=",
    }
    base = engines.get(req.engine, engines["duckduckgo"])
    url = base + req.query.replace(" ", "+")
    session = await ensure_browser()
    page = await get_page()
    try:
        await page.goto(url, wait_until="domcontentloaded", timeout=30000)
        await page.wait_for_load_state("networkidle", timeout=15000)
        title = await page.title()
        return {"url": page.url, "title": title}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/get-state")
async def get_state(req: GetStateRequest):
    page = await get_page()
    try:
        state_js = f"""
        (includeText = true, maxElements = 100) => {{
            const result = {{
                url: location.href,
                title: document.title,
                interactiveElements: [],
                forms: [],
                headings: [],
                links: [],
                textContent: '',
                meta: {{}}
            }};

            function genSelector(el) {{
                if (el.id) return '#' + CSS.escape(el.id);
                const parts = [];
                let cur = el;
                for (let d = 0; d < 4 && cur && cur !== document.body; d++) {{
                    let s = cur.tagName.toLowerCase();
                    if (cur.id) {{ parts.unshift('#' + CSS.escape(cur.id)); break; }}
                    const parent = cur.parentElement;
                    if (parent) {{
                        const siblings = Array.from(parent.children).filter(c => c.tagName === cur.tagName);
                        if (siblings.length > 1) s += ':nth-of-type(' + (siblings.indexOf(cur) + 1) + ')';
                    }}
                    parts.unshift(s);
                    cur = parent;
                }}
                return parts.join(' > ');
            }}

            function findLabel(input) {{
                if (input.id) {{
                    const label = document.querySelector('label[for="' + CSS.escape(input.id) + '"]');
                    if (label) return label.textContent?.trim();
                }}
                const parent = input.closest('label');
                if (parent) {{
                    const clone = parent.cloneNode(true);
                    clone.querySelectorAll('input, textarea, select').forEach(e => e.remove());
                    const t = clone.textContent?.trim();
                    if (t) return t;
                }}
                return input.getAttribute('aria-label') || input.getAttribute('title') || undefined;
            }}

            const selector = [
                "input:not([type='hidden'])", "textarea", "select", "button",
                '[role="button"]', '[role="link"]', '[role="textbox"]',
                '[role="checkbox"]', '[role="radio"]', '[role="combobox"]',
                'a[href]', "[contenteditable='true']"
            ].join(', ');

            document.querySelectorAll(selector).forEach((el, i) => {{
                if (i >= maxElements) return;
                const rect = el.getBoundingClientRect();
                if (rect.width === 0 && rect.height === 0) return;
                const entry = {{
                    selector: genSelector(el),
                    tag: el.tagName.toLowerCase(),
                    type: el.getAttribute('type') || undefined,
                    label: findLabel(el),
                    placeholder: el.getAttribute('placeholder') || undefined,
                    value: undefined,
                    href: undefined,
                    disabled: (el.disabled) || undefined,
                    required: (el.required) || undefined,
                    rect: {{ x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) }}
                }};

                const tag = el.tagName.toLowerCase();
                if (tag === 'input' || tag === 'textarea') {{
                    const inputType = el.getAttribute('type');
                    if (inputType === 'password') entry.value = '••••••••';
                    else if (inputType === 'checkbox' || inputType === 'radio') entry.value = String(el.checked);
                    else if (el.value) entry.value = el.value.length > 200 ? el.value.slice(0, 200) + '…' : el.value;
                }}
                if (tag === 'select') {{
                    entry.value = el.value || undefined;
                    entry.options = Array.from(el.options).map(o => o.text).filter(Boolean).slice(0, 20);
                }}
                if (tag === 'a') entry.href = el.href;
                result.interactiveElements.push(entry);
            }});

            document.querySelectorAll('form').forEach(form => {{
                const fields = result.interactiveElements.filter(ie => {{
                    const el = document.querySelector(ie.selector);
                    return el && form.contains(el);
                }});
                if (fields.length > 0) {{
                    result.forms.push({{
                        id: form.id || undefined,
                        name: form.getAttribute('name') || undefined,
                        action: form.getAttribute('action') || undefined,
                        fields: fields
                    }});
                }}
            }});

            document.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((el, i) => {{
                if (i >= 50) return;
                const text = el.textContent?.trim();
                if (text) result.headings.push({{ level: parseInt(el.tagName[1]), text: text.slice(0, 200) }});
            }});

            document.querySelectorAll('a[href]').forEach((el, i) => {{
                if (i >= 100) return;
                const text = el.textContent?.trim();
                if (text && el.href && !el.href.startsWith('javascript:'))
                    result.links.push({{ text: text.slice(0, 100), href: el.href }});
            }});

            if (includeText) {{
                const main = document.querySelector('article, main, [role="main"], #content, #main') || document.body;
                const raw = main.innerText || '';
                result.textContent = raw.length > 80000 ? raw.slice(0, 80000) + '\\n…[truncated]' : raw;
            }}

            result.meta = {{
                charCount: (result.textContent || '').length,
                elementCount: result.interactiveElements.length,
                formCount: result.forms.length,
                inputCount: result.interactiveElements.filter(ie =>
                    ie.tag === 'input' || ie.tag === 'textarea' || ie.tag === 'select'
                ).length
            }};

            return result;
        }}
        """
        state = await js_evaluate(page, state_js)
        if not state:
            state = {"url": page.url, "title": await page.title(), "interactiveElements": [], "forms": [], "headings": [], "links": [], "textContent": "", "meta": {}}

        llm_lines = ["=== PAGE SNAPSHOT ==="]
        llm_lines.append(f"Title: {state.get('title', '')}")
        llm_lines.append(f"URL: {state.get('url', '')}")
        llm_lines.append("")

        for h in state.get("headings", [])[:20]:
            llm_lines.append(f"{'#' * h['level']} {h['text']}")
        llm_lines.append("")

        if state.get("forms"):
            llm_lines.append("--- FORMS ---")
            for form in state["forms"]:
                llm_lines.append(f"Form: {form.get('name') or form.get('id') or '(unnamed)'}")
                for field in form.get("fields", []):
                    label = field.get("label") or field.get("placeholder") or "(unlabeled)"
                    value = f' [current: "{field["value"]}"]' if field.get("value") else ""
                    opts = f" [options: {', '.join(field.get('options', []))}]" if field.get("options") else ""
                    req = " (required)" if field.get("required") else ""
                    dis = " (disabled)" if field.get("disabled") else ""
                    llm_lines.append(f"  {field['tag']}<{field.get('type', '')}> \"{label}\"{value}{opts}{req}{dis} → {field['selector']}")
                llm_lines.append("")

        if state.get("interactiveElements") and not state.get("forms"):
            llm_lines.append("--- INTERACTIVE ELEMENTS ---")
            for ie in state["interactiveElements"][:50]:
                label = ie.get("label") or ie.get("placeholder") or "(unlabeled)"
                value = f' = "{ie["value"]}"' if ie.get("value") else ""
                llm_lines.append(f"{ie['tag']}<{ie.get('type', '')}> \"{label}\"{value} → {ie['selector']}")
            llm_lines.append("")

        if state.get("textContent"):
            llm_lines.append("--- PAGE TEXT ---")
            llm_lines.append(state["textContent"][:30000])
        llm_lines.append("=== END SNAPSHOT ===")

        return {"state": state, "llm_formatted": "\n".join(llm_lines)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/click")
async def click(req: ClickRequest):
    page = await get_page()
    try:
        result = await js_evaluate(page, _SELECTOR_TO_INDEX_JS)
        elements = await page.query_selector_all(req.selector)
        if not elements or req.index >= len(elements):
            raise HTTPException(status_code=404, detail=f"Element not found: {req.selector}")
        el = elements[req.index]
        await el.scroll_into_view_if_needed()
        await el.click(timeout=10000)
        await page.wait_for_load_state("networkidle", timeout=10000)
        return {"clicked": True, "new_url": page.url}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/type")
async def type_text(req: TypeRequest):
    page = await get_page()
    try:
        elements = await page.query_selector_all(req.selector)
        if not elements:
            raise HTTPException(status_code=404, detail=f"Element not found: {req.selector}")
        el = elements[0]
        await el.scroll_into_view_if_needed()
        if req.clear:
            await el.fill("")
        await el.type(req.text, delay=50)
        if req.press_enter:
            await el.press("Enter")
            await page.wait_for_load_state("networkidle", timeout=10000)
        value = await el.evaluate("el => el.value || el.textContent")
        return {"value": value}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/select")
async def select_option(req: SelectRequest):
    page = await get_page()
    try:
        elements = await page.query_selector_all(req.selector)
        if not elements:
            raise HTTPException(status_code=404, detail=f"Element not found: {req.selector}")
        el = elements[0]
        await el.select_option(label=req.option)
        value = await el.evaluate("el => el.value")
        return {"value": value}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/scroll")
async def scroll(req: ScrollRequest):
    page = await get_page()
    try:
        if req.selector:
            elements = await page.query_selector_all(req.selector)
            if elements:
                el = elements[0]
                delta = 500 * req.pages if req.direction == "down" else -500 * req.pages
                await el.evaluate(f"el => el.scrollBy(0, {delta})")
        else:
            delta = 500 * req.pages if req.direction == "down" else -500 * req.pages
            await page.evaluate(f"window.scrollBy(0, {delta})")
        return {"success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/hover")
async def hover(req: HoverRequest):
    page = await get_page()
    try:
        elements = await page.query_selector_all(req.selector)
        if not elements:
            raise HTTPException(status_code=404, detail=f"Element not found: {req.selector}")
        el = elements[0]
        await el.scroll_into_view_if_needed()
        await el.hover()
        return {"success": True}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/send-keys")
async def send_keys(req: SendKeysRequest):
    page = await get_page()
    try:
        await page.keyboard.press(req.keys)
        return {"success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/upload-file")
async def upload_file(req: UploadFileRequest):
    page = await get_page()
    try:
        elements = await page.query_selector_all(req.selector)
        if not elements:
            raise HTTPException(status_code=404, detail=f"Element not found: {req.selector}")
        el = elements[0]
        await el.set_input_files(req.file_path)
        files = await el.evaluate("el => Array.from(el.files).map(f => f.name)")
        return {"files": files}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/screenshot")
async def screenshot(req: ScreenshotRequest):
    page = await get_page()
    try:
        buf = await page.screenshot(full_page=req.full_page)
        b64 = base64.b64encode(buf).decode("ascii")
        path = None
        if req.save_path:
            Path(req.save_path).parent.mkdir(parents=True, exist_ok=True)
            Path(req.save_path).write_bytes(buf)
            path = req.save_path
        return {"image_base64": b64, "path": path}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/extract")
async def extract(req: ExtractRequest):
    page = await get_page()
    try:
        extract_js = """
        (query, extractLinks, extractImages) => {
            const results = [];
            const text = document.body.innerText || '';
            const regex = new RegExp(query.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&'), 'gi');
            let match;
            while ((match = regex.exec(text)) !== null && results.length < 20) {
                const start = Math.max(0, match.index - 100);
                const end = Math.min(text.length, match.index + match[0].length + 100);
                results.push({
                    match: match[0],
                    context: text.slice(start, end)
                });
            }

            const data = { matches: results, fullText: text.slice(0, 50000) };

            if (extractLinks) {
                data.links = Array.from(document.querySelectorAll('a[href]')).map(a => ({
                    text: a.textContent?.trim()?.slice(0, 200),
                    href: a.href
                })).filter(l => l.text && l.href).slice(0, 50);
            }

            if (extractImages) {
                data.images = Array.from(document.querySelectorAll('img[src]')).map(img => ({
                    alt: img.alt || '',
                    src: img.src,
                    width: img.naturalWidth,
                    height: img.naturalHeight
                })).filter(i => i.width > 50 && i.height > 50).slice(0, 20);
            }

            return data;
        }
        """
        data = await js_evaluate(page, extract_js, req.query, req.extract_links, req.extract_images)
        return {"data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/find-elements")
async def find_elements(req: FindElementsRequest):
    page = await get_page()
    try:
        find_js = """
        (cssSelector, maxResults) => {
            const elements = [];
            document.querySelectorAll(cssSelector).forEach((el, i) => {
                if (i >= maxResults) return;
                const rect = el.getBoundingClientRect();
                if (rect.width === 0 && rect.height === 0) return;
                elements.push({
                    selector: cssSelector + ':nth-of-type(' + (i + 1) + ')',
                    tag: el.tagName.toLowerCase(),
                    text: (el.textContent || '').trim().slice(0, 300),
                    attributes: Object.fromEntries(
                        Array.from(el.attributes).filter(a => ['id', 'class', 'href', 'src', 'type', 'name', 'value', 'placeholder', 'aria-label'].includes(a.name)).map(a => [a.name, a.value])
                    ),
                    rect: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) }
                });
            });
            return { elements: elements, count: elements.length };
        }
        """
        result = await js_evaluate(page, find_js, req.css_selector, req.max_results)
        return result or {"elements": [], "count": 0}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/get-dropdown-options")
async def get_dropdown_options(req: DropdownOptionsRequest):
    page = await get_page()
    try:
        options_js = """
        (selector) => {
            const el = document.querySelector(selector);
            if (!el || el.tagName !== 'SELECT') return { error: 'Not a <select> element' };
            return {
                options: Array.from(el.options).map(o => ({ text: o.text, value: o.value, selected: o.selected })),
                current_value: el.value
            };
        }
        """
        result = await js_evaluate(page, options_js, req.selector)
        if "error" in result:
            raise HTTPException(status_code=400, detail=result["error"])
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/search-page")
async def search_page(req: SearchPageRequest):
    page = await get_page()
    try:
        search_js = """
        (pattern, maxResults) => {
            const matches = [];
            try {
                const regex = new RegExp(pattern, 'gi');
                const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
                let node;
                while ((node = walker.nextNode()) && matches.length < maxResults) {
                    const text = node.textContent;
                    let match;
                    while ((match = regex.exec(text)) !== null && matches.length < maxResults) {
                        const start = Math.max(0, match.index - 80);
                        const end = Math.min(text.length, match.index + match[0].length + 80);
                        const parent = node.parentElement;
                        matches.push({
                            match: match[0],
                            context: text.slice(start, end),
                            element: parent ? parent.tagName.toLowerCase() : 'text',
                            selector: parent && parent.id ? '#' + CSS.escape(parent.id) : ''
                        });
                    }
                }
            } catch(e) {
                return { matches: [], count: 0, error: e.message };
            }
            return { matches: matches, count: matches.length };
        }
        """
        result = await js_evaluate(page, search_js, req.pattern, req.max_results)
        return result or {"matches": [], "count": 0}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/tabs")
async def list_tabs():
    session = await ensure_browser()
    try:
        tabs = []
        for i, page in enumerate(session.pages):
            tabs.append({
                "id": str(id(page)),
                "url": page.url,
                "title": await page.title() if page.url else "",
                "active": page == session.current_page,
            })
        active = next((t["id"] for t in tabs if t["active"]), None)
        return {"tabs": tabs, "active_tab": active}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/tab/switch")
async def switch_tab(req: TabSwitchRequest):
    session = await ensure_browser()
    try:
        for page in session.pages:
            if str(id(page)) == req.tab_id:
                session.current_page = page
                await page.bring_to_front()
                title = await page.title()
                return {"url": page.url, "title": title}
        raise HTTPException(status_code=404, detail=f"Tab not found: {req.tab_id}")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/tab/close")
async def close_tab(req: TabCloseRequest):
    session = await ensure_browser()
    try:
        target_id = req.tab_id
        if not target_id:
            target_id = str(id(session.current_page))

        for page in session.pages:
            if str(id(page)) == target_id:
                await page.close()
                session.pages.remove(page)
                if session.current_page == page and session.pages:
                    session.current_page = session.pages[0]
                return {"success": True}

        raise HTTPException(status_code=404, detail=f"Tab not found: {target_id}")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/wait")
async def wait(req: WaitRequest):
    page = await get_page()
    try:
        if req.seconds is not None:
            await asyncio.sleep(min(req.seconds, 30))
            return {"condition": "timeout", "satisfied": True}

        if req.selector:
            await page.wait_for_selector(req.selector, timeout=30000)
            return {"condition": "element_present", "selector": req.selector, "satisfied": True}

        if req.navigation:
            await page.wait_for_load_state("networkidle", timeout=30000)
            return {"condition": "navigation_complete", "satisfied": True}

        return {"condition": "none", "satisfied": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/save-pdf")
async def save_pdf(req: SavePdfRequest):
    page = await get_page()
    try:
        pdf_bytes = await page.pdf()
        path = req.path or str(Path.cwd() / "page.pdf")
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        Path(path).write_bytes(pdf_bytes)
        return {"path": path}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/highlight")
async def highlight(req: HighlightRequest):
    page = await get_page()
    try:
        action = "remove" if req.remove else "add"
        highlight_js = f"""
        (selector, action) => {{
            const styleId = 'agentix-highlight-style';
            if (!document.getElementById(styleId) && action === 'add') {{
                const style = document.createElement('style');
                style.id = styleId;
                style.textContent = '.agentix-highlight {{ outline: 2px solid rgba(99, 102, 241, 0.85) !important; background: rgba(99, 102, 241, 0.08) !important; }}';
                document.head.appendChild(style);
            }}
            document.querySelectorAll(selector).forEach(el => {{
                if (action === 'add') {{
                    el.classList.add('agentix-highlight');
                    el.scrollIntoView({{ behavior: 'smooth', block: 'center' }});
                }} else {{
                    el.classList.remove('agentix-highlight');
                }}
            }});
            return {{ success: true }};
        }}
        """
        await js_evaluate(page, highlight_js, req.selector, action)
        return {"success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "browser_active": browser_session is not None,
        "headless": BROWSER_HEADLESS,
    }


# ─── Main ───────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=BROWSER_SERVICE_PORT)
