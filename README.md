# Quitagoias — Envio por E-mail (sem gov.br, sem PDF)

Pronto para subir no **Render** ou em um servidor próprio. Seleção de **um único perfil** (PF/PJ/Representante) e **envio de anexos por e-mail** para `guilherme.amaral@pge.go.gov.br`.

## Rodar localmente
```bash
npm i
cp .env.example .env
# edite .env com seu SMTP
npm start
# abra http://localhost:3000
```

## Render (grátis)
- Create New → **Web Service** → conecte ao GitHub.
- **Build Command**: `npm install`
- **Start Command**: `node server.js`
- Em **Environment**, defina as variáveis do `.env`.

## Observações
- Limite de upload: **25MB por arquivo**, até 30 anexos (ajuste em `server.js`).
- Use remetente do seu próprio domínio (`MAIL_FROM`) com SPF/DKIM/DMARC para boa entregabilidade.
