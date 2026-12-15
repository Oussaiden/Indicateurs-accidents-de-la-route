@echo off
rem Demarre un petit serveur local pour le site et ouvre le navigateur.
rem Fermer cette fenetre arrete le serveur.
cd /d "%~dp0site"
if not exist data\meta.json (
  echo Les donnees ne sont pas encore generees. Lancez d'abord Regenerer-les-donnees.bat
  pause
  exit /b 1
)
echo Site : http://127.0.0.1:8080  (Ctrl+C ou fermer la fenetre pour arreter)
start "" http://127.0.0.1:8080
python -m http.server 8080 --bind 127.0.0.1
