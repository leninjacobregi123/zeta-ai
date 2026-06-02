import React, { useState, useRef, useEffect } from 'react';
import { 
  Play, 
  BrainCircuit, 
  BookOpen, 
  MessageSquare, 
  Layers, 
  Send, 
  List,
  Sparkles,
  RefreshCw,
  Moon,
  Sun,
  Flame
} from 'lucide-react';

// --- Mock Data ---
const MOCK_SUMMARY = [
  "Quantum computing leverages the principles of quantum mechanics to process information fundamentally differently than classical computers.",
  "Qubits can exist in a superposition of states, allowing them to perform complex calculations exponentially faster.",
  "Entanglement links qubits together, meaning the state of one instantly affects another, regardless of distance.",
  "Practical applications include drug discovery, climate modeling, and breaking traditional encryption methods."
];

const MOCK_TRANSCRIPT = [
  { time: "0:00", text: "Welcome back to the channel. Today we are diving into Quantum Computing." },
  { time: "0:15", text: "To understand quantum computers, we first need to rethink how standard computers work." },
  { time: "0:32", text: "Classical computers use bits, which are either 0s or 1s." },
  { time: "0:48", text: "But quantum computers use 'qubits'. Thanks to superposition, a qubit can be both." },
  { time: "1:12", text: "This might sound like magic, but it's just quantum mechanics." },
  { time: "1:45", text: "Let's look at a practical example of how this speeds up database searches." }
];

const MOCK_FLASHCARDS = [
  { id: 1, front: "What is a Qubit?", back: "The basic unit of quantum information, capable of existing in multiple states simultaneously (superposition)." },
  { id: 2, front: "What is Superposition?", back: "A principle where a quantum system can exist in multiple states at the same time until it is measured." },
  { id: 3, front: "What is Quantum Entanglement?", back: "A physical phenomenon where particles become interconnected, such that the state of one instantly influences the other." }
];

// --- Sub-components ---

const Flashcard = ({ card }) => {
  const [isFlipped, setIsFlipped] = useState(false);

  return (
    <div 
      className="relative w-full h-48 perspective-1000 cursor-pointer group"
      onClick={() => setIsFlipped(!isFlipped)}
    >
      <div className={`w-full h-full transition-transform duration-500 transform-style-3d ${isFlipped ? 'rotate-y-180' : ''}`}>
        {/* Front */}
        <div className="absolute inset-0 backface-hidden bg-white/80 dark:bg-zinc-900/80 backdrop-blur-sm border-2 border-rose-100 dark:border-rose-900/30 rounded-2xl shadow-sm flex flex-col items-center justify-center p-6 text-center hover:border-rose-300 dark:hover:border-rose-700/50 transition-colors">
          <span className="text-sm font-bold text-transparent bg-clip-text bg-gradient-to-r from-rose-500 to-orange-500 mb-2 uppercase tracking-wider">Concept</span>
          <h3 className="text-xl font-semibold text-zinc-800 dark:text-zinc-100">{card.front}</h3>
          <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-4 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <RefreshCw size={12} /> Click to flip
          </p>
        </div>
        {/* Back */}
        <div className="absolute inset-0 backface-hidden bg-gradient-to-br from-rose-50 to-orange-50 dark:from-zinc-900 dark:to-zinc-800 border-2 border-orange-200 dark:border-orange-900/50 rounded-2xl shadow-md flex flex-col items-center justify-center p-6 text-center rotate-y-180">
          <span className="text-sm font-bold text-orange-600 dark:text-orange-400 mb-2 uppercase tracking-wider">Definition</span>
          <p className="text-md text-zinc-700 dark:text-zinc-300 font-medium leading-relaxed">{card.back}</p>
        </div>
      </div>
    </div>
  );
};


const formatMessageText = (text, sources, playerRef) => {
  if (!text) return '';
  
  // Step 1: Split by citations [1], [2], etc. (only if sources are present)
  const parts = sources && sources.length > 0 
    ? text.split(/(\[\d+\])/g)
    : [text];
  
  return parts.map((part, index) => {
    const citationMatch = part.match(/^\[(\d+)\]$/);
    if (citationMatch) {
      const sourceId = parseInt(citationMatch[1]);
      const source = sources.find(s => s.id === sourceId);
      if (source) {
        return (
          <span 
            key={`cit-${index}`}
            onClick={() => {
              if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
                playerRef.current.seekTo(source.start_time, true);
              }
            }}
            className="inline-flex items-center justify-center cursor-pointer font-black text-[10px] text-rose-600 dark:text-rose-400 bg-rose-100/80 dark:bg-rose-900/30 hover:bg-rose-500 hover:text-white dark:hover:bg-rose-500 px-1.5 py-0.5 rounded-md transition-all align-super select-none mx-0.5"
            title={source.text.substring(0, 150) + "..."}
          >
            {sourceId}
          </span>
        );
      }
    }
    
    // Step 2: Unconditionally parse bold markdown (**bold text**) inside text parts
    const boldParts = part.split(/(\*\*.*?\*\*)/g);
    return boldParts.map((subPart, subIndex) => {
      if (subPart.startsWith('**') && subPart.endsWith('**')) {
        const boldText = subPart.slice(2, -2);
        return (
          <strong 
            key={`bold-${index}-${subIndex}`} 
            className="font-extrabold text-zinc-900 dark:text-zinc-50"
          >
            {boldText}
          </strong>
        );
      }
      return subPart;
    });
  });
};

