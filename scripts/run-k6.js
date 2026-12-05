const { spawn } = require("node:child_process");
const { mkdirSync } = require("node:fs");
const path = require("node:path");

const profile = process.argv[2];
const validProfiles = new Set(["smoke", "load", "stress", "spike", "soak"]);
if (!validProfiles.has(profile)) {
  console.error("Usage: node scripts/run-k6.js <smoke|load|stress|spike|soak>");
  process.exit(2);
}

const root = path.resolve(__dirname, "..");
const gatewayPort = process.env.PERF_PORT || "3200";
const inventoryPort = process.env.PERF_INVENTORY_PORT || "4201";
const bookingPort = process.env.PERF_BOOKING_PORT || "4202";
const baseUrl = `http://127.0.0.1:${gatewayPort}`;
const artifactsDir = path.join(root, "artifacts");
mkdirSync(artifactsDir, { recursive: true });
const app = spawn(process.execPath, ["src/dev.js"], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    PORT: gatewayPort,
    INVENTORY_PORT: inventoryPort,
    BOOKING_PORT: bookingPort
  }
});
let stopping = false;

async function stopApp() {
  if (stopping) return;
  stopping = true;
  if (app.exitCode === null) {
    const exited = new Promise(resolve => app.once("exit", resolve));
    app.kill("SIGTERM");
    await Promise.race([exited, new Promise(resolve => setTimeout(resolve, 3000))]);
    if (app.exitCode === null) app.kill("SIGKILL");
  }
}

async function waitForGateway() {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (app.exitCode !== null) throw new Error(`Reserva360 exited with code ${app.exitCode}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error("Reserva360 did not become ready on port 3000");
}

async function run() {
  try {
    await waitForGateway();
    const k6 = spawn("k6", [
      "run",
      "-e", `PROFILE=${profile}`,
      "-e", `BASE_URL=${baseUrl}`,
      "--summary-export", path.join(artifactsDir, `k6-${profile}.json`),
      "tests/performance/reserva360.js"
    ], {
      cwd: root,
      stdio: "inherit",
      env: process.env
    });
    const code = await new Promise((resolve, reject) => {
      k6.once("error", reject);
      k6.once("exit", (exitCode, signal) => {
        if (signal) reject(new Error(`k6 exited due to ${signal}`));
        else resolve(exitCode);
      });
    });
    process.exitCode = code;
  } finally {
    await stopApp();
  }
}

process.on("SIGINT", () => { void stopApp(); });
process.on("SIGTERM", () => { void stopApp(); });
run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
