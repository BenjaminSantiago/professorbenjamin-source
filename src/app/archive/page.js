/*
Home page that displays all the pages that are marked visible

Fix a couple things:
* make ul use the asterisk
* make columns wider
* make titles full width 
* space for Fall 2025
* maybe boxes around each class to further differentiate
* subtitles aren't like..."shadowed"
* add static pages
  * typer
  * hot potato (need to hard code)
*/


export const dynamic = 'force-dynamic';
export const revalidate = 0; // disable ISR for this route

import fs     from 'fs/promises';
import path   from 'path';
import Link   from 'next/link';
import matter from 'gray-matter';

import ColorCyclingTitle from '@/components/ColorCyclingTitle';

// Hard-coded class names (expand as you add more)
const CLASS_NAMES = 
{
  VIS1080: 'Visual Language',
  DES3090: 'Interactive and Experience Design',
};

// Only explicit "yes" (or boolean true) is visible; everything else hidden by default
function isVisibleFlag(val) 
{
  if (val == null) return false;
  if (typeof val === 'string') return val.trim().toLowerCase() === 'yes';
  return val === true;
}

// Column order: resources first, hw second, then others alphabetically
function sortTypesWithPriority(typeKeys)
{
  const rank = (t) => (t === 'resources' ? 0 : t === 'hw' ? 1 : 2);
  return typeKeys.sort((a, b) => 
  {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    return a.localeCompare(b);
  });
}

