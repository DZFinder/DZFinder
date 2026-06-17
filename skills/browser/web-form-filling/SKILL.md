---
name: web-form-filling
description: Structured approach to filling web forms — identify fields, handle different input types, validate submissions, and recover from errors.
domain: browser
subdomain: forms
origin: agentix
tags: [web-form-filling, form-submission, input-types, field-validation, error-recovery, structured-input]
tools:
  - browser_get_state
  - browser_type
  - browser_select_option
  - browser_click
  - browser_get_dropdown_options
  - browser_send_keys
  - browser_upload_file
  - browser_wait
  - browser_screenshot
  - browser_highlight
---

# Web Form Filling

## When to Activate

Activate when the user asks to fill out, complete, or submit a web form. This includes registration forms, login forms, checkout forms, search forms, and any page with input fields.

## Form Filling Workflow

1. **Observe the form** — `browser_get_state` to identify all form fields
2. **Map fields to data** — Match each form field to the user's provided data
3. **Fill fields in order** — Use the appropriate tool for each field type
4. **Review before submit** — Optionally highlight fields to verify values
5. **Submit the form** — Click the submit button or press Enter
6. **Verify submission** — Check for success messages, error messages, or navigation

## Field Type → Tool Mapping

| Field Type | Tool | Approach |
|-----------|------|----------|
| Text input | `browser_type(selector, text, clear=true)` | Clear first, then type |
| Email input | `browser_type(selector, email, clear=true)` | Same as text |
| Password input | `browser_type(selector, password, clear=true)` | Never display the value |
| Textarea | `browser_type(selector, text, clear=true)` | Multi-line text |
| Number input | `browser_type(selector, number, clear=true)` | Type as string |
| Date input | `browser_type(selector, date, clear=true)` | Format: YYYY-MM-DD or as required |
| Select/dropdown | `browser_get_dropdown_options` → `browser_select_option` | Get options first, then select |
| Checkbox | `browser_click(selector)` | Click toggles the state |
| Radio button | `browser_click(selector)` | Click selects the option |
| File upload | `browser_upload_file(selector, path)` | Requires file path |
| Contenteditable | `browser_type(selector, text, clear=true)` | Rich text editors |
| Custom dropdown | `browser_click` to open → `browser_click` option | Auto-complete/typeahead |

## Common Patterns

### Login Form
```
1. browser_get_state → find username/password fields
2. browser_type(username_selector, username, clear=true)
3. browser_type(password_selector, password, clear=true)
4. browser_click(submit_button) or browser_send_keys("Enter")
5. browser_wait(navigation=true)
6. browser_get_state → verify login success
```

### Registration Form with Dropdowns
```
1. browser_get_state → identify all fields
2. Fill text fields first (name, email, etc.)
3. browser_get_dropdown_options → see available values
4. browser_select_option → select correct value
5. Check checkboxes if needed
6. browser_click(submit)
7. browser_get_state → verify success or handle errors
```

### Multi-step Form (Wizard)
```
1. Fill current step fields
2. Click "Next" or "Continue"
3. browser_wait(navigation=true) or browser_wait(selector=next_step_selector)
4. browser_get_state → verify next step loaded
5. Repeat until final step
6. Submit on last step
```

## Handling Validation Errors

When a form submission shows validation errors:
1. `browser_get_state` → identify error messages
2. Map each error to its field
3. Fix the field value using `browser_type` with `clear=true`
4. Re-submit the form
5. If errors persist, report them to the user

## Special Cases

- **CAPTCHA**: Stop and ask the user to solve it manually
- **Date picker**: Try typing the date directly first; if that fails, click the date picker widget
- **Auto-complete/typeahead**: Type partial text, then `browser_wait(selector=option)` and click the option
- **Rich text editor (contenteditable)**: Click the editor area, then type
- **Hidden fields**: Not interactable — skip them
- **Disabled fields**: Cannot be filled — note this for the user
- **Iframes**: May need to interact with elements inside an iframe

## Anti-Patterns

- **Submitting without reviewing**: Always verify field values before submitting important forms
- **Ignoring required fields**: Fill all required fields or the form will fail
- **Wrong dropdown selection**: Always check available options first
- **Not handling errors**: When submission fails, diagnose and fix before retrying
- **Rapid sequential filling**: Wait for field validation (auto-complete, etc.) before moving to the next field
