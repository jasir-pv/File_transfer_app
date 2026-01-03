@echo off
echo ========================================
echo   Gesture Transfer Server
echo ========================================
echo.

cd /d "%~dp0.."

echo Checking Python installation...
python --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python is not installed or not in PATH
    echo Please install Python 3.8+ from https://python.org
    pause
    exit /b 1
)

echo.
echo Installing dependencies...
pip install -r backend/requirements.txt

echo.
echo Starting server...
echo.
echo ========================================
echo   Access the app at:
echo   - Laptop: http://localhost:8000
echo   - Phone:  Use the Network URL shown below
echo ========================================
echo.

python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000

pause
