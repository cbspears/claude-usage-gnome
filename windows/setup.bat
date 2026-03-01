@echo off
echo.
echo === Claude Code Usage Monitor - Setup ===
echo.

REM Check for Python
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Python is not installed.
    echo.
    echo Please install Python from https://www.python.org/downloads/
    echo IMPORTANT: Check "Add Python to PATH" during installation.
    echo.
    pause
    exit /b 1
)

echo [1/2] Installing dependencies...
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo.
    echo ERROR: Failed to install dependencies.
    pause
    exit /b 1
)

echo.
echo [2/2] Checking Claude Code credentials...
if exist "%USERPROFILE%\.claude\.credentials.json" (
    echo Found credentials. You're all set!
) else (
    echo WARNING: Claude Code credentials not found.
    echo Make sure Claude Code is installed and you've logged in at least once.
)

echo.
echo === Setup complete! ===
echo.
echo To run:    python claude_usage_tray.py
echo To run silently (no console window):
echo            pythonw claude_usage_tray.py
echo.
echo To auto-start with Windows, run:    setup_autostart.bat
echo.
pause
