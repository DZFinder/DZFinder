---
name: ai-regression-testing
description: AI-aware regression testing patterns that account for non-deterministic outputs, using snapshot testing, semantic equivalence, behavioral regression checks, prompt regression detection, and model output contracts.
domain: code
subdomain: testing
origin: agentix
tags: [regression-testing, ai-testing, snapshot-testing, semantic-equivalence, behavioral-regression, model-contracts]
tools:
  - file_read
  - file_write
  - file_search
  - terminal
---

# AI-Aware Regression Testing

## When to Activate

Activate this skill when the task involves testing AI/ML model outputs, LLM-powered features, prompt-driven systems, or any system with non-deterministic outputs. Also activate when the user mentions regression testing for AI, model regression, behavioral checks, prompt regression, or testing LLM outputs.

Do NOT activate for deterministic software regression testing (use tdd-workflow or e2e-testing instead).

## Workflow

### Step 1: Classify the Output Type

1. **Structured output**: JSON, CSV, or typed objects from the model.
2. **Semi-structured output**: Text with embedded structure (Markdown with sections, numbered lists).
3. **Free-form text**: Open-ended narrative, creative, or conversational output.
4. **Numerical output**: Scores, rankings, probabilities.
5. **Multi-modal output**: Images, embeddings, audio.

### Step 2: Select Testing Strategy

Use the Decision Matrix to map output type to the appropriate testing strategy.

### Step 3: Define Contracts and Thresholds

1. **Hard contracts**: Properties that must always hold (schema, required fields, type constraints).
2. **Soft contracts**: Properties that should hold within tolerance (length ranges, similarity thresholds).
3. **Behavioral contracts**: Properties about what the output accomplishes, not its exact form.

### Step 4: Implement Tests

1. Write contract checks as assertions with clear failure messages.
2. Set appropriate thresholds based on empirical baseline measurements.
3. Include negative tests: verify the model does NOT produce disallowed outputs.

### Step 5: Monitor and Update Baselines

1. Track pass/fail rates over time — gradual drift indicates model degradation.
2. Update baselines deliberately, not automatically — review each update.
3. Alert on sudden drops in pass rate — may indicate a model update or prompt change.

## Patterns

### Snapshot Testing for AI Outputs

**When:** You need to detect unexpected changes in structured or semi-structured AI outputs.

**Implementation:**
```python
import json
import hashlib

class AISnapshot:
    def __init__(self, snapshot_dir):
        self.snapshot_dir = snapshot_dir

    def assert_match(self, output, test_name, normalize=True):
        normalized = self._normalize(output) if normalize else output
        snapshot_key = hashlib.sha256(normalized.encode()).hexdigest()[:12]
        snapshot_path = f"{self.snapshot_dir}/{test_name}.json"

        if not os.path.exists(snapshot_path):
            self._create_snapshot(snapshot_path, normalized, snapshot_key)
            return

        stored = json.loads(open(snapshot_path).read())
        if stored["key"] != snapshot_key:
            diff = self._compute_diff(stored["normalized"], normalized)
            raise AssertionError(
                f"Snapshot mismatch for '{test_name}'. Diff:\n{diff}\n"
                f"Review the change and update the snapshot if intentional."
            )

    def _normalize(self, text):
        normalized = text.strip()
        normalized = re.sub(r"\s+", " ", normalized)
        normalized = re.sub(r"```[\w]*\n", "```\n", normalized)
        return normalized
```

**Rules:**
- Normalize outputs before snapshotting: strip whitespace, normalize formatting, sort keys.
- Never snapshot raw token sequences — they are too brittle.
- Snapshot at a semantic level (extracted fields, structural outline) not at the string level.
- Require manual review to update snapshots — do not auto-accept.
- Tag snapshots with model version and prompt version for traceability.

### Semantic Equivalence Checks

**When:** You need to verify that an AI output conveys the same meaning as expected, even if the exact wording differs.

**Implementation:**
```python
class SemanticEquivalence:
    def __init__(self, embedder, similarity_threshold=0.85):
        self.embedder = embedder
        self.similarity_threshold = similarity_threshold

    def assert_similar(self, actual, expected, context=""):
        actual_embedding = self.embedder.embed(actual)
        expected_embedding = self.embedder.embed(expected)
        similarity = cosine_similarity(actual_embedding, expected_embedding)

        if similarity < self.similarity_threshold:
            raise AssertionError(
                f"Semantic similarity ({similarity:.3f}) below threshold "
                f"({self.similarity_threshold}).\n"
                f"Expected: {expected[:200]}\n"
                f"Actual:   {actual[:200]}\n"
                f"Context:  {context}"
            )
        return similarity

    def assert_contains_concepts(self, output, required_concepts):
        output_lower = output.lower()
        missing = [c for c in required_concepts if c.lower() not in output_lower]
        if missing:
            raise AssertionError(f"Missing required concepts: {missing}")
```

