const db = require('../config/database');

async function initializeDatabase() {
  try {
    console.log('🚀 Initializing database...');
    
    await db.connect();
    await db.initializeTables();
    
    console.log('✅ Database initialized successfully!');
    console.log('📊 Tables created:');
    console.log('   - users');
    console.log('   - user_profiles');
    console.log('   - chat_messages');
    console.log('   - mood_entries');
    console.log('   - journal_entries');
    console.log('   - insights');
    console.log('   - otps');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  initializeDatabase();
}

module.exports = initializeDatabase;
