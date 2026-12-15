@echo off
rem Reconstruit les fichiers JSON du site a partir des donnees OFFICIELLES (donnees\officiel).
cd /d "%~dp0"
python -m pip install -r requirements.txt
if errorlevel 1 goto erreur
python construction\construire.py --source officiel
if errorlevel 1 goto erreur
echo.
echo Termine. Lancez ensuite Lancer-le-site.bat
pause
exit /b 0
:erreur
echo.
echo Une etape a echoue, voir le message ci-dessus.
pause
exit /b 1
