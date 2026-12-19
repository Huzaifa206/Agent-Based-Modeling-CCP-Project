@echo off
setlocal
cd /d "%~dp0"

if not exist "node_modules" (
  echo [GEOSIM] Installing dependencies...
  call npm.cmd install
  if errorlevel 1 (
    echo [GEOSIM] Dependency installation failed.
    pause
    exit /b 1
  )
)

if not exist "public\atlas.png" (
  echo [GEOSIM] Building sprite atlas...
  call npm.cmd run build:atlas
)

echo [GEOSIM] Starting GEOSIM dev server at http://localhost:5173 ...
call npm.cmd run dev -- --open
if errorlevel 1 pause
