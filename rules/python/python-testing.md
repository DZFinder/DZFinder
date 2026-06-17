---
paths:
  - "**/test_*.py"
  - "**/*_test.py"
---

Extends: common/testing.md

# Python Testing Rules

## pytest as Test Framework

All tests MUST use `pytest` as the test framework. Use of `unittest` is prohibited unless required for legacy compatibility.

```python
# WRONG
import unittest


class TestCalculator(unittest.TestCase):
    def test_add(self):
        self.assertEqual(add(1, 2), 3)


# CORRECT
def test_add() -> None:
    assert add(1, 2) == 3
```

## Coverage with --cov

Tests MUST be run with the `--cov` flag. Coverage reports SHALL be generated for every test run.

```bash
# WRONG
pytest

# CORRECT
pytest --cov=src --cov-report=term-missing
```

## Test Categorization with @pytest.mark

Tests MUST be categorized using `pytest.mark` markers. At minimum, markers for `unit`, `integration`, and `slow` SHALL be defined.

```python
# WRONG
def test_database_query():
    ...  # is this unit or integration? unclear


# CORRECT
import pytest


@pytest.mark.unit
def test_parse_config():
    ...


@pytest.mark.integration
def test_database_query():
    ...


@pytest.mark.slow
def test_full_pipeline():
    ...
```

## AAA Structure

All tests MUST follow the Arrange-Act-Assert structure. Each section SHALL be separated by a blank line for readability.

```python
# WRONG
def test_user_creation():
    result = create_user("Ada", age=30)
    assert result.name == "Ada"
    assert result.age == 30


# CORRECT
def test_user_creation() -> None:
    # Arrange
    name = "Ada"
    age = 30

    # Act
    result = create_user(name, age=age)

    # Assert
    assert result.name == "Ada"
    assert result.age == 30
```

## Fixtures over Module-Level Globals

Test setup MUST use `pytest` fixtures. Module-level mutable globals for test state are PROHIBITED.

```python
# WRONG
_db_connection = None


def setup_module():
    global _db_connection
    _db_connection = connect()


def test_query():
    result = _db_connection.execute("SELECT 1")
    assert result


# CORRECT
import pytest


@pytest.fixture
def db_connection():
    conn = connect()
    yield conn
    conn.close()


def test_query(db_connection):
    result = db_connection.execute("SELECT 1")
    assert result
```

## monkeypatch for Mocking

Tests MUST use `monkeypatch` for patching and mocking. Direct use of `unittest.mock.patch` is prohibited unless `monkeypatch` cannot achieve the desired behavior.

```python
# WRONG
from unittest.mock import patch


def test_get_config():
    with patch("myapp.config.os.environ", {"KEY": "value"}):
        result = get_config("KEY")
    assert result == "value"


# CORRECT
import pytest


def test_get_config(monkeypatch):
    monkeypatch.setenv("KEY", "value")
    result = get_config("KEY")
    assert result == "value"
```

## Error Path Testing with pytest.raises

Error paths MUST be tested using `pytest.raises`. Checking exception messages with `match` is RECOMMENDED.

```python
# WRONG
def test_invalid_input():
    try:
        parse("invalid")
        assert False, "Expected ValueError"
    except ValueError:
        pass


# CORRECT
import pytest


def test_invalid_input() -> None:
    with pytest.raises(ValueError, match="invalid input format"):
        parse("invalid")
```

## Data-Driven Tests with parametrize

Tests with multiple input/output combinations MUST use `@pytest.mark.parametrize`. Duplicating test logic across multiple test functions is PROHIBITED.

```python
# WRONG
def test_add_positive():
    assert add(1, 2) == 3


def test_add_negative():
    assert add(-1, -2) == -3


def test_add_zero():
    assert add(0, 0) == 0


# CORRECT
import pytest


@pytest.mark.parametrize(
    ("a", "b", "expected"),
    [
        (1, 2, 3),
        (-1, -2, -3),
        (0, 0, 0),
    ],
)
def test_add(a: int, b: int, expected: int) -> None:
    assert add(a, b) == expected
```

## No print in Tests

`print()` is PROHIBITED in test code. If captured output must be inspected, use the `capsys` fixture.

```python
# WRONG
def test_output(capsys):
    greet("Ada")
    print("checking output")  # pollution in test log


# CORRECT
def test_output(capsys) -> None:
    greet("Ada")
    captured = capsys.readouterr()
    assert "Hello Ada" in captured.out
```
