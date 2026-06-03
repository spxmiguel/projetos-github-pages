const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = path.resolve(__dirname, "../..");
const guiRoot = __dirname;
const port = 4173;
let projectRoot = root;

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    cwd: projectRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  }).trim();
}

function tryRun(command, args) {
  try {
    return { ok: true, output: run(command, args) };
  } catch (error) {
    return {
      ok: false,
      output: [error.stdout, error.stderr, error.message].filter(Boolean).join("\n").trim(),
    };
  }
}

function sanitizeRepoName(value) {
  return (value || "projetos-github-pages")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "projetos-github-pages";
}

function getRemoteRepoName() {
  const remote = tryRun("git", ["remote", "get-url", "origin"]);

  if (!remote.ok || !remote.output) {
    return "";
  }

  const match = remote.output.match(/[:/]([^/]+?)(?:\.git)?$/);
  return match ? match[1] : "";
}

function copyDirectory(source, target) {
  fs.mkdirSync(target, { recursive: true });

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (entry.name === ".git") {
      continue;
    }

    const sourcePath = path.join(source, entry.name);
    const targetPath = path.join(target, entry.name);

    if (entry.isDirectory()) {
      copyDirectory(sourcePath, targetPath);
    } else {
      fs.copyFileSync(sourcePath, targetPath);
    }
  }
}

function isGitRepository() {
  const result = tryRun("git", ["rev-parse", "--is-inside-work-tree"]);
  return result.ok && result.output === "true";
}

function ensureGitRepository(log) {
  if (isGitRepository()) {
    log.push("Repositorio Git encontrado.");
    return;
  }

  const init = tryRun("git", ["init", "-b", "main"]);

  if (!init.ok) {
    const fallback = tryRun("git", ["init"]);

    if (!fallback.ok) {
      throw new Error(`Nao foi possivel iniciar Git:\n${fallback.output || init.output}`);
    }

    tryRun("git", ["checkout", "-B", "main"]);
  }

  log.push("Repositorio Git iniciado nesta pasta.");
}

function getCurrentBranch() {
  const branch = tryRun("git", ["branch", "--show-current"]);

  if (branch.ok && branch.output) {
    return branch.output;
  }

  tryRun("git", ["checkout", "-B", "main"]);
  return "main";
}

function getAuthenticatedLogin() {
  const login = tryRun("gh", ["api", "user", "--jq", ".login"]);
  return login.ok ? login.output : "";
}

