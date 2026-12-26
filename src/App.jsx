import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import ProjectGraph from './ProjectGraph.jsx'

const USERNAME = 'mihirhbhatt'
const LINKEDIN_URL = 'https://www.linkedin.com/in/mihirhbhatt/'
const CALCULATOR_URL = 'https://aviss-calculator.vercel.app/'
const IS_MAC = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.userAgent)
const MOD_LABEL = IS_MAC ? 'Cmd' : 'Ctrl'
const CV_URL = `${import.meta.env.BASE_URL}Mihir_Bhatt_CV.docx`
const REPO_ENDPOINT = `https://api.github.com/users/${USERNAME}/repos?type=owner&sort=updated&direction=desc&per_page=100`

function getLocalTimeTheme(date = new Date()) {
  const hour = date.getHours()
  return hour >= 7 && hour < 19 ? 'light' : 'dark'
}

const skills = [
  { group: 'AI Governance', items: ['AI risk', 'Governance & compliance', 'Responsible AI'] },
  { group: 'AI Security', items: ['AI artifact scanning', 'RAG content security', 'Local-first scanning'] },
  { group: 'GRC', items: ['Governance, risk & compliance', 'PCI DSS', 'Compliance workflows'] },
  { group: 'DevSecOps', items: ['CI/CD security', 'GitHub Actions', 'Jenkins', 'GitLab CI/CD'] },
  { group: 'Infrastructure as Code', items: ['Terraform', 'Ansible', 'Python', 'PowerShell'] },
  { group: 'AI', items: ['AI and DevOps', 'AI-assisted workflows', 'RAG systems'] },
]

const featuredAreas = [
  {
    number: '01',
    tag: 'AI · DEVOPS · PLATFORM ENGINEERING',
    title: 'AI and DevOps',
    description: 'Practical, implementation-focused ideas for bringing AI into DevOps, platform engineering, cloud, CI/CD, SRE, security, and infrastructure workflows.',
    tech: ['AI', 'DevOps', 'Cloud', 'Platform engineering'],
    href: `https://github.com/${USERNAME}/aianddevops`,
    cta: 'Explore on GitHub',
  },
  {
    number: '02',
    tag: 'POST-QUANTUM · COMPLIANCE',
    title: 'PQC + PCI-DSS Compliance Lab',
    description: 'A hands-on lab exploring post-quantum cryptography (PQC) and PCI-DSS compliance.',
    tech: ['Python', 'Post-quantum cryptography', 'PCI DSS'],
    href: `https://github.com/${USERNAME}/pqc-pci-dss-lab`,
    cta: 'Explore on GitHub',
  },
  {
    number: '03',
    tag: 'AI SECURITY · DEVELOPER TOOLS',
    title: 'Verifii',
    description: 'A local-first security scanner for AI artifacts and RAG content, with a shared heuristic scanner for CLI, CI, and browser workflows.',
    tech: ['JavaScript', 'AI security', 'CLI', 'CI'],
    href: `https://github.com/${USERNAME}/verifii`,
    cta: 'Explore on GitHub',
  },
]

const isoProject = { title: 'ISO 42001 MCP', tag: 'AI GOVERNANCE · GRC', repo: 'iso42001-mcp', description: 'An MCP server for managing AI governance workflows using ISO/IEC 42001 and mappings to related laws and frameworks.', tech: ['TypeScript', 'AI governance', 'ISO 42001', 'MCP'], website: 'https://mihirhbhatt.github.io/iso42001-mcp/' }
const grcLabProject = { title: 'GRC Engineering Lab', tag: 'GRC · ENGINEERING', repo: 'GRC-ENG-LAB', description: 'A hands-on lab for GRC engineering: making governance, risk, and compliance work repeatable and automated.', tech: ['TypeScript', 'GRC', 'Automation'] }

const starProjects = [
  { title: 'Quantum Security Risk & Compliance', tag: 'POST-QUANTUM · GRC', repo: 'quantum-security-risk-compliance', description: 'Hands-on labs and templates for quantum security risk, post-quantum migration, governance, and compliance readiness.', tech: ['Python', 'Post-quantum', 'GRC'] },
  { title: 'AI Governance', tag: 'AI GOVERNANCE', repo: 'AiGovernance', description: 'Practical approaches to AI governance, risk, and responsible AI.', tech: ['Python', 'AI governance', 'AI risk'] },
  { title: 'AI Security Projects', tag: 'AI SECURITY', repo: 'Ai-Security-Projects', description: 'A collection of projects exploring how to secure AI systems and workflows.', tech: ['Python', 'AI security'] },
  { title: 'LLM Jailbreak Lab', tag: 'AI SECURITY · RED TEAMING', repo: 'llm_jailbreak_lab', description: 'A lab for studying LLM jailbreak techniques and testing model defenses.', tech: ['Python', 'LLM security', 'Red teaming'] },
]

const spotlightProject = {
  title: 'Agentic Risk Studio',
  tag: 'AI SECURITY · AI RISK',
  repo: 'aviss-calculator',
  description: 'A browser-based calculator for exploring vulnerabilities in agentic AI systems.',
  tech: ['AI security', 'AI risk'],
}
const veilProject = {
  title: 'Veil',
  tag: 'AI SECURITY · PRIVACY',
  repo: 'veil',
  description: 'A local-first AI workspace prototype that detects and protects sensitive information before model calls.',
  tech: ['Python', 'AI security', 'Privacy'],
  website: 'https://mihirhbhatt.github.io/veil/',
}
const grcSkillsProject = {
  title: 'GRC Skills Suite',
  tag: 'GRC · AI GOVERNANCE',
  repo: 'grcskillssuite',
  description: 'A catalogue of agent skills that brings guidance for security, risk, privacy, and responsible AI into practical governance workflows.',
  tech: ['GRC', 'AI governance', 'Responsible AI'],
}
const GRC_SKILLS_URL = 'https://mihirhbhatt.github.io/grcskillssuite/'
const graphStarProjects = [grcSkillsProject, veilProject, spotlightProject, isoProject, ...starProjects.slice(0, 2), grcLabProject, ...starProjects.slice(2)]

