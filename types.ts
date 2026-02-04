
export interface Song {
  title: string;
  artist: string;
  album?: string;
  year?: string;
  lyrics: string;
  meaning?: string;
  genre?: string;
  mood?: string;
}

export interface SearchResult {
  songs: Song[];
  groundingLinks?: { title: string; uri: string }[];
}
