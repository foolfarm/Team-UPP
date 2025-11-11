#!/usr/bin/env node
// Test completo servizi TeamUpp dopo ricarica crediti

import fs from 'fs';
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
  
  // Aggiungi dati casuali per simulare audio
  const audioData = Buffer.alloc(50000); // ~50KB
  for (let i = 0; i < audioData.length; i++) {
    audioData[i] = Math.floor(Math.random() * 256);
  }
  
  return Buffer.concat([webmHeader, audioData]);
}

async function testServices() {
  try {
    console.log('🔐 Autenticazione come Admin User...');
    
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
    const userData = await loginResponse.json();
    console.log(`✅ Autenticato come: ${userData.email || 'Admin User'}\n`);

    // TEST 1: SendGrid Email
    console.log('📧 TEST SENDGRID - Invio Email di Test');
    console.log('=' .repeat(50));
    
    const emailResponse = await fetch(`${baseUrl}/api/test-email`, {
      method: 'POST',
      headers: {
        'Cookie': cookieHeader,
        'Content-Type': 'application/json'
      }
    });

    const emailResult = await emailResponse.json();
    
    if (emailResponse.ok) {
      console.log('✅ SENDGRID FUNZIONA! Email di test inviata con successo!');
      console.log(`   Destinatario: ${emailResult.to || userData.email}`);
    } else {
      console.log(`❌ SendGrid fallito: ${emailResult.message}`);
      if (emailResult.message?.includes('credits exceeded')) {
        console.log('   ⚠️  Crediti SendGrid ancora esauriti');
      }
    }

    // TEST 2: OpenAI Recording
    console.log('\n\n🎤 TEST OPENAI - Creazione Registrazione Audio');
    console.log('=' .repeat(50));
    
    // Crea FormData con file audio
    const formData = new FormData();
    const audioBlob = new Blob([createTestAudio()], { type: 'audio/webm' });
    formData.append('audio', audioBlob, 'test-recording.webm');
    formData.append('title', 'Test Crediti OpenAI');
    formData.append('duration', '5');
    
    console.log('📤 Invio registrazione di test...');
    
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
    console.log(`✅ Registrazione creata: ${recording.id}`);
    console.log(`⏳ Stato iniziale: ${recording.status}`);
    
    // Attendi elaborazione OpenAI
    console.log('\n⏱️  Attendo 15 secondi per elaborazione OpenAI...');
    await new Promise(resolve => setTimeout(resolve, 15000));
    
    // Controlla risultato
    const statusResponse = await fetch(`${baseUrl}/api/recordings`, {
      headers: { 'Cookie': cookieHeader }
    });
    
    const recordings = await statusResponse.json();
    const ourRecording = recordings.find(r => r.id === recording.id);
    
    if (ourRecording) {
      console.log('\n📊 RISULTATO OPENAI:');
      console.log(`Stato finale: ${ourRecording.status}`);
      
      if (ourRecording.status === 'completed') {
        console.log('✅ OPENAI FUNZIONA! Registrazione processata con successo!');
        console.log(`   Trascrizione: ${ourRecording.transcription ? 'Presente' : 'N/A'}`);
        console.log(`   Riassunto: ${ourRecording.summary ? 'Presente' : 'N/A'}`);
      } else if (ourRecording.status === 'failed') {
        console.log(`❌ OpenAI fallito: ${ourRecording.errorMessage || 'Errore sconosciuto'}`);
        if (ourRecording.errorMessage?.includes('limit') || ourRecording.errorMessage?.includes('quota')) {
          console.log('   ⚠️  Crediti OpenAI potrebbero essere ancora esauriti');
        }
      } else {
        console.log('⏳ Ancora in elaborazione (potrebbe richiedere più tempo)');
      }
    }

    // RIEPILOGO FINALE
    console.log('\n\n' + '=' .repeat(50));
    console.log('📊 RIEPILOGO TEST SERVIZI TEAMUPP');
    console.log('=' .repeat(50));
    
    const sendGridOk = emailResponse.ok;
    const openAiOk = ourRecording?.status === 'completed';
    
    console.log(`\n📧 SendGrid: ${sendGridOk ? '✅ FUNZIONANTE' : '❌ NON FUNZIONANTE'}`);
    console.log(`🤖 OpenAI: ${openAiOk ? '✅ FUNZIONANTE' : ourRecording?.status === 'processing' ? '⏳ IN ELABORAZIONE' : '❌ NON FUNZIONANTE'}`);
    
    if (sendGridOk && openAiOk) {
      console.log('\n🎉 TUTTI I SERVIZI FUNZIONANO CORRETTAMENTE!');
      console.log('TeamUpp è completamente operativo.');
    } else {
      console.log('\n⚠️  Alcuni servizi richiedono attenzione.');
    }

  } catch (error) {
    console.error('❌ Errore durante il test:', error.message);
  }
}

// Esegui test
console.log('🚀 TeamUpp - Test Completo Servizi\n');
console.log('Verifica crediti ricaricati SendGrid + OpenAI');
console.log('=' .repeat(50) + '\n');

testServices();