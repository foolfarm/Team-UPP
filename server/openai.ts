import OpenAI from "openai";
import fs from "fs";

// Reference: blueprint:javascript_openai
// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user

// Lazy initialization to avoid crash if API key is not set at startup
let openaiInstance: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY environment variable is not configured. Please add it to your deployment secrets.");
  }
  
  if (!openaiInstance) {
    openaiInstance = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  
  return openaiInstance;
}

export interface TranscriptionResult {
  text: string;
  duration: number;
}

export interface MeetingSummary {
  summary: string;
  keyPoints: string[];
  actionItems: string[];
}

/**
 * Transcribe audio file using OpenAI Whisper API
 * @param audioFilePath Path to audio file on disk
 * @returns Transcription text and duration
 */
export async function transcribeAudio(audioFilePath: string): Promise<TranscriptionResult> {
  try {
    const audioReadStream = fs.createReadStream(audioFilePath);

    const transcription = await getOpenAIClient().audio.transcriptions.create({
      file: audioReadStream,
      model: "whisper-1",
    });

    // Note: Whisper API doesn't return duration, we'll calculate it from file metadata
    return {
      text: transcription.text,
      duration: 0, // Duration will be calculated from audio file metadata
    };
  } catch (error) {
    const err = error as Error;
    throw new Error(`Failed to transcribe audio: ${err.message}`);
  }
}

/**
 * Generate meeting summary from transcription using GPT-5
 * Max 5000 characters as per requirements
 * @param transcription Full meeting transcription
 * @param meetingTitle Title of the meeting
 * @returns Structured summary with key points
 */
export async function generateMeetingSummary(
  transcription: string,
  meetingTitle: string
): Promise<MeetingSummary> {
  try {
    const prompt = `Sei un assistente esperto nella redazione di memo aziendali. Analizza la seguente trascrizione di una riunione e crea un riassunto professionale in italiano.

Titolo riunione: ${meetingTitle}

Trascrizione:
${transcription}

IMPORTANTE: Il riassunto deve essere massimo 5000 caratteri e deve includere:
1. Un riassunto generale della riunione (2-3 paragrafi)
2. I punti chiave discussi (elenco puntato)
3. Le azioni da intraprendere e decisioni prese (elenco puntato)

Rispondi in formato JSON con questa struttura:
{
  "summary": "Riassunto generale della riunione",
  "keyPoints": ["Punto chiave 1", "Punto chiave 2", ...],
  "actionItems": ["Azione 1", "Azione 2", ...]
}`;

    const response = await getOpenAIClient().chat.completions.create({
      model: "gpt-5",
      messages: [
        {
          role: "system",
          content: "Sei un assistente esperto nella redazione di memo e riassunti di riunioni professionali in italiano.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 8192,
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");

    // Ensure summary doesn't exceed 5000 characters
    let finalSummary = result.summary || "";
    const keyPoints = result.keyPoints || [];
    const actionItems = result.actionItems || [];

    // Build complete summary text
    let completeSummary = finalSummary + "\n\n";
    
    if (keyPoints.length > 0) {
      completeSummary += "PUNTI CHIAVE:\n";
      keyPoints.forEach((point: string) => {
        completeSummary += `• ${point}\n`;
      });
      completeSummary += "\n";
    }

    if (actionItems.length > 0) {
      completeSummary += "AZIONI E DECISIONI:\n";
      actionItems.forEach((item: string) => {
        completeSummary += `• ${item}\n`;
      });
    }

    // Truncate if necessary
    if (completeSummary.length > 5000) {
      completeSummary = completeSummary.substring(0, 4997) + "...";
    }

    return {
      summary: completeSummary,
      keyPoints,
      actionItems,
    };
  } catch (error) {
    const err = error as Error;
    throw new Error(`Failed to generate summary: ${err.message}`);
  }
}

/**
 * Process audio file: transcribe and generate summary
 * @param audioFilePath Path to audio file
 * @param meetingTitle Title of the meeting
 * @returns Transcription and summary
 */
export async function processRecording(
  audioFilePath: string,
  meetingTitle: string
): Promise<{
  transcription: string;
  summary: string;
  duration: number;
}> {
  // Step 1: Transcribe audio
  const { text, duration } = await transcribeAudio(audioFilePath);

  // Step 2: Generate summary from transcription
  const { summary } = await generateMeetingSummary(text, meetingTitle);

  return {
    transcription: text,
    summary,
    duration,
  };
}

/**
 * Rewrite and improve text using GPT-4o-mini
 * Optimizes clarity, correctness, and tone while preserving key details
 * Works with both Italian and English text
 * @param text Original text to improve
 * @returns Improved version of the text
 */
export async function rewriteText(text: string): Promise<string> {
  try {
    const prompt = `Migliora il seguente testo mantenendo tutti i dettagli importanti. Il testo può essere in italiano o inglese. 

Obiettivi del miglioramento:
1. Maggiore chiarezza e precisione
2. Grammatica e ortografia corrette
3. Tono professionale ma naturale
4. Mantieni il significato originale
5. Se il testo è già ben scritto, fai solo piccoli miglioramenti

Testo originale:
${text}

Rispondi SOLO con il testo migliorato, senza spiegazioni o commenti aggiuntivi.`;

    const response = await getOpenAIClient().chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "Sei un assistente esperto nella revisione e miglioramento di testi professionali in italiano e inglese. Rispondi sempre e solo con il testo migliorato, senza aggiungere commenti o spiegazioni.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      max_completion_tokens: 500,
      temperature: 0.7,
    });

    const improvedText = response.choices[0].message.content?.trim() || text;
    
    return improvedText;
  } catch (error) {
    const err = error as Error;
    throw new Error(`Failed to rewrite text: ${err.message}`);
  }
}
