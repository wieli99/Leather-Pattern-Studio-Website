// Captures the website screenshots from a running Leather Pattern Studio editor.
// Usage: node tools/screenshots/capture.cjs [editor URL]   (default http://127.0.0.1:5174/)
const path = require("node:path");
const { chromium } = require("playwright");
const projects = require("./projects.cjs");

const url = process.argv[2] ?? "http://127.0.0.1:5174/";
const out = path.join(__dirname, "../../public/images");
const only = process.env.ONLY?.split(",");

async function open(page, doc, name, pan = 45) {
  await page.goto(url);
  await page.getByRole("button", { name: "Open", exact: true }).waitFor();
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const openButton = page.getByRole("button", { name: "Open", exact: true });
  await openButton.waitFor();
  await page.waitForFunction(() => !document.querySelector("button[disabled][title='Open']"));
  await page.evaluate(() => {
    delete window.showOpenFilePicker;
    delete window.showSaveFilePicker;
  });
  const chooser = page.waitForEvent("filechooser");
  await openButton.click();
  await (await chooser).setFiles({ name: `${name}.leather`, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(doc)) });
  try {
    await page.locator(".object-select").first().waitFor({ timeout: 10000 });
  } catch (error) {
    await page.screenshot({ path: `/tmp/failed-${name}.png` });
    const alerts = await page.locator("[role=alert], .status, footer").allInnerTexts();
    throw new Error(`${name} did not open: ${alerts.join(" | ")}`);
  }
  await page.getByRole("button", { name: "Fit", exact: true }).click();
  await page.waitForTimeout(300);
  // Shift the view up so the floating toolbar does not cover the drawing.
  const box = await page.getByLabel("Pattern drawing canvas").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, pan);
  await page.waitForTimeout(300);
}

