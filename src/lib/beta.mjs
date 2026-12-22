export const tasks = {
  register: "Create an account",
  login: "Sign out and back in",
  recovery: "Reset a password and sign in with the new one",
  topic: "Request a topic suggestion",
  create: "Start a project",
  guideline: "Upload a department guideline",
  sources: "Upload supporting documents",
  outline: "Build and check the outline",
  ...Object.fromEntries([1,2,3,4,5].map(n => ["chapter"+n, "Draft and review Chapter " + n])),
  evidence: "Verify citations and results against the sources",
  guidelineMatch: "Compare chapter headings with the department guideline",
  calculations: "Recalculate the sample size and check the method",
  missingData: "Check that missing results are acknowledged without invented data",
  alignment: "Match Chapter 5 conclusions to Chapter 1 objectives",
  repetition: "Check for repeated paragraphs across chapters",
  edit: "Edit a chapter by hand",
  visuals: "Insert a table and diagram",
  corrections: "Apply supervisor feedback",
  reload: "Reload and confirm edits are saved",
  offline: "Edit offline, reconnect and check the saved version",
  tabs: "Edit a sample draft in two tabs and check conflict handling",
  invalidUpload: "Check that an unsupported file is rejected clearly",
  isolation: "Switch test accounts and confirm private drafts stay separate",
  mobile: "Complete the project setup and edit a draft on a phone",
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
