import dspy
import pandas as pd
import matplotlib.pyplot as plt
from pathlib import Path
from typing import List, Dict, Optional, Tuple, Any
from dataclasses import dataclass
from enum import Enum

from packages.modules.cycling_data_module import CyclingDataLoader, DataVisualizer
from packages.signatures.visualization import ParseVisualizationRequest, DetermineFileSelection

# =============================
# Data Structures
# =============================

@dataclass
class CyclingDataRequest:
    """Parsed user request for cycling data visualization"""
    cell_ids: List[str]
    date_filter: Optional[str] = None  # e.g., "July 2024", "February 2023"
    cycle_range: Optional[Tuple[int, int]] = None  # e.g., (20, 55)
    x_axis: str = "TestTime"  # Default x-axis
    specific_params: Optional[List[str]] = None  # Specific parameters to plot
    plot_type: str = "time_series"  # time_series, evolution, comparison

class PlotAxis(Enum):
    """Available x-axis options for plotting"""
    TEST_TIME = "TestTime"
    CYCLE_NUMBER = "Cyc#"

# =============================
# Main Agent Module
# =============================

class DataVisualizationAgent(dspy.Module):
    """Main agent for handling data visualization requests"""

    def __init__(self, llm: dspy.LM, base_data_path: str = "data/cycling_data"):
        super().__init__()
        self.llm = llm
        self.data_loader = CyclingDataLoader(base_data_path)
        self.visualizer = DataVisualizer()

        # DSPy predictors
        self.request_parser = dspy.Predict(ParseVisualizationRequest)
        self.file_selector = dspy.Predict(DetermineFileSelection)

    def forward(self, user_request: str) -> str:
        """Process user request and generate visualization"""

        try:
            # Parse the user request
            with dspy.context(lm=self.llm):
                parsed = self.request_parser(user_request=user_request)

            # Extract parsed information
            cell_ids = [c.strip() for c in parsed.cell_ids.split(',')]
            date_filter = parsed.date_filter if parsed.date_filter != 'all' else None

            cycle_range = None
            if parsed.cycle_start != -1 and parsed.cycle_end != -1:
                cycle_range = (parsed.cycle_start, parsed.cycle_end)

            x_axis = parsed.x_axis_type

            params = None
            if parsed.specific_parameters != 'all':
                params = [p.strip() for p in parsed.specific_parameters.split(',')]

            plot_type = parsed.plot_type

            # Load data for each cell
            all_data = {}

            for cell_id in cell_ids:
                # Find files for this cell
                files_with_dates = self.data_loader.find_cell_files(cell_id)

                if not files_with_dates:
                    print(f"No files found for {cell_id}")
                    continue

                # Filter files by date if specified
                if date_filter:
                    # Use LLM to select appropriate files
                    files_info = "\n".join([
                        f"{Path(f).name}: {d.strftime('%m/%d/%Y %I:%M:%S %p')}"
                        for f, d in files_with_dates.items()
                    ])

                    with dspy.context(lm=self.llm):
                        selection = self.file_selector(
                            available_files=files_info,
                            date_filter=date_filter
                        )

                    selected_files = [
                        f for f in files_with_dates.keys()
                        if Path(f).name in selection.selected_files
                    ]
                else:
                    selected_files = list(files_with_dates.keys())

                # Load data from selected files
                for file_path in selected_files:
                    df = self.data_loader.load_cycling_data(Path(file_path))
                    if not df.empty:
                        file_label = f"{cell_id}_{Path(file_path).stem}"
                        all_data[file_label] = df

            if not all_data:
                return "No data found matching the criteria"

            # Create visualization based on plot type
            title_suffix = f"({date_filter if date_filter else 'All Available Data'})"

            if plot_type == 'evolution':
                self.visualizer.plot_evolution(
                    all_data,
                    params=params,
                    title_suffix=title_suffix
                )
            else:  # time_series or comparison
                self.visualizer.plot_time_series(
                    all_data,
                    x_axis=x_axis,
                    params=params,
                    cycle_range=cycle_range,
                    title_suffix=title_suffix
                )

            return f"Successfully plotted data for {', '.join(cell_ids)}"

        except Exception as e:
            return f"Error processing request: {str(e)}"

# =============================
# Extended Agent with Advanced Features
# =============================

class AdvancedVisualizationAgent(DataVisualizationAgent):
    """Extended agent with additional analysis capabilities"""

    def __init__(self, llm: dspy.LM, base_data_path: str = "data/cycling_data"):
        super().__init__(llm, base_data_path)

    def analyze_degradation(self, cell_id: str) -> Dict[str, Any]:
        """Analyze capacity degradation over time for a cell"""
        files_with_dates = self.data_loader.find_cell_files(cell_id)

        if not files_with_dates:
            return {"error": f"No files found for {cell_id}"}

        # Sort files by date
        sorted_files = sorted(files_with_dates.items(), key=lambda x: x[1])

        capacity_evolution = []
        dates = []

        for file_path, test_date in sorted_files:
            df = self.data_loader.load_cycling_data(Path(file_path))
            if not df.empty and 'AmpHr' in df.columns:
                # Get max capacity per cycle
                if 'Cyc#' in df.columns:
                    max_capacities = df.groupby('Cyc#')['AmpHr'].max()
                    avg_capacity = max_capacities.mean()
                    capacity_evolution.append(avg_capacity)
                    dates.append(test_date)

        if capacity_evolution:
            # Calculate degradation rate
            initial_capacity = capacity_evolution[0]
            final_capacity = capacity_evolution[-1]
            degradation_percent = ((initial_capacity - final_capacity) / initial_capacity) * 100

            # Plot degradation
            fig, ax = plt.subplots(figsize=(10, 6))
            ax.plot(dates, capacity_evolution, marker='o')
            ax.set_xlabel('Test Date')
            ax.set_ylabel('Average Capacity (Ah)')
            ax.set_title(f'Capacity Degradation for {cell_id}')
            ax.grid(True, alpha=0.3)
            plt.xticks(rotation=45)
            plt.tight_layout()
            plt.show()

            return {
                "initial_capacity": initial_capacity,
                "final_capacity": final_capacity,
                "degradation_percent": degradation_percent,
                "num_tests": len(capacity_evolution)
            }

        return {"error": "No capacity data found"}

    def compare_cells_performance(self, cell_ids: List[str],
                                 metric: str = "AmpHr") -> None:
        """Compare performance metrics across multiple cells"""

        fig, ax = plt.subplots(figsize=(12, 6))

        for cell_id in cell_ids:
            files_with_dates = self.data_loader.find_cell_files(cell_id)

            if not files_with_dates:
                continue

            # Get the most recent file
            latest_file = max(files_with_dates.items(), key=lambda x: x[1])[0]
            df = self.data_loader.load_cycling_data(Path(latest_file))

            if not df.empty and metric in df.columns and 'Cyc#' in df.columns:
                # Group by cycle and get max value
                cycle_metrics = df.groupby('Cyc#')[metric].max()
                ax.plot(cycle_metrics.index, cycle_metrics.values,
                       label=cell_id, marker='o', alpha=0.7)

        ax.set_xlabel('Cycle Number')
        ax.set_ylabel(f'{metric} ({self.visualizer.param_units.get(metric, "")})')
        ax.set_title(f'Performance Comparison: {metric}')
        ax.legend()
        ax.grid(True, alpha=0.3)
        plt.tight_layout()
        plt.show()
