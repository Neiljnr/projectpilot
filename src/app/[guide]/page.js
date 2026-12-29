import { pages, support } from "../../lib/public-pages";
import Tool from "./Tool";
import { notFound } from "next/navigation";
import { guides } from "../../lib/guides";

const entries = {...guides, ...pages};

export function generateStaticParams() {
  return Object.keys(entries).map((guide) => ({ guide }));
}

async function getGuide(params) {
  const { guide } = await params;
  if (!Object.hasOwn(entries, guide)) notFound();
  return { ...entries[guide], url: "/" + guide };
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
  const { title, description, steps, url } = await getGuide(params);
  return (
    <main className="container academic-guide">
      <a href="/">ProjectPilot</a>
      <h1>{title}</h1>
      <p>{description}</p>
      {Object.hasOwn(guides,url.slice(1)) && <Tool slug={url.slice(1)}/>}
      {["/contact","/pricing","/privacy"].includes(url) && <div className="guide-actions">
        <a className="btn btn-primary" href={support.tel}>Call {support.phone}</a>
        <a className="btn btn-secondary" href={support.facebook}>Facebook · ProjectPilotNG</a>
      </div>}
      {steps.map(([heading, body]) => (
        <section key={heading}><h2>{heading}</h2><p>{body}</p></section>
      ))}
      <nav className="guide-actions" aria-label="Explore ProjectPilot">
        <a className="btn btn-primary" href="/">Open ProjectPilot</a>
        {["about","pricing","faq","contact","privacy","terms"].filter(key=>"/"+key!==url).map(key=><a key={key} className="info-link" href={"/"+key}>{key==="pricing"?"Pricing":pages[key].title}</a>)}
      </nav>
    </main>
  );
}
