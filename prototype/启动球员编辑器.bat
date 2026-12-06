@echo off
setlocal
cd /d "%~dp0"
title F GRADE Player Database
echo ============================================
echo   F GRADE Player Database
echo ============================================
echo.

set "PY="
if exist "D:\Miniconda3\python.exe" set "PY=D:\Miniconda3\python.exe"
if not defined PY (
  where python >nul 2>nul
  if not errorlevel 1 set "PY=python"
)
if not defined PY (
  where py >nul 2>nul
  if not errorlevel 1 set "PY=py -3"
)
if not defined PY (
  echo ERROR: Python was not found.
  echo Install Python 3 and tick "Add python.exe to PATH".
  echo.
  pause
  exit /b 1
)

echo Using Python: %PY%
echo Starting server... a browser window should open.
echo Keep this window open while editing. Close it to stop the server.
echo.
"%PY%" -u "%~dp0server.py"
set "RC=%ERRORLEVEL%"
echo.
echo Server stopped. Exit code: %RC%
if not "%RC%"=="0" (
  echo If it failed, read the message above.
)
echo.
pause