const agentSuggestions = ['What does Mihir work on?', 'What about AI governance?', 'How can I get in touch?']

function getAgentResponse(question) {
  const query = question.toLowerCase()

  if (/\bgrc\s*skills?\s*suite\b/.test(query)) {
    return {
      text: 'GRC Skills Suite is a catalogue of agent skills for security, risk, privacy, and responsible AI. Its guidance supports governance work but does not establish compliance or replace an audit.',
      link: { label: 'Explore GRC Skills Suite', href: GRC_SKILLS_URL },
    }
  }
  if (/\bveil\b/.test(query)) {
    return {
      text: 'Veil is a local-first AI workspace prototype that detects and protects sensitive information before model calls, with a CLI and local agent skills. Detection is heuristic and can miss data.',
      link: { label: 'Explore Veil', href: `https://github.com/${USERNAME}/${veilProject.repo}` },
    }
  }
  if (/\b(aivss|aviss|agentic risk|risk calculator)\b/.test(query)) {
    return {
      text: 'Agentic Risk Studio is a browser-based calculator for exploring vulnerabilities in agentic AI systems. Its results are assessment guidance, not certification.',
      link: { label: 'Open the calculator', href: CALCULATOR_URL },
    }
  }
  if (/\b(ai security|rag|ai artifact|llm security)\b/.test(query)) {
    return {
      text: 'Mihir is exploring AI security through local-first scanning of AI artifacts and RAG content. His Verifii project supports developer and CI workflows while keeping file contents on the machine running the scan.',
      link: { label: 'Explore Verifii', href: `https://github.com/${USERNAME}/verifii` },
    }
  }
  if (/\b(ai governance|responsible ai|ai risk)\b/.test(query)) {
    return {
      text: 'Mihir is interested in AI governance, including how AI risk, governance, and compliance can be approached through practical engineering workflows.',
      link: { label: 'Explore AI Governance', href: `https://github.com/${USERNAME}/AiGovernance` },
    }
  }
  if (/\b(infrastructure as code|iac|terraform|ansible)\b/.test(query)) {
    return {
      text: 'Mihir’s Infrastructure as Code interests include Terraform and Ansible, alongside Python and PowerShell automation.',
      link: { label: 'Explore expertise', href: '#skills' },
    }
  }
  if (/\b(grc|governance|risk|compliance|pci.?dss)\b/.test(query)) {
    return {
      text: 'Mihir is interested in making governance, risk, and compliance workflows clearer and more repeatable. His public projects include a hands-on PCI-DSS and post-quantum cryptography lab.',
      link: { label: 'View the compliance lab', href: `https://github.com/${USERNAME}/pqc-pci-dss-lab` },
    }
  }
  if (/\b(devsecops|ci\/cd|security checks)\b/.test(query)) {
    return {
      text: 'Mihir focuses on bringing security and compliance checks closer to CI/CD and repeatable engineering workflows, alongside cloud and infrastructure automation.',
      link: { label: 'Read about Mihir', href: '#about' },
    }
  }
  if (/\bcloud security\b/.test(query)) {
    return {
      text: 'Mihir’s cloud security interests include AWS and Azure, policy and configuration controls, and infrastructure automation with tools such as Terraform and Ansible.',
      link: { label: 'Explore expertise', href: '#skills' },
    }
  }
  if (/\b(projects?|work(?:s|ing)?|repos?|github|verifii|pqc|aianddevops)\b/.test(query)) {
    return {
      text: 'Featured projects include GRC Skills Suite, Veil (a local-first AI privacy workspace), Agentic Risk Studio, AI and DevOps, the PQC + PCI-DSS Compliance Lab, and Verifii.',
      link: { label: 'Browse all projects', href: '#work' },
    }
  }
  if (/\bai\b/.test(query)) {
    return {
      text: 'Mihir explores practical AI applications in engineering, including AI and DevOps, AI governance, and AI security for artifacts and RAG content.',
      link: { label: 'Browse selected projects', href: '#work' },
    }
  }
  if (/\b(?:skills?|tools?|technology|technologies|tech stack|languages?|cloud|devops|automation|security)\b/.test(query)) {
    return {
      text: 'Mihir’s focus areas are GRC, DevSecOps, Infrastructure as Code, AI, AI governance, and AI security. He explores these through practical projects and ongoing learning.',
      link: { label: 'Explore expertise', href: '#skills' },
    }
  }
  if (/\b(contact|email|reach|connect|touch|website|location|where|toronto)\b/.test(query)) {
    return {
      text: 'Mihir is based in Toronto. You’re already on his portfolio website. To connect, find him on LinkedIn or GitHub.',
      link: { label: 'Connect on LinkedIn', href: LINKEDIN_URL },
    }
  }
  if (/\b(who|about|mihir|bio|background)\b/.test(query)) {
    return {
      text: 'Mihir Bhatt is an automation engineer and Cloud & DevOps enthusiast based in Toronto. He enjoys building practical, repeatable workflows across cloud, DevOps, security, and compliance.',
      link: { label: 'Read about Mihir', href: '#about' },
    }
  }
  return {
    text: 'I can help with information on Mihir’s background, skills, projects, and contact links. Try asking about one of those topics.',
  }
}

