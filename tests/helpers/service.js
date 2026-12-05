const { spawn } = require("node:child_process");
const net = require("node:net");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");

async function unusedPort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

async function startService(file, env) {
  const child = spawn(process.execPath, [path.join(root, "src", file)], {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let output = "";
  child.stdout.on("data", chunk => { output += chunk; });
  child.stderr.on("data", chunk => { output += chunk; });

  const port = Number(env.INVENTORY_PORT || env.BOOKING_PORT);
  const healthUrl = `http://127.0.0.1:${port}/health`;
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`${file} exited before readiness:\n${output}`);
    try {
      const response = await fetch(healthUrl);
      if (response.ok) return child;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  child.kill("SIGTERM");
  throw new Error(`${file} did not become ready:\n${output}`);
}

async function stopService(child) {
  if (!child || child.exitCode !== null) return;
  const exited = new Promise(resolve => child.once("exit", resolve));
  child.kill("SIGTERM");
  await Promise.race([exited, new Promise(resolve => setTimeout(resolve, 2000))]);
  if (child.exitCode === null) child.kill("SIGKILL");
}

async function startMockInventory(handler) {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address();
  server.close();

  const http = require("node:http");
  const app = http.createServer(handler);
  await new Promise((resolve, reject) => {
    app.once("error", reject);
    app.listen(port, "127.0.0.1", resolve);
  });
  return { server: app, url: `http://127.0.0.1:${port}` };
}

module.exports = { startService, startMockInventory, stopService, unusedPort };
