@echo off
echo ========================================
echo   Gesture Transfer Server (HTTPS)
echo ========================================
echo.
echo HTTPS is required for camera access on mobile browsers!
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
pip install cryptography

echo.
echo Generating SSL certificates...
python scripts/generate_ssl.py

if not exist "ssl\cert.pem" (
    echo ERROR: SSL certificates not found!
    echo Please run: python scripts/generate_ssl.py
    pause
    exit /b 1
)

echo.
echo ========================================
echo   Starting HTTPS Server...
echo ========================================
echo.
echo   IMPORTANT: When you open the URL on your phone,
echo   you will see a security warning. This is normal
echo   for self-signed certificates.
echo.
echo   On the warning page:
echo   - Chrome: Tap "Advanced" then "Proceed to site"
echo   - Safari: Tap "Show Details" then "visit this website"
echo   - Firefox: Tap "Advanced" then "Accept the Risk"
echo.
echo ========================================
echo.

python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --ssl-keyfile ssl/key.pem --ssl-certfile ssl/cert.pem

pause
