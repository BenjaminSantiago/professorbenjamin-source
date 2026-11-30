// lib/getGeneralEntries.js
import fs from 'fs/promises';
import path from 'path';
import matter from 'gray-matter';

function isVisibleFlag(val)
{
  if (val == null) return false;
  if (typeof val === 'string') return val.trim().toLowerCase() === 'yes';
  return val === true;
}

export async function getGeneralEntries()
{
  const contentDir = path.join(process.cwd(), 'content', 'general');
  const stat = await fs.stat(contentDir).catch(() => null);
  if (!stat?.isDirectory()) return [];

  const files = await fs.readdir(contentDir);
  const entries = [];

  for (const file of files)
  {
    if (!file.endsWith('.md')) continue;

    const raw = await fs.readFile(path.join(contentDir, file), 'utf-8');
    const { data } = matter(raw);

    if (!isVisibleFlag(data?.visible)) continue;

    entries.push({
      slug: file.replace(/\.md$/, ''),
      title: data.title || data.titleSHORT || file.replace(/\.md$/, ''),
      order: typeof data.order === 'number' ? data.order : Infinity,
    });
  }

  return entries.sort((a, b) =>
    a.order !== b.order
      ? a.order - b.order
      : a.title.localeCompare(b.title, undefined, { numeric: true })
  );
}
