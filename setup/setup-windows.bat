@echo off
setlocal enabledelayedexpansion
title Configurar Projetos GitHub

echo.
echo ============================================
echo  Configurar Projetos GitHub
echo ============================================
echo.
echo Este assistente configura o site na sua copia.
echo Ele vai pedir seu username, atualizar js\config.js,
echo fazer commit, enviar para o GitHub e tentar ativar Pages.
echo.

where git >nul 2>nul
if errorlevel 1 (
  echo Git nao foi encontrado.
  echo Instale em: https://git-scm.com/downloads
  echo Depois feche esta janela, abra de novo e rode este arquivo novamente.
  pause
  exit /b 1
)

where gh >nul 2>nul
if errorlevel 1 (
  echo GitHub CLI ^(gh^) nao foi encontrado.
  echo.
  echo Tutorial rapido:
  echo 1. Instale: https://cli.github.com/
  echo 2. Abra o Prompt de Comando nesta pasta.
  echo 3. Rode: gh auth login
  echo 4. Escolha GitHub.com, HTTPS e autentique pelo navegador.
  echo 5. Rode este arquivo novamente.
  pause
  exit /b 1
)

gh auth status >nul 2>nul
if errorlevel 1 (
  echo GitHub CLI instalado, mas ainda nao autenticado.
  echo.
  echo Tutorial rapido:
  echo 1. Rode: gh auth login
  echo 2. Escolha GitHub.com
  echo 3. Escolha HTTPS
  echo 4. Autentique pelo navegador
  echo 5. Rode este arquivo novamente.
  pause
  exit /b 1
)

echo GitHub CLI instalado e autenticado.
echo.
set /p "GITHUB_USERNAME=Digite seu username do GitHub: "
set /p "REPO_NAME_INPUT=Nome do repositorio no GitHub (Enter para projetos-github-pages): "
set /p "PROFILE_IMAGE_INPUT=URL da foto ou caminho de arquivo local (opcional, Enter para pular): "

if "%GITHUB_USERNAME%"=="" (
  echo Username vazio. Tente novamente.
  pause
  exit /b 1
)

if "%REPO_NAME_INPUT%"=="" set "REPO_NAME_INPUT=projetos-github-pages"
for /f "usebackq delims=" %%r in (`powershell -NoProfile -Command "$repo=$env:REPO_NAME_INPUT.Trim().ToLowerInvariant() -replace '[^a-z0-9._-]+','-'; $repo=$repo.Trim('-'); if (-not $repo) { 'projetos-github-pages' } else { $repo }"`) do set "REPO_NAME_INPUT=%%r"

if not exist "js\config.js" (
  echo Nao encontrei js\config.js.
  echo Rode este arquivo na raiz do projeto clonado da sua copia.
  pause
  exit /b 1
)

git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 (
  gh repo view "%GITHUB_USERNAME%/%REPO_NAME_INPUT%" >nul 2>nul
  if not errorlevel 1 (
    set "SOURCE_DIR=%CD%"
    set "TARGET_DIR=..\%REPO_NAME_INPUT%-configurado"
    if exist "!TARGET_DIR!" set "TARGET_DIR=..\%REPO_NAME_INPUT%-configurado-%RANDOM%"

    git clone "https://github.com/%GITHUB_USERNAME%/%REPO_NAME_INPUT%.git" "!TARGET_DIR!"
    if errorlevel 1 (
      echo Nao foi possivel clonar %GITHUB_USERNAME%/%REPO_NAME_INPUT%.
      pause
      exit /b 1
    )

    robocopy "!SOURCE_DIR!" "!TARGET_DIR!" /E /XD .git >nul
    if errorlevel 8 (
      echo Nao foi possivel copiar os arquivos para o repositorio clonado.
      pause
      exit /b 1
    )

    cd /d "!TARGET_DIR!"
    echo Repositorio existente clonado e atualizado em: !CD!
  )
)

git rev-parse --is-inside-work-tree >nul 2>nul
if not errorlevel 1 (
  git rev-parse --abbrev-ref --symbolic-full-name "@{u}" >nul 2>nul
  if errorlevel 1 (
    for /f "tokens=*" %%u in ('git remote get-url origin 2^>nul') do set ORIGIN_URL=%%u
    if not "!ORIGIN_URL!"=="" (
      git ls-remote --exit-code origin refs/heads/main >nul 2>nul
      if not errorlevel 1 (
        set "SOURCE_DIR=%CD%"
        set "TARGET_DIR=..\%REPO_NAME_INPUT%-configurado"
        if exist "!TARGET_DIR!" set "TARGET_DIR=..\%REPO_NAME_INPUT%-configurado-%RANDOM%"

        git clone "!ORIGIN_URL!" "!TARGET_DIR!"
        if errorlevel 1 (
          echo Nao foi possivel clonar o repositorio remoto existente.
          pause
          exit /b 1
        )

        robocopy "!SOURCE_DIR!" "!TARGET_DIR!" /E /XD .git >nul
        if errorlevel 8 (
          echo Nao foi possivel copiar os arquivos para o repositorio clonado.
          pause
          exit /b 1
        )

        cd /d "!TARGET_DIR!"
        echo Repositorio remoto existente usado como base em: !CD!
      )
    )
  )
)

