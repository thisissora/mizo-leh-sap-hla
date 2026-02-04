
import React from 'react';
import { Song } from '../types';
import { Music, User, Calendar } from 'lucide-react';

interface SongCardProps {
  song: Song;
  onClick: () => void;
  isActive?: boolean;
}

export const SongCard: React.FC<SongCardProps> = ({ song, onClick, isActive }) => {
  return (
    <div 
      onClick={onClick}
      className={`p-4 rounded-xl cursor-pointer transition-all duration-300 border ${
        isActive 
          ? 'bg-zinc-800 border-zinc-600 shadow-lg shadow-black/40 scale-[1.02]' 
          : 'bg-zinc-900/50 border-zinc-800 hover:bg-zinc-800/80 hover:border-zinc-700'
      }`}
    >
      <h3 className="font-bold text-lg text-white truncate">{song.title}</h3>
      <div className="flex flex-col gap-1 mt-2 text-sm text-zinc-400">
        <div className="flex items-center gap-2">
          <User size={14} className="text-zinc-500" />
          <span className="truncate">{song.artist}</span>
        </div>
        {song.year && (
          <div className="flex items-center gap-2">
            <Calendar size={14} className="text-zinc-500" />
            <span>{song.year}</span>
          </div>
        )}
      </div>
    </div>
  );
};
