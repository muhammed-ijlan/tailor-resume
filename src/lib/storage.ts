import { BASE_RESUME } from "./baseResume";
import type { Resume, TailoredVersion } from "./types";

const BASE_KEY = "cv-tailor:base-resume";
const VERSIONS_KEY = "cv-tailor:versions";

/** Everything lives in the browser. No account, no server-side storage, no cap. */

export function loadBaseResume(): Resume {
  if (typeof window === "undefined") return BASE_RESUME;
  try {
    const raw = window.localStorage.getItem(BASE_KEY);
    return raw ? (JSON.parse(raw) as Resume) : BASE_RESUME;
  } catch {
    return BASE_RESUME;
  }
}

export function saveBaseResume(resume: Resume) {
  window.localStorage.setItem(BASE_KEY, JSON.stringify(resume));
}

export function loadVersions(): TailoredVersion[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(VERSIONS_KEY);
    return raw ? (JSON.parse(raw) as TailoredVersion[]) : [];
  } catch {
    return [];
  }
}

export function saveVersions(versions: TailoredVersion[]) {
  window.localStorage.setItem(VERSIONS_KEY, JSON.stringify(versions));
}
