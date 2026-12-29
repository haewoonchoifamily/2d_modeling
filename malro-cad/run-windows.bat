@echo off
rem Malro CAD - local launcher for Windows (double-click to run)
setlocal
cd /d "%~dp0"
set WRANGLER_SEND_METRICS=false

where node >nul 2>nul
if errorlevel 1 (
  echo [!] Node.js is not installed.
  echo     Install the LTS version from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing packages for the first run. This takes a minute...
  call npm install --no-fund --no-audit
  if errorlevel 1 (
    echo [!] npm install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

if exist .dev.vars goto start
echo.
echo Optional: enter a default Anthropic API key (starts with sk-ant-).
echo Press Enter to skip and log in with your own key in the browser instead.
set "KEY="
set /p "KEY=API key (Enter to skip): "
if "%KEY%"=="" (
  type nul > .dev.vars
) else (
  > .dev.vars echo ANTHROPIC_API_KEY=%KEY%
)

:start
echo.
echo Starting Malro CAD at http://localhost:8787
echo Close this window to stop.
start "" cmd /c "timeout /t 8 >nul & start http://localhost:8787"
call npx wrangler dev --local --port 8787
pause
