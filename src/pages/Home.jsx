import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import LocalTime from '../components/LocalTime';
import content from '../../content/portfolio-content.json';
import './Home.css';

const { person, links, photos, featured, experience, projects, dataProjects, skills, education } =
  content;

const skillRows = [
  ['Languages', skills.languages],
  ['Frameworks', skills.frameworks],
  ['Data & auth', skills.databasesAndSecurity],
  ['Cloud', skills.cloudAndDevops],
];

const printContact = [person.email, links.website, links.github, links.linkedin].map((s) =>
  s.replace(/^https?:\/\//, '').replace(/\/$/, '')
);

function Out({ href, children, ...rest }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" {...rest}>
      {children}
    </a>
  );
}

function Section({ id, title, children }) {
  return (
    <section id={id} className="home-section" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  );
}

function Entry({ item, title, org }) {
  const actions = [
    ['Live', item.projectLink],
    ['Paper', item.paperLink],
    ['GitHub', item.githubLink],
    ['Post', item.linkedinLink],
  ].filter(([, href]) => href);

  return (
    <li className="entry">
      {item.when && (
        <p className={`entry-when${item.current ? ' is-current' : ''}`}>{item.when}</p>
      )}
      <div className="entry-body">
        <div className="entry-head">
          <h3>
            {title}
            {org && <span className="entry-org">, {org}</span>}
          </h3>
          {item.award && <p className="entry-award">{item.award}</p>}
          {actions.length > 0 && (
            <p className="entry-actions">
              {actions.map(([label, href]) => (
                <Out key={label} href={href} className="link" aria-label={`${title}: ${label}`}>
                  {label}
                </Out>
              ))}
            </p>
          )}
        </div>
        <p className="entry-summary">{item.summary}</p>
        {item.tech && <p className="entry-tech">{item.tech.join(', ')}</p>}
      </div>
    </li>
  );
}

export default function Home({ theme, onToggleTheme }) {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="home">
      <header className="home-top">
        <nav aria-label="Main">
          <Link to="/" aria-current="page">
            Home
          </Link>
          <Link to="/books">Library</Link>
          <Link to="/music">Music</Link>
        </nav>
        <p className="home-place">
          <span className="home-city">{person.location}</span>
          <LocalTime timeZone={person.timeZone} />
          <button
            type="button"
            className="theme-toggle"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor" />
            </svg>
          </button>
        </p>
      </header>

      <main className="home-main">
        <section className="intro">
          <img className="intro-photo" src={photos.avatar.path} alt="" width="48" height="48" />
          <h1>{person.name}</h1>
          <p className="intro-role">
            {person.role}
            <span>, {person.affiliation}</span>
          </p>
          <p className="print-only">{printContact.join('  ·  ')}</p>
          <div className="intro-copy">
            {person.intro.map((parts, i) => (
              <p key={i}>
                {parts.map((part) =>
                  typeof part === 'string' ? (
                    part
                  ) : (
                    <Out key={part.href} href={part.href} className="link">
                      {part.text}
                    </Out>
                  )
                )}
              </p>
            ))}
          </div>
          <p className="intro-links">
            <a className="link" href={links.email}>
              Email
            </a>
            <Out className="link" href={links.github}>
              GitHub
            </Out>
            <Out className="link" href={links.linkedin}>
              LinkedIn
            </Out>
            <button type="button" className="link" onClick={() => window.print()}>
              Print résumé
            </button>
          </p>
        </section>

        <ul className="featured" aria-label="Featured work">
          {featured.map((item) => (
            <li key={item.link}>
              <Out href={item.link}>
                <img src={item.image} alt="" width="1280" height="800" />
                <span className="featured-title">{item.title}</span>
                <span className="featured-type">{item.type}</span>
              </Out>
            </li>
          ))}
        </ul>

        <Section id="experience" title="Experience">
          <ul className="entries">
            {experience.map((job) => (
              <Entry key={job.company} item={job} title={job.role} org={job.company} />
            ))}
          </ul>
        </Section>

        <Section id="projects" title="Projects">
          <ul className="entries">
            {projects.map((project) => (
              <Entry key={project.title} item={project} title={project.title} />
            ))}
          </ul>
        </Section>

        <Section id="research" title="Research & data">
          <ul className="entries">
            {dataProjects.map((project) => (
              <Entry key={project.title} item={project} title={project.title} />
            ))}
          </ul>
        </Section>

        <Section id="education" title="Education">
          <ul className="entries">
            {education.map((school) => (
              <li key={school.institution} className="entry">
                <p className="entry-when is-current">4th year</p>
                <div className="entry-body">
                  <h3>{school.institution}</h3>
                  <p className="entry-summary">{school.degree}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="skills" title="Skills">
          <dl className="entries is-tight">
            {skillRows.map(([label, list]) => (
              <div key={label} className="entry">
                <dt className="entry-when">{label}</dt>
                <dd className="entry-body">{list.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </Section>
      </main>

      <footer className="home-foot">
        <p>
          Say hello at{' '}
          <a className="link" href={links.email}>
            {person.email}
          </a>
        </p>
      </footer>
    </div>
  );
}
