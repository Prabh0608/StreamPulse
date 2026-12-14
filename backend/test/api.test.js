import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const mocks = vi.hoisted(() => ({
  videoModel: {
    find: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
  },
  queue: { add: vi.fn() },
}));

vi.mock("../src/modules/video.model.js", () => ({ default: mocks.videoModel }));
vi.mock("../src/config/video.queue.js", () => ({ default: mocks.queue }));

const { default: app } = await import("../src/app.js");

describe("backend API", () => {
  let fixtureDirectory;
  let videoPath;
  let spritePath;
  let vttPath;

  beforeAll(async () => {
    fixtureDirectory = await fs.mkdtemp(
      path.join(os.tmpdir(), "streampulse-test-"),
    );
    videoPath = path.join(fixtureDirectory, "video.mp4");
    spritePath = path.join(fixtureDirectory, "sprite.jpg");
    vttPath = path.join(fixtureDirectory, "video.vtt");
    await fs.writeFile(videoPath, Buffer.from("0123456789"));
    await fs.writeFile(spritePath, Buffer.from("jpeg fixture"));
    await fs.writeFile(vttPath, "WEBVTT\n");
  });

  afterAll(async () => {
    await fs.rm(fixtureDirectory, { recursive: true, force: true });
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.queue.add.mockResolvedValue({ id: "job-id" });
  });

  it("lists videos newest first with derived asset URLs", async () => {
    const lean = vi.fn().mockResolvedValue([
      {
        _id: "video-id",
        title: "Demo",
        originalFileName: "demo.mp4",
        status: "ready",
        createdAt: "2026-01-01T00:00:00.000Z",
        spriteSheetPath: spritePath,
        vttPath,
      },
    ]);
    mocks.videoModel.find.mockReturnValue({ sort: () => ({ lean }) });

    const response = await request(app).get("/api/videos");

    expect(response.status).toBe(200);
    expect(response.body[0]).toMatchObject({
      id: "video-id",
      streamUrl: "/api/streaming/video-id",
      spriteUrl: "/api/videos/video-id/sprite",
      vttUrl: "/api/videos/video-id/vtt",
    });
  });

  it("rejects an upload without a video file or title", async () => {
    const missingFile = await request(app)
      .post("/api/videos/upload")
      .field("title", "Demo");
    const missingTitle = await request(app)
      .post("/api/videos/upload")
      .attach("video", Buffer.from("video"), "demo.mp4");

    expect(missingFile.status).toBe(400);
    expect(missingTitle.status).toBe(400);
  });

  it("creates and queues a valid upload", async () => {
    mocks.videoModel.create.mockResolvedValue({
      id: "video-id",
      status: "pending",
    });

    const response = await request(app)
      .post("/api/videos/upload")
      .field("title", "Demo video")
      .attach("video", Buffer.from("video"), "demo.mp4");

    expect(response.status).toBe(202);
    expect(response.body).toMatchObject({
      videoId: "video-id",
      status: "pending",
    });
    expect(mocks.videoModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Demo video",
        originalFileName: "demo.mp4",
        status: "pending",
      }),
    );
    expect(mocks.queue.add).toHaveBeenCalledWith(
      "process-video",
      expect.objectContaining({ videoId: "video-id" }),
    );
  });

  it("serves sprite and VTT assets", async () => {
    mocks.videoModel.findById.mockReturnValue({
      lean: vi.fn().mockResolvedValue({ spriteSheetPath: spritePath, vttPath }),
    });

    const sprite = await request(app).get("/api/videos/video-id/sprite");
    const vtt = await request(app).get("/api/videos/video-id/vtt");

    expect(sprite.status).toBe(200);
    expect(sprite.headers["content-type"]).toContain("image/jpeg");
    expect(vtt.status).toBe(200);
    expect(vtt.text).toContain("WEBVTT");
  });

  it("streams a valid byte range", async () => {
    mocks.videoModel.findById.mockResolvedValue({ videoPath });

    const response = await request(app)
      .get("/api/streaming/video-id")
      .set("Range", "bytes=2-5");

    expect(response.status).toBe(206);
    expect(response.headers["content-range"]).toBe("bytes 2-5/10");
    expect(response.headers["content-length"]).toBe("4");
    expect(response.body.toString()).toBe("2345");
  });
});
