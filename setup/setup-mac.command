#!/usr/bin/env bash
set -u

cd "$(dirname "$0")/.."

clear
echo ""
echo "============================================"
echo " Configurar Projetos GitHub"
echo "============================================"
echo ""
echo "Este assistente configura o site na sua copia."
echo "Ele vai pedir seu username, atualizar js/config.js,"
echo "fazer commit, enviar para o GitHub e tentar ativar Pages."
echo ""

if ! command -v git >/dev/null 2>&1; then
  echo "Git nao foi encontrado."
  echo "Instale em: https://git-scm.com/downloads"
  echo "Depois abra este arquivo novamente."
  read -r -p "Pressione Enter para sair..."
  exit 1
fi

if ! command -v gh >/dev/null 2>&1; then
  echo "GitHub CLI (gh) nao foi encontrado."
  echo ""
  echo "Tutorial rapido:"
  echo "1. Instale: https://cli.github.com/"
  echo "   Alternativa com Homebrew: brew install gh"
  echo "2. Abra o Terminal nesta pasta."
  echo "3. Rode: gh auth login"
  echo "4. Escolha GitHub.com, HTTPS e autentique pelo navegador."
  echo "5. Abra este arquivo novamente."
  read -r -p "Pressione Enter para sair..."
  exit 1
fi

if ! gh auth status >/dev/null 2>&1; then
  echo "GitHub CLI instalado, mas ainda nao autenticado."
  echo ""
  echo "Tutorial rapido:"
  echo "1. Rode: gh auth login"
  echo "2. Escolha GitHub.com"
  echo "3. Escolha HTTPS"
  echo "4. Autentique pelo navegador"
  echo "5. Abra este arquivo novamente."
  read -r -p "Pressione Enter para sair..."
  exit 1
fi

echo "GitHub CLI instalado e autenticado."
echo ""
read -r -p "Digite seu username do GitHub: " GITHUB_USERNAME
read -r -p "Nome do repositorio no GitHub (Enter para projetos-github-pages): " REPO_NAME_INPUT
read -r -p "URL da foto ou caminho de arquivo local (opcional, Enter para pular): " PROFILE_IMAGE_INPUT

if [ -z "$GITHUB_USERNAME" ]; then
  echo "Username vazio. Tente novamente."
  read -r -p "Pressione Enter para sair..."
  exit 1
fi

if [ -z "$REPO_NAME_INPUT" ]; then
  REPO_NAME_INPUT="projetos-github-pages"
fi

REPO_NAME_INPUT="$(printf '%s' "$REPO_NAME_INPUT" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9._-]+/-/g; s/^-+|-+$//g')"

if [ -z "$REPO_NAME_INPUT" ]; then
  REPO_NAME_INPUT="projetos-github-pages"
fi

if [ ! -f "js/config.js" ]; then
  echo "Nao encontrei js/config.js."
  echo "Rode este arquivo na raiz do projeto clonado da sua copia."
  read -r -p "Pressione Enter para sair..."
  exit 1
fi

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1 && gh repo view "$GITHUB_USERNAME/$REPO_NAME_INPUT" >/dev/null 2>&1; then
  SOURCE_DIR="$(pwd)"
  TARGET_DIR="../$REPO_NAME_INPUT-configurado"

  if [ -e "$TARGET_DIR" ]; then
    TARGET_DIR="../$REPO_NAME_INPUT-configurado-$(date +%s)"
  fi

  if ! git clone "https://github.com/$GITHUB_USERNAME/$REPO_NAME_INPUT.git" "$TARGET_DIR"; then
    echo "Nao foi possivel clonar $GITHUB_USERNAME/$REPO_NAME_INPUT."
    read -r -p "Pressione Enter para sair..."
    exit 1
  fi

  (cd "$SOURCE_DIR" && tar --exclude='.git' -cf - .) | (cd "$TARGET_DIR" && tar -xf -)
  cd "$TARGET_DIR"
  echo "Repositorio existente clonado e atualizado em: $(pwd)"
fi

if git rev-parse --is-inside-work-tree >/dev/null 2>&1 &&
  ! git rev-parse --abbrev-ref --symbolic-full-name '@{u}' >/dev/null 2>&1 &&
  ORIGIN_URL="$(git remote get-url origin 2>/dev/null)" &&
  git ls-remote --exit-code origin refs/heads/main >/dev/null 2>&1; then
  SOURCE_DIR="$(pwd)"
  TARGET_DIR="../$REPO_NAME_INPUT-configurado"

  if [ -e "$TARGET_DIR" ]; then
    TARGET_DIR="../$REPO_NAME_INPUT-configurado-$(date +%s)"
  fi

  if ! git clone "$ORIGIN_URL" "$TARGET_DIR"; then
    echo "Nao foi possivel clonar o repositorio remoto existente."
    read -r -p "Pressione Enter para sair..."
    exit 1
  fi

  (cd "$SOURCE_DIR" && tar --exclude='.git' -cf - .) | (cd "$TARGET_DIR" && tar -xf -)
  cd "$TARGET_DIR"
  echo "Repositorio remoto existente usado como base em: $(pwd)"
