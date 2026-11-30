import fs from "fs/promises";
import { notFound } from "next/navigation";
import matter from "gray-matter";
import { markdownToHtml } from "@/lib/markdownToHtml";
import ContentPageFrame from "@/components/ContentPageFrame";
import { get__CLASSofferingContext } from "@/lib/getClassOfferingContext";
import { get__DUNGEONpageGate, has__DUNGEONstudentPageAccess } from "@/lib/getDungeonPageGate";
import { dungeon__OMITembeds, dungeon__PAGEbindingDeclared, dungeon__SCOPEmarkdown } from "@/lib/dungeonCore";
import { get__CONTENTpath } from "@/lib/contentPath";
import { get__SERVERsession } from "@/lib/authServer";
import { populate__RELEVANTdateHeadings } from "@/lib/classRelevantDates.mjs";
import { class__SEMESTERpath } from "@/lib/classSemesterRoutes.mjs";

function is__VISIBLE(value)
{
  if(value === true) return true;
  return String(value || '').trim().toLowerCase() === 'yes';
}

function escape__TABLEcell(value)
{
  return String(value ?? '').replace(/\|/g, '\\|')
}

function format__SEMESTER(label)
{
  return String(label).replace(/^([A-Z]+)(\d{4})$/i, '$1 $2')
}

function build__RUBRICmarkdown(project)
{
  if(!project) return '> Rubric unavailable: this page is not linked to a valid project.'
  if(project.rubricItems.length === 0) return '> No rubric items have been added yet.'

  const rows = project.rubricItems.map(item =>
    `| ${escape__TABLEcell(item.name)} | ${escape__TABLEcell(item.type)} | ${item.weight ?? '—'} |`
  )

  return ['| Criterion | Type | Weight |', '|---|---|---:|', ...rows].join('\n')
}

function build__MILESTONEmarkdown(project, class_code, semester)
{
  if(!project) return '> Project dates unavailable: this page is not linked to a valid project.'
  if(project.milestones.length === 0) return '> No project dates have been added yet.'

  return project.milestones.map(item =>
  {
    const date = new Date(item.date)
    const display_date = `${String(date.getUTCMonth() + 1).padStart(2, '0')}/${String(date.getUTCDate()).padStart(2, '0')}/${date.getUTCFullYear()}`
    const page_link = project.pageSlug
      ? `[${project.name}](/class/${class_code}/${semester}/${project.pageSlug})`
      : project.name

    return `- ${display_date} — ${page_link}: ${item.label}`
  }).join('\n')
}

export default async function Page({ params }) 
{
  const { classCode, semester, slug } = await Promise.resolve(params);

  const filePath = get__CONTENTpath(classCode, semester, `${slug}.md`);
  if(!filePath) notFound();

  const file = await fs.readFile(filePath, "utf-8").catch(() => null);
  if(!file) notFound();
  const { content, data } = matter(file);
  const session = await get__SERVERsession();
  if(!is__VISIBLE(data.visible) && session?.role !== 'admin') notFound();
  const class_meta_path = get__CONTENTpath(classCode, semester, "_class.md");
  const class_meta_raw = await fs.readFile(class_meta_path, "utf-8").catch(() => null);
  const class_meta = class_meta_raw ? matter(class_meta_raw).data || {} : {};
  const offering_context = await get__CLASSofferingContext(classCode, semester);
  const project_key = data.project ?? data.projectSlug ?? data.project_slug;
  const linked_project = offering_context?.projects.find(project =>
    project.slug === project_key ||
    project.pageSlug === slug ||
    project.id === Number(project_key)
  );
  const all_milestones = offering_context
    ? offering_context.projects.flatMap(project => project.milestones.map(item => ({ project, item })))
        .sort((left, right) => new Date(left.item.date) - new Date(right.item.date))
        .map(({ project, item }) => build__MILESTONEmarkdown({ ...project, milestones: [item] }, classCode, semester))
        .join('\n')
    : '> No generated schedule is available for this class offering.';
  const dungeon_gate = await get__DUNGEONpageGate(data, offering_context);
  const dungeon_binding_declared = dungeon__PAGEbindingDeclared(data);
  const dungeon_access_allowed = Boolean(dungeon_gate && (
    session?.role === 'admin' ||
    (session?.role === 'student' && await has__DUNGEONstudentPageAccess(dungeon_gate, session.student_id))
  ));
  const dungeon_access = dungeon_binding_declared && !dungeon_access_allowed
    ? {
        state: !dungeon_gate || session?.role === 'student' ? 'unavailable' : 'sign-in',
        returnPath: `/class/${encodeURIComponent(classCode)}/${encodeURIComponent(semester)}/${encodeURIComponent(slug)}`,
      }
    : null;
  const expanded_content = populate__RELEVANTdateHeadings(
    content,
    class_meta.start_date || offering_context?.attendanceStartDate
  )
    .replaceAll('[gradingrubric]', build__RUBRICmarkdown(linked_project))
    .replaceAll('[projectdates]', build__MILESTONEmarkdown(linked_project, classCode, semester))
    .replaceAll('[classschedule]', all_milestones);
  const scoped_content = dungeon_access_allowed
    ? dungeon__SCOPEmarkdown(expanded_content, dungeon_gate.campaignId)
    : dungeon_binding_declared
      ? dungeon__OMITembeds(expanded_content)
      : expanded_content;
  const html = await markdownToHtml(scoped_content);
  const page_title = data.title || slug;
  const breadcrumb_title = data.titleSHORT ||
    data.titleShort ||
    data.shortTitle ||
    data.short_title ||
    page_title;

  const breadcrumbs = [
    { label: 'HOME', href: '/' },
    { label: format__SEMESTER(semester) },
    {
      label: classCode,
      href : class__SEMESTERpath(classCode, semester),
    },
    { label: breadcrumb_title },
  ];

  return (
    <ContentPageFrame
      title={page_title}
      tocTitle={breadcrumb_title}
      html={html}
      breadcrumbs={breadcrumbs}
      showTOC={true}
      dungeonGate={dungeon_access_allowed ? dungeon_gate : null}
      dungeonAccess={dungeon_access}
      pdfHref={is__VISIBLE(data.downloadPDF ?? data.downloadPdf ?? data.pdfDownload)
        ? `/api/page-pdf/${encodeURIComponent(classCode)}/${encodeURIComponent(semester)}/${encodeURIComponent(slug)}`
        : null}
    />
  );
}
