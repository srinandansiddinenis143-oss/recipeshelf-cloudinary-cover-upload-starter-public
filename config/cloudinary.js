import { v2 as cloudinary } from "cloudinary";

// Credentials are read from the server environment only; never sent to a client.
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export const COVER_FOLDER = "recipeshelf/covers";

export class MediaServiceError extends Error {
  constructor(cause) {
    super("Media service failed");
    this.name = "MediaServiceError";
    this.cause = cause;
  }
}

// Wrap the callback-based upload_stream in a Promise and feed it the Buffer.
export function uploadCoverBuffer(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: COVER_FOLDER, resource_type: "image" },
      (error, result) => {
        if (error) return reject(new MediaServiceError(error));
        resolve({ secureUrl: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(buffer);
  });
}

export async function deleteCover(publicId) {
  return cloudinary.uploader.destroy(publicId, { resource_type: "image" });
}
