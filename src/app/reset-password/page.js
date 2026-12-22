import AdminResetPassword from "../admin/reset-password/AdminResetPassword";

export const metadata = { title: "Password recovery | ProjectPilot", robots: { index: false }, referrer: "no-referrer" };

export default function Page() {
  return <AdminResetPassword student />;
}
