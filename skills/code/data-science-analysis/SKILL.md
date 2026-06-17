# Data Science Analysis Skill

**Domain:** CODE  
**Version:** 1.0.0  
**Author:** AgentiX Platform

## Overview

This skill enables robust, iterative data analysis with automatic verification and refinement. It handles both focused questions and open-ended research queries across diverse data formats.

## Supported Data Formats

| Format | Extensions | Library |
|--------|-----------|---------|
| CSV/TSV | .csv, .tsv | pandas |
| JSON | .json, .jsonl | json/pandas |
| Parquet | .parquet, .pq | pyarrow |
| Excel | .xlsx, .xls | openpyxl |
| MATLAB | .mat | scipy.io |
| MDF4 | .mf4, .mdf | asammdf |
| PostgreSQL | connection string | psycopg2 |
| Images | .png, .jpg, .gif | PIL |
| PDF | .pdf | PyMuPDF |

## Analysis Modes

### Mode 1: Focused Analysis

For specific, answerable questions about data.

```
Question: "What is the correlation between temperature and battery capacity degradation?"
```

**Pipeline:**
1. Profile all data files (columns, types, statistics)
2. Plan first analysis step
3. Generate and execute Python code
4. Verify if answer is sufficient
5. If not, route: add new step OR replace flawed step
6. Repeat until verified
7. Synthesize final answer

### Mode 2: Comprehensive Report

For open-ended research questions.

```
Question: "Generate a comprehensive analysis of battery cell performance across all test conditions"
```

**Pipeline:**
1. Profile all data files
2. Decompose query into focused sub-questions
3. Run focused analysis on each sub-question
4. Synthesize answers into structured report
5. Identify gaps in coverage
6. Generate follow-up questions
7. Refine report with new findings
8. Repeat refinement until comprehensive

## How to Use

### Triggering Analysis

The system automatically detects data analysis requests when you:
- Ask questions about data files in the working directory
- Request reports, comparisons, or statistical analysis
- Mention specific data formats or database tables

### Example Prompts

**Focused:**
```
"Calculate the average discharge capacity by temperature range from the test results"
"Find outliers in the voltage measurements and explain their patterns"
"Compare failure rates between cell batches A and B"
```

**Report:**
```
"Generate a comprehensive data quality report for all CSV files in this directory"
"Create an analysis report of customer behavior patterns from the transaction data"
"Produce a statistical summary of the experiment results with recommendations"
```

## Pipeline Behavior

### Incremental Planning

The system plans ONE step at a time, not the full analysis upfront. This prevents cascading errors when early assumptions are wrong.

### Automatic Verification

After each step executes, the system verifies:
- Is the cumulative analysis sufficient to answer the question?
- Are the results statistically valid?
- Are there data quality issues that need addressing?

### Surgical Error Correction

If a step produces wrong results, the router can:
- **Add Step**: Append a new analysis step
- **Replace Step K**: Remove step K and everything after, re-plan from that point

This prevents the system from building on flawed foundations.

### Debug Loop

If code execution fails:
1. Summarize the error
2. Generate fixed code
3. Retry (up to 3 attempts)
4. If still failing, route to alternative approach

## Configuration

Default settings (can be overridden):

```yaml
maxIterations: 10        # Max planning iterations
maxDebugAttempts: 3      # Max code fix attempts per step
maxRefinements: 3        # Max report refinement rounds
timeoutMs: 300000        # 5 minutes per step
pythonPath: "python"     # Python executable
```

## Best Practices

1. **Provide Clear Context**
   - Mention which files contain relevant data
   - Specify column names if known
   - Describe expected output format

2. **Start Focused, Then Expand**
   - Begin with specific questions
   - Use report mode for exploratory analysis

3. **Review Intermediate Results**
   - The system shows execution output at each step
   - Interrupt if heading in wrong direction

4. **Trust the Verification**
   - The system won't finalize until confident
   - More iterations = harder question (expected)

## Limitations

- Requires Python with data science libraries installed
- Large datasets may timeout (increase timeoutMs)
- Database connections require proper credentials
- Image/PDF analysis is basic (metadata + text extraction)

## Related Skills

- code-generation: For general Python development
- code-review: For validating analysis code
- documentation: For explaining analysis methods