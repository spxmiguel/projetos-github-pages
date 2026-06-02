(function () {
  const config = window.PORTFOLIO_CONFIG;
  const SETUP_DOWNLOADS = {
    windows: {
      label: "Windows",
      file: "projetos-github-pages-windows.zip",
      launcher: "setup/setup-gui-windows.bat",
      steps: [
        "Abra o ZIP baixado e extraia a pasta.",
        "Entre na pasta extraida.",
        "Dê dois cliques em setup/setup-gui-windows.bat.",
        "Preencha username, nome do repositorio, nome do site e foto opcional.",
        "Clique em Salvar e pushar projeto.",
      ],
    },
    mac: {
      label: "macOS",
      file: "projetos-github-pages-mac.zip",
      launcher: "setup/setup-gui-mac.command",
      steps: [
        "Abra o ZIP baixado e extraia a pasta.",
        "Entre na pasta extraida.",
        "Dê dois cliques em setup/setup-gui-mac.command.",
        "Se o macOS bloquear, clique com botão direito no arquivo, escolha Abrir e confirme.",
        "Preencha os dados e clique em Salvar e pushar projeto.",
      ],
    },
    linux: {
      label: "Linux",
      file: "projetos-github-pages-linux.zip",
      launcher: "node setup/setup-gui-universal.js",
      steps: [
        "Abra o ZIP baixado e extraia a pasta.",
        "Abra o terminal dentro da pasta extraida.",
        "Rode: node setup/setup-gui-universal.js",
        "Preencha username, nome do repositorio, nome do site e foto opcional.",
        "Clique em Salvar e pushar projeto.",
      ],
    },
  };
  const RELEASE_DOWNLOAD_BASE =
    "https://github.com/spxmiguel/projetos-github-pages/releases/latest/download/";
  const LOADING_MESSAGES = [
    "Ainda carregando... o GitHub tá tomando café ☕",
    "Buscando repositórios... uns commits estão descendo a escada.",
    "Consultando a API do GitHub... ela jura que já vem.",
    "Puxando releases oficiais... segurando os ZIPs com cuidado.",
    "Organizando projetos... separando os bonitos dos esquecidos.",
    "Carregando linguagens... JavaScript apareceu primeiro, claro.",
    "Perguntando pro GitHub onde ele guardou seus projetos.",
    "Ainda carregando... cacheando tudo pra próxima ser mais rápida.",
  ];
  const state = {
    projects: [],
    adminRepos: [],
    search: "",
    language: "all",
    theme: localStorage.getItem("github-projects-theme") || "system",
    loadingTimer: null,
  };

  const elements = {
    brandName: document.querySelector("#brandName"),
    brandHandle: document.querySelector("#brandHandle"),
    forkCta: document.querySelector("#forkCta"),
    fineprintCta: document.querySelector("#fineprintCta"),
    adminFineprint: document.querySelector("#adminFineprint"),
    adminPanelLink: document.querySelector("#adminPanelLink"),
    adminModal: document.querySelector("#adminModal"),
    adminForm: document.querySelector("#adminForm"),
    adminToken: document.querySelector("#adminToken"),
    adminRepoOwner: document.querySelector("#adminRepoOwner"),
    adminRepoName: document.querySelector("#adminRepoName"),
    adminGithubUsername: document.querySelector("#adminGithubUsername"),
    adminSiteTitle: document.querySelector("#adminSiteTitle"),
    adminSiteDescription: document.querySelector("#adminSiteDescription"),
    adminProfileImageUrl: document.querySelector("#adminProfileImageUrl"),
    adminCtaMode: document.querySelector("#adminCtaMode"),
    adminPanelMode: document.querySelector("#adminPanelMode"),
    adminLocalSetup: document.querySelector("#adminLocalSetup"),
    adminLoadRepos: document.querySelector("#adminLoadRepos"),
    adminRepoPickerStatus: document.querySelector("#adminRepoPickerStatus"),
    adminRepoList: document.querySelector("#adminRepoList"),
    adminPinnedProjects: document.querySelector("#adminPinnedProjects"),
    adminHiddenProjects: document.querySelector("#adminHiddenProjects"),
    adminIncludeForks: document.querySelector("#adminIncludeForks"),
    adminIncludeArchived: document.querySelector("#adminIncludeArchived"),
    adminOutput: document.querySelector("#adminOutput"),
    setupModal: document.querySelector("#setupModal"),
    setupDetectedText: document.querySelector("#setupDetectedText"),
    setupSteps: document.querySelector("#setupSteps"),
    setupDownloadAgain: document.querySelector("#setupDownloadAgain"),
    profileLink: document.querySelector("#profileLink"),
    profilePanel: document.querySelector("#profilePanel"),
    profileImage: document.querySelector("#profileImage"),
    profileName: document.querySelector("#profileName"),
    heroTitle: document.querySelector("#heroTitle"),
    heroDescription: document.querySelector("#heroDescription"),
    repoCount: document.querySelector("#repoCount"),
    releaseCount: document.querySelector("#releaseCount"),
    languageCount: document.querySelector("#languageCount"),
    searchInput: document.querySelector("#searchInput"),
    languageFilter: document.querySelector("#languageFilter"),
    themeToggle: document.querySelector("#themeToggle"),
    themeIcon: document.querySelector("#themeIcon"),
    statusMessage: document.querySelector("#statusMessage"),
    projectGrid: document.querySelector("#projectGrid"),
    template: document.querySelector("#projectCardTemplate"),
  };

  function getPreferredTheme() {
    if (state.theme !== "system") {
      return state.theme;
    }

    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyTheme() {
    const theme = getPreferredTheme();
    document.documentElement.dataset.theme = theme;
    elements.themeIcon.textContent = theme === "dark" ? "☀" : "◐";
  }

  function toggleTheme() {
    const nextTheme = getPreferredTheme() === "dark" ? "light" : "dark";
    state.theme = nextTheme;
    localStorage.setItem("github-projects-theme", nextTheme);
    applyTheme();
  }

  function setupPageCopy() {
    document.title = config.siteTitle;
    elements.brandName.textContent = config.siteTitle;
    elements.brandHandle.textContent = `@${config.githubUsername}`;
    elements.forkCta.href =
      config.forkUrl ||
      `${RELEASE_DOWNLOAD_BASE}${SETUP_DOWNLOADS.linux.file}`;
    elements.fineprintCta.querySelector("a").href = elements.forkCta.href;
    applyCtaMode(config.ctaMode || "top");
    applyAdminPanelMode(config.adminPanelMode || "fineprint");
    elements.profileLink.href = `https://github.com/${config.githubUsername}`;
    elements.heroTitle.textContent = config.siteTitle;
    elements.heroDescription.textContent = config.siteDescription;
    elements.profileName.textContent = config.githubUsername;

    if (config.profileImageUrl) {
      elements.profileImage.src = config.profileImageUrl;
      elements.profileImage.alt = `Foto de ${config.githubUsername}`;
      elements.profilePanel.hidden = false;
    }
  }

  function setStatus(message) {
    elements.statusMessage.textContent = message;
  }

  function getLoadingMessage(index) {
    return LOADING_MESSAGES[index % LOADING_MESSAGES.length];
  }

  function startLoadingStatus() {
    let index = Math.floor(Math.random() * LOADING_MESSAGES.length);
    elements.statusMessage.classList.add("loading");
    setStatus(getLoadingMessage(index));
    window.clearInterval(state.loadingTimer);
    state.loadingTimer = window.setInterval(() => {
      index += 1;
      setStatus(getLoadingMessage(index));
    }, 2200);
  }

  function stopLoadingStatus() {
    window.clearInterval(state.loadingTimer);
    state.loadingTimer = null;
    elements.statusMessage.classList.remove("loading");
  }

  function applyCtaMode(mode) {
    const normalizedMode = ["top", "fineprint", "hidden"].includes(mode) ? mode : "top";

    elements.forkCta.hidden = normalizedMode !== "top";
    elements.fineprintCta.hidden = normalizedMode !== "fineprint";
  }

  function applyAdminPanelMode(mode) {
    const normalizedMode = ["fineprint", "hidden"].includes(mode) ? mode : "fineprint";
    elements.adminFineprint.hidden = normalizedMode === "hidden";
  }

  function detectOs() {
    const platform = `${navigator.userAgent} ${navigator.platform}`.toLowerCase();

    if (platform.includes("win")) return "windows";
    if (platform.includes("mac") || platform.includes("iphone") || platform.includes("ipad")) return "mac";
    return "linux";
  }

  function getDownloadUrl(os) {
    return `${RELEASE_DOWNLOAD_BASE}${SETUP_DOWNLOADS[os].file}`;
  }

  function triggerDownload(os) {
    const link = document.createElement("a");
    link.href = getDownloadUrl(os);
    link.download = SETUP_DOWNLOADS[os].file;
    link.target = "_blank";
    link.rel = "noreferrer";
    document.body.append(link);
    link.click();
    link.remove();
  }

  function highlightSelectedOs(os) {
    document.querySelectorAll("[data-os]").forEach((button) => {
      button.classList.toggle("active", button.dataset.os === os);
    });
  }

  function showSetupInstructions(os) {
    const setup = SETUP_DOWNLOADS[os];

    elements.setupDetectedText.textContent = `Detectei ${setup.label}. Clique em ${setup.label} ou em Baixar pacote para baixar ${setup.file}.`;
    elements.setupSteps.replaceChildren(
      ...setup.steps.map((step) => {
        const item = document.createElement("li");
        item.textContent = step;
        return item;
      })
    );
    elements.setupDownloadAgain.href = getDownloadUrl(os);
    elements.setupDownloadAgain.textContent = `Baixar pacote para ${setup.label}`;
    elements.setupDownloadAgain.dataset.os = os;
    highlightSelectedOs(os);
    elements.setupModal.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeSetupModal() {
    elements.setupModal.hidden = true;
    document.body.classList.remove("modal-open");
  }

  function getPinnedProjects() {
    return Array.isArray(config.pinnedProjects) ? config.pinnedProjects : [];
  }

  function getHiddenProjects() {
    return Array.isArray(config.hiddenProjects) ? config.hiddenProjects : [];
  }

  function readProjectList(textarea) {
    return textarea.value
      .split(/\n|,/)
      .map((project) => project.trim())
      .filter(Boolean);
  }

  function writeProjectList(textarea, projects) {
    textarea.value = [...new Set(projects)].join("\n");
  }

  function setProjectInList(textarea, projectName, enabled) {
    const current = readProjectList(textarea).filter((project) => project !== projectName);

    if (enabled) {
      current.push(projectName);
    }

    writeProjectList(textarea, current);
  }

  function isPinned(project) {
    return getPinnedProjects().includes(project.name);
  }

  function getRepoDefaults() {
    const hostname = window.location.hostname;
    const pathRepo = window.location.pathname.split("/").filter(Boolean)[0] || "projetos-github-pages";
    const owner = hostname.endsWith(".github.io")
      ? hostname.replace(".github.io", "")
      : config.githubUsername;

    return { owner, repo: pathRepo };
  }

  function openAdminPanel() {
    const repo = getRepoDefaults();
    elements.adminToken.value = localStorage.getItem("github-projects-admin-token") || "";
    elements.adminRepoOwner.value = repo.owner;
    elements.adminRepoName.value = repo.repo;
    elements.adminGithubUsername.value = config.githubUsername || "";
    elements.adminSiteTitle.value = config.siteTitle || "";
    elements.adminSiteDescription.value = config.siteDescription || "";
    elements.adminProfileImageUrl.value = config.profileImageUrl || "";
    elements.adminCtaMode.value = config.ctaMode || "top";
    elements.adminPanelMode.value = config.adminPanelMode || "fineprint";
    elements.adminPinnedProjects.value = getPinnedProjects().join("\n");
    elements.adminHiddenProjects.value = getHiddenProjects().join("\n");
    elements.adminIncludeForks.checked = Boolean(config.includeForks);
    elements.adminIncludeArchived.checked = config.includeArchived !== false;
    elements.adminModal.hidden = false;
    document.body.classList.add("modal-open");
    loadAdminRepos();
  }

  function closeAdminPanel() {
    elements.adminModal.hidden = true;
    document.body.classList.remove("modal-open");
  }

  function encodeBase64Utf8(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    return btoa(binary);
  }

  function buildConfigFile(nextConfig) {
    return `window.PORTFOLIO_CONFIG = ${JSON.stringify(nextConfig, null, 2)};\n`;
  }

  function getAdminConfigFromForm() {
    return {
      githubUsername: elements.adminGithubUsername.value.trim(),
      siteTitle: elements.adminSiteTitle.value.trim() || "Projetos GitHub",
      siteDescription: elements.adminSiteDescription.value.trim(),
      profileImageUrl: elements.adminProfileImageUrl.value.trim(),
      forkUrl: config.forkUrl,
      ctaMode: elements.adminCtaMode.value,
      adminPanelMode: elements.adminPanelMode.value,
      pinnedProjects: readProjectList(elements.adminPinnedProjects),
      hiddenProjects: readProjectList(elements.adminHiddenProjects),
      includeForks: elements.adminIncludeForks.checked,
      includeArchived: elements.adminIncludeArchived.checked,
      sortBy: config.sortBy || "updated",
    };
  }

  async function githubRequest(url, token, options = {}) {
    const response = await fetch(url, {
      ...options,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(options.headers || {}),
      },
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`GitHub retornou ${response.status}: ${message}`);
    }

    return response.json();
  }

  async function fetchAdminReposPage(url, token) {
    const response = await fetch(url, {
      headers: {
        Accept: "application/vnd.github+json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`GitHub retornou ${response.status}: ${message}`);
    }

    return response.json();
  }

  async function fetchAdminRepos(username, token) {
    const repos = [];
    let page = 1;

    while (true) {
      const pageRepos = await fetchAdminReposPage(
        `https://api.github.com/users/${username}/repos?sort=updated&per_page=100&page=${page}`,
        token
      );

      repos.push(...pageRepos);

      if (pageRepos.length < 100) {
        return repos.filter((repo) => {
          if (!elements.adminIncludeForks.checked && repo.fork) return false;
          if (!elements.adminIncludeArchived.checked && repo.archived) return false;
          return !repo.private;
        });
      }

      page += 1;
    }
  }

  function syncAdminRepoChoice(projectName, action, checked) {
    if (action === "pin") {
      setProjectInList(elements.adminPinnedProjects, projectName, checked);

      if (checked) {
        setProjectInList(elements.adminHiddenProjects, projectName, false);
        const hidden = elements.adminRepoList.querySelector(`[data-admin-hide="${CSS.escape(projectName)}"]`);
        if (hidden) hidden.checked = false;
      }
    }

    if (action === "hide") {
      setProjectInList(elements.adminHiddenProjects, projectName, checked);

      if (checked) {
        setProjectInList(elements.adminPinnedProjects, projectName, false);
        const pinned = elements.adminRepoList.querySelector(`[data-admin-pin="${CSS.escape(projectName)}"]`);
        if (pinned) pinned.checked = false;
      }
    }
  }

  function renderAdminRepoList(repos) {
    const pinnedProjects = new Set(readProjectList(elements.adminPinnedProjects));
    const hiddenProjects = new Set(readProjectList(elements.adminHiddenProjects));

    elements.adminRepoList.replaceChildren();

    if (!repos.length) {
      elements.adminRepoPickerStatus.textContent = "Nenhum repositório público encontrado com os filtros atuais.";
      return;
    }

    elements.adminRepoPickerStatus.textContent = `${repos.length} projeto${repos.length === 1 ? "" : "s"} detectado${repos.length === 1 ? "" : "s"}.`;

    for (const repo of repos) {
      const row = document.createElement("article");
      row.className = "admin-repo-row";

      const info = document.createElement("div");
      info.className = "admin-repo-info";

      const name = document.createElement("strong");
      name.textContent = repo.name;

      const details = document.createElement("span");
      details.textContent = [repo.language || "Sem linguagem", repo.archived ? "Arquivado" : "", repo.fork ? "Fork" : ""]
        .filter(Boolean)
        .join(" · ");

      info.append(name, details);

      const choices = document.createElement("div");
      choices.className = "admin-repo-choices";

      const pinLabel = document.createElement("label");
      const pinInput = document.createElement("input");
      pinInput.type = "checkbox";
      pinInput.checked = pinnedProjects.has(repo.name);
      pinInput.dataset.adminPin = repo.name;
      pinInput.addEventListener("change", () => syncAdminRepoChoice(repo.name, "pin", pinInput.checked));
      pinLabel.append(pinInput, " Fixar");

      const hideLabel = document.createElement("label");
      const hideInput = document.createElement("input");
      hideInput.type = "checkbox";
      hideInput.checked = hiddenProjects.has(repo.name);
      hideInput.dataset.adminHide = repo.name;
      hideInput.addEventListener("change", () => syncAdminRepoChoice(repo.name, "hide", hideInput.checked));
      hideLabel.append(hideInput, " Ocultar");

      choices.append(pinLabel, hideLabel);
      row.append(info, choices);
      elements.adminRepoList.append(row);
    }
  }

  async function loadAdminRepos() {
    const username = elements.adminGithubUsername.value.trim();

    if (!username) {
      elements.adminRepoPickerStatus.textContent = "Preencha o username para detectar os projetos.";
      elements.adminRepoList.replaceChildren();
      return;
    }

    elements.adminLoadRepos.disabled = true;
    elements.adminRepoPickerStatus.textContent = "Detectando projetos no GitHub...";

    try {
      state.adminRepos = await fetchAdminRepos(username, elements.adminToken.value.trim());
      renderAdminRepoList(state.adminRepos);
    } catch (error) {
      elements.adminRepoPickerStatus.textContent = error.message;
      elements.adminRepoList.replaceChildren();
    } finally {
      elements.adminLoadRepos.disabled = false;
    }
  }

  async function saveAdminConfig(event) {
    event.preventDefault();
    const token = elements.adminToken.value.trim();
    const owner = elements.adminRepoOwner.value.trim();
    const repo = elements.adminRepoName.value.trim();

    if (!token || !owner || !repo) {
      elements.adminOutput.textContent = "Preencha token, dono do repo e nome do repo.";
      return;
    }

    elements.adminOutput.textContent = "Salvando no GitHub...";

    try {
      localStorage.setItem("github-projects-admin-token", token);
      const nextConfig = getAdminConfigFromForm();
      const fileUrl = `https://api.github.com/repos/${owner}/${repo}/contents/js/config.js`;
      const currentFile = await githubRequest(fileUrl, token);
      await githubRequest(fileUrl, token, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Update site settings from admin panel",
          content: encodeBase64Utf8(buildConfigFile(nextConfig)),
          sha: currentFile.sha,
        }),
      });

      elements.adminOutput.textContent =
        "Configuração salva. O GitHub Pages deve publicar a mudança em instantes. Recarregue a página depois do build.";
    } catch (error) {
      elements.adminOutput.textContent = error.message;
    }
  }

  function formatCacheTime(dateValue) {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(dateValue));
  }

  function formatDate(dateValue) {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(dateValue));
  }

  function getLanguages(projects) {
    return [...new Set(projects.map((project) => project.language).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b)
    );
  }

  function updateLanguageFilter() {
    const languages = getLanguages(state.projects);

    elements.languageFilter.innerHTML = '<option value="all">Todas</option>';

    for (const language of languages) {
      const option = document.createElement("option");
      option.value = language;
      option.textContent = language;
      elements.languageFilter.append(option);
    }
  }

  function updateStats() {
    const languages = getLanguages(state.projects);
    const releaseCount = state.projects.reduce((total, project) => total + project.releases.length, 0);

    elements.repoCount.textContent = state.projects.length;
    elements.releaseCount.textContent = releaseCount;
    elements.languageCount.textContent = languages.length;
  }

  function getFilteredProjects() {
    const search = state.search.trim().toLowerCase();

    return state.projects
      .filter((project) => {
        const matchesSearch = !search || project.name.toLowerCase().includes(search);
        const matchesLanguage = state.language === "all" || project.language === state.language;
        return matchesSearch && matchesLanguage;
      })
      .sort((a, b) => {
        const pinnedProjects = getPinnedProjects();
        const pinnedA = pinnedProjects.indexOf(a.name);
        const pinnedB = pinnedProjects.indexOf(b.name);

        if (pinnedA !== -1 || pinnedB !== -1) {
          if (pinnedA === -1) return 1;
          if (pinnedB === -1) return -1;
          return pinnedA - pinnedB;
        }

        return new Date(b.updated_at) - new Date(a.updated_at);
      });
  }

  function createButton({ href, label, variant = "" }) {
    const link = document.createElement("a");
    link.className = `button ${variant}`.trim();
    link.href = href;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = label;
    return link;
  }

  function renderProject(project) {
    const card = elements.template.content.firstElementChild.cloneNode(true);
    const title = card.querySelector("h2");
    const description = card.querySelector(".project-description");
    const language = card.querySelector(".language-badge");
    const meta = card.querySelector(".project-meta");
    const actions = card.querySelector(".actions");

    title.textContent = project.name;
    description.textContent = project.description || "Projeto sem descrição no GitHub.";
    language.textContent = project.language || "Sem linguagem";

    const updated = document.createElement("span");
    updated.textContent = `Atualizado ${formatDate(project.updated_at)}`;
    meta.append(updated);

    if (project.releases.length) {
      const release = document.createElement("span");
      release.textContent = `${project.releases.length} release${project.releases.length > 1 ? "s" : ""}`;
      meta.append(release);
    }

    if (Number.isFinite(project.commitCount)) {
      const commits = document.createElement("span");
      commits.textContent = `${project.commitCount} commit${project.commitCount === 1 ? "" : "s"}`;
      meta.append(commits);
    }

    if (isPinned(project)) {
      const pinned = document.createElement("span");
      pinned.textContent = "Fixado";
      meta.append(pinned);
    }

    if (project.siteLink) {
      actions.append(createButton({ href: project.siteLink, label: "Acessar site", variant: "primary" }));
    }

    for (const download of project.downloads) {
      actions.append(
        createButton({
          href: download.downloadUrl,
          label: `Baixar ${download.platform}`,
          variant: "download",
        })
      );
    }

    actions.append(createButton({ href: project.readmeLink, label: "README" }));

    return card;
  }

  function renderProjects() {
    const projects = getFilteredProjects();
    elements.projectGrid.replaceChildren(...projects.map(renderProject));

    if (!state.projects.length) {
      setStatus("Nenhum projeto público foi encontrado.");
      return;
    }

    if (!projects.length) {
      setStatus("Nenhum projeto corresponde aos filtros atuais.");
      return;
    }

    setStatus("");
  }

  async function loadProjects() {
    setupPageCopy();
    startLoadingStatus();

    try {
      const result = await window.GitHubProjects.fetchProjectsData(config);
      state.projects = result.projects;
      updateLanguageFilter();
      updateStats();
      stopLoadingStatus();
      renderProjects();

      if (result.cached && result.stale) {
        setStatus(`Mostrando cache salvo em ${formatCacheTime(result.savedAt)} porque a API do GitHub limitou as requisições.`);
      } else if (result.cached) {
        setStatus(`Mostrando cache local. Atualiza automaticamente depois de ${formatCacheTime(result.expiresAt)}.`);
      }
    } catch (error) {
      stopLoadingStatus();
      const isRateLimit = error.status === 403;
      setStatus(
        isRateLimit
          ? "A API do GitHub limitou as requisições e ainda não existe cache salvo neste navegador. Tente novamente mais tarde."
          : "Não foi possível carregar os projetos agora. Confira o usuário no js/config.js."
      );
    }
  }

  elements.searchInput.addEventListener("input", (event) => {
    state.search = event.target.value;
    renderProjects();
  });

  elements.languageFilter.addEventListener("change", (event) => {
    state.language = event.target.value;
    renderProjects();
  });

  elements.themeToggle.addEventListener("click", toggleTheme);
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);

  elements.forkCta.addEventListener("click", (event) => {
    event.preventDefault();
    const os = detectOs();
    showSetupInstructions(os);
  });

  elements.fineprintCta.querySelector("a").addEventListener("click", (event) => {
    event.preventDefault();
    const os = detectOs();
    showSetupInstructions(os);
  });

  document.querySelectorAll("[data-os]").forEach((button) => {
    button.addEventListener("click", () => {
      const os = button.dataset.os;
      showSetupInstructions(os);
    });
  });

  elements.setupDownloadAgain.addEventListener("click", (event) => {
    event.preventDefault();
    triggerDownload(elements.setupDownloadAgain.dataset.os || detectOs());
  });

  elements.adminPanelLink.addEventListener("click", (event) => {
    event.preventDefault();
    openAdminPanel();
  });

  elements.adminLocalSetup.addEventListener("click", () => {
    closeAdminPanel();
    showSetupInstructions(detectOs());
  });

  elements.adminLoadRepos.addEventListener("click", loadAdminRepos);
  elements.adminGithubUsername.addEventListener("change", loadAdminRepos);
  elements.adminIncludeForks.addEventListener("change", loadAdminRepos);
  elements.adminIncludeArchived.addEventListener("change", loadAdminRepos);
  elements.adminForm.addEventListener("submit", saveAdminConfig);

  document.querySelectorAll("[data-close-setup]").forEach((element) => {
    element.addEventListener("click", closeSetupModal);
  });

  document.querySelectorAll("[data-close-admin]").forEach((element) => {
    element.addEventListener("click", closeAdminPanel);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !elements.setupModal.hidden) {
      closeSetupModal();
    }
    if (event.key === "Escape" && !elements.adminModal.hidden) {
      closeAdminPanel();
    }
  });

  applyTheme();
  loadProjects();
})();
