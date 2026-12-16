// Portfolio knowledge graph: projects connected through shared focus areas and
// languages. Every edge carries the verbatim text that grounds it (its "receipt"),
// either from the curated portfolio content or from the GitHub API payload.

const LANGUAGE_NAMES = new Set([
  'python', 'javascript', 'typescript', 'jupyter notebook', 'shell', 'bash', 'powershell', 'html', 'css', 'dockerfile', 'hcl',
  'java', 'c#', 'c++', 'c', 'go', 'rust', 'ruby', 'php', 'swift', 'kotlin', 'vue', 'svelte', 'dart', 'lua', 'r', 'matlab', 'sql',
  'tex', 'makefile', 'batchfile', 'objective-c', 'perl', 'scala', 'julia', 'elixir', 'groovy', 'vim script',
])

// Aliases are written in normalised form: lower-case, camelCase split into words,
// separators (- _ . / :) turned into spaces. Longer aliases win over shorter ones,
// so "AI governance" never also produces a generic "AI" or "GRC" match.
export const FOCUS_AREAS = [
  { key: 'grc', label: 'GRC', aliases: ['grc', 'governance', 'risk', 'compliance', 'pci dss', 'isms', 'iso 27001', 'audit', 'soc 2', 'nist', 'control framework'] },
  { key: 'devsecops', label: 'DevSecOps', aliases: ['devsecops', 'devops', 'ci cd', 'cicd', 'ci', 'pipeline', 'github actions', 'jenkins', 'sre', 'platform engineering', 'automation', 'secret scanning', 'code review', 'continuous integration', 'continuous deployment', 'deployment', 'security', 'uipath', 'rpa'] },
  { key: 'iac', label: 'Infrastructure as Code', aliases: ['infrastructure as code', 'iac', 'terraform', 'ansible', 'infrastructure', 'cloud', 'aws', 'azure', 'bicep', 'kubernetes', 'docker', 'powershell'] },
  { key: 'ai', label: 'AI', aliases: ['ai', 'llm', 'machine learning', 'rag', 'ollama', 'genai', 'gpt', 'langchain', 'langgraph', 'webllm', 'chatbot', 'embedding', 'inference'] },
  { key: 'ai-governance', label: 'AI Governance', aliases: ['ai governance', 'responsible ai', 'ai risk', 'ai visibility', 'ai compliance', 'model governance', 'ai regulation', 'eu ai act'] },
  { key: 'ai-security', label: 'AI Security', aliases: ['ai security', 'ai cyber', 'llm security', 'llm jailbreak', 'jailbreak', 'red teaming', 'red team', 'redteam', 'guardrail', 'guard rail', 'ai artifact', 'rag content', 'prompt injection', 'llm safety', 'safety benchmark', 'secure ai', 'adversarial', 'ai defense', 'ai red'] },
]

const SPECIFIC_AI = new Set(['ai-governance', 'ai-security'])

const CONFIDENCE = { curated: 1, language: 0.95, topic: 0.9, description: 0.8, name: 0.7 }
const VERIFIED_KINDS = new Set(['curated', 'language', 'topic'])
const SOURCE_LABEL = {
  curated: 'portfolio · selected projects',
  language: 'GitHub API · language',
  topic: 'GitHub API · topics',
  description: 'GitHub API · description',
  name: 'GitHub API · name',
}

for (const area of FOCUS_AREAS) {
  area.matchers = area.aliases.map(alias => ({ alias, re: new RegExp(`(?<!\\w)${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\w)`, 'g') }))
}

// Lower-cases text while remembering where each output character came from,
// so matched phrases can be highlighted inside the original, verbatim text.
function normalize(text, splitCamel = true) {
  const src = String(text ?? '')
  let out = ''
  const map = []
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (splitCamel && /[A-Z]/.test(ch) && i > 0 && /[a-z0-9]/.test(src[i - 1])) { out += ' '; map.push(i) }
    if (/[-_./\\|:,–—]+/.test(ch)) { out += ' '; map.push(i); continue }
    if (/\s/.test(ch)) { if (out.endsWith(' ')) continue; out += ' '; map.push(i); continue }
    out += ch.toLowerCase(); map.push(i)
  }
  const trimmed = out.trim()
  const lead = out.length - out.trimStart().length
  return { text: trimmed, map: map.slice(lead, lead + trimmed.length) }
}

