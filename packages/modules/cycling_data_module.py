import re
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
from datetime import datetime
from pathlib import Path
from typing import List, Dict, Optional, Tuple, Any
from scipy import stats
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA

# =============================
# Data Processing Functions
# =============================

class CyclingDataLoader:
    """Handles loading and preprocessing of cycling data CSV files"""

    def __init__(self, base_path: str = "data/cycling_data"):
        self.base_path = Path(base_path)

    def extract_test_date(self, file_path: Path) -> Optional[datetime]:
        """Extract test date from cell B2 of CSV file"""
        try:
            # Read just the first few rows to get the date
            df = pd.read_csv(file_path, nrows=3, header=None)
            if df.shape[0] >= 2 and df.shape[1] >= 2:
                date_str = str(df.iloc[1, 1])  # Cell B2 (row 2, column 2)
                # Parse date in format: "3/13/2025  9:46:08 AM"
                return pd.to_datetime(date_str, format='%m/%d/%Y %I:%M:%S %p', errors='coerce')
        except Exception as e:
            print(f"Error extracting date from {file_path}: {e}")
        return None

    def load_cycling_data(self, file_path: Path) -> pd.DataFrame:
        """Load cycling data from CSV with proper header handling"""
        try:
            # Read the CSV with header at row 3 (index 2)
            df = pd.read_csv(file_path, header=2)

            # Clean column names
            df.columns = df.columns.str.strip()

            # Ensure required columns exist
            required_cols = ['Cyc#', 'TestTime', 'Volts', 'Amps', 'AmpHr', 'Temp1']
            available_cols = df.columns.tolist()

            # Handle variations in column names
            col_mapping = {
                'Amph-hr': 'AmpHr',
                'Amp-hr': 'AmpHr',
                'Temp 1': 'Temp1',
                'Temperature': 'Temp1'
            }

            for old_col, new_col in col_mapping.items():
                if old_col in available_cols and new_col not in available_cols:
                    df.rename(columns={old_col: new_col}, inplace=True)

            return df
        except Exception as e:
            print(f"Error loading data from {file_path}: {e}")
            return pd.DataFrame()

    def find_cell_files(self, cell_id: str) -> Dict[str, datetime]:
        """Find all CSV files for a given cell ID with their test dates"""
        cell_path = self.base_path / cell_id
        files_with_dates = {}

        if cell_path.exists():
            for file_path in cell_path.glob("*.csv"):
                # Skip aggregated data files
                if 'aggregated' in file_path.name.lower():
                    continue

                test_date = self.extract_test_date(file_path)
                if test_date:
                    files_with_dates[str(file_path)] = test_date

        return files_with_dates

    def filter_files_by_date(self, files_with_dates: Dict[str, datetime],
                            date_filter: str) -> List[str]:
        """Filter files based on date criteria"""
        if date_filter.lower() == 'all':
            return list(files_with_dates.keys())

        filtered_files = []

        # Parse date filter (e.g., "July 2024", "2024-07", "February 2023")
        for file_path, test_date in files_with_dates.items():
            if self._matches_date_filter(test_date, date_filter):
                filtered_files.append(file_path)

        return filtered_files

    def _matches_date_filter(self, test_date: datetime, date_filter: str) -> bool:
        """Check if a test date matches the date filter"""
        # Parse month and year from filter
        month_names = {
            'january': 1, 'february': 2, 'march': 3, 'april': 4,
            'may': 5, 'june': 6, 'july': 7, 'august': 8,
            'september': 9, 'october': 10, 'november': 11, 'december': 12
        }

        filter_lower = date_filter.lower()

        # Try to extract month and year
        for month_name, month_num in month_names.items():
            if month_name in filter_lower:
                # Extract year
                year_match = re.search(r'\d{4}', date_filter)
                if year_match:
                    year = int(year_match.group())
                    return test_date.month == month_num and test_date.year == year

        # Try YYYY-MM format
        if re.match(r'\d{4}-\d{2}', date_filter):
            year, month = map(int, date_filter.split('-'))
            return test_date.month == month and test_date.year == year

        return False

# =============================
# Visualization Module
# =============================

