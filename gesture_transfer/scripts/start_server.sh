#!/bin/bash

echo "========================================"
echo "  Gesture Transfer Server"
echo "========================================"
echo

cd "$(dirname "$0")/.."

echo "Checking Python installation..."
if ! command -v python3 &> /dev/null; then
    echo "ERROR: Python 3 is not installed"
    echo "Please install Python 3.8+"
    exit 1
fi

echo
echo "Installing dependencies..."
pip3 install -r backend/requirements.txt

echo
echo "Starting server..."
echo
echo "========================================"
echo "  Access the app at:"
echo "  - Laptop: http://localhost:8000"
echo "  - Phone:  Use the Network URL shown below"
echo "========================================"
echo

python3 -m uvicorn backend.main:app --host 0.0.0.0 --port 8000
