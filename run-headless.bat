@echo off
setlocal
cd /d "%~dp0"

set "SCENARIO=%~1"
set "TICKS=%~2"
set "EXTRA=%~3"

if "%SCENARIO%"=="" set "SCENARIO=scenarios\hormuz_closure.json"
if "%TICKS%"=="" set "TICKS=20"

echo [GEOSIM] Running headless scenario: %SCENARIO% (%TICKS% ticks)...
call npm.cmd run sim:run -- %SCENARIO% %TICKS% %EXTRA%
set "ERR=%errorlevel%"

if "%~1"=="" pause
exit /b %ERR%
