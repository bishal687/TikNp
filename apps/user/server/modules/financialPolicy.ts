export type GiftSurface = 'short_feed' | 'live';

export interface GiftManifestItem {
  id: string;
  name: string;
  emoji: string;
  category:
    | 'Love'
    | 'Nepali Snacks'
    | 'Floral & Love'
    | 'Culture & Music'
    | 'Luxury & Rides'
    | 'Himalayan VIP';
  coinCost: number;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Exclusive';
  animationAssetType: 'threejs_procedural';
  animationPresetKey: string;
  durationMs: number;
  enabled: boolean;
  liveOnly: boolean;
  effectiveFromIso: string | null;
  effectiveUntilIso: string | null;
}

export interface WalletLedgerEntry {
  id: string;
  idempotencyKey: string;
  type: 'coin_purchase' | 'gift_send' | 'gift_receive' | 'refund';
  actorUsername: string;
  counterpartyUsername?: string;
  grossCoins: number;
  creatorCreditCoins: number;
  platformFeeCoins: number;
  platformFeeNpr?: number;
  netNpr?: number;
  surface?: GiftSurface;
  giftId?: string;
  battleId?: string | null;
  createdAt: string;
}

export const APPROVED_COIN_PURCHASE_FEE_RATE = 0.10;
export const UNRESOLVED_TWENTY_PERCENT_STATUS = 'UNRESOLVED — PRODUCT DECISION REQUIRED' as const;

export const INITIAL_GIFT_MANIFEST: GiftManifestItem[] = [
  { id: 'g_chiya', name: 'Himalayan Chiya', emoji: '☕', category: 'Nepali Snacks', coinCost: 1, rarity: 'Common', animationAssetType: 'threejs_procedural', animationPresetKey: 'chiya', durationMs: 2600, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_momo', name: 'Chicken Momo', emoji: '🥟', category: 'Nepali Snacks', coinCost: 5, rarity: 'Common', animationAssetType: 'threejs_procedural', animationPresetKey: 'momo', durationMs: 2800, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_love_heart', name: 'Heart Pulse', emoji: '💖', category: 'Love', coinCost: 10, rarity: 'Common', animationAssetType: 'threejs_procedural', animationPresetKey: 'heart_pulse', durationMs: 3000, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_rose', name: 'Laligurans Rose', emoji: '🌹', category: 'Floral & Love', coinCost: 10, rarity: 'Common', animationAssetType: 'threejs_procedural', animationPresetKey: 'rose', durationMs: 3000, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_selroti', name: 'Sel Roti & Achar', emoji: '🍩', category: 'Nepali Snacks', coinCost: 15, rarity: 'Rare', animationAssetType: 'threejs_procedural', animationPresetKey: 'selroti', durationMs: 3000, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_laphing', name: 'Boudha Laphing', emoji: '🌶️', category: 'Nepali Snacks', coinCost: 20, rarity: 'Rare', animationAssetType: 'threejs_procedural', animationPresetKey: 'laphing', durationMs: 3000, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_marigold', name: 'Marigold Garland', emoji: '🌼', category: 'Floral & Love', coinCost: 25, rarity: 'Rare', animationAssetType: 'threejs_procedural', animationPresetKey: 'marigold', durationMs: 3200, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_khukuri', name: 'Khukuri Charm', emoji: '⚔️', category: 'Culture & Music', coinCost: 30, rarity: 'Rare', animationAssetType: 'threejs_procedural', animationPresetKey: 'khukuri', durationMs: 3200, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_flying_kiss', name: 'Flying Kiss', emoji: '💋', category: 'Love', coinCost: 50, rarity: 'Rare', animationAssetType: 'threejs_procedural', animationPresetKey: 'flying_kiss', durationMs: 3400, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_dhaka', name: 'Dhaka Topi Crown', emoji: '👑', category: 'Culture & Music', coinCost: 50, rarity: 'Rare', animationAssetType: 'threejs_procedural', animationPresetKey: 'dhaka_crown', durationMs: 3600, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_lantern', name: 'Swayambhu Lanterns', emoji: '🏮', category: 'Floral & Love', coinCost: 75, rarity: 'Epic', animationAssetType: 'threejs_procedural', animationPresetKey: 'lanterns', durationMs: 3800, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_love_letter', name: 'Love Letter', emoji: '💌', category: 'Love', coinCost: 99, rarity: 'Epic', animationAssetType: 'threejs_procedural', animationPresetKey: 'love_letter', durationMs: 3800, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_sarangi', name: 'Sarangi Encore', emoji: '🎻', category: 'Culture & Music', coinCost: 100, rarity: 'Epic', animationAssetType: 'threejs_procedural', animationPresetKey: 'sarangi', durationMs: 4000, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_yacht', name: 'Phewa Yacht', emoji: '⛵', category: 'Luxury & Rides', coinCost: 299, rarity: 'Epic', animationAssetType: 'threejs_procedural', animationPresetKey: 'yacht', durationMs: 4200, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_supercar', name: 'Thamel Supercar', emoji: '🏎️', category: 'Luxury & Rides', coinCost: 500, rarity: 'Legendary', animationAssetType: 'threejs_procedural', animationPresetKey: 'supercar', durationMs: 4500, enabled: true, liveOnly: false, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_promise_ring', name: 'Promise Ring', emoji: '💍', category: 'Love', coinCost: 520, rarity: 'Legendary', animationAssetType: 'threejs_procedural', animationPresetKey: 'promise_ring', durationMs: 4800, enabled: true, liveOnly: true, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_palace', name: 'Patan Royal Palace', emoji: '🏰', category: 'Culture & Music', coinCost: 1000, rarity: 'Legendary', animationAssetType: 'threejs_procedural', animationPresetKey: 'palace', durationMs: 5200, enabled: true, liveOnly: true, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_love_wings', name: 'Love Wings', emoji: '🪽', coinCost: 1314, rarity: 'Exclusive', animationAssetType: 'threejs_procedural', animationPresetKey: 'love_wings', durationMs: 5600, enabled: true, liveOnly: true, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_everest', name: 'Sagarmatha Summit', emoji: '🏔️', category: 'Himalayan VIP', coinCost: 2500, rarity: 'Exclusive', animationAssetType: 'threejs_procedural', animationPresetKey: 'everest', durationMs: 6000, enabled: true, liveOnly: true, effectiveFromIso: null, effectiveUntilIso: null },
  { id: 'g_galaxy', name: 'Annapurna Galaxy', emoji: '🌌', category: 'Himalayan VIP', coinCost: 5000, rarity: 'Exclusive', animationAssetType: 'threejs_procedural', animationPresetKey: 'galaxy', durationMs: 6400, enabled: true, liveOnly: true, effectiveFromIso: null, effectiveUntilIso: null },
];

