@echo off
echo Starting Real-time Code Editor...
echo.
echo Starting server on port 3001...
start "Server" cmd /k "npm start"
timeout /t 3 /nobreak >nul
echo.
echo Starting client on port 3000...
start "Client" cmd /k "cd client && npm start"
echo.
echo Both server and client are starting...
echo Server: http://localhost:3001
echo Client: http://localhost:3000
echo.
echo Open multiple browser tabs to test collaboration!
pause









