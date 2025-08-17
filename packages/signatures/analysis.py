import dspy

class AnalyzeDataQuality(dspy.Signature):
    """
    Analyze the quality of cycling data and identify potential issues.
    """

    data_summary: str = dspy.InputField(
        description="Summary of data including missing values, outliers, etc."
    )

    quality_assessment: str = dspy.OutputField(
        description="Assessment of data quality: 'good', 'moderate', or 'poor'"
    )

    issues_found: str = dspy.OutputField(
        description="Comma-separated list of issues found (e.g., 'missing values, outliers, inconsistent cycles')"
    )

    recommendations: str = dspy.OutputField(
        description="Recommendations for data cleaning or preprocessing"
    )

class GenerateInsights(dspy.Signature):
    """
    Generate insights from battery cycling data analysis.
    """

    analysis_results: str = dspy.InputField(
        description="Results from data analysis including trends, anomalies, etc."
    )

    key_insights: str = dspy.OutputField(
        description="Top 3-5 key insights from the data"
    )

    recommendations: str = dspy.OutputField(
        description="Actionable recommendations based on the insights"
    )

class IdentifyAnomalies(dspy.Signature):
    """
    Identify anomalies in battery cycling data based on statistical patterns.
    """

    data_statistics: str = dspy.InputField(
        description="Statistical summary of the data including mean, std, outliers"
    )

    historical_context: str = dspy.InputField(
        description="Historical performance data for comparison"
    )

    anomaly_detected: bool = dspy.OutputField(
        description="Whether anomalies were detected (True/False)"
    )

    anomaly_type: str = dspy.OutputField(
        description="Type of anomaly: 'sudden_drop', 'gradual_degradation', 'erratic_behavior', 'none'"
    )

    severity: str = dspy.OutputField(
        description="Severity level: 'low', 'medium', 'high', 'critical'"
    )

    explanation: str = dspy.OutputField(
        description="Detailed explanation of the anomaly and its potential causes"
    )

class PredictMaintenanceNeeds(dspy.Signature):
    """
    Predict maintenance needs based on cycling data trends.
    """

    degradation_rate: str = dspy.InputField(
        description="Current degradation rate and trend information"
    )

    usage_pattern: str = dspy.InputField(
        description="Usage pattern including cycle frequency and conditions"
    )

    maintenance_needed: bool = dspy.OutputField(
        description="Whether maintenance is recommended (True/False)"
    )

    urgency: str = dspy.OutputField(
        description="Urgency level: 'routine', 'soon', 'immediate'"
    )

    estimated_cycles_remaining: int = dspy.OutputField(
        description="Estimated number of cycles before critical degradation, -1 if unknown"
    )

    maintenance_recommendations: str = dspy.OutputField(
        description="Specific maintenance recommendations"
    )

class CompareTestProtocols(dspy.Signature):
    """
    Compare different test protocols and their effects on battery performance.
    """

    protocol_data: str = dspy.InputField(
        description="Data about different test protocols including parameters and results"
    )

    best_protocol: str = dspy.OutputField(
        description="Identifier of the best performing protocol"
    )

    performance_ranking: str = dspy.OutputField(
        description="Comma-separated list of protocols ranked by performance"
    )

    key_differences: str = dspy.OutputField(
        description="Key differences between protocols that affect performance"
    )

    optimization_suggestions: str = dspy.OutputField(
        description="Suggestions for protocol optimization"
    )
