require('dotenv').config({ path: 'C:/Users/sriva/OneDrive/Desktop/HTML/LLM_bhasni/.env' });
const express = require('express');
const twilio = require('twilio');
const axios = require('axios');
const { MongoClient, ObjectId } = require('mongodb'); // Fixed ObjectID to ObjectId
const { OpenAI } = require('openai');
const { google } = require('googleapis');
const winston = require('winston');
const { Readable } = require('stream');

// Set up Winston logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error', maxsize: 5242880 }), // 5MB
    new winston.transports.File({ filename: 'combined.log', maxsize: 5242880 }), // 5MB
    new winston.transports.Console()
  ]
});

logger.info('Starting server...');

// Initialize Express app
const app = express();
const port = process.env.PORT || 3000;

// Validate environment variables
const requiredEnvVars = [
  'TWILIO_ACCOUNT_SID',
  'TWILIO_AUTH_TOKEN',
  'WEBHOOK_URL',
  'OPENAI_API_KEY',
  'BHASHINI_API_KEY',
  'MONGODB_URI',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_REFRESH_TOKEN'
];
const missingEnvVars = requiredEnvVars.filter((varName) => !process.env[varName]);

if (missingEnvVars.length > 0) {
  logger.error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
  process.exit(1);
}

// Initialize clients
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioClient = twilio(accountSid, authToken);
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const mongoClient = new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 10 });
const DB_NAME = 'nyayaavaani';

// Configure Google Drive API
const oAuth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  'http://localhost:3001/oauth2callback'
);
oAuth2Client.setCredentials({
  refresh_token: process.env.GOOGLE_REFRESH_TOKEN
});
const drive = google.drive({ version: 'v3', auth: oAuth2Client });

// Bhashini API Endpoint
const BHASHINI_API_URL = 'https://dhruva-api.bhashini.gov.in/services/inference/pipeline';

// Bhashini service IDs (will be fetched dynamically)
let bhashiniServiceIds = {
  langDetection: 'ai4bharat/lang-detection-all',
  asr: 'ai4bharat/conformer-multilingual-indo_aryan-gpu--t4',
  tts: 'ai4bharat/indic-tts-coqui-indo_aryan-gpu--t4'
};

// Fetch Bhashini service IDs at startup
async function fetchBhashiniServiceIds() {
  try {
    logger.info('Fetching Bhashini service IDs...');
    const payload = {
      pipelineTasks: [
        { taskType: 'lang-detection' },
        { taskType: 'asr' },
        { taskType: 'tts' }
      ]
    };
    const response = await axios.post(
      BHASHINI_API_URL,
      payload,
      {
        headers: {
          Authorization: process.env.BHASHINI_API_KEY, // Removed 'Bearer' prefix
          'Content-Type': 'application/json'
        }
      }
    );
    const config = response.data.pipelineResponseConfig;

    config.forEach(task => {
      if (task.taskType === 'lang-detection') {
        bhashiniServiceIds.langDetection = task.config[0].serviceId;
      } else if (task.taskType === 'asr') {
        bhashiniServiceIds.asr = task.config[0].serviceId;
      } else if (task.taskType === 'tts') {
        bhashiniServiceIds.tts = task.config[0].serviceId;
      }
    });

    logger.info('Bhashini service IDs fetched successfully:', bhashiniServiceIds);
  } catch (error) {
    logger.error('Failed to fetch Bhashini service IDs:', error.message, error.response?.data || error);
    logger.warn('Using default service IDs. Some Bhashini API calls may fail.');
  }
}

// Fetch service IDs on server startup
fetchBhashiniServiceIds();

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Root endpoint
app.get('/', (req, res) => {
  res.status(200).send('Nyayavaani Call Bot Server');
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).send('Server is running');
});

// Test MongoDB connection
app.get('/test-mongo', async (req, res) => {
  try {
    await mongoClient.connect();
    const db = mongoClient.db(DB_NAME);
    await db.command({ ping: 1 });
    res.status(200).send('MongoDB connected successfully');
  } catch (error) {
    logger.error('MongoDB connection error:', error);
    res.status(500).send('MongoDB connection failed: ' + error.message);
  } finally {
    await mongoClient.close();
  }
});

