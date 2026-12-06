import client from "prom-client";

export const register = new client.Registry();
client.collectDefaultMetrics({ register, prefix: "streampulse_" });

export const httpDurationSeconds = new client.Histogram({
  name: "streampulse_http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status_code"],
  buckets: [0.05, 0.1, 0.3, 0.5, 1, 2.5, 5],
  registers: [register],
});

export const activeStreamsGauge = new client.Gauge({
  name: "streampulse_active_streams",
  help: "Number of active video stream requests in flight",
  registers: [register],
}); 