// Finds every focus-area mention in one piece of text. The text is scanned twice,
// with and without camelCase splitting, so "DevOps" and "AiCyberDefense" both work.
// Overlapping matches are resolved longest-first, so a specific phrase suppresses
// the generic aliases inside it ("AI governance" never also counts as "AI" or "governance").
function groundText(raw, kind, field) {
  if (!raw) return []
  const src = String(raw)
  const found = []
  for (const splitCamel of [true, false]) {
    const { text, map } = normalize(src, splitCamel)
    for (const area of FOCUS_AREAS) {
      for (const { alias, re } of area.matchers) {
        re.lastIndex = 0
        let match
        while ((match = re.exec(text))) found.push({ area: area.key, alias, start: map[match.index], end: map[match.index + alias.length - 1] + 1 })
      }
    }
  }
  found.sort((a, b) => b.alias.length - a.alias.length || a.start - b.start)
  const taken = []
  const out = []
  for (const hit of found) {
    if (taken.some(([start, end]) => hit.start < end && start < hit.end)) continue
    taken.push([hit.start, hit.end])
    out.push({ area: hit.area, kind, field, quote: src.slice(hit.start, hit.end), context: src, start: hit.start, end: hit.end })
  }
  return out
}

function repoNameFromHref(href) {
  return (href || '').split('/').filter(Boolean).pop() || ''
}

function isLanguage(value) {
  return LANGUAGE_NAMES.has(String(value || '').toLowerCase())
}

