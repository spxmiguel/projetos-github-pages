const form = document.querySelector("#setupForm");
const output = document.querySelector("#output");
const submitButton = document.querySelector("#submitButton");
const siteLink = document.querySelector("#siteLink");
const githubUsername = document.querySelector("#githubUsername");
const repoName = document.querySelector("#repoName");
const siteTitle = document.querySelector("#siteTitle");
const siteDescription = document.querySelector("#siteDescription");
const profileImageUrl = document.querySelector("#profileImageUrl");
const profileImageFile = document.querySelector("#profileImageFile");
const ctaMode = document.querySelector("#ctaMode");
const adminPanelMode = document.querySelector("#adminPanelMode");
const loadReposButton = document.querySelector("#loadReposButton");
const repoPickerStatus = document.querySelector("#repoPickerStatus");
const repoList = document.querySelector("#repoList");
const pinnedProjects = document.querySelector("#pinnedProjects");
const hiddenProjects = document.querySelector("#hiddenProjects");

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

function syncRepoChoice(projectName, action, checked) {
  if (action === "pin") {
    setProjectInList(pinnedProjects, projectName, checked);

    if (checked) {
      setProjectInList(hiddenProjects, projectName, false);
      const hidden = repoList.querySelector(`[data-hide="${CSS.escape(projectName)}"]`);
      if (hidden) hidden.checked = false;
    }
  }

  if (action === "hide") {
    setProjectInList(hiddenProjects, projectName, checked);

    if (checked) {
      setProjectInList(pinnedProjects, projectName, false);
      const pinned = repoList.querySelector(`[data-pin="${CSS.escape(projectName)}"]`);
      if (pinned) pinned.checked = false;
    }
  }
}

function renderRepoList(repos) {
  const pinned = new Set(readProjectList(pinnedProjects));
  const hidden = new Set(readProjectList(hiddenProjects));

  repoList.replaceChildren();

  if (!repos.length) {
    repoPickerStatus.textContent = "Nenhum repositório público encontrado.";
    return;
  }

  repoPickerStatus.textContent = `${repos.length} projeto${repos.length === 1 ? "" : "s"} detectado${repos.length === 1 ? "" : "s"}.`;

  for (const repo of repos) {
    const row = document.createElement("article");
    row.className = "repo-row";

    const info = document.createElement("div");
    info.className = "repo-info";

    const name = document.createElement("strong");
    name.textContent = repo.name;

    const meta = document.createElement("span");
    meta.textContent = [repo.language || "Sem linguagem", repo.archived ? "Arquivado" : "", repo.fork ? "Fork" : ""]
      .filter(Boolean)
      .join(" · ");

    info.append(name, meta);

    const choices = document.createElement("div");
    choices.className = "repo-choices";

    const pinLabel = document.createElement("label");
    const pinInput = document.createElement("input");
    pinInput.type = "checkbox";
    pinInput.checked = pinned.has(repo.name);
    pinInput.dataset.pin = repo.name;
    pinInput.addEventListener("change", () => syncRepoChoice(repo.name, "pin", pinInput.checked));
    pinLabel.append(pinInput, " Fixar");

    const hideLabel = document.createElement("label");
    const hideInput = document.createElement("input");
    hideInput.type = "checkbox";
    hideInput.checked = hidden.has(repo.name);
    hideInput.dataset.hide = repo.name;
    hideInput.addEventListener("change", () => syncRepoChoice(repo.name, "hide", hideInput.checked));
    hideLabel.append(hideInput, " Ocultar");

    choices.append(pinLabel, hideLabel);
    row.append(info, choices);
    repoList.append(row);
  }
}

async function loadRepos() {
  const username = githubUsername.value.trim();

  if (!username) {
    repoPickerStatus.textContent = "Preencha o username do GitHub primeiro.";
    return;
  }

  loadReposButton.disabled = true;
  repoPickerStatus.textContent = "Detectando projetos pelo gh...";

  try {
    const response = await fetch(`/api/repos?username=${encodeURIComponent(username)}`);
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Nao foi possivel detectar projetos.");
    }

    renderRepoList(result.repos || []);
  } catch (error) {
    repoList.replaceChildren();
    repoPickerStatus.textContent = error.message;
  } finally {
    loadReposButton.disabled = false;
  }
}

function setStatus(id, status) {
  const element = document.querySelector(id);
  element.textContent = status.ok ? status.label : status.label;
  element.className = status.ok ? "ok" : "bad";
}

async function toDataUrl(file) {
  if (!file) return null;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function loadStatus() {
  const response = await fetch("/api/status");
  const status = await response.json();

  setStatus("#gitStatus", status.git);
  setStatus("#ghStatus", status.gh);
  setStatus("#authStatus", status.auth);

  if (status.config) {
    githubUsername.value = status.config.githubUsername || "";
    repoName.value = status.repoName || "projetos-github-pages";
    siteTitle.value = status.config.siteTitle || "";
    siteDescription.value = status.config.siteDescription || "";
    profileImageUrl.value = status.config.profileImageUrl?.startsWith("http") ? status.config.profileImageUrl : "";
    ctaMode.value = status.config.ctaMode || "top";
    adminPanelMode.value = status.config.adminPanelMode || "fineprint";
    pinnedProjects.value = Array.isArray(status.config.pinnedProjects) ? status.config.pinnedProjects.join("\n") : "";
    hiddenProjects.value = Array.isArray(status.config.hiddenProjects) ? status.config.hiddenProjects.join("\n") : "";
  }

  if (!status.git.ok || !status.gh.ok || !status.auth.ok) {
    output.textContent = status.help;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submitButton.disabled = true;
  output.textContent = "Configurando...\n";
  siteLink.hidden = true;

  try {
    const file = profileImageFile.files[0] || null;
    const payload = {
      githubUsername: githubUsername.value.trim(),
      repoName: repoName.value.trim(),
      siteTitle: siteTitle.value.trim(),
      siteDescription: siteDescription.value.trim(),
      profileImageUrl: profileImageUrl.value.trim(),
      ctaMode: ctaMode.value,
      adminPanelMode: adminPanelMode.value,
      pinnedProjects: readProjectList(pinnedProjects),
      hiddenProjects: readProjectList(hiddenProjects),
      imageFile: file
        ? {
            name: file.name,
            type: file.type,
            dataUrl: await toDataUrl(file),
          }
        : null,
    };

    const response = await fetch("/api/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    output.textContent = result.log || "Finalizado.";

    if (result.siteUrl) {
      siteLink.href = result.siteUrl;
      siteLink.hidden = false;
    }

    if (!response.ok) {
      output.textContent += "\n\nRevise os pontos acima e tente novamente.";
    }
  } catch (error) {
    output.textContent = `Erro inesperado: ${error.message}`;
  } finally {
    submitButton.disabled = false;
  }
});

loadReposButton.addEventListener("click", loadRepos);
githubUsername.addEventListener("change", loadRepos);

loadStatus().catch((error) => {
  output.textContent = `Nao foi possivel carregar o status: ${error.message}`;
});
