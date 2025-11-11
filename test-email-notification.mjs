#!/usr/bin/env node
// Test invio notifiche email a Admin User

const baseUrl = 'http://localhost:5000';

async function testEmailNotification() {
  try {
    console.log('🔐 Autenticazione come Admin User...');
    
    // Login con access code admin (password è ignorato dalla strategia custom)
    const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        accessCode: '0000',
        password: 'ignored'  // Campo richiesto ma ignorato dal backend
      })
    });

    if (!loginResponse.ok) {
      throw new Error(`Login fallito: ${loginResponse.status}`);
    }

    const cookieHeader = loginResponse.headers.get('set-cookie');
    const userData = await loginResponse.json();
    console.log(`✅ Autenticato come: ${userData.email}`);

    // Invio notifiche email
    console.log('\n📧 Invio notifica email di test a Admin User (ac@foolfarm.com)...');
    
    const notificationResponse = await fetch(`${baseUrl}/api/admin/send-task-notifications`, {
      method: 'POST',
      headers: { 
        'Cookie': cookieHeader,
        'Content-Type': 'application/json'
      }
    });

    const result = await notificationResponse.json();
    
    if (result.success) {
      console.log('\n✅ INVIO COMPLETATO!');
      console.log(`📬 Email inviate: ${result.sentCount} destinatari`);
      console.log(`💬 Messaggio: ${result.message}`);
      
      if (result.details && result.details.length > 0) {
        console.log('\n📋 Dettagli invio:');
        result.details.forEach((detail, index) => {
          if (detail.success) {
            console.log(`  ✓ Email ${index + 1}: Inviata a ${detail.user}`);
          } else {
            console.log(`  ✗ Email ${index + 1}: Fallita per ${detail.user} - ${detail.error}`);
          }
        });
      } else if (result.sentCount === 0) {
        console.log('\n⚠️  Nessuna email inviata');
        console.log('Possibili motivi:');
        console.log('- Nessun utente ha task da notificare');
        console.log('- Tutti i task sono già completati');
        console.log('- Non ci sono task in scadenza nei prossimi giorni');
      }
    } else {
      console.log(`\n❌ Errore: ${result.message}`);
    }
    
    // Info aggiuntive
    console.log('\n📝 Note sul sistema di notifiche:');
    console.log('- Le email vengono inviate solo agli utenti con task attivi');
    console.log('- Include: task scaduti, task di oggi, task dei prossimi 3 giorni');
    console.log('- Admin User (ac@foolfarm.com) riceverà l\'email se ha task assegnati');
    console.log('- Email inviate da SendGrid con template HTML premium');

  } catch (error) {
    console.error('❌ Errore durante il test:', error.message);
    console.error('Dettagli:', error);
  }
}

// Esegui il test
console.log('🚀 TeamUpp - Test Invio Email di Notifica\n');
console.log('Destinatario: Admin User (ac@foolfarm.com)');
console.log('=' .repeat(50));

testEmailNotification();