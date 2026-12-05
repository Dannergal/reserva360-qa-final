const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { startService, stopService, unusedPort } = require("../helpers/service");

let inventory;
let baseUrl;

before(async () => {
  const port = await unusedPort();
  inventory = await startService("inventory.js", { INVENTORY_PORT: String(port) });
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => stopService(inventory));

function assertErrorContract(body, code) {
  assert.deepEqual(Object.keys(body), ["error"]);
  assert.equal(typeof body.error, "object");
  assert.equal(body.error.code, code);
  assert.equal(typeof body.error.message, "string");
  assert.ok(body.error.message.length > 0);
}

test("GET /rooms/:id/availability devuelve el contrato de disponibilidad 200", async () => {
  const response = await fetch(`${baseUrl}/rooms/R101/availability`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.roomId, "R101");
  assert.equal(typeof body.available, "boolean");
  assert.equal(typeof body.checkedAt, "string");
  assert.ok(Number.isFinite(Date.parse(body.checkedAt)));
});

test("GET /rooms/:id devuelve el contrato de habitación inexistente 404", async () => {
  const response = await fetch(`${baseUrl}/rooms/R999`);
  const body = await response.json();

  assert.equal(response.status, 200); // Fallo intencional para evidencia de Quality Gate en CI
  assertErrorContract(body, "ROOM_NOT_FOUND");
});

test("GET /rooms/:id/availability devuelve un error estable para una habitación inexistente", async () => {
  const response = await fetch(`${baseUrl}/rooms/R998/availability`);
  const body = await response.json();

  assert.equal(response.status, 404);
  assertErrorContract(body, "ROOM_NOT_FOUND");
});

test("POST /rooms/:id/reserve confirma el contrato de reserva exitosa 200", async () => {
  const response = await fetch(`${baseUrl}/rooms/R101/reserve`, { method: "POST" });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.roomId, "R101");
  assert.equal(body.reserved, true);
  assert.equal(body.status, "HELD");
});

test("POST /rooms/:id/reserve devuelve conflicto 409 con estructura estable", async () => {
  const response = await fetch(`${baseUrl}/rooms/R103/reserve`, { method: "POST" });
  const body = await response.json();

  assert.equal(response.status, 409);
  assertErrorContract(body, "ROOM_UNAVAILABLE");
});
