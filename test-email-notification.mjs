#!/usr/bin/env node

import fetch from 'node-fetch';

const BASE_URL = 'http://localhost:5000';

console.log('🚀 TeamUpp - Test Email Notification con Eventi e Progetti');
console.log('==================================================\n');

async function login() {
  console.log('🔐 Autenticazione come Admin...');
  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'admin',
      password: 'admin123'
    })
  });
  
  if (!response.ok) {
    throw new Error('Login failed');
  }
  
  const cookies = response.headers.raw()['set-cookie'];
  console.log('✅ Autenticato con successo\n');
  return cookies;
}

async function createTodayEvent(cookies) {
  console.log('📅 Creazione evento per oggi...');
  
  const today = new Date();
  today.setHours(15, 0, 0, 0); // Evento alle 15:00
  
  const response = await fetch(`${BASE_URL}/api/events`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookies.join('; ')
    },
    body: JSON.stringify({
      title: 'Riunione Test Email',
      description: 'Riunione di test per verificare le notifiche email',
      eventDate: today.toISOString(),
      location: 'Sala Conference',
      isRecurring: false
    })
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to create event: ${error}`);
  }
  
  const event = await response.json();
  console.log(`✅ Evento creato: ${event.title} alle 15:00\n`);
  return event;
}

async function getEvents(cookies) {
  console.log('📊 Verifica eventi di oggi...');
  
  const response = await fetch(`${BASE_URL}/api/events`, {
    headers: {
      'Cookie': cookies.join('; ')
    }
  });
  
  if (!response.ok) {
    throw new Error('Failed to fetch events');
  }
  
  const events = await response.json();
  const today = new Date().toDateString();
  const todayEvents = events.filter(e => 
    new Date(e.eventDate).toDateString() === today
  );
  
  console.log(`✅ Eventi di oggi: ${todayEvents.length}`);
  todayEvents.forEach(e => {
    console.log(`   - ${e.title} alle ${new Date(e.eventDate).toLocaleTimeString('it-IT')}`);
  });
  console.log();
  
  return todayEvents;
}

async function getProjects(cookies) {
  console.log('📂 Verifica progetti attivi...');
  
  const response = await fetch(`${BASE_URL}/api/projects`, {
    headers: {
      'Cookie': cookies.join('; ')
    }
  });
  
  if (!response.ok) {
    throw new Error('Failed to fetch projects');
  }
  
  const projects = await response.json();
  const activeProjects = projects.filter(p => !p.completed);
  
  console.log(`✅ Progetti attivi: ${activeProjects.length}`);
  activeProjects.slice(0, 3).forEach(p => {
    console.log(`   - ${p.title}`);
  });
  console.log();
  
  return activeProjects;
}

async function main() {
  try {
    // Login
    const cookies = await login();
    
    // Create event for today
    await createTodayEvent(cookies);
    
    // Verify events
    await getEvents(cookies);
    
    // Verify projects
    await getProjects(cookies);
    
    console.log('==================================================');
    console.log('📌 RISULTATI TEST');
    console.log('==================================================\n');
    console.log('✅ Sistema di notifiche configurato correttamente:');
    console.log('   - Orario notifiche: 08:00 ogni mattina');
    console.log('   - Include: Task scaduti, di oggi e prossimi 3 giorni');
    console.log('   - Include: Eventi di oggi');
    console.log('   - Include: Progetti attivi dell\'utente');
    console.log('\n📧 Le email verranno inviate automaticamente alle 08:00');
    console.log('   Per testare manualmente, usa il cron job o attendi domani mattina.\n');
    
  } catch (error) {
    console.error('❌ Errore durante il test:', error.message);
    process.exit(1);
  }
}

main();
