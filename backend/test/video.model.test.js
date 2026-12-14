import { describe, expect, it } from "vitest";
import Video from "../src/modules/video.model.js";

const validVideo = {
  title: "  Demo video  ",
  originalFileName: " demo.mp4 ",
  videoPath: " /tmp/demo.mp4 ",
};

describe("Video model", () => {
  it("applies defaults and trims string fields", () => {
    const video = new Video(validVideo);

    expect(video.validateSync()).toBeUndefined();
    expect(video.title).toBe("Demo video");
    expect(video.originalFileName).toBe("demo.mp4");
    expect(video.videoPath).toBe("/tmp/demo.mp4");
    expect(video.status).toBe("pending");
    expect(video.createdAt).toBeInstanceOf(Date);
  });

  it("requires the core video fields", () => {
    const error = new Video().validateSync();

    expect(error.errors.title).toBeDefined();
    expect(error.errors.originalFileName).toBeDefined();
    expect(error.errors.videoPath).toBeDefined();
  });

  it("rejects unsupported statuses", () => {
    const error = new Video({
      ...validVideo,
      status: "uploaded",
    }).validateSync();

    expect(error.errors.status).toBeDefined();
  });
});
