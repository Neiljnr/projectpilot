import { notFound } from "next/navigation";
import { guides } from "../../lib/guides";

export function generateStaticParams() {
  return Object.keys(guides).map((guide) => ({ guide }));
}

async function getGuide(params) {
  const { guide } = await params;
  if (!Object.hasOwn(guides, guide)) notFound();
  return { ...guides[guide], url: "/" + guide };
}

export async function generateMetadata({ params }) {
  const { title, description, url } = await getGuide(params);
  return {
    title: title + " | ProjectPilot", description, alternates: { canonical: url },
    openGraph: { title, description, url, type: "article" },
    twitter: { card: "summary", title, description }
  };
}

export default async function Guide({ params }) {
  const { title, description, steps } = await getGuide(params);
  return (
    <main className="container academic-guide">
      <a href="/">ProjectPilot</a>
      <h1>{title}</h1>
      <p>{description}</p>
      {steps.map(([heading, body]) => (
        <section key={heading}><h2>{heading}</h2><p>{body}</p></section>
      ))}
      <a className="btn btn-primary" href="/">Open ProjectPilot</a>
    </main>
  );
}
