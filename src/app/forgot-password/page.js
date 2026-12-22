import AdminForgotPassword from "../admin/forgot-password/AdminForgotPassword";

export const metadata = { title: "Password recovery | ProjectPilot", robots: { index: false }, referrer: "no-referrer" };

export default function Page() {
  return <AdminForgotPassword student />;
}
