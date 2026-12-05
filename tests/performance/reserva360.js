import http from "k6/http";
import { check, group } from "k6";
import { Trend } from "k6/metrics";

const baseUrl = __ENV.BASE_URL || "http://127.0.0.1:3000";
const profile = __ENV.PROFILE || "smoke";
const bookingDuration = new Trend("booking_duration", true);
const profiles = {
  smoke: {
    scenarios: { smoke: { executor: "constant-vus", vus: 1, duration: "1m" } },
    thresholds: {
      http_req_failed: ["rate<0.01"],
      "http_req_duration{request_type:rooms}": ["p(95)<800"],
      booking_duration: ["p(95)<1500"],
      checks: ["rate>0.99"]
    }
  },
  load: {
    scenarios: {
      load: {
        executor: "ramping-vus",
        startVUs: 1,
        stages: [{ duration: "1m", target: 5 }, { duration: "2m", target: 20 }, { duration: "2m", target: 20 }, { duration: "1m", target: 0 }]
      }
    },
    thresholds: {
      http_req_failed: ["rate<0.01"],
      "http_req_duration{request_type:rooms}": ["p(95)<800"],
      booking_duration: ["p(95)<1500"],
      checks: ["rate>0.99"]
    }
  },
  stress: {
    scenarios: {
      stress: {
        executor: "ramping-vus",
        startVUs: 1,
        stages: [{ duration: "1m", target: 10 }, { duration: "1m", target: 30 }, { duration: "1m", target: 50 }, { duration: "2m", target: 50 }, { duration: "1m", target: 0 }]
      }
    },
    thresholds: {
      http_req_failed: ["rate<0.05"],
      "http_req_duration{request_type:rooms}": ["p(95)<2000"],
      booking_duration: ["p(95)<3000"],
      checks: ["rate>0.95"]
    }
  },
  spike: {
    scenarios: {
      spike: {
        executor: "ramping-vus",
        startVUs: 1,
        stages: [{ duration: "30s", target: 5 }, { duration: "10s", target: 40 }, { duration: "1m", target: 40 }, { duration: "10s", target: 5 }, { duration: "30s", target: 0 }]
      }
    },
    thresholds: {
      http_req_failed: ["rate<0.05"],
      "http_req_duration{request_type:rooms}": ["p(95)<2000"],
      booking_duration: ["p(95)<3000"],
      checks: ["rate>0.95"]
    }
  },
  soak: {
    scenarios: { soak: { executor: "constant-vus", vus: 10, duration: "15m" } },
    thresholds: {
      http_req_failed: ["rate<0.02"],
      "http_req_duration{request_type:rooms}": ["p(95)<1200"],
      booking_duration: ["p(95)<2000"],
      checks: ["rate>0.98"]
    }
  }
};

if (!profiles[profile]) {
  throw new Error(`Unknown PROFILE "${profile}". Choose smoke, load, stress, spike, or soak.`);
}

export const options = profiles[profile];

export default function () {
  group("Consulta de disponibilidad", () => {
    const rooms = http.get(`${baseUrl}/api/inventory/rooms`, { tags: { request_type: "rooms" } });
    check(rooms, { "GET habitaciones responde 200": response => response.status === 200 });

    const availability = http.get(`${baseUrl}/api/inventory/rooms/R101/availability`, {
      tags: { request_type: "availability" }
    });
    check(availability, {
      "consulta disponibilidad responde 200": response => response.status === 200
    });
  });

  group("Creación de reserva", () => {
    const response = http.post(
      `${baseUrl}/api/bookings/bookings`,
      JSON.stringify({ customerName: `Carga ${__VU}-${__ITER}`, roomId: "R101", nights: 1 }),
      { headers: { "content-type": "application/json" }, tags: { request_type: "booking" }, responseCallback: http.expectedStatuses(201, 409) }
    );
    bookingDuration.add(response.timings.duration);
    check(response, {
      "reserva confirmada o conflicto de inventario esperado": result => result.status === 201 || result.status === 409
    });
  });
}
