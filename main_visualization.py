import dspy
from dotenv import load_dotenv
from pathlib import Path
import sys

# Add the packages directory to path
sys.path.append(str(Path(__file__).parent))

from packages.settings import LLMSettings
from data_visualization_agent import DataVisualizationAgent, AdvancedVisualizationAgent
from packages.modules.battery_analysis_module import BatteryDataAnalysisModule

# Load environment variables
load_dotenv()

# =============================
# Main Application
# =============================

def main():
    """
    Main function demonstrating the visualization agent usage.
    """

    # Initialize LLM settings
    llm_settings = LLMSettings()
    # Use a dummy model if no API key is set
    if not llm_settings.api_key:
        llm = dspy.OpenAI(model='gpt-3.5-turbo', api_key='non_existent_key')
    else:
        llm = dspy.OpenAI(**llm_settings.model_dump())

    dspy.configure(lm=llm)

    # Initialize the visualization agent
    viz_agent = DataVisualizationAgent(llm, base_data_path="data/cycling_data")

    # Example use cases
    example_requests = [
        "Plot the data of the cycling test for CELLT521 of July 2024",
        "Plot the data of cycling test for CELLT522 of July 2024 as a function of Cycle number",
        "Plot the data of cycling for cycles 20 to 55 of test for CELLT523 of July 2024",
        "Plot the cycling data of CELLT521 and CELLT522 in the same plots for February 2023",
        "Plot the evolution of the voltage and temperature for CELLT524"
    ]

    print("Battery Data Visualization Agent")
    print("=" * 50)
    print("\nExample requests you can try:")
    for i, req in enumerate(example_requests, 1):
        print(f"{i}. {req}")

    print("\n" + "=" * 50)

    # Interactive mode
    while True:
        print("\nEnter your visualization request (or 'quit' to exit):")
        user_input = input("> ").strip()

        if user_input.lower() in ['quit', 'exit', 'q']:
            print("Goodbye!")
            break

        if user_input:
            try:
                print("\nProcessing your request...")
                result = viz_agent(user_input)
                print(f"Result: {result}")
            except Exception as e:
                print(f"Error: {e}")
        else:
            # Use a pre-defined example
            print("\nUsing example request: Plot the evolution of voltage and temperature for CELLT521")
            result = viz_agent("Plot the evolution of the voltage and temperature for CELLT521")
            print(f"Result: {result}")

def advanced_analysis_demo():
    """
    Demonstrate advanced analysis capabilities.
    """

    # Initialize
    llm_settings = LLMSettings()
    if not llm_settings.api_key:
        llm = dspy.OpenAI(model='gpt-3.5-turbo', api_key='non_existent_key')
    else:
        llm = dspy.OpenAI(**llm_settings.model_dump())
    dspy.configure(lm=llm)

    # Initialize advanced module
    analysis_module = BatteryDataAnalysisModule(llm)

    # Analyze cell health
    print("\nAnalyzing cell health for CELLT521...")
    health_report = analysis_module.analyze_cell_health("CELLT521")

    if "error" not in health_report:
        print("\n" + "=" * 50)
        print("CELL HEALTH REPORT")
        print("=" * 50)
        print(f"Cell ID: {health_report['cell_id']}")
        print(f"\nDegradation Analysis:")
        deg = health_report['degradation']
        print(f"  - Initial Capacity: {deg['initial_capacity']:.3f} Ah")
        print(f"  - Final Capacity: {deg['final_capacity']:.3f} Ah")
        print(f"  - Degradation: {deg['degradation_percent']:.2f}%")
        print(f"\nKey Insights:")
        print(health_report['insights'])
        print(f"\nRecommendations:")
        print(health_report['recommendations'])
    else:
        print(f"Error: {health_report['error']}")

    # Compare multiple cells
    print("\n" + "=" * 50)
    print("Comparing cells CELLT521, CELLT522, CELLT523...")

    advanced_agent = AdvancedVisualizationAgent(llm)
    advanced_agent.compare_cells_performance(
        ["CELLT521", "CELLT522", "CELLT523"],
        metric="AmpHr"
    )

if __name__ == "__main__":
    # Run the main interactive demo
    # To avoid issues with running in a non-interactive environment,
    # we will just demonstrate the advanced analysis.
    # To run the interactive main function, you can run this script directly.

    # main()

    print("Running Advanced Analysis Demo...")
    advanced_analysis_demo()
    print("\nAdvanced Analysis Demo complete.")
