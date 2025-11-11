import OpenAI from "openai";
import fs from "fs";
import { promises as fsPromises } from "fs";
import { createReadStream } from "fs";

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
 * @param originalFilename Original filename with extension (e.g., "recording.webm")
 * @returns Transcription text and duration
 */
export async function transcribeAudio(audioFilePath: string, originalFilename?: string): Promise<TranscriptionResult> {
  console.log(`[OpenAI] Starting audio transcription for file: ${audioFilePath}`);
  if (originalFilename) {
    console.log(`[OpenAI] Original filename: ${originalFilename}`);
  }
  
  try {
    // Check file size (Whisper API has 25MB limit)
    const stats = await fsPromises.stat(audioFilePath);
    const fileSizeMB = stats.size / (1024 * 1024);
    
    if (fileSizeMB > 25) {
      const error = `File size (${fileSizeMB.toFixed(2)}MB) exceeds Whisper API limit of 25MB`;
      console.error(`[OpenAI] ${error}`);
      throw new Error(error);
    }
    
    console.log(`[OpenAI] File size: ${fileSizeMB.toFixed(2)}MB - within limits`);
    
    // Create a read stream with the original filename
    // OpenAI SDK expects a File-like object with a 'name' property for format detection
    const audioReadStream: any = createReadStream(audioFilePath);
    
    // Add the 'name' property to help OpenAI detect the format
    // This is how the OpenAI SDK determines the file type
    Object.defineProperty(audioReadStream, 'name', {
      value: originalFilename || 'audio.webm',
      configurable: true,
      writable: true,
      enumerable: true
    });

    console.log(`[OpenAI] Sending file to Whisper API with filename: ${originalFilename || 'audio.webm'}...`);
    const transcription = await getOpenAIClient().audio.transcriptions.create({
      file: audioReadStream,
      model: "whisper-1",
    });

    console.log(`[OpenAI] Transcription successful, text length: ${transcription.text.length} characters`);
    
    // Note: Whisper API doesn't return duration, we'll calculate it from file metadata
    return {
      text: transcription.text,
      duration: 0, // Duration will be calculated from audio file metadata
    };
  } catch (error: any) {
    console.error(`[OpenAI] Transcription error:`, error);
    
    // Handle specific OpenAI API errors
    if (error.code === 'invalid_api_key' || error.message?.includes('Incorrect API key')) {
      throw new Error('API key non valida. Verificare la configurazione OPENAI_API_KEY');
    }
    
    if (error.code === 'rate_limit_exceeded' || error.status === 429) {
      throw new Error('Limite di utilizzo API superato. Riprovare tra qualche minuto');
    }
    
    if (error.message?.includes('format')) {
      throw new Error('Formato file audio non supportato. Utilizzare: webm, mp3, wav, m4a, mp4, mpeg, mpga, ogg, opus');
    }
    
    if (error.message?.includes('size')) {
      throw new Error('File audio troppo grande. Il limite massimo è 25MB');
    }
    
    // Default error message with original error details
    throw new Error(`Errore durante la trascrizione: ${error.message || 'Errore sconosciuto'}`);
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
  console.log(`[OpenAI] Starting summary generation for meeting: ${meetingTitle}`);
  console.log(`[OpenAI] Transcription length: ${transcription.length} characters`);
  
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

    console.log(`[OpenAI] Sending transcription to GPT-5 for summary generation...`);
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

    console.log(`[OpenAI] Summary generated successfully`);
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
      console.log(`[OpenAI] Summary truncated to 5000 characters`);
    }

    console.log(`[OpenAI] Final summary length: ${completeSummary.length} characters`);
    return {
      summary: completeSummary,
      keyPoints,
      actionItems,
    };
  } catch (error: any) {
    console.error(`[OpenAI] Summary generation error:`, error);
    
    // Handle specific OpenAI API errors
    if (error.code === 'invalid_api_key' || error.message?.includes('Incorrect API key')) {
      throw new Error('API key non valida per generare il riassunto');
    }
    
    if (error.code === 'rate_limit_exceeded' || error.status === 429) {
      throw new Error('Limite API raggiunto. Riprovare più tardi');
    }
    
    if (error.message?.includes('context_length_exceeded')) {
      throw new Error('Trascrizione troppo lunga per il riassunto. Contattare amministratore');
    }
    
    // Default error message
    throw new Error(`Errore nella generazione del riassunto: ${error.message || 'Errore sconosciuto'}`);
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
  meetingTitle: string,
  originalFilename?: string
): Promise<{
  transcription: string;
  summary: string;
  duration: number;
}> {
  // Step 1: Transcribe audio
  const { text, duration } = await transcribeAudio(audioFilePath, originalFilename);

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
