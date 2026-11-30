import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import matter from 'gray-matter'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const specs = {
  DES2460: {
    dir: 'content/DES2460/SPRING2026',
    projects: ['html_drawing.md', 'P01__remapping.md', 'P02__transformation.md'],
    exercises: [
      'E00__whats_on_top_of_the_deck.md',
      'i_am_typing_an_html.md',
      'E02__semantic_html.md',
      'E03__box_model_plus_snippets.md',
      'E04__CSS_HTML_still_life.md',
      'E05__intro_to_Rive.md',
      'E07__Rive_team_up.md',
      'D01__enshittification.md',
      'D02__three_transformations.md',
    ],
  },
  DES3440: {
    dir: 'content/DES3440/SPRING2026',
    projects: [
      'project01__many.md',
      'project02__boozhoo.md',
      'project03__urkel.md',
      'project04__cacoon.md',
    ],
    exercises: [
      'exercise00__whats_on_top_of_the_deck.md',
      'exercise01__drawing_in_glyphs_fontforge_fontra.md',
      'exercise02__components_in_glyphs_fontra.md',
      'exercise03__ten_ideas_for_final.md',
      'exercise04__type_walk.md',
      'exercise05__communal_variable_alphabet.md',
      'calligraphy01__roman_caps.md',
      'calligraphy02__uncial.md',
    ],
  },
  DES3550: {
    dir: 'content/DES3550/SPRING2026',
    projects: [
      'project01__statement_and_cv.md',
      'project02__portfolio.md',
      'project03__website.md',
      'project04__zine.md',
    ],
    exercises: [
      'exercise00__whats_on_top_of_the_deck.md',
      'exercise01__past_and_future_self.md',
      'exercise02__reading_groups.md',
    ],
  },
}

function cleanText(value) {
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/→/g, '->')
    .replace(/â†’/g, '->')
    .replace(/â€”/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
}

function parsePercent(value) {
  const match = value.match(/([0-9]+(?:\.[0-9]+)?)\s*%/)
  return match ? Number(match[1]) / 100 : null
}

function extractRubric(markdown) {
  const lines = markdown.split(/\r?\n/)
  const start = lines.findIndex((line) =>
    /^##\s+(Grading Rubric|Grading Criteria|How will this be graded\?|Grading)\s*$/i.test(line.trim())
  )

  if (start < 0) return []

  const section = []
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i].trim()
    if (/^##\s+/.test(line)) break
    if (line) section.push(lines[i])
  }

  const tableRows = []
  for (const line of section) {
    const trimmed = line.trim()
    if (!/^\|.*\|$/.test(trimmed)) continue
    if (/^\|\s*-/.test(trimmed)) continue
    const cells = trimmed.split('|').slice(1, -1).map(cleanText)
    if (cells.some((cell) => /%|criterion|description/i.test(cell))) tableRows.push(cells)
  }

  const bodyRows = tableRows.filter(
    (cells) => !cells.some((cell) => /^(%|criterion|description|grading criterion|% points)$/i.test(cell))
  )

  if (bodyRows.length) {
    return bodyRows
      .map((cells) => {
        const percentIndex = cells.findIndex((cell) => parsePercent(cell) != null)
        const weight = percentIndex >= 0 ? parsePercent(cells[percentIndex]) : null
        const name = cleanText(cells.filter((_, index) => index !== percentIndex).join(' - '))
        return name ? { name, type: 'rubric', weight } : null
      })
      .filter(Boolean)
  }

  return section
    .map((line) => line.match(/^[-*]\s+(.+)/)?.[1])
    .filter(Boolean)
    .map((line) => {
      const text = cleanText(line)
      return {
        name: text.replace(/\s*[0-9]+(?:\.[0-9]+)?\s*%.*/, ''),
        type: 'rubric',
        weight: parsePercent(text),
      }
    })
}

async function readAssignment(spec, file) {
  const raw = await fs.readFile(path.join(process.cwd(), spec.dir, file), 'utf8')
  const { data, content } = matter(raw)
  return {
    file,
    title: data.title || file.replace(/\.md$/, ''),
    rubric: extractRubric(content),
  }
}

const summary = []

for (const [courseCode, spec] of Object.entries(specs)) {
  const offering = await prisma.classOffering.findFirst({
    where: {
      class: { course_num: courseCode },
      semester: { season: 'Spring', year: 2026 },
    },
  })

  if (!offering) {
    summary.push({ courseCode, error: 'No Spring 2026 offering found' })
    continue
  }

  const courseSummary = {
    courseCode,
    offeringId: offering.id,
    projectsCreated: 0,
    projectsUpdated: 0,
    rubricItemsCreated: 0,
    exercisesCreated: 0,
    exercisesExisting: 0,
  }

  for (const file of spec.projects) {
    const assignment = await readAssignment(spec, file)
    let project = await prisma.project.findFirst({
      where: { offeringId: offering.id, name: assignment.title },
    })

    if (!project) {
      project = await prisma.project.create({
        data: {
          name: assignment.title,
          type: 'project',
          description: assignment.file,
          offeringId: offering.id,
        },
      })
      courseSummary.projectsCreated += 1
    } else {
      await prisma.project.update({
        where: { id: project.id },
        data: {
          type: project.type || 'project',
          description: project.description || assignment.file,
        },
      })
      courseSummary.projectsUpdated += 1
    }

    await prisma.rubricItem.deleteMany({ where: { projectId: project.id } })
    for (const item of assignment.rubric) {
      await prisma.rubricItem.create({
        data: {
          projectId: project.id,
          name: item.name,
          type: item.type,
          weight: item.weight,
        },
      })
      courseSummary.rubricItemsCreated += 1
    }
  }

  for (const file of spec.exercises) {
    const assignment = await readAssignment(spec, file)
    const existing = await prisma.exercise.findFirst({
      where: { offeringId: offering.id, name: assignment.title },
    })

    if (existing) {
      courseSummary.exercisesExisting += 1
      continue
    }

    await prisma.exercise.create({
      data: {
        name: assignment.title,
        description: assignment.file,
        maxScore: 100,
        offeringId: offering.id,
      },
    })
    courseSummary.exercisesCreated += 1
  }

  summary.push(courseSummary)
}

console.log(JSON.stringify(summary, null, 2))

await prisma.$disconnect()
