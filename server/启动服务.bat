@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title F GRADE 网页版服务
echo ==========================================
echo   F GRADE 网页版
echo ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 没找到 Node.js
  echo 请先安装 Node.js 18 或更高版本： https://nodejs.org
  echo.
  pause
  exit /b 1
)

for /f "delims=" %%v in ('node -v') do set "NODEVER=%%v"
echo Node 版本: %NODEVER%
echo 正在启动服务...
echo.
echo   本机访问: http://localhost:8080
echo   局域网  : http://本机IP:8080
echo.
echo 关闭这个窗口即停止服务。
echo ==========================================
echo.

node server.js
set "RC=%ERRORLEVEL%"
echo.
echo 服务已停止 (exit %RC%)
pause
