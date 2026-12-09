import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

function getCloudinaryConfig() {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw new Error("Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.");
  }
  return {
    cloudName: CLOUDINARY_CLOUD_NAME,
    apiKey: CLOUDINARY_API_KEY,
    apiSecret: CLOUDINARY_API_SECRET,
  };
}

function makeSignature(parameters, apiSecret) {
  const signedText = Object.entries(parameters)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  return createHash("sha1").update(`${signedText}${apiSecret}`).digest("hex");
}

async function resolveFile(file) {
  if (Buffer.isBuffer(file) || file instanceof Uint8Array) return Buffer.from(file);
  if (typeof file !== "string" || !file.trim()) {
    throw new TypeError("Provide a file path or a Buffer to upload.");
  }
  return readFile(file);
}

export async function uploadToCloudinary(file, { folder = "pulseworks", filename } = {}) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  const timestamp = Math.floor(Date.now() / 1000);
  const parameters = { folder, timestamp };
  const signature = makeSignature(parameters, apiSecret);
  const bytes = await resolveFile(file);
  const safeName = filename || (typeof file === "string" ? path.basename(file) : "upload");
  const form = new FormData();

  form.set("file", new Blob([bytes]), safeName);
  form.set("api_key", apiKey);
  form.set("timestamp", String(timestamp));
  form.set("folder", folder);
  form.set("signature", signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/auto/upload`, {
    method: "POST",
    body: form,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.error?.message || "Cloudinary upload failed.");
  }
  return {
    publicId: result.public_id,
    secureUrl: result.secure_url,
    resourceType: result.resource_type,
    format: result.format,
    bytes: result.bytes,
  };
}

export async function deleteFromCloudinary(publicId, { resourceType = "image" } = {}) {
  if (typeof publicId !== "string" || !publicId.trim()) {
    throw new TypeError("A Cloudinary public ID is required.");
  }
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  const timestamp = Math.floor(Date.now() / 1000);
  const parameters = { public_id: publicId, timestamp };
  const signature = makeSignature(parameters, apiSecret);
  const form = new URLSearchParams({
    public_id: publicId,
    api_key: apiKey,
    timestamp: String(timestamp),
    signature,
  });

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${encodeURIComponent(resourceType)}/destroy`,
    { method: "POST", body: form },
  );
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.result !== "ok") {
    throw new Error(result.error?.message || "Cloudinary delete failed.");
  }
  return result;
}
