---
name: web-testing
description: Test web applications through the browser — verify UI behavior, validate forms, check responsiveness, and automate regression testing flows.
domain: browser
subdomain: testing
origin: agentix
tags: [web-testing, ui-testing, regression-testing, form-validation, responsiveness, browser-automation]
tools:
  - browser_navigate
  - browser_get_state
  - browser_click
  - browser_type
  - browser_select_option
  - browser_screenshot
  - browser_wait
  - browser_extract
  - browser_find_elements
  - browser_search_page
  - browser_send_keys
  - browser_highlight
  - browser_go_back
---

# Web Testing

## When to Activate

Activate when the user asks to test a web application, verify page behavior, check if a feature works, or run end-to-end test scenarios through the browser.

## Testing Workflow

1. **Set up** — Navigate to the page under test
2. **Capture baseline** — Screenshot and state snapshot of initial page
3. **Execute test steps** — Perform the actions being tested
4. **Capture result** — Screenshot and state snapshot after actions
5. **Verify assertions** — Check that expected outcomes occurred
6. **Report** — Summarize pass/fail results

## Test Patterns

### Smoke Test (Does the page load?)
```
1. browser_navigate(url)
2. browser_wait(navigation=true)
3. browser_get_state → verify title, key elements present
4. browser_screenshot → visual confirmation
5. PASS: Page loads with expected elements
   FAIL: 404, blank page, missing critical elements
```

### Form Submission Test
```
1. browser_navigate(form_url)
2. browser_get_state → identify form fields
3. Fill each field with test data
4. browser_click(submit)
5. browser_wait(navigation=true)
6. browser_get_state → verify success message or next page
7. PASS: Form submits successfully, expected result appears
   FAIL: Validation errors, no response, unexpected page
```

### Navigation Test
```
1. browser_navigate(homepage)
2. browser_click(nav_link)
3. browser_wait(navigation=true)
4. browser_get_state → verify correct page loaded
5. browser_go_back()
6. browser_get_state → verify returned to homepage
7. PASS: Navigation works in both directions
   FAIL: Wrong page, 404, can't go back
```

### Search Functionality Test
```
1. browser_navigate(page_with_search)
2. browser_type(search_input, test_query)
3. browser_send_keys("Enter")
4. browser_wait(navigation=true)
5. browser_get_state → verify results appear
6. browser_extract → check result relevance
7. PASS: Search returns relevant results
   FAIL: No results, irrelevant results, error page
```

### Visual Regression Test
```
1. browser_navigate(url)
2. browser_screenshot(fullPage=true, savePath="baseline.png")
3. (After code changes)
4. browser_navigate(url)
5. browser_screenshot(fullPage=true, savePath="current.png")
6. Compare screenshots (describe differences)
```

## Assertion Patterns

Use `browser_get_state` and `browser_extract` to verify:

| What to Assert | How to Check |
|---------------|-------------|
| Page title | `browser_get_state` → check title |
| Element exists | `browser_find_elements` → count > 0 |
| Text present | `browser_search_page` → matches found |
| Text absent | `browser_search_page` → count === 0 |
| Element visible | `browser_get_state` → element has non-zero rect |
| Form field value | `browser_get_state` → check field value |
| URL after action | `browser_get_state` → check URL |
| Element count | `browser_find_elements` → check count |
| Dropdown selection | `browser_get_dropdown_options` → check selected |
| Page has no errors | `browser_search_page("error|404|exception")` → no matches |

## Test Data Strategy

- Use clearly identifiable test data (e.g., "Test User QA" not "John Smith")
- Don't use real user data or production credentials
- Clean up test data when possible
- For forms: test both valid and invalid inputs

## Error Detection

After each test step, check for:
- **Page errors**: `browser_search_page("error|exception|500|404")`
- **Unexpected modals**: `browser_get_state` → check for error dialog elements
- **Blank pages**: `browser_get_state` → empty text content
- **Redirect loops**: URL keeps changing without stabilizing

## Reporting Format

```
## Test Results

### Test: [Test Name]
- **URL**: [page URL]
- **Steps**: [number of steps executed]
- **Status**: PASS / FAIL
- **Screenshot**: [path or attached]

#### Steps
1. ✅ Navigate to /login — Page loaded
2. ✅ Type username — Field filled
3. ✅ Type password — Field filled
4. ✅ Click submit — Navigation occurred
5. ❌ Verify dashboard — Expected "Welcome" text not found

#### Issues
- [Description of failures]
```

## Anti-Patterns

- **No verification**: Executing actions without checking results
- **Hard-coded waits**: Using long `browser_wait(seconds=30)` instead of `browser_wait(selector=...)`
- **Only happy path**: Not testing error cases or edge cases
- **Not cleaning up**: Leaving test data in the system
- **Assuming state**: Not verifying the page state before each step
- **Screenshot-only testing**: Only checking screenshots without verifying data/state
