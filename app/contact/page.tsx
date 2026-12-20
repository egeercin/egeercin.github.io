import { siteConfig } from "@/lib/data";
import PageHeader from "@/components/PageHeader";
import ContactForm from "@/components/ContactForm";

export const metadata = {
  title: "Contact — Ege Ercin",
  description: "Get in touch with Ege Ercin.",
};

const channels = [
  { label: "email", value: siteConfig.email, href: `mailto:${siteConfig.email}`, external: false },
  { label: "github", value: "github.com/egeercin", href: siteConfig.github, external: true },
  { label: "linkedin", value: "linkedin.com/in/ege-ercin", href: siteConfig.linkedin, external: true },
];

export default function Contact() {
  return (
    <div className="page">
      <PageHeader href="/contact" />

      <h1 className="page-title">Contact</h1>
      <p className="page-sub">
        Research, projects, collaborations, or an idea you want to throw around. I&apos;m happy to
        talk.
      </p>

      <dl className="now-list">
        {channels.map((c) => (
          <div key={c.label} className="now-row">
            <dt>{c.label}</dt>
            <dd>
              <a
                href={c.href}
                className="inline-link"
                {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                {c.value}
              </a>
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-16">
        <ContactForm email={siteConfig.email} />
      </div>
    </div>
  );
}