// Helper function to get the latest audio URL from MongoDB
async function getLatestAudioUrl() {
  try {
    const db = await connectMongo();
    const audioCollection = db.collection('audio_recordings');

    // Fetch the latest audio record, sorted by createdAt in descending order
    const latestAudio = await audioCollection
      .find()
      .sort({ createdAt: -1 }) // Sort by createdAt, descending (newest first)
      .limit(1)
      .toArray();

    if (!latestAudio || latestAudio.length === 0) {
      logger.warn('No audio recordings found in MongoDB');
      return null;
    }

    const audioUrl = latestAudio[0].publicUrl; // Use the Google Drive URL stored in MongoDB
    logger.info(`Fetched latest audio URL: ${audioUrl}`);
    return audioUrl;
  } catch (error) {
    logger.error('Error fetching latest audio URL:', error);
    return null;
  }
}

// Test Bhashini Language Detection with the latest audio
app.get('/test-language', async (req, res) => {
  try {
    const audioUrl = await getLatestAudioUrl();
    if (!audioUrl) {
      return res.status(404).send('No audio recordings available to test language detection.');
    }

    const language = await detectLanguage(audioUrl);
    res.send(`Detected language: ${language}`);
  } catch (error) {
    logger.error('Language detection failed:', error.message);
    res.status(500).send('Language detection failed: ' + error.message);
  }
});

// Test Bhashini STT with the latest audio
app.get('/test-stt', async (req, res) => {
  try {
    const audioUrl = await getLatestAudioUrl();
    if (!audioUrl) {
      return res.status(404).send('No audio recordings available to test STT.');
    }

    const language = 'hi'; // You can make this dynamic if needed
    const transcription = await speechToText(audioUrl, language);
    res.send(`Transcription: ${transcription}`);
  } catch (error) {
    logger.error('STT failed:', error.message);
    res.status(500).send('STT failed: ' + error.message);
  }
});

// Test Bhashini TTS
app.get('/test-tts', async (req, res) => {
  const text = 'Hello, this is a test.';
  const language = 'hi';
  try {
    const audioBase64 = await textToSpeech(text, language);
    res.send(audioBase64 || 'TTS failed');
  } catch (error) {
    logger.error('TTS failed:', error.message);
    res.status(500).send('TTS failed: ' + error.message);
  }
});

// MongoDB connection management
let db;
async function connectMongo() {
  if (!db) {
    await mongoClient.connect();
    db = mongoClient.db(DB_NAME);
  }
  return db;
}

// Store conversation history
async function storeConversation(sessionId, language, userQuery, botResponse) {
  try {
    const db = await connectMongo();
    await db.collection('conversations').updateOne(
      { sessionId },
      {
        $push: {
          history: { userQuery, botResponse, language, timestamp: new Date() }
        }
      },
      { upsert: true }
    );
    logger.info(`Stored conversation for session ${sessionId}`);
  } catch (error) {
    logger.error('MongoDB store error:', error);
  }
}

// Fetch conversation history
async function getConversationHistory(sessionId) {
  try {
    const db = await connectMongo();
    const convo = await db.collection('conversations').findOne({ sessionId });
    return convo ? convo.history : [];
  } catch (error) {
    logger.error('MongoDB fetch error:', error);
    return [];
  }
}

