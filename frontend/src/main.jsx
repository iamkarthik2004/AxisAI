import React, { Component, Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

function lazyWithRetry(importer, key) {
  return lazy(async () => {
    try {
      const mod = await importer();
      sessionStorage.removeItem(`axis-retry-${key}`);
      return mod;
    } catch (err) {
      const alreadyRetried = sessionStorage.getItem(`axis-retry-${key}`);
      if (!alreadyRetried) {
        sessionStorage.setItem(`axis-retry-${key}`, '1');
        window.location.reload();
        return new Promise(() => {});
      }
      throw err;
    }
  });
}

const loadWorkspace = () => import('./Workspace');
// Kick off Workspace chunk fetch immediately if landing directly on /app*
if (typeof window !== 'undefined' && window.location.pathname.startsWith('/app')) {
  loadWorkspace().catch(() => {});
}
const Workspace = lazyWithRetry(loadWorkspace, 'workspace');

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            padding: 24,
            background: '#f8f9f6',
            color: '#202c25',
            fontFamily: 'Inter, system-ui, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: 460,
              width: '100%',
              background: '#fff',
              border: '1px solid #dce6e0',
              borderRadius: 16,
              padding: 24,
              boxShadow: '0 10px 28px rgba(16, 36, 26, 0.08)',
            }}
          >
            <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>AXIS AI hit a loading issue</h2>
            <p style={{ margin: '0 0 16px', fontSize: 13, color: '#64736d', lineHeight: 1.5 }}>
              {this.state.error?.message || 'A module failed to load after refresh.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: '9px 16px',
                borderRadius: 10,
                border: 'none',
                background: '#087a4b',
                color: '#fff',
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              Reload workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function WorkspaceBootScreen() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        background: '#f8f9f6',
        color: '#202c25',
        fontFamily: 'Inter, system-ui, sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 22, letterSpacing: '-0.04em' }}>
        <span style={{ color: '#087a4b', fontSize: 28 }}>✳</span>
        <span>AXIS <span style={{ fontWeight: 500, fontSize: 14 }}>AI</span></span>
      </div>
      <div style={{ fontSize: 12.5, color: '#6c7c74' }}>Loading your workspace…</div>
    </div>
  );
}

const tools = ['Workflow', 'Document', 'Spreadsheet', 'Dashboard', 'Presentation', 'Compare', 'Knowledge', 'OCR'];
const descriptions = [
  'Coordinate multiple office tasks from one instruction.',
  'Draft and summarize documents.',
  'Understand numbers and identify unusual values.',
  'Turn structured data into visual insights.',
  'Build editable slide decks.',
  'Review changes between document versions.',
  'Find answers in your uploaded sources.',
  'Extract text from scanned images.',
];
const labels = {
  Overview: 'Dashboard',
  Workflow: 'Agentic Workflow',
  Knowledge: 'Knowledge Hub',
  Input: 'Input Studio',
  Document: 'Document Studio',
  Spreadsheet: 'Spreadsheet AI',
  Dashboard: 'Dashboard Builder',
  Presentation: 'Presentation AI',
  Compare: 'Document Compare',
  OCR: 'OCR Studio',
  Voice: 'Voice Assistant',
  History: 'Task History',
  Insights: 'AI Insights',
  Settings: 'Settings',
};
const titleFor = x => labels[x] || x;

function Brand({ onNavigate }) {
  return (
    <a className="brand" href="/" onClick={e => { if (onNavigate) { e.preventDefault(); onNavigate('/'); } }}>
      <span>✳</span> AXIS<span className="small"> AI</span>
    </a>
  );
}

function Landing({ onNavigate }) {
  useEffect(() => {
    const obs = new IntersectionObserver(
      es => es.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); }),
      { threshold: 0.15 }
    );
    document.querySelectorAll('.reveal').forEach(e => obs.observe(e));
    return () => obs.disconnect();
  }, []);

  const goApp = (href) => (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(href);
  };

  return (
    <>
      <nav>
        <Brand onNavigate={onNavigate} />
        <div>
          <a href="#product">Product</a>
          <a href="#features">Capabilities</a>
          <a href="#about">About</a>
          <a href="/app/workflow" onMouseEnter={() => loadWorkspace()} onClick={goApp('/app/workflow')}>Agentic Workflow</a>
          <a href="/app/knowledge" onMouseEnter={() => loadWorkspace()} onClick={goApp('/app/knowledge')}>Knowledge Hub</a>
        </div>
        <a className="button" href="/app" onMouseEnter={() => loadWorkspace()} onClick={goApp('/app')}>Try AXIS ↗</a>
      </nav>
      <section className="hero">
        <div className="eyebrow">01 / THE INTELLIGENT WORKSPACE</div>
        <h1>Work, in<br /><em>motion.</em></h1>
        <p>From a single instruction to an entire office workflow.<br />Documents, data and presentations — working together.</p>
        <a className="button dark" href="/app" onMouseEnter={() => loadWorkspace()} onClick={goApp('/app')}>Enter workspace ↗</a>
        <div className="orbit" aria-hidden="true">{Array.from({ length: 19 }, (_, i) => <i key={i} style={{ '--i': i }} />)}</div>
        <span className="scroll">SCROLL TO EXPLORE ↓</span>
      </section>
      <section id="product" className="story">
        <div className="sticky">
          <div className="eyebrow">02 / ONE INSTRUCTION</div>
          <h2>Less switching.<br />More doing.</h2>
          <div className="pipeline">
            {['Your instruction', 'Workflow planner', 'Specialized agents', 'Review & export'].map((x, i) => (
              <div key={x}><small>0{i + 1}</small>{x}<span>↘</span></div>
            ))}
          </div>
        </div>
      </section>
      <section id="features" className="features">
        <div className="eyebrow">03 / CAPABILITIES</div>
        <h2 className="reveal">One workspace.<br />Many possibilities.</h2>
        {tools.map((x, i) => (
          <a className="feature reveal" href={'/app?tool=' + x} key={x} onMouseEnter={() => loadWorkspace()} onClick={goApp('/app?tool=' + x)}>
            <small>0{i + 1}</small>
            <h3>{titleFor(x)}</h3>
            <p>{descriptions[i]}</p>
            <span>↗</span>
          </a>
        ))}
      </section>
      <section id="about" className="closing">
        <div className="eyebrow">04 / BUILT FOR THE WAY YOU WORK</div>
        <h2>Make room for<br />better work.</h2>
        <a className="button" href="/app" onMouseEnter={() => loadWorkspace()} onClick={goApp('/app')}>Try AXIS AI ↗</a>
        <p>Research project · SJCET Palai · 2026–27</p>
      </section>
    </>
  );
}

function AppRoot() {
  const [isApp, setIsApp] = useState(() => location.pathname.startsWith('/app'));

  useEffect(() => {
    const onPop = () => setIsApp(location.pathname.startsWith('/app'));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (href) => {
    window.history.pushState({}, '', href);
    setIsApp(href.startsWith('/app'));
    window.scrollTo(0, 0);
  };

  if (isApp) {
    return (
      <AppErrorBoundary>
        <Suspense fallback={<WorkspaceBootScreen />}>
          <Workspace />
        </Suspense>
      </AppErrorBoundary>
    );
  }
  return <Landing onNavigate={navigate} />;
}

createRoot(document.getElementById('root')).render(<AppRoot />);