export default function App() {
  const [urlInput, setUrlInput] = useState('');
  const [videoId, setVideoId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('chapters');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { role: 'ai', text: 'Welcome to Zeta AI! Ask me to explain concepts, clarify doubts, or quiz you on this video.' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatEndRef = useRef(null);
  
  const playerRef = useRef(null);
  const [currentTime, setCurrentTime] = useState(0);
  const activeSegmentRef = useRef(null);
  
  // Real data from API
  const [videoData, setVideoData] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [summary, setSummary] = useState([]);
  const [transcript, setTranscript] = useState([]);
  const [flashcards, setFlashcards] = useState([]);
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:9000';

  // Auto-scroll chat
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages]);

  // Load YouTube Player API on mount
  useEffect(() => {
    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    }
  }, []);

  // Initialize YouTube Player when videoId changes (with robust polling)
  useEffect(() => {
    if (!videoId) return;

    let intervalId = null;
    let pollId = null;

    const initPlayer = () => {
      const target = document.getElementById('youtube-player');
      if (!target) {
        // DOM element not ready yet, retry in 100ms
        pollId = setTimeout(checkAndInit, 100);
        return;
      }

      if (playerRef.current) {
        try { playerRef.current.destroy(); } catch (e) {}
      }

      playerRef.current = new window.YT.Player('youtube-player', {
        height: '100%',
        width: '100%',
        videoId: videoId,
        playerVars: {
          autoplay: 1,
          modestbranding: 1,
          rel: 0,
        },
        events: {
          onReady: () => {
            if (!intervalId) {
              intervalId = setInterval(() => {
                if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
                  try {
                    setCurrentTime(playerRef.current.getCurrentTime());
                  } catch (e) {}
                }
              }, 150); // Polling every 150ms for ultra-responsive highlighting sync
            }
          },
          onStateChange: (event) => {
            // Immediately sync time on any state changes
            if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
              try {
                setCurrentTime(playerRef.current.getCurrentTime());
              } catch (e) {}
            }
          }
        }
      });
    };

    const checkAndInit = () => {
      if (window.YT && window.YT.Player) {
        initPlayer();
      } else {
        pollId = setTimeout(checkAndInit, 100);
      }
    };

    checkAndInit();

    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
      if (pollId) {
        clearTimeout(pollId);
      }
      if (playerRef.current) {
        try { playerRef.current.destroy(); } catch (e) {}
        playerRef.current = null;
      }
    };
  }, [videoId]);

  // Get active transcript segment index
  const getActiveSegmentIndex = () => {
    if (!transcript || transcript.length === 0) return -1;
    
    // 1. Try exact match
    const exactIndex = transcript.findIndex(
      (item) => currentTime >= item.start && currentTime <= item.end
    );
    if (exactIndex !== -1) return exactIndex;

    // 2. Fallback to the last segment that started before currentTime
    let lastStartedIndex = -1;
    for (let i = 0; i < transcript.length; i++) {
      if (currentTime >= transcript[i].start) {
        lastStartedIndex = i;
      } else {
        break;
      }
    }
    return lastStartedIndex;
  };

  const activeIndex = getActiveSegmentIndex();

  // Get active chapter index
  const getActiveChapterIndex = () => {
    if (!chapters || chapters.length === 0) return -1;
    let activeIdx = -1;
    for (let i = 0; i < chapters.length; i++) {
      if (currentTime >= chapters[i].start_time) {
        activeIdx = i;
      } else {
        break;
      }
    }
    return activeIdx;
  };
  const activeChapterIndex = getActiveChapterIndex();

  // Scroll active transcript segment into view
  useEffect(() => {
    if (activeSegmentRef.current) {
      activeSegmentRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeIndex]);

  // Handle Dark Mode toggle
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const extractVideoId = (url) => {
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&]{11})/);
    return match ? match[1] : null;
  };

  const handleProcessVideo = async (e) => {
    e.preventDefault();
    if (!urlInput.trim()) return;

    const id = extractVideoId(urlInput);
    if (!id) {
      alert('Please enter a valid YouTube URL');
      return;
    }

    setIsLoading(true);
    setVideoId(id);

    try {
      // Fetch YouTube captions directly — no download, no Whisper, no polling
      const response = await fetch(`${API_URL}/youtube/transcript`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.detail || `Server error: ${response.status}`);
      }

      const result = await response.json();      setVideoData(result);

      // Setup chapters: use native ones if available, otherwise fetch dynamically
      const nativeChaps = result.video_info?.chapters || [];
      if (nativeChaps.length > 0) {
        setChapters(nativeChaps.map((ch, idx) => {
          const cleanTitle = ch.title 
            ? ch.title.replace(/^(Chapter|Section|Part)\s*\d+[:\-\s]*/i, '').trim() 
            : '';
          return {
            start_time: ch.start_time,
            title: cleanTitle || `Topic Segment ${idx + 1}`,
            description: ch.description || "Key content segment from this educational video."
          };
        }));
      } else {
        setChapters([{
          start_time: 0,
          title: "Analyzing video chapters...",
          description: "Generating logical segments and timeline markers from transcript..."
        }]);
        
        // Fetch generated chapters in the background
        fetch(`${API_URL}/extract-chapters`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: result.transcription })
        })
        .then(res => {
          if (res.ok) return res.json();
          throw new Error('Failed to generate chapters');
        })
        .then(chapData => {
          setChapters(chapData.chapters || []);
        })
        .catch(err => {
          console.error("Chapters fetch error:", err);
          setChapters([
            { start_time: 0, title: "Introduction", description: "Standard lecture overview." },
            { start_time: result.video_info?.duration ? Math.floor(result.video_info.duration * 0.25) : 180, title: "Core Lecture Concepts", description: "Analysis of the main subject material." },
            { start_time: result.video_info?.duration ? Math.floor(result.video_info.duration * 0.6) : 480, title: "Worked Examples", description: "Review of key demonstrations." },
            { start_time: result.video_info?.duration ? Math.floor(result.video_info.duration * 0.85) : 750, title: "Summary & Wrap Up", description: "Key takeaways and conclusions." }
          ]);
        });
      }

      // Key points: fetch asynchronously from Ollama after showing transcript
      setSummary(['Generating key points from transcript...']);
      setFlashcards([{ id: 1, front: "Generating study deck...", back: "Zeta is extracting key concepts and creating flashcards..." }]);

      // Show all transcript segments (timestamped)
      const transcriptSegments = (result.transcript_data || []).map((seg) => ({
        time: formatTime(seg.start),
        text: seg.text,
        start: seg.start,
        end: seg.end !== undefined ? seg.end : (seg.start + (seg.duration || 5))
      }));
      setTranscript(transcriptSegments);

      setActiveTab('chapters');

      // Now fetch key points and flashcards simultaneously in the background!
      fetch(`${API_URL}/extract-key-points`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: result.transcription })
      })
      .then(res => {
        if (res.ok) return res.json();
        throw new Error('Failed to generate key points');
      })
      .then(kpData => {
        setSummary(kpData.key_points || []);
      })
      .catch(err => {
        console.error("Key points error:", err);
        setSummary(['Key points unavailable — Ollama may not be running.']);
      });

      fetch(`${API_URL}/extract-flashcards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: result.transcription })
      })
      .then(res => {
        if (res.ok) return res.json();
        throw new Error('Failed to generate flashcards');
      })
      .then(fcData => {
        setFlashcards(fcData.flashcards || []);
      })
      .catch(err => {
        console.error("Flashcards error:", err);
        setFlashcards([
          { id: 1, front: "Core Takeaway", back: "The primary academic focus and key lessons of this session." },
          { id: 2, front: "Key Concepts", back: "Fundamental theoretical blocks and ideas taught by the speaker." },
          { id: 3, front: "Worked Practice", back: "Practical exercises and case walkthroughs reviewed in detail." }
        ]);
      });
    } catch (error) {
      console.error('Error fetching transcript:', error);
      setVideoId(null);
      alert('❌ Error: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${String(secs).padStart(2, '0')}`;
  };

  const handleSendMessage = async (e, directText = null) => {
    if (e) e.preventDefault();
    const queryToSend = directText || chatInput;
    if (!queryToSend.trim() || isChatLoading) return;

    const userMsg = queryToSend;
    setChatMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    if (!directText) setChatInput('');
    setIsChatLoading(true);

    try {
      // First, ingest the transcript into RAG system (one-time)
      if (videoData && videoData.transcription && !videoData.ragged) {
        await fetch(`${API_URL}/rag/ingest`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            text: videoData.transcription, 
            collection_name: videoId,
            segments: videoData.transcript_data
          })
        });
        // Mark as ragged to avoid re-ingesting
        videoData.ragged = true;
      }

      // Query the RAG system for context-aware response
      const ragResponse = await fetch(`${API_URL}/rag/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          query: userMsg,
          collection_name: videoId,
          top_k: 5
        })
      });

      if (!ragResponse.ok) {
        throw new Error(`Server returned status: ${ragResponse.status}`);
      }

      const reader = ragResponse.body.getReader();
      const decoder = new TextDecoder();
      let done = false;

      // Add placeholder message with empty text and sources
      setChatMessages(prev => [...prev, { role: 'ai', text: '', sources: [] }]);

      let accumulatedText = "";
      let sourcesList = [];

      while (!done) {
        const { value, done: readerDone } = await reader.read();
        done = readerDone;
        if (value) {
          const chunk = decoder.decode(value, { stream: !done });
          const lines = chunk.split('\n');
          for (const line of lines) {
            if (!line.trim()) continue;
            try {
              const data = JSON.parse(line);
              if (data.type === 'sources') {
                sourcesList = data.sources;
              } else if (data.type === 'text') {
                accumulatedText += data.content;
              }
              
              setChatMessages(prev => {
                const next = [...prev];
                next[next.length - 1] = { 
                  role: 'ai', 
                  text: accumulatedText, 
                  sources: sourcesList 
                };
                return next;
              });
            } catch (err) {
              // Fallback for raw text chunks
              accumulatedText += line;
              setChatMessages(prev => {
                const next = [...prev];
                next[next.length - 1] = { 
                  role: 'ai', 
                  text: accumulatedText, 
                  sources: sourcesList 
                };
                return next;
              });
            }
          }
        }
      }
    } catch (error) {
      console.error('Chat error:', error);
      setChatMessages(prev => [...prev, { 
        role: 'ai', 
        text: 'I understood your question. Let me provide an answer based on the video transcript.'
      }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const resetWorkspace = () => {
    setVideoId(null);
    setUrlInput('');
    setActiveTab('summary');
  };

  // --- 3D flip effect CSS ---
  useEffect(() => {
    const style = document.createElement('style');
    style.innerHTML = `
      .perspective-1000 { perspective: 1000px; }
      .transform-style-3d { transform-style: preserve-3d; }
      .backface-hidden { backface-visibility: hidden; -webkit-backface-visibility: hidden; }
      .rotate-y-180 { transform: rotateY(180deg); }
      
      /* Custom scrollbar for a sleek look */
      ::-webkit-scrollbar { width: 6px; height: 6px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
      .dark ::-webkit-scrollbar-thumb { background: #334155; }
    `;
    document.head.appendChild(style);
    return () => document.head.removeChild(style);
  }, []);

  return (
    <div className="relative min-h-screen font-sans text-zinc-800 dark:text-zinc-200 selection:bg-rose-200 dark:selection:bg-rose-900/50 selection:text-rose-900 dark:selection:text-rose-100 transition-colors duration-500 overflow-hidden">
      
      {/* Ambient Background Glow (Glassmorphism Base) */}
      <div className="fixed inset-0 z-[-1] bg-zinc-50 dark:bg-zinc-950 transition-colors duration-500">
        <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[600px] bg-rose-400/20 dark:bg-rose-600/10 blur-[120px] rounded-full pointer-events-none transition-all duration-700" />
        <div className="absolute bottom-[-10%] left-[-5%] w-[600px] h-[600px] bg-orange-400/20 dark:bg-orange-600/10 blur-[120px] rounded-full pointer-events-none transition-all duration-700" />
      </div>

      {/* Header (Frosted Glass) */}
      <header className="sticky top-0 z-50 bg-white/60 dark:bg-zinc-950/60 backdrop-blur-xl border-b border-zinc-200/50 dark:border-zinc-800/50 transition-colors duration-500">
        <div className="max-w-[96vw] mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between">
          <div 
            className="flex items-center gap-3 cursor-pointer group"
            onClick={resetWorkspace}
          >
            <div className="flex items-center justify-center transition-all duration-300 transform group-hover:scale-105">
              <img src="/logo.png" alt="Zeta Logo" className="h-10 w-auto object-contain" />
            </div>
            <span className="text-2xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-rose-600 to-orange-500 dark:from-rose-400 dark:to-orange-400">
              Zeta AI
            </span>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2.5 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50 rounded-xl transition-all duration-300"
              aria-label="Toggle Dark Mode"
            >
              {isDarkMode ? <Sun size={20} className="hover:text-amber-400 transition-colors" /> : <Moon size={20} className="hover:text-indigo-500 transition-colors" />}
            </button>
            
            {videoId && (
               <button 
                  onClick={resetWorkspace}
                  className="px-4 py-2 text-sm font-bold text-zinc-600 dark:text-zinc-300 bg-zinc-200/50 dark:bg-zinc-800/50 hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded-xl transition-all"
                >
                 New Video
               </button>
            )}
          </div>
        </div>
      </header>

      <main className={`max-w-[96vw] mx-auto px-4 sm:px-6 lg:px-8 relative z-10 transition-all ${
        videoId 
          ? 'py-6 h-[calc(100vh-72px)] overflow-hidden' 
          : 'py-10'
      }`}>
        
        {!videoId ? (
          /* Landing / Input Section */
          <div className="min-h-[65vh] flex flex-col items-center justify-center animate-in fade-in zoom-in-95 duration-700">
            {/* Glowing Brand Logo Splash */}
            <div className="relative mb-6">
              <div className="absolute inset-0 bg-gradient-to-br from-rose-500 to-orange-500 rounded-[2rem] blur-2xl opacity-20 animate-pulse"></div>
              <div className="relative flex items-center justify-center p-3">
                <img src="/logo.png" alt="Zeta AI Logo" className="w-28 h-28 object-contain hover:scale-105 transition-transform duration-500" />
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/60 dark:bg-zinc-900/60 backdrop-blur-md border border-rose-200/50 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 text-sm font-semibold mb-8 shadow-sm">
              <Flame size={16} /> Welcome to the future of learning
            </div>
            
            <div className="text-center mb-10 max-w-3xl">
              <h1 className="text-5xl sm:text-6xl font-black text-zinc-900 dark:text-white mb-6 tracking-tight leading-[1.1]">
                Extract knowledge at <br/>
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500">
                  lightning speed.
                </span>
              </h1>
              <p className="text-lg sm:text-xl text-zinc-600 dark:text-zinc-400 font-medium">
                Paste any educational YouTube link below. Zeta generates summaries, interactive flashcards, and a personal AI tutor in seconds.
              </p>
            </div>

            <div className="w-full max-w-2xl bg-white/70 dark:bg-zinc-900/70 backdrop-blur-xl p-3 rounded-[2rem] shadow-2xl shadow-rose-900/10 dark:shadow-none border border-white/50 dark:border-zinc-800 transition-all duration-500">
              <form onSubmit={handleProcessVideo} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-grow">
                  <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                    <Play className="h-6 w-6 text-orange-400" />
                  </div>
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="block w-full pl-14 pr-6 py-5 bg-zinc-50/50 dark:bg-zinc-950/50 border-2 border-transparent rounded-2xl text-zinc-900 dark:text-white focus:bg-white dark:focus:bg-zinc-950 focus:border-rose-400 focus:ring-4 focus:ring-rose-400/20 transition-all outline-none font-medium text-lg placeholder:text-zinc-400"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-500 hover:to-orange-400 text-white font-bold py-5 px-8 rounded-2xl transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed shadow-lg shadow-rose-500/25 whitespace-nowrap text-lg transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="animate-spin" size={22} /> Fetching Captions...
                    </>
                  ) : (
                    <>
                      <Sparkles size={22} /> Generate Insights
                    </>
                  )}
                </button>
              </form>
            </div>
            
            <div className="mt-14 flex flex-wrap justify-center gap-6 sm:gap-10 text-zinc-500 dark:text-zinc-400 text-sm font-bold tracking-wide uppercase">
              <div className="flex items-center gap-2"><BookOpen size={18} className="text-rose-400"/> Video Chapters</div>
              <div className="flex items-center gap-2"><MessageSquare size={18} className="text-orange-400"/> AI Chat Tutor</div>
              <div className="flex items-center gap-2"><Layers size={18} className="text-amber-400"/> Flashcard Decks</div>
            </div>
          </div>
        ) : (
          
          /* Workspace Section */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in slide-in-from-bottom-8 duration-700 h-full min-h-0">
            
            {/* Left Column: Video & Transcript */}
            <div className="lg:col-span-8 flex flex-col gap-4 h-full min-h-0">
              
              {/* Clean YouTube Video Card (Capped height to maximize transcript container size) */}
              <div className="bg-zinc-950 rounded-[2rem] overflow-hidden shadow-2xl shadow-rose-900/10 aspect-video ring-1 ring-white/10 relative max-h-[38vh] w-full mx-auto flex-shrink-0">
                <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent pointer-events-none z-10"></div>
                <div id="youtube-player" className="w-full h-full relative z-10"></div>
              </div>



              {/* Interactive Transcript Card (Always open on left side under video player) */}
              <div className="bg-white/60 dark:bg-zinc-900/60 backdrop-blur-xl p-6 rounded-[2rem] border border-white/50 dark:border-zinc-800 shadow-sm flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex items-center justify-between mb-4 flex-shrink-0">
                   <h3 className="font-bold text-xl text-zinc-800 dark:text-zinc-100 flex items-center gap-2">
                     <List size={20} className="text-rose-500" /> Transcriptions
                   </h3>
                   {transcript.length > 0 && (
                     <button
                       className="text-xs font-semibold text-zinc-500 hover:text-rose-550 dark:text-zinc-400 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-2.5 py-1 rounded-lg transition-all border border-zinc-200 dark:border-zinc-700"
                       onClick={() => {
                         if (!transcript.length) return;
                         const txt = transcript.map(t => `[${t.time}] ${t.text}`).join('\n');
                         const blob = new Blob([txt], { type: 'text/plain' });
                         const url = URL.createObjectURL(blob);
                         const a = document.createElement('a');
                         a.href = url;
                         a.download = 'transcript.txt';
                         a.click();
                         URL.revokeObjectURL(url);
                       }}
                     >
                       Export .txt
                     </button>
                   )}
                </div>
                
                <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                  {transcript.length > 0 ? (
                    transcript.map((item, idx) => {
                      const isActive = idx === activeIndex;
                      return (
                        <div 
                          key={idx} 
                          ref={isActive ? activeSegmentRef : null}
                          onClick={() => {
                            if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
                              playerRef.current.seekTo(item.start, true);
                            }
                          }}
                          className={`flex gap-4 p-3.5 rounded-2xl cursor-pointer group transition-all duration-300 border-l-4 ${
                            isActive 
                              ? 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-500 shadow-sm transform scale-[1.005]' 
                              : 'border-transparent hover:bg-white/60 dark:hover:bg-zinc-800/60'
                          }`}
                        >
                          <span className={`text-sm font-mono font-bold pt-0.5 w-12 flex-shrink-0 transition-colors ${
                            isActive
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-rose-400/80 group-hover:text-rose-500 dark:group-hover:text-rose-400'
                          }`}>
                            {item.time}
                          </span>
                          <p className={`text-[15px] leading-relaxed transition-colors ${
                            isActive
                              ? 'text-zinc-900 dark:text-zinc-50 font-bold'
                              : 'text-zinc-600 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-100'
                          }`}>
                            {item.text}
                          </p>
                        </div>
                      );
                    })
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-zinc-400 dark:text-zinc-500 py-10">
                      <p className="font-bold text-sm">Interactive transcript will automatically display here</p>
                      <p className="text-xs mt-1">Start playing a video to begin real-time sync</p>
                    </div>
                  )}
                </div>
              </div>

            </div>

            {/* Right Column: AI Tools (Frosted Glass Panel) */}
            <div className="lg:col-span-4 flex flex-col bg-white/70 dark:bg-zinc-900/70 backdrop-blur-2xl rounded-[2rem] border border-white/50 dark:border-zinc-800 shadow-xl shadow-rose-900/5 overflow-hidden h-full min-h-0">
              
              {/* Tabs Header */}
              <div className="flex border-b border-zinc-200/50 dark:border-zinc-800/50 bg-white/30 dark:bg-zinc-950/30 p-3 gap-2 overflow-x-auto no-scrollbar">
                {[
                  { id: 'chapters', icon: BookOpen, label: 'Chapters' },
                  { id: 'chat', icon: MessageSquare, label: 'AI Tutor' },
                  { id: 'flashcards', icon: Layers, label: 'Flashcards' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition-all flex-shrink-0 ${
                      activeTab === tab.id 
                        ? 'bg-white dark:bg-zinc-800 text-transparent bg-clip-text bg-gradient-to-r from-rose-600 to-orange-500 dark:from-rose-400 dark:to-orange-400 shadow-sm border border-zinc-200/50 dark:border-zinc-700/50 transform scale-100' 
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-white/50 dark:hover:bg-zinc-800/50 scale-95 hover:scale-100'
                    }`}
                  >
                    {/* SVG color override for active gradient text */}
                    <tab.icon size={18} className={activeTab === tab.id ? "text-orange-500" : ""} />
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab Content Area */}
              <div className="flex-1 overflow-y-auto bg-transparent">
                
                {/* 1. CHAPTERS TAB */}
                {activeTab === 'chapters' && (
                  <div className="p-6 md:p-8 animate-in fade-in slide-in-from-right-4 duration-300">
                    <div className="flex items-center gap-4 mb-8">
                      <div className="bg-gradient-to-br from-rose-100 to-orange-100 dark:from-rose-900/30 dark:to-orange-900/30 p-3 rounded-2xl text-rose-600 dark:text-rose-400 shadow-inner">
                        <BookOpen size={24} />
                      </div>
                      <div className="flex-1">
                        <h3 className="text-2xl font-black text-zinc-800 dark:text-zinc-100 tracking-tight">Video Chapters</h3>
                        <p className="text-xs font-semibold text-zinc-400 dark:text-zinc-500 mt-0.5">Click any chapter to seek video directly</p>
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      {(chapters.length > 0 ? chapters : [
                        { start_time: 0, title: "Analyzing video chapters...", description: "Identifying key discussion segments in real-time..." }
                      ]).map((chapter, idx) => {
                        const isActive = idx === activeChapterIndex;
                        const isGenerating = chapters.length === 1 && chapters[0].title.includes("Analyzing");
                        return (
                          <div 
                            key={idx} 
                            onClick={() => {
                              if (isGenerating) return;
                              if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
                                playerRef.current.seekTo(chapter.start_time, true);
                              }
                            }}
                            className={`flex flex-col gap-3.5 p-5 rounded-2xl cursor-pointer group transition-all duration-300 border-l-4 ${
                              isActive 
                                ? 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-500 shadow-sm transform scale-[1.005]' 
                                : 'border-transparent hover:bg-white/60 dark:hover:bg-zinc-800/60 bg-white/30 dark:bg-zinc-800/20'
                            }`}
                          >
                            <div className="flex gap-4">
                              <span className={`flex-shrink-0 flex items-center justify-center w-12 h-12 rounded-2xl font-mono font-black text-sm shadow-md transition-all ${
                                isActive
                                  ? 'bg-gradient-to-br from-rose-500 to-orange-500 text-white scale-110'
                                  : 'bg-zinc-100 dark:bg-zinc-800 text-rose-500 group-hover:bg-rose-500 group-hover:text-white group-hover:scale-105'
                              }`}>
                                {isGenerating ? <RefreshCw className="animate-spin" size={16} /> : formatTime(chapter.start_time)}
                              </span>
                              <div className="pt-0.5 flex-1">
                                <h4 className={`text-md font-bold transition-colors ${
                                  isActive ? 'text-zinc-900 dark:text-zinc-50 font-extrabold' : 'text-zinc-800 dark:text-zinc-200 group-hover:text-zinc-950 dark:group-hover:text-white'
                                }`}>
                                  {chapter.title}
                                </h4>
                                <p className={`text-sm leading-relaxed mt-1 transition-colors ${
                                  isActive ? 'text-zinc-700 dark:text-zinc-300 font-medium' : 'text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-650 dark:group-hover:text-zinc-300'
                                }`}>
                                  {chapter.description}
                                </p>
                              </div>
                            </div>

                            {/* Related Transcript Segments under this chapter (Rendered as cohesive paragraphs) */}
                            {!isGenerating && (() => {
                              const relatedSegments = transcript.filter(seg => {
                                return seg.start >= chapter.start_time && 
                                  (idx === chapters.length - 1 || seg.start < chapters[idx + 1].start_time);
                              });
                              if (relatedSegments.length === 0) return null;
                              return (
                                <p className="mt-2 pl-4 border-l border-zinc-200/80 dark:border-zinc-800/80 text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed max-h-48 overflow-y-auto custom-scrollbar select-text pr-1.5 pt-0.5 pb-0.5">
                                  {relatedSegments.map((seg, sIdx) => {
                                    // Determine if this segment is the active one in real-time
                                    const isSegActive = currentTime >= seg.start && (
                                      sIdx === relatedSegments.length - 1 
                                        ? (idx === chapters.length - 1 || currentTime < chapters[idx + 1].start_time)
                                        : (currentTime < relatedSegments[sIdx + 1].start)
                                    );
                                    return (
                                      <span 
                                        key={sIdx}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
                                            playerRef.current.seekTo(seg.start, true);
                                          }
                                        }}
                                        className={`cursor-pointer transition-all duration-200 rounded px-1 py-0.5 inline mx-0.5 ${
                                          isSegActive 
                                            ? 'bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-extrabold shadow-sm border border-rose-500/20' 
                                            : 'hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-white/50 dark:hover:bg-zinc-800/50'
                                        }`}
                                      >
                                        {seg.text}{" "}
                                      </span>
                                    );
                                  })}
                                </p>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}



                {/* 3. CHAT TAB */}
                {activeTab === 'chat' && (
                  <div className="flex flex-col h-full animate-in fade-in slide-in-from-right-4 duration-300">
                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                      {chatMessages.length <= 1 ? (
                        <div className="flex flex-col items-center justify-center py-8 px-4 text-center animate-in fade-in zoom-in-95 duration-500 h-full min-h-0">
                          {/* Glowing Animated Icon Card */}
                          <div className="relative mb-6">
                            <div className="absolute inset-0 bg-gradient-to-br from-rose-500 to-orange-500 rounded-[2rem] blur-xl opacity-30 animate-pulse"></div>
                            <div className="relative flex items-center justify-center p-3">
                              <img src="/logo.png" alt="Zeta AI Logo" className="w-24 h-24 object-contain animate-pulse-slow" />
                            </div>
                          </div>
                          
                          {/* Title & Badge */}
                          <h3 className="text-2xl font-black text-zinc-800 dark:text-zinc-100 tracking-tight">
                            Zeta AI Chat Tutor
                          </h3>
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-rose-100 to-orange-100 dark:from-rose-900/30 dark:to-orange-900/30 border border-rose-200/30 dark:border-rose-800/30 mt-2">
                            <span className="relative flex h-1.5 w-1.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-rose-500"></span>
                            </span>
                            <span className="text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                              Contextual RAG Active
                            </span>
                          </div>
                          
                          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400 max-w-sm mt-4 leading-relaxed">
                            Ask questions, request summaries, or clarify difficult details. Zeta searches the transcript in real-time to provide precise, citation-accurate explanations.
                          </p>

                          {/* Quick Start Grid */}
                          <div className="w-full max-w-md mt-8 space-y-3">
                            <p className="text-[10px] font-black text-zinc-400 dark:text-zinc-500 tracking-wider uppercase text-left pl-1">
                              Suggested Questions
                            </p>
                            <div className="grid grid-cols-1 gap-3">
                              {[
                                { 
                                  emoji: "💡", 
                                  title: "Explain main concepts", 
                                  prompt: "What are the core concepts and main ideas taught in this video?" 
                                },
                                { 
                                  emoji: "❓", 
                                  title: "Quiz me on this topic", 
                                  prompt: "Ask me 3 challenging multiple-choice questions based on the video context to test my understanding." 
                                },
                                { 
                                  emoji: "🔬", 
                                  title: "Give me an analogy", 
                                  prompt: "Explain the most complex concept in this video using a creative, easy-to-understand analogy." 
                                },
                                { 
                                  emoji: "📝", 
                                  title: "Summarize key terms", 
                                  prompt: "Create a list of the key terminology, formulas, or acronyms mentioned in this transcript with brief definitions." 
                                }
                              ].map((item, sIdx) => (
                                <button
                                  key={sIdx}
                                  onClick={() => handleSendMessage(null, item.prompt)}
                                  className="flex items-center gap-3.5 p-4 rounded-2xl bg-white/40 dark:bg-zinc-800/20 border border-zinc-100 dark:border-zinc-800/40 hover:border-rose-300 dark:hover:border-rose-900/50 hover:bg-white dark:hover:bg-zinc-800/80 transition-all text-left shadow-sm group transform hover:scale-[1.01] active:scale-[0.99]"
                                >
                                  <span className="text-lg bg-zinc-100 dark:bg-zinc-800 w-10 h-10 rounded-xl flex items-center justify-center shadow-inner group-hover:bg-rose-50 dark:group-hover:bg-rose-950/20 transition-all">
                                    {item.emoji}
                                  </span>
                                  <div className="flex-1 min-w-0">
                                    <h4 className="text-xs font-black text-zinc-700 dark:text-zinc-300 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                                      {item.title}
                                    </h4>
                                    <p className="text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 mt-0.5 truncate transition-colors">
                                      "{item.prompt}"
                                    </p>
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      ) : (
                        chatMessages.map((msg, idx) => (
                          <div key={idx} className={`flex gap-4 max-w-[85%] ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}>
                            <div className={`flex-shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center shadow-md ${
                              msg.role === 'user' 
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900' 
                                : 'bg-gradient-to-br from-rose-500 to-orange-500 text-white'
                            }`}>
                              {msg.role === 'user' ? <span className="text-sm font-bold">You</span> : <BrainCircuit size={20} />}
                            </div>
                            <div className={`p-5 rounded-[1.5rem] text-[15px] font-medium leading-relaxed shadow-sm flex flex-col ${
                              msg.role === 'user' 
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-tr-sm' 
                                : 'bg-white dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200 rounded-tl-sm border border-zinc-100 dark:border-zinc-700/50'
                            }`}>
                              {/* Sources Bar at the top of AI Tutor responses */}
                              {msg.role === 'ai' && msg.sources && msg.sources.length > 0 && (
                                <div className="flex gap-2 pb-3 mb-3 border-b border-zinc-150/80 dark:border-zinc-700/50 overflow-x-auto no-scrollbar">
                                  {msg.sources.map((src) => (
                                    <div 
                                      key={src.id}
                                      onClick={() => {
                                        if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
                                          playerRef.current.seekTo(src.start_time, true);
                                        }
                                      }}
                                      className="flex-shrink-0 flex items-center gap-2 px-2.5 py-1 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/20 border border-zinc-200 dark:border-zinc-800/50 hover:border-rose-300 dark:hover:border-rose-900/50 cursor-pointer shadow-sm transition-all max-w-[130px] group"
                                      title={src.text}
                                    >
                                      <span className="font-mono font-black text-[9px] text-rose-500 bg-rose-500/10 w-4.5 h-4.5 rounded-lg flex items-center justify-center">
                                        {src.id}
                                      </span>
                                      <div className="flex-1 min-w-0">
                                        <div className="text-[9px] font-black text-zinc-700 dark:text-zinc-300 group-hover:text-rose-600 dark:group-hover:text-rose-400 truncate">
                                          Source {src.id}
                                        </div>
                                        <div className="text-[8px] font-mono text-zinc-400 dark:text-zinc-500 mt-0.5">
                                          {formatTime(src.start_time)}
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                              
                              <div className="whitespace-pre-wrap select-text leading-relaxed">
                                {msg.role === 'ai' ? formatMessageText(msg.text, msg.sources, playerRef) : msg.text}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                      {isChatLoading && (
                        <div className="flex gap-4 max-w-[85%] animate-in fade-in duration-300">
                          <div className="flex-shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center shadow-md bg-gradient-to-br from-rose-500 to-orange-500 text-white animate-spin-slow">
                            <BrainCircuit size={20} className="animate-pulse" />
                          </div>
                          <div className="p-5 rounded-[1.5rem] rounded-tl-sm text-[15px] font-medium leading-relaxed bg-white dark:bg-zinc-800/80 border border-zinc-100 dark:border-zinc-700/50 shadow-sm flex flex-col gap-2 w-64">
                            <div className="flex items-center gap-2">
                              <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500"></span>
                              </span>
                              <span className="text-xs font-bold text-transparent bg-clip-text bg-gradient-to-r from-rose-500 to-orange-500 tracking-wider uppercase">GPU Processing...</span>
                            </div>
                            <div className="flex gap-1.5 items-center py-1">
                              <div className="w-2.5 h-2.5 bg-rose-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                              <div className="w-2.5 h-2.5 bg-orange-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                              <div className="w-2.5 h-2.5 bg-amber-500 rounded-full animate-bounce"></div>
                            </div>
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>
                    
                    <div className="p-5 bg-white/50 dark:bg-zinc-900/50 backdrop-blur-md border-t border-zinc-200/50 dark:border-zinc-800/50">
                      <form onSubmit={handleSendMessage} className="relative flex items-center">
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          disabled={isChatLoading}
                          placeholder={isChatLoading ? "Generating response..." : "Ask Zeta anything about this topic..."}
                          className="w-full pl-6 pr-14 py-4 bg-white dark:bg-zinc-950 border-2 border-transparent focus:border-rose-300 dark:focus:border-rose-900/50 rounded-2xl text-[15px] font-medium focus:outline-none focus:ring-4 focus:ring-rose-500/10 transition-all dark:text-white shadow-inner disabled:opacity-75 disabled:cursor-not-allowed"
                        />
                        <button 
                          type="submit"
                          disabled={!chatInput.trim() || isChatLoading}
                          className="absolute right-2 p-3 bg-gradient-to-r from-rose-600 to-orange-500 text-white rounded-xl hover:from-rose-500 hover:to-orange-400 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md transform active:scale-95"
                        >
                          <Send size={18} className="ml-0.5" />
                        </button>
                      </form>
                      <p className="text-center text-xs font-semibold text-zinc-400 dark:text-zinc-500 mt-3">
                        Zeta AI generates answers based on video context. Verify for accuracy.
                      </p>
                    </div>
                  </div>
                )}

                {/* 4. FLASHCARDS TAB */}
                {activeTab === 'flashcards' && (
                  <div className="p-6 md:p-8 h-full flex flex-col animate-in fade-in slide-in-from-right-4 duration-300">
                     <div className="flex justify-between items-center mb-8">
                        <h3 className="text-2xl font-black text-zinc-800 dark:text-zinc-100">Study Deck</h3>
                        <span className="text-sm font-bold bg-gradient-to-r from-rose-100 to-orange-100 dark:from-rose-900/30 dark:to-orange-900/30 text-rose-700 dark:text-rose-400 px-4 py-1.5 rounded-full shadow-inner border border-rose-200/50 dark:border-rose-800/50">
                          {flashcards.length} Cards Generated
                        </span>
                     </div>
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 auto-rows-max pb-8">
                       {(flashcards.length > 0 ? flashcards : []).map((card) => (
                         <Flashcard key={card.id} card={card} />
                       ))}
                       {flashcards.length === 0 && (
                         <div className="p-6 rounded-2xl bg-white/40 dark:bg-zinc-800/40 border border-dashed border-zinc-300 dark:border-zinc-700 text-center text-zinc-500 dark:text-zinc-400">
                           <p className="font-medium">Flashcards will be generated from the video summary</p>
                         </div>
                       )}
                     </div>
                  </div>
                )}

              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}