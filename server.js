// ═══════════════════════════════════════════════════════════════════════════
//  J.A.R.V.I.S. — Just A Rather Very Intelligent System
//  Backend API v2.0  |  Node.js + Express + Supabase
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
  status: 'operational', version: '2.1', name: 'J.A.R.V.I.S.',
  timestamp: new Date().toISOString(),
  services: {
    anthropic: !!anthropic,
    supabase: !!supabase,
    n8n: !!N8N_URL,
    google_calendar: !!(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET),
    elevenlabs: !!ELEVENLABS_KEY,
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

    const code = msg.content[0].text.replace(/```[\w]*\n?/g, '').replace(/```\n?/g, '').trim();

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
    const improved = msg.content[0].text.replace(/```[\w]*\n?/g, '').replace(/```\n?/g, '').trim();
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
//  HELPERS
// ═══════════════════════════════════════════════════════════════════════════
const mem = { tasks: {}, events: {}, settings: {} }; // in-memory fallback

app.use((req, res) => res.status(404).json({ error: 'Not found', path: req.path }));
app.use((err, req, res, _) => { console.error(err); res.status(500).json({ error: err.message }); });

app.listen(PORT, () => console.log(`
╔══════════════════════════════════════════════════╗
║   🤖  J.A.R.V.I.S.  Command Center  v2.0       ║
╠══════════════════════════════════════════════════╣
║  Port:      ${PORT}                                 
║  Anthropic: ${anthropic ? '✓ Connected' : '✗ Not configured'}                     
║  Supabase:  ${supabase ? '✓ Connected' : '✗ Not configured'}                     
║  n8n:       ${N8N_URL ? '✓ Configured' : '✗ Not configured'}                     
║  Google:    ${GOOGLE_CLIENT_ID ? '✓ Configured' : '✗ Not configured'}                     
║  ElevenLabs:${ELEVENLABS_KEY ? '✓ Configured' : '✗ Not configured'}                     
╚══════════════════════════════════════════════════╝
`));

export default app;