git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 (
  git init -b main >nul 2>nul
  if errorlevel 1 (
    git init >nul 2>nul
    git checkout -B main >nul 2>nul
  )
  echo Repositorio Git iniciado nesta pasta.
)

for /f "tokens=*" %%b in ('git branch --show-current 2^>nul') do set BRANCH=%%b
if "%BRANCH%"=="" (
  git checkout -B main >nul 2>nul
  set BRANCH=main
)

git remote get-url origin >nul 2>nul
if errorlevel 1 (
  gh repo view "%GITHUB_USERNAME%/%REPO_NAME_INPUT%" >nul 2>nul
  if errorlevel 1 (
    gh repo create "%REPO_NAME_INPUT%" --public --source=. --remote=origin
    if errorlevel 1 (
      echo.
      echo Nao foi possivel criar o repositorio %REPO_NAME_INPUT%.
      echo Tente outro nome ou crie/clone sua copia pelo GitHub.
      pause
      exit /b 1
    )
    echo Repositorio criado no GitHub: %GITHUB_USERNAME%/%REPO_NAME_INPUT%
  ) else (
    git remote add origin "https://github.com/%GITHUB_USERNAME%/%REPO_NAME_INPUT%.git"
    echo Remote origin conectado ao repositorio existente: %GITHUB_USERNAME%/%REPO_NAME_INPUT%
  )
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "$path='js/config.js'; $q=[char]34; $username=$env:GITHUB_USERNAME; $imageInput=$env:PROFILE_IMAGE_INPUT; $imageUrl=''; if ($imageInput) { if ($imageInput -match '^https?://') { $imageUrl=$imageInput } elseif (Test-Path -LiteralPath $imageInput -PathType Leaf) { New-Item -ItemType Directory -Force -Path 'assets/profile' | Out-Null; $ext=[IO.Path]::GetExtension($imageInput).TrimStart('.').ToLowerInvariant(); if ($ext -notin @('jpg','jpeg','png','webp','gif')) { $ext='png' }; $target='assets/profile/profile.' + $ext; Copy-Item -LiteralPath $imageInput -Destination $target -Force; $imageUrl=$target } else { Write-Host 'Foto nao encontrada. Vou continuar sem foto.' } }; $content=Get-Content $path -Raw; $content=$content -replace ('githubUsername:\s*' + $q + '[^' + $q + ']+' + $q), ('githubUsername: ' + $q + $username + $q); $content=$content -replace ('siteTitle:\s*' + $q + '[^' + $q + ']+' + $q), ('siteTitle: ' + $q + 'Projetos GitHub de ' + $username + $q); $content=$content -replace ('profileImageUrl:\s*' + $q + '[^' + $q + ']*' + $q), ('profileImageUrl: ' + $q + $imageUrl + $q); Set-Content -Path $path -Value $content -Encoding UTF8"
if errorlevel 1 (
  echo Nao foi possivel atualizar js\config.js.
  pause
  exit /b 1
)

git status --short
git add .
git commit -m "Configure projects site for %GITHUB_USERNAME%"
if errorlevel 1 (
  echo.
  echo Nenhuma mudanca nova para commitar ou houve um erro no commit.
)

git push
if errorlevel 1 (
  git push -u origin "%BRANCH%"
  if errorlevel 1 (
    echo.
    echo Nao foi possivel fazer push.
    echo Confirme se voce tem permissao de escrita no repositorio.
    pause
    exit /b 1
  )
)

for /f "tokens=*" %%r in ('gh repo view --json nameWithOwner --jq ".nameWithOwner"') do set REPO=%%r
for /f "tokens=1,2 delims=/" %%a in ("%REPO%") do set REPO_NAME=%%b
if not "%REPO%"=="" (
  gh api repos/%REPO%/pages >nul 2>nul
  if errorlevel 1 (
    gh api --method POST repos/%REPO%/pages -F "source[branch]=main" -F "source[path]=/" >nul 2>nul
  )
  echo.
  echo Pronto. Seu site ficara disponivel em:
  echo https://%GITHUB_USERNAME%.github.io/!REPO_NAME!/
)

echo.
echo Configuracao finalizada.
pause