class DataVisualizer:
    """Handles creation of various plot types for cycling data"""

    def __init__(self):
        self.default_params = ['Volts', 'Amps', 'AmpHr', 'Temp1']
        self.param_units = {
            'Volts': 'V',
            'Amps': 'A',
            'AmpHr': 'Ah',
            'Temp1': '°C',
            'TestTime': 'hours',
            'Cyc#': 'cycle'
        }

    def plot_time_series(self, data_dict: Dict[str, pd.DataFrame],
                        x_axis: str = 'TestTime',
                        params: Optional[List[str]] = None,
                        cycle_range: Optional[Tuple[int, int]] = None,
                        title_suffix: str = ""):
        """Create time series plots for cycling data"""

        if params is None:
            params = self.default_params

        # Filter parameters that exist in the data
        available_params = []
        for param in params:
            if any(param in df.columns for df in data_dict.values()):
                available_params.append(param)

        if not available_params:
            print("No valid parameters found in data")
            return

        n_params = len(available_params)
        fig, axes = plt.subplots(n_params, 1, figsize=(12, 3*n_params), sharex=True)

        if n_params == 1:
            axes = [axes]

        for idx, param in enumerate(available_params):
            ax = axes[idx]

            for label, df in data_dict.items():
                if param not in df.columns or x_axis not in df.columns:
                    continue

                plot_df = df.copy()

                # Apply cycle range filter if specified
                if cycle_range and 'Cyc#' in plot_df.columns:
                    plot_df = plot_df[
                        (plot_df['Cyc#'] >= cycle_range[0]) &
                        (plot_df['Cyc#'] <= cycle_range[1])
                    ]

                # Convert TestTime to hours if needed
                if x_axis == 'TestTime':
                    x_data = plot_df[x_axis] / 3600  # Convert seconds to hours
                    x_label = 'Time (hours)'
                else:
                    x_data = plot_df[x_axis]
                    x_label = f'{x_axis}'

                ax.plot(x_data, plot_df[param], label=label, alpha=0.7)

            ax.set_ylabel(f'{param} ({self.param_units.get(param, "")})')
            ax.grid(True, alpha=0.3)
            ax.legend(loc='best')

            if idx == 0:
                ax.set_title(f'Cycling Data {title_suffix}')

        axes[-1].set_xlabel(x_label)
        plt.tight_layout()
        plt.show()

    def plot_evolution(self, data_dict: Dict[str, pd.DataFrame],
                      params: List[str] = None,
                      title_suffix: str = ""):
        """Plot evolution of parameters across multiple files chronologically"""

        if params is None:
            params = ['Volts', 'Temp1']

        # Combine all dataframes chronologically
        combined_dfs = []
        cumulative_time = 0

        for label, df in sorted(data_dict.items()):
            df_copy = df.copy()
            # Add cumulative time offset
            df_copy['CumulativeTime'] = df_copy['TestTime'] + cumulative_time
            combined_dfs.append(df_copy)
            if len(df) > 0:
                cumulative_time += df['TestTime'].max()

        if not combined_dfs:
            print("No data to plot")
            return

        combined_df = pd.concat(combined_dfs, ignore_index=True)

        # Create subplots
        n_params = len(params)
        fig, axes = plt.subplots(n_params, 1, figsize=(12, 3*n_params), sharex=True)

        if n_params == 1:
            axes = [axes]

        for idx, param in enumerate(params):
            ax = axes[idx]

            if param in combined_df.columns:
                x_data = combined_df['CumulativeTime'] / 3600  # Convert to hours
                ax.plot(x_data, combined_df[param], alpha=0.7)
                ax.set_ylabel(f'{param} ({self.param_units.get(param, "")})')
                ax.grid(True, alpha=0.3)

                if idx == 0:
                    ax.set_title(f'Evolution of Parameters {title_suffix}')

        axes[-1].set_xlabel('Cumulative Time (hours)')
        plt.tight_layout()
        plt.show()

# =============================
# Data Analysis Utilities
# =============================