/** Renders a pencil drawing of the sheath on paper as a "scanned" PNG. */
async function scanImage(page) {
  const { sheathOutline } = projects;
  return page.evaluate((outline) => {
    const pxPerMm = 5, width = 110, height = 262;
    const canvas = document.createElement("canvas");
    canvas.width = width * pxPerMm;
    canvas.height = height * pxPerMm;
    const g = canvas.getContext("2d");
    g.scale(pxPerMm, pxPerMm);
    // Paper with slight shading and fibres.
    const paper = g.createLinearGradient(0, 0, width, height);
    paper.addColorStop(0, "#efe6d2");
    paper.addColorStop(1, "#e2d6bc");
    g.fillStyle = paper;
    g.fillRect(0, 0, width, height);
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(120, 100, 70, ${rand() * 0.06})`;
      g.fillRect(rand() * width, rand() * height, rand() * 1.5, rand() * 0.3);
    }
    // Faint fold crease.
    g.strokeStyle = "rgba(255,255,255,0.35)";
    g.lineWidth = 0.6;
    g.beginPath(); g.moveTo(0, 131); g.lineTo(width, 133); g.stroke();
    // Pencil outline (sketchy double stroke, slightly off the traced line).
    const ox = 20.6, oy = 10.4;
    const pts = outline.map(([x, y]) => [x + ox, y + oy]);
    const pencil = (jitter, alpha) => {
      g.strokeStyle = `rgba(55, 55, 60, ${alpha})`;
      g.lineWidth = 0.45;
      g.lineJoin = "round";
      g.beginPath();
      pts.forEach(([x, y], i) => {
        const prev = pts[(i + pts.length - 1) % pts.length], next = pts[(i + 1) % pts.length];
        const r = outline[i][2] ?? 0;
        const mx = (prev[0] + x) / 2, my = (prev[1] + y) / 2;
        if (i === 0) g.moveTo((pts.at(-1)[0] + x) / 2, (pts.at(-1)[1] + y) / 2);
        else g.lineTo(mx + (rand() - 0.5) * jitter, my + (rand() - 0.5) * jitter);
        g.arcTo(x + (rand() - 0.5) * jitter, y + (rand() - 0.5) * jitter, (x + next[0]) / 2, (y + next[1]) / 2, r);
      });
      g.closePath();
      g.stroke();
    };
    pencil(0.5, 0.75);
    pencil(0.9, 0.35);
    // Stitch marks along the welt.
    g.fillStyle = "rgba(50, 50, 55, 0.7)";
    for (let t = 0; t < 1; t += 0.026) {
      const y = 76 + t * 150, x = 82 - Math.pow(t, 2.4) * 30;
      g.beginPath(); g.ellipse(x - 1.6 + (rand() - 0.5) * 0.4, y, 0.5, 0.35, 0.6, 0, Math.PI * 2); g.fill();
    }
    // Belt slots and handwriting.
    g.strokeStyle = "rgba(55, 55, 60, 0.7)";
    g.lineWidth = 0.4;
    for (const y of [28.5, 46.5]) { g.beginPath(); g.roundRect(34.8, y, 30, 4, 2); g.stroke(); }
    g.fillStyle = "rgba(45, 45, 60, 0.8)";
    g.font = "italic 5px 'Comic Sans MS', 'Segoe Print', cursive";
    g.save(); g.translate(46, 120); g.rotate(-Math.PI / 2); g.fillText("Sheath v2  (3.5\" blade)", -30, 0); g.restore();
    g.font = "italic 3.6px 'Comic Sans MS', cursive";
    g.fillText("welt 6 mm", 70, 112);
    g.fillText("2x  slots", 70, 36);
    // Reference line for calibration.
    g.strokeStyle = "rgba(40, 40, 50, 0.85)";
    g.lineWidth = 0.4;
    g.beginPath(); g.moveTo(8, 250); g.lineTo(58, 250); g.moveTo(8, 247.5); g.lineTo(8, 252.5); g.moveTo(58, 247.5); g.lineTo(58, 252.5); g.stroke();
    g.fillText("50 mm", 26, 247);
    // A coffee ring, as every real pattern has.
    g.strokeStyle = "rgba(140, 95, 50, 0.18)";
    g.lineWidth = 1.6;
    g.beginPath(); g.arc(92, 212, 13, 0.3, 5.6); g.stroke();
    return { url: canvas.toDataURL("image/jpeg", 0.85), width, height };
  }, sheathOutline);
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const shot = async (name, steps) => {
    if (only && !only.includes(name)) return;
    // A fresh context per project keeps autosave recovery prompts out of the shots.
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: "dark" });
    const page = await context.newPage();
    try {
      await steps(page);
    } catch (error) {
      await page.screenshot({ path: `/tmp/failed-${name}.png` });
      throw error;
    }
    // Clicking Fit scrolls the tool rail down to it; scroll back so the rail starts at Select.
    await page.getByRole("button", { name: "Fit", exact: true }).evaluate((fit) => {
      for (let node = fit.parentElement; node; node = node.parentElement) node.scrollTop = 0;
    });
    await page.mouse.move(1270, 790);
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, `${name}.png`) });
    await context.close();
    console.log("captured", name);
  };
  const canvas = (page) => page.getByLabel("Pattern drawing canvas");

  await shot("hero-card-holder", async (page) => {
    const { doc, name } = projects.cardHolder();
    await open(page, doc, name);
    await page.locator(".object-select", { hasText: "Back panel" }).first().click();
    await page.getByRole("button", { name: "Object", exact: true }).click();
  });

  await shot("stitching-snap-pouch", async (page) => {
    const { doc, name } = projects.snapPouch();
    await open(page, doc, name, 75);
    await page.keyboard.down("Control");
  });

  await shot("trace-knife-sheath", async (page) => {
    await page.goto(url);
    const scan = await scanImage(page);
    const { doc, name } = projects.sheath(scan);
    await open(page, doc, name);
  });

  await shot("print-watch-strap", async (page) => {
    const { doc, name } = projects.watchStrap();
    await open(page, doc, name);
    await page.getByRole("tab", { name: "A4", exact: true }).click();
    await page.getByRole("button", { name: "Import 20 mm strap", exact: true }).click();
    await page.getByRole("button", { name: "Fit", exact: true }).click();
  });

  await browser.close();
})();
