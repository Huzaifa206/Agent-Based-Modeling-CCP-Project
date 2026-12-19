@echo off
setlocal
cd /d "%~dp0"

echo [GEOSIM] Typecheck + Production Build...
call npm.cmd run build
if errorlevel 1 goto :fail

echo [GEOSIM] Running Vitest simulation and atlas suite...
call npm.cmd test
if errorlevel 1 goto :fail

echo [GEOSIM] Running Playwright browser smoke tests...
call npm.cmd run test:browser
if errorlevel 1 goto :fail

echo [GEOSIM] All checks passed.
if /I not "%~1"=="--no-pause" pause
exit /b 0

:fail
echo [GEOSIM] Verification failed.
if /I not "%~1"=="--no-pause" pause
exit /b 1
