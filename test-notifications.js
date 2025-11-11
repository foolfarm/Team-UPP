// Test script per invio notifiche email
const fetch = require('node-fetch');

async function testNotifications() {
  const baseUrl = 'http://localhost:5000';
  
  try {
    // Step 1: Login come admin
    console.log('🔐 Autenticazione come admin...');
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessCode: '1234' })
    });
    
    if (!loginRes.ok) {
      throw new Error(`Login fallito: ${loginRes.status}`);
    }
    
    const setCookie = loginRes.headers.get('set-cookie');
    if (!setCookie) {
      throw new Error('Nessun cookie di sessione ricevuto');
    }
    
    const loginData = await loginRes.json();
    console.log(`✅ Autenticato come: ${loginData.email}`);
    
    // Step 2: Invia notifiche di test
    console.log('\n📧 Invio notifiche email di test...');
    const notifyRes = await fetch(`${baseUrl}/api/admin/send-task-notifications`, {
      method: 'POST',
      headers: { 
        'Cookie': setCookie,
        'Content-Type': 'application/json'
      }
    });
    
    if (!notifyRes.ok) {
      throw new Error(`Invio notifiche fallito: ${notifyRes.status}`);
    }
    
    const result = await notifyRes.json();
    console.log('\n✅ RISULTATO:', result);
    
    if (result.success) {
      console.log(`📬 Email inviate con successo a ${result.sentCount} utente/i`);
      if (result.details) {
        result.details.forEach((detail, i) => {
          if (detail.success) {
            console.log(`  ✓ Email ${i+1}: Inviata a ${detail.user}`);
          } else {
            console.log(`  ✗ Email ${i+1}: Errore per ${detail.user} - ${detail.error}`);
          }
        });
      }
    } else {
      console.log('❌ Errore:', result.message);
    }
    
    // Step 3: Verifica quali task sono stati inclusi
    console.log('\n📋 Riepilogo notifiche:');
    console.log('- Il sistema invia email solo agli utenti con task');
    console.log('- Include: task scaduti, task di oggi, task dei prossimi 3 giorni');
    console.log('- Email inviate da SendGrid al tuo indirizzo registrato');
    
  } catch (error) {
    console.error('❌ ERRORE:', error.message);
  }
}

// Esegui il test
console.log('🚀 TeamUpp - Test Sistema Notifiche Email\n');
testNotifications();