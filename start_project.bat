@echo off
cd /d "%~dp0"

start "My-ChatGPT Backend" cmd /k "call .venv\Scripts\activate && cd backend && uvicorn main:app --reload"

timeout /t 2 /nobreak >nul

start chrome "file:///%~dp0frontend/index.html"