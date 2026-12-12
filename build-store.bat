@echo off
cd /d "%~dp0"
if not exist node_modules call npm install
findstr /c:"REPLACE_WITH" package.json >nul && (
  echo Fill in the three Store values in package.json first ^(see STORE.md^).
  pause
  exit /b 1
)
call npm run dist:store
echo.
echo Done. Upload the .appx file in the dist folder to Partner Center.
explorer dist
pause
