const multer = require("multer");
const path = require("path");
const fs = require("fs");

const ALLOWED = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

let storage;

if (
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
) {
  const { CloudinaryStorage } = require("multer-storage-cloudinary");
  const { cloudinary } = require("../config/cloudinary");

  storage = new CloudinaryStorage({
    cloudinary,
    params: async () => ({
      folder: "healthsync/profile_photos",
      resource_type: "image",
      transformation: [{ width: 400, height: 400, crop: "fill", gravity: "face" }],
    }),
  });
} else {
  const dir = path.join(__dirname, "..", "uploads", "profile-photos");
  fs.mkdirSync(dir, { recursive: true });

  storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, dir),
    filename: (req, file, cb) => cb(null, `${req.user.userId}-${Date.now()}${ALLOWED[file.mimetype]}`),
  });
}

module.exports = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    ALLOWED[file.mimetype] ? cb(null, true) : cb(new Error("Only JPG, PNG or WebP images are allowed.")),
});