import React, { useState, useRef, useEffect } from 'react';
import { 
  Play, 
  BrainCircuit, 
  FileText, 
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


export default function App() {
  const [urlInput, setUrlInput] = useState('');
  const [videoId, setVideoId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('summary');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { role: 'ai', text: 'Welcome to Zeta AI! Ask me to explain concepts, clarify doubts, or quiz you on this video.' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef(null);

  // Auto-scroll chat
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages]);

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

  const handleProcessVideo = (e) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    
    const id = extractVideoId(urlInput);
    if (id) {
      setIsLoading(true);
      setTimeout(() => {
        setVideoId(id);
        setIsLoading(false);
      }, 1500);
    } else {
      alert('Please enter a valid YouTube URL');
    }
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const userMsg = chatInput;
    setChatMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setChatInput('');

    setTimeout(() => {
      setChatMessages(prev => [...prev, { 
        role: 'ai', 
        text: `Synthesizing context for "${userMsg}"... Here is a detailed breakdown based on the video's transcript.` 
      }]);
    }, 1000);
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between">
          <div 
            className="flex items-center gap-3 cursor-pointer group"
            onClick={resetWorkspace}
          >
            <div className="bg-gradient-to-br from-rose-500 to-orange-500 p-2.5 rounded-xl shadow-lg shadow-rose-500/20 group-hover:shadow-rose-500/40 transition-all duration-300 transform group-hover:scale-105">
              <BrainCircuit className="text-white" size={22} />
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 relative z-10">
        
        {!videoId ? (
          /* Landing / Input Section */
          <div className="min-h-[65vh] flex flex-col items-center justify-center animate-in fade-in zoom-in-95 duration-700">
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
                      <RefreshCw className="animate-spin" size={22} /> Analyzing...
                    </>
                  ) : (
                    <>
                      <Sparkles size={22} /> Generate UI
                    </>
                  )}
                </button>
              </form>
            </div>
            
            <div className="mt-14 flex flex-wrap justify-center gap-6 sm:gap-10 text-zinc-500 dark:text-zinc-400 text-sm font-bold tracking-wide uppercase">
              <div className="flex items-center gap-2"><FileText size={18} className="text-rose-400"/> Auto Summaries</div>
              <div className="flex items-center gap-2"><MessageSquare size={18} className="text-orange-400"/> AI Chat Tutor</div>
              <div className="flex items-center gap-2"><Layers size={18} className="text-amber-400"/> Flashcard Decks</div>
            </div>
          </div>
        ) : (
          
          /* Workspace Section */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in slide-in-from-bottom-8 duration-700">
            
            {/* Left Column: Video */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <div className="bg-zinc-950 rounded-[2rem] overflow-hidden shadow-2xl shadow-rose-900/10 aspect-video ring-1 ring-white/10 relative group">
                <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent pointer-events-none"></div>
                <iframe
                  width="100%"
                  height="100%"
                  src={`https://www.youtube.com/embed/${videoId}?autoplay=1`}
                  title="YouTube video player"
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full relative z-10"
                ></iframe>
              </div>
              <div className="bg-white/60 dark:bg-zinc-900/60 backdrop-blur-xl p-6 rounded-[2rem] border border-white/50 dark:border-zinc-800 shadow-sm">
                <h2 className="font-bold text-xl text-zinc-900 dark:text-zinc-100 line-clamp-2 leading-tight">
                  Source Document Context Connected
                </h2>
                <div className="mt-4 flex items-center gap-3">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                  </span>
                  <p className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">
                    Neural Engine Active Sync
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: AI Tools (Frosted Glass Panel) */}
            <div className="lg:col-span-7 flex flex-col bg-white/70 dark:bg-zinc-900/70 backdrop-blur-2xl rounded-[2rem] border border-white/50 dark:border-zinc-800 shadow-xl shadow-rose-900/5 overflow-hidden h-[calc(100vh-8rem)] min-h-[600px]">
              
              {/* Tabs Header */}
              <div className="flex border-b border-zinc-200/50 dark:border-zinc-800/50 bg-white/30 dark:bg-zinc-950/30 p-3 gap-2 overflow-x-auto no-scrollbar">
                {[
                  { id: 'summary', icon: FileText, label: 'Summary' },
                  { id: 'transcript', icon: List, label: 'Transcript' },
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
                
                {/* 1. SUMMARY TAB */}
                {activeTab === 'summary' && (
                  <div className="p-6 md:p-8 animate-in fade-in slide-in-from-right-4 duration-300">
                    <div className="flex items-center gap-4 mb-8">
                      <div className="bg-gradient-to-br from-rose-100 to-orange-100 dark:from-rose-900/30 dark:to-orange-900/30 p-3 rounded-2xl text-rose-600 dark:text-rose-400 shadow-inner">
                        <Sparkles size={24} />
                      </div>
                      <h3 className="text-2xl font-black text-zinc-800 dark:text-zinc-100 tracking-tight">Key Takeaways</h3>
                    </div>
                    <ul className="space-y-4">
                      {MOCK_SUMMARY.map((point, idx) => (
                        <li key={idx} className="flex gap-5 p-5 rounded-2xl bg-white/40 dark:bg-zinc-800/40 hover:bg-white/80 dark:hover:bg-zinc-800/80 border border-white/40 dark:border-zinc-700/30 shadow-sm transition-all duration-300 group">
                          <span className="flex-shrink-0 flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-rose-500 to-orange-500 text-white font-bold text-sm shadow-md group-hover:scale-110 transition-transform">
                            {idx + 1}
                          </span>
                          <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed font-medium pt-1">{point}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* 2. TRANSCRIPT TAB */}
                {activeTab === 'transcript' && (
                  <div className="p-4 md:p-6 animate-in fade-in slide-in-from-right-4 duration-300">
                    <div className="flex items-center justify-between mb-6 px-3">
                       <h3 className="font-bold text-xl text-zinc-800 dark:text-zinc-100">Interactive Transcript</h3>
                       <button className="text-sm font-bold text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/30 px-4 py-2 rounded-xl hover:bg-orange-100 dark:hover:bg-orange-900/50 transition-colors">
                         Export .txt
                       </button>
                    </div>
                    <div className="space-y-2">
                      {MOCK_TRANSCRIPT.map((item, idx) => (
                        <div key={idx} className="flex gap-4 p-4 rounded-2xl hover:bg-white/60 dark:hover:bg-zinc-800/60 cursor-pointer group transition-all duration-200">
                          <span className="text-sm font-mono text-rose-400/80 font-bold pt-0.5 w-12 flex-shrink-0 group-hover:text-rose-500 dark:group-hover:text-rose-400">
                            {item.time}
                          </span>
                          <p className="text-zinc-600 dark:text-zinc-400 text-[15px] font-medium leading-relaxed group-hover:text-zinc-900 dark:group-hover:text-zinc-100 transition-colors">
                            {item.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. CHAT TAB */}
                {activeTab === 'chat' && (
                  <div className="flex flex-col h-full animate-in fade-in slide-in-from-right-4 duration-300">
                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                      {chatMessages.map((msg, idx) => (
                        <div key={idx} className={`flex gap-4 max-w-[85%] ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}>
                          <div className={`flex-shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center shadow-md ${
                            msg.role === 'user' 
                              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900' 
                              : 'bg-gradient-to-br from-rose-500 to-orange-500 text-white'
                          }`}>
                            {msg.role === 'user' ? <span className="text-sm font-bold">You</span> : <BrainCircuit size={20} />}
                          </div>
                          <div className={`p-5 rounded-[1.5rem] text-[15px] font-medium leading-relaxed shadow-sm ${
                            msg.role === 'user' 
                              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-tr-sm' 
                              : 'bg-white dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200 rounded-tl-sm border border-zinc-100 dark:border-zinc-700/50'
                          }`}>
                            {msg.text}
                          </div>
                        </div>
                      ))}
                      <div ref={chatEndRef} />
                    </div>
                    
                    <div className="p-5 bg-white/50 dark:bg-zinc-900/50 backdrop-blur-md border-t border-zinc-200/50 dark:border-zinc-800/50">
                      <form onSubmit={handleSendMessage} className="relative flex items-center">
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder="Ask Zeta anything about this topic..."
                          className="w-full pl-6 pr-14 py-4 bg-white dark:bg-zinc-950 border-2 border-transparent focus:border-rose-300 dark:focus:border-rose-900/50 rounded-2xl text-[15px] font-medium focus:outline-none focus:ring-4 focus:ring-rose-500/10 transition-all dark:text-white shadow-inner"
                        />
                        <button 
                          type="submit"
                          disabled={!chatInput.trim()}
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
                          {MOCK_FLASHCARDS.length} Cards Generated
                        </span>
                     </div>
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 auto-rows-max pb-8">
                       {MOCK_FLASHCARDS.map((card) => (
                         <Flashcard key={card.id} card={card} />
                       ))}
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