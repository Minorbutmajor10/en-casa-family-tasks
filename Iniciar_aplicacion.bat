@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0aplicacion.ps1" Iniciar
if errorlevel 1 (
  pause
  exit /b 1
)
powershell.exe -NoProfile -Command "Start-Sleep -Seconds 3"
exit /b 0
