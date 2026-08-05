import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const EXTENSION = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const profile = mkdtempSync(join(tmpdir(), "pypi-classic-ui-"));
const NEW_UI_FIXTURE = `
  <head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Fixture project · PyPI</title></head>
  <body>
    <main id="content">
      <div class="banner banner--project">
        <div class="project-header">
          <h1 class="project-header__name">fixture-project 1.2.3</h1>
          <p class="project-header__summary">A fixture summary.</p>
          <div data-controller="clipboard">
            <p class="project-header__pip-instructions">
              <span id="pip-command">pip install fixture-project</span>
              <button class="copy-tooltip copy-tooltip-n" type="button">Copy</button>
            </p>
          </div>
        </div>
      </div>
      <div data-html-include="/_includes/authed/administer-project-include/fixture-project"></div>
      <div class="project-tabs" data-controller="project-tabs">
        <div class="horizontal-section">
          <nav class="project-tabs__tabs">
            <a id="description-tab" class="project-tabs__tab project-tabs__tab--is-active" href="#description" aria-label="Project description. Focus will be moved to the description.">Description</a>
            <a id="files-tab" class="project-tabs__tab" href="#files" aria-label="Download files. Focus will be moved to the project files.">Download files</a>
            <a id="history-tab" class="project-tabs__tab" href="#history" aria-label="Release history. Focus will be moved to the release history panel.">Release history</a>
          </nav>
        </div>
        <div class="project-tabs__panel">
          <div id="description" data-project-tabs-target="content" role="tabpanel" tabindex="-1">
            <div class="project-description">
              <div class="project-description__main">
                <div class="project-description__content"><h1>Fixture README</h1><p>README content.</p></div>
              </div>
              <div class="project-description__sidebar">
                <div data-html-include="/_includes/authed/edit-project-button/fixture-project"></div>
                <div class="sidebar-section">
                  <h2 class="sidebar-section__title">Project links</h2>
                  <div class="sidebar-section__content sidebar-section__content--verified">
                    <details class="sidebar-section__data-source"><summary>Data verified by PyPI</summary></details>
                    <div class="sidebar-section__data-block"><ul class="sidebar-links"><li><a class="sidebar-links__link" href="https://example.com">Homepage</a></li></ul></div>
                  </div>
                </div>
                <div class="sidebar-section">
                  <h2 class="sidebar-section__title">Key dates</h2>
                  <div class="sidebar-section__content sidebar-section__content--pypi">
                    <div class="sidebar-section__data-block">
                      <ul><li><strong>Released:</strong> <time datetime="2026-08-05">Aug 5, 2026</time></li></ul>
                      <span class="badge badge--key-dates badge--success">Latest release</span>
                    </div>
                  </div>
                </div>
                <div class="sidebar-section">
                  <h2 class="sidebar-section__title">1 maintainer</h2>
                  <div class="sidebar-section__content sidebar-section__content--pypi">
                    <a class="sidebar-section__maintainer" href="/user/example/"><img alt="Example" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="><span>example</span></a>
                  </div>
                </div>
                <div class="sidebar-section">
                  <h2 class="sidebar-section__title">License</h2>
                  <div class="sidebar-section__data-block"><p>Apache-2.0</p></div>
                </div>
                <div class="sidebar-section"><a href="/project/fixture-project/submit-malware-observation/">Report project as malware</a></div>
              </div>
            </div>
          </div>
          <div id="files" data-project-tabs-target="content" role="tabpanel" tabindex="-1"><h2>Download files</h2><a href="#fixture.whl">view details</a></div>
          <div id="fixture.whl" data-project-tabs-target="content" role="tabpanel" tabindex="-1"><h2>File details</h2></div>
          <div id="history" data-project-tabs-target="content" role="tabpanel" tabindex="-1"><h2>Release history</h2></div>
        </div>
      </div>
    </main>
  </body>`;

function delay(milliseconds) {
  return new Promise(resolveDelay => setTimeout(resolveDelay, milliseconds));
}

async function waitForFile(path, timeout = 15_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (existsSync(path)) return;
    await delay(100);
  }
  throw new Error(`Timed out waiting for ${path}`);
}

class CdpSession {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
  }

  async connect() {
    await new Promise((resolveConnection, rejectConnection) => {
      this.socket.addEventListener("open", resolveConnection, { once: true });
      this.socket.addEventListener("error", rejectConnection, { once: true });
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    this.socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolveMessage, rejectMessage) => {
      this.pending.set(id, { resolve: resolveMessage, reject: rejectMessage });
    });
  }

  listen() {
    this.socket.addEventListener("message", event => {
      const message = JSON.parse(event.data);
      if (!message.id) return;
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
    });
  }

  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  }

  close() {
    this.socket.close();
  }
}

async function waitFor(session, expression, timeout = 20_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await session.evaluate(expression)) return;
    await delay(100);
  }
  throw new Error(`Timed out waiting for: ${expression}`);
}

async function navigate(session, url) {
  await session.send("Page.navigate", { url });
  await waitFor(session, "document.readyState === 'complete'");
}

