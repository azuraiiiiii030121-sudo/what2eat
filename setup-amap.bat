@echo off
setlocal
cd /d "%~dp0"

echo ======================================
echo   AI Food Map - AMap Key Setup
echo ======================================
echo.
set /p WEB_SERVICE_KEY=Paste your AMap Web Service Key: 
set /p WEB_JS_KEY=Paste your AMap Web JS API Key: 
set /p SECURITY_CODE=Paste your AMap Web JS API security code: 

echo AMAP_WEB_SERVICE_KEY=%WEB_SERVICE_KEY%> .env.local
echo NEXT_PUBLIC_AMAP_JS_KEY=%WEB_JS_KEY%>> .env.local
echo NEXT_PUBLIC_AMAP_SECURITY_CODE=%SECURITY_CODE%>> .env.local

echo.
echo .env.local created successfully.
echo Do NOT share this file or commit it to Git.
pause
