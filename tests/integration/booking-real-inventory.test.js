const assert = require("node:assert/strict");
const { afterEach, beforeEach, test } = require("node:test");
const { startService, stopService, unusedPort } = require("../helpers/service");

let inventory;
let booking;
let inventoryUrl;
let bookingUrl;

beforeEach(async () => {
  const inventoryPort = await unusedPort();
  inventoryUrl = `http://127.0.0.1:${inventoryPort}`;
  inventory = await startService("inventory.js", { INVENTORY_PORT: String(inventoryPort) });

  const bookingPort = await unusedPort();
  bookingUrl = `http://127.0.0.1:${bookingPort}`;
  booking = await startService("booking.js", {
    BOOKING_PORT: String(bookingPort),
    INVENTORY_URL: inventoryUrl
  });
});

afterEach(async () => {
  await stopService(booking);
  await stopService(inventory);
});

test("Booking API reserva una habitación en Inventory API real y registra la confirmación", async () => {
  const initialAvailability = await fetch(`${inventoryUrl}/rooms/R101/availability`).then(response => response.json());
  assert.equal(initialAvailability.available, true);

  const response = await fetch(`${bookingUrl}/bookings`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ customerName: "Prueba de integración", roomId: "R101", nights: 2 })
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.data.status, "CONFIRMED");

  const finalAvailability = await fetch(`${inventoryUrl}/rooms/R101/availability`).then(result => result.json());
  const bookings = await fetch(`${bookingUrl}/bookings`).then(result => result.json());
  assert.equal(finalAvailability.available, false);
  assert.equal(bookings.data.length, 1);
  assert.equal(bookings.data[0].roomId, "R101");
});

test("dos solicitudes simultáneas a la misma habitación confirman solo una reserva", async () => {
  const payload = JSON.stringify({ customerName: "Prueba concurrente", roomId: "R101", nights: 1 });
  const responses = await Promise.all([
    fetch(`${bookingUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload
    }),
    fetch(`${bookingUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload
    })
  ]);
  const results = await Promise.all(responses.map(async response => ({
    status: response.status,
    body: await response.json()
  })));

  assert.deepEqual(results.map(result => result.status).sort(), [201, 409]);
  assert.equal(results.find(result => result.status === 201).body.data.status, "CONFIRMED");

  const availability = await fetch(`${inventoryUrl}/rooms/R101/availability`).then(response => response.json());
  const bookings = await fetch(`${bookingUrl}/bookings`).then(response => response.json());
  assert.equal(availability.available, false);
  assert.equal(bookings.data.length, 1);
  assert.equal(bookings.data[0].roomId, "R101");
});
