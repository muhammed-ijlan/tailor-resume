import { resumeTemplates, type ResumeTemplate } from "./resumeTemplates";
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";
import type { Resume } from "./types";

/**
 * Word export. Deliberately single-column with no tables, no text boxes and no
 * headers/footers — those are exactly the constructs that make older ATS
 * parsers drop content.
 */

const FONT = "Calibri";

/** Split `**bold**` runs into docx TextRuns. */
function runs(text: string, opts: { size?: number; color?: string } = {}) {
  const size = opts.size ?? 21; // half-points → 10.5pt
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter((part) => part.length > 0)
    .map((part) => {
      const bold = part.startsWith("**") && part.endsWith("**") && part.length > 4;
      return new TextRun({
        text: bold ? part.slice(2, -2) : part,
        bold,
        size,
        color: opts.color,
      });
    });
}

function sectionHeading(text: string, template: ResumeTemplate) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: template.compact ? 110 : 220, after: 90 },
    border: template.name === "Minimal" ? undefined : {
      bottom: { style: BorderStyle.SINGLE, size: 6, color: template.name === "LaTeX Serif" ? "444444" : "BFBFBF", space: 2 },
    },
    children: [
      new TextRun({
        text: template.name === "LaTeX Serif" ? text : text.toUpperCase(),
        smallCaps: template.name === "LaTeX Serif",
        bold: true,
        size: 21,
        color: "333333",
        characterSpacing: 30,
      }),
    ],
  });
}

/** Role/company on the left, dates/location right-aligned on the same line. */
function entryHeader(primary: string, secondary: string, meta: string) {
  return new Paragraph({
    tabStops: [{ type: TabStopType.RIGHT, position: 9360 }],
    spacing: { before: 120, after: 0 },
    children: [
      new TextRun({ text: primary, bold: true, size: 21 }),
      ...(secondary
        ? [new TextRun({ text: `, ${secondary}`, size: 21 })]
        : []),
      new TextRun({ text: "\t" + meta, size: 19, color: "595959" }),
    ],
  });
}

function bullet(text: string) {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 40 },
    children: runs(text),
  });
}

export function buildResumeDocx(resume: Resume, template: ResumeTemplate = resumeTemplates[0]): Document {
  const serif = template.name === "LaTeX Serif";
  const margin = serif ? 720 : 864; // Twips (1/1440 inch).
  const alignment = template.centered ? AlignmentType.CENTER : AlignmentType.LEFT;
  const children: Paragraph[] = [];

  children.push(
    new Paragraph({
      alignment,
      spacing: { after: 20 },
      children: [
        new TextRun({ text: resume.name, bold: true, size: serif ? 40 : 32 }),
      ],
    }),
    new Paragraph({
      alignment,
      spacing: { after: 40 },
      children: [
        new TextRun({ text: resume.title, bold: true, size: 22, color: "404040" }),
      ],
    }),
    new Paragraph({
      alignment,
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: [
            resume.contact.email,
            resume.contact.phone,
            resume.contact.location,
            ...resume.contact.links.map((l) => `${l.label}: ${l.url}`),
          ]
            .filter(Boolean)
            .join("  |  "),

          size: 19,
          color: "595959",
        }),
      ],
    }),
  );

  if (resume.summary) {
    children.push(sectionHeading("Professional Summary", template));
    children.push(new Paragraph({ spacing: { after: 80 }, children: runs(resume.summary) }));
  }

  function appendSkills() {
    if (!resume.skills.length) return;
    children.push(sectionHeading(serif ? "Technical Skills" : "Skills", template));
    for (const group of resume.skills) {
      children.push(
        new Paragraph({
          spacing: { after: 40 },
          children: [
            new TextRun({ text: `${group.label}: `, bold: true, size: 21 }),
            ...runs(group.value),
          ],
        }),
      );
    }
  }

  if (!serif) appendSkills();

  if (resume.experience.length > 0) {
    children.push(sectionHeading(serif ? "Experience" : "Professional Experience", template));
    for (const entry of resume.experience) {
      children.push(
        entryHeader(
          entry.role,
          entry.company,
          [entry.dates, entry.location].filter(Boolean).join(" · "),
        ),
      );
      entry.bullets.forEach((b) => children.push(bullet(b)));
    }
  }

  if (serif) appendSkills();

  if (resume.projects.length > 0) {
    children.push(sectionHeading("Projects", template));
    for (const project of resume.projects) {
      children.push(entryHeader(project.name, "", project.stack ?? ""));
      project.bullets.forEach((b) => children.push(bullet(b)));
    }
  }

  if (resume.education.length > 0) {
    children.push(sectionHeading("Education", template));
    for (const entry of resume.education) {
      children.push(
        entryHeader(
          entry.degree,
          entry.institution,
          [entry.dates, entry.location].filter(Boolean).join(" · "),
        ),
      );
    }
  }

  if (resume.certifications.length > 0) {
    children.push(sectionHeading("Certifications", template));
    for (const cert of resume.certifications) {
      children.push(
        new Paragraph({
          spacing: { after: 40 },
          children: [
            new TextRun({ text: cert.name, bold: true, size: 21 }),
            new TextRun({
              text: [cert.issuer, cert.date].filter(Boolean).join(" · ")
                ? `, ${[cert.issuer, cert.date].filter(Boolean).join(" · ")}`
                : "",

              size: 21,
            }),
          ],
        }),
      );
    }
  }

  return new Document({
    styles: {
      default: {
        document: { run: { font: template.font, size: 21 } },
      },
    },
    sections: [
      {
        properties: {
          page: {
            // A4 with ~0.6in margins, in twips.
            size: { width: 11906, height: 16838 },
            margin: { top: margin, right: margin, bottom: margin, left: margin },
          },
        },
        children,
      },
    ],
  });
}

export function buildCoverLetterDocx(resume: Resume, coverLetter: string): Document {
  const children: Paragraph[] = [
    new Paragraph({
      children: [new TextRun({ text: resume.name, bold: true, font: FONT, size: 28 })],
    }),
    new Paragraph({
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: [resume.contact.email, resume.contact.phone, resume.contact.location]
            .filter(Boolean)
            .join("  |  "),
          font: FONT,
          size: 19,
          color: "595959",
        }),
      ],
    }),
    ...coverLetter
      .split(/\n\s*\n/)
      .filter((p) => p.trim())
      .map(
        (para) =>
          new Paragraph({
            spacing: { after: 200 },
            alignment: AlignmentType.LEFT,
            children: runs(para.trim()),
          }),
      ),
  ];

  return new Document({
    styles: { default: { document: { run: { font: FONT, size: 21 } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 },
          },
        },
        children,
      },
    ],
  });
}

export async function downloadDocx(doc: Document, filename: string) {
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