**Rules:**
- Set similarity thresholds based on empirical baselines — not guesswork.
- Use domain-specific embedding models when available.
- Combine semantic similarity with structural checks for robust validation.
- Do not rely solely on embedding similarity — it can miss factual errors.
- Test with negative examples to ensure the threshold catches genuine divergences.

### Behavioral Regression Testing

**When:** You need to verify that an AI system still accomplishes its intended purpose, regardless of output phrasing.

**Implementation:**
```python
class BehavioralRegression:
    def assert_output_satisfies(self, output, behavioral_checks):
        failures = []
        for check_name, check_fn in behavioral_checks.items():
            try:
                check_fn(output)
            except AssertionError as e:
                failures.append(f"{check_name}: {e}")
        if failures:
            raise AssertionError(
                f"Behavioral regression detected:\n" +
                "\n".join(f"  - {f}" for f in failures)
            )

# Example behavioral checks
def check_summarization(output):
    assert len(output) < 500, "Summary exceeds maximum length"
    assert any(kw in output.lower() for kw in ["key", "main", "important"]), \
        "Summary lacks structural indicators"

def check_no_hallucinated_citations(output):
    citation_pattern = r'\[\d+\]|\(et al\.,\s*\d{4}\)'
    citations = re.findall(citation_pattern, output)
    assert len(citations) == 0, f"Potential hallucinated citations found: {citations}"

def check_json_structure(output):
    parsed = json.loads(output)
    assert "answer" in parsed, "Missing 'answer' field"
    assert "confidence" in parsed, "Missing 'confidence' field"
    assert 0 <= parsed["confidence"] <= 1, "Confidence out of range"
```

**Rules:**
- Define behavioral checks based on the output's purpose, not its form.
- Each check should test one property; compose checks for full coverage.
- Include both positive checks (output should do X) and negative checks (output should NOT do Y).
- Behavioral checks are more stable than snapshot checks across model updates.

### Prompt Regression Detection

**When:** A prompt change may have unintended effects on output quality.

**Implementation:**
```python
class PromptRegression:
    def __init__(self, model_client, evaluation_dataset):
        self.model_client = model_client
        self.evaluation_dataset = evaluation_dataset

    def compare_prompts(self, old_prompt, new_prompt, evaluation_fn):
        results = {"old": [], "new": []}
        for sample in self.evaluation_dataset:
            old_output = self.model_client.generate(old_prompt, sample.input)
            new_output = self.model_client.generate(new_prompt, sample.input)

            results["old"].append(evaluation_fn(old_output, sample.expected))
            results["new"].append(evaluation_fn(new_output, sample.expected))

        old_score = sum(results["old"]) / len(results["old"])
        new_score = sum(results["new"]) / len(results["new"])

        return {
            "old_prompt_score": old_score,
            "new_prompt_score": new_score,
            "delta": new_score - old_score,
            "regressed_samples": self._find_regressions(results),
        }

    def _find_regressions(self, results):
        regressions = []
        for i, (old, new) in enumerate(zip(results["old"], results["new"])):
            if new < old * 0.8:  # 20% degradation threshold
                regressions.append({
                    "sample_index": i,
                    "old_score": old,
                    "new_score": new,
                })
        return regressions
```

**Rules:**
- Use a representative evaluation dataset — not just easy cases.
- Run each prompt multiple times to account for variance (minimum 3 runs).
- Compare statistical distributions, not single outputs.
- Flag samples that regressed by more than a defined threshold (e.g., 20%).
- Never deploy a prompt change without regression testing.

### Model Output Contracts

**When:** You need to enforce structural and semantic guarantees on AI outputs at runtime.

**Implementation:**
```python
from dataclasses import dataclass
from typing import Optional

@dataclass
class OutputContract:
    required_fields: list[str]
    field_types: dict[str, type]
    max_length: Optional[int] = None
    min_confidence: Optional[float] = None
    forbidden_patterns: list[str] = None

    def validate(self, output) -> list[str]:
        violations = []

        if isinstance(output, str):
            try:
                output = json.loads(output)
            except json.JSONDecodeError:
                violations.append("Output is not valid JSON")
                return violations

        for field in self.required_fields:
            if field not in output:
                violations.append(f"Missing required field: '{field}'")

        for field, expected_type in self.field_types.items():
            if field in output and not isinstance(output[field], expected_type):
                violations.append(
                    f"Field '{field}' has type {type(output[field]).__name__}, "
                    f"expected {expected_type.__name__}"
                )

        if self.max_length and isinstance(output.get("answer"), str):
            if len(output["answer"]) > self.max_length:
                violations.append(
                    f"Answer exceeds max length ({len(output['answer'])} > {self.max_length})"
                )

        if self.min_confidence is not None and "confidence" in output:
            if output["confidence"] < self.min_confidence:
                violations.append(
                    f"Confidence below minimum ({output['confidence']} < {self.min_confidence})"
                )

        if self.forbidden_patterns:
            answer_text = str(output.get("answer", ""))
            for pattern in self.forbidden_patterns:
                if re.search(pattern, answer_text):
                    violations.append(f"Forbidden pattern matched: {pattern}")

        return violations


contract = OutputContract(
    required_fields=["answer", "confidence", "sources"],
    field_types={"answer": str, "confidence": float, "sources": list},
    max_length=1000,
    min_confidence=0.7,
    forbidden_patterns=[r"I'm sorry", r"As an AI", r"I cannot"],
)
```

