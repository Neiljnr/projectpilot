import { measure } from "../../../lib/measure";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import mammoth from "mammoth";
import { getSignedInUser } from "../../../lib/auth/server";

export const maxDuration = 60;

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_TOTAL_FILE_BYTES = 4 * 1024 * 1024;
const MAX_GUIDELINE_CHARS = 60000;
const MAX_SOURCE_CHARS = 300000;
const MAX_PREVIOUS_CHAPTER_CHARS = 180000;

async function extractText(file, buffer) {
  if (!file || file.size === 0) throw new Error("One of the selected documents is empty.");
  if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} exceeds the 4 MB file size limit.`);

  const extension = file.name.split(".").pop()?.toLowerCase();
  let text;

  if (extension === "pdf") {
    await import("pdf-parse/worker");
    const { PDFParse } = await import("pdf-parse");
    PDFParse.setWorker(
      pathToFileURL(join(process.cwd(), "node_modules", "pdfjs-dist", "legacy", "build", "pdf.worker.mjs")).href
    );
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      text = result.text;
    } finally {
      await parser.destroy();
    }
  } else if (extension === "docx") {
    const result = await mammoth.extractRawText({ buffer });
    text = result.value;
  } else if (extension === "txt" || extension === "md") {
    text = buffer.toString("utf8");
  } else {
    throw new Error(`${file.name} is not supported. Upload a PDF, DOCX, TXT, or Markdown file.`);
  }

  const normalized = text.replace(/\u0000/g, "").trim();
  if (!normalized) {
    const detail = extension === "pdf"
      ? " It may be an image-only scanned PDF; scanned documents are not supported."
      : "";
    throw new Error(`No readable text was found in ${file.name}.${detail}`);
  }
  return normalized;
}

function shortenGuideline(text, maxChars = MAX_GUIDELINE_CHARS) {
  if (text.length <= maxChars) return text;
  const sliced = text.slice(0, maxChars);
  const lastNewline = sliced.lastIndexOf("\n");
  if (lastNewline > maxChars * 0.9) {
    return sliced.slice(0, lastNewline).trim();
  }
  return sliced.trim();
}

function shortenSourcesCombined(sources, maxCombinedChars = MAX_SOURCE_CHARS) {
  const total = sources.reduce((sum, s) => sum + s.content.length, 0);
  if (total <= maxCombinedChars) return sources;

  const items = sources.map((s, idx) => ({ idx, name: s.name, content: s.content, len: s.content.length }));
  items.sort((a, b) => a.len - b.len);

  let remainingBudget = maxCombinedChars;
  for (let i = 0; i < items.length; i++) {
    const remainingCount = items.length - i;
    const share = Math.floor(remainingBudget / remainingCount);
    if (items[i].len > share) {
      const sliced = items[i].content.slice(0, share);
      const lastNewline = sliced.lastIndexOf("\n");
      items[i].content = (lastNewline > share * 0.9 ? sliced.slice(0, lastNewline) : sliced).trim();
      items[i].len = items[i].content.length;
    }
    remainingBudget -= items[i].len;
  }

  items.sort((a, b) => a.idx - b.idx);
  return items.map(({ name, content }) => ({ name, content }));
}

async function extractSingleDocument(file, role) {
  if (!file || file.size === 0) throw new Error("Choose a document that is not empty.");
  if (file.size > MAX_FILE_BYTES) {
    const error = new Error(`${file.name} exceeds the 4 MB per-file limit.`);
    error.status = 413;
    throw error;
  }
  if (!["guideline", "source", "chapter"].includes(role)) {
    throw new Error("Choose a valid document type.");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const content = await extractText(file, buffer);
  const maxChars = role === "guideline" ? MAX_GUIDELINE_CHARS : role === "chapter" ? MAX_PREVIOUS_CHAPTER_CHARS : MAX_SOURCE_CHARS;
  const shortened = role === "guideline"
    ? shortenGuideline(content, maxChars)
    : shortenSourcesCombined([{ name: file.name, content }], maxChars)[0].content;
  return { name: file.name, content: shortened };
}

async function handlePOST(request) {
  try {
    const account = await getSignedInUser();
    if (account.error) return Response.json({ error: account.error }, { status: account.status });

    const requestBytes = Number(request.headers.get("content-length"));
    if (Number.isFinite(requestBytes) && requestBytes > 4.4 * 1024 * 1024) {
      return Response.json({ error: "This file exceeds the 4 MB per-file upload limit." }, { status: 413 });
    }

    const formData = await request.formData();
    const mode = formData.get("mode");
    if (mode === "extract") {
      const documentValue = formData.get("document");
      const file = documentValue instanceof File ? documentValue : null;
      const extractedDocument = await extractSingleDocument(file, String(formData.get("role") || ""));
      return Response.json(extractedDocument, { headers: { "Cache-Control": "no-store" } });
    }
    if (mode !== null && mode !== "new" && mode !== "continue") {
      return Response.json({ error: "Choose whether to create a new project or continue an existing one." }, { status: 400 });
    }
    const continuationMode = mode === "continue";
    const guidelineValue = formData.get("guideline");
    const guidelineFile = guidelineValue instanceof File ? guidelineValue : null;
    const sourceFiles = formData.getAll("sources").filter((file) => file instanceof File);
    if (formData.get("guidelineAlsoSource") === "true" && guidelineFile) {
      sourceFiles.unshift(guidelineFile);
    }
    const chapterFiles = formData.getAll("chapters").filter((file) => file instanceof File);

    if ((!continuationMode && !guidelineFile) || sourceFiles.length === 0) {
      return Response.json(
        { error: continuationMode
          ? "Upload at least one document that supported the project."
          : "Upload a department guideline and at least one project source document." },
        { status: 400 }
      );
    }
    if (sourceFiles.length > 3) {
      return Response.json({ error: "Upload no more than 3 project source documents. The department guideline is separate." }, { status: 400 });
    }
    if (continuationMode && chapterFiles.length !== 3) {
      return Response.json({ error: "Upload one document for each of Chapters 1, 2, and 3." }, { status: 400 });
    }
    if (!continuationMode && chapterFiles.length > 0) {
      return Response.json({ error: "Chapter uploads are only accepted when continuing an existing project." }, { status: 400 });
    }
    const extractedByHash = new Map();
    let totalUniqueBytes = 0;
    async function extractUploadedFile(file) {
      if (!file || file.size === 0) throw new Error("One of the selected documents is empty.");
      if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} exceeds the 4 MB file size limit.`);
      const buffer = Buffer.from(await file.arrayBuffer());
      const extension = file.name.split(".").pop()?.toLowerCase();
      const hash = createHash("sha256").update(buffer).digest("hex");
      const cacheKey = `${extension}:${hash}`;
      if (extractedByHash.has(cacheKey)) return extractedByHash.get(cacheKey);
      totalUniqueBytes += buffer.byteLength;
      if (totalUniqueBytes > MAX_TOTAL_FILE_BYTES) {
        const error = new Error("The combined document size must not exceed 4 MB.");
        error.status = 413;
        throw error;
      }
      const text = await extractText(file, buffer);
      extractedByHash.set(cacheKey, text);
      return text;
    }

    let rawGuideline = "";
    if (guidelineFile) rawGuideline = await extractUploadedFile(guidelineFile);
    const rawSources = [];
    for (const file of sourceFiles) {
      rawSources.push({ name: file.name, content: await extractUploadedFile(file) });
    }
    const rawChapters = [];
    for (const file of chapterFiles) {
      rawChapters.push({ name: file.name, content: await extractUploadedFile(file) });
    }

    const guideline = rawGuideline
      ? shortenGuideline(rawGuideline, MAX_GUIDELINE_CHARS)
      : "No department guideline was uploaded. Continue the chapter structure, terminology, project scope, and citation style evident in the supplied Chapters 1-3. Follow the selected chapter structure in the project workspace for remaining chapters, and do not claim institution-specific formatting rules.";
    const sources = shortenSourcesCombined(rawSources, MAX_SOURCE_CHARS);
    const previousChapters = shortenSourcesCombined(rawChapters, MAX_PREVIOUS_CHAPTER_CHARS)
      .map((chapter, index) => ({ number: index + 1, ...chapter }));

    return Response.json({
      guideline,
      guidelineName: guidelineFile?.name || "Structure inferred from Chapters 1-3",
      guidelineProvided: Boolean(guidelineFile),
      sources,
      previousChapters
    });
  } catch (error) {
    console.error("Could not process project document upload:", error);
    return Response.json(
      { error: error.message || "Could not extract text from the uploaded project documents." },
      { status: error.status || 400 }
    );
  }
}

export const POST = measure("project-documents POST", handlePOST);
