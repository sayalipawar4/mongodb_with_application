const express = require('express');
const mongoose = require('mongoose');
const morgan = require('morgan');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 8080;

// Middleware
app.use(morgan('dev'));
app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

// MongoDB connection
const {
  MONGO_HOST = 'localhost',
  MONGO_PORT = '27017',
  MONGO_DB = 'k8s_app',
  MONGO_USER,
  MONGO_PASSWORD,
} = process.env;

const authPart = MONGO_USER && MONGO_PASSWORD ? `${MONGO_USER}:${MONGO_PASSWORD}@` : '';
const mongoUri = `mongodb://${authPart}${MONGO_HOST}:${MONGO_PORT}/${MONGO_DB}?authSource=admin`;

// Improved MongoDB connection with better error handling
mongoose
  .connect(mongoUri, {
    serverSelectionTimeoutMS: 30000, // 30 seconds timeout
    socketTimeoutMS: 45000,
  })
  .then(() => {
    console.log('✅ Connected to MongoDB at', `${MONGO_HOST}:${MONGO_PORT}/${MONGO_DB}`);
  })
  .catch((err) => {
    console.error('❌ MongoDB connection error:', err.message);
    // Don't exit - let the app start and retry on first request
  });

// Handle connection events
mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected. Attempting to reconnect...');
});

// Simple Item model
const itemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    status: { type: String, enum: ['Pending', 'In Progress', 'Done'], default: 'Pending' },
  },
  { timestamps: true }
);

const Item = mongoose.model('Item', itemSchema);

// API routes
app.get('/api/items', async (req, res) => {
  try {
    const items = await Item.find().sort({ createdAt: -1 });
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch items' });
  }
});

app.post('/api/items', async (req, res) => {
  try {
    const { title, description, status } = req.body;
    const item = await Item.create({ title, description, status });
    res.status(201).json(item);
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: 'Failed to create item', details: err.message });
  }
});

app.put('/api/items/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, status } = req.body;
    const item = await Item.findByIdAndUpdate(
      id,
      { title, description, status },
      { new: true, runValidators: true }
    );
    if (!item) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.json(item);
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: 'Failed to update item', details: err.message });
  }
});

app.delete('/api/items/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await Item.findByIdAndDelete(id);
    if (!result) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: 'Failed to delete item', details: err.message });
  }
});

// Health check
app.get('/healthz', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});


