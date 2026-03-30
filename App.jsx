// ═══════════════════════════════════════════════════════════════════════════
//  J.A.R.V.I.S. — Command Center Frontend
//  Voor Lovable.dev — plak dit als src/App.jsx
//
//  SETUP in Lovable → Project Settings → Environment Variables:
//    VITE_BACKEND_URL    = https://jouw-server.com
//    VITE_API_KEY        = waarde van JARVIS_API_SECRET
//    VITE_GOOGLE_CLIENT  = jouw Google OAuth Client ID
// ═══════════════════════════════════════════════════════════════════════════

import { useState, useEffect, useRef, useCallback } from "react";

const BACKEND = import.meta.env.VITE_BACKEND_URL || "";
const API_KEY = import.meta.env.VITE_API_KEY || "";
const GOOGLE_CLIENT = import.meta.env.VITE_GOOGLE_CLIENT || "";

// ── API helper ───────────────────────────────────────────────────────────
async function api(path, method = "GET", body = null) {
  if (!BACKEND) throw new Error("VITE_BACKEND_URL niet ingesteld in Lovable env vars");
  const h = { "Content-Type": "application/json" };
  if (API_KEY) h["Authorization"] = `Bearer ${API_KEY}`;
  const r = await fetch(`${BACKEND}${path}`, { method, headers: h, body: body ? JSON.stringify(body) : null });
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.error || `HTTP ${r.status}`); }
  return r.json();
}

// ── JARVIS SYSTEM PROMPT ─────────────────────────────────────────────────
const SYSTEM = (ctx) => `Je bent J.A.R.V.I.S., een geavanceerde AI command center. Je helpt met code, workflows, agenda en taken. Spreek Nederlands. Wees slim en subtiel sarcastisch.\n\nContext: ${JSON.stringify(ctx)}`;