fi

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  if ! git init -b main >/dev/null 2>&1; then
    git init >/dev/null 2>&1
    git checkout -B main >/dev/null 2>&1
  fi
  echo "Repositorio Git iniciado nesta pasta."
fi

BRANCH="$(git branch --show-current 2>/dev/null || true)"
if [ -z "$BRANCH" ]; then
  git checkout -B main >/dev/null 2>&1
  BRANCH="main"
fi

if ! git remote get-url origin >/dev/null 2>&1; then
  if gh repo view "$GITHUB_USERNAME/$REPO_NAME_INPUT" >/dev/null 2>&1; then
    git remote add origin "https://github.com/$GITHUB_USERNAME/$REPO_NAME_INPUT.git"
    echo "Remote origin conectado ao repositorio existente: $GITHUB_USERNAME/$REPO_NAME_INPUT"
  else
    if ! gh repo create "$REPO_NAME_INPUT" --public --source=. --remote=origin; then
      echo ""
      echo "Nao foi possivel criar o repositorio $REPO_NAME_INPUT."
      echo "Tente outro nome ou crie/clone sua copia pelo GitHub."
      read -r -p "Pressione Enter para sair..."
      exit 1
    fi
    echo "Repositorio criado no GitHub: $GITHUB_USERNAME/$REPO_NAME_INPUT"
  fi
fi

export GITHUB_USERNAME
PROFILE_IMAGE_URL=""

if [ -n "$PROFILE_IMAGE_INPUT" ]; then
  case "$PROFILE_IMAGE_INPUT" in
    http://*|https://*)
      PROFILE_IMAGE_URL="$PROFILE_IMAGE_INPUT"
      ;;
    *)
      if [ -f "$PROFILE_IMAGE_INPUT" ]; then
        mkdir -p assets/profile
        FILE_NAME="$(basename "$PROFILE_IMAGE_INPUT")"
        EXTENSION="${FILE_NAME##*.}"
        EXTENSION="$(printf '%s' "$EXTENSION" | tr '[:upper:]' '[:lower:]')"

        case "$EXTENSION" in
          jpg|jpeg|png|webp|gif)
            ;;
          *)
            EXTENSION="png"
            ;;
        esac

        cp "$PROFILE_IMAGE_INPUT" "assets/profile/profile.$EXTENSION"
        PROFILE_IMAGE_URL="assets/profile/profile.$EXTENSION"
      else
        echo "Foto nao encontrada. Vou continuar sem foto."
      fi
      ;;
  esac
fi

export PROFILE_IMAGE_URL
perl -0pi -e 's/githubUsername:\s*"[^"]+"/githubUsername: "$ENV{GITHUB_USERNAME}"/' js/config.js
perl -0pi -e 's/siteTitle:\s*"[^"]+"/siteTitle: "Projetos GitHub de $ENV{GITHUB_USERNAME}"/' js/config.js
perl -0pi -e 's/profileImageUrl:\s*"[^"]*"/profileImageUrl: "$ENV{PROFILE_IMAGE_URL}"/' js/config.js

if [ $? -ne 0 ]; then
  echo "Nao foi possivel atualizar js/config.js."
  read -r -p "Pressione Enter para sair..."
  exit 1
fi

git status --short
git add .
if ! git commit -m "Configure projects site for $GITHUB_USERNAME"; then
  echo ""
  echo "Nenhuma mudanca nova para commitar ou houve um erro no commit."
fi

if ! git push; then
  git push -u origin "$BRANCH"
fi

if [ $? -ne 0 ]; then
  echo ""
  echo "Nao foi possivel fazer push."
  echo "Confirme se voce tem permissao de escrita no repositorio."
  read -r -p "Pressione Enter para sair..."
  exit 1
fi

REPO="$(gh repo view --json nameWithOwner --jq '.nameWithOwner' 2>/dev/null || true)"
REPO_NAME="${REPO#*/}"

if [ -n "$REPO" ]; then
  if ! gh api "repos/$REPO/pages" >/dev/null 2>&1; then
    gh api --method POST "repos/$REPO/pages" -F 'source[branch]=main' -F 'source[path]=/' >/dev/null 2>&1 || true
  fi

  echo ""
  echo "Pronto. Seu site ficara disponivel em:"
  echo "https://$GITHUB_USERNAME.github.io/$REPO_NAME/"
fi

echo ""
echo "Configuracao finalizada."
read -r -p "Pressione Enter para sair..." || true
exit 0