export function calculateCoinPurchaseBreakdown(grossAmountNpr: number): {
  valid: boolean;
  grossNpr: number;
  platformFeeRate: number;
  platformFeeNpr: number;
  remainingCoinValueNpr: number;
  unapprovedFeeApplied: false;
} {
  const gross = Number(grossAmountNpr);
  if (!Number.isFinite(gross) || gross <= 0) {
    return {
      valid: false,
      grossNpr: 0,
      platformFeeRate: APPROVED_COIN_PURCHASE_FEE_RATE,
      platformFeeNpr: 0,
      remainingCoinValueNpr: 0,
      unapprovedFeeApplied: false,
    };
  }
  const platformFeeNpr = Math.round(gross * APPROVED_COIN_PURCHASE_FEE_RATE);
  const remainingCoinValueNpr = gross - platformFeeNpr;
  return {
    valid: true,
    grossNpr: gross,
    platformFeeRate: APPROVED_COIN_PURCHASE_FEE_RATE,
    platformFeeNpr,
    remainingCoinValueNpr,
    unapprovedFeeApplied: false,
  };
}

export function validateGiftSurfaceEligibility(params: {
  coinCost: number;
  surface: GiftSurface;
  recipientFollowersCount: number;
}): { allowed: boolean; maxAllowedCoins: number | null; reason?: string } {
  if (params.surface === 'live') {
    return { allowed: true, maxAllowedCoins: null };
  }
  if (params.coinCost <= 99) {
    return { allowed: true, maxAllowedCoins: 99 };
  }
  if (params.coinCost <= 500) {
    if (params.recipientFollowersCount > 100_000) {
      return { allowed: true, maxAllowedCoins: 500 };
    }
    return {
      allowed: false,
      maxAllowedCoins: 99,
      reason: 'Short Feed gifts of 100–500 coins unlock only for creators with >100,000 followers.',
    };
  }
  return {
    allowed: false,
    maxAllowedCoins: params.recipientFollowersCount > 100_000 ? 500 : 99,
    reason: 'Gifts above 500 coins are restricted to LIVE rooms.',
  };
}

export class FinancialAndGiftCatalogService {
  private manifestVersion = '2026.12.05';
  private manifest = new Map<string, GiftManifestItem>();
  private ledger: WalletLedgerEntry[] = [];
  private processedKeys = new Set<string>();

  constructor(items: GiftManifestItem[] = INITIAL_GIFT_MANIFEST) {
    for (const it of items) {
      this.manifest.set(it.id, { ...it });
    }
  }

