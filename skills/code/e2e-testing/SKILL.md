---
name: e2e-testing
description: End-to-end testing patterns covering page object model, test isolation, visual regression, API mocking, and parallel execution for reliable browser and integration tests.
domain: code
subdomain: testing
origin: agentix
tags: [e2e-testing, playwright, cypress, integration-testing, browser-testing, page-object-model]
tools:
  - file_read
  - file_write
  - file_search
  - terminal
---

# End-to-End Testing Patterns

## When to Activate

Activate this skill when the task involves writing or maintaining end-to-end tests, browser automation tests, integration tests spanning multiple services, or the user mentions Playwright, Cypress, Selenium, browser testing, E2E testing, or integration testing. Also activate when debugging flaky E2E tests or designing a test strategy for a web application.

Do NOT activate for unit tests, pure API contract tests, or when the scope is limited to a single function or module.

## Workflow

### Step 1: Determine Test Scope

1. Identify the user journey or critical path to test.
2. Map the services and systems involved in the journey.
3. Determine which parts should be real (end-to-end) and which should be mocked/stubbed.
4. Use the Decision Matrix to select the appropriate test type.

### Step 2: Design the Test Architecture

1. Choose the page object model or screenplay pattern for UI interaction.
2. Define test data strategy: factories, fixtures, or seed scripts.
3. Set up environment: test database, mock services, browser configuration.
4. Plan test isolation strategy to prevent inter-test interference.

### Step 3: Implement Tests

1. Write the test following the Arrange-Act-Assert pattern.
2. Use page objects for all UI interactions — no raw selectors in tests.
3. Mock external services at the API level when they are not under test.
4. Add explicit waits for async operations — never rely on fixed timeouts.

### Step 4: Stabilize and Optimize

1. Run tests multiple times to detect flakiness.
2. Eliminate shared state between tests.
3. Configure parallel execution for speed.
4. Set up visual regression baselines.

### Step 5: Integrate with CI

1. Add E2E tests to the CI pipeline with appropriate gating.
2. Configure retry strategies for transient failures (max 2 retries).
3. Set up artifact collection: screenshots, videos, traces on failure.
4. Monitor flake rate; quarantine consistently flaky tests.

## Patterns

### Page Object Model

**When:** Interacting with web UIs through browser automation.

**Structure:**
```python
class LoginPage:
    def __init__(self, page):
        self.page = page
        self.email_input = page.locator("[data-testid='email-input']")
        self.password_input = page.locator("[data-testid='password-input']")
        self.submit_button = page.locator("[data-testid='submit-button']")
        self.error_message = page.locator("[data-testid='error-message']")

    def navigate(self):
        self.page.goto("/login")

    def login(self, email, password):
        self.email_input.fill(email)
        self.password_input.fill(password)
        self.submit_button.click()

    def get_error(self):
        return self.error_message.text_content()


class DashboardPage:
    def __init__(self, page):
        self.page = page
        self.welcome_message = page.locator("[data-testid='welcome-message']")

    def is_displayed(self):
        return self.welcome_message.is_visible()
```

**Test usage:**
```python
def test_successful_login(page):
    login_page = LoginPage(page)
    login_page.navigate()
    login_page.login("user@example.com", "password123")

    dashboard = DashboardPage(page)
    assert dashboard.is_displayed()
```

**Rules:**
- Page objects encapsulate structure and behavior; tests express intent.
- Use `data-testid` attributes for selectors — never rely on CSS classes or text content.
- Page objects return other page objects on navigation actions.
- Keep assertions in tests, not in page objects (except for `is_displayed`-style checks).
- One page object per logical page or major component.

### Test Isolation

**When:** Tests must not depend on each other's side effects.

**Rules:**
1. **Each test creates its own data** — never rely on data from a previous test.
2. **Each test starts from a clean state** — reset database, clear caches, delete cookies.
3. **Tests can run in any order** — no alphabetical or positional dependencies.
4. **Tests can run in parallel** — no shared mutable state.

