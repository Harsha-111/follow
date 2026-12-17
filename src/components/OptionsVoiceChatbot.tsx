import {
  BookOpen,
  Bot,
  ChevronDown,
  ChevronUp,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChatMessage,
  MarketView,
  OptionStrategyResult,
  RagCitation,
  UnderlyingInstrument,
} from '../types/options';

export interface UiPatchPayload {
  symbol?: string;
  view?: MarketView;
  targetPrice?: number;
  lowerLimit?: number;
  upperLimit?: number;
}

interface OptionsVoiceChatbotProps {
  instrument: UnderlyingInstrument;
  view: MarketView;
  targetPrice: number;
  lowerLimit: number;
  upperLimit: number;
  expiryLabel: string;
  daysToExpiry: number;
  ivPct: number;
  strategies: OptionStrategyResult[];
  marketContextText: string;
  ragStatus: {
    online: boolean;
    vectorCount: number;
  };
  pendingPrompt: string | null;
  onClearPendingPrompt: () => void;
  onApplyUiPatch: (patch: UiPatchPayload) => void;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function OptionsVoiceChatbot({
  instrument,
  view,
  targetPrice,
  lowerLimit,
  upperLimit,
  expiryLabel,
  daysToExpiry,
  ivPct,
  strategies,
  marketContextText,
  ragStatus,
  pendingPrompt,
  onClearPendingPrompt,
  onApplyUiPatch,
}: OptionsVoiceChatbotProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [currentStep, setCurrentStep] = useState<
    'view' | 'target' | 'limits' | 'strategies' | 'qa'
  >('view');
  const [expandedCitations, setExpandedCitations] = useState<Record<string, boolean>>({});

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);

