import {
  CATEGORIES,
  IMPACT_META,
  LAW_METADATA,
  NATIONAL_QUEUE_DATA,
  ROLLOUT_MILESTONES,
  STATUTES,
  type EnrichedProject,
  type FederalFiling,
  type SyncStatus,
} from '../../shared/baajaCatalog.js';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  reply: string;
  mode: 'llm' | 'grounded';
  model?: string;
  matchedProjects: { id: string; name: string; states: string[]; impactType: string }[];
  matchedFilings: { documentNumber: string; title: string; publicationDate: string; htmlUrl: string }[];
}

const STATE_NAMES: Record<string, string> = {
  AL: 'alabama', AK: 'alaska', AZ: 'arizona', AR: 'arkansas', CA: 'california',
  CO: 'colorado', CT: 'connecticut', DE: 'delaware', DC: 'district of columbia',
  FL: 'florida', GA: 'georgia', HI: 'hawaii', ID: 'idaho', IL: 'illinois',
  IN: 'indiana', IA: 'iowa', KS: 'kansas', KY: 'kentucky', LA: 'louisiana',
  ME: 'maine', MD: 'maryland', MA: 'massachusetts', MI: 'michigan', MN: 'minnesota',
  MS: 'mississippi', MO: 'missouri', MT: 'montana', NE: 'nebraska', NV: 'nevada',
  NH: 'new hampshire', NJ: 'new jersey', NM: 'new mexico', NY: 'new york',
  NC: 'north carolina', ND: 'north dakota', OH: 'ohio', OK: 'oklahoma',
  OR: 'oregon', PA: 'pennsylvania', RI: 'rhode island', SC: 'south carolina',
  SD: 'south dakota', TN: 'tennessee', TX: 'texas', UT: 'utah', VT: 'vermont',
  VA: 'virginia', WA: 'washington', WV: 'west virginia', WI: 'wisconsin', WY: 'wyoming',
};

