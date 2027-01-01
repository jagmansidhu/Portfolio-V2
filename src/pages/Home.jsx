import { Link } from 'react-router-dom';
import Contents from '../components/Contents';
import Out from '../components/Out';
import SiteHeader from '../components/SiteHeader';
import Tech from '../components/Tech';
import { reach } from '../lib/reach';
import content from '../../content/portfolio-content.json';
import './Home.css';

const { person, links, photos, featured, experience, projects, volunteering, dataProjects, skills, education } =
  content;

const skillRows = [
  ['Languages', skills.languages],
  ['Frameworks', skills.frameworksAndTesting],
  ['Systems & cloud', skills.systemsAndCloud],
];

const printContact = [person.email, links.website, links.github, links.linkedin].map((s) =>
  s.replace(/^https?:\/\//, '').replace(/\/$/, '')
);

const toWork = reach(() => import('./Work'));

const sections = [
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'volunteering', label: 'Volunteering' },
  { id: 'research', label: 'Research & data' },
  { id: 'education', label: 'Education' },
  { id: 'skills', label: 'Skills' },
];

function Section({ id, title, children }) {
  return (
    <section id={id} tabIndex={-1} className="home-section" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  );
}

function Entry({ item, title, org }) {
  return (
    <li className="entry">
      {item.when && (
        <p className={`entry-when${item.current ? ' is-current' : ''}`}>{item.when}</p>
      )}
      <div className="entry-body">
        <div className="entry-head">
          <h3>
            <Link className="entry-link" to={`/work/${item.slug}`} {...toWork}>
              {title}
              {org && <span className="entry-org">, {org}</span>}
              <span className="entry-go">
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </Link>
          </h3>
          {item.award && <p className="entry-award">{item.award}</p>}
        </div>
        <p className="entry-line">{item.line}</p>
        <p className="entry-summary print-only">{item.summary}</p>
        <Tech tech={item.tech} className="entry-tech print-only" />
      </div>
    </li>
  );
}

export default function Home({ theme, onToggleTheme }) {
  return (
    <div className="home">
      <SiteHeader theme={theme} onToggleTheme={onToggleTheme} />
      <Contents items={sections} />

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
            {projects.filter(({ hidden }) => !hidden).map((project) => (
              <Entry key={project.title} item={project} title={project.title} />
            ))}
          </ul>
        </Section>

        <Section id="volunteering" title="Volunteering">
          <ul className="entries">
            {volunteering.map((job) => (
              <Entry key={job.company} item={job} title={job.role} org={job.company} />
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
                <p className="entry-when is-current">{school.when}</p>
                <div className="entry-body">
                  <h3>{school.institution}</h3>
                  <p className="entry-summary">{school.degree}</p>
                  <p className="entry-tech">{school.coursework.join(', ')}</p>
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
