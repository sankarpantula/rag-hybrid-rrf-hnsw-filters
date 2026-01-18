import express from 'express';
import path from 'path';
import router from './routes/index.js'; // note the .js

const app = express();

app.use(express.json({ limit: '2mb' }));          // Needed for JSON body
app.use(express.urlencoded({ extended: true }));   // Not required for /chat/ask but ok

// Serve static assets (CSS/JS) for the page:
app.use('/public', express.static(path.join(process.cwd(), 'src', 'public')));

// EJS view engine (so res.render('documents') works)
app.set('view engine', 'ejs');
app.set('views', path.join(process.cwd(), 'src', 'views'));

// Routes last
app.use('/', router);

export default app;
