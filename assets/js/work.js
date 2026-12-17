/*
 * Work history — the single source for the Work tile and the Work panel.
 *
 * Add new entries at the TOP (newest first), jobs and education mixed in
 * date order. The tile shows the 3 most recent entries; the panel shows
 * everything, split into Experience and Education. Within each section the
 * first 5 entries are shown in full and older ones collapse into a compact
 * "Earlier" list.
 *
 *   type     'experience' or 'education'
 *   title    Role, or degree / programme
 *   org      Organisation, or school
 *   start    Year (e.g. 2024)
 *   end      Year, or null if current
 *   summary  One or two sentences (panel only; not shown for "Earlier" entries)
 *   link     Optional URL for the organisation
 *
 * TODO: replace these placeholders with your real history.
 */
window.WORK = [
  {
    type: 'experience',
    title: 'Role Title',
    org: 'Organization',
    start: 2024,
    end: null,
    summary: 'What you do there and what you’ve accomplished.'
  },
  {
    type: 'experience',
    title: 'Previous Role',
    org: 'Organization',
    start: 2022,
    end: 2024,
    summary: 'Highlights, outcomes, or what you learned.'
  },
  {
    type: 'education',
    title: 'Degree',
    org: 'School',
    start: 2018,
    end: 2022,
    summary: 'Focus area, honours, or notable work.'
  }
];