function hasUpstreamBranch() {
  const upstream = tryRun("git", ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
  return upstream.ok && upstream.output;
}

function cloneIntoSibling(log, source, remoteUrl, repoName, message) {
  let target = path.resolve(root, "..", `${repoName}-configurado`);

  if (fs.existsSync(target)) {
    target = path.resolve(root, "..", `${repoName}-configurado-${Date.now()}`);
  }

  const clone = tryRun("git", ["clone", remoteUrl, target]);

  if (!clone.ok) {
    throw new Error(`Nao foi possivel clonar o repositorio remoto:\n${clone.output}`);
  }

  copyDirectory(source, target);
  projectRoot = target;
  log.push(`${message}: ${target}`);
}

function ensureRemote(log, repoName) {
  const remote = tryRun("git", ["remote", "get-url", "origin"]);

  if (remote.ok && remote.output) {
    log.push("Remote origin encontrado.");
    return;
  }

  const login = getAuthenticatedLogin();
  const nameWithOwner = login ? `${login}/${repoName}` : repoName;
  const existing = tryRun("gh", ["repo", "view", nameWithOwner, "--json", "url", "--jq", ".url"]);

  if (existing.ok && existing.output) {
    const addRemote = tryRun("git", ["remote", "add", "origin", `${existing.output}.git`]);

    if (!addRemote.ok) {
      throw new Error(`Nao foi possivel conectar o remoto ${nameWithOwner}:\n${addRemote.output}`);
    }

    log.push(`Repositorio existente encontrado e conectado: ${nameWithOwner}`);
    return;
  }

  const create = tryRun("gh", ["repo", "create", repoName, "--public", "--source=.", "--remote=origin"]);

  if (!create.ok) {
    throw new Error(`Nao foi possivel criar o repositorio ${repoName}:\n${create.output}`);
  }

  log.push(`Repositorio criado no GitHub: ${nameWithOwner}`);
}

function prepareExistingClone(log, username, repoName) {
  if (isGitRepository() && !hasUpstreamBranch()) {
    const remote = tryRun("git", ["remote", "get-url", "origin"]);
    const remoteMain = remote.ok ? tryRun("git", ["ls-remote", "--exit-code", "origin", "refs/heads/main"]) : { ok: false };

    if (remote.ok && remote.output && remoteMain.ok) {
      cloneIntoSibling(log, projectRoot, remote.output, repoName, "Repositorio remoto existente usado como base em");
    }

    return;
  }

  if (isGitRepository()) {
    return;
  }

  const existing = tryRun("gh", ["repo", "view", `${username}/${repoName}`, "--json", "url", "--jq", ".url"]);

  if (!existing.ok || !existing.output) {
    return;
  }

  cloneIntoSibling(log, root, `${existing.output}.git`, repoName, "Repositorio existente clonado e atualizado em");
}

function readConfig() {
  const configPath = path.join(projectRoot, "js/config.js");
  const content = fs.readFileSync(configPath, "utf8");
  const readString = (key, fallback = "") =>
    content.match(new RegExp(`"?${key}"?\\s*:\\s*"([^"]*)"`))?.[1] || fallback;
  const readArray = (key) => JSON.parse(content.match(new RegExp(`"?${key}"?\\s*:\\s*(\\[[\\s\\S]*?\\])`))?.[1] || "[]");

  return {
    githubUsername: readString("githubUsername"),
    siteTitle: readString("siteTitle"),
    siteDescription: readString("siteDescription"),
    profileImageUrl: readString("profileImageUrl"),
    ctaMode: readString("ctaMode", "top"),
    adminPanelMode: readString("adminPanelMode", "fineprint"),
    pinnedProjects: readArray("pinnedProjects"),
    hiddenProjects: readArray("hiddenProjects"),
  };
}

function jsString(value) {
  return JSON.stringify(value || "");
}

function updateConfig({ githubUsername, siteTitle, siteDescription, profileImageUrl, ctaMode, adminPanelMode, pinnedProjects, hiddenProjects }) {
  const configPath = path.join(projectRoot, "js/config.js");
  let content = fs.readFileSync(configPath, "utf8");
  const safeCtaMode = ["top", "fineprint", "hidden"].includes(ctaMode) ? ctaMode : "top";
  const safeAdminPanelMode = ["fineprint", "hidden"].includes(adminPanelMode) ? adminPanelMode : "fineprint";

  content = content.replace(/"?githubUsername"?\s*:\s*"[^"]*"/, `githubUsername: ${jsString(githubUsername)}`);
  content = content.replace(/"?siteTitle"?\s*:\s*"[^"]*"/, `siteTitle: ${jsString(siteTitle)}`);
  content = content.replace(
    /"?siteDescription"?\s*:\s*(?:"[^"]*"|`[^`]*`)/,
    `siteDescription: ${jsString(siteDescription)}`
  );
  content = content.replace(/"?profileImageUrl"?\s*:\s*"[^"]*"/, `profileImageUrl: ${jsString(profileImageUrl)}`);

  if (/"?ctaMode"?\s*:/.test(content)) {
    content = content.replace(/"?ctaMode"?\s*:\s*"[^"]*"/, `ctaMode: ${jsString(safeCtaMode)}`);
  } else {
    content = content.replace(/"?forkUrl"?\s*:\s*"[^"]*",/, (match) => `${match}\n  ctaMode: ${jsString(safeCtaMode)},`);
  }

  if (/"?adminPanelMode"?\s*:/.test(content)) {
    content = content.replace(/"?adminPanelMode"?\s*:\s*"[^"]*"/, `adminPanelMode: ${jsString(safeAdminPanelMode)}`);
  } else {
    content = content.replace(/"?ctaMode"?\s*:\s*"[^"]*",/, (match) => `${match}\n  adminPanelMode: ${jsString(safeAdminPanelMode)},`);
  }

  if (/"?pinnedProjects"?\s*:/.test(content)) {
    content = content.replace(/"?pinnedProjects"?\s*:\s*\[[\s\S]*?\]/, `pinnedProjects: ${JSON.stringify(pinnedProjects || [], null, 2)}`);
  } else {
    content = content.replace(/"?ctaMode"?\s*:\s*"[^"]*",/, (match) => `${match}\n  pinnedProjects: ${JSON.stringify(pinnedProjects || [], null, 2)},`);
  }

  if (/"?hiddenProjects"?\s*:/.test(content)) {
    content = content.replace(/"?hiddenProjects"?\s*:\s*\[[\s\S]*?\]/, `hiddenProjects: ${JSON.stringify(hiddenProjects || [], null, 2)}`);
  } else {
    content = content.replace(/"?pinnedProjects"?\s*:\s*\[[\s\S]*?\],?/, (match) => `${match.endsWith(",") ? match : `${match},`}\n  hiddenProjects: ${JSON.stringify(hiddenProjects || [], null, 2)},`);
  }

  fs.writeFileSync(configPath, content, "utf8");
}

function saveImageFile(imageFile) {
  if (!imageFile || !imageFile.dataUrl) {
    return "";
  }

  const match = imageFile.dataUrl.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/);

  if (!match) {
    throw new Error("Imagem invalida. Use PNG, JPG, WebP ou GIF.");
  }

  const extensionByType = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
  };
  const extension = extensionByType[match[1]];
  const assetDir = path.join(projectRoot, "assets/profile");
  const assetPath = path.join(assetDir, `profile.${extension}`);

  fs.mkdirSync(assetDir, { recursive: true });
  fs.writeFileSync(assetPath, Buffer.from(match[2], "base64"));

  return `assets/profile/profile.${extension}`;
}

