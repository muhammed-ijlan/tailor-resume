import type { Resume } from "@/lib/types";

/** Same page geometry as the resume so both exports look like one set. */
export default function CoverLetterDocument({
  resume,
  coverLetter,
}: {
  resume: Resume;
  coverLetter: string;
}) {
  const paragraphs = coverLetter.split(/\n\s*\n/).filter((p) => p.trim());

  return (
    <div
      className="resume-print-root bg-white px-12 py-12 font-sans text-[13px] leading-relaxed text-neutral-900"
      style={{ width: 794 }}
    >
      <div className="mb-8">
        <h1 className="text-xl font-bold tracking-tight">{resume.name}</h1>
        <p className="mt-1 text-[12px] text-neutral-600">
          {[resume.contact.email, resume.contact.phone, resume.contact.location]
            .filter(Boolean)
            .join("  |  ")}
        </p>
      </div>

      {paragraphs.map((paragraph, i) => (
        <p key={i} className="mb-4">
          {paragraph.trim()}
        </p>
      ))}
    </div>
  );
}
