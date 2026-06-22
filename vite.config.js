import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import crypto from "node:crypto";
import path from "node:path";

const boardDataPath = path.resolve("data", "board.json");
const uploadsDir = path.resolve("public", "uploads");
const allowedImageTypes = new Set([
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/svg+xml",
  "image/webp",
]);
const imageExtensions = new Map([
  ["image/gif", ".gif"],
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/svg+xml", ".svg"],
  ["image/webp", ".webp"],
]);

function sendJson(response, statusCode, data) {
  response.statusCode = statusCode;
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify(data));
}

async function readRequestBody(request) {
  const chunks = [];

  for await (const chunk of request) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks).toString("utf8");
}

function parseDataUrl(dataUrl) {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error("Invalid image data");
  }

  const [, mimeType, base64] = match;
  if (!allowedImageTypes.has(mimeType)) {
    throw new Error("Unsupported image type");
  }

  return {
    buffer: Buffer.from(base64, "base64"),
    extension: imageExtensions.get(mimeType),
  };
}

function localBoardStoragePlugin() {
  return {
    name: "local-board-storage",
    configureServer(server) {
      server.middlewares.use("/api/upload", async (request, response) => {
        try {
          if (request.method !== "POST") {
            sendJson(response, 405, { error: "Method not allowed" });
            return;
          }

          const body = await readRequestBody(request);
          const uploadData = JSON.parse(body);
          const { buffer, extension } = parseDataUrl(uploadData.dataUrl);
          const fileName = `${Date.now()}-${crypto.randomUUID()}${extension}`;

          await mkdir(uploadsDir, { recursive: true });
          await writeFile(path.join(uploadsDir, fileName), buffer);
          sendJson(response, 200, { url: `/uploads/${fileName}` });
        } catch (error) {
          sendJson(response, 500, { error: error.message });
        }
      });

      server.middlewares.use("/api/board", async (request, response) => {
        try {
          if (request.method === "GET") {
            const savedBoard = await readFile(boardDataPath, "utf8").catch(
              () => "{}",
            );
            sendJson(response, 200, JSON.parse(savedBoard));
            return;
          }

          if (request.method === "POST") {
            const body = await readRequestBody(request);
            const boardData = JSON.parse(body);

            await mkdir(path.dirname(boardDataPath), { recursive: true });
            await writeFile(
              boardDataPath,
              `${JSON.stringify(boardData, null, 2)}\n`,
              "utf8",
            );
            sendJson(response, 200, { ok: true });
            return;
          }

          sendJson(response, 405, { error: "Method not allowed" });
        } catch (error) {
          sendJson(response, 500, { error: error.message });
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localBoardStoragePlugin()],
});