function getStatus() {
  const git = tryRun("git", ["--version"]);
  const gh = tryRun("gh", ["--version"]);
  const auth = tryRun("gh", ["auth", "status"]);
  const remoteRepoName = getRemoteRepoName();

  return {
    git: { ok: git.ok, label: git.ok ? "Instalado" : "Nao encontrado" },
    gh: { ok: gh.ok, label: gh.ok ? "Instalado" : "Nao encontrado" },
    auth: { ok: auth.ok, label: auth.ok ? "Autenticado" : "Precisa login" },
    repoName: remoteRepoName || "projetos-github-pages",
    config: fs.existsSync(path.join(projectRoot, "js/config.js")) ? readConfig() : null,
    help:
      "Para usar o setup visual:\n\n" +
      "1. Instale Git: https://git-scm.com/downloads\n" +
      "2. Instale GitHub CLI: https://cli.github.com/\n" +
      "3. Rode no terminal: gh auth login\n" +
      "4. Escolha GitHub.com, HTTPS e autentique pelo navegador.\n",
  };
}

function getSetupRepos(username) {
  const safeUsername = (username || "").trim();

  if (!safeUsername) {
    throw new Error("Informe o username do GitHub.");
  }

  const repos = [];
  let page = 1;

  while (true) {
    const result = tryRun("gh", [
      "api",
      `users/${safeUsername}/repos?sort=updated&per_page=100&page=${page}`,
    ]);

    if (!result.ok) {
      throw new Error(`Nao foi possivel listar repositorios:\n${result.output}`);
    }

    const pageRepos = JSON.parse(result.output || "[]");
    repos.push(
      ...pageRepos
        .filter((repo) => !repo.private && !repo.fork)
        .map((repo) => ({
          name: repo.name,
          language: repo.language || "",
          archived: Boolean(repo.archived),
          fork: Boolean(repo.fork),
        }))
    );

    if (pageRepos.length < 100) {
      return repos;
    }

    page += 1;
  }
}