// ══════════════════════════════════════════════════════════════════════════
//  ROOT APP
// ══════════════════════════════════════════════════════════════════════════
export default function App() {
  const [view, setView]             = useState("chat");
  const [backendOk, setBackendOk]   = useState(null);
  const [gcalToken, setGcalToken]   = useState(() => localStorage.getItem("j_gcal") || "");
  const [username, setUsername]     = useState(() => localStorage.getItem("j_user") || "meneer");
  const [tasks, setTasks]           = useState([]);
  const [events, setEvents]         = useState([]);
  const [workflows, setWorkflows]   = useState([]);
  const [codeItems, setCodeItems]   = useState([]);
  const [toast, setToast]           = useState(null);
  const [sideOpen, setSideOpen]     = useState(true);

  const showToast = useCallback((msg, type = "info") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  // ── Init ──────────────────────────────────────────────────────────────
  useEffect(() => {
    checkBackend();
    loadTasks();
    loadEvents();
    loadWorkflows();
    loadCodeItems();
  }, []);

  async function checkBackend() {
    try { await api("/api/health"); setBackendOk(true); }
    catch { setBackendOk(false); }
  }

  async function loadTasks() {
    try { const d = await api("/api/tasks"); setTasks(d.tasks || []); } catch {}
  }
  async function loadEvents() {
    try { const d = await api("/api/events"); setEvents(d.events || []); } catch {}
  }
  async function loadWorkflows() {
    try { const d = await api("/api/workflows"); setWorkflows(d.workflows || []); } catch {}
  }
  async function loadCodeItems() {
    try { const d = await api("/api/code/list"); setCodeItems(d.items || []); } catch {}
  }

  // ── Google OAuth ──────────────────────────────────────────────────────
  function startGoogleAuth() {
    if (!GOOGLE_CLIENT) { showToast("VITE_GOOGLE_CLIENT niet ingesteld", "error"); return; }
    const redirect = `${window.location.origin}/auth/callback`;
    const scope = encodeURIComponent("https://www.googleapis.com/auth/calendar");
    const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${GOOGLE_CLIENT}&redirect_uri=${redirect}&response_type=token&scope=${scope}&prompt=consent`;
    window.open(url, "_blank", "width=500,height=600");
  }

  const navItems = [
    { id: "chat",      icon: "💬", label: "Chat" },
    { id: "code",      icon: "⚡", label: "Code & Sites" },
    { id: "workflows", icon: "🔗", label: "Workflows" },
    { id: "agenda",    icon: "📅", label: "Agenda" },
    { id: "taken",     icon: "✅", label: "Taken" },
    { id: "settings",  icon: "⚙",  label: "Instellingen" },
  ];

  return (
    <div style={S.root}>
      <style>{CSS}</style>

      {/* Toast */}
      {toast && (
        <div style={{ ...S.toast, background: toast.type === "error" ? "#ff3a3a22" : toast.type === "success" ? "#00ff8822" : "#00d4ff22", borderColor: toast.type === "error" ? "#ff3a3a" : toast.type === "success" ? "#00ff88" : "#00d4ff" }}>
          {toast.msg}
        </div>
      )}

      {/* Sidebar */}
      <aside style={{ ...S.sidebar, width: sideOpen ? 220 : 60 }}>
        <div style={S.sideHeader} onClick={() => setSideOpen(o => !o)}>
          <span style={S.logo}>J<span style={{ color: "#ffd700" }}>.</span>A<span style={{ color: "#ffd700" }}>.</span>R<span style={{ color: "#ffd700" }}>.</span>V<span style={{ color: "#ffd700" }}>.</span>I<span style={{ color: "#ffd700" }}>.</span>S<span style={{ color: "#ffd700" }}>.</span></span>
          {sideOpen && <span style={{ fontSize: "0.55rem", color: "rgba(0,212,255,0.4)", letterSpacing: 2 }}>v2.0</span>}
        </div>

        <div style={S.sideStatus}>
          <div style={{ ...S.statusDot, background: backendOk === true ? "#00ff88" : backendOk === false ? "#ff3a3a" : "#ffa500" }} />
          {sideOpen && <span style={{ fontSize: "0.6rem", color: "rgba(0,212,255,0.5)" }}>
            {backendOk === true ? "SERVER OK" : backendOk === false ? "GEEN SERVER" : "CONTROLEREN..."}
          </span>}
        </div>

        <nav style={S.nav}>
          {navItems.map(n => (
            <button key={n.id} style={{ ...S.navBtn, ...(view === n.id ? S.navBtnActive : {}) }} onClick={() => setView(n.id)}>
              <span style={{ fontSize: "1.1rem" }}>{n.icon}</span>
              {sideOpen && <span style={{ fontSize: "0.72rem", letterSpacing: 1 }}>{n.label}</span>}
            </button>
          ))}
        </nav>

        {sideOpen && (
          <div style={S.sideFooter}>
            <div style={{ fontSize: "0.58rem", color: "rgba(0,212,255,0.3)", marginBottom: 4 }}>INGELOGD ALS</div>
            <div style={{ fontSize: "0.72rem" }}>{username}</div>
            <div style={{ fontSize: "0.55rem", color: gcalToken ? "#00ff88" : "rgba(0,212,255,0.3)", marginTop: 4 }}>
              {gcalToken ? "📅 Google verbonden" : "📅 Google niet verbonden"}
            </div>
          </div>
        )}
      </aside>

      {/* Main content */}
      <main style={S.main}>
        {view === "chat"      && <ChatView tasks={tasks} events={events} workflows={workflows} username={username} showToast={showToast} onReloadTasks={loadTasks} onReloadEvents={loadEvents} />}
        {view === "code"      && <CodeView codeItems={codeItems} showToast={showToast} onReload={loadCodeItems} />}
        {view === "workflows" && <WorkflowsView workflows={workflows} showToast={showToast} onReload={loadWorkflows} />}
        {view === "agenda"    && <AgendaView events={events} gcalToken={gcalToken} showToast={showToast} onReload={loadEvents} onStartAuth={startGoogleAuth} />}
        {view === "taken"     && <TakenView tasks={tasks} showToast={showToast} onReload={loadTasks} />}
        {view === "settings"  && <SettingsView username={username} setUsername={v => { setUsername(v); localStorage.setItem("j_user", v); }} gcalToken={gcalToken} setGcalToken={v => { setGcalToken(v); localStorage.setItem("j_gcal", v); }} backendOk={backendOk} onCheckBackend={checkBackend} showToast={showToast} />}
      </main>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
//  CHAT VIEW — JARVIS AI Interface
// ══════════════════════════════════════════════════════════════════════════
function ChatView({ tasks, events, workflows, username, showToast, onReloadTasks, onReloadEvents }) {
  const [messages, setMessages] = useState([
    { role: "jarvis", text: `Goedendag, ${username}. J.A.R.V.I.S. Command Center operationeel. Ik help u met code, workflows, agenda en taken — allemaal vanuit dit platform. Wat kan ik voor u doen?`, id: 0 }
  ]);
  const [input, setInput]     = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [orbState, setOrbState] = useState("ready");
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const hints = [
    "Maak een landing page voor mijn bedrijf",
    "Maak een n8n workflow die dagelijks een rapport stuurt",
    "Wat staat er vandaag op mijn agenda?",
    "Maak een React component voor een login form",
    "Analyseer mijn open taken en geef prioriteiten",
    "Genereer een n8n workflow voor Slack notificaties",
  ];

  async function send(textOverride) {
    const text = (textOverride || input).trim();
    if (!text || loading) return;
    setInput("");
    setMessages(m => [...m, { role: "user", text, id: Date.now() }]);
    setLoading(true);
    setOrbState("thinking");

    // Context voor JARVIS
    const ctx = {
      username,
      openTasks: tasks.filter(t => !t.done).slice(0, 10).map(t => t.text),
      todayEvents: events.filter(e => e.date === new Date().toISOString().substring(0, 10)).map(e => `${e.start_time} ${e.title}`),
      workflowCount: workflows.length,
    };

    const newHistory = [...history, { role: "user", content: text }];

    try {
      const data = await api("/api/chat", "POST", { messages: newHistory, context: ctx });
      const reply = data.reply;
      setHistory([...newHistory, { role: "assistant", content: reply }]);
      setMessages(m => [...m, { role: "jarvis", text: reply, id: Date.now() + 1 }]);
      setOrbState("speaking");
      setTimeout(() => setOrbState("ready"), 2000);

      // Auto-process acties
      await processActions(reply, showToast, onReloadTasks, onReloadEvents);
    } catch (err) {
      setMessages(m => [...m, { role: "jarvis", text: `⚠ ${err.message}`, id: Date.now() + 1 }]);
      setOrbState("ready");
    }
    setLoading(false);
  }

  return (
    <div style={S.viewGrid}>
      {/* Left: orb + chat */}
      <div style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
        {/* Orb header */}
        <div style={S.orbHeader}>
          <Orb state={orbState} />
          <div style={{ marginLeft: 16 }}>
            <div style={{ fontFamily: "monospace", fontSize: "0.6rem", letterSpacing: 3, color: "rgba(0,212,255,0.5)" }}>
              {orbState === "thinking" ? "VERWERKEN..." : orbState === "speaking" ? "ANTWOORDEN" : "STAND-BY"}
            </div>
            <div style={{ fontSize: "0.72rem", marginTop: 2, color: "rgba(0,212,255,0.7)" }}>
              {tasks.filter(t => !t.done).length} taken open · {events.filter(e => e.date >= new Date().toISOString().substring(0,10)).length} afspraken
            </div>
          </div>
        </div>

        {/* Messages */}
        <div style={S.chatArea}>
          {messages.map(m => <ChatMsg key={m.id} role={m.role} text={m.text} />)}
          {loading && (
            <div style={{ display: "flex", gap: 8, padding: "8px 0" }}>
              <div style={S.typing}><span /><span /><span /></div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input */}
        <div style={S.inputZone}>
          <div style={S.hintRow}>
            {hints.slice(0, 4).map(h => (
              <button key={h} style={S.hintBtn} onClick={() => send(h)}>{h.substring(0, 35)}...</button>
            ))}
          </div>
          <div style={S.inputRow}>
            <input style={S.input} value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && !e.shiftKey && send()}
              placeholder="Vraag JARVIS om een website te bouwen, workflow te maken, agenda te bekijken..." />
            <button style={S.sendBtn} onClick={() => send()} disabled={loading}>VERZEND ↵</button>
          </div>
        </div>
      </div>

      {/* Right: quick panel */}
      <div style={S.chatRight}>
        <PanelBlock title="OPEN TAKEN">
          {tasks.filter(t => !t.done).slice(0, 6).map(t => (
            <div key={t.id} style={S.miniItem}>
              <span style={{ ...S.priorityDot, background: t.priority === "high" ? "#ff3a3a" : t.priority === "medium" ? "#ffa500" : "#00ff88" }} />
              <span style={{ fontSize: "0.68rem", flex: 1 }}>{t.text}</span>
            </div>
          ))}
          {tasks.filter(t => !t.done).length === 0 && <div style={S.empty}>Geen open taken</div>}
        </PanelBlock>

        <PanelBlock title="AGENDA VANDAAG">
          {events.filter(e => e.date === new Date().toISOString().substring(0, 10)).slice(0, 5).map(e => (
            <div key={e.id} style={S.miniItem}>
              <span style={{ fontSize: "0.6rem", color: "#ffd700", fontFamily: "monospace", minWidth: 40 }}>{e.start_time}</span>
              <span style={{ fontSize: "0.68rem" }}>{e.title}</span>
            </div>
          ))}
          {events.filter(e => e.date === new Date().toISOString().substring(0, 10)).length === 0 && <div style={S.empty}>Geen afspraken vandaag</div>}
        </PanelBlock>

        <PanelBlock title="WORKFLOWS">
          {workflows.slice(0, 5).map(w => (
            <div key={w.id} style={S.miniItem}>
              <span style={{ ...S.priorityDot, background: w.active ? "#00ff88" : "#ff3a3a" }} />
              <span style={{ fontSize: "0.68rem" }}>{w.name}</span>
            </div>
          ))}
          {workflows.length === 0 && <div style={S.empty}>Geen workflows</div>}
        </PanelBlock>
      </div>
    </div>
  );
}

function ChatMsg({ role, text }) {
  const isJ = role === "jarvis";
  // Markeer code blokken
  const parts = text.split(/(```[\s\S]*?```)/g);
  return (
    <div style={{ ...S.msgRow, justifyContent: isJ ? "flex-start" : "flex-end", marginBottom: 8 }}>
      {isJ && <div style={S.msgAvatar}>J</div>}
      <div style={{ ...S.bubble, ...(isJ ? S.bubbleJ : S.bubbleU), maxWidth: "75%" }}>
        <div style={S.msgLabel}>{isJ ? "J.A.R.V.I.S." : "U"}</div>
        {parts.map((p, i) =>
          p.startsWith("```") ? (
            <pre key={i} style={S.codeBlock}>
              <code>{p.replace(/```[\w]*\n?/g, "").replace(/```/g, "")}</code>
            </pre>
          ) : (
            <div key={i} style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{p}</div>
          )
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
//  CODE VIEW — Website & Script Generator
// ══════════════════════════════════════════════════════════════════════════
function CodeView({ codeItems, showToast, onReload }) {
  const [mode, setMode]           = useState("list"); // list | create | view
  const [form, setForm]           = useState({ type: "website", name: "", description: "", tech: "html", requirements: "" });
  const [generating, setGenerating] = useState(false);
  const [currentCode, setCurrentCode] = useState(null);
  const [improve, setImprove]     = useState("");
  const [improving, setImproving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  async function generate() {
    if (!form.name || !form.description) { showToast("Vul naam en beschrijving in", "error"); return; }
    setGenerating(true);
    try {
      const data = await api("/api/code/generate", "POST", {
        ...form,
        requirements: form.requirements.split(",").map(s => s.trim()).filter(Boolean),
      });
      setCurrentCode(data);
      setMode("view");
      showToast("✓ Code gegenereerd!", "success");
      onReload();
    } catch (err) { showToast(err.message, "error"); }
    setGenerating(false);
  }

  async function improveCode() {
    if (!improve || !currentCode) return;
    setImproving(true);
    try {
      const data = await api("/api/code/improve", "POST", { code: currentCode.code, instruction: improve, type: currentCode.type });
      setCurrentCode(c => ({ ...c, code: data.code }));
      setImprove("");
      showToast("✓ Code verbeterd!", "success");
    } catch (err) { showToast(err.message, "error"); }
    setImproving(false);
  }

  async function loadItem(item) {
    try {
      const data = await api(`/api/code/${item.id}`);
      setCurrentCode(data);
      setMode("view");
    } catch (err) { showToast(err.message, "error"); }
  }

  function download() {
    if (!currentCode) return;
    const ext = currentCode.tech === "html" ? "html" : currentCode.tech === "react" ? "jsx" : "js";
    const blob = new Blob([currentCode.code], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${currentCode.name}.${ext}`; a.click();
  }

  const typeOptions = [
    { value: "website", label: "🌐 Website" },
    { value: "component", label: "⚛ React Component" },
    { value: "script", label: "📜 Script" },
    { value: "workflow_code", label: "🔗 n8n Workflow JSON" },
  ];
  const techOptions = {
    website: ["html", "react", "vue"],
    component: ["react"],
    script: ["node", "python", "bash"],
    workflow_code: ["json"],
  };

  return (
    <div style={S.viewFull}>
      {/* Toolbar */}
      <div style={S.toolbar}>
        <div style={S.viewTitle}>⚡ CODE & WEBSITES</div>
        <div style={{ display: "flex", gap: 8 }}>
          {mode !== "list" && <Btn onClick={() => setMode("list")}>← TERUG</Btn>}
          {mode === "list" && <Btn primary onClick={() => setMode("create")}>+ NIEUW GENEREREN</Btn>}
          {mode === "view" && (
            <>
              <Btn onClick={download}>⬇ DOWNLOAD</Btn>
              <Btn onClick={() => setPreviewMode(p => !p)}>{previewMode ? "📄 CODE" : "👁 PREVIEW"}</Btn>
            </>
          )}
        </div>
      </div>

      {/* LIST */}
      {mode === "list" && (
        <div style={S.scrollArea}>
          {codeItems.length === 0 && (
            <div style={S.emptyState}>
              <div style={{ fontSize: "3rem", marginBottom: 12 }}>⚡</div>
              <div>Nog geen code gegenereerd</div>
              <div style={{ fontSize: "0.72rem", color: "rgba(0,212,255,0.4)", marginTop: 4 }}>
                Klik op "+ NIEUW GENEREREN" om te beginnen
              </div>
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 12, padding: 16 }}>
            {codeItems.map(item => (
              <div key={item.id} style={S.card} onClick={() => loadItem(item)} className="card-hover">
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={S.tag}>{item.type}</span>
                  <span style={{ ...S.tag, background: "rgba(255,215,0,0.1)", color: "#ffd700", borderColor: "rgba(255,215,0,0.3)" }}>{item.tech}</span>
                </div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{item.name}</div>
                <div style={{ fontSize: "0.7rem", color: "rgba(0,212,255,0.5)" }}>{item.description?.substring(0, 80)}</div>
                <div style={{ fontSize: "0.58rem", color: "rgba(0,212,255,0.3)", marginTop: 8 }}>
                  {new Date(item.created_at).toLocaleDateString("nl-NL")}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CREATE FORM */}
      {mode === "create" && (
        <div style={{ ...S.scrollArea, padding: 24 }}>
          <div style={{ maxWidth: 640, margin: "0 auto" }}>
            <FormSection title="WAT WIL JE MAKEN?">
              <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
                {typeOptions.map(o => (
                  <button key={o.value}
                    style={{ ...S.typeBtn, ...(form.type === o.value ? S.typeBtnActive : {}) }}
                    onClick={() => setForm(f => ({ ...f, type: o.value, tech: techOptions[o.value][0] }))}>
                    {o.label}
                  </button>
                ))}
              </div>

              <Label>Naam</Label>
              <Input value={form.name} onChange={v => setForm(f => ({ ...f, name: v }))} placeholder="bijv. Portfolio website, Login component..." />

              <Label>Beschrijving</Label>
              <Textarea value={form.description} onChange={v => setForm(f => ({ ...f, description: v }))}
                placeholder="Beschrijf wat het moet doen, welk design, welke functies..." rows={4} />

              <Label>Technologie</Label>
              <Select value={form.tech} onChange={v => setForm(f => ({ ...f, tech: v }))}>
                {(techOptions[form.type] || ["html"]).map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
              </Select>

              <Label>Requirements (komma-gescheiden, optioneel)</Label>
              <Input value={form.requirements} onChange={v => setForm(f => ({ ...f, requirements: v }))}
                placeholder="bijv. dark mode, animations, responsive, contact form" />

              <button style={{ ...S.primaryBtn, marginTop: 16, width: "100%" }} onClick={generate} disabled={generating}>
                {generating ? "⟳ GENEREREN... (kan 30s duren)" : "⚡ GENEREER MET CLAUDE"}
              </button>
            </FormSection>
          </div>
        </div>
      )}

      {/* VIEW / EDIT CODE */}
      {mode === "view" && currentCode && (
        <div style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
          <div style={{ padding: "8px 16px", borderBottom: "1px solid rgba(0,212,255,0.15)", background: "rgba(0,5,20,0.5)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <span style={S.tag}>{currentCode.type}</span>
              <span style={{ marginLeft: 8, fontWeight: 600 }}>{currentCode.name}</span>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input style={{ ...S.input, width: 300, fontSize: "0.72rem" }} value={improve}
                onChange={e => setImprove(e.target.value)} placeholder="Verbeter instructie... bijv. 'voeg dark mode toe'" />
              <button style={S.sendBtn} onClick={improveCode} disabled={improving}>
                {improving ? "⟳" : "VERBETER"}
              </button>
            </div>
          </div>

          <div style={{ flex: 1, overflow: "hidden", position: "relative" }}>
            {previewMode && currentCode.tech === "html" ? (
              <iframe
                srcDoc={currentCode.code}
                style={{ width: "100%", height: "100%", border: "none", background: "#fff" }}
                title="preview"
                sandbox="allow-scripts"
              />
            ) : (
              <pre style={{ margin: 0, padding: 20, height: "100%", overflow: "auto", fontSize: "0.78rem", lineHeight: 1.6, color: "#e0f0ff", background: "transparent" }}>
                <code>{currentCode.code}</code>
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
//  WORKFLOWS VIEW
// ══════════════════════════════════════════════════════════════════════════
function WorkflowsView({ workflows, showToast, onReload }) {
  const [mode, setMode]           = useState("list");
  const [form, setForm]           = useState({ name: "", description: "", trigger: "webhook", requirements: "" });
  const [generating, setGenerating] = useState(false);
  const [generatedJson, setGeneratedJson] = useState("");
  const [deploying, setDeploying] = useState(false);
  const [triggerPath, setTriggerPath] = useState("/webhook/jarvis");
  const [triggering, setTriggering] = useState(false);

  async function generateWorkflow() {
    if (!form.description) { showToast("Beschrijf de workflow", "error"); return; }
    setGenerating(true);
    try {
      const data = await api("/api/code/generate", "POST", {
        type: "workflow_code", name: form.name || "Nieuwe Workflow",
        description: form.description, tech: "json",
        requirements: form.requirements.split(",").map(s => s.trim()).filter(Boolean),
      });
      setGeneratedJson(data.code);
      showToast("✓ Workflow JSON gegenereerd!", "success");
    } catch (err) { showToast(err.message, "error"); }
    setGenerating(false);
  }

  async function deployWorkflow() {
    if (!generatedJson) { showToast("Genereer eerst een workflow", "error"); return; }
    setDeploying(true);
    try {
      await api("/api/workflows/create", "POST", { workflowJson: JSON.parse(generatedJson) });
      showToast("✓ Workflow gedeployed naar n8n!", "success");
      setMode("list");
      onReload();
    } catch (err) { showToast("Deploy mislukt: " + err.message, "error"); }
    setDeploying(false);
  }

  async function triggerWorkflow(path) {
    setTriggering(true);
    try {
      await api("/api/workflows/trigger", "POST", { webhookPath: path || triggerPath });
      showToast("✓ Workflow getriggerd!", "success");
    } catch (err) { showToast(err.message, "error"); }
    setTriggering(false);
  }

  const triggerTypes = ["webhook", "schedule", "email", "slack", "google_calendar", "manual"];

  return (
    <div style={S.viewFull}>
      <div style={S.toolbar}>
        <div style={S.viewTitle}>🔗 N8N WORKFLOWS</div>
        <div style={{ display: "flex", gap: 8 }}>
          {mode !== "list" && <Btn onClick={() => setMode("list")}>← TERUG</Btn>}
          {mode === "list" && <Btn onClick={onReload}>↻ SYNC</Btn>}
          {mode === "list" && <Btn primary onClick={() => setMode("create")}>+ NIEUW MAKEN</Btn>}
        </div>
      </div>

      {mode === "list" && (
        <div style={S.scrollArea}>
          {/* Trigger panel */}
          <div style={{ ...S.card, margin: 16, marginBottom: 0 }}>
            <div style={S.panelTitle}>SNELLE TRIGGER</div>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <input style={{ ...S.input, flex: 1 }} value={triggerPath} onChange={e => setTriggerPath(e.target.value)} placeholder="/webhook/jarvis" />
              <Btn onClick={() => triggerWorkflow()} primary>{triggering ? "⟳" : "▶ TRIGGER"}</Btn>
            </div>
          </div>

          {workflows.length === 0 && (
            <div style={S.emptyState}>
              <div style={{ fontSize: "3rem" }}>🔗</div>
              <div>Geen n8n workflows gevonden</div>
              <div style={{ fontSize: "0.72rem", color: "rgba(0,212,255,0.4)", marginTop: 4 }}>Controleer N8N_URL in je .env of maak een nieuwe</div>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 12, padding: 16 }}>
            {workflows.map(w => (
              <div key={w.id} style={S.card}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={{ ...S.tag, background: w.active ? "rgba(0,255,136,0.1)" : "rgba(255,58,58,0.1)", color: w.active ? "#00ff88" : "#ff3a3a", borderColor: w.active ? "rgba(0,255,136,0.3)" : "rgba(255,58,58,0.3)" }}>
                    {w.active ? "● ACTIEF" : "○ INACTIEF"}
                  </span>
                </div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{w.name}</div>
                <div style={{ fontSize: "0.65rem", color: "rgba(0,212,255,0.4)", marginBottom: 8 }}>ID: {w.id}</div>
                <div style={{ display: "flex", gap: 6 }}>
                  <Btn onClick={() => triggerWorkflow(`/webhook/${w.id}`)}>▶ RUN</Btn>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === "create" && (
        <div style={{ ...S.scrollArea, padding: 24 }}>
          <div style={{ maxWidth: 640, margin: "0 auto" }}>
            <FormSection title="WORKFLOW GENERATOR">
              <Label>Workflow naam</Label>
              <Input value={form.name} onChange={v => setForm(f => ({ ...f, name: v }))} placeholder="bijv. Dagelijkse briefing, Slack notificaties..." />

              <Label>Beschrijving — wat moet de workflow doen?</Label>
              <Textarea value={form.description} onChange={v => setForm(f => ({ ...f, description: v }))}
                placeholder="bijv. Elke ochtend om 8:00 een samenvatting van mijn agenda sturen naar Slack" rows={4} />

              <Label>Trigger type</Label>
              <Select value={form.trigger} onChange={v => setForm(f => ({ ...f, trigger: v }))}>
                {triggerTypes.map(t => <option key={t} value={t}>{t}</option>)}
              </Select>

              <Label>Integraties nodig (komma-gescheiden)</Label>
              <Input value={form.requirements} onChange={v => setForm(f => ({ ...f, requirements: v }))}
                placeholder="bijv. slack, gmail, google calendar, http" />

              <button style={{ ...S.primaryBtn, marginTop: 16, width: "100%" }} onClick={generateWorkflow} disabled={generating}>
                {generating ? "⟳ GENEREREN..." : "⚡ GENEREER WORKFLOW JSON"}
              </button>
            </FormSection>

            {generatedJson && (
              <FormSection title="GEGENEREERDE WORKFLOW JSON">
                <pre style={{ ...S.codeBlock, maxHeight: 300, overflow: "auto" }}>
                  <code>{generatedJson}</code>
                </pre>
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button style={{ ...S.primaryBtn, flex: 1 }} onClick={deployWorkflow} disabled={deploying}>
                    {deploying ? "⟳ DEPLOYEN..." : "🚀 DEPLOY NAAR N8N"}
                  </button>
                </div>
              </FormSection>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
//  AGENDA VIEW
// ══════════════════════════════════════════════════════════════════════════
function AgendaView({ events, gcalToken, showToast, onReload, onStartAuth }) {
  const [mode, setMode]       = useState("list");
  const [form, setForm]       = useState({ title: "", date: new Date().toISOString().substring(0,10), start: "09:00", end: "10:00", location: "", description: "", type: "work" });
  const [saving, setSaving]   = useState(false);
  const [syncingGcal, setSyncingGcal] = useState(false);
  const [gcalEvents, setGcalEvents] = useState([]);
  const [showGcal, setShowGcal] = useState(false);

  async function saveEvent() {
    if (!form.title) { showToast("Vul een titel in", "error"); return; }
    setSaving(true);
    try {
      await api("/api/events", "POST", form);
      showToast("✓ Afspraak opgeslagen!", "success");
      setMode("list");
      onReload();
    } catch (err) { showToast(err.message, "error"); }
    setSaving(false);
  }

  async function syncGoogleCalendar() {
    if (!gcalToken) { showToast("Verbind eerst Google Agenda", "error"); return; }
    setSyncingGcal(true);
    try {
      const data = await api(`/api/calendar/events?accessToken=${gcalToken}`);
      const mapped = (data.items || []).map(e => ({
        id: e.id, title: e.summary,
        date: (e.start.date || e.start.dateTime?.substring(0,10)),
        start: e.start.dateTime?.substring(11,16) || "00:00",
        end: e.end.dateTime?.substring(11,16) || "00:00",
        location: e.location || "",
      }));
      setGcalEvents(mapped);
      setShowGcal(true);
      showToast(`✓ ${mapped.length} Google events geladen`, "success");
    } catch (err) { showToast(err.message, "error"); }
    setSyncingGcal(false);
  }

  const grouped = {};
  const allEvents = [...events, ...(showGcal ? gcalEvents : [])];
  allEvents.forEach(e => { if (!grouped[e.date]) grouped[e.date] = []; grouped[e.date].push(e); });
  const sortedDates = Object.keys(grouped).sort();

  return (
    <div style={S.viewFull}>
      <div style={S.toolbar}>
        <div style={S.viewTitle}>📅 AGENDA</div>
        <div style={{ display: "flex", gap: 8 }}>
          {mode !== "list" && <Btn onClick={() => setMode("list")}>← TERUG</Btn>}
          {mode === "list" && (
            <>
              <Btn onClick={syncGoogleCalendar}>{syncingGcal ? "⟳" : "☁ GOOGLE SYNC"}</Btn>
              {!gcalToken && <Btn onClick={onStartAuth}>🔑 VERBIND GOOGLE</Btn>}
              <Btn primary onClick={() => setMode("add")}>+ AFSPRAAK</Btn>
            </>
          )}
        </div>
      </div>

      {mode === "list" && (
        <div style={S.scrollArea}>
          {sortedDates.length === 0 && (
            <div style={S.emptyState}>
              <div style={{ fontSize: "3rem" }}>📅</div>
              <div>Geen afspraken gevonden</div>
              {!gcalToken && <div style={{ fontSize: "0.72rem", color: "rgba(0,212,255,0.4)", marginTop: 4 }}>Verbind Google Agenda of voeg handmatig toe</div>}
            </div>
          )}
          <div style={{ padding: 16 }}>
            {sortedDates.map(date => (
              <div key={date} style={{ marginBottom: 20 }}>
                <div style={S.dateHeader}>
                  {new Date(date + "T00:00:00").toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" })}
                </div>
                {grouped[date].map(e => (
                  <div key={e.id} style={S.eventItem}>
                    <div style={{ ...S.eventBar, background: e.type === "important" ? "#ff3a3a" : e.type === "personal" ? "#ffa500" : "#00d4ff" }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ fontWeight: 600 }}>{e.title}</span>
                        <span style={{ fontSize: "0.65rem", color: "#ffd700", fontFamily: "monospace" }}>{e.start}–{e.end || e.end_time}</span>
                      </div>
                      {e.location && <div style={{ fontSize: "0.68rem", color: "rgba(0,212,255,0.5)", marginTop: 2 }}>📍 {e.location}</div>}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === "add" && (
        <div style={{ ...S.scrollArea, padding: 24 }}>
          <div style={{ maxWidth: 540, margin: "0 auto" }}>
            <FormSection title="AFSPRAAK TOEVOEGEN">
              <Label>Titel</Label>
              <Input value={form.title} onChange={v => setForm(f => ({ ...f, title: v }))} placeholder="Meeting, Deadline, Afspraak..." />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                <div><Label>Datum</Label><Input type="date" value={form.date} onChange={v => setForm(f => ({ ...f, date: v }))} /></div>
                <div><Label>Begin</Label><Input type="time" value={form.start} onChange={v => setForm(f => ({ ...f, start: v }))} /></div>
                <div><Label>Einde</Label><Input type="time" value={form.end} onChange={v => setForm(f => ({ ...f, end: v }))} /></div>
              </div>
              <Label>Locatie</Label>
              <Input value={form.location} onChange={v => setForm(f => ({ ...f, location: v }))} placeholder="Optioneel" />
              <Label>Type</Label>
              <Select value={form.type} onChange={v => setForm(f => ({ ...f, type: v }))}>
                {["work","personal","important","deadline"].map(t => <option key={t} value={t}>{t}</option>)}
              </Select>
              <Label>Beschrijving</Label>
              <Textarea value={form.description} onChange={v => setForm(f => ({ ...f, description: v }))} placeholder="Notities..." rows={3} />
              <button style={{ ...S.primaryBtn, width: "100%", marginTop: 16 }} onClick={saveEvent} disabled={saving}>
                {saving ? "⟳ OPSLAAN..." : "OPSLAAN"}
              </button>
            </FormSection>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
//  TAKEN VIEW
// ══════════════════════════════════════════════════════════════════════════
function TakenView({ tasks, showToast, onReload }) {
  const [form, setForm]     = useState({ text: "", priority: "medium", project: "" });
  const [filter, setFilter] = useState("open");
  const [adding, setAdding] = useState(false);

  async function addTask() {
    if (!form.text) return;
    setAdding(true);
    try {
      await api("/api/tasks", "POST", form);
      setForm(f => ({ ...f, text: "" }));
      showToast("✓ Taak toegevoegd!", "success");
      onReload();
    } catch (err) { showToast(err.message, "error"); }
    setAdding(false);
  }

  async function toggleTask(t) {
    try {
      await api(`/api/tasks/${t.id}`, "PUT", { done: !t.done });
      onReload();
    } catch (err) { showToast(err.message, "error"); }
  }

  async function deleteTask(id) {
    try {
      await api(`/api/tasks/${id}`, "DELETE");
      showToast("Taak verwijderd", "info");
      onReload();
    } catch (err) { showToast(err.message, "error"); }
  }

  const filtered = tasks.filter(t => filter === "all" ? true : filter === "open" ? !t.done : t.done);
  const pColors = { high: "#ff3a3a", medium: "#ffa500", low: "#00ff88" };

  return (
    <div style={S.viewFull}>
      <div style={S.toolbar}>
        <div style={S.viewTitle}>✅ TAKEN</div>
        <div style={{ display: "flex", gap: 6 }}>
          {["open","done","all"].map(f => (
            <button key={f} style={{ ...S.filterBtn, ...(filter === f ? S.filterBtnActive : {}) }} onClick={() => setFilter(f)}>
              {f.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: "12px 16px", borderBottom: "1px solid rgba(0,212,255,0.1)", display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input style={{ ...S.input, flex: 1, minWidth: 200 }} value={form.text}
          onChange={e => setForm(f => ({ ...f, text: e.target.value }))}
          onKeyDown={e => e.key === "Enter" && addTask()}
          placeholder="Nieuwe taak toevoegen..." />
        <select style={S.selectInline} value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}>
          <option value="high">⬆ Hoog</option>
          <option value="medium">→ Midden</option>
          <option value="low">⬇ Laag</option>
        </select>
        <input style={{ ...S.input, width: 140 }} value={form.project}
          onChange={e => setForm(f => ({ ...f, project: e.target.value }))} placeholder="Project..." />
        <Btn primary onClick={addTask}>{adding ? "⟳" : "+ TOEVOEGEN"}</Btn>
      </div>

      <div style={S.scrollArea}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 16px", fontSize: "0.65rem", color: "rgba(0,212,255,0.4)" }}>
          <span>{filtered.length} taken</span>
          <span>·</span>
          <span>{tasks.filter(t => !t.done).length} open</span>
          <span>·</span>
          <span>{tasks.filter(t => t.done).length} klaar</span>
        </div>
        {filtered.map(t => (
          <div key={t.id} style={{ ...S.taskRow, opacity: t.done ? 0.5 : 1 }}>
            <div style={{ ...S.taskCheckbox, borderColor: pColors[t.priority] || "#00d4ff" }}
              onClick={() => toggleTask(t)}>
              {t.done && <span style={{ color: "#00ff88", fontSize: "0.8rem" }}>✓</span>}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ textDecoration: t.done ? "line-through" : "none" }}>{t.text}</div>
              {t.project && <div style={{ fontSize: "0.62rem", color: "rgba(0,212,255,0.4)", marginTop: 2 }}>📁 {t.project}</div>}
            </div>
            <span style={{ ...S.tag, background: `${pColors[t.priority]}15`, color: pColors[t.priority], borderColor: `${pColors[t.priority]}40`, fontSize: "0.58rem" }}>
              {t.priority}
            </span>
            <button style={S.deleteBtn} onClick={() => deleteTask(t.id)}>✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
//  SETTINGS VIEW
// ══════════════════════════════════════════════════════════════════════════
function SettingsView({ username, setUsername, gcalToken, setGcalToken, backendOk, onCheckBackend, showToast }) {
  const [testing, setTesting] = useState(false);
  const [status, setStatus]   = useState(null);

  async function testAll() {
    setTesting(true);
    try {
      const data = await api("/api/status");
      setStatus(data);
      onCheckBackend();
    } catch (err) { showToast(err.message, "error"); }
    setTesting(false);
  }

  return (
    <div style={S.viewFull}>
      <div style={S.toolbar}>
        <div style={S.viewTitle}>⚙ INSTELLINGEN</div>
        <Btn onClick={testAll}>{testing ? "⟳ TESTEN..." : "🔍 TEST ALLE SYSTEMEN"}</Btn>
      </div>

      <div style={{ ...S.scrollArea, padding: 24 }}>
        <div style={{ maxWidth: 640, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>

          <FormSection title="👤 GEBRUIKER">
            <Label>Naam</Label>
            <Input value={username} onChange={setUsername} placeholder="Hoe spreekt JARVIS je aan?" />
          </FormSection>

          <FormSection title="🖥 SERVER STATUS">
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 0" }}>
              <div style={{ ...S.statusDot, width: 12, height: 12, background: backendOk ? "#00ff88" : "#ff3a3a" }} />
              <div>
                <div style={{ fontWeight: 600 }}>{backendOk ? "Server verbonden" : "Server niet bereikbaar"}</div>
                <div style={{ fontSize: "0.65rem", color: "rgba(0,212,255,0.5)", marginTop: 2 }}>
                  {BACKEND || "VITE_BACKEND_URL niet ingesteld"}
                </div>
              </div>
            </div>
            {status && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 8 }}>
                {Object.entries(status).map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "5px 10px", background: "rgba(0,212,255,0.04)", borderRadius: 3 }}>
                    <span style={{ fontSize: "0.68rem", textTransform: "uppercase", letterSpacing: 1 }}>{k}</span>
                    <span style={{ fontSize: "0.68rem", color: v === "ok" || v === true ? "#00ff88" : v === "error" ? "#ff3a3a" : "#ffa500" }}>
                      {String(v)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </FormSection>

          <FormSection title="📅 GOOGLE AGENDA">
            <div style={{ fontSize: "0.72rem", color: "rgba(0,212,255,0.6)", lineHeight: 1.8, marginBottom: 12 }}>
              <div>1. Stel in Lovable env vars in: <code style={{ color: "#ffd700" }}>VITE_GOOGLE_CLIENT</code></div>
              <div>2. Stel in backend .env in: <code style={{ color: "#ffd700" }}>GOOGLE_CLIENT_ID</code> en <code style={{ color: "#ffd700" }}>GOOGLE_CLIENT_SECRET</code></div>
              <div>3. Klik "Verbind Google Agenda" in de Agenda tab</div>
            </div>
            {gcalToken ? (
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ color: "#00ff88" }}>✓ Google Agenda verbonden</span>
                <Btn onClick={() => { setGcalToken(""); showToast("Google ontkoppeld"); }}>ONTKOPPELEN</Btn>
              </div>
            ) : (
              <div style={{ color: "rgba(0,212,255,0.4)", fontSize: "0.72rem" }}>Niet verbonden — ga naar Agenda tab</div>
            )}
            {gcalToken && (
              <div style={{ marginTop: 8 }}>
                <Label>Handmatig access token (voor testen)</Label>
                <Input value={gcalToken} onChange={setGcalToken} placeholder="ya29...." />
              </div>
            )}
          </FormSection>

          <FormSection title="⚙ LOVABLE ENV VARS OVERZICHT">
            <div style={{ fontFamily: "monospace", fontSize: "0.7rem", lineHeight: 2 }}>
              {[
                ["VITE_BACKEND_URL", BACKEND || "❌ Niet ingesteld", !!BACKEND],
                ["VITE_API_KEY", API_KEY ? "✓ Ingesteld" : "❌ Niet ingesteld", !!API_KEY],
                ["VITE_GOOGLE_CLIENT", GOOGLE_CLIENT ? "✓ Ingesteld" : "❌ Niet ingesteld", !!GOOGLE_CLIENT],
              ].map(([k, v, ok]) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "3px 0", borderBottom: "1px solid rgba(0,212,255,0.06)" }}>
                  <span style={{ color: "#ffd700" }}>{k}</span>
                  <span style={{ color: ok ? "#00ff88" : "#ff3a3a" }}>{v}</span>
                </div>
              ))}
            </div>
          </FormSection>

          <FormSection title="🔌 BACKEND .ENV CHECKLIST">
            <div style={{ fontSize: "0.7rem", color: "rgba(0,212,255,0.6)", lineHeight: 2 }}>
              {["JARVIS_API_SECRET","ANTHROPIC_API_KEY","SUPABASE_URL","SUPABASE_SERVICE_KEY","N8N_URL","N8N_API_KEY","GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET"].map(k => (
                <div key={k}>☐ <code style={{ color: "#ffd700" }}>{k}</code></div>
              ))}
            </div>
          </FormSection>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
//  ACTION PROCESSOR — verwerkt JARVIS acties uit chat replies
// ══════════════════════════════════════════════════════════════════════════
async function processActions(reply, showToast, onReloadTasks, onReloadEvents) {
  const calMatch = reply.match(/\[KALENDER_ACTIE:\s*({[\s\S]*?})\]/);
  if (calMatch) {
    try {
      const ev = JSON.parse(calMatch[1]);
      await api("/api/events", "POST", ev);
      showToast("✓ Afspraak toegevoegd via JARVIS!", "success");
      onReloadEvents();
    } catch {}
  }

  const taskMatch = reply.match(/\[TAAK_ACTIE:\s*({[\s\S]*?})\]/);
  if (taskMatch) {
    try {
      const action = JSON.parse(taskMatch[1]);
      if (action.type === "add") {
        await api("/api/tasks", "POST", { text: action.text, priority: action.priority || "medium" });
        showToast("✓ Taak toegevoegd via JARVIS!", "success");
        onReloadTasks();
      }
    } catch {}
  }
}

// ══════════════════════════════════════════════════════════════════════════
//  ORB COMPONENT
// ══════════════════════════════════════════════════════════════════════════
function Orb({ state }) {
  const c = state === "thinking" ? "#ffa500" : state === "speaking" ? "#00ff88" : "#00d4ff";
  return (
    <div style={{ width: 56, height: 56, borderRadius: "50%", position: "relative", flexShrink: 0 }}>
      {[0, 6, 12].map((inset, i) => (
        <div key={i} style={{ position: "absolute", inset, borderRadius: "50%", border: `1.5px solid ${c}`, opacity: 0.8 - i * 0.2, animation: `spin ${2 + i}s linear infinite ${i % 2 ? "reverse" : ""}` }} />
      ))}
      <div style={{ position: "absolute", inset: 14, borderRadius: "50%", background: `radial-gradient(circle, ${c} 0%, ${c}66 60%, transparent 100%)`, boxShadow: `0 0 20px ${c}66` }} />
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
//  UTILITY COMPONENTS
// ══════════════════════════════════════════════════════════════════════════
function PanelBlock({ title, children }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={S.panelTitle}>{title}</div>
      <div style={{ marginTop: 6 }}>{children}</div>
    </div>
  );
}
function FormSection({ title, children }) {
  return (
    <div style={{ border: "1px solid rgba(0,212,255,0.15)", borderRadius: 6, overflow: "hidden" }}>
      <div style={{ padding: "8px 14px", background: "rgba(0,212,255,0.05)", fontSize: "0.6rem", letterSpacing: 2, color: "#00d4ff", borderBottom: "1px solid rgba(0,212,255,0.1)" }}>{title}</div>
      <div style={{ padding: 14 }}>{children}</div>
    </div>
  );
}
function Label({ children }) { return <div style={{ fontSize: "0.62rem", letterSpacing: 1.5, color: "rgba(0,212,255,0.5)", textTransform: "uppercase", marginBottom: 4, marginTop: 10 }}>{children}</div>; }
function Input({ value, onChange, placeholder, type = "text" }) {
  return <input type={type} style={S.formInput} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} />;
}
function Textarea({ value, onChange, placeholder, rows = 3 }) {
  return <textarea style={{ ...S.formInput, height: `${rows * 24}px`, resize: "vertical" }} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} />;
}
function Select({ value, onChange, children }) {
  return <select style={S.formInput} value={value} onChange={e => onChange(e.target.value)}>{children}</select>;
}
function Btn({ children, onClick, primary, disabled }) {
  return <button style={{ ...S.btn, ...(primary ? S.btnPrimary : {}) }} onClick={onClick} disabled={disabled}>{children}</button>;
}

// ══════════════════════════════════════════════════════════════════════════
//  STYLES
// ══════════════════════════════════════════════════════════════════════════
const S = {
  root: { display: "flex", height: "100dvh", background: "#010d1a", color: "#00d4ff", fontFamily: "'Rajdhani','Segoe UI',sans-serif", overflow: "hidden" },
  sidebar: { display: "flex", flexDirection: "column", background: "rgba(0,3,12,0.95)", borderRight: "1px solid rgba(0,212,255,0.2)", transition: "width 0.2s", flexShrink: 0, overflow: "hidden" },
  sideHeader: { padding: "16px 12px", borderBottom: "1px solid rgba(0,212,255,0.15)", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 },
  logo: { fontFamily: "monospace", fontWeight: 900, fontSize: "1rem", letterSpacing: 4, whiteSpace: "nowrap" },
  sideStatus: { padding: "8px 12px", display: "flex", alignItems: "center", gap: 8, borderBottom: "1px solid rgba(0,212,255,0.1)" },
  statusDot: { width: 8, height: 8, borderRadius: "50%", flexShrink: 0 },
  nav: { flex: 1, padding: "8px 0", display: "flex", flexDirection: "column", gap: 2 },
  navBtn: { display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: "transparent", border: "none", color: "rgba(0,212,255,0.5)", cursor: "pointer", textAlign: "left", width: "100%", transition: "all 0.15s", whiteSpace: "nowrap", overflow: "hidden" },
  navBtnActive: { color: "#00d4ff", background: "rgba(0,212,255,0.08)", borderLeft: "3px solid #00d4ff" },
  sideFooter: { padding: 12, borderTop: "1px solid rgba(0,212,255,0.1)", fontSize: "0.72rem" },
  main: { flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" },
  toast: { position: "fixed", top: 16, right: 16, zIndex: 9999, padding: "10px 18px", borderRadius: 4, border: "1px solid", fontSize: "0.78rem", backdropFilter: "blur(8px)", maxWidth: 320 },

  // Chat
  viewGrid: { display: "flex", height: "100%", overflow: "hidden" },
  orbHeader: { display: "flex", alignItems: "center", padding: "12px 20px", borderBottom: "1px solid rgba(0,212,255,0.12)", flexShrink: 0, background: "rgba(0,5,20,0.6)" },
  chatArea: { flex: 1, overflowY: "auto", padding: "16px 20px", display: "flex", flexDirection: "column" },
  msgRow: { display: "flex", alignItems: "flex-start", gap: 8 },
  msgAvatar: { width: 28, height: 28, borderRadius: "50%", background: "rgba(0,212,255,0.15)", border: "1px solid rgba(0,212,255,0.3)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.65rem", fontFamily: "monospace", flexShrink: 0 },
  bubble: { padding: "10px 14px", borderRadius: 4, maxWidth: "75%", fontSize: "0.82rem" },
  bubbleJ: { background: "rgba(0,180,255,0.05)", border: "1px solid rgba(0,212,255,0.18)", borderLeft: "3px solid #00d4ff" },
  bubbleU: { background: "rgba(255,215,0,0.05)", border: "1px solid rgba(255,215,0,0.2)", borderRight: "3px solid #ffd700" },
  msgLabel: { fontSize: "0.5rem", letterSpacing: 2, color: "rgba(0,212,255,0.35)", textTransform: "uppercase", display: "block", marginBottom: 5 },
  codeBlock: { background: "rgba(0,0,0,0.5)", border: "1px solid rgba(0,212,255,0.15)", borderRadius: 3, padding: 10, fontSize: "0.72rem", overflowX: "auto", margin: "8px 0", lineHeight: 1.5 },
  typing: { display: "flex", gap: 5, padding: 8 },
  inputZone: { padding: "12px 20px", borderTop: "1px solid rgba(0,212,255,0.15)", background: "rgba(0,5,20,0.8)", flexShrink: 0 },
  hintRow: { display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 },
  hintBtn: { background: "transparent", border: "1px solid rgba(0,212,255,0.2)", color: "rgba(0,212,255,0.5)", padding: "3px 10px", fontSize: "0.62rem", borderRadius: 20, cursor: "pointer", whiteSpace: "nowrap" },
  inputRow: { display: "flex", gap: 8 },
  input: { flex: 1, background: "rgba(0,212,255,0.04)", border: "1px solid rgba(0,212,255,0.25)", borderRadius: 3, color: "#00d4ff", padding: "9px 12px", fontSize: "0.82rem", outline: "none", fontFamily: "inherit" },
  sendBtn: { background: "rgba(0,212,255,0.1)", border: "1px solid rgba(0,212,255,0.4)", color: "#00d4ff", padding: "9px 18px", cursor: "pointer", fontSize: "0.65rem", letterSpacing: 1, fontFamily: "monospace", borderRadius: 3 },
  chatRight: { width: 220, borderLeft: "1px solid rgba(0,212,255,0.15)", padding: "12px 10px", background: "rgba(0,5,20,0.6)", overflowY: "auto", flexShrink: 0 },

  // Shared
  panelTitle: { fontSize: "0.5rem", letterSpacing: 3, color: "rgba(0,212,255,0.4)", textTransform: "uppercase", borderBottom: "1px solid rgba(0,212,255,0.12)", paddingBottom: 5, marginBottom: 5 },
  miniItem: { display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderBottom: "1px solid rgba(0,212,255,0.06)", fontSize: "0.68rem" },
  priorityDot: { width: 6, height: 6, borderRadius: "50%", flexShrink: 0 },
  empty: { fontSize: "0.62rem", color: "rgba(0,212,255,0.3)", padding: "4px 0" },
  tag: { fontSize: "0.6rem", padding: "2px 8px", borderRadius: 20, border: "1px solid rgba(0,212,255,0.3)", background: "rgba(0,212,255,0.08)", color: "#00d4ff", letterSpacing: 1 },

  // Views
  viewFull: { display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" },
  toolbar: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 20px", borderBottom: "1px solid rgba(0,212,255,0.15)", background: "rgba(0,5,20,0.7)", flexShrink: 0 },
  viewTitle: { fontFamily: "monospace", fontSize: "0.85rem", letterSpacing: 4, fontWeight: 700 },
  scrollArea: { flex: 1, overflowY: "auto" },
  emptyState: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 300, color: "rgba(0,212,255,0.4)", gap: 8 },
  card: { background: "rgba(0,180,255,0.03)", border: "1px solid rgba(0,212,255,0.18)", borderRadius: 6, padding: 14, cursor: "pointer", transition: "border-color 0.15s" },

  // Buttons
  btn: { background: "transparent", border: "1px solid rgba(0,212,255,0.3)", color: "#00d4ff", padding: "6px 14px", cursor: "pointer", fontSize: "0.62rem", letterSpacing: 1.5, fontFamily: "monospace", borderRadius: 3, textTransform: "uppercase", whiteSpace: "nowrap" },
  btnPrimary: { background: "rgba(0,212,255,0.12)", borderColor: "#00d4ff" },
  primaryBtn: { background: "rgba(0,212,255,0.1)", border: "1px solid #00d4ff", color: "#00d4ff", padding: "10px 20px", cursor: "pointer", fontSize: "0.72rem", letterSpacing: 1.5, fontFamily: "monospace", borderRadius: 4 },

  // Forms
  formInput: { width: "100%", boxSizing: "border-box", background: "rgba(0,212,255,0.04)", border: "1px solid rgba(0,212,255,0.25)", borderRadius: 3, color: "#00d4ff", padding: "8px 12px", fontSize: "0.78rem", outline: "none", fontFamily: "inherit" },
  typeBtn: { background: "transparent", border: "1px solid rgba(0,212,255,0.2)", color: "rgba(0,212,255,0.5)", padding: "6px 14px", cursor: "pointer", fontSize: "0.68rem", borderRadius: 3 },
  typeBtnActive: { background: "rgba(0,212,255,0.1)", borderColor: "#00d4ff", color: "#00d4ff" },

  // Agenda
  dateHeader: { fontSize: "0.65rem", letterSpacing: 2, color: "rgba(0,212,255,0.5)", textTransform: "uppercase", padding: "4px 0", marginBottom: 8, borderBottom: "1px solid rgba(0,212,255,0.1)" },
  eventItem: { display: "flex", gap: 0, marginBottom: 8, background: "rgba(0,212,255,0.03)", border: "1px solid rgba(0,212,255,0.12)", borderRadius: 4, overflow: "hidden" },
  eventBar: { width: 4, flexShrink: 0 },

  // Tasks
  taskRow: { display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", borderBottom: "1px solid rgba(0,212,255,0.07)", transition: "background 0.1s" },
  taskCheckbox: { width: 18, height: 18, borderRadius: 3, border: "1.5px solid", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 },
  deleteBtn: { background: "transparent", border: "none", color: "rgba(255,58,58,0.5)", cursor: "pointer", fontSize: "0.8rem", padding: "0 4px" },
  filterBtn: { background: "transparent", border: "1px solid rgba(0,212,255,0.2)", color: "rgba(0,212,255,0.4)", padding: "4px 10px", cursor: "pointer", fontSize: "0.58rem", letterSpacing: 1.5, fontFamily: "monospace", borderRadius: 2 },
  filterBtnActive: { background: "rgba(0,212,255,0.1)", borderColor: "#00d4ff", color: "#00d4ff" },
  selectInline: { background: "rgba(0,212,255,0.04)", border: "1px solid rgba(0,212,255,0.25)", color: "#00d4ff", padding: "8px 10px", fontSize: "0.75rem", borderRadius: 3 },
};

const CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #010d1a; }
  ::-webkit-scrollbar { width: 4px; height: 4px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(0,212,255,0.3); border-radius: 2px; }
  @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  @keyframes blink { 0%,100% { opacity:0.2; } 50% { opacity:1; } }
  .card-hover:hover { border-color: rgba(0,212,255,0.4) !important; }
  input::placeholder, textarea::placeholder { color: rgba(0,212,255,0.25); }
  select option { background: #010d1a; color: #00d4ff; }
  button:disabled { opacity: 0.5; cursor: not-allowed; }
  div[style*="display: flex"] span[style*="background: rgba(0,0,0,0)"] { animation: blink 1s infinite; }
`;
