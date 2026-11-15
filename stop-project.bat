@echo off
setlocal EnableExtensions

echo ============================================
echo   Ajara Nisarga Resort - Stop Dev Servers
echo ============================================
echo.

REM Determine project root (directory of this script)
set "ROOT=%~dp0"
cd /d "%ROOT%"

set "BACKEND_PORT=5000"
if exist "backend\.env" (
  for /f "usebackq tokens=1,* delims==" %%a in ("backend\.env") do (
    if /I "%%a"=="PORT" set "BACKEND_PORT=%%b"
  )
)
set "FRONTEND_PORT=5173"

echo Stopping processes listening on ports %BACKEND_PORT% (backend) and %FRONTEND_PORT% (frontend)...
echo.

set "FOUND="
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":%BACKEND_PORT% .*LISTENING"') do (
  echo   Stopping backend PID %%p on port %BACKEND_PORT%...
  taskkill /PID %%p /T /F >nul 2>&1
  set "FOUND=1"
)
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":%FRONTEND_PORT% .*LISTENING"') do (
  echo   Stopping frontend PID %%p on port %FRONTEND_PORT%...
  taskkill /PID %%p /T /F >nul 2>&1
  set "FOUND=1"
)

if not defined FOUND (
  echo No listening dev server processes found on ports %BACKEND_PORT% or %FRONTEND_PORT%.
) else (
  echo Done. Dev servers stopped.
)

echo.
pause
endlocal
