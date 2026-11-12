@echo off
rem Abre MORDISQUITO STUDIO: arranca el servidor local y abre la aplicación en el navegador.
rem Deja esta ventana abierta mientras uses la aplicación; ciérrala para terminar.
cd /d "%~dp0"
title MORDISQUITO STUDIO
echo.
echo  MORDISQUITO STUDIO
echo  Abriendo http://localhost:4300/launcher/
echo  (deja esta ventana abierta mientras trabajas; ciérrala al terminar)
echo.
start "" "http://localhost:4300/launcher/"
node launcher\serve.js
echo.
echo  El servidor se ha parado. Si ves un error de "EADDRINUSE", ya hay otra ventana abierta:
echo  usa esa o ciérrala y vuelve a probar.
pause