**Rules:**
- Contracts are enforced at the system boundary, not in tests alone.
- Failed contracts should trigger fallback behavior, not silent degradation.
- Log contract violations for monitoring and model improvement.
- Distinguish between hard violations (reject the output) and soft violations (flag and degrade).

## Decision Matrix

| Output Type | Primary Strategy | Secondary Strategy | Threshold Approach |
|---|---|---|---|
| Structured (JSON) | Output Contract | Snapshot Testing | Exact on schema; tolerance on values |
| Semi-structured | Behavioral Regression + Snapshot | Semantic Equivalence | Tolerance on wording; exact on structure |
| Free-form text | Behavioral Regression + Semantic Equivalence | Snapshot (normalized) | Similarity threshold + behavioral checks |
| Numerical | Statistical bounds + Output Contract | Behavioral Regression | Mean/variance bounds; tolerance on point estimates |
| Multi-modal | Behavioral Regression | Snapshot (hash of embedding) | Perceptual similarity threshold |

| Change Type | Testing Strategy | Rationale |
|---|---|---|
| Model version update | Full regression suite + Prompt Regression | Different model may change output distribution |
| Prompt change | Prompt Regression Detection | Quantify impact before deploying |
| Temperature/sampling change | Statistical bounds + Behavioral Regression | Stochasticity increases; verify distribution |
| System prompt change | Full regression suite | High-impact change; broad testing needed |
| Output schema change | Output Contract update + Snapshot update | Intentional contract change; update baselines |
| Fine-tuning on new data | Behavioral Regression + Prompt Regression | New data may shift behavior |

## Examples

### Example 1: Testing a summarization feature

```python
def test_summarization_behavioral_contract():
    output = model.summarize(long_article)

    checks = {
        "length_within_bounds": lambda o: assert 50 <= len(o) <= 300,
        "contains_key_topic": lambda o: assert "climate" in o.lower(),
        "no_hallucinated_quotes": lambda o: assert '"' not in o,
        "no_refusal": lambda o: assert "I cannot" not in o,
    }

    BehavioralRegression().assert_output_satisfies(output, checks)
```

### Example 2: Validating structured extraction output

```python
def test_entity_extraction_contract():
    contract = OutputContract(
        required_fields=["entities", "relations", "confidence"],
        field_types={"entities": list, "relations": list, "confidence": float},
        min_confidence=0.6,
    )

    output = model.extract_entities(sample_text)
    violations = contract.validate(output)
    assert len(violations) == 0, f"Contract violations: {violations}"
```

### Example 3: Prompt regression before deployment

```python
def test_prompt_update_no_regression():
    detector = PromptRegression(model_client, eval_dataset)

    result = detector.compare_prompts(
        old_prompt=V2_PROMPT,
        new_prompt=V3_PROMPT,
        evaluation_fn=accuracy_scorer,
    )

    assert result["delta"] >= -0.05, \
        f"Prompt regression detected: score dropped by {abs(result['delta']):.3f}"
    assert len(result["regressed_samples"]) <= 2, \
        f"Too many regressed samples: {result['regressed_samples']}"
```

### Example 4: Semantic equivalence for a rewriting feature

```python
def test_rewrite_preserves_meaning():
    checker = SemanticEquivalence(embedder, similarity_threshold=0.80)

    original = "The quarterly revenue increased by 15% compared to last year."
    rewritten = model.rewrite(original, style="formal")

    similarity = checker.assert_similar(rewritten, original, context="rewrite")
    assert "15%" in rewritten, "Rewrite lost specific data points"
```

## Anti-Patterns

| Anti-Pattern | Why It Fails | Correct Approach |
|---|---|---|
| Exact string matching on AI outputs | Non-deterministic outputs will never match exactly; tests are always flaky | Use semantic equivalence, behavioral checks, or structural contracts |
| Ignoring non-determinism | Tests pass on one run and fail on the next; no one trusts them | Run tests multiple times; use statistical thresholds; account for variance |
| Setting similarity thresholds without baseline | Arbitrary thresholds either reject everything or accept everything | Measure similarity on known-good outputs; set thresholds from empirical distribution |
| Testing only the happy path | AI systems fail in surprising ways on edge cases | Include adversarial, ambiguous, and out-of-distribution inputs in test sets |
| Auto-updating snapshots/baselines | Regressions are silently accepted; the test loses its purpose | Require manual review for every baseline update |
| Single-run evaluation | One sample cannot represent the output distribution | Run N times (minimum 3); evaluate statistical properties |
| Testing with the same data used for prompting | Overfitting to prompt examples; does not test generalization | Maintain separate evaluation and development datasets |
| Only testing output quality | Latency, cost, and token usage regressions also matter | Include performance and cost contracts alongside quality checks |
