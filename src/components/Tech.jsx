/** What something was built with: one line, or a line per project when `tech` is `{ project: [...] }`. */
export default function Tech({ tech = [], className }) {
  const stacks = Array.isArray(tech) ? [['', tech]] : Object.entries(tech);
  return stacks.map(
    ([project, tools]) =>
      tools.length > 0 && (
        <p key={project} className={className}>
          {project && <b>{project}: </b>}
          {tools.join(', ')}
        </p>
      )
  );
}