export function buildGraph({ starProjects = [], featuredAreas = [], skills = [], repos = [], username = 'mihirhbhatt' } = {}) {
  const projects = new Map()

  function project(key) {
    const id = `project:${key.toLowerCase()}`
    if (!projects.has(id)) {
      projects.set(id, { id, className: 'project', key, label: key.replaceAll('-', ' ').replaceAll('_', ' '), curated: null, tag: '', description: '', href: `https://github.com/${username}/${key}`, language: '', stars: 0, forks: 0, pushedAt: '', topics: [], live: false, degree: 0, _evidence: [] })
    }
    return projects.get(id)
  }

  starProjects.forEach((item, index) => {
    const node = project(item.repo)
    Object.assign(node, { curated: 'star', label: item.title, tag: item.tag, description: item.description, href: `https://github.com/${username}/${item.repo}`, order: index })
    node._evidence.push({ kind: 'curated', field: 'tag', text: item.tag }, ...item.tech.map((tech, i) => ({ kind: 'curated', field: `tech[${i}]`, text: tech })))
  })

  featuredAreas.forEach((item, index) => {
    const node = project(repoNameFromHref(item.href))
    Object.assign(node, { curated: 'featured', label: item.title, tag: item.tag, description: item.description, href: item.href, order: starProjects.length + index })
    node._evidence.push({ kind: 'curated', field: 'tag', text: item.tag }, ...item.tech.map((tech, i) => ({ kind: 'curated', field: `tech[${i}]`, text: tech })))
  })

  repos.forEach(repo => {
    const node = project(repo.name)
    Object.assign(node, { live: true, href: repo.html_url || node.href, language: repo.language || node.language, stars: repo.stargazers_count ?? node.stars, forks: repo.forks_count ?? node.forks, pushedAt: repo.pushed_at || node.pushedAt, topics: repo.topics || [] })
    if (!node.curated) { node.description = repo.description || ''; node.tag = node.tag || (repo.language ? repo.language : '') }
    node._evidence.push({ kind: 'name', field: 'name', text: repo.name }, { kind: 'description', field: 'description', text: repo.description }, ...(repo.topics || []).map((topic, i) => ({ kind: 'topic', field: `topics[${i}]`, text: topic })))
  })

  const nodes = new Map()
  const edges = new Map()
  const tools = new Map()

  function focusNode(key) {
    const id = `focus:${key}`
    if (!nodes.has(id)) {
      const area = FOCUS_AREAS.find(item => item.key === key)
      const skill = skills.find(item => item.group.toLowerCase() === area.label.toLowerCase())
      nodes.set(id, { id, className: 'focus', key, label: area.label, order: FOCUS_AREAS.indexOf(area), summary: skill?.items?.join(' · ') || '', degree: 0 })
    }
    return id
  }

  function toolNode(name) {
    const id = `tool:${name.toLowerCase()}`
    if (!tools.has(id)) tools.set(id, { id, className: 'tool', key: name.toLowerCase(), label: name, degree: 0 })
    else if (name.length > tools.get(id).label.length) tools.get(id).label = name
    return id
  }

  function addEdge(source, target, relation, evidence) {
    const id = `${source}|${relation}|${target}`
    if (!edges.has(id)) edges.set(id, { id, source, target, relation, evidence: [], confidence: 0, status: 'inferred' })
    const edge = edges.get(id)
    if (!edge.evidence.some(item => item.kind === evidence.kind && item.field === evidence.field && item.quote === evidence.quote)) edge.evidence.push(evidence)
    edge.confidence = Math.max(edge.confidence, CONFIDENCE[evidence.kind])
    if (VERIFIED_KINDS.has(evidence.kind)) edge.status = 'verified'
  }

  for (const node of projects.values()) {
    nodes.set(node.id, node)
    for (const item of node._evidence) {
      for (const hit of groundText(item.text, item.kind, item.field)) {
        const target = focusNode(hit.area)
        addEdge(node.id, target, 'HAS_FOCUS', { ...hit, origin: item.kind === 'curated' ? 'portfolio' : 'github', source: SOURCE_LABEL[item.kind] })
      }
      if (item.kind === 'curated' && isLanguage(item.text)) {
        const target = toolNode(item.text)
        addEdge(node.id, target, 'USES', { kind: 'curated', field: item.field, quote: item.text, context: item.text, start: 0, end: item.text.length, origin: 'portfolio', source: SOURCE_LABEL.curated })
      }
    }
    if (node.language) {
      const target = toolNode(node.language)
      addEdge(node.id, target, 'USES', { kind: 'language', field: 'language', quote: node.language, context: `"language": "${node.language}"`, start: 12, end: 12 + node.language.length, origin: 'github', source: SOURCE_LABEL.language })
    }
    delete node._evidence
  }

  // A project tagged with a specific AI area (security / governance) is not also
  // linked to the generic "AI" hub unless a curator tagged it that way explicitly.
  for (const edge of [...edges.values()]) {
    if (edge.target !== 'focus:ai' || edge.evidence.some(item => item.kind === 'curated')) continue
    if ([...edges.values()].some(other => other.source === edge.source && other.relation === 'HAS_FOCUS' && SPECIFIC_AI.has(other.target.slice(6)))) edges.delete(edge.id)
  }

  for (const tool of tools.values()) nodes.set(tool.id, tool)
  for (const edge of edges.values()) { nodes.get(edge.source).degree += 1; nodes.get(edge.target).degree += 1 }

  const nodeList = [
    ...[...projects.values()].sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.key.localeCompare(b.key)),
    ...FOCUS_AREAS.map(area => nodes.get(`focus:${area.key}`)),
    ...[...tools.values()].sort((a, b) => b.degree - a.degree || a.label.localeCompare(b.label)),
  ]
  const edgeList = [...edges.values()]
  const curatedEdges = edgeList.filter(edge => edge.evidence.some(item => item.kind === 'curated')).length

  return {
    nodes: nodeList,
    edges: edgeList,
    stats: {
      projects: projects.size,
      curated: [...projects.values()].filter(node => node.curated).length,
      live: [...projects.values()].filter(node => node.live).length,
      curatedEdges,
      verified: edgeList.filter(edge => edge.status === 'verified').length,
      inferred: edgeList.filter(edge => edge.status === 'inferred').length,
    },
  }
}