// Upload audio file to Google Drive and return a public URL
 async function uploadToGoogleDrive(audioData) {
  try {
    const fileMetadata = {
      name: `recording_${Date.now()}.wav`,
      mimeType: 'audio/wav'
    };

    // Convert ArrayBuffer to Buffer
    const buffer = Buffer.from(audioData);

    // Create a Readable stream from the Buffer
    const stream = new Readable();
    stream.push(buffer);
    stream.push(null); // Signal the end of the stream

    const media = {
      mimeType: 'audio/wav',
      body: stream // Pass the Readable stream as the body
    };

    const file = await drive.files.create({
      resource: fileMetadata,
      media: media,
      fields: 'id'
    });

    const fileId = file.data.id;
    logger.info(`Audio uploaded to Google Drive with ID: ${fileId}`);

    await drive.permissions.create({
      fileId: fileId,
      requestBody: {
        role: 'reader',
        type: 'anyone'
      }
    });

    const publicUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
    logger.info(`Public URL: ${publicUrl}`);
    return publicUrl;
  } catch (error) {
    logger.error('Google Drive upload error:', error.message, error.response?.data || error);
    throw error;
  }
}
// Store audio metadata in MongoDB and return the document ID
async function storeAudioMetadataInMongoDB(sessionId, publicUrl) {
  try {
    const db = await connectMongo();
    const audioCollection = db.collection('audio_recordings');

    const audioDoc = {
      sessionId: sessionId,
      publicUrl: publicUrl,
      createdAt: new Date()
    };

    const result = await audioCollection.insertOne(audioDoc);
    const audioId = result.insertedId.toString();
    logger.info(`Stored audio metadata in MongoDB with ID: ${audioId}`);
    return audioId;
  } catch (error) {
    logger.error('Error storing audio metadata in MongoDB:', error);
    throw error;
  }
}

// Bhashini Language Detection
async function detectLanguage(audioUrl) {
  try {
    logger.info(`Detecting language for audio: ${audioUrl}`);
    const payload = {
      pipelineTasks: [
        {
          taskType: 'lang-detection',
          config: {
            serviceId: bhashiniServiceIds.langDetection
          }
        }
      ],
      inputData: {
        audio: [
          {
            audioUri: audioUrl
          }
        ]
      }
    };
    const response = await axios.post(
      BHASHINI_API_URL,
      payload,
      {
        headers: {
          Authorization: process.env.BHASHINI_API_KEY, // Removed 'Bearer' prefix
          'Content-Type': 'application/json'
        }
      }
    );
    const language = response.data.pipelineResponse[0].output[0].langPrediction[0].langCode || 'en';
    logger.info(`Detected language: ${language}`);
    return language;
  } catch (error) {
    logger.error('Language detection error:', error.message, error.response?.data || error);
    return 'en';
  }
}

// Bhashini Speech-to-Text
async function speechToText(audioUrl, language) {
  try {
    logger.info(`Transcribing audio: ${audioUrl} in language: ${language}`);
    const payload = {
      pipelineTasks: [
        {
          taskType: 'asr',
          config: {
            serviceId: bhashiniServiceIds.asr,
            language: {
              sourceLanguage: language
            }
          }
        }
      ],
      inputData: {
        audio: [
          {
            audioUri: audioUrl
          }
        ]
      }
    };
    const response = await axios.post(
      BHASHINI_API_URL,
      payload,
      {
        headers: {
          Authorization: process.env.BHASHINI_API_KEY, // Removed 'Bearer' prefix
          'Content-Type': 'application/json'
        }
      }
    );
    const transcription = response.data.pipelineResponse[0].output[0].transcription || '';
    logger.info(`Transcription: ${transcription}`);
    return transcription;
  } catch (error) {
    logger.error('STT error:', error.message, error.response?.data || error);
    return '';
  }
}

// Open AI LLM Processing
async function processWithLLM(query, language, history) {
  const languageMap = {
    'hi': 'Hindi',
    'ta': 'Tamil',
    'en': 'English'
  };
  const langName = languageMap[language] || 'English';
  const systemPrompt = `
    You are Nyayaavaani, a legal assistant specializing in Indian law. Respond in ${langName} with accurate, concise, and empathetic answers to legal queries. Use simple language unless technical details are requested. Maintain context from previous interactions: ${JSON.stringify(history)}.
  `;
  try {
    logger.info(`Processing query with Open AI: ${query}`);
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: systemPrompt },
        ...history.map(h => [
          { role: 'user', content: h.userQuery },
          { role: 'assistant', content: h.botResponse }
        ]).flat(),
        { role: 'user', content: query }
      ]
    });
    const botResponse = response.choices[0].message.content;
    logger.info(`Open AI response: ${botResponse}`);
    return botResponse;
  } catch (error) {
    logger.error('Open AI error:', error.message);
    return `Sorry, I encountered an issue processing your query in ${langName}. Please try again.`;
  }
}