function findRelevantContext(
  query: string,
  projects: EnrichedProject[],
  feed: FederalFiling[]
) {
  const q = query.toLowerCase();
  const tokens = q
    .replace(/[^a-z0-9§.\-\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !['the', 'and', 'for', 'how', 'what', 'which', 'are', 'does', 'under', 'about', 'with', 'from', 'that', 'this', 'all', 'projects', 'baaja', 'bill'].includes(t));

  // Detect mentioned states
  const mentionedStates = new Set<string>();
  for (const [code, fullName] of Object.entries(STATE_NAMES)) {
    const codeRegex = new RegExp(`\\b${code.toLowerCase()}\\b`, 'i');
    if (q.includes(fullName) || (code.length === 2 && codeRegex.test(query) && query.includes(code))) {
      mentionedStates.add(code);
    }
  }

  // Detect mentioned categories / keywords
  const categoryHints: Record<string, string[]> = {
    transmission: ['transmission', 'hvdc', 'grid', 'intertie', 'line', 'ferc 2101', '2101', 'backstop', 'corridor', 'reconductoring'],
    'clean-power': ['nuclear', 'smr', 'reactor', 'wind', 'offshore', 'solar', 'geothermal', 'hydro', 'pumped', 'clean', 'renewable', 'nrc', 'boem'],
    'data-centers': ['data center', 'data centers', 'ai', 'computational', '2107', 'ratepayer', 'hyperscale', 'pjm', 'ercot', 'miso', 'load'],
    mining: ['mining', 'mine', 'mineral', 'minerals', 'lithium', 'copper', 'graphite', 'rare earth', 'antimony', 'nickel', 'hardrock', '2215'],
    'gas-lng': ['lng', 'gas', 'pipeline', 'export', 'liquefaction', '401', '404'],
    'transit-water': ['transit', 'rail', 'tunnel', 'water', 'reservoir', '1102', '106'],
  };

  const matchedCategories = new Set<string>();
  for (const [cat, words] of Object.entries(categoryHints)) {
    if (words.some((w) => q.includes(w))) {
      matchedCategories.add(cat);
    }
  }

  // Detect mentioned statutes
  const matchedStatutes = Object.values(STATUTES).filter((st) => {
    const hay = `${st.id} ${st.citation} ${st.title} ${st.summary}`.toLowerCase();
    return (
      tokens.some((t) => t.length >= 4 && hay.includes(t)) ||
      (q.includes('2107') && st.id === 'divB-2107') ||
      (q.includes('2101') && st.id === 'divB-2101') ||
      (q.includes('1401') && st.id === 'divA-t4') ||
      (q.includes('title iv') && st.id === 'divA-t4') ||
      (q.includes('title 4') && st.id === 'divA-t4') ||
      (q.includes('1501') && st.id === 'divA-t5') ||
      (q.includes('404') && st.id === 'divA-t2') ||
      (q.includes('401') && st.id === 'divA-t2') ||
      (q.includes('nepa') && st.id === 'divA-t1') ||
      (q.includes('esa') && st.id === 'divA-t3') ||
      (q.includes('106') && st.id === 'divB-2301')
    );
  });

  // Score projects
  const scoredProjects = projects
    .map((p) => {
      let score = 0;
      const hay = `${p.name} ${p.sponsor} ${p.subSector} ${p.locationLabel} ${p.leadAgency} ${p.impactSummary} ${p.baajaMechanism} ${p.docketOrId ?? ''}`.toLowerCase();

      if (q.includes(p.name.toLowerCase())) score += 25;
      if (p.states.some((s) => mentionedStates.has(s))) score += 12;
      if (matchedCategories.has(p.category)) score += 6;
      if (matchedStatutes.some((st) => p.statutes.includes(st.id))) score += 5;

      // Impact filters
      if ((q.includes('accelerat') || q.includes('faster') || q.includes('sped')) && p.impactType === 'accelerated') score += 5;
      if ((q.includes('protect') || q.includes('shield') || q.includes('certainty') || q.includes('revok')) && p.impactType === 'protected') score += 5;
      if ((q.includes('cost') || q.includes('ratepayer') || q.includes('2107')) && p.impactType === 'new-rules') score += 6;
      if (q.includes('benchmark') && p.impactType === 'benchmark') score += 6;

      for (const tok of tokens) {
        if (hay.includes(tok)) score += 2;
      }

      return { project: p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  // Score live filings
  const matchedProjectIds = new Set(scoredProjects.slice(0, 6).map((x) => x.project.id));
  const scoredFilings = feed
    .map((f) => {
      let score = 0;
      const hay = `${f.title} ${f.agency} ${f.documentNumber} ${f.matchedProjectName ?? ''}`.toLowerCase();
      if (f.matchedProjectId && matchedProjectIds.has(f.matchedProjectId)) score += 8;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 2;
      }
      return { filing: f, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.filing.publicationDate.localeCompare(a.filing.publicationDate));

  return {
    mentionedStates: Array.from(mentionedStates),
    matchedCategories: Array.from(matchedCategories),
    matchedStatutes,
    topProjects: scoredProjects.slice(0, 6).map((x) => x.project),
    topFilings: scoredFilings.slice(0, 4).map((x) => x.filing),
  };
}

function buildGroundedReply(
  query: string,
  projects: EnrichedProject[],
  feed: FederalFiling[],
  sync: SyncStatus
): ChatResponse {
  const q = query.toLowerCase();
  const ctx = findRelevantContext(query, projects, feed);
  const uniqueStates = new Set(projects.flatMap((p) => p.states)).size;

  const byImpact = {
    accelerated: projects.filter((p) => p.impactType === 'accelerated').length,
    protected: projects.filter((p) => p.impactType === 'protected').length,
    newRules: projects.filter((p) => p.impactType === 'new-rules').length,
    benchmark: projects.filter((p) => p.impactType === 'benchmark').length,
  };

  // 1. Deadlines / timeline question
  if (q.includes('deadline') || q.includes('next') || q.includes('timeline') || q.includes('when') || q.includes('schedule')) {
    const upcoming = ROLLOUT_MILESTONES.filter((m) => m.status !== 'enacted');
    const lines = upcoming.slice(0, 4).map(
      (m) => `• **${m.dateLabel}** (${m.agency} — ${m.section}): ${m.title}`
    );
    return {
      reply: `Here are the next BAAJA statutory & agency deadlines:\n\n${lines.join('\n')}\n\nCore provisions—the 150-day litigation cap, Title IV §1401 permit durability, 10-year CWA §404 permits, NEPA 1–2 year caps, and Title V §1501 NRC hearing reforms—took effect immediately on **Dec 3, 2026**.`,
      mode: 'grounded',
      matchedProjects: ctx.topProjects.slice(0, 3).map((p) => ({
        id: p.id, name: p.name, states: p.states, impactType: p.impactType,
      })),
      matchedFilings: ctx.topFilings.slice(0, 2).map((f) => ({
        documentNumber: f.documentNumber, title: f.title, publicationDate: f.publicationDate, htmlUrl: f.htmlUrl,
      })),
    };
  }

  // 2. National queue / macro stats question
  if (q.includes('queue') || q.includes('gigawatt') || q.includes('gw') || q.includes('overview') || q.includes('summary') || q.includes('summarize')) {
    const breakdown = NATIONAL_QUEUE_DATA.breakdown
      .map((b) => `${b.label}: **${b.gw} GW** (${b.yoy} YoY)`)
      .join(' · ');
    return {
      reply: `**National Picture under BAAJA (${LAW_METADATA.publicLaw}):**\n\n• **Tracked Flagships:** ${projects.length} projects across ${uniqueStates} states — **${byImpact.accelerated}** accelerated, **${byImpact.protected}** permit-protected (Title IV), **${byImpact.newRules}** under §2107 data center cost rules, and **${byImpact.benchmark}** 2026 benchmarks.\n• **U.S. Grid Queue (Berkeley Lab 2026):** **${NATIONAL_QUEUE_DATA.totalGW.toLocaleString()} GW** (~${NATIONAL_QUEUE_DATA.totalProjects.toLocaleString()} projects, ${NATIONAL_QUEUE_DATA.medianWaitYears} median wait) — ${breakdown}.\n• **Live Federal Register Sync:** ${sync.matchedProjectsCount} of ${projects.length} tracked projects currently matched to official filings (${sync.feedCount} recent notices in feed).`,
      mode: 'grounded',
      matchedProjects: ctx.topProjects.slice(0, 4).map((p) => ({
        id: p.id, name: p.name, states: p.states, impactType: p.impactType,
      })),
      matchedFilings: feed.slice(0, 2).map((f) => ({
        documentNumber: f.documentNumber, title: f.title, publicationDate: f.publicationDate, htmlUrl: f.htmlUrl,
      })),
    };
  }

  // 3. Recent filings / Federal Register question
  if (q.includes('filing') || q.includes('federal register') || q.includes('recent') || q.includes('latest') || q.includes('news') || q.includes('epa') || q.includes('eis')) {
    const picks = (ctx.topFilings.length > 0 ? ctx.topFilings : feed.slice(0, 4));
    const lines = picks.map(
      (f) => `• **${f.publicationDate}** (${f.agency}, FR ${f.documentNumber}): ${f.title}${f.matchedProjectName ? ` — *${f.matchedProjectName}*` : ''}`
    );
    return {
      reply: `Latest live notices synced from **federalregister.gov** (${sync.feedCount} total in feed, ${sync.matchedProjectsCount} projects matched):\n\n${lines.join('\n')}`,
      mode: 'grounded',
      matchedProjects: ctx.topProjects.slice(0, 3).map((p) => ({
        id: p.id, name: p.name, states: p.states, impactType: p.impactType,
      })),
      matchedFilings: picks.map((f) => ({
        documentNumber: f.documentNumber, title: f.title, publicationDate: f.publicationDate, htmlUrl: f.htmlUrl,
      })),
    };
  }

  // 4. Specific state query
  if (ctx.mentionedStates.length > 0) {
    const stateList = ctx.mentionedStates.join(', ');
    const stateProjects = projects.filter((p) =>
      p.states.some((s) => ctx.mentionedStates.includes(s))
    );
    if (stateProjects.length === 0) {
      return {
        reply: `We don't currently have a flagship project pin in **${stateList}** in the 47-project catalog, though projects there are still covered by BAAJA's national rules (150-day NEPA/CWA claim cap, 1–2 yr EIS/EA ceilings, Title IV permit durability, and FERC §§2101/2107 where FERC-jurisdictional).`,
        mode: 'grounded',
        matchedProjects: [],
        matchedFilings: [],
      };
    }
    const lines = stateProjects.slice(0, 6).map(
      (p) => `• **${p.name}** (${p.subSector}, *${IMPACT_META[p.impactType].shortLabel}*): ${p.impactSummary}`
    );
    const stateFilings = stateProjects
      .flatMap((p) => p.liveFilings)
      .sort((a, b) => b.publicationDate.localeCompare(a.publicationDate))
      .slice(0, 3);
    return {
      reply: `Found **${stateProjects.length}** tracked flagship ${stateProjects.length === 1 ? 'project' : 'projects'} in **${stateList}**:\n\n${lines.join('\n')}${stateProjects.length > 6 ? `\n\n…plus ${stateProjects.length - 6} more (click the state on the map to filter all).` : ''}`,
      mode: 'grounded',
      matchedProjects: stateProjects.slice(0, 5).map((p) => ({
        id: p.id, name: p.name, states: p.states, impactType: p.impactType,
      })),
      matchedFilings: stateFilings.map((f) => ({
        documentNumber: f.documentNumber, title: f.title, publicationDate: f.publicationDate, htmlUrl: f.htmlUrl,
      })),
    };
  }

  // 5. Statute-specific or project-specific match
  const parts: string[] = [];
  if (ctx.matchedStatutes.length > 0 && (q.includes('section') || q.includes('§') || q.includes('title') || q.includes('what does') || q.includes('explain') || q.includes('how does'))) {
    const stLines = ctx.matchedStatutes.slice(0, 2).map(
      (st) => `**${st.citation} — ${st.title}** (${st.effectiveTiming})\n${st.summary}`
    );
    parts.push(stLines.join('\n\n'));
  }

  if (ctx.topProjects.length > 0) {
    const projLines = ctx.topProjects.slice(0, 5).map(
      (p) => `• **${p.name}** (${p.states.join(', ')} · *${IMPACT_META[p.impactType].shortLabel}*): ${p.impactSummary}`
    );
    parts.push(
      `${parts.length > 0 ? 'Key affected projects:' : `Top matching projects under BAAJA:`}\n${projLines.join('\n')}`
    );
  }

  if (parts.length > 0) {
    return {
      reply: parts.join('\n\n'),
      mode: 'grounded',
      matchedProjects: ctx.topProjects.slice(0, 5).map((p) => ({
        id: p.id, name: p.name, states: p.states, impactType: p.impactType,
      })),
      matchedFilings: ctx.topFilings.slice(0, 3).map((f) => ({
        documentNumber: f.documentNumber, title: f.title, publicationDate: f.publicationDate, htmlUrl: f.htmlUrl,
      })),
    };
  }

  // Default helpful guidance
  return {
    reply: `I can analyze all **${projects.length} tracked U.S. projects across ${uniqueStates} states**, **${Object.keys(STATUTES).length} enacted BAAJA statutory sections**, and **${sync.feedCount} live Federal Register filings**.\n\nTry asking:\n• *"How does Section 2107 affect AI data centers?"*\n• *"What projects are tracked in Nevada or Texas?"*\n• *"Which nuclear projects benefit from Title V §1501?"*\n• *"What are the next FERC and NEPA deadlines?"*`,
    mode: 'grounded',
    matchedProjects: [],
    matchedFilings: [],
  };
}

async function tryExternalLlm(
  messages: ChatMessage[],
  projects: EnrichedProject[],
  feed: FederalFiling[],
  sync: SyncStatus
): Promise<{ reply: string; model: string } | null> {
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (!openRouterKey && !openAiKey) return null;

  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const ctx = findRelevantContext(lastUser, projects, feed);

  const compactProjects = (ctx.topProjects.length > 0 ? ctx.topProjects : projects.slice(0, 10))
    .map(
      (p) =>
        `- ${p.name} (${p.states.join('/')}, ${p.subSector}, ${p.impactType}): ${p.scale}. Status: ${p.currentStatus}. BAAJA: ${p.baajaMechanism} Statutes: ${p.statutes.join(', ')}. Latest FR: ${p.liveFilings[0] ? `${p.liveFilings[0].publicationDate} FR ${p.liveFilings[0].documentNumber}` : 'none'}`
    )
    .join('\n');

  const compactStatutes = Object.values(STATUTES)
    .map((s) => `- ${s.citation}: ${s.title} (${s.effectiveTiming}) — ${s.summary}`)
    .join('\n');

  const compactDeadlines = ROLLOUT_MILESTONES.map(
    (m) => `- ${m.dateLabel} (${m.agency}): ${m.title}`
  ).join('\n');

  const systemPrompt = `You are a concise, scrupulously accurate infrastructure policy analyst for the BAAJA Project Tracker.
Ground every answer strictly in the verified facts below (Public Law 119-155, enacted Dec 3, 2026). Do not invent projects, numbers, or dates. Keep replies crisp (under 180 words unless asked for detail) and cite exact sections (e.g. Div. B §2107, Div. A Title IV §1401).

NATIONAL STATS:
- ${projects.length} tracked flagship projects across ${new Set(projects.flatMap((p) => p.states)).size} states (${CATEGORIES.map((c) => `${c.label}: ${projects.filter((p) => p.category === c.id).length}`).join(', ')})
- U.S. Grid Queue (LBNL 2026): ${NATIONAL_QUEUE_DATA.totalGW} GW (~${NATIONAL_QUEUE_DATA.totalProjects} projects, ${NATIONAL_QUEUE_DATA.medianWaitYears} median wait)
- Live Federal Register Sync: ${sync.feedCount} recent filings, ${sync.matchedProjectsCount} projects matched (last synced: ${sync.lastSyncedAt ?? 'initial'})

STATUTES:
${compactStatutes}

ROLLOUT DEADLINES:
${compactDeadlines}

MOST RELEVANT PROJECTS FOR THIS QUERY:
${compactProjects}`;

  const endpoint = openRouterKey
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : 'https://api.openai.com/v1/chat/completions';
  const model = openRouterKey
    ? process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash'
    : process.env.OPENAI_MODEL || 'gpt-4o-mini';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18_000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openRouterKey || openAiKey}`,
        ...(openRouterKey
          ? { 'HTTP-Referer': 'https://baaja-tracker-web.onrender.com', 'X-Title': 'BAAJA Tracker' }
          : {}),
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 450,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = json.choices?.[0]?.message?.content?.trim();
    if (!content) return null;
    return { reply: content, model };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function handleChatQuery(
  messages: ChatMessage[],
  projects: EnrichedProject[],
  feed: FederalFiling[],
  sync: SyncStatus
): Promise<ChatResponse> {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content?.trim() ?? '';
  const ctx = findRelevantContext(lastUser, projects, feed);

  // Try live LLM if OPENROUTER_API_KEY or OPENAI_API_KEY is configured on Render
  const llm = await tryExternalLlm(messages, projects, feed, sync);
  if (llm) {
    return {
      reply: llm.reply,
      mode: 'llm',
      model: llm.model,
      matchedProjects: ctx.topProjects.slice(0, 4).map((p) => ({
        id: p.id, name: p.name, states: p.states, impactType: p.impactType,
      })),
      matchedFilings: ctx.topFilings.slice(0, 3).map((f) => ({
        documentNumber: f.documentNumber, title: f.title, publicationDate: f.publicationDate, htmlUrl: f.htmlUrl,
      })),
    };
  }

  return buildGroundedReply(lastUser, projects, feed, sync);
}
