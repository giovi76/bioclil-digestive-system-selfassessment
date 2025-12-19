
import { GoogleGenAI, Modality } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Custom audio decoding as required by the documentation
export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

const PART_SPECIFIC_HINTS: Record<string, string> = {
  'Esophagus': 'A muscular tube that transports food and liquid from the mouth to the stomach through coordinated contractions called peristalsis.',
  'Peristalsis': 'The wave-like muscle contractions that move food through the digestive tract, starting in the esophagus and continuing through the intestines.',
  'Enzymes': 'Proteins that speed up chemical reactions in digestion, breaking down food into smaller molecules for absorption.',
  'Intestines': 'Organs (small and large) where most digestion and absorption of nutrients occur; the small intestine is especially important for absorbing nutrients.',
  'Villi': 'Tiny, finger-like projections in the small intestine that increase the surface area for efficient nutrient absorption.',
  'Liver': 'An organ that produces bile, helps process nutrients, and detoxifies harmful substances in the blood.',
  'Gallbladder': 'A small organ that stores bile produced by the liver and releases it into the small intestine to help digest fats.',
  'Amylase': 'An enzyme found in saliva and the pancreas that breaks down starch into sugars during digestion.',
};

export const generateDescription = async (term: string): Promise<string> => {
  const hint = PART_SPECIFIC_HINTS[term] || '';
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `You are a biology teacher. Explain what the part of the digestive system is based on this scientific definition: "${hint}".
               Use simple, clear English suitable for a BioCLIL student.
               Rules:
               1. CRITICAL: DO NOT mention the word "${term}" itself or any derivative in the explanation.
               2. Do not use very similar words that give it away immediately (e.g., if describing Villi, do not use "Villus").
               3. Provide exactly 2 clear, descriptive sentences.
               4. Focus on the biological function and structural characteristics provided in the definition.`,
  });
  return response.text || "Could not generate description.";
};

export const generateSpeech = async (text: string): Promise<string> => {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: `Read this clearly and professionally for a student: ${text}` }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("Audio generation failed");
  return base64Audio;
};
