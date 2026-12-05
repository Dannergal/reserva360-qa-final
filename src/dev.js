const { spawn } = require("child_process");
const path = require("path");
const children = [];
const inventoryPort = process.env.INVENTORY_PORT || "4001";
const bookingPort = process.env.BOOKING_PORT || "4002";
const gatewayPort = process.env.PORT || "3000";
const services = [
  ["inventory", { INVENTORY_PORT: inventoryPort }],
  ["booking", { BOOKING_PORT: bookingPort, INVENTORY_URL: `http://127.0.0.1:${inventoryPort}` }],
  ["gateway", {
    PORT: gatewayPort,
    INVENTORY_URL: `http://127.0.0.1:${inventoryPort}`,
    BOOKING_URL: `http://127.0.0.1:${bookingPort}`
  }]
];

for (const [file, env] of services) {
  const child = spawn(process.execPath, [path.join(__dirname, `${file}.js`)], {
    stdio: "inherit", env: { ...process.env, ...env }
  });
  children.push(child);
}
function shutdown() {
  children.forEach(child => child.kill("SIGTERM"));
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
