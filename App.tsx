
import React, { useState, useEffect, useRef } from 'react';
import { Search, Music, Sparkles, History, Loader2, Share2, Copy, Check, ExternalLink, TrendingUp, XCircle } from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';
import { Song, SearchResult } from './types';
import { fetchLyrics, fetchPopularSearches } from './services/geminiService';
import { SongCard } from './components/SongCard';

const App: React.FC = () => {
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [history, setHistory] = useState<Song[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sources, setSources] = useState<{title: string, uri: string}[]>([]);
  const [popularSearches, setPopularSearches] = useState<{ title: string; artist: string }[]>([]);
  
  // Ref to track the current search request for cancellation
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const loadTrends = async () => {
      const trends = await fetchPopularSearches();
      setPopularSearches(trends);
    };
    loadTrends();
  }, []);

  const cancelSearch = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
    setIsGenerating(false);
  };

  const handleSearch = async (e?: React.FormEvent, forceGenerate: boolean = false, customQuery?: string) => {
    if (e) e.preventDefault();
    const searchQuery = customQuery || query;
    if (!searchQuery.trim()) return;

    // Cancel any existing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Initialize new controller
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    if (customQuery) setQuery(customQuery);
    if (forceGenerate) setIsGenerating(true);

    try {
      const result = await fetchLyrics(searchQuery, forceGenerate);
      
      // Check if we've been aborted before updating state
      if (controller.signal.aborted) return;

      if (result.songs.length > 0) {
        const newSong = result.songs[0];
        setCurrentSong(newSong);
        setHistory(prev => {
          const exists = prev.find(s => s.title === newSong.title && s.artist === newSong.artist);
          if (exists) return prev;
          return [newSong, ...prev].slice(0, 10);
        });
        setSources(result.groundingLinks || []);
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.log('Search cancelled by user');
      } else {
        console.error(error);
        alert("Failed to find lyrics. Please try again.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
        setIsGenerating(false);
        abortControllerRef.current = null;
      }
    }
  };

  const copyToClipboard = () => {
    if (!currentSong) return;
    navigator.clipboard.writeText(`${currentSong.title} - ${currentSong.artist}\n\n${currentSong.lyrics}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-black text-zinc-100 flex flex-col md:flex-row">
      {/* Sidebar - Desktop */}
      <aside className="w-full md:w-80 border-r border-zinc-800 bg-zinc-950/50 backdrop-blur-xl flex flex-col h-screen sticky top-0 overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2 bg-indigo-600 rounded-lg shadow-lg shadow-indigo-500/20">
              <Music className="text-white" size={24} />
            </div>
            <h1 className="text-xl font-bold tracking-tight">Lyricist AI</h1>
          </div>

          <form onSubmit={(e) => handleSearch(e)} className="relative mb-6">
            <input
              type="text"
              placeholder="Song title or artist..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-3 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all placeholder:text-zinc-600"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={isLoading}
            />
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
          </form>

          <div className="flex flex-col gap-2 mb-8">
            {!isLoading ? (
              <>
                <button
                  onClick={() => handleSearch(undefined, false)}
                  disabled={!query.trim()}
                  className="flex items-center justify-center gap-2 bg-zinc-100 text-black font-semibold py-2.5 rounded-xl hover:bg-white transition-all disabled:opacity-50"
                >
                  <Search size={18} />
                  Search Lyrics
                </button>
                <button
                  onClick={() => handleSearch(undefined, true)}
                  disabled={!query.trim()}
                  className="flex items-center justify-center gap-2 bg-indigo-600 text-white font-semibold py-2.5 rounded-xl hover:bg-indigo-500 transition-all disabled:opacity-50"
                >
                  <Sparkles size={18} />
                  Generate Original
                </button>
              </>
            ) : (
              <button
                onClick={cancelSearch}
                className="flex items-center justify-center gap-2 bg-zinc-800 text-white font-semibold py-2.5 rounded-xl hover:bg-red-900/40 hover:text-red-400 hover:border-red-900/50 border border-zinc-700 transition-all group"
              >
                <div className="relative">
                  <Loader2 className="animate-spin text-indigo-400 group-hover:opacity-0 transition-opacity" size={18} />
                  <XCircle className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity text-red-400" size={18} />
                </div>
                Cancel Search
              </button>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-2 text-zinc-400 text-xs font-bold uppercase tracking-widest px-1">
              <History size={14} />
              Recent Searches
            </div>
            <div className="space-y-3">
              {history.length === 0 ? (
                <p className="text-zinc-600 text-sm italic px-1">No history yet.</p>
              ) : (
                history.map((song, idx) => (
                  <SongCard 
                    key={`${song.title}-${idx}`} 
                    song={song} 
                    onClick={() => {
                      if (isLoading) return;
                      setCurrentSong(song);
                      setSources([]); 
                    }}
                    isActive={currentSong?.title === song.title}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        {!currentSong ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-gradient-to-b from-zinc-950 to-black overflow-y-auto">
            <div className="w-24 h-24 bg-zinc-900 rounded-3xl flex items-center justify-center mb-8 shadow-2xl rotate-3">
              <Music size={48} className="text-indigo-500" />
            </div>
            <h2 className="text-4xl md:text-5xl font-serif mb-6 tracking-tight">Discover the words <br/>behind the music</h2>
            <p className="text-zinc-400 max-w-lg mx-auto leading-relaxed text-lg mb-12">
              Explore global music history or generate new poetry with AI. 
              Find precisely what moves you.
            </p>

            {popularSearches.length > 0 && (
              <div className="w-full max-w-3xl">
                <div className="flex items-center justify-center gap-2 text-zinc-500 text-xs font-bold uppercase tracking-widest mb-6">
                  <TrendingUp size={14} />
                  Popular Right Now
                </div>
                <div className="flex flex-wrap justify-center gap-3 px-4">
                  {popularSearches.map((item, i) => (
                    <button
                      key={i}
                      disabled={isLoading}
                      onClick={() => handleSearch(undefined, false, `${item.title} ${item.artist}`)}
                      className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-full text-sm font-medium transition-all hover:scale-105 active:scale-95 flex flex-col items-center disabled:opacity-50"
                    >
                      <span className="text-white">{item.title}</span>
                      <span className="text-zinc-500 text-[10px]">{item.artist}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto lyrics-container p-6 md:p-12 lg:p-20 scroll-smooth">
            <div className="max-w-3xl mx-auto">
              {/* Song Header */}
              <div className="mb-12">
                <div className="flex flex-wrap items-center gap-3 mb-4">
                  {currentSong.genre && (
                    <span className="px-3 py-1 bg-zinc-800 text-zinc-300 text-[10px] font-bold uppercase rounded-full tracking-wider border border-zinc-700">
                      {currentSong.genre}
                    </span>
                  )}
                  {currentSong.mood && (
                    <span className="px-3 py-1 bg-indigo-900/30 text-indigo-300 text-[10px] font-bold uppercase rounded-full tracking-wider border border-indigo-800/50">
                      {currentSong.mood}
                    </span>
                  )}
                </div>
                <h1 className="text-5xl md:text-7xl font-serif font-black mb-4 tracking-tight leading-tight text-white">
                  {currentSong.title}
                </h1>
                <div className="flex items-center gap-4 text-xl md:text-2xl text-zinc-400 font-medium">
                  <span>{currentSong.artist}</span>
                  {currentSong.year && (
                    <>
                      <span className="w-1.5 h-1.5 bg-zinc-700 rounded-full" />
                      <span>{currentSong.year}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Tools Bar */}
              <div className="flex gap-3 mb-12 sticky top-0 py-4 bg-black/80 backdrop-blur-md z-10 border-b border-zinc-800/50">
                <button 
                  onClick={copyToClipboard}
                  className="flex items-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 rounded-lg text-sm transition-colors border border-zinc-800"
                >
                  {copied ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
                  {copied ? 'Copied' : 'Copy Lyrics'}
                </button>
                <button className="flex items-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 rounded-lg text-sm transition-colors border border-zinc-800">
                  <Share2 size={16} />
                  Share
                </button>
              </div>

              {/* Lyrics Content */}
              <div className="text-xl md:text-2xl leading-[1.9] font-medium whitespace-pre-wrap text-zinc-200 tracking-wide selection:bg-indigo-500/30">
                {currentSong.lyrics}
              </div>

              {/* Song Insight */}
              {currentSong.meaning && (
                <div className="mt-20 p-8 bg-zinc-900/50 rounded-3xl border border-zinc-800 shadow-xl">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-indigo-400 mb-4 flex items-center gap-2">
                    <Sparkles size={16} />
                    Behind the Song
                  </h3>
                  <p className="text-lg text-zinc-400 leading-relaxed italic">
                    "{currentSong.meaning}"
                  </p>
                </div>
              )}

              {/* Grounding Sources */}
              {sources.length > 0 && (
                <div className="mt-12 pb-12 border-t border-zinc-800 pt-8">
                  <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4">Verified Sources</h4>
                  <div className="flex flex-wrap gap-4">
                    {sources.map((src, i) => (
                      <a 
                        key={i} 
                        href={src.uri} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-sm text-indigo-400 hover:text-indigo-300 transition-colors"
                      >
                        <ExternalLink size={14} />
                        {src.title}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Floating Search for Mobile */}
      <div className="md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 w-[90%] z-50">
        <div className="bg-zinc-900/90 backdrop-blur-xl border border-zinc-700 p-4 rounded-2xl shadow-2xl flex gap-2">
           <input
              type="text"
              placeholder="Song title..."
              className="flex-1 bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-2 text-sm focus:outline-none"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={isLoading}
            />
            {!isLoading ? (
              <button 
                onClick={() => handleSearch()}
                disabled={!query.trim()}
                className="p-2 bg-indigo-600 rounded-xl text-white disabled:opacity-50 active:scale-95 transition-transform"
              >
                <Search size={20} />
              </button>
            ) : (
              <button 
                onClick={cancelSearch}
                className="p-2 bg-red-600 rounded-xl text-white active:scale-95 transition-transform animate-in fade-in zoom-in duration-200"
              >
                <XCircle size={20} />
              </button>
            )}
        </div>
      </div>
      <Analytics />
    </div>
  );
};

export default App;
