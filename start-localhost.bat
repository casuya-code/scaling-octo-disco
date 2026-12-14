@echo off
title RatioStudio Local Server (accounts + video library)
cd /d "%~dp0"

set PORT=900
echo Starting RatioStudio at http://localhost:%PORT%/index.html ...
start "" "http://localhost:%PORT%/index.html"

where py >nul 2>nul
if %errorlevel%==0 (
    py server.py %PORT%
    goto :eof
)

where python >nul 2>nul
if %errorlevel%==0 (
    python server.py %PORT%
    goto :eof
)

where python3 >nul 2>nul
if %errorlevel%==0 (
    python3 server.py %PORT%
    goto :eof
)

echo.
echo [ERROR] Python was not found. Install Python from https://www.python.org/downloads/
pause
