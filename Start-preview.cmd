@echo off
cd /d "%~dp0"
set "runtime="
for /f "delims=" %%i in ('where node.exe 2^>nul') do if not defined runtime set "runtime=%%i"
if not defined runtime for /f "delims=" %%i in ('powershell -NoProfile -Command "Get-AppxPackage *CodexPrimaryRuntime* | ForEach-Object { Join-Path $_.InstallLocation 'dependencies\node\bin\node.exe' }"') do if exist "%%i" set "runtime=%%i"
if not defined runtime (
 echo Install Node.js 24 or later from nodejs.org to run the preview.
 pause
 exit /b 1
)
echo Keep this window open while shopping. Press Ctrl+C to stop.
start "" /b "%runtime%" preview.mjs
timeout /t 3 /nobreak >nul
start "" http://127.0.0.1:4173/
pause
