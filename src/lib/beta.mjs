export const tasks = {
  register: "Create an account",
  login: "Sign out and back in",
  topic: "Request a topic suggestion",
  create: "Start a project",
  guideline: "Upload a department guideline",
  sources: "Upload supporting documents",
  outline: "Build and check the outline",
  ...Object.fromEntries([1,2,3,4,5].map(n => ["chapter"+n, "Draft and review Chapter " + n])),
  evidence: "Verify citations and results against the sources",
  edit: "Edit a chapter by hand",
  visuals: "Insert a table and diagram",
  corrections: "Apply supervisor feedback",
  reload: "Reload and confirm edits are saved",
  device: "Open the saved draft on a second device",
  proposal: "Download the Chapters 1 to 3 proposal",
  word: "Check the complete Word export",
  pdf: "Check the complete PDF export",
  switch: "Switch between two projects and check their contents",
  resume: "Import Chapters 1 to 3 and continue writing"
};

export const features = ["Account", "Project setup", "Uploads", "Topic ideas", "Outline", "Chapter writing", "References", "Tables and diagrams", "Saving", "Export", "Performance", "Other"];
export const states = ["Passed", "Failed", "Untested"];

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
