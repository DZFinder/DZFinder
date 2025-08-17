import dspy
from typing import Dict, Any

from data_visualization_agent import AdvancedVisualizationAgent
from packages.signatures.analysis import AnalyzeDataQuality, GenerateInsights

class BatteryDataAnalysisModule(dspy.Module):
    """
    Complete battery data analysis module combining visualization and insights.
    """

    def __init__(self, llm: dspy.LM, base_data_path: str = "data/cycling_data"):
        super().__init__()
        self.llm = llm
        self.viz_agent = AdvancedVisualizationAgent(llm, base_data_path)
        self.quality_analyzer = dspy.Predict(AnalyzeDataQuality)
        self.insight_generator = dspy.Predict(GenerateInsights)

    def forward(self, user_request: str) -> Dict[str, Any]:
        """
        Process user request and provide both visualization and insights.
        """

        # Generate visualization
        viz_result = self.viz_agent(user_request)

        # Analyze data quality if needed
        with dspy.context(lm=self.llm):
            # You could add data quality analysis here
            pass

        return {
            "visualization": viz_result,
            "status": "success"
        }

    def analyze_cell_health(self, cell_id: str) -> Dict[str, Any]:
        """
        Comprehensive health analysis for a specific cell.
        """

        # Get degradation analysis
        degradation = self.viz_agent.analyze_degradation(cell_id)

        if "error" not in degradation:
            # Generate insights
            analysis_text = f"""
            Cell: {cell_id}
            Initial Capacity: {degradation['initial_capacity']:.3f} Ah
            Final Capacity: {degradation['final_capacity']:.3f} Ah
            Degradation: {degradation['degradation_percent']:.2f}%
            Number of Tests: {degradation['num_tests']}
            """

            with dspy.context(lm=self.llm):
                insights = self.insight_generator(
                    analysis_results=analysis_text
                )

            return {
                "cell_id": cell_id,
                "degradation": degradation,
                "insights": insights.key_insights,
                "recommendations": insights.recommendations
            }

        return degradation
