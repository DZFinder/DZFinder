---
name: browser-automation
description: Core browser automation skill for controlling web pages — observe, interact, extract, and navigate using the browser agent tools.
domain: browser
subdomain: automation
origin: agentix
tags: [browser-automation, web-control, observe-interact-extract, selenium, playwright, page-manipulation]
tools:
  - browser_navigate
  - browser_get_state
  - browser_click
  - browser_type
  - browser_scroll
  - browser_screenshot
  - browser_search
  - browser_wait
allowedTools:
  - browser_navigate
  - browser_go_back
  - browser_search
  - browser_get_state
  - browser_click
  - browser_type
  - browser_select_option
  - browser_scroll
  - browser_hover
  - browser_send_keys
  - browser_upload_file
  - browser_screenshot
  - browser_extract
  - browser_find_elements
  - browser_get_dropdown_options
  - browser_search_page
  - browser_list_tabs
  - browser_switch_tab
  - browser_close_tab
  - browser_wait
  - browser_save_pdf
  - browser_highlight
---

# Browser Automation

## When to Activate

Activate when the user asks to control a web browser: navigate to pages, click elements, type text, take screenshots, extract data, or fill forms. This is the foundational skill for all web interaction tasks.

## Core Loop: Observe → Plan → Act → Verify

Every browser interaction follows this loop:

1. **Observe** — `browser_get_state` to understand the current page
2. **Plan** — Decide which action(s) to take based on the observed state
3. **Act** — Execute the action(s) using the appropriate browser tool
4. **Verify** — `browser_get_state` or `browser_screenshot` to confirm the result

Never skip the observe step. Pages change dynamically, and stale state leads to wrong actions.

## Tool Selection by Task

| Task | First Tool | Follow-up |
|------|-----------|-----------|
| Go to a website | browser_navigate | browser_get_state |
| Search the web | browser_search | browser_get_state |
| Understand what's on page | browser_get_state | browser_screenshot (if visual context needed) |
| Click a button/link | browser_click | browser_get_state |
| Fill an input field | browser_type | browser_get_state |
| Select from dropdown | browser_get_dropdown_options → browser_select_option | browser_get_state |
| Scroll to see more | browser_scroll | browser_get_state |
| Hover for tooltip/menu | browser_hover | browser_get_state |
| Press keyboard key | browser_send_keys | browser_get_state |
| Upload a file | browser_upload_file | browser_get_state |
| Extract data | browser_extract | browser_scroll → browser_extract (for pagination) |
| Find specific elements | browser_find_elements | browser_click or browser_type |
| Debug element targeting | browser_highlight | browser_screenshot |
| Wait for page load | browser_wait(navigation=true) | browser_get_state |
| Wait for element | browser_wait(selector=...) | browser_click or browser_type |
| Take screenshot | browser_screenshot | — |
| Save page as PDF | browser_save_pdf | — |
| Go back | browser_go_back | browser_get_state |
| Manage tabs | browser_list_tabs → browser_switch_tab / browser_close_tab | browser_get_state |

## State Observation Format

The `browser_get_state` tool returns a structured snapshot:
- **URL and title** — Current page location
- **Headings** — Page structure (h1-h6)
- **Forms** — Form fields with labels, types, current values, required/disabled status
- **Interactive elements** — All clickable/typable elements with CSS selectors
- **Page text** — Main content text

Always use the CSS selectors from the snapshot for targeting elements. Do not guess selectors.

## Error Handling

- **Element not found**: Re-run `browser_get_state` — the page may have changed
- **Action failed**: Check if the element is visible (scroll to it), or if the page has navigated away
- **Timeout**: Use `browser_wait` before retrying
- **Wrong page**: Use `browser_go_back` or `browser_navigate` to correct course
- **Stuck in loop**: Try an alternative selector or action approach

## Multi-step Tasks

For complex multi-step tasks:
1. Break the task into discrete steps
2. Observe before each step
3. Verify after each step
4. If a step fails, diagnose and retry before moving on
5. Use `browser_screenshot` to visually confirm critical steps

## Security Considerations

- Never extract or display sensitive data (passwords, API keys, tokens) in plain text
- Respect robots.txt and terms of service
- Do not automate login flows that trigger CAPTCHAs
- Use `browser_wait` instead of tight polling loops
- Close tabs when done to free resources

## Anti-Patterns

- **Blind clicking**: Clicking without first observing the page state
- **Selector guessing**: Using guessed selectors instead of those from browser_get_state
- **No verification**: Acting without confirming the result
- **Infinite loops**: Retrying the same failed action without changing approach
- **Ignoring loading states**: Acting before pages finish loading
