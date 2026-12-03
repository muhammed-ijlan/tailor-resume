import { resumeTemplates, type ResumeTemplate } from "@/lib/resumeTemplates";
import type { ReactNode } from "react";
import type { Resume } from "@/lib/types";

/**
 * Renders `**bold**` runs as <strong>. Matched JD keywords come back from the
 * model wrapped this way so a human skimming the page sees them immediately,
 * while the extracted plain text an ATS reads is unchanged.
 */
function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
          <strong key={i} className="font-semibold">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <div className="mb-2">
      <h2 className="border-b border-neutral-300 pb-1 text-[13px] font-bold uppercase tracking-widest text-neutral-800">
        {children}
      </h2>
    </div>
  );
}

function EntryHeader({
  primary,
  secondary,
  meta,
}: {
  primary: string;
  secondary?: string;
  meta?: string;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
      <p className="font-bold">
        {primary}
        {secondary ? <span className="font-normal">, {secondary}</span> : null}
      </p>
      {meta ? <p className="text-[12px] text-neutral-600">{meta}</p> : null}
    </div>
  );
}

export default function ResumeDocument({ resume, template = resumeTemplates[0] }: { resume: Resume; template?: ResumeTemplate }) {
  const serif = template.name === "LaTeX Serif";
  const { contact } = resume;
  const contactBits: ReactNode[] = [
    contact.email ? <span key="email">{contact.email}</span> : null,
    contact.phone ? <span key="phone">{contact.phone}</span> : null,
    contact.location ? <span key="loc">{contact.location}</span> : null,
    ...contact.links.map((link) => (
      <a
        key={link.url}
        href={link.url}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2"
      >
        {serif ? link.url.replace(/^https?:\/\//i, "") : link.label}
      </a>
    )),
  ].filter(Boolean);

  const skills = resume.skills.length > 0 ? (
        <>
          <SectionHeading>{serif ? "Technical Skills" : "Skills"}</SectionHeading>
          {resume.skills.map((group, i) => (
            <p
              key={group.label}
              className={i === resume.skills.length - 1 ? "mb-5" : "mb-1"}
            >
              <span className="font-semibold">{group.label}: </span>
              <RichText text={group.value} />
            </p>
          ))}
        </>
      ) : null;

  return (
    <div
      className="resume-print-root bg-white px-10 py-9 font-sans text-[13px] leading-relaxed text-neutral-900"
      data-template={template.name}
      style={{ width: 794, fontFamily: template.font + ", " + template.fallback, lineHeight: template.compact ? 1.25 : undefined }}
    >
      <div className={template.centered ? "resume-heading mb-5 text-center" : "resume-heading mb-5 text-left"}>
        <h1 className="text-2xl font-bold tracking-tight">{resume.name}</h1>
        <p className="mt-0.5 text-[14px] font-bold text-neutral-700">
          {resume.title}
        </p>
        <p className="resume-contact mt-1.5 text-[12px] text-neutral-600">
          {contactBits.map((bit, i) => (
            <span key={i}>
              {!serif && i > 0 ? "  |  " : ""}
              {bit}
            </span>
          ))}
        </p>
      </div>

      {resume.summary ? (
        <>
          <SectionHeading>Professional Summary</SectionHeading>
          <p className="mb-5">
            <RichText text={resume.summary} />
          </p>
        </>
      ) : null}

      {!serif && skills}

      {resume.experience.length > 0 ? (
        <>
          <SectionHeading>{serif ? "Experience" : "Professional Experience"}</SectionHeading>
          {resume.experience.map((entry, i) => (
            <div
              key={`${entry.company}-${i}`}
              className={`break-inside-avoid ${
                i === resume.experience.length - 1 ? "mb-5" : "mb-4"
              }`}
            >
              <EntryHeader
                primary={entry.role}
                secondary={entry.company}
                meta={[entry.dates, entry.location].filter(Boolean).join(" · ")}
              />
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {entry.bullets.map((bullet, j) => (
                  <li key={j}>
                    <RichText text={bullet} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      ) : null}

      {serif && skills}

      {resume.projects.length > 0 ? (
        <>
          <SectionHeading>Projects</SectionHeading>
          {resume.projects.map((project, i) => (
            <div
              key={`${project.name}-${i}`}
              className={`break-inside-avoid ${
                i === resume.projects.length - 1 ? "mb-5" : "mb-4"
              }`}
            >
              <EntryHeader primary={project.name} meta={project.stack} />
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {project.bullets.map((bullet, j) => (
                  <li key={j}>
                    <RichText text={bullet} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      ) : null}

      {resume.education.length > 0 ? (
        <>
          <SectionHeading>Education</SectionHeading>
          {resume.education.map((entry, i) => (
            <div key={`${entry.institution}-${i}`} className="mb-2 break-inside-avoid">
              <EntryHeader
                primary={entry.degree}
                secondary={entry.institution}
                meta={[entry.dates, entry.location].filter(Boolean).join(" · ")}
              />
            </div>
          ))}
        </>
      ) : null}

      {resume.certifications.length > 0 ? (
        <>
          <div className="mt-3">
            <SectionHeading>Certifications</SectionHeading>
          </div>
          {resume.certifications.map((cert, i) => (
            <p key={i} className="mb-1">
              <span className="font-semibold">{cert.name}</span>
              {cert.issuer ? `, ${cert.issuer}` : ""}
              {cert.date ? ` · ${cert.date}` : ""}
            </p>
          ))}
        </>
      ) : null}
    </div>
  );
}
