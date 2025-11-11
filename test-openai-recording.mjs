#!/usr/bin/env node
// Test registrazione OpenAI con crediti ricaricati

import { Buffer } from 'buffer';

const baseUrl = 'http://localhost:5000';

// Crea un file audio di test (WebM simulato)
function createTestAudio() {
  // WebM header minimo per un file valido
  const webmHeader = Buffer.from([
    0x1a, 0x45, 0xdf, 0xa3, // EBML header
    0x9f, 0x42, 0x86, 0x81, 0x01, // EBML version
    0x42, 0xf7, 0x81, 0x01, // DocType version
    0x42, 0xf2, 0x81, 0x04, // DocTypeReadVersion
    0x42, 0xf3, 0x81, 0x08, // DocType
    0x77, 0x65, 0x62, 0x6d, // "webm"
    0x42, 0x87, 0x81, 0x02, // DocTypeVersion
    0x42, 0x85, 0x81, 0x02  // DocTypeReadVersion
  ]);
  
  // Aggiungi dati casuali per simulare audio (piccolo file per test veloce)
  const audioData = Buffer.alloc(20000); // ~20KB
  for (let i = 0; i < audioData.length; i++) {
    audioData[i] = Math.floor(Math.random() * 256);
  }
  
  return Buffer.concat([webmHeader, audioData]);
}

async function testOpenAIRecording() {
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

    console.log('🎤 TEST OPENAI - CREAZIONE REGISTRAZIONE AUDIO');
    console.log('=' .repeat(50));
    
    // Crea FormData con file audio
    const formData = new FormData();
    const audioBlob = new Blob([createTestAudio()], { type: 'audio/webm' });
    formData.append('audio', audioBlob, 'test-openai.webm');
    formData.append('title', 'Test OpenAI Crediti Ricaricati');
    formData.append('duration', '3');
    
    console.log('📤 Invio registrazione di test (20KB)...');
    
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
    console.log('\n⏱️  Attendo 20 secondi per elaborazione OpenAI...');
    console.log('   (Whisper per trascrizione + GPT per riassunto)');
    
    for (let i = 1; i <= 20; i++) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      process.stdout.write(`\r   ${i}/20 secondi...`);
    }
    console.log('\n');
    
    // Controlla risultato
    const statusResponse = await fetch(`${baseUrl}/api/recordings`, {
      headers: { 'Cookie': cookieHeader }
    });
    
    const recordings = await statusResponse.json();
    const ourRecording = recordings.find(r => r.id === recording.id);
    
    if (!ourRecording) {
      throw new Error('Registrazione non trovata');
    }
    
    console.log('📊 RISULTATO TEST OPENAI');
    console.log('=' .repeat(50));
    console.log(`Stato finale: ${ourRecording.status}`);
    
    if (ourRecording.status === 'completed') {
      console.log('\n✅ OPENAI FUNZIONA PERFETTAMENTE!');
      console.log('I crediti sono stati ricaricati con successo.\n');
      console.log('📝 Dettagli elaborazione:');
      console.log(`   - Trascrizione: ${ourRecording.transcription ? '✓ Presente' : '✗ Mancante'}`);
      if (ourRecording.transcription) {
        console.log(`     Lunghezza: ${ourRecording.transcription.length} caratteri`);
        console.log(`     Anteprima: "${ourRecording.transcription.substring(0, 100)}..."`);
      }
      console.log(`   - Riassunto: ${ourRecording.summary ? '✓ Presente' : '✗ Mancante'}`);
      if (ourRecording.summary) {
        console.log(`     Lunghezza: ${ourRecording.summary.length} caratteri`);
      }
      console.log(`   - Durata: ${ourRecording.duration} secondi`);
      console.log('\n🎉 Le registrazioni AI sono completamente operative!');
      
    } else if (ourRecording.status === 'failed') {
      console.log('\n❌ ELABORAZIONE FALLITA');
      console.log(`Errore: ${ourRecording.errorMessage || 'Errore sconosciuto'}`);
      
      if (ourRecording.errorMessage?.includes('limit') || 
          ourRecording.errorMessage?.includes('quota') ||
          ourRecording.errorMessage?.includes('credits')) {
        console.log('\n⚠️  PROBLEMA CREDITI OPENAI');
        console.log('I crediti OpenAI potrebbero essere ancora esauriti.');
        console.log('Verifica il tuo account OpenAI.');
      } else if (ourRecording.errorMessage?.includes('API key')) {
        console.log('\n⚠️  PROBLEMA CONFIGURAZIONE');
        console.log('La chiave API OpenAI potrebbe non essere valida.');
      } else {
        console.log('\n⚠️  Errore tecnico durante l\'elaborazione.');
      }
      
    } else {
      console.log('\n⏳ ANCORA IN ELABORAZIONE');
      console.log('Il file potrebbe richiedere più tempo per essere processato.');
      console.log('Ricontrolla tra qualche secondo dalla dashboard.');
    }
    
    // Cleanup - elimina la registrazione di test se completata
    if (ourRecording.status === 'completed') {
      console.log('\n🗑️  Pulizia registrazione di test...');
      const deleteResponse = await fetch(`${baseUrl}/api/recordings/${recording.id}`, {
        method: 'DELETE',
        headers: { 'Cookie': cookieHeader }
      });
      if (deleteResponse.ok) {
        console.log('✅ Registrazione di test eliminata');
      }
    }

  } catch (error) {
    console.error('\n❌ Errore durante il test:', error.message);
  }
}

// Esegui test
console.log('🚀 TeamUpp - Test OpenAI Recording Service\n');
console.log('Verifica elaborazione audio con crediti ricaricati');
console.log('=' .repeat(50) + '\n');

testOpenAIRecording();