  const speakText = useCallback((text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const cleanText = text
      .replace(/[*_`#]/g, '')
      .replace(/₹/g, 'rupees ')
      .replace(/\n+/g, '. ');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.toLowerCase().includes('en-in')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (preferred) utterance.voice = preferred;
    utterance.rate = 1.02;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const buildContextPayload = useCallback(() => {
    return {
      symbol: instrument.symbol,
      spot: instrument.spot,
      changePct: instrument.changePct,
      lotSize: instrument.lotSize,
      ivPct,
      view,
      targetPrice,
      lowerLimit,
      upperLimit,
      expiryLabel,
      daysToExpiry,
      strategiesSummary: strategies.map((s) => ({
        name: s.name,
        riskTier: s.riskTier,
        directionType: s.directionType,
        netCashflowTotalInr: s.netCashflowTotal,
        isCredit: s.isCredit,
        maxProfitInr: s.maxProfitInr ?? 'Unlimited',
        maxLossInr: s.maxLossInr ?? 'Unlimited',
        breakevens: s.breakevens,
        popPct: s.probabilityOfProfitPct,
        legs: s.legs.map(
          (l) => `${l.side} ${l.lots}x ${l.strike} ${l.optionType} @ ₹${l.bsPrice}`
        ),
      })),
    };
  }, [
    instrument,
    ivPct,
    view,
    targetPrice,
    lowerLimit,
    upperLimit,
    expiryLabel,
    daysToExpiry,
    strategies,
  ]);

  const sendMessage = useCallback(
    async (rawText: string, isInit = false) => {
      const trimmed = rawText.trim();
      if (!trimmed || loading) return;

      const userMsg: ChatMessage | null = isInit
        ? null
        : {
            id: `u-${Date.now()}`,
            role: 'user',
            text: trimmed,
            timestamp: new Date().toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          };

      if (userMsg) {
        setMessages((prev) => [...prev, userMsg]);
        setInput('');
      }

      setLoading(true);
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
            context: buildContextPayload(),
            marketContext: marketContextText,
          }),
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = (await res.json()) as {
          reply: string;
          next_step?: 'view' | 'target' | 'limits' | 'strategies' | 'qa';
          ui_patch?: UiPatchPayload | null;
          citations?: RagCitation[];
        };

        if (data.ui_patch) {
          onApplyUiPatch(data.ui_patch);
        }
        if (data.next_step) {
          setCurrentStep(data.next_step);
        }

        const botMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          timestamp: new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          citations: data.citations ?? [],
          suggestedStep: data.next_step,
        };
        setMessages((prev) => [...prev, botMsg]);

        if (autoSpeak && !isInit) {
          speakText(data.reply);
        }
      } catch {
        // Resilient local fallback if Python RAG backend is offline
        const fallbackReply = isInit
          ? `NIFTY 50 is currently trading at ₹25,666.70 (-0.90%) with implied volatility around 14.2%. What is your market view right now — Bullish (Above), Bearish (Below), Big Move Either Way, or Neutral & Range Bound (Between)?`
          : `I computed Black-Scholes strategies for ${instrument.symbol} (₹${instrument.spot.toLocaleString('en-IN')}) in the panel on the left. Start the ChromaDB RAG server (` +
            '`backend/rag_server.py`' +
            `) for live book citations and Gemini voice explanations.`;

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: fallbackReply,
            timestamp: new Date().toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [
      loading,
      messages,
      buildContextPayload,
      marketContextText,
      onApplyUiPatch,
      autoSpeak,
      speakText,
      instrument.symbol,
      instrument.spot,
    ]
  );

  // Initial greeting telling user where NIFTY currently is and asking for view
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    void sendMessage('__INIT__', true);
  }, [sendMessage]);

  // Handle prompts triggered from strategy cards ("Ask Voice AI in ₹")
  useEffect(() => {
    if (!pendingPrompt) return;
    const p = pendingPrompt;
    onClearPendingPrompt();
    void sendMessage(p);
  }, [pendingPrompt, onClearPendingPrompt, sendMessage]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const toggleVoiceInput = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setMessages((prev) => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          role: 'assistant',
          text: 'Your browser does not support Web Speech Recognition. You can type your view or question below, and I can still speak responses aloud.',
          timestamp: new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
      return;
    }

    stopSpeaking();
    const recognition = new RecognitionCtor();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;

    let finalTranscript = '';

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalTranscript += res[0].transcript + ' ';
        } else {
          interim += res[0].transcript;
        }
      }
      setInterimText((finalTranscript + interim).trim());
    };

    recognition.onerror = () => {
      setIsListening(false);
      setInterimText('');
    };

    recognition.onend = () => {
      setIsListening(false);
      const spoken = finalTranscript.trim();
      setInterimText('');
      if (spoken) {
        void sendMessage(spoken);
      }
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const handleReset = () => {
    stopSpeaking();
    setMessages([]);
    setCurrentStep('view');
    void sendMessage('__INIT__', true);
  };

  const quickChips =
    currentStep === 'view'
      ? [
          'Bullish on NIFTY',
          'Bearish on NIFTY',
          'Expecting a big move either way',
          'Neutral and range bound',
        ]
      : currentStep === 'target'
        ? [
            `Target price ${Math.round(instrument.spot * (view === 'bearish' ? 0.98 : 1.02))}`,
            `Target price ${Math.round(instrument.spot * (view === 'bearish' ? 0.965 : 1.035))}`,
            'Explain Iron Condor from the book in INR',
          ]
        : currentStep === 'limits'
          ? [
              `Between ${Math.round(instrument.spot - 250)} and ${Math.round(instrument.spot + 250)}`,
              `Between ${Math.round(instrument.spot - 400)} and ${Math.round(instrument.spot + 400)}`,
              'Explain Butterfly spread example in INR',
            ]
          : [
              'Explain Iron Condor from the book in INR',
              'Explain Butterfly spread example in INR',
              'Why is TITAN share going up in price?',
              'Why does implied volatility spike before Budget?',
            ];

  const stepLabels = [
    { key: 'spot', label: '1. NIFTY Spot', active: true },
    { key: 'view', label: '2. View', active: currentStep !== 'view' || messages.length > 0 },
    {
      key: 'bounds',
      label: '3. Target/Limits',
      active: currentStep === 'target' || currentStep === 'limits' || currentStep === 'strategies' || currentStep === 'qa',
    },
    {
      key: 'strat',
      label: '4. 3 Risk Tiers',
      active: currentStep === 'strategies' || currentStep === 'qa',
    },
  ];

  return (
    <aside
      aria-label="Voice Options Strategy Chatbot"
      className="rounded-2xl bg-[#0F172A] border border-slate-800 shadow-xl flex flex-col h-[760px] overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-slate-800 bg-slate-900/90 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-display text-sm font-bold text-white truncate">
                  Follow Voice AI
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold ${
                    ragStatus.online
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/25'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      ragStatus.online ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                    }`}
                  />
                  {ragStatus.online
                    ? `ChromaDB RAG (${ragStatus.vectorCount})`
                    : 'Local Mode'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Black-Scholes Strategist · Book RAG in INR
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (autoSpeak) stopSpeaking();
                setAutoSpeak((v) => !v);
              }}
              title={autoSpeak ? 'Mute auto voice reply' : 'Enable voice reply'}
              className={`p-2 rounded-lg border text-xs transition-colors ${
                autoSpeak
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleReset}
              title="Restart guided strategy flow"
              className="p-2 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:text-white transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Guided Flow Stepper */}
        <div className="grid grid-cols-4 gap-1.5">
          {stepLabels.map((s) => (
            <div
              key={s.key}
              className={`text-center py-1 px-1.5 rounded-md text-[10px] font-mono truncate border ${
                s.active
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-500'
              }`}
            >
              {s.label}
            </div>
          ))}
        </div>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#0B101B]/60">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const citationsOpen = expandedCitations[msg.id] ?? false;

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                  isUser
                    ? 'bg-emerald-500 text-[#080D1A] font-medium rounded-br-sm'
                    : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-sm'
                }`}
              >
                <div className="whitespace-pre-wrap">{msg.text}</div>

                {!isUser && (
                  <div className="mt-2 pt-1.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                    <span>{msg.timestamp}</span>
                    <div className="flex items-center gap-2">
                      {msg.citations && msg.citations.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCitations((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-mono"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>{msg.citations.length} RAG Refs</span>
                          {citationsOpen ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => (isSpeaking ? stopSpeaking() : speakText(msg.text))}
                        className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-mono"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>{isSpeaking ? 'Stop' : 'Speak'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* ChromaDB RAG Book Citations */}
              {!isUser && msg.citations && msg.citations.length > 0 && citationsOpen && (
                <div className="mt-1.5 max-w-[92%] space-y-1.5">
                  {msg.citations.map((cit, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-slate-900/95 border border-sky-500/25 p-2.5 text-[11px] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sky-300 truncate">
                          {cit.bookTitle} · p.{cit.page}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 shrink-0">
                          {cit.currencyNote}
                        </span>
                      </div>
                      <p className="text-slate-400 leading-snug line-clamp-3">
                        {cit.excerpt}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex items-start">
            <div className="rounded-2xl rounded-bl-sm bg-slate-900 border border-slate-800 px-3.5 py-2.5 text-xs text-slate-400 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
              <span>Querying ChromaDB books &amp; Black-Scholes model...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Contextual Quick Chips */}
      <div className="px-3.5 py-2 border-t border-slate-800/80 bg-slate-900/60 flex items-center gap-1.5 overflow-x-auto">
        {quickChips.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => void sendMessage(chip)}
            className="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-200 whitespace-nowrap shrink-0 transition-colors"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Voice + Text Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="p-3 border-t border-slate-800 bg-slate-900 space-y-2"
      >
        {isListening && (
          <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-[11px] text-rose-200">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
              <span>Listening (en-IN): {interimText || 'Speak your view, target, or question...'}</span>
            </span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleVoiceInput}
            aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
            className={`p-2.5 rounded-xl border transition-all shrink-0 ${
              isListening
                ? 'bg-rose-500 text-white border-rose-400 shadow-lg shadow-rose-500/30'
                : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25'
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Speak or ask: 'Explain Butterfly in INR' or 'Why is TITAN rising?'"
            className="flex-1 bg-[#080D1A] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/60"
          />

          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="p-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#080D1A] font-bold transition-colors shrink-0"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </aside>
  );
}
