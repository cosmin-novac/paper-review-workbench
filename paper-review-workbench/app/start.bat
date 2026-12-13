@echo off
cd /d "%~dp0"
echo Starting Paper Review Workbench...
start "" http://localhost:3456
node server.js
pause
