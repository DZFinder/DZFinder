---
name: refactoring-patterns
description: Code refactoring patterns that systematically eliminate code smells and improve design through verified, incremental transformations.
domain: code
subdomain: refactoring
origin: agentix
tags: [refactoring, code-smells, dry, design-patterns, clean-code, simplify]
tools:
  - file_read
  - file_write
  - file_search
  - terminal
---

# Code Refactoring Patterns

## When to Activate

Activate this skill when the task involves improving code structure without changing behavior, reducing complexity, eliminating duplication, or the user mentions refactoring, cleanup, simplification, DRY violations, or code smells. Also activate when cyclomatic complexity exceeds thresholds or the user says "this code is hard to understand/maintain".

Do NOT activate when the task is adding new features (use tdd-workflow instead) or when the code has no tests and no characterization tests exist.

## Workflow

### Step 1: Identify Smells

1. Scan the target code for known smells (see Decision Matrix).
2. Prioritize smells by impact: those affecting correctness or maintainability first.
3. Confirm the smell exists by reading surrounding context — avoid false positives from incomplete understanding.

### Step 2: Ensure Safety Net

1. **Verify existing tests** cover the behavior about to change.
2. If coverage is insufficient, write **characterization tests** that capture current behavior before refactoring.
3. Run the full test suite to confirm a green baseline.

### Step 3: Apply Transformation

1. Apply **one refactoring pattern** at a time.
2. Follow the mechanical steps for the chosen pattern (see below).
3. Run tests after each transformation.
4. Commit (or checkpoint) after each successful transformation.

### Step 4: Verify Behavioral Equivalence

1. Run the full test suite after the transformation.
2. Confirm no test behavior changed — only structure changed.
3. If any test broke, revert and re-evaluate the transformation.

### Step 5: Repeat

1. Re-scan for remaining smells.
2. Apply the next highest-priority transformation.
3. Stop when the code is clean, readable, and smell-free — do not refactor for refactoring's sake.

## Patterns

### Extract Method

**When:** A function is too long, or a code fragment can be named and reused.

**Steps:**
1. Identify a cohesive code fragment within a function.
2. Create a new method with a name that describes the fragment's purpose.
3. Copy the fragment into the new method.
4. Replace the original fragment with a call to the new method.
5. Pass any needed variables as parameters; return results as needed.
6. Run tests.

```python
# Before
def print_owing(amount):
    print_banner()
    print(f"name: {customer.name}")
    print(f"amount: {amount}")

# After
def print_owing(amount):
    print_banner()
    print_details(amount)

def print_details(amount):
    print(f"name: {customer.name}")
    print(f"amount: {amount}")
```

### Replace Conditional with Polymorphism

**When:** A conditional switches on a type code and each branch contains distinct behavior.

**Steps:**
1. Create a base class/interface with an abstract method for the conditional behavior.
2. Create a subclass for each branch of the conditional.
3. Move each branch's logic into the corresponding subclass method.
4. Replace the conditional with a polymorphic call through the base type.
5. Run tests.

```python
# Before
def calculate_pay(employee):
    if employee.type == "ENGINEER":
        return employee.salary
    elif employee.type == "MANAGER":
        return employee.salary + employee.bonus
    elif employee.type == "INTERN":
        return employee.hourly_rate * employee.hours

# After
class Employee:
    def calculate_pay(self): ...

class Engineer(Employee):
    def calculate_pay(self):
        return self.salary

class Manager(Employee):
    def calculate_pay(self):
        return self.salary + self.bonus

class Intern(Employee):
    def calculate_pay(self):
        return self.hourly_rate * self.hours
```

### Strategy Pattern

**When:** A family of algorithms is selected at runtime and the algorithm logic should be interchangeable.

**Steps:**
1. Define a strategy interface with a method for the algorithm.
2. Implement the interface for each algorithm variant.
3. The context holds a reference to a strategy instance.
4. Delegate algorithm execution to the strategy.
5. Run tests.

```python
# Before
def calculate_shipping(order, method):
    if method == "standard":
        return order.weight * 0.5
    elif method == "express":
        return order.weight * 1.5 + 10
    elif method == "overnight":
        return order.weight * 3.0 + 25

# After
class ShippingStrategy:
    def calculate(self, order): ...

class StandardShipping(ShippingStrategy):
    def calculate(self, order):
        return order.weight * 0.5

class ExpressShipping(ShippingStrategy):
    def calculate(self, order):
        return order.weight * 1.5 + 10

class OvernightShipping(ShippingStrategy):
    def calculate(self, order):
        return order.weight * 3.0 + 25
```

### Decompose Conditional

**When:** A complex conditional expression is hard to read or its logic is duplicated.

**Steps:**
1. Extract the condition into a named function that returns a boolean.
2. Extract the "then" and "else" branches into named functions.
3. Replace the original conditional with calls to these functions.
4. Run tests.

```python
# Before
if date.before(summer_start) or date.after(summer_end):
    charge = quantity * winter_rate + winter_service_fee
else:
    charge = quantity * summer_rate

# After
if is_winter(date):
    charge = winter_charge(quantity)
else:
    charge = summer_charge(quantity)
```

### Move Method

