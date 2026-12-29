export const tasks = {
  register: "Create an account",
  login: "Sign in",
  topic: "Request topic ideas",
  create: "Save a project",
  guideline: "Upload a department guideline",
  sources: "Upload a research source",
  outline: "Request a chapter outline",
  writing: "Request a chapter draft",
  ...Object.fromEntries([1,2,3,4,5].map(n => ["chapter"+n, "Save text in Chapter " + n])),
  word: "Prepare a Word export",
  pdf: "Open the PDF print view",
  complete: "Mark a project complete"
};

export const features = ["Account", "Project setup", "Uploads", "Topic ideas", "Outline", "Chapter writing", "References", "Tables and diagrams", "Saving", "Export", "Performance", "Other"];

export function parseFeedback(form) {
  const read = (key, limit = 100) => String(form.get(key) || "").trim().slice(0, limit);
  const rating = Number(form.get("rating"));
  const details = {
    feature: read("feature"), message: read("message", 2000), steps: read("steps", 1200),
    suggestion: read("suggestion", 1000), name: read("name"), department: read("department"),
    institution: read("institution"), network: read("network"), device: read("device"),
    view: read("view"), browser: read("browser")
  };
  if (!features.includes(details.feature) || !details.message ||
      !Number.isInteger(rating) || rating < 1 || rating > 5 ||
      !["landing", "dashboard", "studio"].includes(details.view)) return null;
  return {rating, details};
}
