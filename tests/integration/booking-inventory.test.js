const assert = require("node:assert/strict");
const { afterEach, beforeEach, test } = require("node:test");
const { startMockInventory, startService, stopService, unusedPort } = require("../helpers/service");

let inventory;
let booking;
let bookingUrl;
let calls;
let availabilityStatus;
let availabilityBody;
let reserveStatus;
let reserveBody;

function respond(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

beforeEach(async () => {
  calls = [];
  availabilityStatus = 200;
  availabilityBody = { roomId: "R101", available: true, checkedAt: "2026-01-01T00:00:00.000Z" };
  reserveStatus = 200;
  reserveBody = { roomId: "R101", reserved: true, status: "HELD" };
  inventory = await startMockInventory((req, res) => {
    calls.push(`${req.method} ${req.url}`);
    if (req.method === "GET" && req.url.endsWith("/availability")) {
      return respond(res, availabilityStatus, availabilityBody);
    }
    if (req.method === "POST" && req.url.endsWith("/reserve")) {
      return respond(res, reserveStatus, reserveBody);
    }
    respond(res, 404, { error: { code: "ROOM_NOT_FOUND", message: "Habitación no encontrada" } });
  });
  const port = await unusedPort();
  booking = await startService("booking.js", {
    BOOKING_PORT: String(port),
    INVENTORY_URL: inventory.url
  });
  bookingUrl = `http://127.0.0.1:${port}`;
});

afterEach(async () => {
  await stopService(booking);
  if (inventory?.server.listening) {
    await new Promise(resolve => inventory.server.close(resolve));
  }
});

function validRequest(overrides = {}) {
  return {
    customerName: "Ana Pérez",
    roomId: "R101",
    nights: 2,
    ...overrides
  };
}

async function createBooking(payload) {
  return fetch(`${bookingUrl}/bookings`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
}

test("confirma una reserva solo después de consultar y reservar inventario", async () => {
  const response = await createBooking(validRequest());
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.data.status, "CONFIRMED");
  assert.equal(body.data.roomId, "R101");
  assert.deepEqual(calls, ["GET /rooms/R101/availability", "POST /rooms/R101/reserve"]);
});

test("rechaza una habitación no disponible sin intentar reservarla", async () => {
  availabilityBody = { ...availabilityBody, available: false };

  const response = await createBooking(validRequest());
  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.error.code, "ROOM_UNAVAILABLE");
  assert.deepEqual(calls, ["GET /rooms/R101/availability"]);
});

test("propaga de forma controlada una habitación inexistente", async () => {
  availabilityStatus = 404;
  availabilityBody = { error: { code: "ROOM_NOT_FOUND", message: "Habitación no encontrada" } };

  const response = await createBooking(validRequest({ roomId: "R999" }));
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.error.code, "ROOM_NOT_FOUND");
  assert.deepEqual(calls, ["GET /rooms/R999/availability"]);
});

test("rechaza datos inválidos antes de llamar a Inventory API", async () => {
  const response = await createBooking(validRequest({ nights: 0 }));
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error.code, "VALIDATION_ERROR");
  assert.deepEqual(calls, []);
});

test("devuelve un error controlado si Inventory API no está disponible", async () => {
  await new Promise(resolve => inventory.server.close(resolve));

  const response = await createBooking(validRequest());
  const body = await response.json();
  const bookingsResponse = await fetch(`${bookingUrl}/bookings`);
  const bookings = await bookingsResponse.json();

  assert.equal(response.status, 503);
  assert.equal(body.error.code, "INVENTORY_SERVICE_UNAVAILABLE");
  assert.deepEqual(bookings.data, []);
});

test("una reserva rechazada por inventario no crea una reserva confirmada", async () => {
  reserveStatus = 409;
  reserveBody = { error: { code: "ROOM_UNAVAILABLE", message: "Habitación no disponible" } };

  const response = await createBooking(validRequest());
  const body = await response.json();
  const bookings = await (await fetch(`${bookingUrl}/bookings`)).json();

  assert.equal(response.status, 409);
  assert.equal(body.error.code, "ROOM_UNAVAILABLE");
  assert.deepEqual(bookings.data, []);
});
