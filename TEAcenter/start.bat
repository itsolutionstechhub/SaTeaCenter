@echo off
title Tea Center POS and GRN System
echo ========================================================
echo       TEA CENTER POS & GRN MANAGEMENT SYSTEM
echo ========================================================
echo Starting local web server...
start http://localhost:3000
node server.js
pause
