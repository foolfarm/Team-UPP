#!/usr/bin/env node
// Test registrazione OpenAI con file WAV reale

import { Buffer } from 'buffer';
import fs from 'fs';

const baseUrl = 'http://localhost:5000';

// Crea un file WAV valido (silenzio, 1 secondo, mono, 8000Hz)
function createValidWAV() {
  const sampleRate = 8000;
  const duration = 1; // 1 secondo
  const numSamples = sampleRate * duration;
  
  // WAV header (44 bytes)
  const header = Buffer.alloc(44);
  
  // "RIFF" chunk descriptor
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + numSamples * 2, 4); // File size - 8
  header.write('WAVE', 8);
  
  // "fmt " sub-chunk
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // SubChunk1Size (16 for PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (1 for PCM)
  header.writeUInt16LE(1, 22); // NumChannels (1 for mono)
  header.writeUInt32LE(sampleRate, 24); // SampleRate
  header.writeUInt32LE(sampleRate * 2, 28); // ByteRate
  header.writeUInt16LE(2, 32); // BlockAlign
  header.writeUInt16LE(16, 34); // BitsPerSample
  
  // "data" sub-chunk
  header.write('data', 36);
  header.writeUInt32LE(numSamples * 2, 40); // SubChunk2Size
  
  // Audio data (silenzio con un po' di rumore)
  const audioData = Buffer.alloc(numSamples * 2);
  for (let i = 0; i < numSamples; i++) {
    // Genera un po' di rumore molto basso
    const sample = Math.floor((Math.random() - 0.5) * 100);
    audioData.writeInt16LE(sample, i * 2);
  }
  
  return Buffer.concat([header, audioData]);
}

async function testOpenAIWithRealAudio() {
  try {
    console.log('🔐 Autenticazione come Admin...');
    
    // Login
    const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        accessCode: '0000',
        password: 'ignored'
      })
    });

    if (!loginResponse.ok) {
      throw new Error(`Login fallito: ${loginResponse.status}`);
    }

    const cookieHeader = loginResponse.headers.get('set-cookie');
    console.log('✅ Autenticato con successo\n');

    console.log('🎤 TEST OPENAI - REGISTRAZIONE CON AUDIO REALE');
    console.log('=' .repeat(50));
    
    // Crea file WAV valido
    const wavBuffer = createValidWAV();
    console.log(`📁 File WAV creato: ${wavBuffer.length} bytes`);
    
    // Salva temporaneamente per debug
    fs.writeFileSync('test-audio.wav', wavBuffer);
    console.log('💾 File salvato come test-audio.wav per verifica\n');
    
    // Crea FormData con file audio
    const formData = new FormData();
    const audioBlob = new Blob([wavBuffer], { type: 'audio/wav' });
    formData.append('audio', audioBlob, 'test-openai.wav');
    formData.append('title', 'Test OpenAI - Audio Reale');
    formData.append('duration', '1');
    
    console.log('📤 Invio registrazione WAV valida...');
    
    const recordingResponse = await fetch(`${baseUrl}/api/recordings`, {
      method: 'POST',
      headers: {
        'Cookie': cookieHeader
      },
      body: formData
    });

    if (!recordingResponse.ok) {
      const error = await recordingResponse.text();
      throw new Error(`Creazione registrazione fallita: ${error}`);
    }

    const recording = await recordingResponse.json();
    console.log(`✅ Registrazione creata con ID: ${recording.id}`);
    console.log(`⏳ Stato iniziale: ${recording.status}`);
    
    // Attendi elaborazione OpenAI
    console.log('\n⏱️  Attendo 25 secondi per elaborazione OpenAI...');
    console.log('   Whisper (trascrizione) + GPT-4 (riassunto)');
    
    for (let i = 1; i <= 25; i++) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      process.stdout.write(`\r   ${i}/25 secondi...`);
    }
    console.log('\n');
    
    // Controlla risultato finale
    const statusResponse = await fetch(`${baseUrl}/api/recordings`, {
      headers: { 'Cookie': cookieHeader }
    });
    
    const recordings = await statusResponse.json();
    const finalRecording = recordings.find(r => r.id === recording.id);
    
    if (!finalRecording) {
      throw new Error('Registrazione non trovata');
    }
    
    console.log('📊 RISULTATO TEST OPENAI');
    console.log('=' .repeat(50));
    console.log(`Stato finale: ${finalRecording.status.toUpperCase()}`);
    
    if (finalRecording.status === 'completed') {
      console.log('\n🎉 OPENAI FUNZIONA PERFETTAMENTE!');
      console.log('=' .repeat(50));
      console.log('✅ I crediti OpenAI sono stati ricaricati con successo!\n');
      
      console.log('📝 Dettagli elaborazione:');
      if (finalRecording.transcription) {
        console.log('   ✓ TRASCRIZIONE (Whisper):');
        console.log(`     "${finalRecording.transcription}"`);
      }
      if (finalRecording.summary) {
        console.log('\n   ✓ RIASSUNTO (GPT-4):');
        console.log(`     "${finalRecording.summary}"`);
      }
      console.log(`\n   ⏱️  Durata audio: ${finalRecording.duration} secondi`);
      console.log('\n🚀 Il sistema di registrazioni AI è completamente operativo!');
      
      // Cleanup
      console.log('\n🗑️  Pulizia...');
      const deleteResponse = await fetch(`${baseUrl}/api/recordings/${recording.id}`, {
        method: 'DELETE',
        headers: { 'Cookie': cookieHeader }
      });
      if (deleteResponse.ok) {
        console.log('✅ Registrazione di test eliminata dal database');
      }
      
    } else if (finalRecording.status === 'failed') {
      console.log('\n❌ ELABORAZIONE FALLITA');
      console.log(`Errore: ${finalRecording.errorMessage || 'Errore sconosciuto'}`);
      
      if (finalRecording.errorMessage?.includes('Limite') || 
          finalRecording.errorMessage?.includes('quota') ||
          finalRecording.errorMessage?.includes('credits') ||
          finalRecording.errorMessage?.includes('exceeded')) {
        console.log('\n⚠️  CREDITI OPENAI INSUFFICIENTI');
        console.log('Verifica che i crediti siano stati effettivamente ricaricati su OpenAI.');
      }
      
    } else {
      console.log('\n⏳ ANCORA IN ELABORAZIONE');
      console.log('Potrebbe servire più tempo. Controlla dalla dashboard.');
    }
    
    // Rimuovi file temporaneo
    fs.unlinkSync('test-audio.wav');
    console.log('✅ File temporaneo test-audio.wav rimosso');

  } catch (error) {
    console.error('\n❌ Errore durante il test:', error.message);
    // Cleanup in caso di errore
    if (fs.existsSync('test-audio.wav')) {
      fs.unlinkSync('test-audio.wav');
    }
  }
}

// Esegui test
console.log('🚀 TeamUpp - Test OpenAI con Audio Reale\n');
console.log('Verifica elaborazione con file WAV valido');
console.log('=' .repeat(50) + '\n');

testOpenAIWithRealAudio();