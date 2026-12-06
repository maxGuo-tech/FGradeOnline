@echo off
chcp 65001 >nul
echo ========================================
echo   F GRADE - 重新部署到 Cloudflare Pages
echo ========================================
cd /d "%~dp0_cf"
call npx wrangler pages deploy "%~dp0FGradeOffline" --project-name=fgrade --commit-dirty=true
echo.
echo 部署完成！网址： https://fgrade.pages.dev
pause