**Implementation:**
```python
@pytest.fixture(autouse=True)
def clean_database(db_connection):
    yield
    db_connection.execute("TRUNCATE TABLE users, orders RESTART IDENTITY CASCADE")

@pytest.fixture
def authenticated_page(page, user_factory):
    user = user_factory.create(email="test@example.com")
    page.goto("/login")
    page.fill("[data-testid='email-input']", user.email)
    page.fill("[data-testid='password-input']", "test-password")
    page.click("[data-testid='submit-button']")
    yield page
```

### Visual Regression Testing

**When:** UI appearance must remain consistent across changes.

**Implementation:**
```python
def test_dashboard_visual_regression(page):
    page.goto("/dashboard")
    page.wait_for_load_state("networkidle")
    expect(page).to_have_screenshot(name="dashboard.png", max_diff_pixel_ratio=0.01)
```

**Rules:**
- Establish baselines on a known-good state.
- Set a tolerance threshold (`max_diff_pixel_ratio`) to handle anti-aliasing differences.
- Mask dynamic content (timestamps, avatars) before capturing screenshots.
- Review diff reports manually before updating baselines.
- Do not use visual regression for functional correctness — use assertions.
- Run visual tests on a consistent viewport and rendering engine.

### API Mocking

**When:** External services are unreliable, expensive, or not available in test environments.

**Implementation:**
```python
def test_order_submission_with_mocked_payment(page, mock_server):
    mock_server.route("/api/payments/charge", lambda route: route.fulfill(
        status=200,
        content_type="application/json",
        body=json.dumps({"transaction_id": "txn_123", "status": "succeeded"}),
    ))

    order_page = OrderPage(page)
    order_page.navigate()
    order_page.submit_order(item="widget", quantity=2)

    expect(page.locator("[data-testid='success-message']")).to_be_visible()
```

**Rules:**
- Mock at the network boundary — intercept HTTP requests, not internal function calls.
- Mock responses should be realistic — use recorded responses when possible.
- Provide both success and failure mock scenarios.
- Document the mocked contract so test consumers understand what is simulated.
- Do not mock the system under test — only external dependencies.

### Parallel Execution

**When:** Test suites take too long to run sequentially.

**Implementation:**
```python
# playwright.config.py
playwright = sync_playwright().start()
browsers = [playwright.chromium.launch() for _ in range(4)]

def run_test_shard(shard_index, total_shards):
    browser = browsers[shard_index]
    # Each shard gets its own browser context and database
    context = browser.new_context()
    page = context.new_page()
    # Run assigned tests
```

**Rules:**
- Each parallel worker gets its own browser instance and test database.
- Use shard-based distribution: `--shard=1/4`, `--shard=2/4`, etc.
- Do not share files or state between workers.
- Aggregate results after all shards complete.
- Start with sequential execution; add parallelism only when isolation is proven.

## Decision Matrix

| Test Type | When to Use | Scope | Speed | Reliability |
|---|---|---|---|---|
| **Full E2E** (real backend, real browser) | Critical user journeys; pre-release validation | Full stack | Slow (seconds per test) | Moderate (environment-dependent) |
| **Mocked E2E** (mocked backend, real browser) | Feature development; UI behavior validation | Frontend + API mocks | Medium | High |
| **API Integration** (real backend, no browser) | API contract validation; backend interaction | Backend services | Fast (milliseconds) | High |
| **Visual Regression** | UI appearance consistency | Rendered UI | Medium | High (with masking) |
| **Component Test** (isolated UI component) | Individual component behavior | Single component | Fast | High |
| **Cross-browser** | Browser compatibility verification | Full stack per browser | Very slow | Moderate |

### Selecting the Right Test Type

