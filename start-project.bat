@echo off
setlocal EnableExtensions EnableDelayedExpansion

echo ============================================
echo   Ajara Nisarga Resort - Local Dev Startup
echo ============================================
echo.

REM Determine project root (directory of this script)
set "ROOT=%~dp0"
cd /d "%ROOT%"

echo [1/6] Checking Node.js and npm...
where node >nul 2>&1
if errorlevel 1 (
  echo ERROR: Node.js is not installed or not in PATH.
  echo Please install Node.js LTS from https://nodejs.org/ and try again.
  pause
  exit /b 1
)
where npm >nul 2>&1
if errorlevel 1 (
  echo ERROR: npm is not installed or not in PATH.
  pause
  exit /b 1
)
for /f "delims=" %%v in ('node -v') do set NODE_VER=%%v
for /f "delims=" %%v in ('npm -v') do set NPM_VER=%%v
echo       Node: %NODE_VER%  npm: %NPM_VER%

if not exist "backend\package.json" (
  echo ERROR: backend\package.json not found. Are you in the project root?
  pause
  exit /b 1
)
if not exist "frontend\package.json" (
  echo ERROR: frontend\package.json not found. Are you in the project root?
  pause
  exit /b 1
)

echo.
echo [2/6] Checking dependencies...
if not exist "backend\node_modules" (
  echo       Backend dependencies missing. Installing...
  pushd backend
  call npm install
  if errorlevel 1 (
    echo ERROR: Failed to install backend dependencies.
    popd
    pause
    exit /b 1
  )
  popd
) else (
  echo       Backend dependencies: OK
)

if not exist "frontend\node_modules" (
  echo       Frontend dependencies missing. Installing...
  pushd frontend
  call npm install
  if errorlevel 1 (
    echo ERROR: Failed to install frontend dependencies.
    popd
    pause
    exit /b 1
  )
  popd
) else (
  echo       Frontend dependencies: OK
)

echo.
echo [3/6] Detecting ports (defaults: backend 5000, frontend 5173)...
set "BACKEND_PORT=5000"
if exist "backend\.env" (
  for /f "usebackq tokens=1,* delims==" %%a in ("backend\.env") do (
    if /I "%%a"=="PORT" set "BACKEND_PORT=%%b"
  )
)
set "FRONTEND_PORT=5173"

echo       Backend:  http://localhost:%BACKEND_PORT%
echo       Frontend: http://localhost:%FRONTEND_PORT%

echo.
echo [4/6] Checking for existing server instances...
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":%BACKEND_PORT% .*LISTENING"') do (
  echo       WARNING: Port %BACKEND_PORT% is already in use (PID %%p). Backend may already be running.
  set "BACKEND_ALREADY=1"
)
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":%FRONTEND_PORT% .*LISTENING"') do (
  echo       WARNING: Port %FRONTEND_PORT% is already in use (PID %%p). Frontend may already be running.
  set "FRONTEND_ALREADY=1"
)

echo.
echo [5/6] Starting development servers in separate windows...
if not defined BACKEND_ALREADY (
  start "Ajara Nisarga - Backend" cmd /k "cd /d "%ROOT%backend" && echo Starting backend... && npm run dev"
) else (
  echo       Skipping backend start (port already in use).
)

echo       Waiting for backend to initialize...
timeout /t 4 /nobreak >nul

if not defined FRONTEND_ALREADY (
  start "Ajara Nisarga - Frontend" cmd /k "cd /d "%ROOT%frontend" && echo Starting frontend... && npm run dev"
) else (
  echo       Skipping frontend start (port already in use).
)

echo.
echo [6/6] Opening frontend in default browser...
timeout /t 2 /nobreak >nul
start "" "http://localhost:%FRONTEND_PORT%"

echo.
echo Startup complete. Backend and frontend are running in separate windows.
echo Close those windows or run stop-project.bat to stop the servers.
echo.
pause
endlocal
