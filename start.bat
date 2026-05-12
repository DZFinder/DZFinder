@echo off
Title AgentiX Application
echo Starting AgentiX Services...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Set-Location -Path 'D:\Codes\Core-ML\Structured\agentiX'; pnpm run dev"
pause