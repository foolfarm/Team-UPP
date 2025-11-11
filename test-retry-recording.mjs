#!/usr/bin/env node
// Test retry registrazione con OpenAI ricaricato

const baseUrl = 'http://localhost:5000';
const recordingId = '876be90a-ac64-497e-830c-9f33ed8b0ba7';

async function retryRecording() {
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

    console.log('\n📝 Registrazione da riprovare:');
    console.log(`ID: ${recordingId}`);
    console.log('Titolo: Radio');
    console.log('Errore precedente: Limite di utilizzo API superato');

    console.log('\n🔄 Invio richiesta di retry...');
    
    const retryResponse = await fetch(`${baseUrl}/api/recordings/${recordingId}/retry`, {
      method: 'POST',
      headers: {
        'Cookie': cookieHeader,
        'Content-Type': 'application/json'
      }
    });

    const result = await retryResponse.json();
    
    if (retryResponse.ok) {
      console.log('\n✅ Retry avviato con successo!');
      console.log(`⏳ Stato: ${result.status}`);
      
      // Attendi qualche secondo per l'elaborazione
      console.log('\n⏱️  Attendo 10 secondi per l\'elaborazione OpenAI...');
      await new Promise(resolve => setTimeout(resolve, 10000));
      
      // Controlla lo stato finale
      const statusResponse = await fetch(`${baseUrl}/api/recordings`, {
        headers: { 'Cookie': cookieHeader }
      });
      
      const recordings = await statusResponse.json();
      const ourRecording = recordings.find(r => r.id === recordingId);
      
      if (ourRecording) {
        console.log('\n📊 RISULTATO FINALE:');
        console.log(`Stato: ${ourRecording.status}`);
        
        if (ourRecording.status === 'completed') {
          console.log('✅ SUCCESSO! OpenAI ha processato la registrazione!');
          console.log('\n🎯 Dettagli:');
          console.log(`- Trascrizione: ${ourRecording.transcription ? 'Presente (' + ourRecording.transcription.length + ' caratteri)' : 'N/A'}`);
          console.log(`- Riassunto: ${ourRecording.summary ? 'Presente' : 'N/A'}`);
          console.log(`- Durata: ${ourRecording.duration}s`);
          console.log('\n🎉 IL CREDITO OPENAI FUNZIONA CORRETTAMENTE!');
        } else if (ourRecording.status === 'failed') {
          console.log('❌ Elaborazione fallita');
          console.log(`Errore: ${ourRecording.errorMessage || 'Errore sconosciuto'}`);
        } else {
          console.log('⏳ Ancora in elaborazione...');
          console.log('Potrebbe richiedere più tempo per file audio grandi.');
        }
      }
    } else {
      console.log(`\n❌ Errore retry: ${result.message}`);
    }

  } catch (error) {
    console.error('❌ Errore durante il test:', error.message);
  }
}

// Esegui il test
console.log('🚀 TeamUpp - Test Retry Registrazione con OpenAI\n');
console.log('Verifica credito OpenAI ricaricato');
console.log('=' .repeat(50));

retryRecording();