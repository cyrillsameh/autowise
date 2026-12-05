// Every request to the server goes through this file.
const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const V1 = BASE + "/api/v1";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = "GET", body, signal } = {}) {
  const opts = { method, credentials: "include", signal, headers: {} };

  if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }

  return send(V1 + path, opts, path.startsWith("/auth/"));
}

// Uploads a photo; the server wants the raw bytes with the image content type.
export function uploadPhoto(file) {
  return send(V1 + "/uploads", { method: "POST", credentials: "include", headers: { "Content-Type": file.type }, body: file });
}

// The buyer's ID card photo (private; only the admin can look at it later).
export function uploadIdPhoto(blob) {
  return send(V1 + "/id-documents", { method: "POST", credentials: "include", headers: { "Content-Type": blob.type }, body: blob });
}

// Loads a private image (needs the login cookie, so an <img src> would not do) and returns a local URL for it.
export async function fetchImage(path) {
  let res;
  try {
    res = await fetch(V1 + path, { credentials: "include" });
  } catch (e) {
    throw new ApiError("Cannot reach the server. Is it running?", 0);
  }
  if (!res.ok) throw new ApiError(res.status === 404 ? "No photo was uploaded" : "You cannot view this photo", res.status);
  return URL.createObjectURL(await res.blob());
}

async function send(url, opts, isAuthCall = false) {
  let res;

  try {
    res = await fetch(url, opts);
  } catch (e) {
    if (e.name === "AbortError") throw e;
    throw new ApiError("Cannot reach the server. Is it running?", 0);
  }

  let data = null;

  try {
    data = await res.json();
  } catch (e) {
    /* empty body */
  }

  if (!res.ok) {
    if (res.status === 401 && !isAuthCall) window.dispatchEvent(new Event("auth:expired"));
    throw new ApiError((data && data.error) || "Request failed (" + res.status + ")", res.status);
  }

  return data;
}

// Car photos: "images/x.jpg" live in the website, "uploads/x.jpg" are served by the API.
export function imageUrl(path) {
  if (!path) return "";
  return path.startsWith("uploads/") ? BASE + "/" + path : "/" + path;
}

export const money = (n) => "EGP " + Number(n || 0).toLocaleString("en-US");
