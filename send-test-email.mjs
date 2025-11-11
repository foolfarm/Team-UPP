#!/usr/bin/env node
// Invio email di test a ac@foolfarm.com

const baseUrl = 'http://localhost:5000';

async function sendTestEmail() {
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

    // Invio email di test
    console.log('📧 Invio email di test a ac@foolfarm.com...');
    
    const emailResponse = await fetch(`${baseUrl}/api/admin/test-email`, {
      method: 'POST',
      headers: {
        'Cookie': cookieHeader,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        to: 'ac@foolfarm.com'
      })
    });

    const result = await emailResponse.json();
    
    if (emailResponse.ok && result.success) {
      console.log('\n✅ EMAIL INVIATA CON SUCCESSO!');
      console.log('=' .repeat(50));
      console.log(`📬 Destinatario: ${result.to}`);
      console.log(`📝 Oggetto: ${result.subject}`);
      console.log(`💬 ${result.message}`);
      console.log('\n🎉 SendGrid funziona perfettamente!');
      console.log('Controlla la casella email ac@foolfarm.com');
    } else {
      console.log('\n❌ Invio email fallito');
      console.log(`Errore: ${result.message || result.error}`);
      
      if (result.error?.includes('credits')) {
        console.log('⚠️  Problema con i crediti SendGrid');
      }
    }

  } catch (error) {
    console.error('❌ Errore:', error.message);
  }
}

// Esegui
console.log('🚀 TeamUpp - Invio Email di Test\n');
console.log('Destinatario: ac@foolfarm.com');
console.log('=' .repeat(50) + '\n');

sendTestEmail();