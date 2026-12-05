const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { startService, stopService, unusedPort } = require("../helpers/service");

let inventory;
let booking;
let inventoryUrl;
let bookingUrl;

before(async () => {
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

after(async () => {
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
