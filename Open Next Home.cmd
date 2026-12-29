@echo off
rem Gets today's figures, then opens the app. Keep the small "python" window open while you use it.
cd /d "%~dp0"
node update.mjs
start "Next Home" /min python -m http.server 4173 --bind 127.0.0.1
timeout /t 2 >nul
start "" http://localhost:4173
