---
name: web-navigation
description: Navigate the web effectively — search engines, multi-tab browsing, bookmark patterns, and handling redirects, popups, and authentication flows.
domain: browser
subdomain: navigation
origin: agentix
tags: [web-navigation, search-engines, multi-tab, redirects, authentication-flows, bookmark-patterns]
tools:
  - browser_navigate
  - browser_search
  - browser_go_back
  - browser_get_state
  - browser_list_tabs
  - browser_switch_tab
  - browser_close_tab
  - browser_wait
  - browser_screenshot
---

# Web Navigation

## When to Activate

Activate when the user asks to navigate to websites, search for information, browse multiple pages, or manage browser tabs. This skill covers the navigation aspects of web browsing.

## Navigation Patterns

### Direct URL Navigation
```
1. browser_navigate(url)
2. browser_wait(navigation=true)
3. browser_get_state → verify correct page loaded
```

### Web Search
```
1. browser_search(query, engine="duckduckgo")
2. browser_wait(navigation=true)
3. browser_get_state → review search results
4. browser_click(result_link) → follow a result
5. browser_wait(navigation=true)
6. browser_get_state → read the target page
```

### Multi-page Research
```
1. Search or navigate to first source
2. Extract relevant information
3. browser_go_back() or browser_navigate(next_url)
4. Repeat for each source
5. Synthesize findings
```

### Multi-tab Browsing
```
1. browser_list_tabs → see current tabs
2. browser_navigate(url, newTab=true) → open in new tab
3. browser_switch_tab(tabId) → switch between tabs
4. browser_close_tab(tabId) → close when done
```

## Search Engine Behavior

| Engine | URL Pattern | Notes |
|--------|------------|-------|
| DuckDuckGo | `https://duckduckgo.com/?q=...` | Default, privacy-focused |
| Google | `https://www.google.com/search?q=...` | May show CAPTCHA for automated access |
| Bing | `https://www.bing.com/search?q=...` | Good alternative |

## Handling Common Navigation Issues

### Redirects
- After `browser_navigate`, check `browser_get_state` for the actual URL
- Some pages redirect through intermediaries — wait for final destination

### Popups and Modals
- After navigation, check for overlay modals
- Close modals by clicking the close button or pressing Escape: `browser_send_keys("Escape")`
- Some modals block page interaction until dismissed

### Login Walls and Paywalls
- Detect by checking page state for login forms or subscription prompts
- Report to the user — don't attempt to bypass paywalls

### 404 or Error Pages
- Check page title and content after navigation
- If error, try `browser_go_back` or navigate to an alternative URL

### Slow-loading Pages
- Use `browser_wait(navigation=true)` with generous timeout
- For SPAs (Single Page Applications), `browser_wait(selector=expected_element)` is more reliable than navigation wait

### Infinite Redirect Loops
- If URL keeps changing without loading, stop and report
- Try a different URL or search approach

## Tab Management Best Practices

- Close tabs when done to avoid resource exhaustion
- Don't open more than 5-10 tabs simultaneously
- Use `browser_list_tabs` to track open tabs
- Switch tabs explicitly before interacting with a page

## Navigation for Research Tasks

When researching a topic:
1. Start with a broad search
2. Open promising results in new tabs
3. Review each tab, extracting key information
4. Close tabs after reviewing
5. If needed, refine the search query and repeat

## Anti-Patterns

- **Not verifying navigation**: Assuming the page loaded correctly without checking
- **Too many tabs**: Opening tabs without closing them, leading to resource issues
- **Ignoring modals**: Trying to interact with page elements while a modal is blocking
- **Not handling SPAs**: Waiting for navigation on pages that don't actually navigate (single-page apps)
- **Back-button overuse**: Using go_back when you should navigate directly to a known URL
