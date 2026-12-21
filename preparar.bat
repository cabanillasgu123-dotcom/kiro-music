@echo off
cd /d "%~dp0"
echo ==============================================
echo   Kiro Music - preparando la app de Android
echo ==============================================
echo.
call npm install
if errorlevel 1 goto error
node tools\preparar.js
if errorlevel 1 goto error
echo.
echo ==============================================
echo   LISTO. Ahora abre la carpeta "android" con Android Studio.
echo ==============================================
pause
exit /b 0
:error
echo.
echo Algo fallo. Copia el mensaje de arriba y mandamelo.
pause
exit /b 1