// Bhashini Text-to-Speech
async function textToSpeech(text, language) {
  try {
    logger.info(`Generating TTS for text: ${text} in language: ${language}`);
    const payload = {
      pipelineTasks: [
        {
          taskType: 'tts',
          config: {
            serviceId: bhashiniServiceIds.tts
          }
        }
      ],
      inputData: {
        input: [
          {
            source: text,
            language
          }
        ]
      }
    };
    const response = await axios.post(
      BHASHINI_API_URL,
      payload,
      {
        headers: {
          Authorization: process.env.BHASHINI_API_KEY, // Removed 'Bearer' prefix
          'Content-Type': 'application/json'
        },
        responseType: 'arraybuffer'
      }
    );
    const audioBase64 = `data:audio/mp3;base64,${Buffer.from(response.data).toString('base64')}`;
    logger.info('TTS generated successfully');
    return audioBase64;
  } catch (error) {
    logger.error('TTS error:', error.message, error.response?.data || error);
    return null;
  }
}

// Webhook endpoint
app.post('/webhook', twilio.webhook({
  validate: false,
  url: process.env.WEBHOOK_URL
}), (req, res) => {
  logger.info('Incoming call:', req.body);
  const twiml = new twilio.twiml.VoiceResponse();

  twiml.say({
    voice: 'Polly.Aditi',
    language: 'en-IN'
  }, 'Namaste! Thank you for calling. I am your virtual assistant bot to help with queries related to the Indian judiciary system. Please state your query after the beep.');

  twiml.record({
    action: '/process-query',
    method: 'POST',
    maxLength: 30,
    timeout: 5,
    playBeep: true,
    recordingStatusCallback: '/recording-status',
    recordingStatusCallbackMethod: 'POST'
  });

  twiml.say({
    voice: 'Polly.Aditi',
    language: 'en-IN'
  }, 'We did not receive any input. Please try again.');
  twiml.redirect('/webhook');

  res.type('text/xml');
  res.send(twiml.toString());
});

// Recording status endpoint
app.post('/recording-status', twilio.webhook({
  validate: false,
  url: process.env.WEBHOOK_URL
}), (req, res) => {
  logger.info('Recording status:', req.body);
  res.status(200).send('');
});

