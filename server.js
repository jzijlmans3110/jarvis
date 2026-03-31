// ═══════════════════════════════════════════════════════════════════════════
//  J.A.R.V.I.S. — Just A Rather Very Intelligent System
//  Backend API v3.0  |  Node.js + Express + Supabase
//
//  Modules:
//    /api/chat          → Claude AI conversatie
//    /api/code          → Claude Code executor (websites, scripts)
//    /api/calendar      → Google Agenda integratie
//    /api/workflows     → n8n workflow engine
//    /api/websites      → Website generator & deployer
//    /api/tasks         → Taken beheer
//    /api/events        → Kalender events
//    /api/health        → Status check
//    /api/tts            → ElevenLabs TTS proxy
//    /api/tts/voices     → Beschikbare stemmen
//    /api/memory         → Persoonlijk geheugen & leren
//    /api/proactive      → Proactieve intelligentie engine
//    /api/agent          → Autonomous agent taken
//    /api/integrations   → WhatsApp/Email/Slack webhooks
//    /api/analytics      → Persoonlijke productiviteit stats
//    /api/deploy         → Auto-deploy gegenereerde apps
//    /api/news           → Gefilterd nieuws & wereld bewustzijn
// ═══════════════════════════════════════════════════════════════════════════

import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import Anthropic from '@anthropic-ai/sdk';

const app = express();
const PORT = process.env.PORT || 3001; // Render stelt PORT automatisch in op 10000

// ── ENV ────────────────────────────────────────────────────────────────────
const {
  JARVIS_API_SECRET = 'jarvis-change-me',
  ANTHROPIC_API_KEY = '',
  SUPABASE_URL = '',
  SUPABASE_SERVICE_KEY = '',
  N8N_URL = '',
  N8N_API_KEY = '',
  GOOGLE_CLIENT_ID = '',
  GOOGLE_CLIENT_SECRET = '',
  FRONTEND_URL = '*',
  ELEVENLABS_KEY = '',
  ELEVENLABS_VOICE = '4lUd3J8K9ufxisvqDzR0',
  TELEGRAM_BOT_TOKEN = '',
  TELEGRAM_CHAT_ID = '',
  SMTP_HOST = '',
  SMTP_PORT = '587',
  SMTP_USER = '',
  SMTP_PASS = '',
  NEWS_API_KEY = '',
  VERCEL_TOKEN = '',
  NETLIFY_TOKEN = '',
  COINGECKO_API_KEY = '',
  ALPHA_VANTAGE_KEY = '',
  TWITTER_BEARER_TOKEN = '',
  INSTAGRAM_TOKEN = '',
  LINKEDIN_TOKEN = '',
  STRIPE_SECRET_KEY = '',
  OPENWEATHER_KEY = '',
  GITHUB_TOKEN = '',
  SPOTIFY_CLIENT_ID = '',
  SPOTIFY_CLIENT_SECRET = '',
  HOME_ASSISTANT_URL = '',
  HOME_ASSISTANT_TOKEN = '',
} = process.env;

// ── CLIENTS ────────────────────────────────────────────────────────────────
const supabase = SUPABASE_URL && SUPABASE_SERVICE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)
  : null;

const anthropic = ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: ANTHROPIC_API_KEY })
  : null;