| Scenario | Recommended Type | Rationale |
|---|---|---|
| Login flow works end-to-end | Full E2E | Authentication spans frontend and backend |
| Form validation messages display correctly | Mocked E2E or Component Test | No backend needed; test UI behavior |
| API returns correct data shape | API Integration | Faster and more reliable than browser |
| Layout is not broken after CSS changes | Visual Regression | Detects visual drift that assertions miss |
| Shopping cart persists across navigation | Full E2E | State management spans multiple pages |
| Autocomplete dropdown filters results | Mocked E2E | Mock the search API; test the interaction |
| Payment processing handles failures | Mocked E2E | Simulate payment gateway failures safely |

## Examples

### Example 1: Complete E2E test for a checkout flow

```python
def test_checkout_flow(page, user_factory, product_factory, clean_database):
    user = user_factory.create()
    product = product_factory.create(price=29.99, in_stock=True)

    login_page = LoginPage(page)
    login_page.navigate()
    login_page.login(user.email, "password")

    catalog_page = CatalogPage(page)
    catalog_page.navigate()
    catalog_page.add_to_cart(product.name)

    cart_page = CartPage(page)
    cart_page.navigate()
    assert cart_page.has_item(product.name)
    cart_page.proceed_to_checkout()

    checkout_page = CheckoutPage(page)
    checkout_page.fill_shipping_address(
        street="123 Main St", city="Seattle", zip="98101"
    )
    checkout_page.fill_payment(card="4242424242424242", expiry="12/28", cvc="123")
    checkout_page.place_order()

    confirmation_page = ConfirmationPage(page)
    assert confirmation_page.is_displayed()
    assert confirmation_page.get_order_total() == "$29.99"
```

### Example 2: API integration test

```python
def test_create_order_api(client, auth_headers):
    response = client.post(
        "/api/orders",
        json={"product_id": "prod_123", "quantity": 2},
        headers=auth_headers,
    )
    assert response.status_code == 201
    data = response.json()
    assert data["status"] == "pending"
    assert data["total"] == 59.98
    assert "order_id" in data
```

### Example 3: Handling async operations with proper waits

```python
def test_search_results_load(page):
    page.goto("/search")
    page.fill("[data-testid='search-input']", "wireless headphones")
    page.click("[data-testid='search-button']")

    # Wait for results to appear — NOT a fixed timeout
    page.wait_for_selector("[data-testid='search-results']", state="visible")
    results = page.locator("[data-testid='result-item']")
    expect(results).to_have_count(minimum=1)
```

## Anti-Patterns

| Anti-Pattern | Why It Fails | Correct Approach |
|---|---|---|
| Flaky tests (non-deterministic) | Erodes trust; team ignores failures; CI becomes noise | Eliminate shared state; use explicit waits; mock unreliable dependencies |
| Testing through UI only | Slow, brittle, expensive for logic that doesn't need a browser | Use API integration tests for backend logic; reserve UI tests for UI behavior |
| Shared state between tests | Order-dependent failures; impossible to parallelize | Each test creates and cleans up its own data; full isolation |
| Fixed timeouts (`time.sleep(5)`) | Too short → flaky; too long → slow; environment-dependent | Use explicit waits for conditions (`wait_for_selector`, `wait_for_response`) |
| Testing third-party services end-to-end | Their failures break your CI; you cannot fix them | Mock external services; test integration contracts separately |
| Selectors based on CSS classes or text | Break on styling or copy changes | Use `data-testid` attributes that are stable and intentional |
| Putting assertions in page objects | Mixes concerns; page objects become test-specific | Keep assertions in test functions; page objects expose state queries |
| Running all tests on every commit | Slow feedback; expensive compute | Tier tests: smoke on every commit, full suite on merge to main |
| Not collecting artifacts on failure | Impossible to diagnose CI failures | Capture screenshots, videos, and network traces on failure |
| Ignoring test maintenance | Tests rot; flake rate increases; team abandons E2E | Treat test code as production code; refactor, review, and maintain |
