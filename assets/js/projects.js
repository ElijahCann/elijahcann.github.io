/*
 * Projects — the single source for the Projects tile, the "All projects"
 * panel, and each project's own panel.
 *
 * To add a project, add an object to the list (newest first). The first
 * three are shown on the home grid; once there are more than three, an
 * "All projects" link appears automatically.
 *
 *   slug     URL-safe id. The project's panel opens at  yoursite/#<slug>
 *   title    Project name
 *   summary  One line, shown in the lists
 *   year     Shown in the "All projects" list
 *   tags     Short labels
 *   body     Paragraphs for the project's panel (plain text; one string per paragraph)
 *   links    Optional list of { label, url } shown at the bottom of the panel,
 *            e.g. [{ label: 'PDF', url: '…' }, { label: 'arXiv', url: '…' }, { label: 'Code', url: '…' }]
 *            (a single `link: { label, url }` also works)
 *
 * Papers: add them here too, tagged 'Paper', with links to the PDF / arXiv.
 *
 * TODO: replace these placeholders with real projects.
 */
window.PROJECTS = [
  {
    slug: 'project-one',
    title: 'Project One',
    summary: 'One-line description',
    year: 2026,
    tags: ['Tag', 'Tag'],
    body: [
      'What it is, why it matters, and your role in it.',
      'Results, what you learned, or what you would do next.'
    ],
    link: { label: 'View project', url: '#' }
  },
  {
    slug: 'project-two',
    title: 'Project Two',
    summary: 'One-line description',
    year: 2025,
    tags: ['Tag', 'Tag'],
    body: ['What it is, why it matters, and your role in it.'],
    link: { label: 'View project', url: '#' }
  },
  {
    slug: 'project-three',
    title: 'Project Three',
    summary: 'One-line description',
    year: 2024,
    tags: ['Tag'],
    body: ['What it is, why it matters, and your role in it.']
  },
  {
    // Demo only: a fourth project so you can see the "All projects" link.
    slug: 'project-four',
    title: 'Project Four',
    summary: 'One-line description',
    year: 2023,
    tags: ['Tag'],
    body: ['What it is, why it matters, and your role in it.']
  }
];
