
import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

// ESM local imports must include .js (after TS compiles)
import * as docs from '../controllers/documentController.js';
import * as chat from '../controllers/chatController.js';

const router = Router();

// Ensure uploads dir exists
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

// Configure Multer to store files on disk
const upload = multer({ dest: uploadDir });

// Home page
router.get('/', docs.listDocuments);

// Upload endpoint - field name must match input name="file"
router.post('/upload', upload.single('file'), docs.uploadDocument);

// Chat endpoint
router.post('/chat/ask', chat.ask);

// Delete document
router.post('/docs/:id/delete', docs.deleteDocument);

export default router;