class CyclingDataAnalyzer:
    """Advanced analysis utilities for cycling data"""

    def __init__(self):
        self.scaler = StandardScaler()

    def calculate_statistics(self, df: pd.DataFrame,
                            params: List[str] = None) -> Dict[str, Any]:
        """Calculate comprehensive statistics for cycling data"""

        if params is None:
            params = ['Volts', 'Amps', 'AmpHr', 'Temp1']

        stats_dict = {}

        for param in params:
            if param in df.columns:
                data = df[param].dropna()

                stats_dict[param] = {
                    'mean': data.mean(),
                    'std': data.std(),
                    'min': data.min(),
                    'max': data.max(),
                    'median': data.median(),
                    'q25': data.quantile(0.25),
                    'q75': data.quantile(0.75),
                    'iqr': data.quantile(0.75) - data.quantile(0.25),
                    'skewness': stats.skew(data),
                    'kurtosis': stats.kurtosis(data),
                    'cv': data.std() / data.mean() if data.mean() != 0 else np.inf
                }

                # Detect outliers using IQR method
                Q1 = data.quantile(0.25)
                Q3 = data.quantile(0.75)
                IQR = Q3 - Q1
                outliers = data[(data < Q1 - 1.5 * IQR) | (data > Q3 + 1.5 * IQR)]
                stats_dict[param]['outlier_count'] = len(outliers)
                stats_dict[param]['outlier_percentage'] = (len(outliers) / len(data)) * 100

        return stats_dict

    def detect_cycles(self, df: pd.DataFrame) -> List[pd.DataFrame]:
        """Detect and separate individual cycles in the data"""

        if 'Cyc#' not in df.columns:
            return [df]

        cycles = []
        unique_cycles = df['Cyc#'].unique()

        for cycle_num in unique_cycles:
            cycle_df = df[df['Cyc#'] == cycle_num].copy()
            if not cycle_df.empty:
                cycles.append(cycle_df)

        return cycles

    def calculate_cycle_metrics(self, cycle_df: pd.DataFrame) -> Dict[str, float]:
        """Calculate key metrics for a single cycle"""

        metrics = {}

        if 'AmpHr' in cycle_df.columns:
            metrics['capacity_charge'] = cycle_df[cycle_df['Amps'] > 0]['AmpHr'].max()
            metrics['capacity_discharge'] = abs(cycle_df[cycle_df['Amps'] < 0]['AmpHr'].min())
            metrics['coulombic_efficiency'] = (
                metrics['capacity_discharge'] / metrics['capacity_charge'] * 100
                if metrics['capacity_charge'] > 0 else 0
            )

        if 'Volts' in cycle_df.columns:
            metrics['voltage_max'] = cycle_df['Volts'].max()
            metrics['voltage_min'] = cycle_df['Volts'].min()
            metrics['voltage_range'] = metrics['voltage_max'] - metrics['voltage_min']

        if 'Temp1' in cycle_df.columns:
            metrics['temp_mean'] = cycle_df['Temp1'].mean()
            metrics['temp_max'] = cycle_df['Temp1'].max()
            metrics['temp_variation'] = cycle_df['Temp1'].std()

        if 'TestTime' in cycle_df.columns:
            metrics['cycle_duration'] = cycle_df['TestTime'].max() - cycle_df['TestTime'].min()

        return metrics

    def analyze_degradation_trend(self, cycles_data: List[Dict[str, float]]) -> Dict[str, Any]:
        """Analyze degradation trends across cycles"""

        if not cycles_data:
            return {}

        # Extract capacity values
        capacities = [c.get('capacity_discharge', 0) for c in cycles_data]
        cycle_numbers = list(range(1, len(capacities) + 1))

        # Fit linear regression for degradation rate
        if len(capacities) > 1:
            slope, intercept = np.polyfit(cycle_numbers, capacities, 1)

            # Calculate R-squared
            y_pred = np.array(cycle_numbers) * slope + intercept
            ss_res = np.sum((np.array(capacities) - y_pred) ** 2)
            ss_tot = np.sum((np.array(capacities) - np.mean(capacities)) ** 2)
            r_squared = 1 - (ss_res / ss_tot) if ss_tot != 0 else 0

            # Estimate remaining useful life (RUL)
            # Assuming 80% of initial capacity as end-of-life
            initial_capacity = capacities[0]
            eol_capacity = initial_capacity * 0.8

            if slope < 0:  # Degrading
                cycles_to_eol = (eol_capacity - intercept) / slope
                remaining_cycles = max(0, cycles_to_eol - len(capacities))
            else:
                remaining_cycles = -1  # Not degrading or improving

            return {
                'degradation_rate': slope,
                'initial_capacity': initial_capacity,
                'current_capacity': capacities[-1],
                'capacity_retention': (capacities[-1] / initial_capacity) * 100,
                'r_squared': r_squared,
                'estimated_remaining_cycles': int(remaining_cycles),
                'degradation_per_cycle': abs(slope) / initial_capacity * 100
            }

        return {
            'degradation_rate': 0,
            'initial_capacity': capacities[0] if capacities else 0,
            'current_capacity': capacities[0] if capacities else 0,
            'capacity_retention': 100,
            'r_squared': 0,
            'estimated_remaining_cycles': -1,
            'degradation_per_cycle': 0
        }

    def perform_pca_analysis(self, df: pd.DataFrame,
                            features: List[str] = None) -> Dict[str, Any]:
        """Perform PCA analysis on cycling data"""

        if features is None:
            features = ['Volts', 'Amps', 'AmpHr', 'Temp1']

        # Filter available features
        available_features = [f for f in features if f in df.columns]

        if len(available_features) < 2:
            return {"error": "Not enough features for PCA"}

        # Prepare data
        data = df[available_features].dropna()

        if len(data) < 10:
            return {"error": "Not enough data points for PCA"}

        # Standardize data
        data_scaled = self.scaler.fit_transform(data)

        # Perform PCA
        pca = PCA()
        principal_components = pca.fit_transform(data_scaled)

        # Calculate explained variance
        explained_variance = pca.explained_variance_ratio_
        cumulative_variance = np.cumsum(explained_variance)

        # Find number of components for 95% variance
        n_components_95 = np.argmax(cumulative_variance >= 0.95) + 1

        return {
            'n_components': len(available_features),
            'explained_variance': explained_variance.tolist(),
            'cumulative_variance': cumulative_variance.tolist(),
            'n_components_95': n_components_95,
            'principal_components': principal_components[:, :2],  # First 2 PCs for visualization
            'feature_importance': dict(zip(available_features,
                                         np.abs(pca.components_[0]).tolist()))
        }

