import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  vus: 1,
  duration: "15s",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<800"],
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const STREAM_PATH = __ENV.STREAM_PATH || "/api/streaming/6b1124858f6b37a5a76899ba";

export default function () {
  const res = http.get(`${BASE_URL}${STREAM_PATH}`, {
    headers: {
      Range: "bytes=0-1048575",
    },
    tags: { route: "video_stream_range" },
  });

  check(res, {
    "status is 206 or 200": (r) => r.status === 206 || r.status === 200,
  });

  sleep(0.1);
}