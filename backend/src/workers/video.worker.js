import "dotenv/config";

import { promises as fs } from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import ffmpegPath from "ffmpeg-static";
import ffprobeStatic from "ffprobe-static";
import { Worker } from "bullmq";
import Video from "../modules/video.model.js";
import { createVtt, getSpriteConfig } from "./video.worker.utils.js";

const runProcess = (command, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args);

    child.stderr.on("data", (data) => {
      console.log(`[${command}] ${data.toString().trim()}`);
    });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`${command} exited with code ${code}`));
    });
  });

const getVideoMetadata = (filePath) =>
  new Promise((resolve, reject) => {
    const child = spawn(ffprobeStatic.path, [
      "-v",
      "error",
      "-show_entries",
      "format=duration:stream=width,height",
      "-select_streams",
      "v:0",
      "-of",
      "json",
      filePath,
    ]);

    let output = "";

    child.stdout.on("data", (data) => {
      output += data.toString();
    });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`ffprobe exited with code ${code}`));
        return;
      }

      let metadata;
      try {
        metadata = JSON.parse(output);
      } catch {
        reject(new Error("Unable to parse video metadata"));
        return;
      }

      const duration = Number.parseFloat(metadata.format?.duration);
      const width = Number(metadata.streams?.[0]?.width);
      const height = Number(metadata.streams?.[0]?.height);

      if (
        ![duration, width, height].every(Number.isFinite) ||
        width <= 0 ||
        height <= 0
      ) {
        reject(new Error("Unable to determine video metadata"));
        return;
      }

      resolve({ duration, sourceWidth: width, sourceHeight: height });
    });
  });

export const processVideoJob = async (
  job,
  {
    runProcessImpl = runProcess,
    getVideoMetadataImpl = getVideoMetadata,
    videoModel = Video,
    fsImpl = fs,
  } = {},
) => {
  const { videoId } = job.data;
  const inputPath = job.data.filePath;
  const outputDirectory = path.dirname(inputPath);
  const outputPath = path.join(outputDirectory, `${videoId}.mp4`);
  const spritePath = path.join(outputDirectory, `${videoId}-sprite.jpg`);
  const vttPath = path.join(outputDirectory, `${videoId}.vtt`);
  const spriteFileName = path.basename(spritePath);

  try {
    await videoModel.findOneAndUpdate(
      { _id: videoId, status: "pending" },
      { $set: { status: "processing" } },
    );

    await runProcessImpl(ffmpegPath, [
      "-y",
      "-i",
      inputPath,
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "23",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-movflags",
      "+faststart",
      outputPath,
    ]);

    const { duration, sourceWidth, sourceHeight } =
      await getVideoMetadataImpl(outputPath);
    const spriteConfig = getSpriteConfig(duration, sourceWidth, sourceHeight);

    await runProcessImpl(ffmpegPath, [
      "-y",
      "-i",
      outputPath,
      "-vf",
      `fps=1/${spriteConfig.interval},scale=${spriteConfig.thumbnailWidth}:${spriteConfig.thumbnailHeight},tile=${spriteConfig.columns}x${spriteConfig.rows}`,
      "-frames:v",
      "1",
      spritePath,
    ]);
    await fs.writeFile(
      vttPath,
      createVtt(spriteFileName, duration, spriteConfig),
    );

    await videoModel.findByIdAndUpdate(videoId, {
      videoPath: outputPath,
      spriteSheetPath: spritePath,
      vttPath,
      status: "ready",
    });
  } catch (error) {
    await videoModel.findByIdAndUpdate(videoId, { status: "failed" });
    throw error;
  } finally {
    try {
      await fsImpl.unlink(inputPath);
      console.log(`Deleted temporary input file: ${inputPath}`);
    } catch (error) {
      if (error.code !== "ENOENT") {
        console.error(`Failed to delete input file ${inputPath}:`, error);
      }
    }
  }
};

new Worker("video-processing", async (job) => processVideoJob(job), {
  connection: {
    host: "localhost",
    port: 6379,
    maxRetriesPerRequest: null,
  },
});
