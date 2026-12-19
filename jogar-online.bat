@echo off
chcp 65001 > nul
title Santuario de Enfo - Servidor Online (2-8 Jogadores)
cd /d "%~dp0"
echo Iniciando servidor multiplayer de Santuario de Enfo...
echo.
node server/server.js
pause