function Icon({ name }) {
  const paths = {
    arrow: <><path d="M7 17 17 7" /><path d="M7 7h10v10" /></>,
    bot: <><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M12 4v4m-4 5h.01M16 13h.01M9 17h6" /><path d="M9 4h6" /></>,
    github: <><path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 19 4.77 5.07 5.07 0 0 0 18.91 1S17.73.65 15 2.48a13.38 13.38 0 0 0-7 0C5.27.65 4.09 1 4.09 1A5.07 5.07 0 0 0 4 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 8 18.13V22" /></>,
    moon: <><path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
    code: <><path d="m16 18 6-6-6-6M8 6l-6 6 6 6m6-16-4 20" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    cloud: <><path d="M20 16.2A4.5 4.5 0 0 0 18 7.5h-1.3A7 7 0 1 0 4 15.8" /><path d="M8 16h8m-4-4v8" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    terminal: <><path d="m4 17 6-6-6-6m8 14h8" /></>,
    star: <><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" /></>,
    fork: <><circle cx="6" cy="6" r="2" /><circle cx="18" cy="18" r="2" /><circle cx="6" cy="18" r="2" /><path d="M6 8v8m12 0v-3a5 5 0 0 0-5-5H8" /></>,
    "download": <><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name] || paths.code}</svg>
}

function SectionHeading({ eyebrow, title, note }) {
  return <div className="section-heading">
    <div>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
    </div>
    {note && <p className="section-note">{note}</p>}
  </div>
}

function RepoCard({ repo }) {
  const description = repo.description || 'No description added yet. Visit the repository to learn more.'
  return <article className="repo-card">
    <div className="repo-top">
      <span className="repo-icon"><Icon name="code" /></span>
      <a className="repo-link" href={repo.html_url} target="_blank" rel="noreferrer" aria-label={`Open ${repo.name} on GitHub`}><Icon name="arrow" /></a>
    </div>
    <h3><a href={repo.html_url} target="_blank" rel="noreferrer">{repo.name.replaceAll('-', ' ').replaceAll('_', ' ')}</a></h3>
    <p className="repo-description">{description}</p>
    <div className="repo-meta">
      {repo.language && <span className="language"><i />{repo.language}</span>}
      <span><Icon name="star" />{repo.stargazers_count}</span>
      <span><Icon name="fork" />{repo.forks_count}</span>
    </div>
    {repo.topics?.length > 0 && <div className="topic-list">{repo.topics.slice(0, 3).map(topic => <span key={topic}>{topic}</span>)}</div>}
  </article>
}

function AskAgent() {
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])
  const inputRef = useRef(null)
  const messagesRef = useRef(null)

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (open) messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, open])

  function ask(value) {
    const text = value.trim()
    if (!text) return
    setMessages(current => [...current, { role: 'visitor', text }, { role: 'agent', ...getAgentResponse(text) }])
    setQuestion('')
  }

  return <div className="ask-agent">
    {open && <section className="agent-panel" role="dialog" aria-label="Ask Mihir's portfolio agent">
      <div className="agent-header">
        <span className="agent-avatar"><Icon name="bot" /></span>
        <div><b>Ask Mihir</b><small><span className="status-dot" /> Portfolio assistant</small></div>
        <button className="agent-close" type="button" onClick={() => setOpen(false)} aria-label="Close Ask Mihir">×</button>
      </div>
      <div className="agent-messages" ref={messagesRef} aria-live="polite">
        <div className="agent-message agent-reply">Hi! I can answer questions about Mihir’s background, projects, and skills using information from this portfolio.</div>
        {messages.map((message, index) => <div className={`agent-message ${message.role === 'visitor' ? 'agent-question' : 'agent-reply'}`} key={`${index}-${message.role}`}>
          <p>{message.text}</p>
          {message.link && <a href={message.link.href} onClick={() => { if (message.link.href.startsWith('#')) setOpen(false) }}>{message.link.label} <Icon name="arrow" /></a>}
        </div>)}
        {messages.length === 0 && <div className="agent-suggestions">{agentSuggestions.map(suggestion => <button type="button" key={suggestion} onClick={() => ask(suggestion)}>{suggestion}</button>)}</div>}
      </div>
      <form className="agent-form" onSubmit={event => { event.preventDefault(); ask(question) }}>
        <label className="sr-only" htmlFor="agent-question">Ask a question about Mihir</label>
        <input id="agent-question" ref={inputRef} value={question} onChange={event => setQuestion(event.target.value)} placeholder="Ask about projects, skills..." autoComplete="off" />
        <button type="submit" aria-label="Send question" disabled={!question.trim()}><Icon name="arrow" /></button>
      </form>
      <p className="agent-disclaimer">Answers are based on this portfolio, not a live AI service.</p>
    </section>}
    <button className="agent-launcher" type="button" aria-expanded={open} aria-label={open ? 'Close Ask Mihir' : 'Open Ask Mihir'} onClick={() => setOpen(value => !value)}>
      <Icon name={open ? 'code' : 'bot'} /><span>{open ? 'Close' : 'Ask Mihir'}</span>
    </button>
  </div>
}

