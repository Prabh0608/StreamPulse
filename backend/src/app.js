import express from "express";
import videoUploadRouter from "./modules/video.routes.js";
import streamingRouter from "./modules/streaming.routes.js";
import { register, httpDurationSeconds } from "../metrics.js";

const app = express();

app.get("/metrics", async (req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
});

app.use((req, res, next) => {
  if (req.path === "/metrics") return next();
  const end = httpDurationSeconds.startTimer({ method: req.method });
  res.on("finish", () => {
    const routeLabel = req.route?.path || req.path;
    end({ route: routeLabel, status_code: String(res.statusCode) });
  });
  next();
});

app.use(express.json());
app.use((_req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Range");
  res.setHeader(
    "Access-Control-Expose-Headers",
    "Content-Range,Accept-Ranges,Content-Length",
  );

  if (_req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  return next();
});
app.use("/api/videos", videoUploadRouter);
app.use("/api/streaming", streamingRouter);

export default app;
