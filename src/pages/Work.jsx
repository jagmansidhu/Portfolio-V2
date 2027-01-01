import { useLayoutEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Contents from '../components/Contents';
import Out from '../components/Out';
import SiteHeader from '../components/SiteHeader';
import Tech from '../components/Tech';
import content from '../../content/portfolio-content.json';
import './Work.css';

const writeUps = import.meta.glob('../../content/work/*.md', { eager: true, import: 'default' });

const sections = {
  experience: content.experience,
  projects: content.projects.filter(({ hidden }) => !hidden),
  volunteering: content.volunteering,
  research: content.dataProjects,
};

export default function Work({ theme, onToggleTheme }) {
  const { slug } = useParams();
  const [section, items] = Object.entries(sections).find(([, list]) => list.some((item) => item.slug === slug)) ?? [];
  const item = items?.find((it) => it.slug === slug);
  const title = item?.role ?? item?.title;

  useLayoutEffect(() => {
    if (!title) return;
    const before = document.title;
    document.title = `${title}${item.company ? `, ${item.company}` : ''} | ${before}`;
    window.scrollTo(0, 0);
    return () => {
      document.title = before;
    };
  }, [item, title]);

  if (!item) return <Navigate to="/" replace />;

  const { html, headings } = writeUps[`../../content/work/${slug}.md`];
  const actions = [
    ['Live', item.projectLink],
    ['Paper', item.paperLink],
    ['GitHub', item.githubLink],
    ['Post', item.linkedinLink],
  ].filter(([, href]) => href);

  return (
    <div className="work">
      <SiteHeader theme={theme} onToggleTheme={onToggleTheme} />
      {headings.length > 1 && <Contents items={headings} />}
      <main className="work-main">
        <Link className="work-back" to={`/#${section}`}>
          Back to résumé
        </Link>
        <h1>{title}</h1>
        {item.company && <p>{item.company}</p>}
        <p className="work-soft">{[item.when, item.award].filter(Boolean).join('. ')}</p>
        <Tech tech={item.tech} className="work-soft" />
        {actions.length > 0 && (
          <p className="work-actions">
            {actions.map(([label, href]) => (
              <Out key={label} href={href} className="link">
                {label}
              </Out>
            ))}
          </p>
        )}
        <article className="work-body" dangerouslySetInnerHTML={{ __html: html }} />
      </main>
    </div>
  );
}
