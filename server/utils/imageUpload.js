const multer = require("multer");
const sharp = require("sharp");
const AppError = require("./appError");

let activeUploads = 0;
function imageUpload(fields) {
  const fileCount = fields.reduce((sum, field) => sum + field.maxCount, 0);
  const parse = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 3 * 1024 * 1024, files: fileCount, fields: 12,
      parts: fileCount + 13, fieldSize: 8192, fieldNameSize: 64, headerPairs: 100 },
  }).fields(fields);

  return (req, res, next) => {
    if (!req.is("multipart/form-data")) return next();
    if (activeUploads >= 4) return next(new AppError("Uploads are busy. Try again later.", 503));
    activeUploads++;
    // A response closes after completion or disconnection.
    res.once("close", () => { activeUploads--; });
    parse(req, res, err => {
      if (!err) return next();
      const oversized = err.code === "LIMIT_FILE_SIZE" || err.code === "LIMIT_FIELD_VALUE";
      next(new AppError(oversized ? "Upload exceeds the size limit." : "Invalid multipart upload.", oversized ? 413 : 400));
    });
  };
}

async function jpeg(buffer, width, height) {
  const png = buffer.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
  const jpg = buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  const webp = buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  if (!jpg && !png && !webp) throw new AppError("Upload a JPEG, PNG or WebP image.", 415);
  try {
    const image = sharp(buffer, { limitInputPixels: 16000000, failOn: "warning" });
    const meta = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format) || meta.pages > 1) throw new Error();
    return await image.rotate().resize(width, height).jpeg({ quality: 90 }).toBuffer();
  } catch {
    throw new AppError("Invalid image or image dimensions exceed the limit.", 400);
  }
}

module.exports = { imageUpload, jpeg };
