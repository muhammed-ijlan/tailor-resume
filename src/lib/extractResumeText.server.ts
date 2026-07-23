import "server-only";

import { extractText, getDocumentProxy } from "unpdf";

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8MB — a resume is never legitimately larger
const MAX_CHARS_TO_MODEL = 30_000; // generous for even a multi-page CV; caps worst-case cost

function extensionOf(filename: string): string {
  return (filename.split(".").pop() ?? "").toLowerCase();
}

/**
 * Turns an uploaded resume file into plain text for the parsing model to read.
 * Deliberately narrow: PDF, DOCX, and plain text/markdown only. Old binary
 * `.doc` and scanned-image PDFs (no embedded text layer) are rejected with a
 * message telling the user what to do instead, rather than silently returning
 * garbage for the model to "parse".
 */
export async function extractResumeText(file: File): Promise<string> {
  if (file.size === 0) {
    throw new Error("That file is empty.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("That file is too large (max 8MB).");
  }

  const ext = extensionOf(file.name);
  const buffer = Buffer.from(await file.arrayBuffer());

  let text: string;
  switch (ext) {
    case "pdf": {
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const result = await extractText(pdf, { mergePages: true });
      text = result.text;
      break;
    }
    case "docx": {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer });
      text = result.value;
      break;
    }
    case "doc":
      throw new Error(
        "Old .doc files aren't supported — re-save as .docx or PDF, or paste the text instead.",
      );
    case "txt":
    case "md":
      text = buffer.toString("utf-8");
      break;
    default:
      throw new Error(
        `Unsupported file type ".${ext || "unknown"}". Upload a PDF, DOCX, or plain text file.`,
      );
  }

  const trimmed = text.trim();
  if (trimmed.length < 40) {
    throw new Error(
      ext === "pdf"
        ? "Couldn't find any real text in that PDF — it may be a scanned image. Try a text-based PDF, a DOCX, or paste the text instead."
        : "Couldn't find enough text in that file to parse a resume from.",
    );
  }

  return trimmed.length > MAX_CHARS_TO_MODEL
    ? trimmed.slice(0, MAX_CHARS_TO_MODEL)
    : trimmed;
}

/** Same validation/cap for text pasted directly instead of uploaded. */
export function normalizeResumePastedText(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length < 40) {
    throw new Error("Paste more of your resume — that's too short to parse.");
  }
  return trimmed.length > MAX_CHARS_TO_MODEL
    ? trimmed.slice(0, MAX_CHARS_TO_MODEL)
    : trimmed;
}
