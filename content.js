/* SPDX-License-Identifier: Apache-2.0 */

(() => {
  "use strict";

  const TABLET_BREAKPOINT = 800;

  document.documentElement.dataset.pypiClassicPending = "true";

  function element(tagName, className, text) {
    const node = document.createElement(tagName);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function projectBasePath() {
    const [, project, name] = window.location.pathname.split("/");
    return project === "project" && name ? `/project/${name}/` : window.location.pathname;
  }

  function keyDatesSection(sidebar) {
    return sidebar.querySelector(".badge--key-dates")?.closest(".sidebar-section") ?? null;
  }

  function extractProjectStatus() {
    const status = document.querySelector("main#content > .project-status");
    if (!status) return { headerBadge: null, callout: null };

    const type = ["quarantined", "yanked", "archived", "pre-release"]
      .find(candidate => status.classList.contains(`project-status--${candidate}`));
    const description = status.querySelector(".project-status__description");
    const callout = type === "pre-release" ? null : element(
      "div",
      `callout-block ${type === "yanked" ? "callout-block--danger" : "callout-block--warning"}`,
    );
    if (callout && description) callout.append(description.cloneNode(true));

    const headerBadge = type === "yanked"
      ? { kind: "bad", text: "This release has been yanked" }
      : type === "quarantined"
        ? { kind: "warn", text: status.querySelector(".project-status__label")?.textContent.trim() || "Quarantined" }
        : null;

    status.remove();
    return { headerBadge, callout };
  }

  function buildClassicHeader(header, sidebar, statusInfo) {
    const banner = header.closest(".banner");
    const name = header.querySelector(".project-header__name");
    const summary = header.querySelector(".project-header__summary");
    const clipboard = header.querySelector('[data-controller~="clipboard"]');
    const keyDates = keyDatesSection(sidebar);
    const currentBadge = keyDates?.querySelector(".badge--key-dates");
    const dateItem = Array.from(keyDates?.querySelectorAll("li") ?? []).find(item => item.querySelector("time"));

    banner?.classList.remove("banner--project");
    banner?.classList.add("pypi-classic-banner");
    header.className = "package-header";

    const left = element("div", "package-header__left");
    const right = element("div", "package-header__right");

    if (name) {
      name.className = "package-header__name";
      left.append(name);
    }

    if (clipboard) {
      const instructions = clipboard.querySelector(".project-header__pip-instructions");
      instructions?.classList.replace("project-header__pip-instructions", "package-header__pip-instructions");
      const copyButton = instructions?.querySelector("button");
      copyButton?.classList.remove("copy-tooltip-n");
      copyButton?.classList.add("copy-tooltip-s");
      left.append(clipboard);
    }

    const badge = statusInfo.headerBadge ?? (currentBadge ? {
      kind: currentBadge.classList.contains("badge--success")
        ? "good"
        : currentBadge.classList.contains("badge--danger")
          ? "bad"
          : "warn",
      text: currentBadge.textContent.trim(),
    } : null);

    if (badge) {
      const status = element("a", "status-badge");
      status.href = projectBasePath();
      status.classList.add(`status-badge--${badge.kind}`);
      status.append(element("span", "", badge.text));
      right.append(status);
    }

    if (dateItem) {
      const date = element("p", "package-header__date");
      const dateContent = dateItem.cloneNode(true);
      const label = dateContent.querySelector("strong");
      label?.replaceWith(document.createTextNode(label.textContent));
      date.append(...dateContent.childNodes);
      right.append(date);
    }

    header.replaceChildren(left, right);
    return summary;
  }

  function buildSummaryStrip(summary, editProjectInclude, projectTabs) {
    const section = element(
      "div",
      "horizontal-section horizontal-section--grey horizontal-section--thin pypi-classic-summary-strip",
    );
    const container = element("div", "site-container");
    const layout = element("div", "split-layout split-layout--middle package-description");
    const summaryText = summary ?? element("p", "", "No project description provided");

    summaryText.className = "package-description__summary";
    layout.append(summaryText);
    if (editProjectInclude) layout.append(editProjectInclude);
    container.append(layout);
    section.append(container);
    projectTabs.before(section);
  }

  function metadataGroup(title, verified) {
    const group = element("div", `sidebar-section pypi-classic-metadata-group ${verified ? "verified" : "unverified"}`);
    const heading = element("h3", "sidebar-section__title", title);

    if (verified) {
      const icon = element("i", "fa fa-circle-check check");
      icon.setAttribute("aria-hidden", "true");
      heading.append(" ", icon);
    }

    group.append(heading);
    group.append(
      element(
        "small",
        "pypi-classic-verification-note",
        verified ? "These details have been verified by PyPI" : "These details have not been verified by PyPI",
      ),
    );
    return group;
  }

  function normalizeMetadataSection(section) {
    section.querySelectorAll(".sidebar-section__data-source").forEach(source => source.remove());

    const heading = section.querySelector(":scope > .sidebar-section__title");
    if (heading) {
      const replacement = element(
        "h6",
        "sidebar-section__title",
        section.querySelector(".sidebar-section__maintainer") ? "Maintainers" : heading.textContent.trim(),
      );
      heading.replaceWith(replacement);
    }

    section.querySelectorAll("ul.sidebar-links").forEach(list => {
      list.classList.remove("sidebar-links");
      list.classList.add("vertical-tabs__list");
    });
    section.querySelectorAll("a.sidebar-links__link").forEach(link => {
      link.className = "vertical-tabs__tab vertical-tabs__tab--with-icon vertical-tabs__tab--condensed";
    });
  }

  function buildClassicMetadata(sidebar, keyDates) {
    const metadata = element("div", "pypi-classic-metadata");
    const verified = metadataGroup("Verified details", true);
    const unverified = metadataGroup("Unverified details", false);
    let malwareSection = null;

    Array.from(sidebar.children).forEach(child => {
      if (child === keyDates || child.matches('[data-html-include*="edit-project-button"]')) return;

      if (!child.classList.contains("sidebar-section")) {
        verified.append(child);
        return;
      }

      if (child.querySelector('a[href*="submit-malware"]')) {
        malwareSection = child;
        return;
      }

      normalizeMetadataSection(child);
      const isVerified = Boolean(
        child.querySelector(".sidebar-section__content--verified, .sidebar-section__content--pypi"),
      );
      (isVerified ? verified : unverified).append(child);
    });

    if (verified.querySelector(":scope > .sidebar-section")) metadata.append(verified);
    if (unverified.querySelector(":scope > .sidebar-section")) metadata.append(unverified);
    if (malwareSection) metadata.append(malwareSection);
    sidebar.remove();
    return metadata;
  }

  function prepareDescriptionPanel(description, main, statusCallout) {
    const children = Array.from(main.children);
    const readme = children.find(child => child.classList.contains("project-description__content"));

    description.replaceChildren();
    if (statusCallout) description.append(statusCallout);
    children.filter(child => child !== readme).forEach(child => description.append(child));
    description.append(element("h2", "page-title", "Project description"));

    if (readme) {
      readme.className = "project-description";
      description.append(readme);
    }

    description.className = "vertical-tabs__content";
    description.setAttribute("aria-labelledby", "description-tab mobile-description-tab");
  }

  function cloneMetadataForMobile(metadata) {
    const clone = metadata.cloneNode(true);

    clone.querySelectorAll("[id]").forEach(node => node.removeAttribute("id"));
    clone.querySelectorAll("*").forEach(node => {
      Array.from(node.attributes).forEach(attribute => {
        if (attribute.name === "data-controller" || attribute.name === "data-action" || /-(target|outlet)$/.test(attribute.name)) {
          node.removeAttribute(attribute.name);
        }
      });
    });
    return clone;
  }

  function tabLabel(original, id) {
    if (id === "data") return "Project details";
    const ariaSentence = original?.getAttribute("aria-label")?.split(".")[0]?.trim();
    return ariaSentence || original?.textContent.trim() || id;
  }

  function tabIcon(id) {
    return {
      description: "fa fa-align-left",
      data: "fa fa-info-circle",
      history: "fa fa-history",
      files: "fa fa-download",
    }[id];
  }

  function makeTab(original, id, mobile) {
    const link = element(
      "a",
      `vertical-tabs__tab vertical-tabs__tab--with-icon${mobile ? " vertical-tabs__tab--mobile" : ""}`,
    );
    link.id = `${mobile ? "mobile-" : ""}${id}-tab`;
    link.href = `#${id}`;
    link.role = "tab";
    link.dataset.classicTab = id;
    link.setAttribute("aria-controls", id);
    link.setAttribute("aria-selected", "false");
    link.tabIndex = -1;

    const icon = element("i", tabIcon(id));
    icon.setAttribute("aria-hidden", "true");
    link.append(icon, ` ${tabLabel(original, id)}`);

    const item = element("li");
    item.role = "presentation";
    item.append(link);
    return item;
  }

  function buildNavigation(originalTabs, ids, mobile) {
    const nav = element("nav");
    const list = element("ul", "vertical-tabs__list");
    list.role = "tablist";
    ids.forEach(id => list.append(makeTab(originalTabs.get(id), id, mobile)));
    nav.append(list);
    return nav;
  }

  function installTabBehavior(root, panels) {
    const panelMap = new Map(panels.map(panel => [panel.id, panel]));
    let activeId = "description";

    function showPanel(id, { focus = false, updateHistory = false } = {}) {
      const panel = panelMap.get(id);
      if (!panel) return false;

      panels.forEach(candidate => {
        candidate.style.display = candidate === panel ? "block" : "none";
      });
      root.querySelectorAll("[data-classic-tab]").forEach(tab => {
        const active = tab.dataset.classicTab === id;
        tab.classList.toggle("vertical-tabs__tab--is-active", active);
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
      });

      activeId = id;
      if (updateHistory) history.pushState(null, "", `#${encodeURIComponent(id)}`);
      if (focus) panel.focus({ preventScroll: true });
      return true;
    }

    root.addEventListener("click", event => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || !root.contains(link)) return;
      const id = decodeURIComponent(link.hash.slice(1));
      if (!panelMap.has(id)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      showPanel(id, { focus: true, updateHistory: true });
    }, true);

    root.addEventListener("keydown", event => {
      const current = event.target.closest("[data-classic-tab]");
      if (!current || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;

      const tabs = Array.from(current.closest('[role="tablist"]').querySelectorAll("[data-classic-tab]"));
      const index = tabs.indexOf(current);
      const nextIndex = event.key === "Home"
        ? 0
        : event.key === "End"
          ? tabs.length - 1
          : (index + (["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1) + tabs.length) % tabs.length;
      event.preventDefault();
      tabs[nextIndex].focus();
      showPanel(tabs[nextIndex].dataset.classicTab, { updateHistory: true });
    });

    window.addEventListener("hashchange", () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (panelMap.has(id)) showPanel(id);
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > TABLET_BREAKPOINT && activeId === "data") {
        showPanel("description", { updateHistory: true });
      }
    });

    const initialId = decodeURIComponent(window.location.hash.slice(1));
    showPanel(panelMap.has(initialId) ? initialId : "description");
  }

  function buildClassicTabs(projectTabs, description, main, metadata, statusCallout) {
    const originalTabs = new Map(
      Array.from(projectTabs.querySelectorAll(".project-tabs__tab[href^='#']"))
        .map(tab => [tab.hash.slice(1), tab]),
    );
    const originalPanel = projectTabs.querySelector(".project-tabs__panel");
    const contentPanels = Array.from(originalPanel.children).filter(child => child.matches('[data-project-tabs-target~="content"]'));
    const files = contentPanels.find(panel => panel.id === "files");
    const historyPanel = contentPanels.find(panel => panel.id === "history");
    const detailPanels = contentPanels.filter(panel => ![description, files, historyPanel].includes(panel));

    prepareDescriptionPanel(description, main, statusCallout);
    [files, historyPanel, ...detailPanels].filter(Boolean).forEach(panel => panel.classList.add("vertical-tabs__content"));

    const dataPanel = element("div", "vertical-tabs__content");
    dataPanel.id = "data";
    dataPanel.role = "tabpanel";
    dataPanel.tabIndex = -1;
    dataPanel.setAttribute("aria-labelledby", "mobile-data-tab");
    const dataHeading = element("h2", "page-title", "Project details");
    let mobileMetadata = cloneMetadataForMobile(metadata);
    dataPanel.append(dataHeading, mobileMetadata);

    let syncScheduled = false;
    new MutationObserver(() => {
      if (syncScheduled) return;
      syncScheduled = true;
      queueMicrotask(() => {
        const replacement = cloneMetadataForMobile(metadata);
        mobileMetadata.replaceWith(replacement);
        mobileMetadata = replacement;
        syncScheduled = false;
      });
    }).observe(metadata, { childList: true, subtree: true, characterData: true, attributes: true });

    const tabsContainer = element("div", "tabs-container");
    const verticalTabs = element("div", "vertical-tabs");
    const desktop = element("div", "vertical-tabs__tabs");
    const navSection = element("div", "sidebar-section pypi-classic-navigation");
    navSection.append(
      element("h3", "sidebar-section__title", "Navigation"),
      buildNavigation(originalTabs, ["description", "history", ...(files ? ["files"] : [])], false),
    );
    desktop.append(navSection, metadata);

    const panel = element("div", "vertical-tabs__panel");
    panel.append(
      buildNavigation(originalTabs, ["description", "data", "history", ...(files ? ["files"] : [])], true),
      description,
      dataPanel,
      ...[historyPanel, files, ...detailPanels].filter(Boolean),
    );
    verticalTabs.append(desktop, panel);
    tabsContainer.append(verticalTabs);

    projectTabs.removeAttribute("data-controller");
    projectTabs.className = "pypi-classic-project";
    projectTabs.replaceChildren(tabsContainer);

    const panels = Array.from(panel.querySelectorAll(":scope > .vertical-tabs__content"));
    installTabBehavior(projectTabs, panels);
  }

  function initialize() {
    const projectTabs = document.querySelector(".project-tabs[data-controller~='project-tabs']");
    const header = document.querySelector(".banner--project .project-header");
    const description = projectTabs?.querySelector("#description");
    const main = description?.querySelector(".project-description__main");
    const sidebar = description?.querySelector(".project-description__sidebar");

    if (!projectTabs || !header || !description || !main || !sidebar) {
      return;
    }

    const editProjectInclude = sidebar.querySelector('[data-html-include*="edit-project-button"]');
    const keyDates = keyDatesSection(sidebar);
    const statusInfo = extractProjectStatus();
    const summary = buildClassicHeader(header, sidebar, statusInfo);
    buildSummaryStrip(summary, editProjectInclude, projectTabs);
    const metadata = buildClassicMetadata(sidebar, keyDates);
    buildClassicTabs(projectTabs, description, main, metadata, statusInfo.callout);

    document.documentElement.dataset.pypiClassicUi = "true";
  }

  function run() {
    try {
      initialize();
    } finally {
      document.documentElement.removeAttribute("data-pypi-classic-pending");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run, { once: true });
  } else {
    run();
  }
})();
