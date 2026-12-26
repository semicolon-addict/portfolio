import { useRef, useState } from 'react'
import { Window } from './Desktop.jsx'
import { EMAIL, FIVERR, GITHUB, JOBS, LINKEDIN, MORE, PROJECTS, RESUME, SKILLS } from './content.js'

const mail = (subject) => `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`
// Other sites open in a new tab, so the portfolio stays open.
const away = { target: '_blank', rel: 'noopener' }
const Items = ({ list, label }) => (
  <ul className="items" aria-label={label}>
    {list.map((x) => <li key={x}>{x}</li>)}
  </ul>
)

export function Skills() {
  return (
    <section id="skills" className="page" aria-labelledby="skills-title">
      <h2 id="skills-title">Skills</h2>
      {SKILLS.map((s) => (
        <article key={s.title} data-mood={s.mood}>
          <Window title={s.title}>
            <div className="body">
              <p className="lead">{s.text}</p>
              <Items list={s.items} label={`${s.title} skills`} />
            </div>
          </Window>
        </article>
      ))}
    </section>
  )
}

export function Projects() {
  const [open, setOpen] = useState(0)
  const tabs = useRef([])
  const move = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = (open + step + PROJECTS.length) % PROJECTS.length
    setOpen(next)
    tabs.current[next].focus()
  }
  return (
    <section id="projects" className="page tall" aria-labelledby="projects-title" data-mood={PROJECTS[open].mood}>
      <h2 id="projects-title">Projects</h2>
      <Window title={PROJECTS[open].tab} className="finder">
      <div className="tabs" role="tablist" aria-labelledby="projects-title" onKeyDown={move}>
        {PROJECTS.map((g, i) => (
          <button key={g.tab} ref={(b) => (tabs.current[i] = b)} role="tab" id={`tab-${i}`} aria-controls="panel" aria-selected={i === open} tabIndex={i === open ? 0 : -1} onClick={() => setOpen(i)}>
            {g.tab}
          </button>
        ))}
      </div>
      <div className="panel" role="tabpanel" id="panel" aria-labelledby={`tab-${open}`} tabIndex={0}>
        {PROJECTS[open].items.map((p) => (
          <article key={p.title} className="project">
            {p.image && <img src={import.meta.env.BASE_URL + p.image} alt="" loading="lazy" />}
            <h4>{p.title}</h4>
            {p.note && <p className="note">{p.note}</p>}
            <p>{p.text}</p>
            <Items list={p.tools} label="Made with" />
            {(p.code || p.demo) && (
              <p className="links">
                {p.code && <a href={p.code}>Code</a>} {p.demo && <a href={p.demo}>Demo</a>}
              </p>
            )}
          </article>
        ))}
      </div>
      </Window>
    </section>
  )
}

export function Experience() {
  return (
    <section id="experience" className="page" aria-labelledby="experience-title">
      <h2 id="experience-title">Experience</h2>
      <ol className="jobs">
        {JOBS.map((j) => (
          <li key={j.company} data-mood={j.mood}>
            <Window title={j.company}>
              <div className="body">
                <p className="lead">{j.role}</p>
                <p className="note">{j.dates}</p>
                <ul>{j.points.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
            </Window>
          </li>
        ))}
      </ol>
      <div data-mood="proud" data-hat="">
        <Window title="Education and awards">
          <dl className="body list">
            {MORE.map((m) => <div key={m.title}><dt>{m.title}</dt><dd>{m.text}</dd></div>)}
          </dl>
        </Window>
      </div>
    </section>
  )
}

export function Contact({ onLook }) {
  const watch = (look) => ({ onPointerEnter: () => onLook(look), onFocus: () => onLook(look), onPointerLeave: () => onLook(null), onBlur: () => onLook(null) })
  // Freelance sits inside the Hire me row but has a look of its own.
  const freelance = {
    onPointerEnter: () => onLook('freelance'),
    onPointerLeave: () => onLook('hire'),
    onFocus: (e) => {
      e.stopPropagation()
      onLook('freelance')
    },
  }
  return (
    <footer id="contact" aria-labelledby="contact-title">
      <h2 id="contact-title" className="sr">Thank you. Get in touch.</h2>
      <div className="thanks" aria-hidden="true" />
      <div className="bye">
        <Window title="Contact" level="p" className="active">
          <ul className="body list reach">
            <li {...watch('linkedin')}><a href={LINKEDIN} {...away}>LinkedIn<span>{LINKEDIN.split('/').pop()}</span></a></li>
            <li {...watch('gmail')}><a href={mail('Hello Rugved')}>Gmail<span>{EMAIL}</span></a></li>
            {GITHUB && <li {...watch('github')}><a href={GITHUB} {...away}>GitHub<span>{GITHUB.split('/').pop()}</span></a></li>}
            <li {...watch('hire')} className="hire">
              <span>Hire me</span>
              <a className="button main" href={import.meta.env.BASE_URL + RESUME} download aria-label="Full-time: download my resume">Full-time</a>
              <a className="button" href={FIVERR} {...away} {...freelance}>Freelance</a>
            </li>
          </ul>
        </Window>
        <div className="last" aria-hidden="true" />
      </div>
    </footer>
  )
}
