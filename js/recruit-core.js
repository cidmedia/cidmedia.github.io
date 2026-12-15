// Shared recruitment rules: pipeline stages ↔ statuses seen by professionals, and
// transparent skill matching (never an opaque "AI score").
export const STAGES = [
  ['new', 'New Application'], ['screening', 'Screening'], ['shortlisted', 'Shortlisted'], ['interview', 'Interview'],
  ['selected', 'Selected'], ['hired', 'Hired'], ['rejected', 'Rejected'],
];
export const stageLabel = (id) => (STAGES.find(([s]) => s === id) || [id, id])[1];

/** What the professional sees for each stage. */
export function proStatus(app) {
  if (app.withdrawn) return ['withdrawn', 'Withdrawn'];
  if (app.stage === 'draft') return ['draft', 'Draft'];
  return {
    new: ['new', 'Applied'], screening: ['screening', 'Under Review'], shortlisted: ['shortlisted', 'Shortlisted'],
    interview: ['interview', 'Interview Scheduled'], selected: ['selected', 'Selected'], hired: ['hired', 'Selected'], rejected: ['rejected', 'Rejected'],
  }[app.stage] || ['new', 'Applied'];
}

/**
 * Match = required skills the professional lists ÷ required skills, as a percentage.
 * Skills, software and equipment all count; comparison is case-insensitive.
 */
export function skillMatch(person, required) {
  const have = new Set([...person.skills, ...person.software, ...person.equipment].map((s) => s.toLowerCase()));
  const req = [...new Set(required.map((s) => s.trim()).filter(Boolean))];
  const matched = req.filter((s) => have.has(s.toLowerCase()));
  return { matched, missing: req.filter((s) => !matched.includes(s)), percent: req.length ? Math.round((matched.length / req.length) * 100) : null, total: req.length };
}
