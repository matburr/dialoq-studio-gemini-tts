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
  rem vite 8 lists esbuild ^0.27 or ^0.28 as an optional peer while package.json pins ^0.25, so npm needs --legacy-peer-deps.
  call npm install --legacy-peer-deps
  if errorlevel 1 (
    echo npm install failed.
    rmdir /s /q node_modules >nul 2>nul
    pause
    exit /b 1
  )
)

start "" /b cmd /c "timeout /t 5 /nobreak >nul & start http://localhost:3000"

echo Dialoq Studio: http://localhost:3000  (Ctrl+C to stop)
call npm run dev -- --host=localhost

pause