function CommandPalette({ open, onClose, repos }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [output, setOutput] = useState(null)
  const inputRef = useRef(null)

  const commands = useMemo(() => {
    const go = hash => () => { window.location.hash = hash; return null }
    const open = url => () => { window.open(url, '_blank', 'noopener'); return null }
    return [
      { id: 'home', label: 'Go to Home', hint: 'goto home', run: go('#home') },
      { id: 'about', label: 'Go to About', hint: 'goto about', run: go('#about') },
      { id: 'work', label: 'Go to Selected work', hint: 'goto work', run: go('#work') },
      { id: 'graph', label: 'Go to Project graph', hint: 'goto graph', run: go('#graph') },
      { id: 'repos', label: 'Go to Repositories', hint: 'goto repos', run: go('#repositories') },
      { id: 'skills', label: 'Go to Expertise', hint: 'goto skills', run: go('#skills') },
      { id: 'contact', label: 'Go to Contact', hint: 'goto contact', run: go('#contact') },
      { id: 'cv', label: 'Download CV', hint: 'download cv', run: () => { const a = document.createElement('a'); a.href = CV_URL; a.download = 'Mihir_Bhatt_CV.docx'; a.click(); return null } },
      { id: 'github', label: 'Open GitHub profile', hint: 'open github', run: open(`https://github.com/${USERNAME}`) },
      { id: 'whoami', label: 'whoami', hint: 'print bio', stay: true, run: () => ['Mihir Bhatt — automation engineer & Cloud/DevOps enthusiast', 'Toronto · GRC · DevSecOps · IaC · AI Governance & Security'] },
      { id: 'skills-list', label: 'skills', hint: 'list expertise', stay: true, run: () => skills.map(s => `${s.group.padEnd(24)} ${s.items.join(', ')}`) },
      { id: 'repos-list', label: 'ls repos', hint: 'list repositories', stay: true, run: () => repos.length ? repos.slice(0, 10).map(r => `${r.name}${r.language ? ` [${r.language}]` : ''}`) : ['No repositories loaded yet.'] },
      { id: 'help', label: 'help', hint: 'show commands', stay: true, run: () => ['Type to filter, ↑↓ to move, Enter to run, Esc to close.', 'Commands: goto <section>, open github, whoami, skills, ls repos'] },
    ]
  }, [repos])

  const results = useMemo(() => {
    const term = query.trim().toLowerCase()
    return term ? commands.filter(c => `${c.label} ${c.hint}`.toLowerCase().includes(term)) : commands
  }, [commands, query])

  useEffect(() => {
    if (open) { setQuery(''); setActive(0); setOutput(null); setTimeout(() => inputRef.current?.focus(), 0) }
  }, [open])

  useEffect(() => { setActive(0) }, [query])

  const execute = command => {
    if (!command) return
    const lines = command.run()
    if (command.stay) { setOutput({ title: command.label, lines }); setQuery('') } else onClose()
  }

  const onKeyDown = event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive(i => Math.min(i + 1, results.length - 1)) }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(i => Math.max(i - 1, 0)) }
    else if (event.key === 'Enter') { event.preventDefault(); execute(results[active]) }
    else if (event.key === 'Escape') onClose()
  }

  if (!open) return null
  return <div className="palette-backdrop" onMouseDown={onClose}>
    <div className="palette" role="dialog" aria-label="Command palette" onMouseDown={event => event.stopPropagation()}>
      <div className="palette-input"><span className="mono">$</span><input ref={inputRef} value={query} onChange={event => setQuery(event.target.value)} onKeyDown={onKeyDown} placeholder="Type a command or search…" aria-label="Command" autoComplete="off" spellCheck="false" /><kbd>esc</kbd></div>
      {output && <pre className="palette-output"><b>$ {output.title}</b>{'\n'}{output.lines.join('\n')}</pre>}
      <ul className="palette-list" role="listbox">
        {results.length ? results.map((c, i) => <li key={c.id} role="option" aria-selected={i === active} className={i === active ? 'active' : ''} onMouseEnter={() => setActive(i)} onClick={() => execute(c)}><span>{c.label}</span><small className="mono">{c.hint}</small></li>) : <li className="palette-empty">No matching command. Try “help”.</li>}
      </ul>
      <div className="palette-foot mono"><span>↑↓ navigate</span><span>↵ run</span><span>esc close</span></div>
    </div>
  </div>
}

