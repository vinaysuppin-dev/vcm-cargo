import { useEffect, useMemo, useRef, useState } from "react";
import { erpService } from "../services/erpService";

export default function ChatWidget({ canAccess, onNavigateWithDraft }) {
  const [open, setOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState({ mode: "local", geminiConfigured: false });
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      text: "Hi! Tap a button below, type, or speak — I can track LRs, check pending bills/challans, summarize cashbook, or pre-fill a booking or voucher for you.",
      actions: [],
    },
  ]);

  const listEndRef = useRef(null);
  const recognitionRef = useRef(null);

  const quickPrompts = useMemo(() => {
    const prompts = [];
    if (canAccess?.("lr")) prompts.push("Recent LRs status");
    if (canAccess?.("billing")) prompts.push("Which bills are pending?");
    if (canAccess?.("dispatch") || canAccess?.("vouchers")) {
      prompts.push("Pending challan balance");
    }
    if (canAccess?.("vouchers") || canAccess?.("lr")) {
      prompts.push("Today's cashbook summary");
    }
    prompts.push("How to unload 1 LR mid-route?");
    return prompts;
  }, [canAccess]);

  useEffect(() => {
    if (!open) return;
    erpService.ai
      .status()
      .then((s) => setAiStatus(s))
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  async function sendQuestion(textToSend) {
    const trimmed = String(textToSend || input).trim();
    if (!trimmed || sending) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
      actions: [],
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await erpService.ai.chat(trimmed);
      const nextActions = Array.isArray(res.actions) ? res.actions : [];
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.reply,
          actions: nextActions,
          mode: res.mode,
        },
      ]);
      const autoNav = nextActions.find((a) => a.type === "navigate" && a.autoNavigate);
      if (autoNav) {
        onNavigateWithDraft?.(autoNav.page, autoNav.prefill || null);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          text: err.message || "Could not process your request right now.",
          actions: [],
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleVoiceToggle() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        {
          id: `v-${Date.now()}`,
          role: "assistant",
          text: "Voice typing is not supported in this browser. Please type or tap a quick button.",
          actions: [],
        },
      ]);
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      setListening(false);
      if (transcript) {
        sendQuestion(transcript);
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  }

  function handleActionClick(action) {
    if (action.type === "navigate") {
      onNavigateWithDraft?.(action.page, action.prefill || null);
      setOpen(false);
    }
  }

  return (
    <div className="ai-widget-root no-print">
      {open && (
        <section className="ai-drawer" aria-label="EasyCargo AI Assistant">
          <header className="ai-drawer-head">
            <div>
              <strong>EasyCargo AI Assistant</strong>
              <span className="ai-mode-badge">
                {aiStatus.geminiConfigured ? `Gemini (${aiStatus.model})` : "Free Built-in Mode"}
              </span>
            </div>
            <button
              type="button"
              className="ai-close-btn"
              aria-label="Close assistant"
              onClick={() => setOpen(false)}
            >
              ✕
            </button>
          </header>

          <div className="ai-quick-chips">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="ai-chip-btn"
                onClick={() => sendQuestion(prompt)}
                disabled={sending}
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="ai-messages">
            {messages.map((msg) => (
              <div key={msg.id} className={`ai-msg ${msg.role}`}>
                <div className="ai-msg-bubble">
                  {msg.text.split("\n").map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                  {msg.actions?.length > 0 && (
                    <div className="ai-msg-actions">
                      {msg.actions.map((action, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className="ai-action-btn"
                          onClick={() => handleActionClick(action)}
                        >
                          {action.label} →
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {sending && (
              <div className="ai-msg assistant">
                <div className="ai-msg-bubble">
                  <p>Checking live records...</p>
                </div>
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          <form
            className="ai-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion();
            }}
          >
            <button
              type="button"
              className={`ai-mic-btn ${listening ? "listening" : ""}`}
              title={listening ? "Stop voice input" : "Speak your question"}
              onClick={handleVoiceToggle}
            >
              {listening ? "Listening..." : "Mic"}
            </button>
            <input
              type="text"
              placeholder="Ask or say e.g. Track LR 21817..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" className="ai-send-btn" disabled={sending || !input.trim()}>
              Send
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="ai-fab"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Toggle EasyCargo AI Assistant"
      >
        {open ? "✕ Close AI" : "Ask EasyCargo AI"}
      </button>
    </div>
  );
}
