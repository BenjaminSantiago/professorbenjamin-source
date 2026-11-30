# professorbenjamin.biz — source and course content

This repository is published for reading and reference. It contains the source code and course Markdown behind [professorbenjamin.biz](https://professorbenjamin.biz/).

**This repository is not intended to be cloned, installed, or deployed.** It is an intentionally incomplete public copy, rather than a runnable distribution of the website.

## Why this is a separate repository

For security and privacy, development and deployment happen in a separate private repository. This copy excludes credentials, student database records, runtime databases, backups, private notes, and the private repository's Git history. Media and font files are also omitted.

Course pages, assignments, syllabi, schedules, and teaching notes are included. Their links and the application source still refer to assets used by the live site; those assets are not bundled here. Features and tests that depend on omitted files will not work as a complete local installation.

## Browse the project

- `src/app/`: pages and API routes, including teacher and student interfaces.
- `src/components/` and `src/styles/`: interface components and styling.
- `src/lib/`: authentication, grading, attendance, content processing, and other application logic.
- `content/`: course and general-site Markdown.
- `prisma/`: database schema and migrations, without database records.
- `private/dungeons/`: learning-game source; this directory name describes how the live site serves the games.
- `public/html/`: teaching demos and the project-board interface, without media.
- `tests/` and `scripts/`: test source and development utilities.

## Updates

This repository receives one-way updates from the private working repository through `npm run publicize`. Public updates have their own Git history. Development takes place in the private repository; this copy is maintained for browsing the code and course content.
