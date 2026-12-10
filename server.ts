import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import zlib from 'zlib';
import { execFile } from 'child_process';
import { promisify } from 'util';
import multer from 'multer';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { INITIAL_PRODUCTS } from './src/data/catalogue.ts';
import { DEFAULT_STOREFRONT_CONFIG } from './src/data/storefrontConfig.ts';

const execFileAsync = promisify(execFile);

const ROOT_DIR = process.cwd();
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');
const AISTUDIO_ASSETS_DIR = path.resolve(PUBLIC_DIR, 'assets', 'aistudio');
const UPLOADS_VIDEO_DIR = path.resolve(PUBLIC_DIR, 'uploads', 'videos');
const CROPPED_VIDEO_DIR = path.resolve(UPLOADS_VIDEO_DIR, 'cropped');
const POSTERS_DIR = path.resolve(UPLOADS_VIDEO_DIR, 'posters');
const TMP_FRAMES_DIR = path.resolve(ROOT_DIR, '.tmp_video_frames');

for (const dir of [UPLOADS_VIDEO_DIR, CROPPED_VIDEO_DIR, POSTERS_DIR, TMP_FRAMES_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const ADMIN_EMAILS = new Set([
  'musclemenia8@gmail.com',
  'maliyan04@icloud.com',
]);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Safely resolve a media URL path strictly within allowed local public media directories
function resolveSafeLocalMediaPath(mediaUrl: string): string | null {
  if (typeof mediaUrl !== 'string' || !mediaUrl.startsWith('/')) return null;
  if (mediaUrl.includes('..') || mediaUrl.includes('\0')) return null;

  const cleaned = mediaUrl.replace(/^\/+/, '');
  const resolved = path.resolve(PUBLIC_DIR, cleaned);

  const allowedRoots = [AISTUDIO_ASSETS_DIR, UPLOADS_VIDEO_DIR];
  const isInside = allowedRoots.some(
    (root) => resolved.startsWith(root + path.sep) && fs.existsSync(resolved)
  );
  return isInside ? resolved : null;
}

// Verify Firebase Auth ID token for protected Admin API routes
async function requireVerifiedAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!lookupRes.ok) {
      res.status(401).json({ error: 'Session verification failed.' });
      return;
    }

    const data = (await lookupRes.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };
    const account = data.users?.[0];
    if (
      !account ||
      !account.emailVerified ||
      !account.email ||
      !ADMIN_EMAILS.has(account.email.toLowerCase())
    ) {
      res.status(403).json({
        error: 'Verified ANJALI JEWELS administrator privileges required.',
      });
      return;
    }

    (req as Request & { adminEmail?: string; adminUid?: string }).adminEmail =
      account.email;
    (req as Request & { adminEmail?: string; adminUid?: string }).adminUid =
      account.localId;
    next();
  } catch (error) {
    console.error('Admin token verification error:', error);
    res.status(500).json({ error: 'Could not verify administrator session.' });
  }
}

// Verify Firebase Auth ID token for authenticated customer checkout & payment endpoints
async function requireVerifiedCustomer(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Customer sign-in required before initiating payment.' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    res.status(401).json({ error: 'Invalid customer authentication token.' });
    return;
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!lookupRes.ok) {
      res.status(401).json({ error: 'Session verification failed. Please sign in again.' });
      return;
    }

    const data = (await lookupRes.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };
    const account = data.users?.[0];
    if (!account || !account.localId || !account.emailVerified) {
      res.status(403).json({
        error: 'A verified customer account is required to complete checkout.',
      });
      return;
    }

    (req as Request & { customerUid?: string; customerEmail?: string }).customerUid =
      account.localId;
    (req as Request & { customerUid?: string; customerEmail?: string }).customerEmail =
      account.email || '';
    next();
  } catch (error) {
    console.error('Customer token verification error:', error);
    res.status(500).json({ error: 'Could not verify customer session.' });
  }
}

// =========================================================================
// AUTHORITATIVE SERVER-SIDE PRICING, MAX QTY = 1, SHIPPING & COD ADVANCE ENGINE
// =========================================================================
const FIXED_SHIPPING_CHARGE = 100;
const COD_ADVANCE_REQUIRED = 100;
const MAX_QUANTITY_PER_PRODUCT = 1;
const SERVER_PRODUCT_MAP = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));

interface PaymentSessionRecord {
  sessionId: string;
  idempotencyKey: string;
  uid: string;
  paymentMethod: 'online' | 'cod';
  items: Array<{
    productId: string;
    code: string;
    name: string;
    category: string;
    imageUrl: string;
    sellingPrice: number;
    quantity: 1;
  }>;
  subtotal: number;
  discountCode?: string;
  discountAmount: number;
  shippingCharge: number;
  codCharge: number;
  totalAmount: number;
  payableNow: number;
  codAdvancePaid: number;
  remainingCodAmount: number;
  gatewayMode: 'razorpay' | 'anjali_gateway';
  razorpayOrderId?: string;
  status: 'created' | 'verified' | 'failed';
  transactionId?: string;
  createdAt: number;
}

const paymentSessionsById = new Map<string, PaymentSessionRecord>();
const paymentSessionIdByIdempotency = new Map<string, string>();

interface RawOrderItemInput {
  productId?: unknown;
  quantity?: unknown;
}

