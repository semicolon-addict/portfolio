// The macOS parts around the pages: the menu bar, the Dock and the windows.
import { useEffect, useState } from 'react'
import { EMAIL, FIVERR, GITHUB, LINKEDIN, NAME, RESUME } from './content.js'

const format = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 5000)
    return () => clearInterval(timer)
  }, [])
  return <time>{format.format(now).replaceAll(',', '')}</time>
}

export function MenuBar() {
  return (
    <header>
      <a className="mark" href="#top">{NAME}</a>
      <nav aria-label="Main">
        <a href="#skills">Skills</a>
        <a href="#projects">Projects</a>
        <a href="#experience">Experience</a>
        <a href="#contact">Contact</a>
      </nav>
      <Clock />
    </header>
  )
}

const away = { target: '_blank', rel: 'noopener' }
const APPS = [
  { name: 'Skills', href: '#skills', icon: 'M6 8l4 4-4 4M12.5 16.5H18' },
  { name: 'Projects', href: '#projects', icon: 'M4 8.2A1.7 1.7 0 0 1 5.700 6.500h3.600l1.900 2h7.100A1.700 1.700 0 0 1 20 10.200v6.100a1.700 1.700 0 0 1-1.700 1.700H5.700A1.700 1.700 0 0 1 4 16.300ZM4 11.500h16' },
  { name: 'Experience', href: '#experience', icon: 'M5.500 8.500h13a1.500 1.500 0 0 1 1.500 1.500v7a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17v-7a1.500 1.500 0 0 1 1.500-1.500ZM9 8.500V7a1.500 1.500 0 0 1 1.500-1.500h3A1.500 1.500 0 0 1 15 7v1.500M4 12.800h16' },
  null,
  { name: 'LinkedIn', href: LINKEDIN, letters: 'in', ...away },
  { name: 'Gmail', href: `mailto:${EMAIL}`, icon: 'M5.500 6.500h13A1.500 1.500 0 0 1 20 8v8a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 16V8a1.500 1.500 0 0 1 1.500-1.500ZM4.500 7.500l7.500 6 7.500-6' },
  GITHUB && { name: 'GitHub', href: GITHUB, letters: 'gh', ...away },
  { name: 'Fiverr', href: FIVERR, letters: 'fi', ...away },
  { name: 'Resume', href: import.meta.env.BASE_URL + RESUME, download: true, icon: 'M7.500 4.500h6l4 4v10a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1ZM13.500 4.500v4h4M9 12.500h6M9 15.500h6' },
].filter((app) => app !== '')

export function Dock() {
  return (
    <nav className="dock" aria-label="Dock">
      {APPS.map((app, i) => {
        if (!app) return <i key={i} />
        const { name, icon, letters, ...link } = app
        return (
          <a key={name} className={`app ${name.toLowerCase()}`} {...link}>
            <span className="tip">{name}</span>
            <span className="icon" aria-hidden="true">{letters ?? <svg viewBox="0 0 24 24"><path d={icon} /></svg>}</span>
          </a>
        )
      })}
    </nav>
  )
}

// A window. The one being read is active, so its buttons are in colour.
export function Window({ title, level: Title = 'h3', id, className = '', children, ...props }) {
  return (
    <div className={`window ${className}`} {...props}>
      <div className="bar">
        <span className="lights" aria-hidden="true"><i /><i /><i /></span>
        <Title id={id}>{title}</Title>
      </div>
      {children}
    </div>
  )
}
