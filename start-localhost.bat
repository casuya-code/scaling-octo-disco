@echo off
title RatioStudio Local Server (accounts + video library)
cd /d "%~dp0"

set PORT=900
echo Starting RatioStudio local server on http://localhost:%PORT%/index.html ...
echo.

where py >nul 2>nul
if %errorlevel%==0 (
    start "RatioStudio Server" cmd /k "py server.py %PORT%"
    goto :openbrowser
)

where python >nul 2>nul
if %errorlevel%==0 (
    start "RatioStudio Server" cmd /k "python server.py %PORT%"
    goto :openbrowser
)

where python3 >nul 2>nul
if %errorlevel%==0 (
    start "RatioStudio Server" cmd /k "python3 server.py %PORT%"
    goto :openbrowser
)

echo [ERROR] Python was not found. Install Python from https://www.python.org/downloads/
pause
exit /b

:openbrowser
rem Give the server a moment to bind before opening the browser
timeout /t 2 /nobreak >nul
start "" "http://localhost:%PORT%/index.html"
echo Browser opened. Keep the "RatioStudio Server" window running.