// Process query endpoint
app.post('/process-query', twilio.webhook({
  validate: false,
  url: process.env.WEBHOOK_URL
}), async (req, res) => {
  logger.info('Processing query:', req.body);
  const twiml = new twilio.twiml.VoiceResponse();
  const sessionId = req.body.CallSid;
  const userInput = req.body.Digits;
  try {
    if (userInput === '2') {
      twiml.say({ voice: 'Polly.Aditi', language: 'en-IN' }, 'Thank you for calling Nyayavaani. Goodbye.');
      res.type('text/xml');
      return res.send(twiml.toString());
    }

    if (req.body.RecordingStatus === 'absent') {
      logger.error('Recording failed or no speech detected');
      twiml.say({ voice: 'Polly.Aditi', language: 'en-IN' }, 'Sorry, we couldn’t record your query. Please try again.');
      twiml.redirect('/webhook');
      res.type('text/xml');
      return res.send(twiml.toString());
    }

    const audioUrl = req.body.RecordingUrl;
    if (!audioUrl) {
      logger.error('No RecordingUrl provided by Twilio');
      twiml.say({ voice: 'Polly.Aditi', language: 'en-IN' }, 'Sorry, no audio was received. Please try again.');
      twiml.redirect('/webhook');
      res.type('text/xml');
      return res.send(twiml.toString());
    }

    let publicAudioUrl;
    try {
      // Download the Twilio recording
      const audioResponse = await axios.get(audioUrl, {
        auth: {
          username: process.env.TWILIO_ACCOUNT_SID,
          password: process.env.TWILIO_AUTH_TOKEN
        },
        responseType: 'arraybuffer'
      });

      // Upload to Google Drive
      publicAudioUrl = await uploadToGoogleDrive(audioResponse.data);

      // Store metadata in MongoDB
      await storeAudioMetadataInMongoDB(sessionId, publicAudioUrl);
      logger.info(`Audio URL for Bhashini: ${publicAudioUrl}`);
    } catch (error) {
      logger.error('Error uploading audio to Google Drive or storing metadata:', error);
      twiml.say({ voice: 'Polly.Aditi', language: 'en-IN' }, 'Sorry, there was an issue accessing your audio. Please try again.');
      twiml.redirect('/webhook');
      res.type('text/xml');
      return res.send(twiml.toString());
    }

    const language = await detectLanguage(publicAudioUrl);
    const userQuery = await speechToText(publicAudioUrl, language);
    if (!userQuery) {
      twiml.say({ voice: 'Polly.Aditi', language: 'en-IN' }, 'Sorry, I could not understand your query. Please try again.');
      twiml.redirect('/webhook');
      res.type('text/xml');
      return res.send(twiml.toString());
    }

    const history = await getConversationHistory(sessionId);
    const botResponse = await processWithLLM(userQuery, language, history);
    let audioUrlResponse = await textToSpeech(botResponse, language);
    if (!audioUrlResponse) {
      logger.warn('TTS failed, falling back to Polly');
      twiml.say({ voice: 'Polly.Aditi', language: 'en-IN' }, botResponse);
    } else {
      twiml.play(audioUrlResponse);
    }

    await storeConversation(sessionId, language, userQuery, botResponse);
    twiml.say({ voice: 'Polly.Aditi', language: 'en-IN' }, 'Do you have another query? Please speak after the beep.');
    twiml.record({
      action: '/process-query',
      method: 'POST',
      maxLength: 30,
      timeout: 5,
      playBeep: true,
      recordingStatusCallback: '/recording-status',
      recordingStatusCallbackMethod: 'POST'
    });

    twiml.redirect('/exit');
    res.type('text/xml');
    res.send(twiml.toString());
  } catch (error) {
    logger.error('Error processing query:', error);
    twiml.say({ voice: 'Polly.Aditi', language: 'en-IN' }, 'An error occurred. Please try again.');
    twiml.redirect('/webhook');
    res.type('text/xml');
    res.send(twiml.toString());
  }
});


// Exit endpoint
app.post('/exit', twilio.webhook({
  validate: false,
  url: process.env.WEBHOOK_URL
}), (req, res) => {
  const twiml = new twilio.twiml.VoiceResponse();
  twiml.say({ voice: 'Polly.Aditi', language: 'en-IN' }, 'Thank you for calling Nyayavaani. Goodbye.');
  twiml.hangup();
  res.type('text/xml');
  res.send(twiml.toString());
});

// Function to delete old audio metadata
async function deleteOldAudioMetadata() {
  try {
    const db = await connectMongo();
    const audioCollection = db.collection('audio_recordings');
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await audioCollection.deleteMany({ createdAt: { $lt: oneDayAgo } });
    logger.info('Deleted old audio metadata');
  } catch (error) {
    logger.error('Error deleting old audio metadata:', error);
  }
}

// Schedule cleanup every 24 hours
setInterval(deleteOldAudioMetadata, 24 * 60 * 60 * 1000);

// Start the server
app.listen(port, () => {
  logger.info(`Server running on port ${port}`);
  logger.info(`Webhook URL: ${process.env.WEBHOOK_URL}`);
  logger.info('Server is ready to receive Twilio webhook requests.');
});

// Keep-alive log
setInterval(() => {
  logger.info('Server is still running at', new Date().toISOString());
}, 300000);

// Error handling
process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
});

// Cleanup on server shutdown
process.on('SIGTERM', async () => {
  logger.info('Shutting down server...');
  await mongoClient.close();
  process.exit(0);
});  
