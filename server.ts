import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '10mb' }));

  app.post('/api/vision/analyze', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập trong Settings > Secrets để sử dụng Gemini Vision.',
      });
      return;
    }

    const { imageBase64, mimeType, packageHint } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      packageHint?: string;
    };

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Thiếu dữ liệu hình ảnh gói hàng để phân tích.' });
      return;
    }

    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    const safeMimeType =
      typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';
    const hint = typeof packageHint === 'string' && packageHint.trim() ? packageHint.trim() : 'Không có';

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMimeType,
                data: cleanBase64,
              },
            },
            {
              text:
                'Bạn là trợ lý điều phối giao hàng Anh Shiper CuTe tại Rạch Giá, Kiên Giang. ' +
                'Hãy quan sát kỹ kiện hàng trong ảnh và phân loại vào đúng 1 trong 4 nhóm riskLevel: ' +
                '"standard" (hàng thông thường), "fragile" (hàng dễ vỡ như thủy tinh, gốm, kính, điện tử), ' +
                '"hot_liquid" (đồ ăn nóng, nước uống, trà sữa, cà phê, chất lỏng dễ đổ), ' +
                'hoặc "bulky" (hàng cồng kềnh, thùng lớn, kích thước quá khổ xe máy). ' +
                `Ghi chú bổ sung từ khách/tài xế: ${hint}.`,
            },
          ],
        },
        config: {
          systemInstruction:
            'Trả lời ngắn gọn, thực tế bằng tiếng Việt cho tài xế giao hàng xe máy tại Rạch Giá. ' +
            'Các cảnh báo an toàn cần cụ thể theo tình trạng đóng gói nhìn thấy trong ảnh.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              riskLevel: {
                type: Type.STRING,
                enum: ['standard', 'fragile', 'hot_liquid', 'bulky'],
                description: 'Nhóm rủi ro vận chuyển của kiện hàng.',
              },
              itemSummary: {
                type: Type.STRING,
                description: 'Tóm tắt ngắn gọn tên hoặc đặc điểm kiện hàng.',
              },
              detailedDescription: {
                type: Type.STRING,
                description: 'Mô tả chi tiết tình trạng kiện hàng và khuyến nghị đặt xe.',
              },
              safetyWarnings: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Danh sách 2 đến 3 lưu ý an toàn cụ thể khi vận chuyển.',
              },
            },
            required: ['riskLevel', 'itemSummary', 'detailedDescription', 'safetyWarnings'],
          },
        },
      });

      const rawText = response.text?.trim() ?? '';
      const parsed = JSON.parse(rawText) as {
        riskLevel?: string;
        itemSummary?: string;
        detailedDescription?: string;
        safetyWarnings?: string[];
      };

      const validRisk =
        parsed.riskLevel === 'fragile' ||
        parsed.riskLevel === 'hot_liquid' ||
        parsed.riskLevel === 'bulky' ||
        parsed.riskLevel === 'standard'
          ? parsed.riskLevel
          : 'standard';

      res.json({
        riskLevel: validRisk,
        itemSummary: parsed.itemSummary || 'Kiện hàng đã kiểm tra',
        detailedDescription: parsed.detailedDescription || '',
        safetyWarnings: Array.isArray(parsed.safetyWarnings) ? parsed.safetyWarnings : [],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Lỗi kết nối Gemini Vision.';
      console.error('Gemini Vision error:', err);
      res.status(502).json({ error: `Không thể phân tích ảnh qua Gemini Vision: ${message}` });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
