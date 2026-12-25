@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22 or later is required: https://nodejs.org
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

start "" /b cmd /c "timeout /t 5 /nobreak >nul & start http://localhost:3000"

echo Dialoq Studio: http://localhost:3000  (Ctrl+C to stop)
call npm run dev -- --host=localhost

pause
