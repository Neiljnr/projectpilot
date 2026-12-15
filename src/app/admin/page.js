import { Suspense } from "react";
import { connection } from "next/server";
import { getAdminAccess } from "../../lib/admin";
import AdminDashboard from "./AdminDashboard";
import styles from "./admin.module.css";

export const metadata = {
  title: "Admin Dashboard — ProjectPilot"
};

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <main className={styles.accessPage}>
          <div className={styles.accessCard}>Checking admin access…</div>
        </main>
      }
    >
      <AdminPageContent />
    </Suspense>
  );
}

async function AdminPageContent() {
  await connection();
  const access = await getAdminAccess();

  if (access.error) {
    return (
      <main className={styles.accessPage}>
        <div className={styles.accessCard}>
          <div className={styles.eyebrow}>PROJECTPILOT / ADMIN</div>
          <h1>Admin access required</h1>
          <p>{access.error}</p>
          {access.status === 401 ? (
            <a href="/admin/login">Admin sign in</a>
          ) : (
            <a href="/">Return to ProjectPilot</a>
          )}
        </div>
      </main>
    );
  }

  return <AdminDashboard />;
}
