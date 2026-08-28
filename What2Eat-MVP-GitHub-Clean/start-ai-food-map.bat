@echo off
setlocal
cd /d "%~dp0"

echo ======================================
echo   AI Food Map - Start Local Website
echo ======================================
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed.
  echo Please install Node.js 18.17 or newer first.
  echo https://nodejs.org/
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing project dependencies. This may take a few minutes...
  call npm install
  if errorlevel 1 (
    echo.
    echo npm install failed. Please send me the error message.
    pause
    exit /b 1
  )
)

if not exist .env.local (
  echo.
  echo .env.local is missing. Please double-click setup-amap.bat first.
  pause
  exit /b 1
)

echo.
echo Starting AI Food Map...
echo When ready, open http://localhost:3000
call npm run dev
pause
