import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

const limiter = rateLimit({ windowMs: 60_000, max: 60 });
app.use(limiter);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 30 }
});

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587', 10),
  secure: process.env.SMTP_SECURE === 'true',
  auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
});

app.post('/api/submit', upload.any(), async (req, res) => {
  try {
    const fields = req.body || {};
    const files = req.files || [];
    const role = fields.role;
    if (!role || !['PF','PJ','REP'].includes(role)) {
      return res.status(400).json({ error: 'Perfil inválido.' });
    }
    if (files.length === 0) {
      return res.status(400).json({ error: 'Inclua os anexos obrigatórios.' });
    }

    const hash = crypto.createHash('sha256');
    hash.update(JSON.stringify(fields));
    for (const f of files) hash.update(f.buffer);
    const digest = hash.digest('hex');

    const subject = `Quitagoias – Cadastro ${role} – ${new Date().toLocaleString('pt-BR')}`;
    const textParts = [
      'Cadastro Quitagoias – Transação Tributária',
      `Perfil: ${role}`,
      '',
      'Campos informados:',
      JSON.stringify(fields, null, 2),
      '',
      `Hash (SHA-256) do envio: ${digest}`
    ];

    const attachments = files.map(f => ({ filename: f.originalname, content: f.buffer, contentType: f.mimetype }));

    const mail = await transporter.sendMail({
      from: process.env.MAIL_FROM || 'nao-responda@seu-dominio.br',
      to: process.env.RECIPIENT || 'guilherme.amaral@pge.go.gov.br',
      subject,
      text: textParts.join('\n'),
      attachments
    });

    const submissionId = crypto.randomUUID();
    res.json({ ok: true, submissionId, hash: digest, messageId: mail.messageId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Falha ao processar o envio.' });
  }
});

app.use(express.static(path.join(__dirname, 'public')));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Servidor iniciado em http://localhost:${port}`));