function validateAndComputeOrderTotals(params: {
  items: unknown;
  paymentMethod: unknown;
  discountCode?: unknown;
}):
  | {
      ok: true;
      paymentMethod: 'online' | 'cod';
      items: PaymentSessionRecord['items'];
      subtotal: number;
      discountCode?: string;
      discountAmount: number;
      shippingCharge: number;
      codCharge: number;
      totalAmount: number;
      payableNow: number;
      codAdvancePaid: number;
      remainingCodAmount: number;
    }
  | { ok: false; status: number; error: string } {
  const { items, paymentMethod, discountCode } = params;

  if (paymentMethod !== 'online' && paymentMethod !== 'cod') {
    return {
      ok: false,
      status: 400,
      error: 'Invalid payment method. Choose Online Payment or Cash on Delivery.',
    };
  }

  if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
    return {
      ok: false,
      status: 400,
      error: 'Your order must include between 1 and 30 curated jewellery pieces.',
    };
  }

  const seenProductIds = new Set<string>();
  const verifiedItems: PaymentSessionRecord['items'] = [];

  for (const raw of items as RawOrderItemInput[]) {
    const productId = typeof raw?.productId === 'string' ? raw.productId.trim() : '';
    const quantity = Number(raw?.quantity);

    if (!productId) {
      return { ok: false, status: 400, error: 'Each item must specify a valid product ID.' };
    }

    if (!Number.isInteger(quantity) || quantity !== MAX_QUANTITY_PER_PRODUCT) {
      return {
        ok: false,
        status: 400,
        error:
          'Maximum order quantity is strictly 1 piece per product. Requests exceeding 1 piece are rejected.',
      };
    }

    if (seenProductIds.has(productId)) {
      return {
        ok: false,
        status: 400,
        error:
          'Duplicate product detected in order. Maximum order quantity is strictly 1 piece per product.',
      };
    }
    seenProductIds.add(productId);

    const authoritativeProduct = SERVER_PRODUCT_MAP.get(productId);
    if (!authoritativeProduct || !authoritativeProduct.isVisible) {
      return {
        ok: false,
        status: 400,
        error: `Product "${productId}" is unavailable in the ANJALI JEWELS catalogue.`,
      };
    }

    if (
      authoritativeProduct.availability === 'out_of_stock' ||
      authoritativeProduct.stockQuantity < 1
    ) {
      return {
        ok: false,
        status: 409,
        error: `"${authoritativeProduct.name}" is currently out of stock.`,
      };
    }

    verifiedItems.push({
      productId: authoritativeProduct.id,
      code: authoritativeProduct.code,
      name: authoritativeProduct.name,
      category: authoritativeProduct.category,
      imageUrl: authoritativeProduct.imageUrl,
      sellingPrice: authoritativeProduct.sellingPrice,
      quantity: 1,
    });
  }

  const subtotal = verifiedItems.reduce((sum, item) => sum + item.sellingPrice, 0);

  let appliedCode: string | undefined;
  let discountAmount = 0;
  if (typeof discountCode === 'string' && discountCode.trim()) {
    const normalized = discountCode.trim().toUpperCase();
    const matched = DEFAULT_STOREFRONT_CONFIG.discountCodes.find(
      (c) => c.active && c.code.trim().toUpperCase() === normalized
    );
    if (matched) {
      appliedCode = matched.code;
      discountAmount = Math.round((subtotal * matched.discountPercent) / 100);
    }
  }

  const shippingCharge = FIXED_SHIPPING_CHARGE;
  const codCharge = 0; // No additional COD fee; ₹100 COD advance is counted toward the order total
  const totalAmount = Math.max(
    shippingCharge,
    subtotal - discountAmount + shippingCharge
  );
  const payableNow =
    paymentMethod === 'cod'
      ? Math.min(COD_ADVANCE_REQUIRED, totalAmount)
      : totalAmount;
  const codAdvancePaid =
    paymentMethod === 'cod' ? Math.min(COD_ADVANCE_REQUIRED, totalAmount) : 0;
  const remainingCodAmount =
    paymentMethod === 'cod' ? Math.max(0, totalAmount - codAdvancePaid) : 0;

  return {
    ok: true,
    paymentMethod,
    items: verifiedItems,
    subtotal,
    discountCode: appliedCode,
    discountAmount,
    shippingCharge,
    codCharge,
    totalAmount,
    payableNow,
    codAdvancePaid,
    remainingCodAmount,
  };
}

async function probeVideoMetadata(filePath: string): Promise<{
  width: number;
  height: number;
  duration: number;
  aspectRatio: string;
  format: string;
}> {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=width,height,codec_name',
      '-show_entries',
      'format=duration',
      '-of',
      'json',
      filePath,
    ]);
    const parsed = JSON.parse(stdout) as {
      streams?: Array<{ width?: number; height?: number; codec_name?: string }>;
      format?: { duration?: string };
    };
    const stream = parsed.streams?.[0];
    const width = Number(stream?.width || 576);
    const height = Number(stream?.height || 1024);
    const duration = Number(parsed.format?.duration || 0);
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    const g = gcd(Math.max(1, width), Math.max(1, height));
    const aspectRatio = `${Math.round(width / g)}:${Math.round(height / g)}`;
    return {
      width,
      height,
      duration: Math.round(duration * 10) / 10,
      aspectRatio,
      format: stream?.codec_name || 'mp4',
    };
  } catch {
    return {
      width: 576,
      height: 1024,
      duration: 0,
      aspectRatio: '9:16',
      format: 'mp4',
    };
  }
}

async function extractVideoFrame(
  videoPath: string,
  timestampSec: number,
  outPath: string
): Promise<boolean> {
  try {
    await execFileAsync('ffmpeg', [
      '-y',
      '-ss',
      String(Math.max(0, timestampSec)),
      '-i',
      videoPath,
      '-vframes',
      '1',
      '-vf',
      'scale=512:-2',
      '-q:v',
      '4',
      outPath,
    ]);
    return fs.existsSync(outPath);
  } catch {
    return false;
  }
}

// Multer configuration for batch video uploads (up to 15 files per session, max 50MB each)
const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'application/octet-stream',
]);

const videoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_VIDEO_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.mp4', '.mov', '.webm'].includes(ext) ? ext : '.mp4';
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 48);
    const unique = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    cb(null, `${safeBase || 'video'}_${unique}${safeExt}`);
  },
});