export default async function Home()
{
  const contentDir = path.join(process.cwd(), 'content');

  // ---- CLASS CONTENT (content/<CLASS>/<SEMESTER>/*.md) ----
  // semestersByClass[semester][classCode] = { [type]: Array<{title, slug, type, week?}> }
  const semestersByClass = {};

  const contentChildren = await fs.readdir(contentDir);

  for (const classCode of contentChildren)
  {
    if (classCode.toLowerCase() === 'general') continue; // skip general here

    const classPath = path.join(contentDir, classCode);
    const stat = await fs.stat(classPath).catch(() => null);
    if (!stat || !stat.isDirectory()) continue;

    const semesters = await fs.readdir(classPath);

    for (const semester of semesters)
    {
      const semesterPath = path.join(classPath, semester);
      const semStat = await fs.stat(semesterPath).catch(() => null);
      if (!semStat || !semStat.isDirectory()) continue;

      const files = await fs.readdir(semesterPath);

      for (const file of files)
      {
        if (!file.endsWith('.md')) continue;

        const filePath = path.join(semesterPath, file);
        const raw = await fs.readFile(filePath, 'utf-8');
        const { data } = matter(raw);

        if (!isVisibleFlag(data?.visible)) continue;

        const slug = file.replace(/\.md$/, '');
        const title = (data && data.title) || slug;

        // normalize types
        let type = data?.type ? String(data.type).toLowerCase() : 'other';
        if (type === 'homework') type = 'hw';
        if (type === 'resource') type = 'resources';

        // parse week (optional)
        let week;
        if (data && data.week != null)
        {
          const n = Number(data.week);
          if (!Number.isNaN(n)) week = n;
        }

        if (!semestersByClass[semester]) semestersByClass[semester] = {};
        if (!semestersByClass[semester][classCode]) semestersByClass[semester][classCode] = {};
        if (!semestersByClass[semester][classCode][type]) semestersByClass[semester][classCode][type] = [];

        semestersByClass[semester][classCode][type].push({ title, slug, type, week });
      }
    }
  }

  // Sort items within each type
Object.keys(semestersByClass).forEach((semester) =>
{
    Object.keys(semestersByClass[semester]).forEach((classCode) =>
    {
      const typeMap = semestersByClass[semester][classCode];
      Object.keys(typeMap).forEach((t) =>
      {
        typeMap[t].sort((a, b) => 
        {
          const isHw = t === 'hw';
          if (isHw && a.week != null && b.week != null) return a.week - b.week;
          return a.title.localeCompare(b.title, undefined, { numeric: true });
        });
      });
    });
  });

  // ---- GENERAL CONTENT (content/general/*.md) ----
  const generalDir = path.join(contentDir, 'general');
  let generalEntries = [];
  const generalStat = await fs.stat(generalDir).catch(() => null);

  if (generalStat?.isDirectory()) 
  {
    const generalFiles = await fs.readdir(generalDir);
    for (const file of generalFiles)
    {
      if (!file.endsWith('.md')) continue;
      const fp = path.join(generalDir, file);
      const raw = await fs.readFile(fp, 'utf-8');
      const { data } = matter(raw);

      if (!isVisibleFlag(data?.visible)) continue;

      const slug = file.replace(/\.md$/, '');
      const title = (data && (data.title || data.titleSHORT)) || slug;
      const order = typeof data?.order === 'number' ? data.order : undefined;
      generalEntries.push({ title, slug, order });
    }

    generalEntries.sort((a, b) =>
    {
      const ao = a.order ?? Number.POSITIVE_INFINITY;
      const bo = b.order ?? Number.POSITIVE_INFINITY;
      if (ao !== bo) return ao - bo;
      return a.title.localeCompare(b.title, undefined, { numeric: true });
    });
  }

  {/* RENDER PAGE */}
  {/* ------------------------------------------------- */}
  return (
    <main id = "home" className = "p-6 max-w-[1400px] mx-auto w-full">
      <h1 className="site-title text-3xl mb-4">
        <ColorCyclingTitle
          text="PROFESSORBENJAMIN.BIZ"
          intervalMs={200} 
        />
      </h1>

      {/* ---- CLASSES BY SEMESTER ---- */}
      {Object.entries(semestersByClass).map(([semester, classes]) => (
        <section key={semester} className="mb-8">
          <h2 className="text-xl mb-3">{semester}</h2>

          {Object.entries(classes).map(([classCode, typeMap]) => 
          {
            const className = CLASS_NAMES[classCode] || '';
            const typesAll = Object.keys(typeMap);
            if (typesAll.length === 0) return null;

            const types = sortTypesWithPriority(typesAll);

            return (
              <div key={classCode} className="ml-2 mb-8">
                <h2 className="font-medium mb-2 text-lg md:text-xl">
                  {classCode} <span aria-hidden="true">→</span>{' '}
                  <span className="opacity-90">{className}</span>
                </h2>

                <div
                   className="grid gap-6 grid-cols-1 md:grid-cols-2 xl:grid-cols-3"

                >
                  {types.map((t) => (
                    <div key={t}>
                      <h3 className="uppercase tracking-wide text-sm mb-2 opacity-80">{t}</h3>
                      <ul className="ml-6 space-y-1">
                        {typeMap[t].map(({ title, slug }) => (
                          <li key={slug}>
                            <Link href={`/class/${classCode}/${semester}/${slug}`}>{title}</Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      ))}

      {/* ---- TOOLS ----*/}
      <section className = "mt10">
        <h2> Tools</h2>
      <ul>
        <li><a href = "hot_potato">HOT POTATO (collaborative Circuit Python Coding)</a></li>
        <li><a href = "typer">TYPER (ASCII type playground)</a></li>
      </ul>
      </section>
      {/* ---- GENERAL SECTION ---- */}
      {generalEntries.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl mb-3">General</h2>
          <ul className="list-disc ml-6 space-y-1">
            {generalEntries.map((g) => (
              <li key={g.slug}>
                <Link href={`/general/${g.slug}`}>{g.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className = "mt-10">
        <h2> Purchase College, SUNY-related links </h2>
        <ul>
          <li><a href = "https://www.purchase.edu/offices/parking-and-transportation/white-plains-loop-schedule/">White Plains Loop Schedule↗</a></li>
          <li><a href = "https://www.purchase.edu/offices/parking-and-transportation/buses/campus-shuttles/loop-schedule/portchester-loop/">Port Chester Loop Schedule↗</a></li>
          <li><a href = "https://www.purchase.edu/offices/registrar/academic-calendar/2025-26/">Current Academic Calendar↗</a></li>
          <li><a href = "https://purchase-my.sharepoint.com/:b:/g/personal/benjamin_santiago_purchase_edu/EZPlSol4Q2pAvbEeMwmPZPIBKbjkguouhSreSsrczPfaBw?e=OJCOn3">Academic Year 25-26 Meeting Schedule↗</a></li>
          <li><a href = "https://www.instagram.com/purchasegraphicdesign/">@purchasegraphicdesign IG account↗</a></li>

        </ul>
      </section>

      <section className = "mt-10">
        <h2>Contacting me</h2>
        <p> If you need to contact me outside of class please do not hesitate to reach out.<br/>
            If I do not reply within 48hrs or sooner if you have a more urgent issue, please follow up. </p>
        
        <ul>
            <li>email(school) → benjamin.santiago@purchase.edu</li>
            <li>email(personal) → santiago.benjamin@gmail.com</li>
            <li>call or text → (516) 592 1375</li>
        </ul>
      </section>
    </main>
  );
}
