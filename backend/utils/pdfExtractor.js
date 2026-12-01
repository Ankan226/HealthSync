"use strict";

const fs = require("fs");
const path = require("path");
const pdfParse = require("pdf-parse");

function isMostlyGarbled(text) {
  const str = String(text || "").trim();
  if (!str) return true;

  const replacementCount = (str.match(/\uFFFD/g) || []).length;
  const nonAsciiCount = (str.match(/[^\x09\x0A\x0D\x20-\x7E\u0900-\u097F\u20B9]/g) || []).length;
  const ratio = (replacementCount + nonAsciiCount) / Math.max(str.length, 1);

  return ratio > 0.25;
}

async function extractTextFromBuffer(buffer, mimeType = "", fileName = "") {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    return "";
  }

  const ext = path.extname(fileName || "").toLowerCase();
  const isPdf = mimeType === "application/pdf" || ext === ".pdf";

  if (isPdf) {
    try {
      const parsed = await pdfParse(buffer);
      const text = String(parsed?.text || "")
        .replace(/\r\n/g, "\n")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

      if (text.length >= 25 && !isMostlyGarbled(text)) {
        return text;
      }
      return text;
    } catch (err) {
      console.warn("[PDF Extractor] pdf-parse failed:", err.message);
      return "";
    }
  }


  return buffer
    .toString("utf8")
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .trim();
}

async function extractTextFromFile(filePath, mimeType = "") {
  if (!filePath || !fs.existsSync(filePath)) {
    return "";
  }
  const buffer = fs.readFileSync(filePath);
  return extractTextFromBuffer(buffer, mimeType, filePath);
}

module.exports = {
  extractTextFromBuffer,
  extractTextFromFile,
  isMostlyGarbled,
};