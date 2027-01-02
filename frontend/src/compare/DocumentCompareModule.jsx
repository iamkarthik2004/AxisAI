import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import {
  Plus,
  Search,
  MessageSquare,
  Pencil,
  Trash2,
  Check,
  X,
  FileText,
  Upload,
  RefreshCw,
  CheckCircle2,
  FileDiff,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Paperclip,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Loader2,
  Minus,
  Sparkles,
  Copy,
  History,
  ArrowRight,
  PanelLeftClose,
  PanelLeftOpen,
  User,
} from 'lucide-react';
import { compareApi } from './api';
import './compare.css';

const SLOTS = [
  { slot: 'A', title: 'Document A', badge: 'Original', badgeCls: 'green' },
  { slot: 'B', title: 'Document B', badge: 'Revised', badgeCls: 'blue' },
  { slot: 'C', title: 'Document C', badge: 'Latest', badgeCls: 'green' },
];

const VERSION_BADGE = { A: 'V1', B: 'V2', C: 'V3' };

const QUICK_PROMPTS = [
  { label: 'Summarize key changes', prompt: 'Summarize the most important differences between these documents with page references.' },
  { label: 'Highlight risks & obligations', prompt: 'Identify any changes that affect obligations, deadlines, numbers, or potential risks.' },
  { label: 'Compare sections side-by-side', prompt: 'Create a structured section-by-section comparison table of what changed.' },
  { label: 'Executive brief', prompt: 'Write a concise executive brief of the revisions for leadership review.' },
];

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  return kb < 1024 ? `${Math.round(kb)} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

function formatTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function AxisLogoBadge({ size = 34 }) {
  const iconSize = Math.round(size * 0.56);
  return (
    <span
      className="dc-axis-avatar"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        <line x1="12" y1="2.5" x2="12" y2="21.5" />
        <line x1="2.5" y1="12" x2="21.5" y2="12" />
        <line x1="5.3" y1="5.3" x2="18.7" y2="18.7" />
        <line x1="18.7" y1="5.3" x2="5.3" y2="18.7" />
      </svg>
    </span>
  );
}

function renderSafeMarkdown(text) {
  try {
    const raw = marked.parse(text || '', { breaks: true, gfm: true });
    return DOMPurify.sanitize(typeof raw === 'string' ? raw : '');
  } catch {
    return DOMPurify.sanitize(text || '');
  }
}

function ViewerCard({
  conversationId,
  doc,
  highlightMap,
  targetBlockId,
  changePage,
  syncScroll,
  scrollRatio,
  onScrollRatioChange,
}) {
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1.0);
  const [viewMode, setViewMode] = useState('text');
  const [fullscreen, setFullscreen] = useState(false);
  const scrollRef = useRef(null);
  const programmatic = useRef(false);

  const totalPages = doc.page_count_reliable ? doc.page_count || 1 : null;

  useEffect(() => {
    setPage(1);
  }, [doc.id]);

  useEffect(() => {
    if (changePage && doc.page_count_reliable) {
      setPage(Math.max(1, Math.min(changePage, totalPages || 1)));
    }
  }, [changePage, doc.page_count_reliable, totalPages]);

  useEffect(() => {
    if (!targetBlockId || !scrollRef.current) return;
    const el = scrollRef.current.querySelector(`[data-block-id="${targetBlockId}"]`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [targetBlockId, page, viewMode]);

  useEffect(() => {
    if (!syncScroll || !scrollRef.current || scrollRatio == null) return;
    const el = scrollRef.current;
    const max = el.scrollHeight - el.clientHeight;
    if (max <= 0) return;
    programmatic.current = true;
    el.scrollTop = scrollRatio * max;
    const t = setTimeout(() => {
      programmatic.current = false;
    }, 50);
    return () => clearTimeout(t);
  }, [scrollRatio, syncScroll]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  const handleScroll = () => {
    if (!syncScroll || programmatic.current || !scrollRef.current) return;
    const el = scrollRef.current;
    const max = el.scrollHeight - el.clientHeight;
    if (max > 0) onScrollRatioChange(el.scrollTop / max);
  };

  const visibleBlocks =
    doc.file_type === 'pdf' && doc.page_count_reliable
      ? doc.blocks.filter((b) => b.page === page)
      : doc.blocks;

  const cardInner = (isModal) => (
    <div className="dc-viewer-card">
      <div className="dc-viewer-head">
        <span className="dc-viewer-filename" title={doc.original_filename}>
          Doc {doc.slot} · {doc.original_filename}
        </span>
        <span className="dc-pill green">{VERSION_BADGE[doc.slot]}</span>
      </div>
      <div className="dc-viewer-controls">
        <div className="dc-viewer-ctl-group">
          <button
            type="button"
            className="dc-icon-btn"
            aria-label="Previous page"
            disabled={!totalPages || page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={14} />
          </button>
          <span>{totalPages ? `${page} / ${totalPages}` : 'Flow View'}</span>
          <button
            type="button"
            className="dc-icon-btn"
            aria-label="Next page"
            disabled={!totalPages || page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            <ChevronRight size={14} />
          </button>
        </div>
        <div className="dc-viewer-ctl-group">
          {doc.file_type === 'pdf' && (
            <button
              type="button"
              className="dc-mode-chip"
              onClick={() => setViewMode((m) => (m === 'text' ? 'pdf_page' : 'text'))}
            >
              {viewMode === 'text' ? 'PDF' : 'Text'}
            </button>
          )}
          <button
            type="button"
            className="dc-icon-btn"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(2)))}
          >
            <ZoomOut size={14} />
          </button>
          <span style={{ minWidth: 34, textAlign: 'center', fontWeight: 600 }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            className="dc-icon-btn"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)))}
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className="dc-icon-btn"
            aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen viewer'}
            onClick={() => setFullscreen((v) => !v)}
          >
            {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>
      <div
        ref={isModal ? null : scrollRef}
        onScroll={isModal ? undefined : handleScroll}
        className="dc-viewer-body"
      >
        {viewMode === 'pdf_page' && doc.file_type === 'pdf' ? (
          <div style={{ position: 'relative', width: `${Math.round(zoom * 100)}%`, margin: '0 auto' }}>
            <img
              src={compareApi.getPdfPageImageUrl(conversationId, doc.id, page, 1.5)}
              alt={`${doc.original_filename} page ${page}`}
              style={{ width: '100%', display: 'block', borderRadius: 6, border: '1px solid var(--dc-border)' }}
            />
            {visibleBlocks.map((b) => {
              const ct = highlightMap[b.block_id];
              if (!ct || !b.bbox) return null;
              const [x0, y0, x1, y1] = b.bbox;
              const bg =
                ct === 'addition'
                  ? 'rgba(34, 197, 94, 0.28)'
                  : ct === 'deletion'
                  ? 'rgba(239, 68, 68, 0.28)'
                  : 'rgba(245, 158, 11, 0.28)';
              return (
                <div
                  key={b.block_id}
                  style={{
                    position: 'absolute',
                    left: `${x0 * 100}%`,
                    top: `${y0 * 100}%`,
                    width: `${Math.max(1, (x1 - x0) * 100)}%`,
                    height: `${Math.max(1, (y1 - y0) * 100)}%`,
                    background: bg,
                    borderRadius: 3,
                    pointerEvents: 'none',
                  }}
                />
              );
            })}
          </div>
        ) : (
          <div style={{ fontSize: `${Math.round(zoom * 13)}px` }}>
            {visibleBlocks.length === 0 ? (
              <div className="dc-empty-state">
                <p>No text extracted on this page.</p>
              </div>
            ) : (
              visibleBlocks.map((b) => {
                const ct = highlightMap[b.block_id];
                const isTarget = targetBlockId === b.block_id;
                return (
                  <p
                    key={b.block_id}
                    data-block-id={b.block_id}
                    className={`dc-block ${b.kind === 'heading' ? 'heading' : ''} ${
                      ct ? `hl-${ct}` : ''
                    } ${isTarget ? 'target-ring' : ''}`}
                  >
                    {b.text}
                  </p>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {cardInner(false)}
      {fullscreen && (
        <div
          className="dc-fullscreen-backdrop"
          onClick={() => setFullscreen(false)}
        >
          <div
            className="dc-fullscreen-modal"
            onClick={(e) => e.stopPropagation()}
          >
            {cardInner(true)}
          </div>
        </div>
      )}
    </>
  );
}

export default function DocumentCompareModule() {
  const [health, setHealth] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [activeConv, setActiveConv] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [messages, setMessages] = useState([]);
  const [comparison, setComparison] = useState(null);

  const [showSessions, setShowSessions] = useState(() => {
    try {
      return localStorage.getItem('axis-compare-sessions') === 'open';
    } catch {
      return false;
    }
  });
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [compareMode, setCompareMode] = useState('ALL_THREE');
  const [activePair, setActivePair] = useState('A->B');
  const [selectedChange, setSelectedChange] = useState(null);
  const [filterType, setFilterType] = useState('all');
  const [syncScroll, setSyncScroll] = useState(true);
  const [scrollRatio, setScrollRatio] = useState(0);
  const [draggingSlot, setDraggingSlot] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');

  const [uploadProgress, setUploadProgress] = useState({});
  const [errorMsg, setErrorMsg] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isComparing, setIsComparing] = useState(false);
  const [promptText, setPromptText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const activeConvIdRef = useRef(activeConvId);
  activeConvIdRef.current = activeConvId;
  const slotInputRefs = useRef({});
  const attachInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const chatEndRef = useRef(null);

  const SpeechAPI =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const refreshList = useCallback(async (q = '') => {
    const list = await compareApi.listConversations(q);
    setConversations(list);
    return list;
  }, []);

  const loadConv = useCallback(async (id) => {
    const detail = await compareApi.getConversation(id);
    setActiveConvId(id);
    setActiveConv(detail.conversation);
    setDocuments(detail.documents || []);
    setMessages(detail.messages || []);
    setComparison(detail.comparison || null);
    setSelectedChange(null);
    setFilterType('all');
    setErrorMsg('');
    if (detail.comparison) {
      setCompareMode(detail.comparison.mode);
      setActivePair(detail.comparison.active_pair);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const h = await compareApi.getHealth();
        if (!mounted) return;
        setHealth(h);
        const list = await refreshList('');
        if (!mounted) return;
        if (list.length > 0) {
          await loadConv(list[0].id);
        } else {
          const created = await compareApi.createConversation('New Comparison');
          if (!mounted) return;
          await refreshList('');
          await loadConv(created.id);
        }
      } catch (err) {
        if (mounted) setErrorMsg(err.message);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadConv, refreshList]);

  useEffect(() => {
    const t = setTimeout(() => {
      refreshList(searchQuery).catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [searchQuery, refreshList]);

  useEffect(() => {
    if (messages.length > 0 || isSending) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length, isSending]);

  const runCompare = async (convId, mode, pair = null) => {
    setIsComparing(true);
    try {
      const res = await compareApi.compareDocuments(convId, mode, pair);
      if (activeConvIdRef.current === convId) {
        setComparison(res);
        setCompareMode(res.mode);
        setActivePair(res.active_pair);
        setSelectedChange(null);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsComparing(false);
    }
  };

  const handleUpload = async (file, slot = null) => {
    if (!activeConvId) return;
    setErrorMsg('');
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'docx'].includes(ext)) {
      setErrorMsg(`Unsupported file type ".${ext}". Please upload PDF or DOCX.`);
      return;
    }
    const targetSlot = slot || ['A', 'B', 'C'].find((s) => !documents.some((d) => d.slot === s));
    if (!targetSlot) {
      setErrorMsg('Maximum of 3 documents per comparison reached.');
      return;
    }
    const cid = activeConvId;
    setUploadProgress((p) => ({ ...p, [targetSlot]: 10 }));
    try {
      await compareApi.uploadDocument(cid, file, targetSlot, (pct) => {
        setUploadProgress((p) => ({ ...p, [targetSlot]: pct }));
      });
      const detail = await compareApi.getConversation(cid);
      if (activeConvIdRef.current === cid) {
        setDocuments(detail.documents || []);
        setComparison(detail.comparison || null);
      }
      await refreshList(searchQuery);
      const docs = detail.documents || [];
      if (docs.length >= 2) {
        const slots = docs.map((d) => d.slot);
        let autoMode = 'ALL_THREE';
        if (slots.length === 2) {
          if (slots.includes('A') && slots.includes('B')) autoMode = 'A_B';
          else if (slots.includes('B') && slots.includes('C')) autoMode = 'B_C';
          else if (slots.includes('A') && slots.includes('C')) autoMode = 'A_C';
        }
        await runCompare(cid, autoMode);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setUploadProgress((p) => {
        const next = { ...p };
        delete next[targetSlot];
        return next;
      });
    }
  };

  const toggleSessions = useCallback(() => {
    setShowSessions((v) => {
      const next = !v;
      try {
        localStorage.setItem('axis-compare-sessions', next ? 'open' : 'collapsed');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const handleNewSession = useCallback(async () => {
    if (isCreatingSession) return;
    setIsCreatingSession(true);
    setErrorMsg('');
    try {
      const created = await compareApi.createConversation('New Comparison');
      await refreshList(searchQuery);
      await loadConv(created.id);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsCreatingSession(false);
    }
  }, [isCreatingSession, loadConv, refreshList, searchQuery]);

  const handleRemoveDoc = async (docId) => {
    if (!activeConvId) return;
    try {
      await compareApi.deleteDocument(activeConvId, docId);
      await loadConv(activeConvId);
      await refreshList(searchQuery);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const submitPrompt = async (text) => {
    const prompt = text.trim();
    if (!prompt || !activeConvId || isSending) return;
    const cid = activeConvId;
    setPromptText('');
    setIsSending(true);
    setErrorMsg('');
    try {
      const res = await compareApi.sendChat(cid, prompt, true, null);
      if (activeConvIdRef.current === cid) {
        setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
        if (res.comparison_updated && res.comparison) {
          setComparison(res.comparison);
          setCompareMode(res.comparison.mode);
          setActivePair(res.comparison.active_pair);
        }
        setActiveConv((prev) => (prev ? { ...prev, title: res.conversation_title } : prev));
      }
      await refreshList(searchQuery);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsSending(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    await submitPrompt(promptText);
  };

  const toggleVoice = () => {
    if (!SpeechAPI) return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const rec = new SpeechAPI();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.onresult = (evt) => {
      let t = '';
      for (let i = 0; i < evt.results.length; i++) t += evt.results[i][0].transcript;
      setPromptText(t);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    rec.start();
    setIsListening(true);
  };

  const handleCopyMessage = async (id, content) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const docsBySlot = useMemo(() => {
    const m = {};
    for (const d of documents) m[d.slot] = d;
    return m;
  }, [documents]);

  const highlightMaps = useMemo(() => {
    const maps = { A: {}, B: {}, C: {} };
    const pr = comparison?.pairs?.[activePair];
    if (!pr) return maps;
    for (const ch of pr.changes) {
      if (ch.source_block_id) maps[ch.source_slot][ch.source_block_id] = ch.type;
      if (ch.target_block_id) maps[ch.target_slot][ch.target_block_id] = ch.type;
    }
    return maps;
  }, [comparison, activePair]);

  const pairResult = comparison?.pairs?.[activePair];
  const stats = pairResult?.stats || { additions: 0, deletions: 0, modifications: 0, total: 0 };
  const allChanges = pairResult?.changes || [];
  const filteredChanges = useMemo(
    () => allChanges.filter((c) => (filterType === 'all' ? true : c.type === filterType)),
    [allChanges, filterType]
  );

  const selectedIndex = useMemo(() => {
    if (!selectedChange) return -1;
    return filteredChanges.findIndex((c) => c.id === selectedChange.id);
  }, [filteredChanges, selectedChange]);

  const stepChange = (delta) => {
    if (filteredChanges.length === 0) return;
    const nextIdx =
      selectedIndex === -1
        ? delta > 0
          ? 0
          : filteredChanges.length - 1
        : (selectedIndex + delta + filteredChanges.length) % filteredChanges.length;
    setSelectedChange(filteredChanges[nextIdx]);
  };

  const addPct = stats.total > 0 ? (stats.additions / stats.total) * 100 : 0;
  const modPct = stats.total > 0 ? (stats.modifications / stats.total) * 100 : 0;
  const delPct = stats.total > 0 ? (stats.deletions / stats.total) * 100 : 0;

  return (
    <div className="dc-root">
      {/* Flowing mint background waves — harmonized with Document Studio & Spreadsheet AI */}
      <div className="dc-bg-waves" aria-hidden="true">
        <svg className="dc-bg-wave-svg" viewBox="0 0 1440 260" preserveAspectRatio="none">
          <defs>
            <linearGradient id="dcWaveA" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#d9f2e4" stopOpacity="0.55" />
              <stop offset="55%" stopColor="#e9f7ef" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#f8faf9" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="dcWaveB" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#c9ebd9" stopOpacity="0.45" />
              <stop offset="65%" stopColor="#e7f5ed" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#f8faf9" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0,0 L1440,0 L1440,145 C1160,210 880,90 540,155 C280,205 110,165 0,130 Z" fill="url(#dcWaveA)" />
          <path d="M0,0 L1440,0 L1440,95 C1120,165 760,55 420,120 C210,160 80,125 0,100 Z" fill="url(#dcWaveB)" />
        </svg>
      </div>

      {/* Compact Studio Hero Header */}
      <header className="dc-hero">
        <div className="dc-hero-left">
          <span className="dc-workspace-pill">
            <svg className="dc-pill-spark" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d="M8 0l2.1 5.9L16 8l-5.9 2.1L8 16l-2.1-5.9L0 8l5.9-2.1z" />
            </svg>
            YOUR WORKSPACE
          </span>
          <h1 className="dc-hero-title">
            <span>Document</span>
            <span className="dc-title-accent">Compare</span>
          </h1>
          <p className="dc-hero-subtitle">
            Compare up to three PDF or DOCX versions side-by-side, inspect every diff, and ask AXIS AI for structured analysis.
          </p>
        </div>

        <div className="dc-hero-actions">
          {health && (
            <span className={`dc-pill ${health.ai_configured ? 'green' : 'amber'}`}>
              <Sparkles size={12} />
              {health.ai_configured ? `AI Ready · ${health.ai_model}` : 'Deterministic Mode'}
            </span>
          )}
          <button
            type="button"
            className={`dc-btn-secondary ${showSessions ? 'active' : ''}`}
            onClick={toggleSessions}
            title={showSessions ? 'Collapse sessions sidebar' : 'Expand sessions sidebar'}
          >
            {showSessions ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
            Sessions ({conversations.length})
          </button>
          <button
            type="button"
            className="dc-btn-primary"
            disabled={isCreatingSession}
            onClick={handleNewSession}
          >
            {isCreatingSession ? <Loader2 size={14} className="dc-spin" /> : <Plus size={15} />}
            {isCreatingSession ? 'Creating…' : 'New Session'}
          </button>
        </div>
      </header>

      {errorMsg && (
        <div className="dc-error" role="alert">
          <span>{errorMsg}</span>
          <button type="button" className="dc-icon-btn" onClick={() => setErrorMsg('')} aria-label="Dismiss error">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Main Studio Shell */}
      <div className="dc-shell">
        {/* Collapsible Recent Sessions Sidebar / Mini Rail */}
        {showSessions ? (
          <aside className="dc-chats-sidebar" aria-label="Comparison sessions">
            <div className="dc-chats-head">
              <span className="dc-chats-head-title">
                <span className="dc-chats-head-icon">
                  <History size={13} />
                </span>
                <span>Sessions</span>
                <span className="dc-chats-count">{conversations.length}</span>
              </span>
              <div className="dc-chats-head-actions">
                <button
                  type="button"
                  className={`dc-icon-btn ${showSearch ? 'active' : ''}`}
                  title="Search sessions"
                  aria-label="Search sessions"
                  onClick={() => {
                    setShowSearch((v) => !v);
                    if (showSearch) setSearchQuery('');
                  }}
                >
                  <Search size={14} />
                </button>
                <button
                  type="button"
                  className="dc-icon-btn"
                  title="Collapse sidebar"
                  aria-label="Collapse sessions sidebar"
                  onClick={toggleSessions}
                >
                  <PanelLeftClose size={15} />
                </button>
              </div>
            </div>

            <div className="dc-chats-cta-wrap">
              <button
                type="button"
                className="dc-chats-new-btn"
                disabled={isCreatingSession}
                onClick={handleNewSession}
              >
                {isCreatingSession ? <Loader2 size={14} className="dc-spin" /> : <Plus size={14} />}
                <span>{isCreatingSession ? 'Creating session…' : 'New Comparison'}</span>
              </button>
            </div>

            {showSearch && (
              <div className="dc-search-wrap">
                <input
                  className="dc-search-input"
                  placeholder="Filter sessions..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                />
              </div>
            )}

            <div className="dc-chats-list">
              {conversations.length === 0 ? (
                <div className="dc-empty-state" style={{ padding: '22px 12px' }}>
                  <p>{searchQuery ? 'No sessions match your search.' : 'No sessions yet.'}</p>
                </div>
              ) : (
                conversations.map((c) => {
                  const isActive = c.id === activeConvId;
                  return (
                    <div
                      key={c.id}
                      className={`dc-chat-item ${isActive ? 'active' : ''}`}
                      onClick={() => loadConv(c.id)}
                    >
                      <span className={`dc-chat-avatar ${isActive ? 'active' : ''}`}>
                        {(c.document_count || 0) > 0 ? <FileDiff size={13} /> : <MessageSquare size={13} />}
                      </span>
                      <div className="dc-chat-meta">
                        {editingId === c.id ? (
                          <div className="dc-chat-edit-row" onClick={(e) => e.stopPropagation()}>
                            <input
                              className="dc-chat-edit-input"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              onKeyDown={async (e) => {
                                if (e.key === 'Enter' && editTitle.trim()) {
                                  await compareApi.updateConversation(c.id, { title: editTitle.trim() });
                                  await refreshList(searchQuery);
                                  setEditingId(null);
                                }
                                if (e.key === 'Escape') setEditingId(null);
                              }}
                              autoFocus
                            />
                            <button
                              type="button"
                              className="dc-icon-btn"
                              aria-label="Save title"
                              onClick={async () => {
                                if (editTitle.trim()) {
                                  await compareApi.updateConversation(c.id, { title: editTitle.trim() });
                                  await refreshList(searchQuery);
                                }
                                setEditingId(null);
                              }}
                            >
                              <Check size={12} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="dc-chat-title" title={c.title}>{c.title}</div>
                            <div className="dc-chat-subrow">
                              <span className="dc-chat-chip">{c.document_count || 0} docs</span>
                              {(c.message_count || 0) > 0 && (
                                <span className="dc-chat-chip">{c.message_count} msgs</span>
                              )}
                              <span className="dc-chat-time">{formatTime(c.updated_at)}</span>
                            </div>
                          </>
                        )}
                      </div>
                      <div className="dc-chat-item-actions" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="dc-icon-btn"
                          title="Rename"
                          aria-label="Rename session"
                          onClick={() => {
                            setEditingId(c.id);
                            setEditTitle(c.title);
                          }}
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          className="dc-icon-btn dc-icon-danger"
                          title="Delete"
                          aria-label="Delete session"
                          onClick={async () => {
                            await compareApi.deleteConversation(c.id);
                            const list = await refreshList(searchQuery);
                            if (list.length > 0) await loadConv(list[0].id);
                            else {
                              const created = await compareApi.createConversation('New Comparison');
                              await refreshList(searchQuery);
                              await loadConv(created.id);
                            }
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        ) : (
          <div className="dc-sessions-rail" aria-label="Collapsed sessions rail">
            <button
              type="button"
              className="dc-rail-btn"
              title={`Expand sessions (${conversations.length})`}
              aria-label="Expand sessions sidebar"
              onClick={toggleSessions}
            >
              <PanelLeftOpen size={16} />
            </button>
            <button
              type="button"
              className="dc-rail-btn primary"
              title="New Comparison Session"
              aria-label="New comparison session"
              disabled={isCreatingSession}
              onClick={handleNewSession}
            >
              {isCreatingSession ? <Loader2 size={15} className="dc-spin" /> : <Plus size={16} />}
            </button>
            <span className="dc-rail-count" title={`${conversations.length} saved sessions`}>
              {conversations.length}
            </span>
          </div>
        )}

        {/* Main Comparison Content */}
        <div className="dc-main">
          {/* Three Document Upload Cards */}
          <div className="dc-upload-grid">
            {SLOTS.map(({ slot, title, badge, badgeCls }) => {
              const doc = docsBySlot[slot];
              const pct = uploadProgress[slot];
              const isDragging = draggingSlot === slot;
              return (
                <div
                  key={slot}
                  className={`dc-upload-card ${doc ? 'has-doc' : ''} ${isDragging ? 'dragging' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (draggingSlot !== slot) setDraggingSlot(slot);
                  }}
                  onDragLeave={() => setDraggingSlot((prev) => (prev === slot ? null : prev))}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDraggingSlot(null);
                    if (e.dataTransfer.files?.[0]) handleUpload(e.dataTransfer.files[0], slot);
                  }}
                >
                  <input
                    ref={(el) => (slotInputRefs.current[slot] = el)}
                    type="file"
                    accept=".pdf,.docx"
                    hidden
                    onChange={(e) => {
                      if (e.target.files?.[0]) handleUpload(e.target.files[0], slot);
                      e.target.value = '';
                    }}
                  />
                  <div className="dc-upload-head">
                    <div className="dc-upload-title">
                      <span className="dc-slot-dot">{slot}</span>
                      <span>{title}</span>
                      <span className={`dc-pill ${badgeCls}`}>{badge}</span>
                    </div>
                    {doc && (
                      <div className="dc-upload-actions">
                        <button
                          type="button"
                          className="dc-icon-btn"
                          title="Replace document"
                          onClick={() => slotInputRefs.current[slot]?.click()}
                        >
                          <RefreshCw size={13} />
                        </button>
                        <button
                          type="button"
                          className="dc-icon-btn"
                          title="Remove document"
                          onClick={() => handleRemoveDoc(doc.id)}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    )}
                  </div>

                  {typeof pct === 'number' ? (
                    <div className="dc-progress-wrap">
                      <span>Uploading & extracting… {pct}%</span>
                      <div className="dc-progress-track">
                        <div className="dc-progress-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  ) : doc ? (
                    <div className="dc-file-row">
                      <span className={`dc-type-badge ${doc.file_type}`}>{doc.file_type}</span>
                      <span className="dc-file-name" title={doc.original_filename}>
                        {doc.original_filename}
                      </span>
                      <span className="dc-file-meta">
                        {doc.page_count ? `${doc.page_count}p · ` : ''}
                        {formatBytes(doc.file_size)}
                      </span>
                      <CheckCircle2 size={15} color="#16a34a" style={{ flexShrink: 0 }} />
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="dc-drop-btn"
                      onClick={() => slotInputRefs.current[slot]?.click()}
                    >
                      <Upload size={14} /> Drop PDF or DOCX, or click to upload
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Comparison Output Summary Banner (shown once 2+ docs are compared) */}
          {documents.length >= 2 && comparison && (
            <section className="dc-summary-banner" aria-label="Comparison summary">
              <div className="dc-summary-top">
                <div className="dc-summary-heading">
                  <span className="dc-summary-icon">
                    <FileDiff size={18} />
                  </span>
                  <div>
                    <h2 className="dc-summary-title">
                      Comparison Output · {activePair.replace('->', ' → ')}
                      {pairResult?.identical && (
                        <span className="dc-pill green" style={{ marginLeft: 8 }}>
                          Identical
                        </span>
                      )}
                    </h2>
                    {pairResult && (
                      <p className="dc-summary-sub">
                        {pairResult.source_filename} <ArrowRight size={11} style={{ verticalAlign: 'middle' }} />{' '}
                        {pairResult.target_filename}
                      </p>
                    )}
                  </div>
                </div>

                <div className="dc-summary-controls">
                  {comparison.available_pairs?.length > 1 && (
                    <div className="dc-pair-segmented" role="tablist" aria-label="Document pair">
                      {['A->B', 'B->C', 'A->C'].map((pair) => {
                        const enabled = comparison.available_pairs.includes(pair);
                        if (!enabled) return null;
                        return (
                          <button
                            key={pair}
                            type="button"
                            className={`dc-pair-seg-btn ${activePair === pair ? 'active' : ''}`}
                            onClick={() => {
                              setActivePair(pair);
                              setSelectedChange(null);
                            }}
                          >
                            {pair.replace('->', ' → ')}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <select
                    className="dc-select"
                    aria-label="Compare mode"
                    value={compareMode}
                    onChange={(e) => runCompare(activeConvId, e.target.value)}
                  >
                    {docsBySlot.A && docsBySlot.B && docsBySlot.C && (
                      <option value="ALL_THREE">All Three Versions</option>
                    )}
                    {docsBySlot.A && docsBySlot.B && <option value="A_B">Document A → B</option>}
                    {docsBySlot.B && docsBySlot.C && <option value="B_C">Document B → C</option>}
                    {docsBySlot.A && docsBySlot.C && <option value="A_C">Document A → C</option>}
                  </select>

                  <button
                    type="button"
                    className="dc-btn-secondary"
                    disabled={isComparing}
                    onClick={() => runCompare(activeConvId, compareMode)}
                  >
                    <RefreshCw size={13} className={isComparing ? 'dc-spin' : ''} />
                    Refresh
                  </button>

                  <button
                    type="button"
                    className="dc-btn-primary"
                    disabled={isSending}
                    onClick={() =>
                      submitPrompt(
                        `Provide a clear, structured executive summary of all key changes in ${activePair.replace('->', ' to ')} with page numbers and impact.`
                      )
                    }
                  >
                    <Sparkles size={14} />
                    AI Summary
                  </button>
                </div>
              </div>

              <div className="dc-summary-metrics">
                <div className="dc-stat-chips">
                  <span className="dc-stat-chip add">
                    <strong>+{stats.additions}</strong> Added
                  </span>
                  <span className="dc-stat-chip mod">
                    <strong>~{stats.modifications}</strong> Modified
                  </span>
                  <span className="dc-stat-chip del">
                    <strong>−{stats.deletions}</strong> Deleted
                  </span>
                  <span className="dc-stat-chip total">
                    <strong>{stats.total}</strong> Total Changes
                  </span>
                </div>

                {stats.total > 0 && (
                  <div className="dc-dist-bar" aria-label="Change distribution">
                    {addPct > 0 && <div className="dc-dist-seg add" style={{ width: `${addPct}%` }} />}
                    {modPct > 0 && <div className="dc-dist-seg mod" style={{ width: `${modPct}%` }} />}
                    {delPct > 0 && <div className="dc-dist-seg del" style={{ width: `${delPct}%` }} />}
                  </div>
                )}
              </div>

              {pairResult?.summary && (
                <div className="dc-summary-note">{pairResult.summary}</div>
              )}
            </section>
          )}

          {/* Selected Change Side-by-Side Diff Inspector */}
          {selectedChange && (
            <section className="dc-diff-inspector" aria-label="Selected change details">
              <div className="dc-diff-inspector-head">
                <div className="dc-diff-inspector-meta">
                  <span
                    className={`dc-pill ${
                      selectedChange.type === 'addition'
                        ? 'green'
                        : selectedChange.type === 'deletion'
                        ? 'red'
                        : 'amber'
                    }`}
                  >
                    {selectedChange.type.charAt(0).toUpperCase() + selectedChange.type.slice(1)}
                  </span>
                  <span>
                    Page {selectedChange.page}
                    {selectedChange.target_page && selectedChange.target_page !== selectedChange.page
                      ? ` → ${selectedChange.target_page}`
                      : ''}
                  </span>
                  {selectedChange.section && (
                    <span className="dc-pill neutral">{selectedChange.section}</span>
                  )}
                  {selectedIndex >= 0 && (
                    <span style={{ color: 'var(--dc-muted)', fontWeight: 500 }}>
                      Change {selectedIndex + 1} of {filteredChanges.length}
                    </span>
                  )}
                </div>

                <div className="dc-diff-inspector-nav">
                  <button
                    type="button"
                    className="dc-btn-secondary"
                    style={{ padding: '4px 9px' }}
                    disabled={filteredChanges.length < 2}
                    onClick={() => stepChange(-1)}
                  >
                    <ChevronLeft size={13} /> Prev
                  </button>
                  <button
                    type="button"
                    className="dc-btn-secondary"
                    style={{ padding: '4px 9px' }}
                    disabled={filteredChanges.length < 2}
                    onClick={() => stepChange(1)}
                  >
                    Next <ChevronRight size={13} />
                  </button>
                  <button
                    type="button"
                    className="dc-icon-btn"
                    aria-label="Close diff inspector"
                    onClick={() => setSelectedChange(null)}
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              <div
                className={`dc-diff-grid ${
                  selectedChange.type !== 'modification' ? 'single' : ''
                }`}
              >
                {(selectedChange.type === 'deletion' || selectedChange.type === 'modification') && (
                  <div className="dc-diff-box original">
                    <div className="dc-diff-box-label">
                      Original · Document {selectedChange.source_slot}
                    </div>
                    <div>{selectedChange.original_text || selectedChange.description}</div>
                  </div>
                )}
                {(selectedChange.type === 'addition' || selectedChange.type === 'modification') && (
                  <div className="dc-diff-box revised">
                    <div className="dc-diff-box-label">
                      Revised · Document {selectedChange.target_slot}
                    </div>
                    <div>{selectedChange.revised_text || selectedChange.description}</div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Main Comparison Row: Changes Panel + Side-by-Side Document Viewers */}
          <div className="dc-workspace-row">
            <aside className="dc-changes-panel">
              <div className="dc-panel-head">
                <span className="dc-panel-head-title">
                  <FileDiff size={15} color="var(--dc-green)" />
                  Changes ({filteredChanges.length})
                </span>
                {filteredChanges.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <button
                      type="button"
                      className="dc-icon-btn"
                      title="Previous change"
                      onClick={() => stepChange(-1)}
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      type="button"
                      className="dc-icon-btn"
                      title="Next change"
                      onClick={() => stepChange(1)}
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </div>

              <div className="dc-filter-bar">
                {[
                  { key: 'all', label: `All (${stats.total})` },
                  { key: 'addition', label: `Added (${stats.additions})` },
                  { key: 'modification', label: `Modified (${stats.modifications})` },
                  { key: 'deletion', label: `Deleted (${stats.deletions})` },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={`dc-filter-pill ${filterType === f.key ? 'active' : ''}`}
                    onClick={() => setFilterType(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="dc-changes-list">
                {documents.length < 2 ? (
                  <div className="dc-empty-state">
                    <span className="dc-empty-icon">
                      <FileDiff size={20} />
                    </span>
                    <strong>Ready to compare</strong>
                    <p>Upload at least 2 documents above to detect additions, modifications, and deletions.</p>
                  </div>
                ) : filteredChanges.length === 0 ? (
                  <div className="dc-empty-state">
                    <span className="dc-empty-icon">
                      <CheckCircle2 size={20} />
                    </span>
                    <strong>{stats.total === 0 ? 'No differences found' : 'No matching changes'}</strong>
                    <p>
                      {stats.total === 0
                        ? 'These two document versions have identical extracted text.'
                        : 'Try switching to another filter above.'}
                    </p>
                  </div>
                ) : (
                  filteredChanges.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      className={`dc-change-item ${selectedChange?.id === ch.id ? 'selected' : ''}`}
                      onClick={() => setSelectedChange(ch)}
                    >
                      <span className={`dc-change-badge ${ch.type}`}>
                        {ch.type === 'addition' ? (
                          <Plus size={12} />
                        ) : ch.type === 'deletion' ? (
                          <Minus size={12} />
                        ) : (
                          '~'
                        )}
                      </span>
                      <div className="dc-change-body">
                        <div className="dc-change-top">
                          <span className="dc-change-type">{ch.type}</span>
                          <span className="dc-change-page">p.{ch.page}</span>
                        </div>
                        <div className="dc-change-desc">{ch.description}</div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </aside>

            <section className="dc-viewers-panel" aria-label="Document viewers">
              <div className="dc-viewers-toolbar">
                <label className="dc-sync-toggle">
                  <input
                    type="checkbox"
                    checked={syncScroll}
                    onChange={(e) => setSyncScroll(e.target.checked)}
                  />
                  <span>Sync Scroll</span>
                </label>

                <div className="dc-legend">
                  <span className="dc-pill green">Added</span>
                  <span className="dc-pill amber">Modified</span>
                  <span className="dc-pill red">Deleted</span>
                </div>
              </div>

              {documents.length === 0 ? (
                <div className="dc-empty-state">
                  <span className="dc-empty-icon">
                    <FileText size={22} />
                  </span>
                  <strong>Upload documents to start</strong>
                  <p>
                    Drop 1 to 3 PDF or DOCX files in the slots above to preview them side-by-side, inspect diffs, and chat with AXIS AI.
                  </p>
                </div>
              ) : (
                <div className={`dc-viewers-grid cols-${Math.min(3, documents.length)}`}>
                  {documents.map((doc) => {
                    let targetBlockId = null;
                    let changePage = null;
                    if (selectedChange) {
                      if (selectedChange.source_slot === doc.slot) {
                        targetBlockId = selectedChange.source_block_id;
                        changePage = selectedChange.page;
                      } else if (selectedChange.target_slot === doc.slot) {
                        targetBlockId = selectedChange.target_block_id;
                        changePage = selectedChange.target_page || selectedChange.page;
                      }
                    }
                    return (
                      <ViewerCard
                        key={doc.id}
                        conversationId={activeConvId}
                        doc={doc}
                        highlightMap={highlightMaps[doc.slot] || {}}
                        targetBlockId={targetBlockId}
                        changePage={changePage}
                        syncScroll={syncScroll}
                        scrollRatio={scrollRatio}
                        onScrollRatioChange={setScrollRatio}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* AXIS AI Assistant & Rich Markdown Output */}
          <section className="dc-chat-section" aria-label="AXIS AI document assistant">
            <div className="dc-chat-header">
              <div className="dc-chat-title">
                <AxisLogoBadge size={26} />
                <span>Ask AXIS AI about your documents</span>
              </div>

              {documents.length > 0 && (
                <div className="dc-quick-prompts">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      className="dc-quick-chip"
                      disabled={isSending}
                      onClick={() => submitPrompt(q.prompt)}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {health?.ai_configured && !activeConv?.ai_consent_granted && documents.length > 0 && (
              <div className="dc-consent">
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ShieldCheck size={17} color="var(--dc-green)" />
                  Allow sending relevant document excerpts to the configured AI model for deeper comparison insights?
                </span>
                <button
                  type="button"
                  className="dc-btn-primary"
                  style={{ padding: '6px 12px', fontSize: 11.5 }}
                  onClick={async () => {
                    const upd = await compareApi.updateConversation(activeConvId, {
                      ai_consent_granted: true,
                    });
                    setActiveConv(upd);
                  }}
                >
                  Allow External AI
                </button>
              </div>
            )}

            {(messages.length > 0 || isSending) && (
              <div className="dc-messages-box">
                {messages.map((m) =>
                  m.role === 'user' ? (
                    <div key={m.id} className="dc-msg-row user">
                      <span className="dc-user-avatar" aria-hidden="true">
                        <User size={14} />
                      </span>
                      <div className="dc-msg-user">
                        <div className="dc-msg-user-body">{m.content}</div>
                        <span className="dc-msg-user-time">{formatTime(m.created_at)}</span>
                      </div>
                    </div>
                  ) : (
                    <div key={m.id} className="dc-msg-row assistant">
                      <AxisLogoBadge size={34} />
                      <div className="dc-msg-assistant">
                        <div className="dc-msg-head">
                          <span className="dc-msg-brand">
                            <strong>AXIS AI</strong>
                            <span className="dc-ai-tag">AI</span>
                          </span>
                          <span className="dc-msg-meta-right">
                            <span>{formatTime(m.created_at)}</span>
                            <button
                              type="button"
                              className="dc-icon-btn"
                              title="Copy response"
                              onClick={() => handleCopyMessage(m.id, m.content)}
                            >
                              {copiedId === m.id ? (
                                <Check size={13} color="var(--dc-green)" />
                              ) : (
                                <Copy size={13} />
                              )}
                            </button>
                          </span>
                        </div>
                        <div
                          className="dc-markdown"
                          dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(m.content) }}
                        />
                      </div>
                    </div>
                  )
                )}
                {isSending && (
                  <div className="dc-msg-row assistant">
                    <AxisLogoBadge size={34} />
                    <div className="dc-msg-assistant" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Loader2 size={15} className="dc-spin" color="var(--dc-green)" />
                      <span>Analyzing documents and preparing comparison insights…</span>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            )}

            <form className="dc-prompt-bar" onSubmit={handleSend}>
              <input
                ref={attachInputRef}
                type="file"
                accept=".pdf,.docx"
                hidden
                onChange={(e) => {
                  if (e.target.files?.[0]) handleUpload(e.target.files[0], null);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className="dc-icon-btn"
                title="Attach document"
                disabled={documents.length >= 3}
                onClick={() => attachInputRef.current?.click()}
              >
                <Paperclip size={16} />
              </button>
              <input
                className="dc-prompt-input"
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder="Ask AXIS AI to compare, summarize, or analyze your documents..."
              />
              <button
                type="button"
                className="dc-icon-btn"
                title={isListening ? 'Stop listening' : 'Voice input'}
                disabled={!SpeechAPI}
                onClick={toggleVoice}
              >
                {SpeechAPI ? (
                  <Mic size={16} color={isListening ? '#16a34a' : undefined} />
                ) : (
                  <MicOff size={16} />
                )}
              </button>
              <button
                type="submit"
                className="dc-send-btn"
                disabled={!promptText.trim() || isSending}
              >
                <Send size={14} />
                Send
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
