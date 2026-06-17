---
name: web-scraping
description: Extract structured data from web pages — handle pagination, infinite scroll, dynamic content, and multi-page extraction with deduplication.
domain: browser
subdomain: extraction
origin: agentix
tags: [web-scraping, data-extraction, pagination, dynamic-content, deduplication, structured-data]
tools:
  - browser_get_state
  - browser_extract
  - browser_scroll
  - browser_find_elements
  - browser_search_page
  - browser_navigate
  - browser_click
  - browser_wait
  - browser_screenshot
  - browser_list_tabs
  - browser_switch_tab
---

# Web Scraping

## When to Activate

Activate when the user asks to extract, collect, or scrape data from web pages. This includes extracting product information, collecting contact details, gathering research data, or any structured data extraction from the web.

## Scraping Workflow

1. **Navigate to the page** — `browser_navigate` or `browser_search`
2. **Observe the structure** — `browser_get_state` to understand page layout
3. **Extract current page data** — `browser_extract` with a clear query
4. **Handle pagination/scrolling** — Scroll or navigate to next page
5. **Repeat extraction** — Continue until all data is collected
6. **Deduplicate** — Track already-collected data to avoid duplicates

## Extraction Strategies

### Strategy 1: Structured Extraction with Schema
Best for: Tables, product listings, contact info
```
1. browser_get_state → understand data layout
2. browser_extract with outputSchema → get structured JSON
3. If more pages: scroll/click next → browser_extract again
4. Merge results, removing duplicates
```

### Strategy 2: Element-by-Element Extraction
Best for: Detailed pages behind links
```
1. browser_get_state → find links to detail pages
2. browser_extract → get link URLs
3. For each link:
   a. browser_navigate(url)
   b. browser_extract → get detail data
   c. browser_go_back()
4. Compile all extracted data
```

### Strategy 3: Full Page Text Extraction
Best for: Articles, documentation, long-form content
```
1. browser_get_state → get full text content
2. If text is truncated: browser_scroll → browser_get_state again
3. Concatenate all text sections
```

### Strategy 4: Table Extraction
Best for: Data tables, spreadsheets
```
1. browser_find_elements("table tr") → find table rows
2. browser_extract with query="Extract table data as JSON array"
3. If table has pagination: click next → extract again
```

## Handling Pagination

| Pagination Type | Approach |
|----------------|----------|
| "Next" button | `browser_click(next_button)` → `browser_wait(navigation=true)` → extract |
| Page numbers | `browser_click(page_number)` → extract |
| Infinite scroll | `browser_scroll(direction="down", pages=3)` → `browser_wait(seconds=2)` → extract |
| "Load more" button | `browser_click(load_more)` → `browser_wait(seconds=2)` → extract |
| URL-based (?page=N) | `browser_navigate(url_with_new_page)` → extract |

## Deduplication

When extracting across multiple pages:
- Track unique identifiers (URLs, IDs, titles) already collected
- Pass `already_collected` list in extraction queries
- Compare new results against previously collected data
- Stop when no new unique items are found

## Dynamic Content

- **AJAX-loaded content**: Use `browser_wait(selector=...)` to wait for content to load
- **Lazy-loaded images**: Scroll to trigger loading, then extract
- **Shadow DOM**: May not appear in regular selectors — try `browser_find_elements` with broader selectors
- **Iframes**: Content may be in iframe elements

## Rate Limiting and Etiquette

- Use `browser_wait(seconds=2)` between page navigations
- Don't overwhelm servers with rapid requests
- Respect robots.txt and terms of service
- If blocked (CAPTCHA, 403), stop and inform the user
- Limit the number of pages scraped per session

## Anti-Patterns

- **No deduplication**: Collecting duplicate data across pages
- **Ignoring pagination**: Missing data on subsequent pages
- **Too fast**: Making rapid requests that trigger rate limits or blocks
- **Extracting without observing**: Not understanding the page structure first
- **Not handling dynamic content**: Trying to extract before content has loaded
- **Single-page assumption**: Not checking if data spans multiple pages