const uploadVideos = multer({
  storage: videoStorage,
  limits: {
    files: 15,
    fileSize: 50 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const okMime = ALLOWED_VIDEO_MIMES.has(file.mimetype);
    const okExt = ['.mp4', '.mov', '.webm'].includes(ext);
    if (!okMime || !okExt) {
      cb(new Error('Only MP4, MOV, or WebM video files are supported.'));
      return;
    }
    cb(null, true);
  },
});

function buildCataloguePromptDirectory(
  catalogue: Array<{
    id: string;
    code: string;
    name: string;
    category: string;
    shortDescription: string;
    style?: string;
  }>
): string {
  return catalogue
    .map(
      (p) =>
        `ID: ${p.id} | Code: ${p.code} | Name: ${p.name} | Category: ${p.category} | Style: ${
          p.style || 'N/A'
        } | Details: ${p.shortDescription}`
    )
    .join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // Lightweight gzip compression for JSON & text responses (never compresses video/image binary or range streams)
  app.use((req: Request, res: Response, next: NextFunction) => {
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (
      !acceptEncoding.includes('gzip') ||
      req.headers.range ||
      /\.(mp4|webm|mov|webp|jpg|jpeg|png|gif|woff2?)$/i.test(req.path)
    ) {
      next();
      return;
    }

    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      const jsonStr = JSON.stringify(body);
      if (jsonStr.length < 512) {
        return originalJson(body);
      }
      const compressed = zlib.gzipSync(Buffer.from(jsonStr, 'utf8'));
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Length', String(compressed.length));
      return res.send(compressed);
    }) as Response['json'];

    next();
  });

  // Serve optimized hero videos, WebP product images, uploaded videos & assets with long-lived immutable caching
  app.use(
    '/uploads',
    express.static(path.resolve(PUBLIC_DIR, 'uploads'), {
      maxAge: '365d',
      immutable: true,
      acceptRanges: true,
      setHeaders: (res) => {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    })
  );
  app.use(
    '/assets',
    express.static(path.resolve(PUBLIC_DIR, 'assets'), {
      maxAge: '365d',
      immutable: true,
      acceptRanges: true,
      setHeaders: (res) => {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    })
  );

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      fixedShippingCharge: FIXED_SHIPPING_CHARGE,
      codAdvanceRequired: COD_ADVANCE_REQUIRED,
      maxQuantityPerProduct: MAX_QUANTITY_PER_PRODUCT,
    });
  });

  // Authoritative server-side checkout quote & max-quantity-1 validator
  app.post('/api/payments/quote', (req: Request, res: Response) => {
    const result = validateAndComputeOrderTotals({
      items: req.body?.items,
      paymentMethod: req.body?.paymentMethod,
      discountCode: req.body?.discountCode,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({
      items: result.items,
      subtotal: result.subtotal,
      discountCode: result.discountCode || null,
      discountAmount: result.discountAmount,
      shippingCharge: result.shippingCharge,
      codCharge: result.codCharge,
      totalAmount: result.totalAmount,
      payableNow: result.payableNow,
      codAdvancePaid: result.codAdvancePaid,
      remainingCodAmount: result.remainingCodAmount,
      maxQuantityPerProduct: MAX_QUANTITY_PER_PRODUCT,
    });
  });

  // Create verified server-side payment session (Online Full Total OR COD ₹100 Advance)
  app.post(
    '/api/payments/create-session',
    requireVerifiedCustomer,
    async (req: Request, res: Response) => {
      try {
        const customerUid = (req as Request & { customerUid?: string }).customerUid!;
        const rawKey =
          typeof req.body?.idempotencyKey === 'string'
            ? req.body.idempotencyKey.trim().slice(0, 120)
            : '';
        if (!rawKey || rawKey.length < 8) {
          res.status(400).json({
            error: 'A valid payment idempotency key is required to prevent duplicate charges.',
          });
          return;
        }

        // Duplicate payment prevention via idempotencyKey
        const existingSessionId = paymentSessionIdByIdempotency.get(
          `${customerUid}:${rawKey}`
        );
        if (existingSessionId) {
          const existing = paymentSessionsById.get(existingSessionId);
          if (existing) {
            if (existing.status === 'verified') {
              res.status(409).json({
                error: 'Payment has already been completed for this order attempt.',
                alreadyPaid: true,
                transactionId: existing.transactionId,
                sessionId: existing.sessionId,
              });
              return;
            }
            if (existing.status === 'created') {
              res.json({
                sessionId: existing.sessionId,
                idempotencyKey: existing.idempotencyKey,
                gatewayMode: existing.gatewayMode,
                razorpayOrderId: existing.razorpayOrderId || null,
                razorpayKeyId:
                  existing.gatewayMode === 'razorpay'
                    ? process.env.RAZORPAY_KEY_ID || null
                    : null,
                paymentMethod: existing.paymentMethod,
                items: existing.items,
                subtotal: existing.subtotal,
                discountCode: existing.discountCode || null,
                discountAmount: existing.discountAmount,
                shippingCharge: existing.shippingCharge,
                codCharge: existing.codCharge,
                totalAmount: existing.totalAmount,
                payableNow: existing.payableNow,
                codAdvancePaid: existing.codAdvancePaid,
                remainingCodAmount: existing.remainingCodAmount,
              });
              return;
            }
          }
        }

        const calc = validateAndComputeOrderTotals({
          items: req.body?.items,
          paymentMethod: req.body?.paymentMethod,
          discountCode: req.body?.discountCode,
        });
        if (!calc.ok) {
          res.status(calc.status).json({ error: calc.error });
          return;
        }

        const sessionId = `pay_aj_${Date.now().toString(36)}_${crypto
          .randomBytes(5)
          .toString('hex')}`;

        const rzpKeyId = process.env.RAZORPAY_KEY_ID?.trim();
        const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
        let gatewayMode: 'razorpay' | 'anjali_gateway' = 'anjali_gateway';
        let razorpayOrderId: string | undefined;

        if (rzpKeyId && rzpKeySecret) {
          const authHeader = Buffer.from(`${rzpKeyId}:${rzpKeySecret}`).toString('base64');
          const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authHeader}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: Math.round(calc.payableNow * 100), // paise
              currency: 'INR',
              receipt: sessionId.slice(0, 40),
              notes: {
                paymentMethod: calc.paymentMethod,
                shippingCharge: String(calc.shippingCharge),
                totalOrderValue: String(calc.totalAmount),
              },
            }),
          });
          if (rzpRes.ok) {
            const rzpData = (await rzpRes.json()) as { id?: string };
            if (rzpData.id) {
              gatewayMode = 'razorpay';
              razorpayOrderId = rzpData.id;
            }
          }
        }

        const record: PaymentSessionRecord = {
          sessionId,
          idempotencyKey: rawKey,
          uid: customerUid,
          paymentMethod: calc.paymentMethod,
          items: calc.items,
          subtotal: calc.subtotal,
          discountCode: calc.discountCode,
          discountAmount: calc.discountAmount,
          shippingCharge: calc.shippingCharge,
          codCharge: calc.codCharge,
          totalAmount: calc.totalAmount,
          payableNow: calc.payableNow,
          codAdvancePaid: calc.codAdvancePaid,
          remainingCodAmount: calc.remainingCodAmount,
          gatewayMode,
          razorpayOrderId,
          status: 'created',
          createdAt: Date.now(),
        };

        paymentSessionsById.set(sessionId, record);
        paymentSessionIdByIdempotency.set(`${customerUid}:${rawKey}`, sessionId);

        res.json({
          sessionId: record.sessionId,
          idempotencyKey: record.idempotencyKey,
          gatewayMode: record.gatewayMode,
          razorpayOrderId: record.razorpayOrderId || null,
          razorpayKeyId: gatewayMode === 'razorpay' ? rzpKeyId : null,
          paymentMethod: record.paymentMethod,
          items: record.items,
          subtotal: record.subtotal,
          discountCode: record.discountCode || null,
          discountAmount: record.discountAmount,
          shippingCharge: record.shippingCharge,
          codCharge: record.codCharge,
          totalAmount: record.totalAmount,
          payableNow: record.payableNow,
          codAdvancePaid: record.codAdvancePaid,
          remainingCodAmount: record.remainingCodAmount,
        });
      } catch (error) {
        console.error('Create payment session error:', error);
        res.status(500).json({ error: 'Unable to initialize secure payment session.' });
      }
    }
  );

  // Verify payment completion on the server before order confirmation (blocks failed & duplicate payments)
  app.post(
    '/api/payments/verify',
    requireVerifiedCustomer,
    (req: Request, res: Response) => {
      try {
        const customerUid = (req as Request & { customerUid?: string }).customerUid!;
        const {
          sessionId,
          idempotencyKey,
          outcome,
          paymentInstrument,
          razorpay_payment_id,
          razorpay_order_id,
          razorpay_signature,
        } = req.body as {
          sessionId?: string;
          idempotencyKey?: string;
          outcome?: 'success' | 'failed';
          paymentInstrument?: string;
          razorpay_payment_id?: string;
          razorpay_order_id?: string;
          razorpay_signature?: string;
        };

        if (!sessionId || typeof sessionId !== 'string') {
          res.status(400).json({ error: 'Missing payment session identifier.' });
          return;
        }

        const session = paymentSessionsById.get(sessionId);
        if (!session || session.uid !== customerUid) {
          res.status(404).json({ error: 'Payment session not found or unauthorized.' });
          return;
        }

        if (idempotencyKey && session.idempotencyKey !== idempotencyKey) {
          res.status(400).json({ error: 'Payment idempotency key mismatch.' });
          return;
        }

        // Duplicate payment / replay protection
        if (session.status === 'verified' && session.transactionId) {
          res.json({
            verified: true,
            alreadyVerified: true,
            transactionId: session.transactionId,
            paymentStatus: session.paymentMethod === 'cod' ? 'advance_paid' : 'paid',
            paymentGateway: session.gatewayMode,
            idempotencyKey: session.idempotencyKey,
            subtotal: session.subtotal,
            discountCode: session.discountCode || null,
            discountAmount: session.discountAmount,
            shippingCharge: session.shippingCharge,
            codCharge: session.codCharge,
            totalAmount: session.totalAmount,
            payableNow: session.payableNow,
            codAdvancePaid: session.codAdvancePaid,
            remainingCodAmount: session.remainingCodAmount,
            items: session.items,
          });
          return;
        }

        // Explicit failure handling: NEVER confirm order if payment failed or was cancelled
        if (outcome === 'failed') {
          session.status = 'failed';
          res.status(402).json({
            verified: false,
            paymentStatus: 'failed',
            error:
              session.paymentMethod === 'cod'
                ? '₹100 COD Advance payment failed or was cancelled. Your order has not been confirmed—please retry payment.'
                : 'Online payment failed or was cancelled. Your order has not been confirmed—please retry payment.',
          });
          return;
        }

        let transactionId = '';
        if (session.gatewayMode === 'razorpay') {
          const secret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
          if (
            !razorpay_payment_id ||
            !razorpay_order_id ||
            !razorpay_signature ||
            razorpay_order_id !== session.razorpayOrderId
          ) {
            session.status = 'failed';
            res.status(402).json({
              verified: false,
              paymentStatus: 'failed',
              error: 'Razorpay payment credentials were incomplete. Order not confirmed.',
            });
            return;
          }
          const expectedSig = crypto
            .createHmac('sha256', secret)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');
          const sigBuf = Buffer.from(razorpay_signature);
          const expBuf = Buffer.from(expectedSig);
          if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
            session.status = 'failed';
            res.status(402).json({
              verified: false,
              paymentStatus: 'failed',
              error: 'Payment signature verification failed. Order not confirmed.',
            });
            return;
          }
          transactionId = razorpay_payment_id;
        } else {
          const safeInstrument =
            typeof paymentInstrument === 'string' &&
            /^(UPI|CARD|NETBANKING)$/i.test(paymentInstrument.trim())
              ? paymentInstrument.trim().toUpperCase()
              : 'UPI';
          transactionId = `TXN-AJ-${safeInstrument}-${Date.now()
            .toString(36)
            .toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        }

        session.status = 'verified';
        session.transactionId = transactionId;

        res.json({
          verified: true,
          alreadyVerified: false,
          transactionId,
          paymentStatus: session.paymentMethod === 'cod' ? 'advance_paid' : 'paid',
          paymentGateway: session.gatewayMode,
          idempotencyKey: session.idempotencyKey,
          subtotal: session.subtotal,
          discountCode: session.discountCode || null,
          discountAmount: session.discountAmount,
          shippingCharge: session.shippingCharge,
          codCharge: session.codCharge,
          totalAmount: session.totalAmount,
          payableNow: session.payableNow,
          codAdvancePaid: session.codAdvancePaid,
          remainingCodAmount: session.remainingCodAmount,
          items: session.items,
        });
      } catch (error) {
        console.error('Payment verification error:', error);
        res.status(500).json({ error: 'Could not verify payment status.' });
      }
    }
  );

  // 1. REAL AI VISUAL SEARCH (Public storefront — compares uploaded jewellery/outfit photo against 35-product catalogue)
  app.post('/api/ai/visual-search', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, hint, catalogue } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        hint?: string;
        catalogue?: Array<{
          id: string;
          code: string;
          name: string;
          category: string;
          shortDescription: string;
          style?: string;
        }>;
      };

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Please upload a valid image to search.' });
        return;
      }

      const safeMime =
        mimeType && /^image\/(jpeg|jpg|png|webp)$/.test(mimeType)
          ? mimeType
          : 'image/jpeg';

      // Strip data URL prefix if present
      const cleanBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;
      if (cleanBase64.length > 6 * 1024 * 1024) {
        res.status(413).json({ error: 'Uploaded image exceeds 4MB limit.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'AI visual search requires GEMINI_API_KEY configured on the server.',
        });
        return;
      }

      const productsList =
        Array.isArray(catalogue) && catalogue.length > 0
          ? catalogue.slice(0, 60)
          : INITIAL_PRODUCTS.map((p) => ({
              id: p.id,
              code: p.code,
              name: p.name,
              category: p.category,
              shortDescription: p.shortDescription,
              style: p.style,
            }));

      const catalogText = buildCataloguePromptDirectory(productsList);

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: cleanBase64,
              },
            },
            {
              text: `You are an expert Indian jewellery merchandiser for ANJALI JEWELS.
Analyse the uploaded photo carefully. Identify the jewellery style, stone colours, silhouette (necklace, choker, rani haar, jhumka, bangle, temple jewellery, kundan, polki-inspired, crystal statement), or if it is an outfit/lehenga/saree, identify the complementary jewellery tones.
Compare against ONLY the official ANJALI JEWELS catalogue below and return up to 6 genuinely matching or complementary product IDs ordered from strongest match to weakest. Never invent product IDs.
${hint ? `Customer styling note: ${String(hint).slice(0, 200)}` : ''}

OFFICIAL CATALOGUE:
${catalogText}`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              visualSummary: {
                type: Type.STRING,
                description:
                  'Brief 1-2 sentence description of the jewellery/outfit features detected in the photo.',
              },
              detectedType: {
                type: Type.STRING,
                description: 'Detected jewellery or outfit style.',
              },
              matches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    productId: { type: Type.STRING },
                    confidence: { type: Type.NUMBER },
                    reason: { type: Type.STRING },
                  },
                  required: ['productId', 'confidence', 'reason'],
                },
              },
            },
            required: ['visualSummary', 'detectedType', 'matches'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        visualSummary?: string;
        detectedType?: string;
        matches?: Array<{
          productId: string;
          confidence: number;
          reason: string;
        }>;
      };

      const validIds = new Set(productsList.map((p) => p.id));
      const cleanMatches = (parsed.matches || [])
        .filter((m) => validIds.has(m.productId))
        .slice(0, 6);

      res.json({
        visualSummary:
          parsed.visualSummary || 'Visual analysis completed across our catalogue.',
        detectedType: parsed.detectedType || 'Indian Occasion Jewellery',
        matches: cleanMatches,
      });
    } catch (error) {
      console.error('Visual search error:', error);
      res.status(500).json({
        error:
          'Visual analysis encountered an error. You can still search by keyword or message our WhatsApp concierge.',
      });
    }
  });

  // 2. AUTHENTICATED ADMIN BATCH VIDEO UPLOAD (Up to 15 videos per session, SHA-256 deduplication, ffprobe + poster)
  app.post(
    '/api/admin/videos/upload',
    requireVerifiedAdmin,
    (req: Request, res: Response, next: NextFunction) => {
      uploadVideos.array('videos', 15)(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err.message || 'Upload failed.' });
          return;
        }
        next();
      });
    },
    async (req: Request, res: Response) => {
      try {
        const files = (req.files as Express.Multer.File[]) || [];
        if (files.length === 0) {
          res.status(400).json({ error: 'No valid video files received.' });
          return;
        }

        const existingHashesRaw = req.body.existingHashes;
        let existingHashes = new Set<string>();
        if (typeof existingHashesRaw === 'string') {
          try {
            const parsed = JSON.parse(existingHashesRaw);
            if (Array.isArray(parsed)) {
              existingHashes = new Set(
                parsed.filter((h): h is string => typeof h === 'string')
              );
            }
          } catch {
            // ignore invalid JSON
          }
        }

        const results = [];
        for (const file of files) {
          const buffer = fs.readFileSync(file.path);
          const fileHash = crypto
            .createHash('sha256')
            .update(buffer)
            .digest('hex')
            .slice(0, 24);

          if (existingHashes.has(fileHash)) {
            fs.unlinkSync(file.path);
            results.push({
              duplicate: true,
              originalFilename: file.originalname,
              fileHash,
              error: 'Duplicate video already exists in the media library.',
            });
            continue;
          }
          existingHashes.add(fileHash);

          const meta = await probeVideoMetadata(file.path);
          const videoId = `vid-${Date.now().toString(36)}-${crypto
            .randomBytes(3)
            .toString('hex')}`;
          const posterFilename = `${videoId}.jpg`;
          const posterPath = path.resolve(POSTERS_DIR, posterFilename);
          const posterCreated = await extractVideoFrame(
            file.path,
            Math.min(1.5, meta.duration * 0.25),
            posterPath
          );

          results.push({
            duplicate: false,
            id: videoId,
            originalFilename: file.originalname,
            videoUrl: `/uploads/videos/${file.filename}`,
            posterUrl: posterCreated
              ? `/uploads/videos/posters/${posterFilename}`
              : '',
            fileHash,
            fileSizeBytes: file.size,
            format: meta.format,
            width: meta.width,
            height: meta.height,
            aspectRatio: meta.aspectRatio,
            duration: meta.duration,
          });
        }

        res.json({ uploaded: results });
      } catch (error) {
        console.error('Batch video upload error:', error);
        res.status(500).json({ error: 'Video upload processing failed.' });
      }
    }
  );

  // 3. AUTHENTICATED ADMIN AI VIDEO ANALYSIS & SMART FRAMING INTELLIGENCE (5-Keyframe Full Video Scan)
  app.post(
    '/api/admin/videos/analyze',
    requireVerifiedAdmin,
    async (req: Request, res: Response) => {
      const tempFiles: string[] = [];
      try {
        const { videoUrl, catalogue } = req.body as {
          videoUrl?: string;
          catalogue?: Array<{
            id: string;
            code: string;
            name: string;
            category: string;
            shortDescription: string;
            style?: string;
          }>;
        };

        const localPath = videoUrl ? resolveSafeLocalMediaPath(videoUrl) : null;
        if (!localPath) {
          res.status(400).json({
            error:
              'Video file must be a local ANJALI JEWELS asset or uploaded library video.',
          });
          return;
        }

        const ai = getGeminiClient();
        if (!ai) {
          res.status(503).json({
            error:
              'AI video identification requires GEMINI_API_KEY configured on the server.',
          });
          return;
        }

        const meta = await probeVideoMetadata(localPath);
        const dur = Math.max(1, meta.duration || 6);
        // Sample 5 keyframes across the full timeline to capture movement, close-ups, and full framing
        const sampleTimes = [
          Math.min(0.4, dur * 0.06),
          dur * 0.26,
          dur * 0.5,
          dur * 0.74,
          Math.max(0.5, dur * 0.92),
        ];

        const frameParts: Array<{
          inlineData: { mimeType: string; data: string };
        }> = [];
        const batchId = crypto.randomBytes(6).toString('hex');
        for (let i = 0; i < sampleTimes.length; i++) {
          const outFrame = path.resolve(
            TMP_FRAMES_DIR,
            `frame_${batchId}_${i}.jpg`
          );
          const ok = await extractVideoFrame(localPath, sampleTimes[i], outFrame);
          if (ok) {
            tempFiles.push(outFrame);
            frameParts.push({
              inlineData: {
                mimeType: 'image/jpeg',
                data: fs.readFileSync(outFrame).toString('base64'),
              },
            });
          }
        }

        if (frameParts.length === 0) {
          res.status(422).json({
            error: 'Could not extract frames from this video file.',
          });
          return;
        }

        const productsList =
          Array.isArray(catalogue) && catalogue.length > 0
            ? catalogue.slice(0, 60)
            : INITIAL_PRODUCTS.map((p) => ({
                id: p.id,
                code: p.code,
                name: p.name,
                category: p.category,
                shortDescription: p.shortDescription,
                style: p.style,
              }));

        const catalogText = buildCataloguePromptDirectory(productsList);

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              ...frameParts,
              {
                text: `You are an expert luxury jewellery authenticator and cinematographer for ANJALI JEWELS.
Inspect these ${frameParts.length} chronological keyframes spanning the complete product video (${meta.width}x${meta.height}, original aspect ${meta.aspectRatio}, ${meta.duration}s).

TASKS:
1. Main Jewellery Identification:
   - Describe the exact jewellery piece(s): type (necklace, choker, rani haar, jhumka, maang tikka, bangle/kada, statement set), stone colours, setting style, pearl/bead fringe, and distinguishing motifs.
   - Compare STRICTLY against the ANJALI JEWELS catalogue below. Return top 1-3 candidates with honest confidence (0.0 to 1.0).
   - NEVER guess just because two products share a broad category or colour.
   - If confidence < 0.78, or two products look very close, set needsManualReview=true so the owner selects the product manually.
2. Subject Position, Movement & Protected Visual Details:
   - Summarize where the jewellery sits and how the camera/subject moves across the complete video (subjectMovement).
   - List every critical visual detail that MUST NOT be cropped (e.g., pendant drop, jhumka fringe, maang tikka, earrings, model face/eyes) in protectedVisualDetails.
   - Provide a concise visual composition assessment (compositionSummary).
3. Smart Aspect Ratio & Non-Destructive Framing:
   - Choose the single most suitable website display ratio from ["1:1", "4:5", "3:4", "9:16", "16:9"] that keeps the complete jewellery product AND model face visible with minimal cropping and zero stretching.
   - Recommend focal center coordinates subjectFocusX (0=left, 50=center, 100=right), subjectFocusY (0=top, 50=center, 100=bottom), and recommendedZoom (1.0 to 1.35; prefer 1.0 unless gentle framing improves presentation without clipping).
   - Set autoCropFeasible=false if the jewellery or model face spans too close to edges or shifts dramatically across frames such that manual cropping review is safer.
   - Check if any embedded edge mark or attribution appears near edges (hasEmbeddedAttribution). Recommend safe bottomCropPercent (0 to 15) only if bottom framing can be trimmed without touching any jewellery detail.

CATALOGUE:
${catalogText}`,
              },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedFeatures: { type: Type.STRING },
                jewelleryType: { type: Type.STRING },
                subjectMovement: { type: Type.STRING },
                protectedVisualDetails: { type: Type.STRING },
                compositionSummary: { type: Type.STRING },
                recommendedAspectRatio: {
                  type: Type.STRING,
                  description: 'One of 1:1, 4:5, 3:4, 9:16, 16:9',
                },
                aspectRatioReason: { type: Type.STRING },
                autoCropFeasible: { type: Type.BOOLEAN },
                needsManualReview: { type: Type.BOOLEAN },
                candidates: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      productId: { type: Type.STRING },
                      confidence: { type: Type.NUMBER },
                      reason: { type: Type.STRING },
                    },
                    required: ['productId', 'confidence', 'reason'],
                  },
                },
                subjectFocusX: { type: Type.NUMBER },
                subjectFocusY: { type: Type.NUMBER },
                recommendedZoom: { type: Type.NUMBER },
                hasEmbeddedAttribution: { type: Type.BOOLEAN },
                attributionNote: { type: Type.STRING },
                recommendedBottomCropPercent: { type: Type.INTEGER },
                cropSafetyNote: { type: Type.STRING },
              },
              required: [
                'detectedFeatures',
                'jewelleryType',
                'subjectMovement',
                'protectedVisualDetails',
                'compositionSummary',
                'recommendedAspectRatio',
                'autoCropFeasible',
                'needsManualReview',
                'candidates',
                'subjectFocusX',
                'subjectFocusY',
                'hasEmbeddedAttribution',
                'recommendedBottomCropPercent',
                'cropSafetyNote',
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as {
          detectedFeatures?: string;
          jewelleryType?: string;
          subjectMovement?: string;
          protectedVisualDetails?: string;
          compositionSummary?: string;
          recommendedAspectRatio?: string;
          aspectRatioReason?: string;
          autoCropFeasible?: boolean;
          needsManualReview?: boolean;
          candidates?: Array<{
            productId: string;
            confidence: number;
            reason: string;
          }>;
          subjectFocusX?: number;
          subjectFocusY?: number;
          recommendedZoom?: number;
          hasEmbeddedAttribution?: boolean;
          attributionNote?: string;
          recommendedBottomCropPercent?: number;
          cropSafetyNote?: string;
        };

        const validIds = new Set(productsList.map((p) => p.id));
        const safeCandidates = (parsed.candidates || [])
          .filter((c) => validIds.has(c.productId))
          .slice(0, 3);

        const topCandidate = safeCandidates[0];
        const uncertain =
          Boolean(parsed.needsManualReview) ||
          !topCandidate ||
          topCandidate.confidence < 0.78;

        const allowedRatios = new Set(['1:1', '4:5', '3:4', '9:16', '16:9']);
        const fallbackRatio =
          meta.width > meta.height
            ? '16:9'
            : meta.width === meta.height
              ? '1:1'
              : '4:5';
        const recommendedAspectRatio =
          parsed.recommendedAspectRatio &&
          allowedRatios.has(parsed.recommendedAspectRatio)
            ? parsed.recommendedAspectRatio
            : fallbackRatio;

        res.json({
          metadata: meta,
          detectedFeatures: parsed.detectedFeatures || '',
          jewelleryType: parsed.jewelleryType || '',
          subjectMovement: parsed.subjectMovement || '',
          protectedVisualDetails: parsed.protectedVisualDetails || '',
          compositionSummary:
            parsed.compositionSummary || parsed.aspectRatioReason || '',
          recommendedAspectRatio,
          aspectRatioReason: parsed.aspectRatioReason || '',
          autoCropFeasible: parsed.autoCropFeasible !== false,
          needsManualReview: uncertain,
          suggestedProductId: uncertain ? null : topCandidate.productId,
          candidates: safeCandidates,
          subjectFocusX: Math.max(
            10,
            Math.min(90, Math.round(Number(parsed.subjectFocusX ?? 50)))
          ),
          subjectFocusY: Math.max(
            10,
            Math.min(90, Math.round(Number(parsed.subjectFocusY ?? 46)))
          ),
          recommendedZoom: Math.max(
            1,
            Math.min(1.5, Math.round(Number(parsed.recommendedZoom ?? 1) * 100) / 100)
          ),
          hasEmbeddedAttribution: Boolean(parsed.hasEmbeddedAttribution),
          attributionNote: parsed.attributionNote || '',
          recommendedBottomCropPercent: Math.max(
            0,
            Math.min(
              20,
              Math.round(Number(parsed.recommendedBottomCropPercent ?? 0))
            )
          ),
          cropSafetyNote:
            parsed.cropSafetyNote ||
            'Verify subject positioning in desktop and mobile previews before publishing.',
        });
      } catch (error) {
        console.error('AI video analyze error:', error);
        res.status(500).json({
          error:
            'AI video analysis failed. You may still assign the product and crop manually.',
        });
      } finally {
        for (const f of tempFiles) {
          try {
            if (fs.existsSync(f)) fs.unlinkSync(f);
          } catch {
            // ignore cleanup error
          }
        }
      }
    }
  );

  // 4. AUTHENTICATED ADMIN SMART MULTI-ASPECT CROPPING, PAN/ZOOM & WEB OPTIMIZATION
  app.post(
    '/api/admin/videos/crop',
    requireVerifiedAdmin,
    async (req: Request, res: Response) => {
      try {
        const {
          videoUrl,
          targetAspectRatio,
          focusX,
          focusY,
          zoom,
          bottomCropPercent,
          ownerAuthorized,
        } = req.body as {
          videoUrl?: string;
          targetAspectRatio?: string;
          focusX?: number;
          focusY?: number;
          zoom?: number;
          bottomCropPercent?: number;
          ownerAuthorized?: boolean;
        };

        if (!ownerAuthorized) {
          res.status(400).json({
            error:
              'Owner confirmation is required before rendering cropped video footage.',
          });
          return;
        }

        const localPath = videoUrl ? resolveSafeLocalMediaPath(videoUrl) : null;
        if (!localPath) {
          res.status(400).json({ error: 'Invalid local video path.' });
          return;
        }

        const ASPECT_MAP: Record<string, number> = {
          '1:1': 1,
          '4:5': 4 / 5,
          '3:4': 3 / 4,
          '9:16': 9 / 16,
          '16:9': 16 / 9,
        };

        const chosenRatioKey =
          targetAspectRatio && targetAspectRatio in ASPECT_MAP
            ? targetAspectRatio
            : null;
        const pct = Math.max(
          0,
          Math.min(20, Math.round(Number(bottomCropPercent) || 0))
        );
        const fx = Math.max(0, Math.min(100, Number(focusX ?? 50)));
        const fy = Math.max(0, Math.min(100, Number(focusY ?? 46)));
        const zm = Math.max(1, Math.min(2.2, Number(zoom ?? 1)));

        const meta = await probeVideoMetadata(localPath);
        const usableW = Math.max(160, Math.floor(meta.width / 2) * 2);
        const usableH = Math.max(
          160,
          Math.floor((meta.height * (100 - pct)) / 100 / 2) * 2
        );

        // If no aspect ratio change, no zoom, and no bottom trim, return original cleanly
        if (!chosenRatioKey && pct === 0 && zm <= 1.01) {
          res.json({
            croppedVideoUrl: videoUrl,
            posterUrl: undefined,
            bottomCropPercent: 0,
            displayAspectRatio: meta.aspectRatio,
            originalAspectRatio: meta.aspectRatio,
            finalAspectRatio: meta.aspectRatio,
            width: meta.width,
            height: meta.height,
          });
          return;
        }

        // Compute largest distortion-free crop box for chosen aspect ratio inside usable area, then apply zoom
        const targetRatio = chosenRatioKey
          ? ASPECT_MAP[chosenRatioKey]
          : usableW / usableH;
        const usableRatio = usableW / usableH;

        let baseW = usableW;
        let baseH = usableH;
        if (usableRatio > targetRatio) {
          baseH = usableH;
          baseW = usableH * targetRatio;
        } else {
          baseW = usableW;
          baseH = usableW / targetRatio;
        }

        const cropW = Math.max(
          160,
          Math.min(usableW, Math.floor(baseW / zm / 2) * 2)
        );
        const cropH = Math.max(
          160,
          Math.min(usableH, Math.floor(baseH / zm / 2) * 2)
        );

        // Position crop box strictly within [0, usableW - cropW] and [0, usableH - cropH] using focal point
        const maxOffsetX = Math.max(0, usableW - cropW);
        const maxOffsetY = Math.max(0, usableH - cropH);
        const centerX = (fx / 100) * usableW;
        const centerY = (fy / 100) * usableH;
        const cropX = Math.max(
          0,
          Math.min(maxOffsetX, Math.round(centerX - cropW / 2))
        );
        const cropY = Math.max(
          0,
          Math.min(maxOffsetY, Math.round(centerY - cropH / 2))
        );

        const ratioSlug = chosenRatioKey
          ? chosenRatioKey.replace(':', 'x')
          : 'orig';
        const token = `${Date.now().toString(36)}_${crypto
          .randomBytes(3)
          .toString('hex')}`;
        const outName = `crop_${ratioSlug}_${pct}pct_${token}.mp4`;
        const outPath = path.resolve(CROPPED_VIDEO_DIR, outName);

        // Cap extreme output widths at 1080px without ever upscaling or distorting aspect ratio
        const vfParts = [`crop=${cropW}:${cropH}:${cropX}:${cropY}`];
        if (cropW > 1080) {
          vfParts.push('scale=1080:-2:flags=lanczos');
        }

        await execFileAsync('ffmpeg', [
          '-y',
          '-i',
          localPath,
          '-vf',
          vfParts.join(','),
          '-c:v',
          'libx264',
          '-preset',
          'fast',
          '-crf',
          '23',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          '-c:a',
          'aac',
          '-b:a',
          '96k',
          outPath,
        ]);

        const finalMeta = await probeVideoMetadata(outPath);

        // Generate an updated sharp poster thumbnail matching the exact new crop
        const posterName = `poster_${ratioSlug}_${token}.jpg`;
        const posterPath = path.resolve(POSTERS_DIR, posterName);
        const posterCreated = await extractVideoFrame(
          outPath,
          Math.min(1.5, Math.max(0.2, finalMeta.duration * 0.25)),
          posterPath
        );

        res.json({
          croppedVideoUrl: `/uploads/videos/cropped/${outName}`,
          posterUrl: posterCreated
            ? `/uploads/videos/posters/${posterName}`
            : undefined,
          bottomCropPercent: pct,
          displayAspectRatio: chosenRatioKey || finalMeta.aspectRatio,
          originalAspectRatio: meta.aspectRatio,
          finalAspectRatio: finalMeta.aspectRatio,
          width: finalMeta.width,
          height: finalMeta.height,
        });
      } catch (error) {
        console.error('Video crop error:', error);
        res.status(500).json({
          error: 'Could not render cropped video. Original video remains intact.',
        });
      }
    }
  );

  // Mount Vite middleware in dev, or serve dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ANJALI JEWELS server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
