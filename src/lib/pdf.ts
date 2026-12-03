import type {
  Content,
  ContentText,
  TDocumentDefinitions,
} from "pdfmake/interfaces";
import type { ResumeTemplate } from "./resumeTemplates";
import type { Resume } from "./types";

function rich(text: string): ContentText[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part) =>
      part.startsWith("**") && part.endsWith("**")
        ? { text: part.slice(2, -2), bold: true }
        : { text: part },
    );
}

export function pdfDocument(
  resume: Resume,
  template: ResumeTemplate,
  letter?: string,
): TDocumentDefinitions {
  const serif = letter === undefined && template.name === "LaTeX Serif";
  const centered = letter === undefined && template.centered;
  const compact = letter === undefined && template.compact;
  const margin = 36;
  const content: Content[] = [];
  const heading = (text: string) => {
    content.push({
      text: text.toUpperCase(),
      bold: true,
      fontSize: 11,
      margin: [0, compact ? 6 : 10, 0, 2],
      headlineLevel: 1,
    });
    if (template.name !== "Minimal") {
      content.push({
        canvas: [
          {
            type: "line",
            x1: 0,
            y1: 0,
            x2: 595.28 - 2 * margin,
            y2: 0,
            lineWidth: 0.5,
            lineColor: "#888888",
          },
        ],
        margin: [0, 0, 0, 3],
      });
    }
  };
  const entry = (primary: string, secondary: string, meta: string) => {
    content.push({
      columns: [
        {
          width: "*",
          text: [
            { text: primary, bold: true },
            { text: secondary ? ", " + secondary : "", italics: serif },
          ],
        },
        {
          width: "auto",
          text: meta,
          alignment: "right",
          fontSize: 9,
          italics: serif,
        },
      ],
      columnGap: 6,
      margin: [0, 3, 0, 1],
    });
  };
  const skills = () => {
    if (!resume.skills.length) return;
    heading(serif ? "Technical Skills" : "Skills");
    for (const group of resume.skills)
      content.push({
        text: [{ text: group.label + ": ", bold: true }, ...rich(group.value)],
      });
  };
  const bullets = (items: string[]) => {
    if (items.length)
      content.push({
        ul: items.map((text) => ({ text: rich(text), margin: [0, 0, 0, 2] })),
      });
  };
  const alignment = centered ? "center" : "left";
  content.push({
    text: [
      { text: resume.name, bold: true, fontSize: 20 },
      ...(serif ? [{ text: "   " + resume.title, bold: true }] : []),
    ],
    alignment,
  });
  if (!serif && letter === undefined)
    content.push({ text: resume.title, bold: true, alignment });
  const contact: ContentText[] = [
    resume.contact.email,
    resume.contact.phone,
    resume.contact.location,
  ]
    .filter(Boolean)
    .map((text) => ({ text }));
  if (letter === undefined) {
    for (const link of resume.contact.links)
      contact.push({
        text: serif
          ? link.url.replace(/^https?:\/\//i, "")
          : link.label || link.url,
        link: /^https?:\/\//i.test(link.url) ? link.url : undefined,
        decoration: "underline",
      });
  }
  content.push({
    text: contact.flatMap((item, index) =>
      index ? [{ text: "  |  " }, item] : [item],
    ),
    alignment,
    fontSize: 9,
    margin: [0, 2, 0, 4],
  });
  if (letter !== undefined) {
    for (const text of letter.split(/\n\s*\n/))
      content.push({ text: rich(text.trim()), margin: [0, 8, 0, 0] });
  } else {
    if (resume.summary) {
      heading("Professional Summary");
      content.push({ text: rich(resume.summary) });
    }
    if (!serif) skills();
    if (resume.experience.length)
      heading(serif ? "Experience" : "Professional Experience");
    for (const job of resume.experience) {
      entry(
        job.role,
        job.company,
        [job.dates, job.location].filter(Boolean).join(" · "),
      );
      bullets(job.bullets);
    }
    if (serif) skills();
    if (resume.projects.length) heading("Projects");
    for (const project of resume.projects) {
      entry(project.name, "", "");
      if (project.stack)
        content.push({ text: project.stack, italics: true, fontSize: 9 });
      bullets(project.bullets);
    }
    if (resume.education.length) heading("Education");
    for (const school of resume.education)
      entry(
        school.degree,
        school.institution,
        [school.dates, school.location].filter(Boolean).join(" · "),
      );
    if (resume.certifications.length) heading("Certifications");
    for (const cert of resume.certifications)
      content.push({
        text: [cert.name, cert.issuer, cert.date].filter(Boolean).join(" · "),
      });
  }
  return {
    content,
    pageSize: "A4",
    pageMargins: margin,
    info: { title: resume.name },
    defaultStyle: {
      font:
        letter === undefined && template.fallback === "serif"
          ? "Tinos"
          : "Roboto",
      fontSize: 10.5,
      lineHeight: compact ? 1.05 : 1.15,
    },
    pageBreakBefore: (node, following) =>
      node.headlineLevel === 1 &&
      following.getFollowingNodesOnPage().length <= 1,
  };
}

export async function downloadPdf(
  resume: Resume,
  template: ResumeTemplate,
  filename: string,
  letter?: string,
) {
  const { default: pdfMake } = await import("pdfmake/build/pdfmake");
  const definition = pdfDocument(resume, template, letter);
  if (definition.defaultStyle?.font === "Tinos") {
    const font = (style: string) =>
      new URL("/fonts/tinos/Tinos-" + style + ".ttf", window.location.origin)
        .href;
    pdfMake.setFonts({
      Tinos: {
        normal: font("Regular"),
        bold: font("Bold"),
        italics: font("Italic"),
        bolditalics: font("BoldItalic"),
      },
    });
  } else {
    const { default: bundledFonts } = await import("pdfmake/build/vfs_fonts");
    pdfMake.addVirtualFileSystem(bundledFonts);
    pdfMake.setFonts({
      Roboto: {
        normal: "Roboto-Regular.ttf",
        bold: "Roboto-Medium.ttf",
        italics: "Roboto-Italic.ttf",
        bolditalics: "Roboto-MediumItalic.ttf",
      },
    });
  }
  await pdfMake.createPdf(definition).download(filename);
}
