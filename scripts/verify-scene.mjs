import { chromium } from "playwright";

const url = process.env.TARGET_URL ?? "http://localhost:5173";
const viewports = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 }
];

const browser = await chromium.launch();
const page = await browser.newPage();

for (const viewport of viewports) {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);

  const result = await page.evaluate(() => {
    const canvas = document.querySelector("#space");
    const hud = document.querySelector(".hud");
    if (!canvas || !hud) return { ok: false, reason: "missing canvas or hud" };

    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return { ok: false, reason: "missing webgl context" };

    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    const pixels = new Uint8Array(4 * 7);
    const points = [
      [Math.floor(w * 0.5), Math.floor(h * 0.5)],
      [Math.floor(w * 0.25), Math.floor(h * 0.25)],
      [Math.floor(w * 0.75), Math.floor(h * 0.32)],
      [Math.floor(w * 0.18), Math.floor(h * 0.7)],
      [Math.floor(w * 0.84), Math.floor(h * 0.72)],
      [Math.floor(w * 0.48), Math.floor(h * 0.18)],
      [Math.floor(w * 0.52), Math.floor(h * 0.86)]
    ];

    points.forEach(([x, y], index) => {
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels, index * 4);
    });

    const brightness = Array.from({ length: 7 }, (_, index) => {
      const offset = index * 4;
      return pixels[offset] + pixels[offset + 1] + pixels[offset + 2];
    });
    const hudBox = hud.getBoundingClientRect();
    const maxBrightness = Math.max(...brightness);

    return {
      ok: maxBrightness > 8 && hudBox.width > 250 && hudBox.height > 160,
      maxBrightness,
      hud: {
        left: Math.round(hudBox.left),
        top: Math.round(hudBox.top),
        width: Math.round(hudBox.width),
        height: Math.round(hudBox.height)
      }
    };
  });

  await page.screenshot({
    path: `output/playwright/${viewport.name}.png`,
    fullPage: true
  });

  if (!result.ok) {
    throw new Error(`${viewport.name} verification failed: ${JSON.stringify(result)}`);
  }

  console.log(`${viewport.name}: ${JSON.stringify(result)}`);
}

await browser.close();
