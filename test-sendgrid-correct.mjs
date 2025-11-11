#!/usr/bin/env node
// Test SendGrid con endpoint corretto

const baseUrl = 'http://localhost:5000';

async function testSendGrid() {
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
    console.log(`✅ Autenticato come: ${userData.firstName || 'Admin'} ${userData.lastName || 'User'}`);
    console.log(`📧 Email: ${userData.email || 'ac@foolfarm.com'}\n`);

    // TEST: Invio notifiche task
    console.log('📨 TEST SENDGRID: INVIO NOTIFICHE TASK');
    console.log('=' .repeat(50));
    console.log('Invio notifiche a tutti gli utenti con task...\n');
    
    const notifyResponse = await fetch(`${baseUrl}/api/admin/send-task-notifications`, {
      method: 'POST',
      headers: {
        'Cookie': cookieHeader,
        'Content-Type': 'application/json'
      }
    });

    const notifyText = await notifyResponse.text();
    let notifyResult;
    
    try {
      notifyResult = JSON.parse(notifyText);
    } catch (e) {
      console.log('❌ Risposta non JSON ricevuta:', notifyText.substring(0, 100));
      throw new Error('Endpoint ha restituito HTML invece di JSON');
    }
    
    console.log('📬 Risposta server:');
    console.log(`   Status HTTP: ${notifyResponse.status}`);
    
    if (notifyResponse.ok) {
      console.log('\n✅ SENDGRID FUNZIONA!');
      console.log(`   Email inviate: ${notifyResult.sentCount || 0} utenti`);
      console.log(`   Messaggio: ${notifyResult.message}`);
      
      if (notifyResult.sentCount > 0) {
        console.log('\n🎉 Le notifiche email sono state inviate con successo!');
        console.log('I crediti SendGrid sono stati ricaricati correttamente.');
      } else {
        console.log('\n⚠️  Nessuna email inviata (potrebbe non esserci nessun task da notificare)');
      }
    } else if (notifyResponse.status === 207) {
      // Parzialmente riuscito
      console.log('\n⚠️  INVIO PARZIALE');
      console.log(`   Email inviate: ${notifyResult.sentCount || 0}`);
      console.log(`   Errori: ${notifyResult.errors?.length || 0}`);
      
      if (notifyResult.errors?.length > 0) {
        console.log('\n❌ Dettaglio errori:');
        notifyResult.errors.forEach((err, idx) => {
          console.log(`   ${idx + 1}. ${err}`);
        });
      }
    } else {
      console.log('\n❌ INVIO FALLITO');
      console.log(`   Messaggio: ${notifyResult.message}`);
      
      if (notifyResult.message?.includes('credits') || notifyResult.message?.includes('Maximum')) {
        console.log('\n⚠️  PROBLEMA CREDITI SENDGRID');
        console.log('Verifica il tuo account SendGrid');
      }
    }

    // RIEPILOGO
    console.log('\n' + '=' .repeat(50));
    console.log('📊 STATO SENDGRID');
    console.log('=' .repeat(50));
    
    if (notifyResponse.ok && notifyResult.sentCount > 0) {
      console.log('\n✅ SendGrid è completamente funzionante');
      console.log('I crediti sono stati ricaricati con successo');
      console.log('\n📅 Prossima notifica automatica: domani alle 09:00 (Europe/Rome)');
    } else if (notifyResponse.ok && notifyResult.sentCount === 0) {
      console.log('\n⚠️  SendGrid sembra funzionante ma nessuna email inviata');
      console.log('Potrebbe non esserci nessun utente con task da notificare');
    } else {
      console.log('\n❌ SendGrid non funzionante');
      console.log('Controlla i crediti sul tuo account SendGrid');
    }

  } catch (error) {
    console.error('\n❌ Errore durante il test:', error.message);
    console.error('Dettagli:', error.stack);
  }
}

// Esegui test
console.log('🚀 TeamUpp - Test SendGrid Email Service\n');
console.log('Verifica invio email dopo ricarica crediti');
console.log('=' .repeat(50) + '\n');

testSendGrid();