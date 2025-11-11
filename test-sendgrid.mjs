#!/usr/bin/env node
// Test SendGrid dopo ricarica crediti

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
    console.log(`✅ Autenticato come: ${userData.firstName} ${userData.lastName}`);
    console.log(`📧 Email utente: ${userData.email}\n`);

    // TEST 1: Trigger manuale notifiche giornaliere
    console.log('📨 TEST 1: INVIO NOTIFICHE TASK GIORNALIERE');
    console.log('=' .repeat(50));
    
    const notifyResponse = await fetch(`${baseUrl}/api/admin/trigger-notifications`, {
      method: 'POST',
      headers: {
        'Cookie': cookieHeader,
        'Content-Type': 'application/json'
      }
    });

    const notifyResult = await notifyResponse.json();
    
    if (notifyResponse.ok) {
      console.log('✅ Notifiche inviate con successo!');
      console.log(`📊 Dettagli invio:`);
      console.log(`   - Utenti notificati: ${notifyResult.usersNotified || 'N/A'}`);
      console.log(`   - Email inviate: ${notifyResult.emailsSent || notifyResult.usersNotified || 'N/A'}`);
      
      if (notifyResult.details) {
        console.log('\n📧 Dettaglio email inviate:');
        notifyResult.details.forEach(detail => {
          console.log(`   → ${detail.email}: ${detail.tasks || 0} task`);
        });
      }
    } else {
      console.log(`❌ Invio notifiche fallito: ${notifyResult.message}`);
      if (notifyResult.message?.includes('credits exceeded') || notifyResult.message?.includes('Maximum')) {
        console.log('   ⚠️  CREDITI SENDGRID ANCORA ESAURITI');
        console.log('   Ricontrolla il tuo account SendGrid');
      }
    }

    // TEST 2: Email di test singola
    console.log('\n\n📧 TEST 2: EMAIL DI TEST DIRETTA');
    console.log('=' .repeat(50));
    
    const testEmailResponse = await fetch(`${baseUrl}/api/test-email`, {
      method: 'POST',
      headers: {
        'Cookie': cookieHeader,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        to: userData.email
      })
    });

    const testResult = await testEmailResponse.json();
    
    if (testEmailResponse.ok) {
      console.log('✅ Email di test inviata con successo!');
      console.log(`   Destinatario: ${testResult.to || userData.email}`);
      console.log(`   Oggetto: ${testResult.subject || 'TeamUpp Test Email'}`);
      console.log('\n🎉 SENDGRID FUNZIONA CORRETTAMENTE!');
      console.log('Le notifiche email sono ora operative.');
    } else {
      console.log(`❌ Email di test fallita: ${testResult.message}`);
      if (testResult.error?.includes('401') || testResult.error?.includes('Unauthorized')) {
        console.log('   ⚠️  Problema di autenticazione SendGrid');
      } else if (testResult.error?.includes('credits')) {
        console.log('   ⚠️  Crediti SendGrid insufficienti');
      }
    }

    // RIEPILOGO
    console.log('\n\n' + '=' .repeat(50));
    console.log('📊 RIEPILOGO TEST SENDGRID');
    console.log('=' .repeat(50));
    
    const notifyOk = notifyResponse.ok;
    const testOk = testEmailResponse.ok;
    
    if (notifyOk && testOk) {
      console.log('\n✅ TUTTI I TEST SUPERATI!');
      console.log('SendGrid è completamente funzionante.');
      console.log('\n📅 Prossima notifica automatica: domani alle 09:00 (Europe/Rome)');
    } else if (testOk && !notifyOk) {
      console.log('\n⚠️  Email di test funziona ma notifiche task fallite');
      console.log('Potrebbe non esserci nessun task da notificare.');
    } else {
      console.log('\n❌ SENDGRID NON FUNZIONANTE');
      console.log('Verifica:');
      console.log('1. Crediti ricaricati su SendGrid');
      console.log('2. API key valida nelle variabili ambiente');
    }

  } catch (error) {
    console.error('❌ Errore durante il test:', error.message);
  }
}

// Esegui test
console.log('🚀 TeamUpp - Test SendGrid Email Service\n');
console.log('Verifica invio email dopo ricarica crediti');
console.log('=' .repeat(50) + '\n');

testSendGrid();