function enablePages(log) {
  const repo = tryRun("gh", ["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]);

  if (!repo.ok || !repo.output) {
    log.push("Nao consegui identificar o repositorio remoto com gh repo view.");
    return "";
  }

  const [owner, repoName] = repo.output.split("/");
  const pages = tryRun("gh", ["api", `repos/${repo.output}/pages`]);

  if (!pages.ok) {
    const create = tryRun("gh", [
      "api",
      "--method",
      "POST",
      `repos/${repo.output}/pages`,
      "-F",
      "source[branch]=main",
      "-F",
      "source[path]=/",
    ]);
    log.push(create.ok ? "GitHub Pages ativado." : `Nao consegui ativar Pages:\n${create.output}`);
  } else {
    log.push("GitHub Pages ja estava ativo.");
  }

  return `https://${owner}.github.io/${repoName}/`;
}

function setup(payload) {
  projectRoot = root;
  const log = [];
  const username = (payload.githubUsername || "").trim();
  const repoName = sanitizeRepoName(payload.repoName);

  if (!username) {
    throw new Error("Informe o nome de usuario GitHub.");
  }

  const status = getStatus();

  if (!status.git.ok || !status.gh.ok || !status.auth.ok) {
    throw new Error(status.help);
  }

  prepareExistingClone(log, username, repoName);
  ensureGitRepository(log);
  ensureRemote(log, repoName);

  const imagePath = payload.imageFile ? saveImageFile(payload.imageFile) : "";
  const profileImageUrl = imagePath || (payload.profileImageUrl || "").trim();
  const title = (payload.siteTitle || "").trim() || `Projetos GitHub de ${username}`;
  const description = (payload.siteDescription || "").trim() || "Minha vitrine de projetos no GitHub.";

  updateConfig({
    githubUsername: username,
    siteTitle: title,
    siteDescription: description,
    profileImageUrl,
    ctaMode: payload.ctaMode,
    adminPanelMode: payload.adminPanelMode,
    pinnedProjects: Array.isArray(payload.pinnedProjects) ? payload.pinnedProjects : [],
    hiddenProjects: Array.isArray(payload.hiddenProjects) ? payload.hiddenProjects : [],
  });
  log.push("Config atualizado.");

  const add = tryRun("git", ["add", "."]);
  log.push(add.ok ? "Arquivos preparados para commit." : `Aviso no git add:\n${add.output}`);

  const commit = tryRun("git", ["commit", "-m", `Configure projects site for ${username}`]);
  log.push(commit.ok ? commit.output : `Commit pulado ou falhou:\n${commit.output}`);

  const branch = getCurrentBranch();
  let push = tryRun("git", ["push"]);

  if (!push.ok) {
    push = tryRun("git", ["push", "-u", "origin", branch]);
  }

  if (!push.ok) {
    throw new Error(`Nao foi possivel fazer push:\n${push.output}`);
  }

  log.push(push.output || "Push enviado.");
  const siteUrl = enablePages(log);

  if (siteUrl) {
    log.push(`Site: ${siteUrl}`);
  }

  return { log: log.join("\n\n"), siteUrl };
}

function send(res, statusCode, data, headers = {}) {
  res.writeHead(statusCode, headers);
  res.end(data);
}

function sendJson(res, statusCode, data) {
  send(res, statusCode, JSON.stringify(data), { "Content-Type": "application/json; charset=utf-8" });
}

function staticFile(req, res) {
  const url = new URL(req.url, `http://localhost:${port}`);
  const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = path.resolve(guiRoot, `.${pathname}`);

  if (!filePath.startsWith(guiRoot)) {
    send(res, 403, "Forbidden");
    return;
  }

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    send(res, 404, "Not found");
    return;
  }

  const type = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
  }[path.extname(filePath)] || "application/octet-stream";

  send(res, 200, fs.readFileSync(filePath), { "Content-Type": type });
}

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/api/status") {
    sendJson(res, 200, getStatus());
    return;
  }

  if (req.method === "GET" && req.url.startsWith("/api/repos")) {
    try {
      const url = new URL(req.url, `http://localhost:${port}`);
      sendJson(res, 200, { repos: getSetupRepos(url.searchParams.get("username")) });
    } catch (error) {
      sendJson(res, 400, { error: error.message });
    }
    return;
  }

  if (req.method === "POST" && req.url === "/api/setup") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;

      if (body.length > 12 * 1024 * 1024) {
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        sendJson(res, 200, setup(JSON.parse(body || "{}")));
      } catch (error) {
        sendJson(res, 400, { log: error.message });
      }
    });
    return;
  }

  staticFile(req, res);
});

server.listen(port, "127.0.0.1", () => {
  const url = `http://127.0.0.1:${port}`;
  console.log(`Setup visual aberto em ${url}`);

  const opener =
    process.platform === "darwin" ? ["open", [url]] :
    process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] :
    ["xdg-open", [url]];

  tryRun(opener[0], opener[1]);
});
