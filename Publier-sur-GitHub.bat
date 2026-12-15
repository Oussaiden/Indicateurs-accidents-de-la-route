@echo off
rem Envoie le projet sur GitHub (a refaire apres chaque mise a jour des donnees).
rem Premiere fois : dans la fenetre GitHub qui s'ouvre, cliquer sur "Sign in with your browser".
cd /d "%~dp0"
git add -A
git commit -m "Mise a jour du site" >nul 2>&1
git -c credential.helper=manager push -u origin main
echo.
echo Termine. Si aucune erreur n'est affichee ci-dessus, le site se met a jour dans 1 a 2 minutes.
pause