**When:** A method uses more data from another class than its own, or is conceptually the responsibility of another class.

**Steps:**
1. Create a copy of the method in the target class.
2. Adjust references: change `self` references to the source object if needed.
3. Replace the body of the original method with a delegation call.
4. Run tests.
5. Optionally remove the delegation and update all callers.

```python
# Before — BankAccount uses AccountType heavily
class BankAccount:
    def overdraft_charge(self):
        if self.type.is_premium:
            return min(self.days_overdrawn * 1.75, 100)
        return self.days_overdrawn * 1.5

# After — Move to AccountType where the logic belongs
class AccountType:
    def overdraft_charge(self, days_overdrawn):
        if self.is_premium:
            return min(days_overdrawn * 1.75, 100)
        return days_overdrawn * 1.5

class BankAccount:
    def overdraft_charge(self):
        return self.type.overdraft_charge(self.days_overdrawn)
```

## Decision Matrix

| Code Smell | Pattern(s) | Priority | Example Signal |
|---|---|---|---|
| Long Method | Extract Method, Decompose Conditional | High | Function > 30 lines |
| Duplicated Code | Extract Method, Pull Up Field/Method | High | Same logic in 2+ places |
| Switch Statements | Replace Conditional with Polymorphism, Strategy Pattern | High | Switch/case on type code |
| Complex Conditional | Decompose Conditional, Replace Conditional with Polymorphism | Medium | Nested if/else > 2 levels |
| Feature Envy | Move Method | Medium | Method accesses another class more than its own |
| Large Class | Extract Class, Extract Method | Medium | Class > 300 lines or > 10 methods |
| Long Parameter List | Introduce Parameter Object, Preserve Whole Object | Medium | > 4 parameters |
| Divergent Change | Extract Class | Medium | One class changed for different reasons |
| Shotgun Surgery | Move Method, Inline Class | High | One change requires edits across many classes |
| Primitive Obsession | Replace Data Value with Object, Introduce Parameter Object | Low | Using primitives for domain concepts |
| Temporary Field | Extract Class | Low | Fields only set in certain states |
| Message Chains | Hide Delegate, Extract Method | Low | `a.b().c().d()` chains |
| Middle Man | Remove Middle Man, Inline Method | Low | Delegating methods with no added value |
| Refused Bequest | Replace Inheritance with Delegation | Medium | Subclass ignores parent methods |
| Comments | Extract Method, Rename Method | Low | Comments explaining what code does |

## Examples

### Example 1: Eliminating duplication with Extract Method

Two functions compute tax with the same rounding logic:

```python
# Smell: Duplicated Code
def compute_income_tax(income):
    raw = income * 0.22
    rounded = math.floor(raw * 100) / 100  # duplicated
    return rounded

def compute_property_tax(value):
    raw = value * 0.015
    rounded = math.floor(raw * 100) / 100  # duplicated
    return rounded

# Fix: Extract Method
def round_to_cents(amount):
    return math.floor(amount * 100) / 100

def compute_income_tax(income):
    return round_to_cents(income * 0.22)

def compute_property_tax(value):
    return round_to_cents(value * 0.015)
```

### Example 2: Strategy pattern replacing a growing conditional

```python
# Smell: Switch Statements — new discount types keep adding branches
def apply_discount(order, discount_type):
    if discount_type == "percentage":
        return order.total * (1 - order.discount_value / 100)
    elif discount_type == "fixed":
        return max(0, order.total - order.discount_value)
    elif discount_type == "buy_one_get_one":
        return order.total - order.cheapest_item_price
    # every new discount type adds a branch here

# Fix: Strategy Pattern
class DiscountStrategy:
    def apply(self, order): ...

class PercentageDiscount(DiscountStrategy):
    def apply(self, order):
        return order.total * (1 - order.discount_value / 100)

class FixedDiscount(DiscountStrategy):
    def apply(self, order):
        return max(0, order.total - order.discount_value)

class BuyOneGetOneDiscount(DiscountStrategy):
    def apply(self, order):
        return order.total - order.cheapest_item_price
```

## Anti-Patterns

| Anti-Pattern | Why It Fails | Correct Approach |
|---|---|---|
| Big bang refactoring | Massive changes make it impossible to locate regressions; high risk of breaking behavior | Small, incremental transformations with tests after each step |
| Refactoring without tests | No safety net; behavioral equivalence cannot be verified | Establish characterization tests first; never refactor untested code |
| Refactoring and adding features simultaneously | Impossible to distinguish whether a test failure is from refactoring or the new feature | Separate refactoring commits from feature commits; one concern per change |
| Over-refactoring | Diminishing returns; introduces unnecessary abstraction | Stop when code is readable and maintainable; YAGNI applies to refactoring too |
| Refactoring to patterns blindly | Patterns add indirection; not every conditional needs polymorphism | Apply patterns only when the smell genuinely hurts maintainability |
| Changing public API during refactor | Breaks consumers; violates behavioral equivalence | Preserve public contracts; use deprecation paths for API changes |
| Skipping the "run tests" step | Undetected regressions accumulate | Run the full suite after every single transformation |
| Refactoring code you don't understand | Introduces subtle behavioral changes | Read and understand the code first; add characterization tests to lock behavior |
