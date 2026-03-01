@echo off
echo.
echo === Setting up auto-start with Windows ===
echo.

REM Create a VBS launcher so there's no console window
set "SCRIPT_DIR=%~dp0"
set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "VBS_FILE=%STARTUP%\claude-usage-tray.vbs"

echo Creating startup shortcut...

(
echo Set WshShell = CreateObject("WScript.Shell"^)
echo WshShell.Run "pythonw ""%SCRIPT_DIR%claude_usage_tray.py""", 0, False
) > "%VBS_FILE%"

if exist "%VBS_FILE%" (
    echo.
    echo Done! Claude Usage Monitor will start automatically when you log in.
    echo.
    echo Shortcut created at:
    echo   %VBS_FILE%
    echo.
    echo To remove auto-start, delete that file or run:
    echo   del "%VBS_FILE%"
) else (
    echo ERROR: Could not create startup shortcut.
)

echo.
pause
