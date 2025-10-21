# Quitagoias — E-mail (PF/PJ/Procurador) — v2
- Sem gov.br, sem PDF.
- Seleção de **um único perfil**.
- Uploads em **lista** (uma linha por campo).
- Declaração em **duas checkboxes** (penas da lei + LGPD).
- **E-mail com anexos** ao endereço institucional (`RECIPIENT`).
- **E-mail de comprovante** ao solicitante (assunto fixo: `QUITAGOIÁS: Comprovante de Protocolo`).

## Como rodar localmente
```bash
npm i
cp .env.example .env
# preencha SMTP_*
npm start
# http://localhost:3000
```

## Render
Build: `npm install`  •  Start: `node server.js`  •  Configure as variáveis do `.env` em Settings → Environment.
