export function createProjectWriter(owner, request = fetch) {
  const revisions = new Map();
  let pending = Promise.resolve();
  return {
    remember(id, revision) {
      revisions.set(id, revision);
    },
    save(project) {
      const operation = pending.then(async () => {
        const response = await request("/api/projects", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ owner, project, revision: revisions.get(project.id) ?? null }),
          signal: AbortSignal.timeout(20000)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not save project.");
        revisions.set(project.id, result.revision);
        return result;
      });
      pending = operation.catch(() => {});
      return operation;
    }
  };
}

export function recoveryKey(owner) {
  return "projectpilot_pending_" + owner;
}

export function clearMatchingDraft(storage, key, snapshot) {
  if (storage.getItem(key) === snapshot) storage.removeItem(key);
}
