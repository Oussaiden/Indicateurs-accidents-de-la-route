@echo off
rem ATTENTION : regenere les donnees FICTIVES et REMPLACE les fichiers JSON du site (les donnees reelles sont dans Reconstruire-donnees-officielles.bat).
cd /d "%~dp0"
python -m pip install -r requirements.txt
if errorlevel 1 goto erreur
python construction\generer_fictif.py
if errorlevel 1 goto erreur
python construction\construire.py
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
