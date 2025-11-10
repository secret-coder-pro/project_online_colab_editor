#!/bin/bash

echo "Starting Real-time Code Editor..."
echo ""
echo "Starting server on port 3001..."
gnome-terminal -- bash -c "npm start; exec bash" &
sleep 3
echo ""
echo "Starting client on port 3000..."
gnome-terminal -- bash -c "cd client && npm start; exec bash" &
echo ""
echo "Both server and client are starting..."
echo "Server: http://localhost:3001"
echo "Client: http://localhost:3000"
echo ""
echo "Open multiple browser tabs to test collaboration!"









