import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

// Gemini initialization
const ai = new GoogleGenAI({ 
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// API Routes
app.post("/api/parse-auction", async (req, res) => {
  try {
    const { chatText } = req.body;

    if (!chatText) {
      return res.status(400).json({ error: "No chat text provided" });
    }

    const prompt = `
      Você é um especialista em numismática e assistente de precisão cirúrgica para a "Rainha Numismática".
      Sua missão é processar um arquivo de texto de chat do WhatsApp e gerar um relatório final de arremates INCONTESTÁVEL.

      DIRETRIZES TÉCNICAS DE EXACIDÃO:
      1. IDENTIFICAÇÃO DE CLIENTES (NOME vs NÚMERO): 
         - Priorize o NOME se disponível (ex: "João Silva", "Maria Numismática").
         - Se o log mostrar o formato "Número ~Nome" (ex: "+55... ~Ricardinho"), use o Nome "Ricardinho".
         - Se houver APENAS o número (ex: "+55 11 99999-9999"), use o número exatamente como está.
         - NUNCA abrevie nomes. Mantenha o nome completo para que o leiloeiro saiba exatamente quem é o cliente.
      
      2. DESCRIÇÕES: Extraia a descrição completa. Inclua o termo "BRINDE" ou "PRESENTE" na descrição se for o caso.
      
      MODELOS DE ARREMATE E REGRAS DE OURO:
      - MODELO LANCE LIVRE (Bidding): 1 Ganhador. O maior lance vence.
      - MODELO PREÇO FIXO (Claim): Múltiplos Ganhadores Possíveis.
        * O leiloeiro lança o valor unitário e a quantidade disponível.
        * TODOS os usuários que se manifestarem positivamente ("EU", "QUERO", "VEM", "MINHA") arrematam.
        * Se 10 pessoas disserem "EU", as 10 arrematam (desde que haja estoque, se mencionado). 
        * IMPORTANTE: Não pare no primeiro "EU". Continue lendo até o leiloeiro fechar o lote ou abrir o próximo.
      - BRINDES/SORTEIOS: Identifique brindes. O valor unitário é 0. O ganhador é quem o leiloeiro designar.

      ESTRUTURA DE DADOS REQUERIDA (JSON):
      {
        "status": "success",
        "auctionData": {
          "totalLots": number,
          "lots": [
            {
              "id": "string (ex: 01)",
              "type": "lance_livre" | "preco_fixo",
              "description": "string completa",
              "unitValue": number,
              "winners": [
                { "name": "Nome Completo", "quantity": number }
              ],
              "bids": [{ "user": "Nome Completo", "value": number }]
            }
          ],
          "clients": [
            {
              "name": "Nome Completo",
              "totalPurchase": number,
              "arrematados": [
                { "lotId": "string", "description": "string", "value": number, "quantity": number, "totalLotValue": number }
              ]
            }
          ]
        }
      }

      CONTEXTO: Verifique sempre o histórico para não perder lances que ocorrem enquanto o leiloeiro está digitando a confirmação.
      
      TEXTO DO CHAT:
      ${chatText}
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const result = JSON.parse(response.text || "{}");
    res.json(result);
  } catch (error: any) {
    console.error("Error parsing auction:", error);
    res.status(500).json({ error: error.message || "Failed to parse auction" });
  }
});

// Vite middleware for development
async function setupVite() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

setupVite();
