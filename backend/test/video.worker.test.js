import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("bullmq", () => ({ Worker: vi.fn() }));

const { processVideoJob } = await import("../src/workers/video.worker.js");

const createDependencies = (overrides = {}) => ({
  runProcessImpl: vi.fn().mockResolvedValue(undefined),
  getVideoMetadataImpl: vi.fn().mockResolvedValue({
    duration: 5,
    sourceWidth: 1920,
    sourceHeight: 1080,
  }),
  videoModel: {
    findOneAndUpdate: vi.fn().mockResolvedValue({}),
    findByIdAndUpdate: vi.fn().mockResolvedValue({}),
  },
  fsImpl: { unlink: vi.fn().mockResolvedValue(undefined) },
  ...overrides,
});

describe("video worker processing", () => {
  it("transitions a successful job to ready and cleans up input", async () => {
    const directory = await fs.mkdtemp(
      path.join(os.tmpdir(), "streampulse-worker-"),
    );
    const inputPath = path.join(directory, "input.mp4");
    await fs.writeFile(inputPath, "input");
    const dependencies = createDependencies();

    try {
      await processVideoJob(
        { data: { videoId: "video-id", filePath: inputPath } },
        dependencies,
      );

      expect(dependencies.videoModel.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: "video-id", status: "pending" },
        { $set: { status: "processing" } },
      );
      expect(dependencies.videoModel.findByIdAndUpdate).toHaveBeenCalledWith(
        "video-id",
        expect.objectContaining({
          status: "ready",
          vttPath: expect.any(String),
        }),
      );
      expect(dependencies.fsImpl.unlink).toHaveBeenCalledWith(inputPath);
    } finally {
      await fs.rm(directory, { recursive: true, force: true });
    }
  });

  it("marks a job failed when processing throws and still cleans up input", async () => {
    const inputPath = path.join(os.tmpdir(), "streampulse-worker-input.mp4");
    const processingError = new Error("FFmpeg failed");
    const dependencies = createDependencies({
      runProcessImpl: vi.fn().mockRejectedValue(processingError),
    });

    await expect(
      processVideoJob(
        { data: { videoId: "video-id", filePath: inputPath } },
        dependencies,
      ),
    ).rejects.toThrow("FFmpeg failed");

    expect(dependencies.videoModel.findByIdAndUpdate).toHaveBeenCalledWith(
      "video-id",
      { status: "failed" },
    );
    expect(dependencies.fsImpl.unlink).toHaveBeenCalledWith(inputPath);
  });
});