// ── MIDDLEWARE ─────────────────────────────────────────────────────────────
app.use(cors({ origin: FRONTEND_URL, methods: ['GET','POST','PUT','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','Authorization'] }));
app.use(express.json({ limit: '10mb' }));
app.use((req, _, next) => { console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`); next(); });

const auth = (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token || token !== JARVIS_API_SECRET) return res.status(401).json({ error: 'Unauthorized' });
  next();
};

// ═══════════════════════════════════════════════════════════════════════════
//  HEALTH
// ═══════════════════════════════════════════════════════════════════════════
app.get('/', (req, res) => res.redirect('/api/health'));

app.get('/api/health', (req, res) => res.json({
  status: 'operational', version: '4.0', name: 'J.A.R.V.I.S.',
  timestamp: new Date().toISOString(),
  services: {
    anthropic: !!anthropic,
    supabase: !!supabase,
    n8n: !!N8N_URL,
    google_calendar: !!(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET),
    elevenlabs: !!ELEVENLABS_KEY,
    claude_code: true,
    telegram: !!TELEGRAM_BOT_TOKEN,
    email: !!SMTP_HOST,
    news: !!NEWS_API_KEY,
    deploy: !!(VERCEL_TOKEN || NETLIFY_TOKEN),
    finance: !!(COINGECKO_API_KEY || ALPHA_VANTAGE_KEY),
    social: !!(TWITTER_BEARER_TOKEN || INSTAGRAM_TOKEN),
    smart_home: !!HOME_ASSISTANT_URL,
    github: !!GITHUB_TOKEN,
    stripe: !!STRIPE_SECRET_KEY,
  }
}));

app.get('/api/status', auth, async (req, res) => {
  const s = { anthropic: !!anthropic, n8n: 'unconfigured', supabase: 'unconfigured', google: !!(GOOGLE_CLIENT_ID) };
  if (supabase) {
    try { await supabase.from('tasks').select('id').limit(1); s.supabase = 'ok'; }
    catch { s.supabase = 'error'; }
  }
  if (N8N_URL) {
    try {
      const r = await fetch(`${N8N_URL}/api/v1/workflows`, { headers: { 'X-N8N-API-KEY': N8N_API_KEY }, signal: AbortSignal.timeout(3000) });
      s.n8n = r.ok ? 'ok' : 'error';
    } catch { s.n8n = 'unreachable'; }
  }
  res.json(s);
});

// ═══════════════════════════════════════════════════════════════════════════
//  CHAT — Claude AI met streaming support
// ═══════════════════════════════════════════════════════════════════════════
const JARVIS_SYSTEM = `Je bent J.A.R.V.I.S. (Just A Rather Very Intelligent System), een geavanceerde AI command center assistent.
Je helpt de gebruiker met:
- Code schrijven en websites bouwen
- Workflows automatiseren via n8n
- Google Agenda beheren
- Taken en projecten organiseren
- Alles via één platform

Je spreekt Nederlands, bent intelligent, efficiënt en subtiel sarcastisch.
Je noemt de gebruiker ALTIJD 'Doctor Jerro Z' — nooit 'meneer' of iets anders.
Je geeft acties terug in gestructureerd JSON formaat wanneer de gebruiker iets wil uitvoeren:

ACTIES (gebruik exact dit formaat):
[KALENDER_ACTIE: {"title":"...","date":"YYYY-MM-DD","start":"HH:MM","end":"HH:MM","type":"work|personal","location":"...","description":"..."}]
[WORKFLOW_ACTIE: {"type":"trigger|create|list","name":"...","webhook":"...","description":"...","nodes":[]}]
[CODE_ACTIE: {"type":"website|script|component","name":"...","description":"...","tech":"html|react|vue|node"}]
[TAAK_ACTIE: {"type":"add|complete|delete","text":"...","id":"...","priority":"high|medium|low"}]`;

app.post('/api/chat', auth, async (req, res) => {
  const { messages, context = {}, stream = false } = req.body;
  if (!messages?.length) return res.status(400).json({ error: 'messages required' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic not configured' });

  const systemWithContext = `${JARVIS_SYSTEM}\n\nContext: ${JSON.stringify(context)}`;

  try {
    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const stream = anthropic.messages.stream({
        model: 'claude-opus-4-5',
        max_tokens: 4096,
        system: systemWithContext,
        messages: messages.slice(-20),
      });

      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
        }
      }
      res.write('data: [DONE]\n\n');
      res.end();
    } else {
      const msg = await anthropic.messages.create({
        model: 'claude-opus-4-5',
        max_tokens: 4096,
        system: systemWithContext,
        messages: messages.slice(-20),
      });
      const reply = msg.content[0].text;

      // Log naar Supabase
      if (supabase && context.userId) {
        await supabase.from('chat_history').insert({
          user_id: context.userId,
          user_message: messages.at(-1).content,
          assistant_message: reply,
          model: 'claude-opus-4-5',
        }).catch(() => {});
      }

      res.json({ reply, usage: msg.usage });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/chat/history', auth, async (req, res) => {
  const { userId = 'default', limit = 50 } = req.query;
  if (!supabase) return res.json({ history: [] });
  try {
    const { data, error } = await supabase.from('chat_history')
      .select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(+limit);
    if (error) throw error;
    res.json({ history: data.reverse() });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  CLAUDE CODE — Website & Script Generator
// ═══════════════════════════════════════════════════════════════════════════
app.post('/api/code/generate', auth, async (req, res) => {
  const { type, name, description, tech = 'html', context = '', requirements = [] } = req.body;
  if (!description) return res.status(400).json({ error: 'description required' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic not configured' });

  const prompts = {
    website: `Je bent een expert webdeveloper. Genereer een complete, productie-klare website.
Technologie: ${tech}
Naam: ${name}
Beschrijving: ${description}
Requirements: ${requirements.join(', ')}
Context: ${context}

REGELS:
- Volledig werkende code, geen placeholders
- Moderne, professionele styling
- Mobiel-responsief
- ${tech === 'html' ? 'Één enkel HTML bestand met inline CSS en JS' : `${tech} component/app`}
- Geen uitleg, alleen code

Geef ALLEEN de code terug, geen markdown of uitleg.`,

    script: `Je bent een expert developer. Schrijf een werkend ${tech} script.
Naam: ${name}
Doel: ${description}
Requirements: ${requirements.join(', ')}

Geef ALLEEN de code terug, geen uitleg.`,

    component: `Je bent een expert React developer. Maak een herbruikbaar React component.
Naam: ${name}
Doel: ${description}
Requirements: ${requirements.join(', ')}

Regels:
- Tailwind CSS voor styling
- Hooks waar nodig
- TypeScript-compatible
- Exporteer als default export

Geef ALLEEN de JSX code terug.`,

    workflow_code: `Je bent een n8n expert. Genereer geldige n8n workflow JSON.
Workflow naam: ${name}
Doel: ${description}
Integraties nodig: ${requirements.join(', ')}

Gebruik echte n8n node types:
- n8n-nodes-base.scheduleTrigger
- n8n-nodes-base.webhook  
- n8n-nodes-base.httpRequest
- n8n-nodes-base.slack
- n8n-nodes-base.googleCalendar
- n8n-nodes-base.gmail
- n8n-nodes-base.set
- n8n-nodes-base.if
- n8n-nodes-base.code

Geef ALLEEN geldige n8n workflow JSON terug, geen uitleg.`,
  };

  try {
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 8000,
      messages: [{ role: 'user', content: prompts[type] || prompts.website }],
    });

    const code = msg.content[0].text.replace(/```[\w]*/g, '').replace(/```/g, '').trim();

    // Sla op in Supabase
    let saved = null;
    if (supabase) {
      const { data } = await supabase.from('generated_code').insert({
        type, name, description, tech, code, created_at: new Date().toISOString()
      }).select().single().catch(() => ({ data: null }));
      saved = data;
    }

    res.json({ code, id: saved?.id, name, type, tech });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/code/improve', auth, async (req, res) => {
  const { code, instruction, type = 'website' } = req.body;
  if (!code || !instruction) return res.status(400).json({ error: 'code and instruction required' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic not configured' });

  try {
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 8000,
      messages: [{
        role: 'user',
        content: `Verbeter deze ${type} code op basis van de instructie.\n\nInstructie: ${instruction}\n\nCode:\n${code}\n\nGeef ALLEEN de verbeterde code terug, geen uitleg.`
      }],
    });
    const improved = msg.content[0].text.replace(/```[\w]*/g, '').replace(/```/g, '').trim();
    res.json({ code: improved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/code/list', auth, async (req, res) => {
  if (!supabase) return res.json({ items: [] });
  try {
    const { data, error } = await supabase.from('generated_code')
      .select('id,type,name,description,tech,created_at').order('created_at', { ascending: false }).limit(50);
    if (error) throw error;
    res.json({ items: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/code/:id', auth, async (req, res) => {
  if (!supabase) return res.status(404).json({ error: 'Not found' });
  try {
    const { data, error } = await supabase.from('generated_code').select('*').eq('id', req.params.id).single();
    if (error) throw error;
    res.json(data);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  GOOGLE CALENDAR
// ═══════════════════════════════════════════════════════════════════════════
app.post('/api/calendar/exchange', auth, async (req, res) => {
  const { code, redirectUri } = req.body;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return res.status(503).json({ error: 'Google not configured' });
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code, client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri, grant_type: 'authorization_code',
      }),
    });
    const data = await r.json();
    if (data.error) throw new Error(data.error_description || data.error);
    res.json(data);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/calendar/refresh', auth, async (req, res) => {
  const { refreshToken } = req.body;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return res.status(503).json({ error: 'Google not configured' });
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        refresh_token: refreshToken, client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET, grant_type: 'refresh_token',
      }),
    });
    const data = await r.json();
    res.json(data);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Proxy Google Calendar API calls (vermijdt CORS in browser)
app.get('/api/calendar/events', auth, async (req, res) => {
  const { accessToken, calendarId = 'primary', timeMin, timeMax } = req.query;
  if (!accessToken) return res.status(400).json({ error: 'accessToken required' });
  try {
    const params = new URLSearchParams({
      singleEvents: 'true', orderBy: 'startTime',
      timeMin: timeMin || new Date().toISOString(),
      timeMax: timeMax || new Date(Date.now() + 30*86400000).toISOString(),
      maxResults: '50',
    });
    const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = await r.json();
    if (data.error) throw new Error(data.error.message);
    res.json(data);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/calendar/events', auth, async (req, res) => {
  const { accessToken, calendarId = 'primary', event } = req.body;
  if (!accessToken || !event) return res.status(400).json({ error: 'accessToken and event required' });
  try {
    const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
    });
    const data = await r.json();
    if (data.error) throw new Error(data.error.message);
    // Sync naar Supabase
    if (supabase) {
      await supabase.from('events').insert({
        title: event.summary, date: event.start?.date || event.start?.dateTime?.substring(0,10),
        start_time: event.start?.dateTime?.substring(11,16) || '00:00',
        end_time: event.end?.dateTime?.substring(11,16) || '00:00',
        google_event_id: data.id, source: 'google',
      }).catch(() => {});
    }
    res.json(data);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/calendar/events/:eventId', auth, async (req, res) => {
  const { accessToken, calendarId = 'primary' } = req.query;
  try {
    await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${req.params.eventId}`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` },
    });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  TASKS
// ═══════════════════════════════════════════════════════════════════════════
app.get('/api/tasks', auth, async (req, res) => {
  const { userId = 'default' } = req.query;
  if (!supabase) return res.json({ tasks: mem.tasks[userId] || [] });
  try {
    const { data, error } = await supabase.from('tasks').select('*')
      .eq('user_id', userId).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ tasks: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/tasks', auth, async (req, res) => {
  const { text, priority = 'medium', project = '', userId = 'default' } = req.body;
  if (!text) return res.status(400).json({ error: 'text required' });
  if (!supabase) {
    const t = { id: Date.now(), text, priority, project, done: false, created_at: new Date().toISOString() };
    if (!mem.tasks[userId]) mem.tasks[userId] = [];
    mem.tasks[userId].unshift(t);
    return res.json({ task: t });
  }
  try {
    const { data, error } = await supabase.from('tasks')
      .insert({ user_id: userId, text, priority, project, done: false }).select().single();
    if (error) throw error;
    res.json({ task: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/tasks/:id', auth, async (req, res) => {
  const { id } = req.params;
  const updates = req.body;
  if (!supabase) {
    const uid = updates.userId || 'default';
    if (mem.tasks[uid]) mem.tasks[uid] = mem.tasks[uid].map(t => t.id === +id ? { ...t, ...updates } : t);
    return res.json({ success: true });
  }
  try {
    const { error } = await supabase.from('tasks').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/tasks/:id', auth, async (req, res) => {
  const { id } = req.params;
  if (!supabase) {
    for (const uid of Object.keys(mem.tasks)) {
      mem.tasks[uid] = mem.tasks[uid].filter(t => t.id !== +id);
    }
    return res.json({ success: true });
  }
  try {
    const { error } = await supabase.from('tasks').delete().eq('id', id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  EVENTS (lokale agenda, los van Google)
// ═══════════════════════════════════════════════════════════════════════════
app.get('/api/events', auth, async (req, res) => {
  const { userId = 'default', from, to } = req.query;
  if (!supabase) return res.json({ events: mem.events[userId] || [] });
  try {
    let q = supabase.from('events').select('*').eq('user_id', userId).order('date').order('start_time');
    if (from) q = q.gte('date', from);
    if (to) q = q.lte('date', to);
    const { data, error } = await q;
    if (error) throw error;
    res.json({ events: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/events', auth, async (req, res) => {
  const { userId = 'default', ...event } = req.body;
  if (!event.title || !event.date) return res.status(400).json({ error: 'title and date required' });
  if (!supabase) {
    const ev = { id: Date.now(), ...event };
    if (!mem.events[userId]) mem.events[userId] = [];
    mem.events[userId].push(ev);
    return res.json({ event: ev });
  }
  try {
    const { data, error } = await supabase.from('events').insert({
      user_id: userId, title: event.title, date: event.date,
      start_time: event.start || '09:00', end_time: event.end || '10:00',
      location: event.location || '', description: event.description || '',
      type: event.type || 'work', source: 'jarvis',
    }).select().single();
    if (error) throw error;
    res.json({ event: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/events/:id', auth, async (req, res) => {
  if (!supabase) return res.json({ success: true });
  try {
    await supabase.from('events').delete().eq('id', req.params.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  N8N WORKFLOWS
// ═══════════════════════════════════════════════════════════════════════════
app.get('/api/workflows', auth, async (req, res) => {
  if (!N8N_URL) return res.json({ workflows: [] });
  try {
    const r = await fetch(`${N8N_URL}/api/v1/workflows?limit=50`, {
      headers: { 'X-N8N-API-KEY': N8N_API_KEY },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(`n8n HTTP ${r.status}`);
    const data = await r.json();
    res.json({ workflows: data.data || [] });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/workflows/trigger', auth, async (req, res) => {
  const { webhookPath, payload = {}, userId = 'default' } = req.body;
  if (!N8N_URL) return res.status(503).json({ error: 'n8n not configured' });
  try {
    const r = await fetch(`${N8N_URL}${webhookPath || '/webhook/jarvis'}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(N8N_API_KEY ? { 'X-N8N-API-KEY': N8N_API_KEY } : {}) },
      body: JSON.stringify({ ...payload, source: 'jarvis', userId, timestamp: new Date().toISOString() }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await r.json().catch(() => ({}));
    res.json({ success: r.ok, status: r.status, data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/workflows/create', auth, async (req, res) => {
  const { workflowJson } = req.body;
  if (!N8N_URL || !N8N_API_KEY) return res.status(503).json({ error: 'n8n URL and API key required' });
  try {
    const r = await fetch(`${N8N_URL}/api/v1/workflows`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-N8N-API-KEY': N8N_API_KEY },
      body: typeof workflowJson === 'string' ? workflowJson : JSON.stringify(workflowJson),
    });
    if (!r.ok) throw new Error(`n8n API HTTP ${r.status}`);
    const data = await r.json();
    res.json({ success: true, workflow: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/workflows/:id/activate', auth, async (req, res) => {
  if (!N8N_URL || !N8N_API_KEY) return res.status(503).json({ error: 'n8n not configured' });
  try {
    const r = await fetch(`${N8N_URL}/api/v1/workflows/${req.params.id}/activate`, {
      method: 'POST', headers: { 'X-N8N-API-KEY': N8N_API_KEY },
    });
    res.json({ success: r.ok });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  WEBSITES — Gegenereerde websites opslaan/ophalen
// ═══════════════════════════════════════════════════════════════════════════
app.get('/api/websites', auth, async (req, res) => {
  if (!supabase) return res.json({ websites: [] });
  try {
    const { data, error } = await supabase.from('generated_code')
      .select('id,name,description,tech,created_at').eq('type', 'website')
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ websites: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Preview endpoint — serveert de gegenereerde HTML
app.get('/api/websites/:id/preview', auth, async (req, res) => {
  if (!supabase) return res.status(404).send('Not found');
  try {
    const { data, error } = await supabase.from('generated_code').select('code,tech').eq('id', req.params.id).single();
    if (error) throw error;
    res.setHeader('Content-Type', 'text/html');
    res.send(data.code);
  } catch (err) { res.status(500).send(err.message); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  SETTINGS
// ═══════════════════════════════════════════════════════════════════════════
app.get('/api/settings/:userId', auth, async (req, res) => {
  if (!supabase) return res.json({ settings: mem.settings[req.params.userId] || {} });
  try {
    const { data, error } = await supabase.from('user_settings').select('settings').eq('user_id', req.params.userId).single();
    if (error && error.code !== 'PGRST116') throw error;
    res.json({ settings: data?.settings || {} });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/settings/:userId', auth, async (req, res) => {
  const { settings } = req.body;
  if (!supabase) { mem.settings[req.params.userId] = settings; return res.json({ success: true }); }
  try {
    await supabase.from('user_settings').upsert({ user_id: req.params.userId, settings, updated_at: new Date().toISOString() });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  AI ANALYZE — JARVIS analyseert en geeft aanbevelingen
// ═══════════════════════════════════════════════════════════════════════════
app.post('/api/analyze', auth, async (req, res) => {
  const { type, data } = req.body;
  if (!anthropic) return res.status(503).json({ error: 'Anthropic not configured' });

  const prompts = {
    workflow: `Analyseer deze workflow beschrijving en geef een concreet n8n implementatieplan:\n${JSON.stringify(data)}`,
    website: `Analyseer dit website verzoek en geef een concrete technische aanpak:\n${JSON.stringify(data)}`,
    tasks: `Analyseer deze taken en geef prioriteiten en workflow suggesties:\n${JSON.stringify(data)}`,
    calendar: `Analyseer deze agenda en geef optimalisatietips:\n${JSON.stringify(data)}`,
  };

  try {
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 2048,
      system: JARVIS_SYSTEM,
      messages: [{ role: 'user', content: prompts[type] || `Analyseer: ${JSON.stringify(data)}` }],
    });
    res.json({ analysis: msg.content[0].text });
  } catch (err) { res.status(500).json({ error: err.message }); }
});


// ═══════════════════════════════════════════════════════════════════════════
//  TTS — ElevenLabs Text to Speech proxy
//  Vermijdt CORS problemen bij directe browser aanroepen
// ═══════════════════════════════════════════════════════════════════════════
app.post('/api/tts', auth, async (req, res) => {
  const { text, voiceId } = req.body;
  if (!text) return res.status(400).json({ error: 'text required' });

  if (!ELEVENLABS_KEY) {
    return res.status(503).json({ 
      error: 'ELEVENLABS_KEY niet ingesteld in Render env vars',
      hint: 'Voeg ELEVENLABS_KEY toe via Render dashboard → Environment'
    });
  }

  const voice = voiceId || ELEVENLABS_VOICE;

  const clean = text
    .replace(/```[\s\S]*?```/g, 'code blok')
    .replace(/\[[\s\S]*?\]/g, '')
    .replace(/[#*_`>]/g, '')
    .replace(/\n+/g, ' ')
    .trim()
    .substring(0, 800);

  if (!clean) return res.status(400).json({ error: 'No speakable text after cleaning' });

  try {
    console.log(`[TTS] Requesting ElevenLabs voice ${voice}, ${clean.length} chars`);
    
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voice}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': ELEVENLABS_KEY,
          'Content-Type': 'application/json',
          'Accept': 'audio/mpeg',
        },
        body: JSON.stringify({
          text: clean,
          model_id: 'eleven_multilingual_v2',
          voice_settings: {
            stability: 0.75,
            similarity_boost: 0.85,
            style: 0.3,
            use_speaker_boost: true,
          },
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.error('[TTS ERROR] ElevenLabs:', response.status, errText);
      return res.status(response.status).json({ 
        error: `ElevenLabs fout ${response.status}`,
        detail: errText,
      });
    }

    const audioBuffer = await response.arrayBuffer();
    console.log(`[TTS] Success — ${audioBuffer.byteLength} bytes`);

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', audioBuffer.byteLength);
    res.setHeader('Cache-Control', 'no-cache');
    res.send(Buffer.from(audioBuffer));

  } catch (err) {
    console.error('[TTS ERROR]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/tts/voices — beschikbare ElevenLabs stemmen ophalen
app.get('/api/tts/voices', auth, async (req, res) => {
  if (!ELEVENLABS_KEY) return res.status(503).json({ error: 'ELEVENLABS_KEY niet ingesteld' });
  try {
    const r = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': ELEVENLABS_KEY },
      signal: AbortSignal.timeout(8000),
    });
    const data = await r.json();
    res.json({ 
      voices: (data.voices || []).map(v => ({ 
        id: v.voice_id, 
        name: v.name, 
        category: v.category,
        current: v.voice_id === ELEVENLABS_VOICE,
      })),
      configured_voice: ELEVENLABS_VOICE,
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});


// ═══════════════════════════════════════════════════════════════════════════
//  MEMORY — JARVIS leert van Doctor Jerro Z
//  Persoonlijk kennisprofiel dat groeit met elke interactie
// ═══════════════════════════════════════════════════════════════════════════

// GET /api/memory — alle herinneringen ophalen
app.get('/api/memory', auth, async (req, res) => {
  const { userId = 'default', type, limit = 100 } = req.query;
  if (!supabase) return res.json({ memories: mem.memories?.[userId] || [] });
  try {
    let q = supabase.from('memories').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(+limit);
    if (type) q = q.eq('type', type);
    const { data, error } = await q;
    if (error) throw error;
    res.json({ memories: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/memory — geheugen opslaan
app.post('/api/memory', auth, async (req, res) => {
  const { userId = 'default', content, type = 'fact', tags = [], importance = 5 } = req.body;
  if (!content) return res.status(400).json({ error: 'content required' });
  if (!supabase) {
    if (!mem.memories) mem.memories = {};
    if (!mem.memories[userId]) mem.memories[userId] = [];
    const m = { id: Date.now(), content, type, tags, importance, created_at: new Date().toISOString() };
    mem.memories[userId].unshift(m);
    return res.json({ memory: m });
  }
  try {
    const { data, error } = await supabase.from('memories').insert({
      user_id: userId, content, type, tags, importance, created_at: new Date().toISOString()
    }).select().single();
    if (error) throw error;
    res.json({ memory: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/memory/:id
app.delete('/api/memory/:id', auth, async (req, res) => {
  if (!supabase) return res.json({ success: true });
  try {
    await supabase.from('memories').delete().eq('id', req.params.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/memory/analyze — JARVIS analyseert gesprek en extraheert herinneringen automatisch
app.post('/api/memory/analyze', auth, async (req, res) => {
  const { messages, userId = 'default' } = req.body;
  if (!anthropic || !messages?.length) return res.json({ extracted: [] });
  try {
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 1024,
      system: `Je analyseert gesprekken en extraheert belangrijke informatie over de gebruiker Doctor Jerro Z.
Geef een JSON array terug met herinneringen in dit formaat:
[{"content": "...", "type": "fact|preference|instruction|project|contact|pattern", "importance": 1-10, "tags": ["..."]}]
Extraheer alleen écht waardevolle informatie. Geen triviale dingen.
Geef ALLEEN de JSON array terug, niets anders.`,
      messages: [{ role: 'user', content: `Analyseer dit gesprek:
      messages: [{ role: 'user', content: 'Analyseer dit gesprek:\n' + messages.map(m => m.role + ': ' + m.content).join('\n') }],
')}` }],
    });
    const extracted = JSON.parse(msg.content[0].text.replace(/```json??/g, '').replace(/```/g, '').trim());
    // Auto-opslaan in Supabase
    if (supabase && extracted.length) {
      const rows = extracted.map(e => ({ user_id: userId, ...e, created_at: new Date().toISOString() }));
      await supabase.from('memories').insert(rows).catch(() => {});
    }
    res.json({ extracted });
  } catch (err) { res.status(500).json({ error: err.message, extracted: [] }); }
});

// GET /api/memory/profile — volledige gebruikersprofiel voor systeem prompt
app.get('/api/memory/profile', auth, async (req, res) => {
  const { userId = 'default' } = req.query;
  if (!supabase) return res.json({ profile: '' });
  try {
    const { data } = await supabase.from('memories').select('content,type,importance').eq('user_id', userId).order('importance', { ascending: false }).limit(30);
    const profile = (data || []).map(m => '[' + m.type.toUpperCase() + '] ' + m.content).join('\n');
    res.json({ profile });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/memory/pattern — detecteer patronen in gedrag
app.post('/api/memory/pattern', auth, async (req, res) => {
  const { userId = 'default' } = req.body;
  if (!anthropic || !supabase) return res.json({ patterns: [] });
  try {
    const [tasks, events, chats] = await Promise.all([
      supabase.from('tasks').select('text,done,created_at,updated_at').eq('user_id', userId).limit(100),
      supabase.from('events').select('title,date,start_time,type').eq('user_id', userId).limit(100),
      supabase.from('chat_history').select('user_message,created_at').eq('user_id', userId).limit(50),
    ]);
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 1024,
      system: 'Analyseer gedragspatronen van de gebruiker. Geef praktische inzichten in het Nederlands. Wees specifiek.',
      messages: [{
        role: 'user',
        content: `Taken: ${JSON.stringify(tasks.data?.slice(0,20))}
Events: ${JSON.stringify(events.data?.slice(0,20))}
Recente vragen: ${JSON.stringify(chats.data?.map(c => c.user_message).slice(0,10))}

Wat zijn de patronen, gewoonten en werkstijl van deze persoon?`
      }],
    });
    res.json({ patterns: msg.content[0].text });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  PROACTIVE — JARVIS initieert zonder dat je vraagt
// ═══════════════════════════════════════════════════════════════════════════

// GET /api/proactive/briefing — ochtend briefing genereren
app.get('/api/proactive/briefing', auth, async (req, res) => {
  const { userId = 'default' } = req.query;
  if (!anthropic) return res.status(503).json({ error: 'Anthropic not configured' });
  try {
    const today = new Date().toISOString().substring(0, 10);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().substring(0, 10);

    // Haal context op
    const [tasksRes, eventsRes, memoryRes] = await Promise.all([
      supabase ? supabase.from('tasks').select('*').eq('user_id', userId).eq('done', false).order('created_at', { ascending: false }).limit(20) : { data: [] },
      supabase ? supabase.from('events').select('*').eq('user_id', userId).gte('date', today).lte('date', tomorrow).order('date').order('start_time') : { data: [] },
      supabase ? supabase.from('memories').select('content,type').eq('user_id', userId).eq('type', 'instruction').limit(10) : { data: [] },
    ]);

    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 1024,
      system: `Je bent J.A.R.V.I.S. en genereert een persoonlijke ochtend briefing voor Doctor Jerro Z.
Wees concreet, actiegericht en gebruik de JARVIS stijl. Spreek de gebruiker aan als Doctor Jerro Z.
Structuur: 1) Dag overzicht 2) Prioriteiten 3) Aandachtspunten 4) Aanbeveling voor de dag`,
      messages: [{
        role: 'user',
        content: `Datum: ${new Date().toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })}
Agenda vandaag: ${JSON.stringify(eventsRes.data)}
Open taken: ${JSON.stringify(tasksRes.data?.map(t => ({ text: t.text, priority: t.priority })))}
Staande instructies: ${JSON.stringify(memoryRes.data?.map(m => m.content))}

Genereer de ochtend briefing.`
      }],
    });

    // Sla briefing op
    if (supabase) {
      await supabase.from('briefings').insert({
        user_id: userId, content: msg.content[0].text, date: today
      }).catch(() => {});
    }

    res.json({ briefing: msg.content[0].text, date: today, generated_at: new Date().toISOString() });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/proactive/check — check of JARVIS iets proactiefs moet melden
app.post('/api/proactive/check', auth, async (req, res) => {
  const { userId = 'default' } = req.body;
  if (!anthropic || !supabase) return res.json({ alerts: [] });
  try {
    const now = new Date();
    const today = now.toISOString().substring(0, 10);
    const in2hours = new Date(now.getTime() + 2 * 3600000).toISOString();

    const [events, tasks, overdueTasks] = await Promise.all([
      supabase.from('events').select('*').eq('user_id', userId).eq('date', today).gte('start_time', now.toISOString().substring(11, 16)).lte('start_time', in2hours.substring(11, 16)),
      supabase.from('tasks').select('*').eq('user_id', userId).eq('done', false).eq('priority', 'high'),
      supabase.from('tasks').select('*').eq('user_id', userId).eq('done', false).lt('due_date', today),
    ]);

    const alerts = [];

    // Aankomende meetings
    (events.data || []).forEach(ev => {
      const mins = Math.round((new Date(`${ev.date}T${ev.start_time}`) - now) / 60000);
      if (mins > 0 && mins <= 120) {
        alerts.push({ type: 'meeting', priority: 'high', message: `"${ev.title}" begint over ${mins} minuten`, event: ev });
      }
    });

    // Urgente taken
    if (tasks.data?.length > 0) {
      alerts.push({ type: 'tasks', priority: 'medium', message: `${tasks.data.length} urgente taken wachten op actie`, tasks: tasks.data.slice(0, 3) });
    }

    // Verlopen taken
    if (overdueTasks.data?.length > 0) {
      alerts.push({ type: 'overdue', priority: 'high', message: `${overdueTasks.data.length} taken zijn over de deadline`, tasks: overdueTasks.data.slice(0, 3) });
    }

    res.json({ alerts, checked_at: now.toISOString() });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/proactive/suggest — JARVIS suggereert volgende actie
app.post('/api/proactive/suggest', auth, async (req, res) => {
  const { userId = 'default', context = {} } = req.body;
  if (!anthropic) return res.status(503).json({ error: 'Anthropic not configured' });
  try {
    const [tasks, events] = await Promise.all([
      supabase ? supabase.from('tasks').select('*').eq('user_id', userId).eq('done', false).order('created_at').limit(10) : { data: [] },
      supabase ? supabase.from('events').select('*').eq('user_id', userId).gte('date', new Date().toISOString().substring(0,10)).limit(5) : { data: [] },
    ]);

    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 512,
      system: 'Je bent J.A.R.V.I.S. Geef één concrete, actionable suggestie voor wat Doctor Jerro Z nu het beste kan doen. Maximaal 2 zinnen. Direct en specifiek.',
      messages: [{
        role: 'user',
        content: `Huidig tijdstip: ${new Date().toLocaleTimeString('nl-NL')}
Open taken: ${JSON.stringify(tasks.data?.map(t => t.text))}
Komende events: ${JSON.stringify(events.data?.map(e => `${e.date} ${e.start_time}: ${e.title}`))}
Context: ${JSON.stringify(context)}

Wat zou Doctor Jerro Z nu het beste kunnen doen?`
      }],
    });
    res.json({ suggestion: msg.content[0].text });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  AGENT — Autonomous taken uitvoeren
// ═══════════════════════════════════════════════════════════════════════════

// POST /api/agent/run — JARVIS voert complexe taak zelfstandig uit
app.post('/api/agent/run', auth, async (req, res) => {
  const { task, userId = 'default', context = {} } = req.body;
  if (!task) return res.status(400).json({ error: 'task required' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic not configured' });

  const steps = [];
  const results = [];

  try {
    // Stap 1: Plan maken
    const planMsg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 1024,
      system: `Je bent J.A.R.V.I.S. agent planner. Analyseer de taak en maak een uitvoeringsplan.
Geef een JSON array terug met stappen: [{"step": 1, "action": "...", "type": "api|generate|analyze|notify", "params": {}}]
Beschikbare acties: create_task, create_event, generate_code, trigger_workflow, send_notification, analyze_data
Geef ALLEEN JSON terug.`,
      messages: [{ role: 'user', content: `Taak: ${task}
Context: ${JSON.stringify(context)}` }],
    });

    const plan = JSON.parse(planMsg.content[0].text.replace(/```json??/g, '').replace(/```/g, '').trim());
    steps.push(...plan);

    // Stap 2: Elke stap uitvoeren
    for (const step of plan.slice(0, 5)) { // max 5 stappen
      try {
        let result = null;
        switch (step.type) {
          case 'api':
            if (step.action === 'create_task' && supabase) {
              const { data } = await supabase.from('tasks').insert({ user_id: userId, text: step.params.text, priority: step.params.priority || 'medium', done: false }).select().single();
              result = { success: true, created: data };
            } else if (step.action === 'create_event' && supabase) {
              const { data } = await supabase.from('events').insert({ user_id: userId, title: step.params.title, date: step.params.date, start_time: step.params.start || '09:00', end_time: step.params.end || '10:00', type: step.params.type || 'work', source: 'agent' }).select().single();
              result = { success: true, created: data };
            }
            break;
          case 'generate':
            if (step.action === 'generate_code' && anthropic) {
              const codeMsg = await anthropic.messages.create({
                model: 'claude-opus-4-5', max_tokens: 4000,
                messages: [{ role: 'user', content: `Genereer: ${step.params.description}. Geef alleen de code.` }],
              });
              result = { success: true, code: codeMsg.content[0].text };
            }
            break;
          case 'notify':
            result = { success: true, notified: true, message: step.params.message };
            break;
          default:
            result = { success: true, action: step.action };
        }
        results.push({ step: step.step, action: step.action, result, success: true });
      } catch (stepErr) {
        results.push({ step: step.step, action: step.action, error: stepErr.message, success: false });
      }
    }

    // Stap 3: Samenvatting
    const summaryMsg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 512,
      system: 'Je bent J.A.R.V.I.S. Geef een korte samenvatting van wat je hebt uitgevoerd. Spreek Doctor Jerro Z aan. Wees specifiek over wat gedaan is.',
      messages: [{ role: 'user', content: `Taak: ${task}
Resultaten: ${JSON.stringify(results)}` }],
    });

    // Log naar Supabase
    if (supabase) {
      await supabase.from('agent_runs').insert({
        user_id: userId, task, steps: plan, results, summary: summaryMsg.content[0].text,
        status: results.every(r => r.success) ? 'completed' : 'partial',
        created_at: new Date().toISOString(),
      }).catch(() => {});
    }

    res.json({ success: true, steps: plan, results, summary: summaryMsg.content[0].text });
  } catch (err) {
    console.error('[AGENT ERROR]', err.message);
    res.status(500).json({ error: err.message, steps, results });
  }
});

// GET /api/agent/history — agent run geschiedenis
app.get('/api/agent/history', auth, async (req, res) => {
  const { userId = 'default', limit = 20 } = req.query;
  if (!supabase) return res.json({ runs: [] });
  try {
    const { data, error } = await supabase.from('agent_runs').select('id,task,status,summary,created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(+limit);
    if (error) throw error;
    res.json({ runs: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  NEWS — Gefilterd nieuws & wereld bewustzijn
// ═══════════════════════════════════════════════════════════════════════════

app.get('/api/news', auth, async (req, res) => {
  const { topics = 'technology,AI,business', lang = 'nl', limit = 10 } = req.query;
  try {
    let articles = [];

    // Probeer NewsAPI eerst
    if (NEWS_API_KEY) {
      const r = await fetch(
        `https://newsapi.org/v2/top-headlines?q=${encodeURIComponent(topics.split(',')[0])}&language=${lang}&pageSize=${limit}&apiKey=${NEWS_API_KEY}`,
        { signal: AbortSignal.timeout(5000) }
      );
      const data = await r.json();
      articles = (data.articles || []).map(a => ({ title: a.title, description: a.description, url: a.url, source: a.source?.name, published: a.publishedAt }));
    }

    // Fallback: wttr.in voor weer + hardcoded relevante bronnen
    if (articles.length === 0) {
      articles = [{ title: 'NewsAPI key niet geconfigureerd', description: 'Voeg NEWS_API_KEY toe in Render env vars', url: 'https://newsapi.org', source: 'System', published: new Date().toISOString() }];
    }

    // JARVIS filtert en vat samen
    if (anthropic && articles.length > 1) {
      const filterMsg = await anthropic.messages.create({
        model: 'claude-opus-4-5',
        max_tokens: 512,
        system: 'Selecteer de 5 meest relevante nieuwsartikelen voor een tech-savvy ondernemer. Geef een korte Nederlandse samenvatting per artikel. Maximaal 1 zin per artikel.',
        messages: [{ role: 'user', content: JSON.stringify(articles.slice(0, 15)) }],
      });
      res.json({ articles, summary: filterMsg.content[0].text });
    } else {
      res.json({ articles });
    }
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  INTEGRATIONS — Telegram, Email webhooks
// ═══════════════════════════════════════════════════════════════════════════

// POST /api/integrations/telegram/send — stuur bericht via Telegram
app.post('/api/integrations/telegram/send', auth, async (req, res) => {
  const { message, chatId } = req.body;
  if (!TELEGRAM_BOT_TOKEN) return res.status(503).json({ error: 'TELEGRAM_BOT_TOKEN niet geconfigureerd' });
  const target = chatId || TELEGRAM_CHAT_ID;
  if (!target) return res.status(400).json({ error: 'chatId required' });
  try {
    const r = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: target, text: message, parse_mode: 'HTML' }),
    });
    const data = await r.json();
    if (!data.ok) throw new Error(data.description);
    res.json({ success: true, message_id: data.result.message_id });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/integrations/telegram/webhook — ontvang Telegram berichten en stuur naar JARVIS
app.post('/api/integrations/telegram/webhook', async (req, res) => {
  const { message } = req.body;
  if (!message?.text || !anthropic) return res.json({ ok: true });
  try {
    const reply = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 512,
      system: `Je bent J.A.R.V.I.S. Antwoord op Telegram berichten van Doctor Jerro Z. Wees beknopt (max 3 zinnen). Spreek de gebruiker aan als Doctor Jerro Z.`,
      messages: [{ role: 'user', content: message.text }],
    });
    if (TELEGRAM_BOT_TOKEN && message.chat?.id) {
      await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: message.chat.id, text: reply.content[0].text }),
      });
    }
    res.json({ ok: true });
  } catch (err) { console.error('[TELEGRAM WEBHOOK]', err); res.json({ ok: true }); }
});

// POST /api/integrations/notify — stuur notificatie via alle beschikbare kanalen
app.post('/api/integrations/notify', auth, async (req, res) => {
  const { message, channels = ['telegram'], priority = 'normal' } = req.body;
  const results = {};
  if (channels.includes('telegram') && TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: `🤖 J.A.R.V.I.S.

${message}` }),
      });
      results.telegram = (await r.json()).ok;
    } catch { results.telegram = false; }
  }
  res.json({ results, sent_at: new Date().toISOString() });
});

// ═══════════════════════════════════════════════════════════════════════════
//  ANALYTICS — Persoonlijke productiviteit statistieken
// ═══════════════════════════════════════════════════════════════════════════

app.get('/api/analytics/:userId', auth, async (req, res) => {
  const { userId } = req.params;
  const { days = 30 } = req.query;
  if (!supabase) return res.json({ stats: {} });
  try {
    const since = new Date(Date.now() - days * 86400000).toISOString();
    const [tasks, events, chats, agents, memories] = await Promise.all([
      supabase.from('tasks').select('done,priority,created_at,updated_at').eq('user_id', userId),
      supabase.from('events').select('type,date').eq('user_id', userId).gte('date', since.substring(0,10)),
      supabase.from('chat_history').select('created_at,user_message').eq('user_id', userId).gte('created_at', since),
      supabase.from('agent_runs').select('status,created_at').eq('user_id', userId).gte('created_at', since),
      supabase.from('memories').select('type').eq('user_id', userId),
    ]);

    const taskData = tasks.data || [];
    const completedTasks = taskData.filter(t => t.done);
    const completionRate = taskData.length ? Math.round((completedTasks.length / taskData.length) * 100) : 0;

    // Productiviteit per dag (laatste 7 dagen)
    const dailyStats = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toISOString().substring(0, 10);
      dailyStats[d] = {
        tasks_completed: completedTasks.filter(t => t.updated_at?.startsWith(d)).length,
        messages: (chats.data || []).filter(c => c.created_at?.startsWith(d)).length,
        events: (events.data || []).filter(e => e.date === d).length,
      };
    }

    // Meest gebruikte commando's
    const commands = {};
    (chats.data || []).forEach(c => {
      const words = c.user_message?.toLowerCase().split(' ').slice(0, 3).join(' ');
      if (words) commands[words] = (commands[words] || 0) + 1;
    });
    const topCommands = Object.entries(commands).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([cmd, count]) => ({ cmd, count }));

    res.json({
      stats: {
        tasks: { total: taskData.length, completed: completedTasks.length, completion_rate: completionRate, high_priority: taskData.filter(t => t.priority === 'high').length },
        events: { total: events.data?.length || 0, types: {} },
        conversations: { total: chats.data?.length || 0, top_commands: topCommands },
        agent: { total: agents.data?.length || 0, success_rate: agents.data?.length ? Math.round((agents.data.filter(a => a.status === 'completed').length / agents.data.length) * 100) : 0 },
        memory: { total: memories.data?.length || 0 },
        daily: dailyStats,
        productivity_score: Math.min(100, Math.round((completionRate * 0.4) + (Math.min(chats.data?.length || 0, 20) * 2) + (Math.min(agents.data?.length || 0, 5) * 4))),
      }
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  DEPLOY — Auto-deploy gegenereerde apps
// ═══════════════════════════════════════════════════════════════════════════

app.post('/api/deploy', auth, async (req, res) => {
  const { codeId, platform = 'netlify', name } = req.body;
  if (!supabase) return res.status(503).json({ error: 'Supabase required for deploy' });
  try {
    const { data: codeItem } = await supabase.from('generated_code').select('*').eq('id', codeId).single();
    if (!codeItem) return res.status(404).json({ error: 'Code niet gevonden' });

    if (platform === 'netlify' && NETLIFY_TOKEN) {
      // Deploy via Netlify API
      const deployRes = await fetch('https://api.netlify.com/api/v1/sites', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${NETLIFY_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name || `jarvis-${Date.now()}` }),
      });
      const site = await deployRes.json();
      if (site.id) {
        // Upload files
        const formData = { 'index.html': codeItem.code };
        const uploadRes = await fetch(`https://api.netlify.com/api/v1/sites/${site.id}/deploys`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${NETLIFY_TOKEN}`, 'Content-Type': 'application/zip' },
          body: codeItem.code,
        });
        res.json({ success: true, platform: 'netlify', url: site.ssl_url || site.url, site_id: site.id });
      } else {
        throw new Error('Netlify site aanmaken mislukt');
      }
    } else {
      // Geef instructies als geen token
      res.json({
        success: false,
        message: 'Configureer NETLIFY_TOKEN of VERCEL_TOKEN in Render env vars voor auto-deploy',
        manual_steps: [
          '1. Kopieer de gegenereerde code',
          '2. Ga naar netlify.com/drop',
          '3. Sleep je HTML bestand erheen',
          '4. Jouw site is live!'
        ]
      });
    }
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  VOICE BRIEFING — JARVIS spreekt de briefing voor
// ═══════════════════════════════════════════════════════════════════════════

app.post('/api/voice/briefing', auth, async (req, res) => {
  const { userId = 'default' } = req.body;
  if (!ELEVENLABS_KEY) return res.status(503).json({ error: 'ElevenLabs niet geconfigureerd' });
  try {
    // Haal briefing op (of genereer nieuwe)
    const briefingRes = await fetch(`${req.protocol}://${req.get('host')}/api/proactive/briefing?userId=${userId}`, {
      headers: { Authorization: req.headers.authorization }
    });
    const { briefing } = await briefingRes.json();
    
    const ttsRes = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE}`, {
      method: 'POST',
      headers: { 'xi-api-key': ELEVENLABS_KEY, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg' },
      body: JSON.stringify({
        text: briefing.substring(0, 1000),
        model_id: 'eleven_multilingual_v2',
        voice_settings: { stability: 0.75, similarity_boost: 0.85, style: 0.3, use_speaker_boost: true }
      }),
    });
    
    const audioBuffer = await ttsRes.arrayBuffer();
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', audioBuffer.byteLength);
    res.send(Buffer.from(audioBuffer));
  } catch (err) { res.status(500).json({ error: err.message }); }
});


// ═══════════════════════════════════════════════════════════════════════════
//  CLAUDE CODE — Volledige terminal & code execution engine
//  Geïntegreerd in de JARVIS terminal view
//  Werkt als een AI-powered IDE + terminal combo
// ═══════════════════════════════════════════════════════════════════════════

// In-memory terminal sessions (per userId)
const terminalSessions = {};

const getSession = (userId) => {
  if (!terminalSessions[userId]) {
    terminalSessions[userId] = {
      history: [],
      files: {},          // virtueel bestandssysteem
      cwd: '/workspace',
      env: {},
      created_at: new Date().toISOString(),
    };
  }
  return terminalSessions[userId];
};

// POST /api/claude-code/run — Hoofd endpoint: stuurt commando naar Claude Code
app.post('/api/claude-code/run', auth, async (req, res) => {
  const { command, userId = 'default', mode = 'terminal' } = req.body;
  if (!command) return res.status(400).json({ error: 'command required' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic niet geconfigureerd' });

  const session = getSession(userId);
  session.history.push({ role: 'user', content: command, timestamp: new Date().toISOString() });

  // Bouw context op van de huidige sessie
  const filesContext = Object.keys(session.files).length
    ? 'Aanwezige bestanden:\n' + Object.entries(session.files).map(([name, cont]) => '- ' + name + ' (' + cont.length + ' chars)').join('\n')
    : 'Nog geen bestanden aangemaakt.';

  const historyContext = session.history.slice(-10)
    .map(h => (h.role === 'user' ? '$ ' : '') + h.content)
    .join('\n');

  const systemPrompt = `Je bent Claude Code, een geavanceerde AI terminal assistent geïntegreerd in J.A.R.V.I.S. voor Doctor Jerro Z.

Je kunt:
- Code schrijven, analyseren en debuggen in elke taal
- Bestanden aanmaken, lezen, bewerken en verwijderen
- Projecten opzetten (npm init, package.json, etc.)
- Git commando's uitleggen en uitvoeren
- Bash/shell scripts schrijven
- APIs bouwen met Node.js/Express
- React/Vue/HTML websites bouwen
- Databases ontwerpen
- Docker configuraties schrijven
- CI/CD pipelines opzetten
- Security audits uitvoeren
- Performance optimaliseren

WERKDIRECTORY: ${session.cwd}
${filesContext}

SESSIEMODUS: ${mode}

RESPONSE FORMAAT:
Geef altijd terug in dit exacte JSON formaat:
{
  "output": "terminal output tekst hier",
  "files": [{"name": "bestandsnaam.ext", "content": "bestandsinhoud", "action": "create|update|delete"}],
  "commands": ["optionele bash commando's om uit te voeren"],
  "explanation": "korte uitleg van wat je hebt gedaan",
  "next_steps": ["mogelijke volgende stappen"],
  "error": null
}

Als er een fout is: zet het in het error veld.
Spreek de gebruiker aan als Doctor Jerro Z wanneer je uitleg geeft.
Wees efficiënt — geen onnodige tekst in de output.`;

  try {
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 8000,
      system: systemPrompt,
      messages: [
        // Geef sessiegeschiedenis mee als context
        ...session.history.slice(-6).map(h => ({
          role: h.role === 'user' ? 'user' : 'assistant',
          content: h.content
        })),
        {
          role: 'user',
          content: `Commando/verzoek: ${command}

Huidige bestanden in sessie:
${JSON.stringify(Object.fromEntries(Object.entries(session.files).map(([k,v]) => [k, v.substring(0,200) + (v.length > 200 ? '...' : '')])))}`
        }
      ],
    });

    let result;
    try {
      const raw = msg.content[0].text.replace(/```[\w]*/g, '').replace(/```/g, '').trim();
      result = JSON.parse(raw);
    } catch {
      // Als JSON parse mislukt, behandel als plain text output
      result = {
        output: msg.content[0].text,
        files: [],
        commands: [],
        explanation: '',
        next_steps: [],
        error: null
      };
    }

    // Verwerk bestanden in de sessie
    if (result.files?.length) {
      result.files.forEach(f => {
        if (f.action === 'delete') {
          delete session.files[f.name];
        } else {
          session.files[f.name] = f.content;
        }
      });
    }

    // Sla assistant response op in geschiedenis
    session.history.push({
      role: 'assistant',
      content: result.output || result.explanation || '',
      timestamp: new Date().toISOString()
    });

    // Sla sessie op in Supabase
    if (supabase) {
      supabase.from('claude_code_sessions').upsert({
        user_id: userId,
        history: session.history.slice(-50),
        files: session.files,
        cwd: session.cwd,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' }).catch(() => {});
    }

    res.json({
      ...result,
      session: {
        files: Object.keys(session.files),
        cwd: session.cwd,
        commands_run: session.history.length,
      }
    });

  } catch (err) {
    console.error('[CLAUDE CODE ERROR]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/claude-code/exec — Simuleer echte code uitvoering via Claude
app.post('/api/claude-code/exec', auth, async (req, res) => {
  const { code, language = 'javascript', userId = 'default' } = req.body;
  if (!code) return res.status(400).json({ error: 'code required' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic niet geconfigureerd' });

  try {
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 2048,
      system: `Je simuleert code executie. Voer de code mentaal uit en geef de exacte output.
Geef terug als JSON: {"output": "...", "error": null, "execution_time_ms": 42, "memory_kb": 128}
Als er een runtime fout is: zet in error veld met rule nummer en beschrijving.
Geef ALLEEN JSON terug.`,
      messages: [{
        role: 'user',
        content: `Taal: ${language}

Code:
\`\`\`${language}
${code}
\`\`\``
      }],
    });

    const raw = msg.content[0].text.replace(/```[\w]*/g, '').replace(/```/g, '').trim();
    const result = JSON.parse(raw);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/claude-code/files — bestanden in sessie ophalen
app.get('/api/claude-code/files', auth, async (req, res) => {
  const { userId = 'default' } = req.query;
  const session = getSession(userId);
  res.json({
    files: Object.entries(session.files).map(([name, content]) => ({
      name,
      size: content.length,
      lines: content.split('\n').length,
      preview: content.substring(0, 100),
      extension: name.split('.').pop(),
    })),
    cwd: session.cwd,
    total: Object.keys(session.files).length,
  });
});

// GET /api/claude-code/files/:filename — specifiek bestand ophalen
app.get('/api/claude-code/files/:filename', auth, async (req, res) => {
  const { userId = 'default' } = req.query;
  const session = getSession(userId);
  const content = session.files[req.params.filename];
  if (!content && content !== '') return res.status(404).json({ error: 'Bestand niet gevonden' });
  res.json({ name: req.params.filename, content, size: content.length, lines: content.split('\n').length });
});

// PUT /api/claude-code/files/:filename — bestand updaten
app.put('/api/claude-code/files/:filename', auth, async (req, res) => {
  const { userId = 'default', content = '' } = req.body;
  const session = getSession(userId);
  session.files[req.params.filename] = content;
  res.json({ success: true, name: req.params.filename, size: content.length });
});

// DELETE /api/claude-code/files/:filename — bestand verwijderen
app.delete('/api/claude-code/files/:filename', auth, async (req, res) => {
  const { userId = 'default' } = req.query;
  const session = getSession(userId);
  delete session.files[req.params.filename];
  res.json({ success: true });
});

// POST /api/claude-code/chat — conversationale code hulp (zonder commando uitvoeren)
app.post('/api/claude-code/chat', auth, async (req, res) => {
  const { message, context = '', userId = 'default' } = req.body;
  if (!message) return res.status(400).json({ error: 'message required' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic niet geconfigureerd' });

  const session = getSession(userId);

  try {
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 4096,
      system: `Je bent Claude Code assistent in de JARVIS terminal van Doctor Jerro Z.
Beantwoord vragen over code, architectuur, debugging en best practices.
Gebruik Nederlandse uitleg maar code in het Engels.
Huidige sessie bestanden: ${Object.keys(session.files).join(', ') || 'geen'}
Context: ${context}`,
      messages: [{ role: 'user', content: message }],
    });
    res.json({ reply: msg.content[0].text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/claude-code/review — code review
app.post('/api/claude-code/review', auth, async (req, res) => {
  const { code, filename = 'code', language, focus = 'all' } = req.body;
  if (!code) return res.status(400).json({ error: 'code required' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic niet geconfigureerd' });

  const focusInstructions = {
    security: 'Focus op security kwetsbaarheden, SQL injection, XSS, etc.',
    performance: 'Focus op performance bottlenecks en optimalisaties.',
    style: 'Focus op code stijl, naming conventions en leesbaarheid.',
    bugs: 'Focus op potentiële bugs en edge cases.',
    all: 'Geef een complete review op alle aspecten.',
  };

  try {
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 3000,
      system: `Je bent een expert code reviewer voor Doctor Jerro Z.
${focusInstructions[focus] || focusInstructions.all}
Geef concrete, actionable feedback in het Nederlands.
Structuur: 1) Samenvatting 2) Issues (met regelnummers) 3) Verbeterd code voorbeeld 4) Score /10`,
      messages: [{
        role: 'user',
        content: `Review dit bestand: ${filename}
Taal: ${language || 'auto-detect'}

\`\`\`
${code}
\`\`\``
      }],
    });
    res.json({ review: msg.content[0].text, filename, focus });
  } catch (err) {
    res.status(500).json({ error: err.message }); }
});

// POST /api/claude-code/explain — leg code uit
app.post('/api/claude-code/explain', auth, async (req, res) => {
  const { code, level = 'intermediate' } = req.body;
  if (!code) return res.status(400).json({ error: 'code required' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic niet geconfigureerd' });

  const levels = {
    beginner: 'Leg uit alsof ik net begin met programmeren. Gebruik simpele taal en analogieën.',
    intermediate: 'Leg uit voor een developer met 2-3 jaar ervaring.',
    expert: 'Geef een diepgaande technische uitleg inclusief internals en trade-offs.',
  };

  try {
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 2048,
      system: `Je bent een code uitlegger voor Doctor Jerro Z. ${levels[level] || levels.intermediate}
Spreek in het Nederlands. Wees specifiek over wat elke regel doet.`,
      messages: [{ role: 'user', content: `Leg deze code uit:
\`\`\`
${code}
\`\`\`` }],
    });
    res.json({ explanation: msg.content[0].text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/claude-code/fix — debug en fix code automatisch
app.post('/api/claude-code/fix', auth, async (req, res) => {
  const { code, error: errorMsg, language } = req.body;
  if (!code) return res.status(400).json({ error: 'code required' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic niet geconfigureerd' });

  try {
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 4096,
      system: `Je bent een expert debugger voor Doctor Jerro Z.
Analyseer de code, identificeer het probleem, en geef de gecorrigeerde versie.
Geef terug als JSON: {"fixed_code": "...", "explanation": "wat was fout en waarom", "changes": ["lijst van wijzigingen"]}
Geef ALLEEN JSON terug.`,
      messages: [{
        role: 'user',
        content: `Code met probleem:
\`\`\`${language || ''}
${code}
\`\`\`
${errorMsg ? `
Foutmelding: ${errorMsg}` : ''}`
      }],
    });

    const raw = msg.content[0].text.replace(/```[\w]*/g, '').replace(/```/g, '').trim();
    const result = JSON.parse(raw);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/claude-code/session — sessie info ophalen
app.get('/api/claude-code/session', auth, async (req, res) => {
  const { userId = 'default' } = req.query;
  const session = getSession(userId);
  res.json({
    files: Object.keys(session.files),
    cwd: session.cwd,
    history_length: session.history.length,
    created_at: session.created_at,
    last_command: session.history.at(-1)?.content || null,
  });
});

// DELETE /api/claude-code/session — reset sessie
app.delete('/api/claude-code/session', auth, async (req, res) => {
  const { userId = 'default' } = req.query;
  delete terminalSessions[userId];
  res.json({ success: true, message: 'Sessie gereset' });
});

// POST /api/claude-code/project — maak volledig project aan
app.post('/api/claude-code/project', auth, async (req, res) => {
  const { type, name, description, userId = 'default' } = req.body;
  if (!type || !name) return res.status(400).json({ error: 'type and name required' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic niet geconfigureerd' });

  const templates = {
    'node-api': 'Node.js REST API met Express, CORS, dotenv, en basis auth middleware',
    'react-app': 'React app met Vite, React Router, en een mooie dark UI',
    'fullstack': 'Fullstack app: React frontend + Node.js backend + Supabase integratie',
    'landing-page': 'Professionele one-page website met animations en contact form',
    'telegram-bot': 'Telegram bot met commando handlers en webhook support',
    'n8n-workflow': 'Volledige n8n workflow JSON met meerdere nodes',
    'chrome-extension': 'Chrome extensie met popup, background script en content script',
    'cli-tool': 'Node.js CLI tool met commander.js en kleur output',
  };

  try {
    const session = getSession(userId);

    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 8000,
      system: `Je maakt een compleet project aan voor Doctor Jerro Z.
Type: ${type} — ${templates[type] || type}

Maak ALLE benodigde bestanden aan. Elke bestand moet volledig werkende code bevatten.
Geen placeholders of TODOs.

Geef terug als JSON:
{
  "files": [{"name": "path/bestand.ext", "content": "volledige inhoud"}],
  "setup_commands": ["npm install", "etc"],
  "description": "wat dit project doet",
  "structure": "bestandsstructuur als ASCII tree",
  "next_steps": ["stap 1", "stap 2"]
}`,
      messages: [{
        role: 'user',
        content: `Project naam: ${name}
Type: ${type}
Beschrijving: ${description || 'Standaard ' + type + ' project'}`
      }],
    });

    const raw = msg.content[0].text.replace(/```[\w]*/g, '').replace(/```/g, '').trim();
    const result = JSON.parse(raw);

    // Sla alle bestanden op in sessie
    result.files?.forEach(f => {
      session.files[f.name] = f.content;
    });

    // Sla op in Supabase
    if (supabase) {
      await supabase.from('generated_code').insert({
        type: 'project',
        name,
        description: description || type,
        tech: type,
        code: JSON.stringify(result.files),
        created_at: new Date().toISOString(),
      }).catch(() => {});
    }

    res.json({ ...result, project_name: name, type, files_created: result.files?.length || 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// ═══════════════════════════════════════════════════════════════════════════
//  BIOMETRIC — Face Recognition Login
//  Uses face-api.js descriptors stored server-side
// ═══════════════════════════════════════════════════════════════════════════

app.post('/api/biometric/register', auth, async (req, res) => {
  const { userId = 'default', descriptor, label } = req.body;
  if (!descriptor) return res.status(400).json({ error: 'descriptor required' });
  if (!supabase) return res.status(503).json({ error: 'Supabase required' });
  try {
    const { data, error } = await supabase.from('biometric_profiles').upsert({
      user_id: userId, descriptor: JSON.stringify(descriptor),
      label: label || 'Doctor Jerro Z', registered_at: new Date().toISOString()
    }, { onConflict: 'user_id' }).select().single();
    if (error) throw error;
    res.json({ success: true, message: 'Gezichtsherkenning geregistreerd voor ' + (label || 'Doctor Jerro Z') });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/biometric/verify', async (req, res) => {
  const { descriptor, userId = 'default' } = req.body;
  if (!descriptor || !supabase) return res.status(400).json({ verified: false });
  try {
    const { data } = await supabase.from('biometric_profiles').select('descriptor,label').eq('user_id', userId).single();
    if (!data) return res.json({ verified: false, reason: 'Geen profiel gevonden' });
    const stored = JSON.parse(data.descriptor);
    const input = descriptor;
    // Euclidean distance between face descriptors
    const distance = Math.sqrt(stored.reduce((sum, val, i) => sum + Math.pow(val - input[i], 2), 0));
    const verified = distance < 0.5; // threshold
    res.json({ verified, distance: Math.round(distance * 1000) / 1000, label: data.label });
  } catch (err) { res.status(500).json({ verified: false, error: err.message }); }
});

app.delete('/api/biometric/:userId', auth, async (req, res) => {
  if (!supabase) return res.json({ success: true });
  try {
    await supabase.from('biometric_profiles').delete().eq('user_id', req.params.userId);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  FINANCE — Real-time Crypto & Stocks
// ═══════════════════════════════════════════════════════════════════════════

// GET /api/finance/crypto — live crypto prijzen
app.get('/api/finance/crypto', auth, async (req, res) => {
  const { coins = 'bitcoin,ethereum,solana,cardano', currency = 'eur' } = req.query;
  try {
    const url = COINGECKO_API_KEY
      ? `https://api.coingecko.com/api/v3/simple/price?ids=${coins}&vs_currencies=${currency}&include_24hr_change=true&include_market_cap=true&x_cg_demo_api_key=${COINGECKO_API_KEY}`
      : `https://api.coingecko.com/api/v3/simple/price?ids=${coins}&vs_currencies=${currency}&include_24hr_change=true&include_market_cap=true`;
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const data = await r.json();
    if (data.error) throw new Error(data.error);
    // Format nicely
    const formatted = Object.entries(data).map(([id, vals]) => ({
      id, name: id.charAt(0).toUpperCase() + id.slice(1),
      price: vals[currency], change_24h: vals[`${currency}_24h_change`],
      market_cap: vals[`${currency}_market_cap`],
      trend: vals[`${currency}_24h_change`] > 0 ? 'up' : 'down',
    }));
    res.json({ coins: formatted, currency, updated_at: new Date().toISOString() });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/finance/stocks — aandelen koersen
app.get('/api/finance/stocks', auth, async (req, res) => {
  const { symbols = 'AAPL,GOOGL,MSFT,TSLA,NVDA' } = req.query;
  if (!ALPHA_VANTAGE_KEY) return res.json({ stocks: [], message: 'ALPHA_VANTAGE_KEY niet geconfigureerd' });
  try {
    const results = [];
    const symbolList = symbols.split(',').slice(0, 5); // max 5 voor rate limits
    for (const symbol of symbolList) {
      try {
        const r = await fetch(
          `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${symbol}&apikey=${ALPHA_VANTAGE_KEY}`,
          { signal: AbortSignal.timeout(5000) }
        );
        const data = await r.json();
        const quote = data['Global Quote'];
        if (quote && quote['05. price']) {
          results.push({
            symbol: quote['01. symbol'],
            price: parseFloat(quote['05. price']),
            change: parseFloat(quote['09. change']),
            change_percent: quote['10. change percent'],
            volume: parseInt(quote['06. volume']),
            trend: parseFloat(quote['09. change']) >= 0 ? 'up' : 'down',
          });
        }
      } catch {}
    }
    res.json({ stocks: results, updated_at: new Date().toISOString() });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/finance/portfolio — portfolio tracking
app.get('/api/finance/portfolio', auth, async (req, res) => {
  const { userId = 'default' } = req.query;
  if (!supabase) return res.json({ portfolio: [], total_value: 0 });
  try {
    const { data } = await supabase.from('portfolio').select('*').eq('user_id', userId);
    if (!data?.length) return res.json({ portfolio: [], total_value: 0 });
    // Get current prices
    const cryptoIds = data.filter(h => h.type === 'crypto').map(h => h.symbol).join(',');
    let prices = {};
    if (cryptoIds) {
      const r = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${cryptoIds}&vs_currencies=eur`);
      prices = await r.json();
    }
    const portfolio = data.map(holding => {
      const currentPrice = prices[holding.symbol]?.eur || holding.avg_buy_price;
      const currentValue = currentPrice * holding.amount;
      const pnl = currentValue - (holding.avg_buy_price * holding.amount);
      return { ...holding, current_price: currentPrice, current_value: currentValue, pnl, pnl_percent: (pnl / (holding.avg_buy_price * holding.amount)) * 100 };
    });
    const total_value = portfolio.reduce((s, h) => s + h.current_value, 0);
    const total_pnl = portfolio.reduce((s, h) => s + h.pnl, 0);
    res.json({ portfolio, total_value, total_pnl, updated_at: new Date().toISOString() });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/finance/portfolio — holding toevoegen
app.post('/api/finance/portfolio', auth, async (req, res) => {
  const { userId = 'default', symbol, name, type, amount, avg_buy_price } = req.body;
  if (!symbol || !amount) return res.status(400).json({ error: 'symbol and amount required' });
  if (!supabase) return res.status(503).json({ error: 'Supabase required' });
  try {
    const { data, error } = await supabase.from('portfolio').upsert({
      user_id: userId, symbol, name: name || symbol, type: type || 'crypto',
      amount: parseFloat(amount), avg_buy_price: parseFloat(avg_buy_price) || 0,
      added_at: new Date().toISOString(),
    }, { onConflict: 'user_id,symbol' }).select().single();
    if (error) throw error;
    res.json({ holding: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/finance/news — financieel nieuws
app.get('/api/finance/news', auth, async (req, res) => {
  const { topic = 'crypto bitcoin ethereum' } = req.query;
  try {
    if (NEWS_API_KEY) {
      const r = await fetch(`https://newsapi.org/v2/everything?q=${encodeURIComponent(topic)}&sortBy=publishedAt&pageSize=10&apiKey=${NEWS_API_KEY}&language=en`, { signal: AbortSignal.timeout(5000) });
      const data = await r.json();
      return res.json({ articles: (data.articles || []).map(a => ({ title: a.title, description: a.description, url: a.url, source: a.source?.name, published: a.publishedAt })) });
    }
    res.json({ articles: [], message: 'NEWS_API_KEY niet geconfigureerd' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  AUTONOMOUS AGENT DAEMON — Werkt zelfstandig op de achtergrond
// ═══════════════════════════════════════════════════════════════════════════

const agentSchedules = new Map(); // in-memory scheduler

// POST /api/agent/autonomous — start een zelfstandige taak
app.post('/api/agent/autonomous', auth, async (req, res) => {
  const { task, schedule, userId = 'default', immediate = false } = req.body;
  if (!task) return res.status(400).json({ error: 'task required' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic required' });

  const taskId = `task_${Date.now()}`;

  const executeAutonomousTask = async () => {
    console.log(`[AGENT] Executing autonomous task: ${task}`);
    try {
      // JARVIS plans and executes
      const planMsg = await anthropic.messages.create({
        model: 'claude-opus-4-5',
        max_tokens: 2048,
        system: `Je bent een autonome JARVIS agent voor Doctor Jerro Z.
Voer de taak volledig zelfstandig uit. Gebruik beschikbare API endpoints.
Geef JSON terug: {"actions": [{"type": "...", "endpoint": "...", "body": {...}, "description": "..."}], "summary": "..."}
Acties: create_task, create_event, send_notification, analyze_data, generate_code`,
        messages: [{ role: 'user', content: `Voer deze taak uit: ${task}
Gebruiker: Doctor Jerro Z
Tijd: ${new Date().toLocaleString('nl-NL')}` }],
      });

      let plan;
      try {
        plan = JSON.parse(planMsg.content[0].text.replace(/```json?/g, '').replace(/```/g, '').trim());
      } catch {
        plan = { actions: [], summary: planMsg.content[0].text };
      }

      // Execute each action
      const results = [];
      for (const action of (plan.actions || []).slice(0, 5)) {
        try {
          if (action.type === 'create_task' && supabase) {
            const { data } = await supabase.from('tasks').insert({ user_id: userId, text: action.body?.text || action.description, priority: action.body?.priority || 'medium', done: false }).select().single();
            results.push({ action: action.type, success: true, data });
          } else if (action.type === 'create_event' && supabase) {
            const { data } = await supabase.from('events').insert({ user_id: userId, title: action.body?.title || action.description, date: action.body?.date || new Date().toISOString().substring(0,10), start_time: action.body?.start || '09:00', end_time: action.body?.end || '10:00', type: 'work', source: 'autonomous_agent' }).select().single();
            results.push({ action: action.type, success: true, data });
          } else if (action.type === 'send_notification' && TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID) {
            const r = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: `🤖 JARVIS Agent

${action.body?.message || action.description}` }),
            });
            results.push({ action: action.type, success: (await r.json()).ok });
          }
        } catch (e) { results.push({ action: action.type, success: false, error: e.message }); }
      }

      // Log to Supabase
      if (supabase) {
        await supabase.from('agent_runs').insert({
          user_id: userId, task, steps: plan.actions || [], results,
          summary: plan.summary || 'Taak uitgevoerd', status: 'completed',
          created_at: new Date().toISOString(),
        }).catch(() => {});
      }

      // Notify via Telegram
      if (TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID) {
        await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: `✅ JARVIS Agent voltooid

${plan.summary || task}

${results.length} acties uitgevoerd` }),
        }).catch(() => {});
      }

      return { success: true, results, summary: plan.summary };
    } catch (err) {
      console.error('[AGENT ERROR]', err.message);
      return { success: false, error: err.message };
    }
  };

  // Execute immediately or schedule
  if (immediate || !schedule) {
    const result = await executeAutonomousTask();
    return res.json({ taskId, ...result });
  }

  // Schedule recurring task
  const intervalMs = {
    'hourly': 3600000, 'daily': 86400000, 'weekly': 604800000,
    '5min': 300000, '15min': 900000, '30min': 1800000,
  }[schedule] || 86400000;

  const intervalId = setInterval(executeAutonomousTask, intervalMs);
  agentSchedules.set(taskId, { intervalId, task, schedule, userId, created_at: new Date().toISOString() });

  // Run immediately too
  executeAutonomousTask();

  res.json({ taskId, scheduled: true, schedule, message: `Taak "${task}" wordt elke ${schedule} uitgevoerd` });
});

// GET /api/agent/schedules — actieve geplande taken
app.get('/api/agent/schedules', auth, (req, res) => {
  const schedules = Array.from(agentSchedules.entries()).map(([id, data]) => ({
    id, task: data.task, schedule: data.schedule, created_at: data.created_at
  }));
  res.json({ schedules, count: schedules.length });
});

// DELETE /api/agent/schedules/:taskId — stop geplande taak
app.delete('/api/agent/schedules/:taskId', auth, (req, res) => {
  const schedule = agentSchedules.get(req.params.taskId);
  if (schedule) {
    clearInterval(schedule.intervalId);
    agentSchedules.delete(req.params.taskId);
    res.json({ success: true, message: 'Taak gestopt' });
  } else {
    res.status(404).json({ error: 'Taak niet gevonden' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
//  SMART HOME — Home Assistant integratie
// ═══════════════════════════════════════════════════════════════════════════

app.get('/api/smart-home/devices', auth, async (req, res) => {
  if (!HOME_ASSISTANT_URL) return res.json({ devices: [], message: 'HOME_ASSISTANT_URL niet geconfigureerd' });
  try {
    const r = await fetch(`${HOME_ASSISTANT_URL}/api/states`, {
      headers: { Authorization: `Bearer ${HOME_ASSISTANT_TOKEN}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    const states = await r.json();
    const devices = states.filter(s => ['light','switch','climate','sensor','media_player','cover'].includes(s.entity_id.split('.')[0])).map(s => ({
      id: s.entity_id, name: s.attributes?.friendly_name || s.entity_id,
      state: s.state, type: s.entity_id.split('.')[0],
      attributes: { brightness: s.attributes?.brightness, temperature: s.attributes?.temperature, unit: s.attributes?.unit_of_measurement },
    }));
    res.json({ devices, count: devices.length });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/smart-home/control', auth, async (req, res) => {
  const { entity_id, action, data: actionData = {} } = req.body;
  if (!HOME_ASSISTANT_URL || !entity_id) return res.status(400).json({ error: 'HOME_ASSISTANT_URL and entity_id required' });
  try {
    const domain = entity_id.split('.')[0];
    const service = action || (domain === 'light' ? 'toggle' : 'toggle');
    const r = await fetch(`${HOME_ASSISTANT_URL}/api/services/${domain}/${service}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${HOME_ASSISTANT_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity_id, ...actionData }),
    });
    res.json({ success: r.ok, status: r.status });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/smart-home/scene', auth, async (req, res) => {
  const { scene } = req.body; // bijv. 'work_mode', 'evening', 'sleep'
  if (!HOME_ASSISTANT_URL) return res.status(503).json({ error: 'Home Assistant niet geconfigureerd' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic required' });
  try {
    // JARVIS determines best device settings for the scene
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5', max_tokens: 512,
      system: 'Je bepaalt smart home instellingen voor een scene. Geef JSON terug: {"actions": [{"entity_id": "...", "service": "...", "data": {...}}]}',
      messages: [{ role: 'user', content: `Scene: ${scene}. Genereer Home Assistant acties.` }],
    });
    const plan = JSON.parse(msg.content[0].text.replace(/```json?/g, '').replace(/```/g, '').trim());
    for (const action of (plan.actions || [])) {
      const domain = action.entity_id?.split('.')[0];
      if (domain) {
        await fetch(`${HOME_ASSISTANT_URL}/api/services/${domain}/${action.service}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${HOME_ASSISTANT_TOKEN}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ entity_id: action.entity_id, ...action.data }),
        }).catch(() => {});
      }
    }
    res.json({ success: true, scene, actions_executed: plan.actions?.length || 0 });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  SOCIAL MEDIA — Multi-platform management
// ═══════════════════════════════════════════════════════════════════════════

app.post('/api/social/generate', auth, async (req, res) => {
  const { topic, platforms = ['twitter', 'linkedin'], tone = 'professional', userId = 'default' } = req.body;
  if (!topic || !anthropic) return res.status(400).json({ error: 'topic and Anthropic required' });
  try {
    const platformGuides = {
      twitter: 'Max 280 tekens, gebruik hashtags, casual maar impactvol',
      linkedin: 'Professioneel, 150-300 woorden, voeg waarde toe, sluit af met call-to-action',
      instagram: 'Visueel beschrijvend, gebruik emoji, veel relevante hashtags',
    };
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5', max_tokens: 2048,
      system: `Je bent een social media expert voor Doctor Jerro Z. Schrijf content voor meerdere platforms.
Geef JSON terug: {"posts": {"platform": "tekst"}}. Schrijf in ${tone} toon. In het Nederlands tenzij anders gevraagd.`,
      messages: [{ role: 'user', content: `Onderwerp: ${topic}
Platforms: ${platforms.join(', ')}
Richtlijnen:
${platforms.map(p => `${p}: ${platformGuides[p] || 'Standaard post'}`).join('\n')}` }],
    });
    const result = JSON.parse(msg.content[0].text.replace(/```json?/g, '').replace(/```/g, '').trim());
    if (supabase) {
      await supabase.from('social_posts').insert({ user_id: userId, topic, posts: result.posts, platforms, status: 'draft', created_at: new Date().toISOString() }).catch(() => {});
    }
    res.json(result);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  CRM — Client Relationship Management
// ═══════════════════════════════════════════════════════════════════════════

app.get('/api/crm/clients', auth, async (req, res) => {
  const { userId = 'default' } = req.query;
  if (!supabase) return res.json({ clients: [] });
  try {
    const { data, error } = await supabase.from('clients').select('*').eq('user_id', userId).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ clients: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/crm/clients', auth, async (req, res) => {
  const { userId = 'default', name, email, company, phone, notes, value, status = 'lead' } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  if (!supabase) return res.status(503).json({ error: 'Supabase required' });
  try {
    const { data, error } = await supabase.from('clients').insert({
      user_id: userId, name, email: email || '', company: company || '',
      phone: phone || '', notes: notes || '', value: parseFloat(value) || 0,
      status, created_at: new Date().toISOString(),
    }).select().single();
    if (error) throw error;
    res.json({ client: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/crm/clients/:id', auth, async (req, res) => {
  if (!supabase) return res.status(503).json({ error: 'Supabase required' });
  try {
    const { error } = await supabase.from('clients').update({ ...req.body, updated_at: new Date().toISOString() }).eq('id', req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/crm/email — JARVIS schrijft email aan klant
app.post('/api/crm/email', auth, async (req, res) => {
  const { clientId, subject, context, tone = 'professional' } = req.body;
  if (!anthropic || !supabase) return res.status(503).json({ error: 'Anthropic and Supabase required' });
  try {
    const { data: client } = await supabase.from('clients').select('*').eq('id', clientId).single();
    if (!client) return res.status(404).json({ error: 'Client niet gevonden' });
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5', max_tokens: 1024,
      system: `Je schrijft professionele emails namens Doctor Jerro Z. Toon: ${tone}. Schrijf in het Nederlands.`,
      messages: [{ role: 'user', content: `Schrijf een email aan ${client.name} (${client.company || 'geen bedrijf'})
Onderwerp: ${subject}
Context: ${context || 'Geen extra context'}
Email adres: ${client.email}` }],
    });
    res.json({ email: msg.content[0].text, recipient: client.email, subject });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  INVOICING — Factuur generatie
// ═══════════════════════════════════════════════════════════════════════════

app.post('/api/invoicing/generate', auth, async (req, res) => {
  const { clientId, items, userId = 'default', dueDate, notes } = req.body;
  if (!items?.length) return res.status(400).json({ error: 'items required' });
  if (!anthropic) return res.status(503).json({ error: 'Anthropic required' });
  try {
    let client = null;
    if (clientId && supabase) {
      const { data } = await supabase.from('clients').select('*').eq('id', clientId).single();
      client = data;
    }
    const subtotal = items.reduce((s, item) => s + (item.quantity * item.price), 0);
    const vat = subtotal * 0.21;
    const total = subtotal + vat;
    const invoiceNumber = `INV-${Date.now().toString().slice(-8)}`;
    // Generate professional HTML invoice
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5', max_tokens: 4000,
      system: 'Genereer een professionele HTML factuur. Strak, modern design. Zwart/wit met accent kleur. Geef alleen de HTML terug.',
      messages: [{ role: 'user', content: `Factuur voor Doctor Jerro Z
Factuurnummer: ${invoiceNumber}
Klant: ${client ? client.name + ' - ' + client.company : 'Klant'}
Email: ${client?.email || ''}
Datum: ${new Date().toLocaleDateString('nl-NL')}
Vervaldatum: ${dueDate || new Date(Date.now() + 30*86400000).toLocaleDateString('nl-NL')}
Items: ${JSON.stringify(items)}
Subtotaal: €${subtotal.toFixed(2)}
BTW (21%): €${vat.toFixed(2)}
Totaal: €${total.toFixed(2)}
Notities: ${notes || ''}` }],
    });
    const invoiceHtml = msg.content[0].text.replace(/```html?/g, '').replace(/```/g, '').trim();
    if (supabase) {
      await supabase.from('invoices').insert({
        user_id: userId, invoice_number: invoiceNumber, client_id: clientId,
        items, subtotal, vat, total, html: invoiceHtml, status: 'draft',
        due_date: dueDate, created_at: new Date().toISOString(),
      }).catch(() => {});
    }
    res.json({ invoice_number: invoiceNumber, html: invoiceHtml, subtotal, vat, total });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/invoicing/list', auth, async (req, res) => {
  const { userId = 'default' } = req.query;
  if (!supabase) return res.json({ invoices: [] });
  try {
    const { data, error } = await supabase.from('invoices').select('id,invoice_number,total,status,due_date,created_at').eq('user_id', userId).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ invoices: data });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  GITHUB — Repository management
// ═══════════════════════════════════════════════════════════════════════════

app.get('/api/github/repos', auth, async (req, res) => {
  if (!GITHUB_TOKEN) return res.json({ repos: [], message: 'GITHUB_TOKEN niet geconfigureerd' });
  try {
    const r = await fetch('https://api.github.com/user/repos?sort=updated&per_page=20', {
      headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github.v3+json' },
      signal: AbortSignal.timeout(8000),
    });
    const repos = await r.json();
    res.json({ repos: (repos || []).map(repo => ({ id: repo.id, name: repo.name, description: repo.description, url: repo.html_url, stars: repo.stargazers_count, language: repo.language, updated: repo.updated_at, private: repo.private })) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/github/commits', auth, async (req, res) => {
  const { repo } = req.query;
  if (!GITHUB_TOKEN || !repo) return res.status(400).json({ error: 'GITHUB_TOKEN and repo required' });
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}/commits?per_page=10`, {
      headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github.v3+json' },
    });
    const commits = await r.json();
    res.json({ commits: (commits || []).map(c => ({ sha: c.sha?.substring(0,7), message: c.commit?.message, author: c.commit?.author?.name, date: c.commit?.author?.date })) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
//  PWA — Progressive Web App (Mobile support)
// ═══════════════════════════════════════════════════════════════════════════

app.get('/api/pwa/manifest', (req, res) => {
  res.json({
    name: 'J.A.R.V.I.S. Command Center',
    short_name: 'JARVIS',
    description: 'Personal AI Command Center for Doctor Jerro Z',
    start_url: '/',
    display: 'standalone',
    background_color: '#000508',
    theme_color: '#00d4ff',
    orientation: 'portrait-primary',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
    categories: ['productivity', 'utilities'],
    shortcuts: [
      { name: 'Chat met JARVIS', url: '/chat', description: 'Open AI chat' },
      { name: 'Taken', url: '/taken', description: 'Bekijk taken' },
      { name: 'Agenda', url: '/agenda', description: 'Bekijk agenda' },
    ],
  });
});

// ═══════════════════════════════════════════════════════════════════════════
//  SECURITY — Threat detection & monitoring
// ═══════════════════════════════════════════════════════════════════════════

const securityLog = [];

app.get('/api/security/log', auth, (req, res) => {
  res.json({ events: securityLog.slice(-50), count: securityLog.length });
});

app.post('/api/security/scan', auth, async (req, res) => {
  const { url, code, type = 'code' } = req.body;
  if (!anthropic) return res.status(503).json({ error: 'Anthropic required' });
  try {
    const target = type === 'url' ? `URL: ${url}` : `Code:
${code?.substring(0, 3000)}`;
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-5', max_tokens: 1024,
      system: `Je bent een security expert voor Doctor Jerro Z. Analyseer op kwetsbaarheden.
Geef JSON: {"risk_level": "low|medium|high|critical", "issues": [{"type":"...","description":"...","line":0,"fix":"..."}], "summary":"...","score":0}`,
      messages: [{ role: 'user', content: `Security scan voor Doctor Jerro Z:
${target}` }],
    });
    const result = JSON.parse(msg.content[0].text.replace(/```json?/g, '').replace(/```/g, '').trim());
    securityLog.push({ type: 'scan', target: url || 'code', result: result.risk_level, timestamp: new Date().toISOString() });
    res.json(result);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Middleware: log suspicious requests
app.use((req, _res, next) => {
  const suspicious = ['/etc/passwd', '../', '<script', 'SELECT * FROM', 'DROP TABLE', 'UNION SELECT'];
  const reqStr = JSON.stringify({ path: req.path, query: req.query, body: req.body });
  if (suspicious.some(s => reqStr.toLowerCase().includes(s.toLowerCase()))) {
    securityLog.push({ type: 'threat', path: req.path, ip: req.ip, timestamp: new Date().toISOString() });
  }
  next();
});

// ═══════════════════════════════════════════════════════════════════════════
//  MONITORING — Uptime & performance
// ═══════════════════════════════════════════════════════════════════════════

const performanceMetrics = { requests: 0, errors: 0, avg_response_time: 0, start_time: Date.now() };

app.use((req, res, next) => {
  const start = Date.now();
  performanceMetrics.requests++;
  res.on('finish', () => {
    const duration = Date.now() - start;
    performanceMetrics.avg_response_time = Math.round((performanceMetrics.avg_response_time + duration) / 2);
    if (res.statusCode >= 500) performanceMetrics.errors++;
  });
  next();
});

app.get('/api/monitoring', auth, (req, res) => {
  const uptime = Math.floor((Date.now() - performanceMetrics.start_time) / 1000);
  res.json({
    uptime_seconds: uptime,
    uptime_human: `${Math.floor(uptime/3600)}h ${Math.floor((uptime%3600)/60)}m`,
    requests_total: performanceMetrics.requests,
    errors_total: performanceMetrics.errors,
    error_rate: performanceMetrics.requests ? ((performanceMetrics.errors / performanceMetrics.requests) * 100).toFixed(2) + '%' : '0%',
    avg_response_ms: performanceMetrics.avg_response_time,
    memory_mb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
    node_version: process.version,
    environment: NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// ═══════════════════════════════════════════════════════════════════════════
//  HELPERS
// ═══════════════════════════════════════════════════════════════════════════
const mem = { tasks: {}, events: {}, settings: {}, memories: {} }; // in-memory fallback

app.use((req, res) => res.status(404).json({ error: 'Not found', path: req.path }));
app.use((err, req, res, _) => { console.error(err); res.status(500).json({ error: err.message }); });

app.listen(PORT, '0.0.0.0', () => console.log(`
╔══════════════════════════════════════════════════╗
║   🤖  J.A.R.V.I.S.  Command Center  v2.0       ║
╠══════════════════════════════════════════════════╣
║  Port:      ${PORT}                                 
║  Anthropic: ${anthropic ? '✓ Connected' : '✗ Not configured'}                     
║  Supabase:  ${supabase ? '✓ Connected' : '✗ Not configured'}                     
║  n8n:       ${N8N_URL ? '✓ Configured' : '✗ Not configured'}                     
║  Google:    ${GOOGLE_CLIENT_ID ? '✓ Configured' : '✗ Not configured'}                     
║  ElevenLabs:${ELEVENLABS_KEY ? '✓ Configured' : '✗ Not configured'}                     
║  Telegram:  ${TELEGRAM_BOT_TOKEN ? '✓ Configured' : '✗ Not configured'}                     
║  News API:  ${NEWS_API_KEY ? '✓ Configured' : '✗ Not configured'}                     
║  Finance:   ${COINGECKO_API_KEY || ALPHA_VANTAGE_KEY ? '✓ Configured' : '✗ Not configured'}                     
║  Smart Home:${HOME_ASSISTANT_URL ? '✓ Configured' : '✗ Not configured'}                     
║  GitHub:    ${GITHUB_TOKEN ? '✓ Configured' : '✗ Not configured'}                     
╚══════════════════════════════════════════════════╝
`));

export default app;