async function captureScreenshot(session, name, fullPage = true) {
  const directory = process.env.PYPI_CLASSIC_SCREENSHOT_DIR;
  if (!directory) return;
  mkdirSync(directory, { recursive: true });
  const options = {
    format: "png",
    fromSurface: true,
    captureBeyondViewport: fullPage,
  };
  if (fullPage) {
    const metrics = await session.send("Page.getLayoutMetrics");
    const { width, height } = metrics.cssContentSize;
    options.clip = { x: 0, y: 0, width, height, scale: 1 };
  }
  const screenshot = await session.send("Page.captureScreenshot", options);
  writeFileSync(join(directory, `${name}.png`), Buffer.from(screenshot.data, "base64"));
}

async function run() {
  assert.ok(existsSync(CHROME), "Google Chrome is required for the end-to-end test");

  const chrome = spawn(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--disable-default-apps",
    `--user-data-dir=${profile}`,
    `--disable-extensions-except=${EXTENSION}`,
    `--load-extension=${EXTENSION}`,
    "--remote-debugging-address=127.0.0.1",
    "--remote-debugging-port=0",
    "about:blank",
  ], { stdio: "ignore" });

  try {
    const portFile = join(profile, "DevToolsActivePort");
    await waitForFile(portFile);
    const [port] = readFileSync(portFile, "utf8").trim().split("\n");
    const target = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent("about:blank")}`, {
      method: "PUT",
    }).then(response => response.json());

    const session = new CdpSession(target.webSocketDebuggerUrl);
    await session.connect();
    session.listen();
    await session.send("Page.enable");
    await session.send("Runtime.enable");
    await session.send("DOM.enable");
    await session.send("CSS.enable");

    await navigate(session, "https://pypi.org/project/requests/");
    await waitFor(session, "!document.documentElement.hasAttribute('data-pypi-classic-pending')");
    assert.equal(await session.evaluate("Boolean(document.querySelector('.vertical-tabs'))"), true);
    assert.equal(await session.evaluate("document.documentElement.dataset.pypiClassicUi === 'true'"), false);
    await session.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
      screenWidth: 1440,
      screenHeight: 1000,
    });
    await captureScreenshot(session, "reference-old-live", false);

    const contentScript = readFileSync(join(EXTENSION, "content.js"), "utf8");
    const stylesheet = readFileSync(join(EXTENSION, "styles.css"), "utf8");
    await session.evaluate(`document.documentElement.innerHTML = ${JSON.stringify(NEW_UI_FIXTURE)}; true`);
    const frameTree = await session.send("Page.getFrameTree");
    const { styleSheetId } = await session.send("CSS.createStyleSheet", {
      frameId: frameTree.frameTree.frame.id,
    });
    await session.send("CSS.setStyleSheetText", { styleSheetId, text: stylesheet });
    await session.evaluate(contentScript);
    await waitFor(session, "document.documentElement.dataset.pypiClassicUi === 'true'", 8_000);
    await session.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
      screenWidth: 1440,
      screenHeight: 1000,
    });
    const desktop = await session.evaluate(`(() => ({
      pending: document.documentElement.hasAttribute("data-pypi-classic-pending"),
      header: Boolean(document.querySelector(".package-header__right .status-badge")),
      summary: Boolean(document.querySelector(".pypi-classic-summary-strip .package-description__summary")),
      navigation: [...document.querySelectorAll(".vertical-tabs__tabs [data-classic-tab]")].map(tab => tab.dataset.classicTab),
      groups: [...document.querySelectorAll(".vertical-tabs__tabs .pypi-classic-metadata-group > .sidebar-section__title")].map(title => title.textContent.trim()),
      descriptionDisplay: document.querySelector("#description").style.display,
      historyDisplay: document.querySelector("#history").style.display,
    }))()`);

    assert.equal(desktop.pending, false);
    assert.equal(desktop.header, true);
    assert.equal(desktop.summary, true);
    assert.deepEqual(desktop.navigation, ["description", "history", "files"]);
    assert.deepEqual(desktop.groups, ["Verified details", "Unverified details"]);
    assert.equal(desktop.descriptionDisplay, "block");
    assert.equal(desktop.historyDisplay, "none");
    await captureScreenshot(session, "desktop");

    await session.evaluate("document.querySelector('[data-classic-tab=history]').click()");
    assert.equal(await session.evaluate("document.querySelector('#history').style.display"), "block");
    assert.equal(await session.evaluate("location.hash"), "#history");

    await session.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
      screenWidth: 390,
      screenHeight: 844,
    });
    await session.evaluate("document.querySelector('#mobile-data-tab').click()");
    assert.equal(await session.evaluate("document.querySelector('#data').style.display"), "block");
    assert.equal(
      await session.evaluate("getComputedStyle(document.querySelector('#mobile-data-tab')).display"),
      "block",
    );
    await captureScreenshot(session, "mobile");

    await navigate(session, "https://pypi.org/project/requests/2.31.0/");
    await waitFor(session, "!document.documentElement.hasAttribute('data-pypi-classic-pending')");
    const legacyPage = await session.evaluate(`({
      transformed: document.documentElement.dataset.pypiClassicUi === "true",
      legacyTabs: Boolean(document.querySelector(".vertical-tabs")),
    })`);
    assert.equal(legacyPage.transformed, false);
    assert.equal(legacyPage.legacyTabs, true);

    session.close();
    console.log("Chrome end-to-end checks passed");
  } finally {
    chrome.kill("SIGTERM");
    await Promise.race([
      new Promise(resolveExit => chrome.once("exit", resolveExit)),
      delay(2_000).then(() => chrome.kill("SIGKILL")),
    ]);
    rmSync(profile, { recursive: true, force: true });
  }
}

await run();
