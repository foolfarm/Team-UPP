#!/usr/bin/env node
// Test registrazione riunione con OpenAI

import fs from 'fs';
import FormData from 'form-data';

const baseUrl = 'http://localhost:5000';

async function testRecording() {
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
    console.log(`✅ Autenticato come: ${userData.email || 'Admin User'}`);

    // Crea un file audio di test (piccolo file webm vuoto)
    console.log('\n🎤 Creazione file audio di test...');
    const audioData = Buffer.from('1a45dfa3000000181001428080018342860281420001000000000f42400001000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000', 'hex');
    
    const formData = new FormData();
    formData.append('audio', audioData, {
      filename: 'test-recording.webm',
      contentType: 'audio/webm'
    });
    formData.append('title', 'Test Registrazione OpenAI');
    formData.append('duration', '5');

    console.log('📤 Invio registrazione al server...');
    
    const recordingResponse = await fetch(`${baseUrl}/api/recordings`, {
      method: 'POST',
      headers: {
        'Cookie': cookieHeader,
        ...formData.getHeaders()
      },
      body: formData
    });

    const result = await recordingResponse.json();
    
    if (recordingResponse.ok) {
      console.log('\n✅ Registrazione creata con successo!');
      console.log(`📝 ID: ${result.id}`);
      console.log(`📋 Titolo: ${result.title}`);
      console.log(`⏳ Stato: ${result.status}`);
      
      if (result.status === 'processing') {
        console.log('\n⚙️  La registrazione è in elaborazione...');
        console.log('OpenAI sta processando il file audio per:');
        console.log('1. Trascrizione con Whisper');
        console.log('2. Generazione riassunto con GPT');
        
        // Attendi qualche secondo e controlla lo stato
        console.log('\n⏱️  Attendo 5 secondi per verificare lo stato...');
        await new Promise(resolve => setTimeout(resolve, 5000));
        
        const statusResponse = await fetch(`${baseUrl}/api/recordings`, {
          headers: { 'Cookie': cookieHeader }
        });
        
        const recordings = await statusResponse.json();
        const ourRecording = recordings.find(r => r.id === result.id);
        
        if (ourRecording) {
          console.log(`\n📊 Stato aggiornato: ${ourRecording.status}`);
          
          if (ourRecording.status === 'completed') {
            console.log('✅ Elaborazione completata con successo!');
            console.log('OpenAI ha processato correttamente il file.');
          } else if (ourRecording.status === 'failed') {
            console.log('❌ Elaborazione fallita');
            console.log(`Errore: ${ourRecording.errorMessage || 'Errore sconosciuto'}`);
          } else {
            console.log('⏳ Ancora in elaborazione...');
          }
        }
      }
    } else {
      console.log(`\n❌ Errore: ${result.message}`);
    }

  } catch (error) {
    console.error('❌ Errore durante il test:', error.message);
  }
}

// Esegui il test
console.log('🚀 TeamUpp - Test Registrazione con OpenAI\n');
console.log('=' .repeat(50));

testRecording();