# =============================
# Advanced Visualization Module
# =============================

class AdvancedVisualizer:
    """Advanced visualization capabilities for cycling data"""

    def __init__(self):
        sns.set_style("whitegrid")
        self.colors = sns.color_palette("husl", 10)

    def plot_correlation_matrix(self, df: pd.DataFrame,
                               params: List[str] = None) -> None:
        """Plot correlation matrix heatmap"""

        if params is None:
            params = ['Volts', 'Amps', 'AmpHr', 'Temp1']

        available_params = [p for p in params if p in df.columns]

        if len(available_params) < 2:
            print("Not enough parameters for correlation matrix")
            return

        corr_data = df[available_params].corr()

        fig, ax = plt.subplots(figsize=(10, 8))
        sns.heatmap(corr_data, annot=True, cmap='coolwarm', center=0,
                   square=True, linewidths=1, cbar_kws={"shrink": .8})
        plt.title('Parameter Correlation Matrix')
        plt.tight_layout()
        plt.show()

    def plot_cycle_comparison(self, cycles_metrics: List[Dict[str, float]],
                            metric_name: str = 'capacity_discharge') -> None:
        """Plot comparison of a specific metric across cycles"""

        if not cycles_metrics:
            print("No cycle metrics to plot")
            return

        values = [c.get(metric_name, 0) for c in cycles_metrics]
        cycle_numbers = list(range(1, len(values) + 1))

        fig, ax = plt.subplots(figsize=(12, 6))
        ax.plot(cycle_numbers, values, marker='o', linestyle='-')
        ax.set_xlabel('Cycle Number')
        ax.set_ylabel(metric_name)
        ax.set_title(f'{metric_name} across Cycles')
        ax.grid(True, alpha=0.5)
        plt.tight_layout()
        plt.show()
