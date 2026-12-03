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
  scale = 1,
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
      fontSize: 11 * scale,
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
          fontSize: 9 * scale,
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
    fontSize: 9 * scale,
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
        content.push({
          text: project.stack,
          italics: true,
          fontSize: 9 * scale,
        });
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
      font: serif
        ? "LatinModern"
        : letter === undefined && template.fallback === "serif"
          ? "Tinos"
          : "Roboto",
      fontSize: 10.5 * scale,
      lineHeight: compact ? 1.05 : 1.15,
    },
    pageBreakBefore: (node, following) =>
      node.headlineLevel === 1 &&
      following.getFollowingNodesOnPage().length <= 1,
  };
}

type PdfEngine = typeof import("pdfmake/build/pdfmake");

export async function fittedSerifPdf(
  resume: Resume,
  template: ResumeTemplate,
  engine: PdfEngine,
) {
  const render = async (scale: number) => {
    const definition = pdfDocument(resume, template, undefined, scale);
    let pages = 1;
    const keepHeading = definition.pageBreakBefore!;
    definition.pageBreakBefore = (node, following) => {
      pages = Math.max(pages, node.pages);
      return keepHeading(node, following);
    };
    const blob = await engine.createPdf(definition).getBlob();
    return { blob, pages, scale };
  };
  // Choose the largest readable setting that fits inside the fixed A4 margins.
  let low = 0.76;
  let high = 1.4;
  const largest = await render(high);
  if (largest.pages === 1) return largest.blob;
  let best = await render(low);
  if (best.pages > 1) return best.blob;
  for (let i = 0; i < 5; i++) {
    const trial = await render((low + high) / 2);
    if (trial.pages === 1) {
      low = trial.scale;
      best = trial;
    } else {
      high = trial.scale;
    }
  }
  return best.blob;
}

const serifPdfs = new WeakMap<Resume, Promise<Blob>>();

export function serifPdf(resume: Resume, template: ResumeTemplate) {
  const cached = serifPdfs.get(resume);
  if (cached) return cached;
  const result = (async () => {
    const { default: engine } = await import("pdfmake/build/pdfmake");
    const font = (style: string) =>
      new URL(
        "/fonts/latin-modern/lmroman10-" + style + ".otf",
        window.location.origin,
      ).href;
    engine.addFonts({
      LatinModern: {
        normal: font("regular"),
        bold: font("bold"),
        italics: font("italic"),
        bolditalics: font("bolditalic"),
      },
    });
    return fittedSerifPdf(resume, template, engine);
  })();
  serifPdfs.set(resume, result);
  result.catch(() => serifPdfs.delete(resume));
  return result;
}

export async function downloadPdf(
  resume: Resume,
  template: ResumeTemplate,
  filename: string,
  letter?: string,
) {
  if (letter === undefined && template.name === "LaTeX Serif") {
    const url = URL.createObjectURL(await serifPdf(resume, template));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return;
  }
  const { default: pdfMake } = await import("pdfmake/build/pdfmake");
  const definition = pdfDocument(resume, template, letter);
  if (definition.defaultStyle?.font === "Tinos") {
    const font = (style: string) =>
      new URL("/fonts/tinos/Tinos-" + style + ".ttf", window.location.origin)
        .href;
    pdfMake.addFonts({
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
    pdfMake.addFonts({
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
