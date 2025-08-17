import dspy

class ParseVisualizationRequest(dspy.Signature):
    """
    Parse a natural language request for battery cycling data visualization.
    Extract cell IDs, date filters, cycle ranges, and plotting preferences.

    Cell IDs follow pattern: CELLTXXX where XXX are numbers
    Dates can be: "July 2024", "February 2023", etc.
    Cycle ranges: "cycles 20 to 55"
    """

    user_request: str = dspy.InputField(
        description="Natural language request for data visualization"
    )

    cell_ids: str = dspy.OutputField(
        description="Comma-separated list of cell IDs (e.g., 'CELLT521,CELLT522')"
    )

    date_filter: str = dspy.OutputField(
        description="Date filter if specified (e.g., 'July 2024', '2023-02'), or 'all' if not specified"
    )

    cycle_start: int = dspy.OutputField(
        description="Start cycle number if specified, otherwise -1"
    )

    cycle_end: int = dspy.OutputField(
        description="End cycle number if specified, otherwise -1"
    )

    x_axis_type: str = dspy.OutputField(
        description="X-axis type: 'TestTime' or 'Cyc#'"
    )

    specific_parameters: str = dspy.OutputField(
        description="Comma-separated list of specific parameters to plot (e.g., 'Volts,Temp1'), or 'all' for all parameters"
    )

    plot_type: str = dspy.OutputField(
        description="Type of plot: 'time_series', 'evolution', or 'comparison'"
    )

class DetermineFileSelection(dspy.Signature):
    """
    Given available CSV files and their test dates, determine which files match the user's date filter.
    """

    available_files: str = dspy.InputField(
        description="List of available files with their test dates in format: 'filename.csv: MM/DD/YYYY HH:MM:SS AM/PM'"
    )

    date_filter: str = dspy.InputField(
        description="Date filter from user request (e.g., 'July 2024', 'February 2023')"
    )

    selected_files: str = dspy.OutputField(
        description="Comma-separated list of filenames that match the date filter"
    )

    reasoning: str = dspy.OutputField(
        description="Brief explanation of why these files were selected"
    )