function StatusBadge({ loading, error, repos }) {
  const [open, setOpen] = useState(false)
  const state = loading ? 'checking' : error ? 'off' : 'live'
  const label = { checking: 'SYNC', off: 'OFF', live: 'LIVE' }[state]

  useEffect(() => {
    if (!open) return
    const onKey = event => event.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const stats = useMemo(() => {
    if (!repos.length) return null
    const days = repo => (Date.now() - new Date(repo.pushed_at).getTime()) / 86400000
    const pct = n => Math.round((n / repos.length) * 100)
    const active = pct(repos.filter(repo => days(repo) <= 90).length)
    const documented = pct(repos.filter(repo => repo.description).length)
    const tagged = pct(repos.filter(repo => (repo.topics || []).length).length)
    const licensed = pct(repos.filter(repo => repo.license).length)
    const score = Math.round(active * 0.4 + documented * 0.25 + tagged * 0.2 + licensed * 0.15)
    return { score, active, documented, tagged, licensed, latest: Math.min(...repos.map(days)), languages: new Set(repos.map(repo => repo.language).filter(Boolean)).size }
  }, [repos])

  const score = stats?.score ?? 0
  const health = !stats ? (error ? 'DEGRADED' : 'SYNCING') : score >= 75 ? 'HEALTHY' : score >= 50 ? 'STABLE' : 'ATTENTION'
  const radius = 54
  const circumference = 2 * Math.PI * radius
  const bars = stats ? [['Recent activity', stats.active], ['Documented repos', stats.documented], ['Topic coverage', stats.tagged], ['Licensed repos', stats.licensed]] : []

  return <>
    <button type="button" className={`status-badge status-${state}`} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open} title="Open platform telemetry"><span className="status-dot" />{label}</button>
    {open && <div className="telemetry-backdrop" onClick={() => setOpen(false)} />}
    <aside className={open ? 'telemetry-panel open' : 'telemetry-panel'} role="dialog" aria-label="Platform telemetry" aria-hidden={!open}>
      <div className="telemetry-panel-head"><span className="eyebrow">PLATFORM TELEMETRY</span><button type="button" className="agent-close" onClick={() => setOpen(false)} aria-label="Close telemetry panel" tabIndex={open ? 0 : -1}>×</button></div>
      <div className="health-meter" role="meter" aria-label="Portfolio health score" aria-valuemin="0" aria-valuemax="100" aria-valuenow={score}>
        <svg viewBox="0 0 140 140" aria-hidden="true">
          <circle className="meter-track" cx="70" cy="70" r={radius} />
          <circle className="meter-fill" cx="70" cy="70" r={radius} strokeDasharray={circumference} strokeDashoffset={circumference * (1 - score / 100)} transform="rotate(-90 70 70)" />
        </svg>
        <div className="meter-value"><b>{loading ? '…' : stats ? score : '--'}</b><small>{health}</small></div>
      </div>
      <p className="telemetry-source mono"><span className={`status-badge-dot status-${state}`}><span className="status-dot" /></span> {state === 'live' ? 'LIVE · GITHUB API' : state === 'off' ? 'OFFLINE · GITHUB API' : 'CHECKING…'}</p>
      <div className="telemetry-bars">
        {stats ? bars.map(([name, value]) => <div className="bar-row" key={name}>
          <div className="bar-label"><span>{name}</span><span className="mono">{value}%</span></div>
          <div className="bar-track"><div className="bar-fill" style={{ width: `${value}%` }} /></div>
        </div>) : <p className="telemetry-empty">{loading ? 'Collecting telemetry…' : error || 'No telemetry available.'}</p>}
      </div>
      <div className="telemetry-stats">
        <div><b>{stats ? repos.length : '--'}</b><small>PUBLIC REPOS</small></div>
        <div><b>{stats ? stats.languages : '--'}</b><small>LANGUAGES</small></div>
        <div><b>{stats ? `${Math.max(0, Math.round(stats.latest))}d` : '--'}</b><small>LAST PUSH</small></div>
      </div>
    </aside>
  </>
}

function App() {
  const [theme, setTheme] = useState(() => getLocalTimeTheme())
  const [repos, setRepos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [language, setLanguage] = useState('All')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  useEffect(() => {
    const onKey = event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setPaletteOpen(open => !open) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    let timeoutId

    function scheduleNextChange() {
      const now = new Date()
      const next = new Date(now)
      if (now.getHours() < 7) next.setHours(7, 0, 0, 0)
      else if (now.getHours() < 19) next.setHours(19, 0, 0, 0)
      else {
        next.setDate(next.getDate() + 1)
        next.setHours(7, 0, 0, 0)
      }
      timeoutId = window.setTimeout(updateTheme, next.getTime() - now.getTime())
    }

    function updateTheme() {
      setTheme(getLocalTimeTheme())
      scheduleNextChange()
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        window.clearTimeout(timeoutId)
        updateTheme()
      }
    }

    scheduleNextChange()
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.clearTimeout(timeoutId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f4f6f2' : '#090c0b')
  }, [theme])

  useEffect(() => {
    const controller = new AbortController()
    async function loadRepos() {
      try {
        const response = await fetch(REPO_ENDPOINT, {
          headers: { Accept: 'application/vnd.github+json' },
          signal: controller.signal,
        })
        if (!response.ok) {
          if (response.status === 403) throw new Error('GitHub API rate limit reached. Please try again in a little while.')
          throw new Error(`GitHub returned status ${response.status}.`)
        }
        const data = await response.json()
        setRepos(data.filter(repo => !repo.fork && !repo.archived && !repo.disabled))
      } catch (err) {
        if (err.name !== 'AbortError') setError(err.message || 'Could not load repositories.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    loadRepos()
    return () => controller.abort()
  }, [])

  const languages = useMemo(() => ['All', ...new Set(repos.map(repo => repo.language).filter(Boolean).sort())], [repos])
  const visibleRepos = useMemo(() => {
    const term = search.trim().toLowerCase()
    return repos.filter(repo => {
      const matchesLanguage = language === 'All' || repo.language === language
      const haystack = `${repo.name} ${repo.description || ''} ${(repo.topics || []).join(' ')}`.toLowerCase()
      return matchesLanguage && (!term || haystack.includes(term))
    })
  }, [repos, search, language])

  const closeMenu = () => setMobileOpen(false)

  return <div className="site-shell">
    <div className="ambient ambient-one" />
    <div className="ambient ambient-two" />
    <header className="site-header">
      <a className="brand" href="#home" onClick={closeMenu} aria-label="Mihir Bhatt home"><span className="brand-mark">MB</span><span>mihir<span className="brand-dot">.</span></span></a>
      <StatusBadge loading={loading} error={error} repos={repos} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} repos={repos} />
      <button className="mobile-menu" aria-label="Toggle navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(!mobileOpen)}><Icon name="menu" /></button>
      <nav className={mobileOpen ? 'nav-links open' : 'nav-links'} aria-label="Main navigation">
        <a href="#about" onClick={closeMenu}>About</a>
        <a href="#work" onClick={closeMenu}>Selected work</a>
        <a href="#graph" onClick={closeMenu}>Graph</a>
        <a href="#repositories" onClick={closeMenu}>Repositories</a>
        <a href="#skills" onClick={closeMenu}>Expertise</a>
        <a className="nav-contact" href="#contact" onClick={closeMenu}>Let's connect <Icon name="arrow" /></a>
      </nav>
      <a className="cv-link" href={CV_URL} download="Mihir_Bhatt_CV.docx" aria-label="Download CV"><Icon name="download" /><span>CV</span></a>
      <button type="button" className="palette-trigger" onClick={() => setPaletteOpen(true)} aria-label={`Open command palette (${MOD_LABEL}+K)`}><Icon name="terminal" /><span>Command</span><kbd>{IS_MAC ? '⌘' : 'Ctrl'} K</kbd></button>
    </header>

    <main>
      <section className="hero section-wrap" id="home">
        <div className="hero-meta mono"><span>PORTFOLIO / NO. 001</span><span>TORONTO, CANADA</span></div>
        <div className="hero-visual" aria-hidden="true">
          <div className="visual-grid" />
          <div className="orbit orbit-a" /><div className="orbit orbit-b" />
          <div className="hero-planet"><span /></div>
          <div className="orbit-point" />
          <div className="visual-caption"><span className="status-dot" /> AI GOVERNANCE / SECURITY</div>
        </div>
        <div className="hero-title">
          <h1>Mihir<br /><span>Bhatt</span></h1>
        </div>
        <div className="hero-copy">
          <div className="availability"><span className="status-dot" /> AI GOVERNANCE · RISK · SECURITY · ENGINEERING</div>
          <p className="hero-lede">Exploring AI governance, risk, and security through practical controls and repeatable engineering workflows.</p>
          <div className="hero-actions">
            <a className="button button-primary" href="#work">Explore my work <Icon name="arrow" /></a>
            <a className="button button-quiet" href={LINKEDIN_URL} target="_blank" rel="noreferrer">Connect on LinkedIn <Icon name="arrow" /></a>
          </div>
          <div className="hero-footnote">
            <span className="mono">FOCUS / 06</span>
            <span className="focus-tags">
              {['AI Governance', 'AI Risk', 'AI Security', 'GRC', 'DevSecOps', 'IaC'].map(tag => <span key={tag}>{tag}</span>)}
            </span>
          </div>
        </div>
        <a className="hero-scroll" href="#about"><span /> SCROLL TO EXPLORE</a>
      </section>

      <section className="intro-strip">
        <div className="section-wrap strip-inner"><span className="eyebrow">MY APPROACH</span><p>Connect responsible AI principles with <span>practical engineering.</span> Make risks, controls, and decisions easier to understand.</p><span className="strip-index mono">[ 001 — 004 ]</span></div>
      </section>

      <section className="section-wrap section-block" id="about">
        <SectionHeading eyebrow="ABOUT ME" title="Bringing governance closer to the way we build." note="Based in Toronto, exploring AI governance, risk, security, and the engineering practices that connect them." />
        <div className="about-grid">
          <div className="about-main">
            <p className="about-statement">I’m interested in making AI governance and security <span>practical parts of engineering—not afterthoughts.</span></p>
            <p className="body-copy">In AI security, I’m exploring how to identify risks in AI artifacts and retrieval-augmented generation (RAG) content. My Verifii project takes a local-first approach, with a shared scanner for developer and CI workflows.</p>
            <p className="body-copy">My broader interests include governance, risk, and compliance (GRC), infrastructure as code (IaC), and DevSecOps—bringing security and governance closer to how cloud systems and software are built. I’m also exploring AI governance: how AI risks and requirements can be addressed with clear, practical processes.</p>
            <a className="text-link" href="#work">Explore selected projects <Icon name="arrow" /></a>
          </div>
          <div className="about-aside">
            <div className="aside-number">01 <span>/ AREAS OF FOCUS</span></div>
            <div className="principle"><b>AI governance & risk</b><p>Exploring responsible AI, governance processes, and ways to understand and address AI risks.</p></div>
            <div className="principle"><b>AI security</b><p>Local-first scanning for AI artifacts and RAG content, designed to fit developer and CI workflows.</p></div>
            <div className="principle"><b>GRC engineering</b><p>Making governance and security requirements easier to reason about through hands-on projects and automation.</p></div>
            <div className="principle"><b>DevSecOps</b><p>Bringing security and compliance checks closer to CI/CD and repeatable engineering workflows.</p></div>
            <div className="principle"><b>Infrastructure as Code</b><p>Using code and automation to make infrastructure changes more consistent and reviewable.</p></div>
            <div className="principle"><b>AI</b><p>Exploring practical ways to apply AI across engineering and DevOps workflows.</p></div>
          </div>
        </div>
      </section>

      <section className="section-wrap section-block" id="work">
        <SectionHeading eyebrow="SELECTED WORK" title="Turning governance into practice." note="Public projects exploring AI governance, security, compliance, and the engineering behind them." />
        <article className="project-spotlight">
          <div className="spotlight-copy">
            <p className="eyebrow">PROJECT SPOTLIGHT · GRC & AI GOVERNANCE</p>
            <h3>{grcSkillsProject.title}</h3>
            <p className="spotlight-lede">Put governance knowledge to work with AI agents.</p>
            <p>{grcSkillsProject.description} Explore framework-focused instructions, reference materials, and downloadable skills for compatible agents.</p>
            <p className="spotlight-note">Skills assist governance work; they do not establish compliance, provide legal advice, or replace an audit. Verify outputs against authoritative sources with a qualified reviewer.</p>
            <div className="hero-actions">
              <a className="button button-primary" href={GRC_SKILLS_URL} target="_blank" rel="noreferrer">Explore the catalogue <Icon name="arrow" /></a>
              <a className="button button-quiet" href={`https://github.com/${USERNAME}/${grcSkillsProject.repo}`} target="_blank" rel="noreferrer"><Icon name="github" /> View source <Icon name="arrow" /></a>
            </div>
          </div>
          <div className="spotlight-details">
            <p className="eyebrow">EXPLORE THE SUITE</p>
            <div><span className="mono">01</span><p><b>Browse frameworks</b><br />Find skills spanning security, privacy, risk, and responsible AI.</p></div>
            <div><span className="mono">02</span><p><b>Use with AI agents</b><br />Explore instructions and reference materials for compatible tools.</p></div>
            <div><span className="mono">03</span><p><b>Review with context</b><br />Use source links and qualified review to check outputs.</p></div>
          </div>
        </article>
        <article className="project-spotlight">
          <div className="spotlight-copy">
            <p className="eyebrow">PROJECT SPOTLIGHT · {isoProject.tag}</p>
            <h3>{isoProject.title}</h3>
            <p>{isoProject.description}</p>
            <div className="hero-actions">
              <a className="button button-primary" href={isoProject.website} target="_blank" rel="noreferrer">Visit website <Icon name="arrow" /></a>
              <a className="button button-quiet" href={`https://github.com/${USERNAME}/${isoProject.repo}`} target="_blank" rel="noreferrer"><Icon name="github" /> View source <Icon name="arrow" /></a>
            </div>
          </div>
          <div className="spotlight-details">
            <p className="eyebrow">PROJECT FOCUS</p>
            {isoProject.tech.map(tech => <div key={tech}><p><b>{tech}</b></p></div>)}
          </div>
        </article>
        <article className="project-spotlight">
          <div className="spotlight-copy">
            <p className="eyebrow">PROJECT SPOTLIGHT · AI PRIVACY</p>
            <h3>{veilProject.title}</h3>
            <p className="spotlight-lede">Protect sensitive information in AI workflows.</p>
            <p>{veilProject.description} Explore privacy tools through a local chat interface, command line, and agent-ready skills.</p>
            <p className="spotlight-note">Veil is a prototype. Detection is heuristic and can miss sensitive data; review content before sending it to a model.</p>
            <div className="hero-actions">
              <a className="button button-primary" href={veilProject.website} target="_blank" rel="noreferrer">Visit website <Icon name="arrow" /></a>
              <a className="button button-quiet" href={`https://github.com/${USERNAME}/${veilProject.repo}`} target="_blank" rel="noreferrer"><Icon name="github" /> View source <Icon name="arrow" /></a>
            </div>
          </div>
          <div className="spotlight-details">
            <p className="eyebrow">EXPLORE VEIL</p>
            <div><span className="mono">01</span><p><b>Inspect and protect</b><br />Detect and mask or tokenize sensitive values.</p></div>
            <div><span className="mono">02</span><p><b>Work locally</b><br />Use a local chat workspace, CLI, or agent skills.</p></div>
            <div><span className="mono">03</span><p><b>Restore with authorization</b><br />Restore tokenized values through a separate local operation.</p></div>
          </div>
        </article>
        <article className="project-spotlight">
          <div className="spotlight-copy">
            <p className="eyebrow">PROJECT SPOTLIGHT · AI RISK</p>
            <h3>{spotlightProject.title}</h3>
            <p className="spotlight-lede">Assess vulnerabilities in agentic AI systems.</p>
            <p>{spotlightProject.description} Explore risk factors using two scoring models and export assessment reports, with calculations performed in your browser.</p>
            <p className="spotlight-note">Results are assessment guidance, not certification. The models are not implementations of the current OWASP AIVSS release candidate.</p>
            <div className="hero-actions">
              <a className="button button-primary" href={CALCULATOR_URL} target="_blank" rel="noreferrer">Open calculator <Icon name="arrow" /></a>
              <a className="button button-quiet" href={`https://github.com/${USERNAME}/${spotlightProject.repo}`} target="_blank" rel="noreferrer"><Icon name="github" /> View source <Icon name="arrow" /></a>
            </div>
          </div>
          <div className="spotlight-details">
            <p className="eyebrow">EXPLORE THE ASSESSMENT</p>
            <div><span className="mono">01</span><p><b>Explore risk factors</b><br />Consider agentic and industry-specific inputs.</p></div>
            <div><span className="mono">02</span><p><b>Compare scoring models</b><br />Switch between two assessment workflows.</p></div>
            <div><span className="mono">03</span><p><b>Export your results</b><br />Generate JSON, CSV, or a printable report.</p></div>
          </div>
        </article>
        <article className="project-spotlight">
          <div className="spotlight-copy">
            <p className="eyebrow">PROJECT SPOTLIGHT · {grcLabProject.tag}</p>
            <h3>{grcLabProject.title}</h3>
            <p>{grcLabProject.description}</p>
            <div className="hero-actions">
              <a className="button button-primary" href={`https://github.com/${USERNAME}/${grcLabProject.repo}`} target="_blank" rel="noreferrer"><Icon name="github" /> Explore on GitHub <Icon name="arrow" /></a>
            </div>
          </div>
          <div className="spotlight-details">
            <p className="eyebrow">PROJECT FOCUS</p>
            {grcLabProject.tech.map(tech => <div key={tech}><p><b>{tech}</b></p></div>)}
          </div>
        </article>
        <div className="star-grid">{starProjects.map(item => <article className="featured-card star-card" key={item.repo}><div className="featured-top"><span className="star-badge"><Icon name="star" /> Star project</span><span className="featured-symbol"><Icon name="shield" /></span></div><p className="eyebrow">{item.tag}</p><h3>{item.title}</h3><p className="featured-description">{item.description}</p><div className="topic-list">{item.tech.map(tech => <span key={tech}>{tech}</span>)}</div><a className="text-link" href={`https://github.com/${USERNAME}/${item.repo}`} target="_blank" rel="noreferrer">Explore on GitHub <Icon name="arrow" /></a>{item.website && <a className="text-link" href={item.website} target="_blank" rel="noreferrer">Visit website <Icon name="arrow" /></a>}</article>)}</div>
        <div className="featured-grid">{featuredAreas.map(item => <article className="featured-card" key={item.number}><div className="featured-top"><span className="mono">{item.number} / 03</span><span className="featured-symbol"><Icon name={item.number === '01' ? 'shield' : item.number === '02' ? 'terminal' : 'cloud'} /></span></div><p className="eyebrow">{item.tag}</p><h3>{item.title}</h3><p className="featured-description">{item.description}</p><div className="topic-list">{item.tech.map(tech => <span key={tech}>{tech}</span>)}</div><a className="text-link" href={item.href} target="_blank" rel="noreferrer">{item.cta} <Icon name="arrow" /></a></article>)}</div>
      </section>

      <ProjectGraph starProjects={graphStarProjects} featuredAreas={featuredAreas} skills={skills} repos={repos} loading={loading} error={error} />

      <section className="repo-section" id="repositories">
        <div className="section-wrap section-block">
          <SectionHeading eyebrow="OPEN SOURCE & EXPERIMENTS" title="From the GitHub workshop." note="Loaded live from the GitHub public API. Repository descriptions and metadata come from GitHub." />
          <div className="repo-toolbar">
            <label className="search-box"><span className="sr-only">Search repositories</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m16 16 4 4" /></svg><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search repositories..." /></label>
            <label className="filter-box"><span className="sr-only">Filter by language</span><select value={language} onChange={e => setLanguage(e.target.value)}>{languages.map(item => <option key={item}>{item}</option>)}</select></label>
            <a className="button button-quiet all-repos" href={`https://github.com/${USERNAME}?tab=repositories`} target="_blank" rel="noreferrer">All repositories <Icon name="arrow" /></a>
          </div>
          {loading && <div className="repo-state"><span className="loader" /> Loading public repositories…</div>}
          {!loading && error && <div className="repo-state error-state"><b>Repositories couldn't be loaded.</b><p>{error}</p><button className="text-link" onClick={() => window.location.reload()}>Try again ↗</button><p>You can still browse the <a href={`https://github.com/${USERNAME}?tab=repositories`} target="_blank" rel="noreferrer">GitHub profile directly</a>.</p></div>}
          {!loading && !error && visibleRepos.length === 0 && <div className="repo-state">No repositories match those filters. Try another search.</div>}
          {!loading && !error && <div className="repo-grid">{visibleRepos.map(repo => <RepoCard key={repo.id} repo={repo} />)}</div>}
          {!loading && !error && <p className="repo-count mono">SHOWING {visibleRepos.length} OF {repos.length} PUBLIC REPOSITORIES · NON-FORKS</p>}
        </div>
      </section>

      <section className="section-wrap section-block" id="skills">
        <SectionHeading eyebrow="AREAS OF INTEREST" title="Governance, security, and engineering." note="Connected areas I explore through hands-on projects and ongoing learning." />
        <div className="skills-grid">{skills.map((skill, i) => <article className="skill-card" key={skill.group}><div className="skill-index mono">0{i + 1}</div><h3>{skill.group}</h3><div className="skill-tags">{skill.items.map(item => <span key={item}>{item}</span>)}</div></article>)}</div>
      </section>

      <section className="contact-section" id="contact"><div className="section-wrap contact-inner"><p className="eyebrow">LET'S CONNECT</p><h2>Good ideas start<br /><span>with a conversation.</span></h2><p>Interested in AI governance, risk, security, or building practical solutions together? Connect with me on LinkedIn or GitHub, or explore my projects here.</p><div className="hero-actions"><a className="button button-primary" href={LINKEDIN_URL} target="_blank" rel="noreferrer">Connect on LinkedIn <Icon name="arrow" /></a><a className="button button-quiet" href={`https://github.com/${USERNAME}`} target="_blank" rel="noreferrer"><Icon name="github" /> GitHub <Icon name="arrow" /></a><a className="button button-quiet" href="#work">Explore projects <Icon name="arrow" /></a></div></div></section>
    </main>

    <footer className="site-footer"><div className="section-wrap footer-inner"><a className="brand" href="#home"><span className="brand-mark">MB</span><span>mihir<span className="brand-dot">.</span></span></a><span className="footer-copy">A personal portfolio built with curiosity and care.</span><div className="footer-links"><a href={`https://github.com/${USERNAME}`} target="_blank" rel="noreferrer">GitHub <Icon name="arrow" /></a><a href="#home">Back to top ↑</a></div></div><div className="section-wrap footer-bottom"><span>© {new Date().getFullYear()} Mihir Bhatt · Toronto, Canada</span><span className="mono">BUILT WITH REACT + VITE</span></div></footer>
    <AskAgent />
  </div>
}

export default App
