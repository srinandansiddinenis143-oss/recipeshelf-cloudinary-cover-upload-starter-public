import multer from "multer";

export const MAX_COVER_BYTES = 4 * 1024 * 1024; // product limit: 4 MB
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png"]);

export class UnsupportedFileError extends Error {
  constructor() {
    super("Only JPG and PNG cover images are allowed");
    this.name = "UnsupportedFileError";
  }
}

// memoryStorage: bytes stay in req.file.buffer and go straight to Cloudinary.
// Nothing is written to the app server's disk, so covers survive server replacement.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_COVER_BYTES, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return callback(new UnsupportedFileError());
    }
    callback(null, true);
  },
});

export default upload;
