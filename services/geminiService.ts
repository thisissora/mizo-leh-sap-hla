
import { GoogleGenAI, Type } from "@google/genai";
import { Song, SearchResult } from "../types";

const apiKey = import.meta.env.VITE_GEMINI_API_KEY;

if (!apiKey) {
  throw new Error("VITE_GEMINI_API_KEY is missing");
}

const ai = new GoogleGenAI({ apiKey });


export async function fetchLyrics(query: string, isGeneration: boolean = false): Promise<SearchResult> {
  const modelName = 'gemini-3-flash-preview';
  
  const systemInstruction = isGeneration 
    ? "You are a professional songwriter. Write original, high-quality song lyrics based on the user's prompt. Include metadata like potential genre and mood."
    : "You are a music encyclopedia. Provide the accurate lyrics for the requested song. If you use external search to verify, provide links. Return the data in a clean structured format.";

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: "Song title" },
      artist: { type: Type.STRING, description: "Artist name (or 'Original' if generated)" },
      album: { type: Type.STRING, description: "Album name" },
      year: { type: Type.STRING, description: "Release year" },
      lyrics: { type: Type.STRING, description: "The full lyrics with proper line breaks" },
      meaning: { type: Type.STRING, description: "A brief summary of the song's meaning or story" },
      genre: { type: Type.STRING, description: "Musical genre" },
      mood: { type: Type.STRING, description: "Emotional mood of the song" },
    },
    required: ["title", "artist", "lyrics"],
  };

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: isGeneration 
        ? `Generate lyrics for: ${query}` 
        : `Find lyrics for: ${query}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        tools: isGeneration ? [] : [{ googleSearch: {} }],
      },
    });

    const songData: Song = JSON.parse(response.text);
    
    // Extract grounding links if search was used
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    const links = groundingChunks?.map((chunk: any) => ({
      title: chunk.web?.title || "Source",
      uri: chunk.web?.uri || ""
    })).filter((link: any) => link.uri !== "") || [];

    return {
      songs: [songData],
      groundingLinks: links
    };
  } catch (error) {
    console.error("Error fetching from Gemini:", error);
    throw error;
  }
}

export async function fetchPopularSearches(): Promise<{ title: string; artist: string }[]> {
  const modelName = 'gemini-3-flash-preview';
  
  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: "What are the top 6 most searched or trending song lyrics right now? Provide the song title and artist.",
      config: {
        systemInstruction: "You are a music trend expert. Identify currently trending songs. Return a list of song titles and artists in JSON format.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              artist: { type: Type.STRING },
            },
            required: ["title", "artist"],
          },
        },
        tools: [{ googleSearch: {} }],
      },
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("Error fetching popular searches:", error);
    return [
      { title: "Flowers", artist: "Miley Cyrus" },
      { title: "Cruel Summer", artist: "Taylor Swift" },
      { title: "Vampire", artist: "Olivia Rodrigo" },
      { title: "Paint The Town Red", artist: "Doja Cat" },
    ];
  }
}
