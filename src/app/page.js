import Home from "./Home";
import { siteUrl } from "../lib/site";

export const metadata = { alternates: { canonical: "/" } };

export default function Page() {
  const app = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "ProjectPilot",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web browser",
    url: siteUrl
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(app) }} />
      <Home />
    </>
  );
}