  getManifestSnapshot() {
    return {
      version: this.manifestVersion,
      policy: {
        coinPurchaseFeeRate: APPROVED_COIN_PURCHASE_FEE_RATE,
        twentyPercentRuleStatus: UNRESOLVED_TWENTY_PERCENT_STATUS,
        unapprovedDeductionsActive: false,
      },
      gifts: Array.from(this.manifest.values()).map((g) => ({ ...g })),
    };
  }

  toggleGiftEnabled(giftId: string, enabled: boolean): GiftManifestItem {
    const item = this.manifest.get(giftId);
    if (!item) throw new Error(`Gift not found in manifest: ${giftId}`);
    item.enabled = Boolean(enabled);
    return { ...item };
  }

  recordGiftLedgerTransaction(params: {
    idempotencyKey: string;
    giftId: string;
    quantity: number;
    surface: GiftSurface;
    senderUsername: string;
    senderBalanceBefore: number;
    recipientUsername: string;
    recipientFollowersCount: number;
    battleId?: string | null;
  }): {
    duplicate: boolean;
    entry: WalletLedgerEntry | null;
    senderBalanceAfter: number;
  } {
    const cleanKey = String(params.idempotencyKey || '').trim();
    if (!cleanKey) throw new Error('Idempotency key required for gift transaction.');
    if (this.processedKeys.has(cleanKey)) {
      const existing = this.ledger.find((e) => e.idempotencyKey === cleanKey) ?? null;
      return {
        duplicate: true,
        entry: existing,
        senderBalanceAfter: params.senderBalanceBefore,
      };
    }

    const gift = this.manifest.get(params.giftId);
    if (!gift || !gift.enabled) {
      throw new Error(`Gift unavailable or disabled: ${params.giftId}`);
    }
    const qty = Math.max(1, Math.floor(params.quantity));
    const eligibility = validateGiftSurfaceEligibility({
      coinCost: gift.coinCost,
      surface: params.surface,
      recipientFollowersCount: params.recipientFollowersCount,
    });
    if (!eligibility.allowed) {
      throw new Error(eligibility.reason);
    }

    if (params.senderUsername.toLowerCase() === params.recipientUsername.toLowerCase()) {
      throw new Error('Self-gifting is not permitted.');
    }

    const totalCost = gift.coinCost * qty;
    if (params.senderBalanceBefore < totalCost) {
      throw new Error('Insufficient coin balance.');
    }

    // Verified 70/30 existing PK_RULES split for >1 coin gifts (1 coin -> 1)
    const creatorCredit =
      gift.coinCost <= 1 ? qty : Math.round(gift.coinCost * 0.7) * qty;
    const platformFeeCoins = totalCost - creatorCredit;

    const entry: WalletLedgerEntry = {
      id: `led_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      idempotencyKey: cleanKey,
      type: 'gift_send',
      actorUsername: params.senderUsername,
      counterpartyUsername: params.recipientUsername,
      grossCoins: totalCost,
      creatorCreditCoins: creatorCredit,
      platformFeeCoins,
      surface: params.surface,
      giftId: gift.id,
      battleId: params.battleId ?? null,
      createdAt: new Date().toISOString(),
    };

    this.processedKeys.add(cleanKey);
    this.ledger.unshift(entry);
    return {
      duplicate: false,
      entry,
      senderBalanceAfter: params.senderBalanceBefore - totalCost,
    };
  }

  getLedgerSummary() {
    const totalGross = this.ledger.reduce((s, e) => s + e.grossCoins, 0);
    const totalCreator = this.ledger.reduce((s, e) => s + e.creatorCreditCoins, 0);
    const totalFee = this.ledger.reduce((s, e) => s + e.platformFeeCoins, 0);
    return {
      count: this.ledger.length,
      totalGrossCoins: totalGross,
      totalCreatorCreditedCoins: totalCreator,
      totalPlatformFeeCoins: totalFee,
      invariantBalanced: totalGross === totalCreator + totalFee,
      recentEntries: this.ledger.slice(0, 25),
    };
  }
}

export const financialService = new FinancialAndGiftCatalogService();

import { registerStore } from './jsonStore.ts';
registerStore({
  name: 'financial',
  dump: () => ({
    manifestVersion: (financialService as any).manifestVersion,
    manifest: Array.from((financialService as any).manifest.entries()),
    ledger: (financialService as any).ledger,
    processedKeys: Array.from((financialService as any).processedKeys),
  }),
  restore: (d: any) => {
    if (d?.manifestVersion) (financialService as any).manifestVersion = d.manifestVersion;
    if (d?.manifest) (financialService as any).manifest = new Map(d.manifest);
    if (Array.isArray(d?.ledger)) (financialService as any).ledger = d.ledger;
    if (Array.isArray(d?.processedKeys)) (financialService as any).processedKeys = new Set(d.processedKeys);
    return true;
  },
});
