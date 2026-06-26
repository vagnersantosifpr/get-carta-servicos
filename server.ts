import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

// Set up JSON parsing with a limit for emails data
app.use(express.json({ limit: "15mb" }));

// Initialize Gemini API
const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = geminiApiKey ? new GoogleGenAI({ apiKey: geminiApiKey }) : null;

// Helper to decode Gmail base64url content
function decodeBase64Url(str: string): string {
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  try {
    return Buffer.from(base64, "base64").toString("utf-8");
  } catch (err) {
    return "";
  }
}

interface GmailPart {
  mimeType: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

function getBodyFromParts(parts: GmailPart[]): string {
  let body = "";
  for (const part of parts) {
    if (part.mimeType === "text/plain" && part.body?.data) {
      body += decodeBase64Url(part.body.data) + "\n";
    } else if (part.parts) {
      body += getBodyFromParts(part.parts);
    }
  }
  return body;
}

function getGmailMessageBody(payload: any): string {
  if (!payload) return "";
  if (payload.mimeType === "text/plain" && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (payload.parts) {
    const textBody = getBodyFromParts(payload.parts);
    if (textBody) return textBody;
  }
  // Fallback to text/html stripped
  if (payload.parts) {
    for (const part of payload.parts) {
      if (part.mimeType === "text/html" && part.body?.data) {
        const html = decodeBase64Url(part.body.data);
        return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      }
    }
  }
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  return "";
}

function getHeaderValue(headers: { name: string; value: string }[], name: string): string {
  if (!headers) return "";
  const header = headers.find(h => h.name.toLowerCase() === name.toLowerCase());
  return header ? header.value : "";
}

// Check api health and configs
app.get("/api/config", (req, res) => {
  res.json({
    hasGeminiKey: !!process.env.GEMINI_API_KEY,
  });
});

// Endpoint to fetch and analyze emails
app.post("/api/analyze-emails", async (req, res) => {
  const { accessToken, query, limit = 15 } = req.body;

  
  if (!accessToken) {
    return res.status(401).json({ error: "Access token is required" });
  }

  if (!ai) {
    return res.status(500).json({ error: "Gemini API is not configured on the server." });
  }

  try {
    // 1. List messages from Gmail using the requested limit (e.g., 2000, 4000, or 6000)
    const qParam = query ? `&q=${encodeURIComponent(query)}` : "";
    const scanLimit = Number(limit) || 2000;
    const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${scanLimit}${qParam}`;
    
    const listRes = await fetch(listUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!listRes.ok) {
      const errorMsg = await listRes.text();
      throw new Error(`Gmail API List error: ${listRes.status} - ${errorMsg}`);
    }

    const listData = await listRes.json();
    const messages = listData.messages || [];

    if (messages.length === 0) {
      return res.json({
        services: [],
        emailsAnalyzed: 0,
        queryUsed: query || "none",
        message: "Nenhum e-mail encontrado para análise."
      });
    }

    // 2. Fetch details for each message up to a safe threshold (e.g., top 40)
    // This allows searching thousands of messages fast, then analyzing the most recent/relevant ones
    const messagesToDetail = messages.slice(0, 40);
    const detailPromises = messagesToDetail.map(async (msg: { id: string }) => {
      try {
        const detailUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=full`;
        const detailRes = await fetch(detailUrl, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (!detailRes.ok) return null;

        const detailData = await detailRes.json();
        const headers = detailData.payload?.headers || [];
        const subject = getHeaderValue(headers, "subject");
        const from = getHeaderValue(headers, "from");
        const date = getHeaderValue(headers, "date");
        const body = getGmailMessageBody(detailData.payload);
        const snippet = detailData.snippet || "";

        return {
          id: msg.id,
          subject,
          from,
          date,
          snippet,
          // Limit body length per email to avoid exceeding token limit
          body: body.slice(0, 1500),
        };
      } catch (err) {
        console.error(`Error fetching email ${msg.id}:`, err);
        return null;
      }
    });

    const detailedEmails = (await Promise.all(detailPromises)).filter(Boolean);

    if (detailedEmails.length === 0) {
      return res.json({
        services: [],
        emailsAnalyzed: 0,
        queryUsed: query || "none",
        message: "Não foi possível carregar os detalhes de nenhum e-mail."
      });
    }

    // 3. Construct Gemini Prompt
    const emailsSummaryText = detailedEmails.map((email: any, index: number) => {
      return `--- EMAIL #${index + 1} ---
ID: ${email.id}
De: ${email.from}
Assunto: ${email.subject}
Data: ${email.date}
Snippet: ${email.snippet}
Conteúdo: ${email.body.slice(0, 1000)}
------------------------`;
    }).join("\n\n");

    const systemPrompt = `Você é um analista institucional especialista na criação de Cartas de Serviços ao Usuário do Setor Público Brasileiro (Instrução Normativa e Lei nº 13.460/2017).
Sua tarefa é ler um conjunto de e-mails de uma conta de e-mail institucional e deduzir quais são os serviços recorrentes que este setor realiza.

Para cada serviço identificado nas interações de e-mail, extraia e infira de forma profissional:
1. Nome do Serviço: Título claro, direto e em formato de serviço (ex: "Emissão de Certificados", "Atendimento de Chamados de TI", "Reserva de Salas").
2. Descrição: Resumo de o que é o serviço e sua finalidade.
3. Público-alvo: Quem utiliza (ex: Estudantes, Servidores, Comunidade Externa).
4. Canais de Atendimento: Meios de acesso a esse serviço (ex: E-mail institucional, Portal do Aluno, Sistema SUAP, presencial).
5. Etapas / Requisitos: Passo a passo de como solicitar e documentos/requisitos necessários.
6. Prazo Estimado de Atendimento: Estimativa de tempo para a resposta ou realização do serviço (ex: "Até 48 horas", "5 dias úteis"), baseada nos e-mails ou em termos razoáveis se não especificado.
7. E-mails de evidência: Uma lista com o Assunto dos e-mails que deram origem a este serviço.

Dica: Tente consolidar solicitações parecidas em serviços consolidados de modo a ter uma Carta de Serviços limpa e elegante, mas sem perder detalhes importantes. Não invente serviços que não possuam alguma correspondência nos e-mails fornecidos.`;

    // 4. Query Gemini to get structured output
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        systemPrompt,
        `Analise os seguintes e-mails e gere a lista de serviços para a Carta de Serviços do Setor:\n\n${emailsSummaryText}`
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            services: {
              type: Type.ARRAY,
              description: "Lista de serviços institucionais identificados a partir dos e-mails.",
              items: {
                type: Type.OBJECT,
                properties: {
                  name: {
                    type: Type.STRING,
                    description: "Nome formal do serviço."
                  },
                  description: {
                    type: Type.STRING,
                    description: "O que é e o que resolve."
                  },
                  targetAudience: {
                    type: Type.STRING,
                    description: "Público-alvo (ex: Alunos, Docentes, Comunidade Externa, etc.)"
                  },
                  channels: {
                    type: Type.STRING,
                    description: "Canais de atendimento para solicitar o serviço."
                  },
                  requirementsAndSteps: {
                    type: Type.STRING,
                    description: "Passo a passo ou requisitos para solicitar."
                  },
                  estimatedTime: {
                    type: Type.STRING,
                    description: "Prazo estimado de execução ou resposta."
                  },
                  evidenceEmails: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Assuntos ou identificadores de e-mails que evidenciam esse serviço."
                  }
                },
                required: ["name", "description", "targetAudience", "channels", "requirementsAndSteps", "estimatedTime", "evidenceEmails"]
              }
            },
            sectorInferredName: {
              type: Type.STRING,
              description: "Nome do setor sugerido/inferido com base nos assuntos de e-mail (ex: Secretaria Acadêmica, Núcleo de TI, Direção Geral, etc.)."
            },
            analysisSummary: {
              type: Type.STRING,
              description: "Resumo geral da análise executada sobre o lote de e-mails recebido."
            }
          },
          required: ["services", "sectorInferredName", "analysisSummary"]
        }
      }
    });

    const resultText = response.text || "{}";
    const parsedResult = JSON.parse(resultText);

    res.json({
      ...parsedResult,
      emailsAnalyzed: messages.length,
      queryUsed: query || "none",
    });

  } catch (err: any) {
    console.error("Error analyzing emails:", err);
    res.status(500).json({ error: err.message || "Erro desconhecido ao processar análise." });
  }
});

// Vite & Static routing setup
async function setupVite() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express server running on http://localhost:${PORT}`);
  });
}

setupVite().catch((err) => {
  console.error("Failed to start server:", err);
});
