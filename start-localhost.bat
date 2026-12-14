@echo off
title RatioStudio Localhost Server
cd /d "%~dp0"

set PORT=8000
echo Starting RatioStudio at http://localhost:%PORT% ...
start "" "http://localhost:%PORT%"

where py >nul 2>nul
if %errorlevel%==0 (
    py -m http.server %PORT%
    goto :eof
)

where python >nul 2>nul
if %errorlevel%==0 (
    python -m http.server %PORT%
    goto :eof
)

where python3 >nul 2>nul
if %errorlevel%==0 (
    python3 -m http.server %PORT%
    goto :eof
)

where npx >nul 2>nul
if %errorlevel%==0 (
    npx --yes serve -l %PORT% .
    goto :eof
)

echo.
echo [ERROR] Neither Python nor Node.js (npx) was found on this system.
echo Please install Python from https://www.python.org/downloads/ and try again.
pause