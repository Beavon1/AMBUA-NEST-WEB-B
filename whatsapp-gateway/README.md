# Ambua WhatsApp Gateway

Self-hosted Baileys WhatsApp Gateway API for **Ambua Nest Realty** supporting both house-hunting client alerts and automated rent management messaging.

## Render Deployment
1. Push `whatsapp-gateway/` to a repository or deploy via `render.yaml` (includes persistent disk at `/var/data/auth_session`).
2. Open `https://your-gateway.onrender.com/qr` and scan using WhatsApp → Linked Devices.

## Windows PC Hosting (PM2 + Cloudflare Tunnel)
```bash
npm install
set API_SECRET=your-secret-key
pm2 start server.js --name ambua-wa
cloudflared tunnel --url http://localhost:3001
```

## Example Request
```bash
curl -X POST http://localhost:3001/send-message \
  -H "Content-Type: application/json" \
  -H "x-api-key: your-secret-key" \
  -d '{"phone":"0722712935","category":"house_hunting","message":"New 1BR available in Eldoret!"}'
```
