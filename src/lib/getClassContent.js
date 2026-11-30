import fs from 'fs/promises';
import matter from 'gray-matter';
import { parse__RELEVANTdates } from './classRelevantDates.mjs';
import { has__ASSOCIATEDweekZero, parse__ASSOCIATEDweeks } from './classContentWeeks.mjs';
import { get__CONTENTpath } from './contentPath';

function isVisibleFlag(val) {
  if (val == null) return false;
  if (typeof val === 'string') return val.trim().toLowerCase() === 'yes';
  return val === true;
}

function isListedFlag(val) {
  if (val == null) return true;
  if (typeof val === 'string') return val.trim().toLowerCase() !== 'no';
  return val !== false;
}

export async function getClassContent(classCode) {
  const classDir = get__CONTENTpath(classCode);
  const semesters = {};

  if(!classDir) return semesters;

  const semesterDirs = await fs.readdir(classDir).catch(() => []);

  for (const semester of semesterDirs) {
    const semesterPath = get__CONTENTpath(classCode, semester);
    if(!semesterPath) continue;
    const stat = await fs.stat(semesterPath).catch(() => null);
    if (!stat?.isDirectory()) continue;

    const files = await fs.readdir(semesterPath);

    for (const file of files) {
      if (!file.endsWith('.md')) continue;
      if (file === '_class.md') continue;

      const fp = get__CONTENTpath(classCode, semester, file);
      if(!fp) continue;
      const raw = await fs.readFile(fp, 'utf-8');
      const { data, content } = matter(raw);

      if (!isVisibleFlag(data?.visible) || !isListedFlag(data?.listed)) continue;

      let type = data?.type ? String(data.type).toLowerCase() : 'other';
      if (type === 'homework') type = 'hw';
      if (type === 'resource') type = 'resources';

      const slug = file.replace(/\.md$/, '');
      const title = data?.title || slug;

      const schedule = parse__RELEVANTdates(content);
      const relevantWeeks = schedule.map(entry => entry.week);
      const associatedWeekValue = data?.associatedWeeks ?? data?.associatedWeek ?? data?.weeks ?? data?.week;
      const associatedWeeks = parse__ASSOCIATEDweeks(associatedWeekValue);
      const weekValue = relevantWeeks.length > 0
        ? relevantWeeks
        : associatedWeekValue;
      const weeks = parse__ASSOCIATEDweeks(weekValue);
      const week = weeks[0];

      const badgeValues = Array.isArray(data?.badges)
        ? data.badges
        : String(data?.badges || '').split(',');
      const badges = badgeValues
        .map(value => String(value).trim().toLowerCase())
        .filter(Boolean);

      if (data?.status && !badges.includes(String(data.status).toLowerCase())) {
        badges.push(String(data.status).trim().toLowerCase());
      }

      const searchText = content
        .replace(/<[^>]*>/g, ' ')
        .replace(/[`*_#[\](){}>~-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (!semesters[semester]) semesters[semester] = {};
      if (!semesters[semester][type]) semesters[semester][type] = [];

      semesters[semester][type].push({
        title,
        slug,
        type,
        classLink: has__ASSOCIATEDweekZero(data?.associatedWeek),
        week,
        weeks,
        associatedWeeks,
        schedule,
        badges,
        searchText,
      });
    }
  }

  // sort
  Object.values(semesters).forEach(typeMap => {
    Object.entries(typeMap).forEach(([t, items]) => {
      items.sort((a, b) => {
        if (a.week != null && b.week != null && a.week !== b.week) {
          return a.week - b.week;
        }
        if (a.week != null && b.week == null) return -1;
        if (a.week == null && b.week != null) return 1;
        return a.title.localeCompare(b.title, undefined, { numeric: true });
      });
    });
  });

  return semesters;
}
