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

function summarize(fields) {
  const role = fields.role;
  const lines = [`Perfil: ${role}`];
  if (role === 'PF') {
    lines.push(`Nome: ${fields.pf_nome || ''}`);
    lines.push(`CPF: ${fields.pf_cpf || ''}`);
    lines.push(`E-mail: ${fields.pf_email || ''}`);
    lines.push(`Telefone: ${fields.pf_tel || ''}`);
  } else if (role === 'PJ') {
    lines.push(`Empresa: ${fields.pj_nome || ''}`);
    lines.push(`CNPJ: ${fields.pj_cnpj || ''}`);
    lines.push(`E-mail: ${fields.pj_email || ''}`);
    lines.push(`Telefone: ${fields.pj_tel || ''}`);
  } else if (role === 'REP') {
    lines.push(`Tipo: ${fields.rep_tipo || ''}`);
    lines.push(`Representante: ${fields.rep_nome || ''}`);
    lines.push(`CPF do Representante: ${fields.rep_cpf || ''}`);
    lines.push(`Representado (CPF/CNPJ): ${fields.contrib_id || ''}`);
    lines.push(`E-mail: ${fields.rep_email || ''}`);
    lines.push(`Telefone: ${fields.rep_tel || ''}`);
  }
  return lines.join('\n');
}

function extractApplicantEmail(fields) {
  if (fields.role === 'PF') return fields.pf_email;
  if (fields.role === 'PJ') return fields.pj_email;
  if (fields.role === 'REP') return fields.rep_email;
  return null;
}

app.post('/api/submit', upload.any(), async (req, res) => {
  try {
    const fields = req.body || {};
    const files = req.files || [];
    let role = fields.role;
    // Inferir role se não veio no multipart body
    if (!role) {
      if (fields.pf_nome || fields.pf_cpf) role = 'PF';
      else if (fields.pj_nome || fields.pj_cnpj) role = 'PJ';
      else if (fields.rep_nome || fields.contrib_id) role = 'REP';
    }
    if (!role || !['PF','PJ','REP'].includes(role)) {
      return res.status(400).json({ error: 'Perfil inválido.' });
    }
    if (files.length === 0) {
      return res.status(400).json({ error: 'Inclua os anexos obrigatórios.' });
    }

    const submissionId = crypto.randomUUID();

    // hash de integridade
    const hash = crypto.createHash('sha256');
    hash.update(JSON.stringify(fields));
    for (const f of files) hash.update(f.buffer);
    const digest = hash.digest('hex');

    const summary = summarize(fields);

    // e-mail institucional (com anexos)
    await transporter.sendMail({
      from: process.env.MAIL_FROM || 'nao-responda@seu-dominio.br',
      to: process.env.RECIPIENT || 'guilherme.amaral@pge.go.gov.br',
      subject: `Quitagoias – Cadastro ${role} – Protocolo ${submissionId}`,
      text: [
        'Cadastro Quitagoias – Transação Tributária',
        `Protocolo: ${submissionId}`,
        '',
        summary,
        '',
        'Observação: Nos termos do artigo 5°, § 5° do Edital n° 001/2025, o solicitante poderá ser estado a complementar as informações ou documentação necessária para formalização do cadastro, através do e-mail informado. Fique atento às comunicações oficiais.',
        '',
        `Hash (SHA-256) do envio: ${digest}`
      ].join('\n'),
      attachments: files.map(f => ({ filename: f.originalname, content: f.buffer, contentType: f.mimetype }))
    });

    // e-mail de comprovante ao solicitante (sem anexos)
    const applicantEmail = extractApplicantEmail(fields);
    if (applicantEmail) {
      await transporter.sendMail({
        from: process.env.MAIL_FROM || 'nao-responda@seu-dominio.br',
        to: applicantEmail,
        subject: 'QUITAGOIÁS: Comprovante de Protocolo',
        text: [
          'Seu protocolo no Programa Quitagoias foi realizado com sucesso.',
          `Protocolo: ${submissionId}`,
          '',
          'Síntese das informações encaminhadas:',
          summary,
          '',
          'Observação: Nos termos do artigo 5°, § 5° do Edital n° 001/2025, o solicitante poderá ser estado a complementar as informações ou documentação necessária para formalização do cadastro, através do e-mail informado. Fique atento às comunicações oficiais.',
          '',
          'Este e-mail não recebe respostas.'
        ].join('\n')
      });
    }

    res.json({ ok: true, submissionId, hash: digest });
  } catch (err) {
    console.error('Erro em /api/submit:', err);
    res.status(500).json({ error: 'Falha ao processar o envio', detail: (err && err.message) || 'sem detalhe' });
  }
});

app.use(express.static(path.join(__dirname, 'public')));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Servidor iniciado em http://localhost:${port}`));
