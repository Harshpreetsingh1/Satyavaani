#!/usr/bin/env node

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🚀 Starting Nayavaani Auth Application...\n');

// Check if config.env exists
if (!fs.existsSync('./config.env')) {
  console.log('❌ config.env file not found!');
  console.log('📝 Please copy config.env.example to config.env and update the values.');
  process.exit(1);
}

// Check if MongoDB is running
const mongoose = require('mongoose');
require('dotenv').config({ path: './config.env' });

async function checkMongoDB() {
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
    console.log('✅ MongoDB connection successful');
    await mongoose.disconnect();
    return true;
  } catch (error) {
    console.log('❌ MongoDB connection failed');
    console.log('\n📝 To fix this issue:');
    console.log('1. Install MongoDB: https://www.mongodb.com/try/download/community');
    console.log('2. Start MongoDB service:');
    console.log('   - Windows: net start MongoDB');
    console.log('   - macOS: brew services start mongodb-community');
    console.log('   - Linux: sudo systemctl start mongod');
    console.log('3. Or use MongoDB Atlas (cloud): https://www.mongodb.com/atlas');
    console.log('4. Update MONGODB_URI in config.env if needed\n');
    return false;
  }
}

async function startApp() {
  const mongoOk = await checkMongoDB();
  
  if (!mongoOk) {
    console.log('⚠️  Starting server anyway... (MongoDB will be checked again)');
  }
  
  console.log('🌐 Starting Express server...');
  console.log(`📱 Frontend will be available at: http://localhost:${process.env.PORT || 5000}`);
  console.log(`🔧 API endpoints available at: http://localhost:${process.env.PORT || 5000}/api`);
  console.log('\n📋 Available features:');
  console.log('   • User Registration with Email Verification');
  console.log('   • Secure Login/Logout with JWT');
  console.log('   • Password Reset Functionality');
  console.log('   • Modern Responsive Frontend');
  console.log('   • Comprehensive Security Features');
  console.log('\n🛑 Press Ctrl+C to stop the server\n');
  
  // Start the server
  const server = spawn('node', ['server.js'], { stdio: 'inherit' });
  
  server.on('error', (err) => {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  });
  
  server.on('close', (code) => {
    console.log(`\n🛑 Server stopped with code ${code}`);
    process.exit(code);
  });
  
  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down server...');
    server.kill('SIGINT');
  });
}

startApp().catch(console.error);
