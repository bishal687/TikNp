import { computeGiftCoinSplit } from '../engine/AVYRAAlgorithms';
import { GIFT_CATALOG, SEED_CREATORS } from '../data/seedData';
import {
  AutonomousGiftExecutionLog,
  AutonomousGiftGuardrails,
  AutonomousGiftLogRecord,
  AutonomousGiftRecurrence,
  AutonomousGiftRule,
  AutonomousGiftTriggerMode,
  CreatorProfile,
  GiftItem,
} from '../types/AVYRA';
import {
  convertAdToBs,
  getUpcomingNepaliFestivals,
  NEPALI_FESTIVE_EVENTS,
  toNepaliDigits,
  UpcomingNepaliFestival,
} from '../utils/nepaliCalendar';

export const DEFAULT_AUTONOMOUS_GUARDRAILS: AutonomousGiftGuardrails = {
  minReserveCoins: 200,
  maxDailySpendCoins: 1500,
  pauseOnInsufficientCoins: true,
  skipIfBlocked: true,
};

export function toIsoDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDateLocal(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return new Date();
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(year, month, day, 12, 0, 0, 0);
}

export function getTimeHHmm(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getDaysInGregorianMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function findNextAdDateForBsDay(
  bsMonthIndex: number,
  bsDay: number,
  fromDate: Date = new Date(),
  includeToday = true
): string {
  const start = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate() + (includeToday ? 0 : 1),
    12,
    0,
    0,
    0
  );
  // Scan up to 400 days forward to resolve exact Bikram Sambat match
  for (let i = 0; i <= 400; i += 1) {
    const candidate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12, 0, 0, 0);
    const bs = convertAdToBs(candidate);
    if (bs.monthIndex === bsMonthIndex && bs.day === bsDay) {
      return toIsoDateKey(candidate);
    }
  }
  return toIsoDateKey(start);
}

export function resolveNextTriggerDateIso(
  input: {
    triggerMode: AutonomousGiftTriggerMode;
    recurrence: AutonomousGiftRecurrence;
    targetDateIso: string;
    bsMonthIndex?: number;
    bsDay?: number;
    festivalId?: string;
    lastExecutedDateKey?: string | null;
  },
  referenceDate: Date = new Date()
): string {
  const todayIso = toIsoDateKey(referenceDate);

  if (input.triggerMode === 'bs_festival') {
    const fest = input.festivalId
      ? NEPALI_FESTIVE_EVENTS.find((f) => f.id === input.festivalId)
      : undefined;
    const bsM = input.bsMonthIndex ?? fest?.bsMonthIndex ?? 6;
    const bsD = input.bsDay ?? fest?.bsDay ?? 22;
    const includeToday = input.lastExecutedDateKey !== todayIso;
    return findNextAdDateForBsDay(bsM, bsD, referenceDate, includeToday);
  }

  const anchor = parseIsoDateLocal(input.targetDateIso);
  const anchorDay = anchor.getDate();
  const anchorMonth = anchor.getMonth();

  if (input.recurrence === 'once') {
    return input.targetDateIso;
  }

  if (input.recurrence === 'weekly') {
    const targetWeekday = anchor.getDay();
    const todayWeekday = referenceDate.getDay();
    let diffDays = (targetWeekday - todayWeekday + 7) % 7;
    if (diffDays === 0 && input.lastExecutedDateKey === todayIso) {
      diffDays = 7;
    }
    const nextDate = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() + diffDays,
      12,
      0,
      0,
      0
    );
    return toIsoDateKey(nextDate);
  }

  if (input.recurrence === 'monthly') {
    const y = referenceDate.getFullYear();
    const m = referenceDate.getMonth();
    const maxThisMonth = getDaysInGregorianMonth(y, m);
    const clampedThisMonth = Math.min(anchorDay, maxThisMonth);
    const thisMonthCandidate = new Date(y, m, clampedThisMonth, 12, 0, 0, 0);
    const thisMonthIso = toIsoDateKey(thisMonthCandidate);

    if (
      thisMonthIso > todayIso ||
      (thisMonthIso === todayIso && input.lastExecutedDateKey !== todayIso)
    ) {
      return thisMonthIso;
    }

    const nextM = (m + 1) % 12;
    const nextY = m === 11 ? y + 1 : y;
    const maxNextMonth = getDaysInGregorianMonth(nextY, nextM);
    return toIsoDateKey(new Date(nextY, nextM, Math.min(anchorDay, maxNextMonth), 12, 0, 0, 0));
  }

  // yearly or festival_yearly fallback
  const y = referenceDate.getFullYear();
  const maxThisYear = getDaysInGregorianMonth(y, anchorMonth);
  const thisYearIso = toIsoDateKey(
    new Date(y, anchorMonth, Math.min(anchorDay, maxThisYear), 12, 0, 0, 0)
  );
  if (
    thisYearIso > todayIso ||
    (thisYearIso === todayIso && input.lastExecutedDateKey !== todayIso)
  ) {
    return thisYearIso;
  }
  const nextY = y + 1;
  const maxNextYear = getDaysInGregorianMonth(nextY, anchorMonth);
  return toIsoDateKey(
    new Date(nextY, anchorMonth, Math.min(anchorDay, maxNextYear), 12, 0, 0, 0)
  );
}

export interface AutonomousRuleEvaluation {
  ruleId: string;
  shouldExecute: boolean;
  decision: 'due' | 'not_due' | 'already_executed' | 'skipped_guardrail';
  reason: string;
  dateKey: string;
  idempotencyKey: string;
  grossCoins: number;
  creatorCreditedCoins: number;
  platformFeeCoins: number;
}

export function doesRuleMatchDate(
  rule: AutonomousGiftRule,
  evalDate: Date
): { matches: boolean; dateKey: string } {
  const dateKey = toIsoDateKey(evalDate);

  if (rule.triggerMode === 'bs_festival') {
    const fest = rule.festivalId
      ? NEPALI_FESTIVE_EVENTS.find((f) => f.id === rule.festivalId)
      : undefined;
    const targetBsMonth = rule.bsMonthIndex ?? fest?.bsMonthIndex;
    const targetBsDay = rule.bsDay ?? fest?.bsDay;
    if (targetBsMonth !== undefined && targetBsDay !== undefined) {
      const bs = convertAdToBs(evalDate);
      return {
        matches: bs.monthIndex === targetBsMonth && bs.day === targetBsDay,
        dateKey,
      };
    }
  }

  const anchor = parseIsoDateLocal(rule.targetDateIso);
  if (rule.recurrence === 'once') {
    return { matches: dateKey === rule.targetDateIso, dateKey };
  }

  if (rule.recurrence === 'weekly') {
    return { matches: evalDate.getDay() === anchor.getDay(), dateKey };
  }

  if (rule.recurrence === 'monthly') {
    const maxDay = getDaysInGregorianMonth(evalDate.getFullYear(), evalDate.getMonth());
    const clampedDay = Math.min(anchor.getDate(), maxDay);
    return { matches: evalDate.getDate() === clampedDay, dateKey };
  }

  // yearly / creator_anniversary / festival_yearly
  const maxDay = getDaysInGregorianMonth(evalDate.getFullYear(), anchor.getMonth());
  const clampedDay = Math.min(anchor.getDate(), maxDay);
  return {
    matches: evalDate.getMonth() === anchor.getMonth() && evalDate.getDate() === clampedDay,
    dateKey,
  };
}

export function evaluateAutonomousRuleForDate(
  rule: AutonomousGiftRule,
  params: {
    now: Date;
    coinBalance: number;
    todayAutoSpentCoins: number;
    myUsername: string;
    blockedCreatorUsernames: Set<string>;
    executedIdempotencyKeys: Set<string>;
    ignoreTimeWindow?: boolean;
  }
): AutonomousRuleEvaluation {
  const {
    now,
    coinBalance,
    todayAutoSpentCoins,
    myUsername,
    blockedCreatorUsernames,
    executedIdempotencyKeys,
    ignoreTimeWindow = false,
  } = params;

  const dateKey = toIsoDateKey(now);
  const idempotencyKey = `${rule.id}:${dateKey}`;
  const giftFromCatalog: GiftItem | undefined = GIFT_CATALOG.find((g) => g.id === rule.giftId);
  const unitCost = giftFromCatalog?.coinCost ?? rule.unitCoinCost;
  const qty = Math.max(1, Math.min(99, Math.round(rule.quantity)));
  const grossCoins = unitCost * qty;
  const split = computeGiftCoinSplit(grossCoins);

  if (rule.status !== 'active') {
    return {
      ruleId: rule.id,
      shouldExecute: false,
      decision: 'not_due',
      reason: `Rule is ${rule.status}.`,
      dateKey,
      idempotencyKey,
      grossCoins,
      creatorCreditedCoins: split.receiverCreditCoins,
      platformFeeCoins: split.platformFeeCoins,
    };
  }

  const { matches } = doesRuleMatchDate(rule, now);
  if (!matches) {
    return {
      ruleId: rule.id,
      shouldExecute: false,
      decision: 'not_due',
      reason: `Next scheduled trigger is ${rule.nextTriggerDateIso}.`,
      dateKey,
      idempotencyKey,
      grossCoins,
      creatorCreditedCoins: split.receiverCreditCoins,
      platformFeeCoins: split.platformFeeCoins,
    };
  }

  if (!ignoreTimeWindow && getTimeHHmm(now) < rule.sendTimeLocal) {
    return {
      ruleId: rule.id,
      shouldExecute: false,
      decision: 'not_due',
      reason: `Scheduled for ${rule.sendTimeLocal} NST today.`,
      dateKey,
      idempotencyKey,
      grossCoins,
      creatorCreditedCoins: split.receiverCreditCoins,
      platformFeeCoins: split.platformFeeCoins,
    };
  }

  if (
    rule.lastExecutedDateKey === dateKey ||
    executedIdempotencyKeys.has(idempotencyKey)
  ) {
    return {
      ruleId: rule.id,
      shouldExecute: false,
      decision: 'already_executed',
      reason: `Already dispatched for ${dateKey} (idempotent lock).`,
      dateKey,
      idempotencyKey,
      grossCoins,
      creatorCreditedCoins: split.receiverCreditCoins,
      platformFeeCoins: split.platformFeeCoins,
    };
  }

  const cleanRecipient = rule.recipientUsername.trim().toLowerCase().replace(/^@/, '');
  if (cleanRecipient === myUsername.trim().toLowerCase()) {
    return {
      ruleId: rule.id,
      shouldExecute: false,
      decision: 'skipped_guardrail',
      reason: 'Self-gifting blocked by autonomous safety policy.',
      dateKey,
      idempotencyKey,
      grossCoins,
      creatorCreditedCoins: split.receiverCreditCoins,
      platformFeeCoins: split.platformFeeCoins,
    };
  }

  if (rule.guardrails.skipIfBlocked && blockedCreatorUsernames.has(cleanRecipient)) {
    return {
      ruleId: rule.id,
      shouldExecute: false,
      decision: 'skipped_guardrail',
      reason: `Recipient @${cleanRecipient} is blocked.`,
      dateKey,
      idempotencyKey,
      grossCoins,
      creatorCreditedCoins: split.receiverCreditCoins,
      platformFeeCoins: split.platformFeeCoins,
    };
  }

  if (coinBalance - grossCoins < rule.guardrails.minReserveCoins) {
    return {
      ruleId: rule.id,
      shouldExecute: false,
      decision: 'skipped_guardrail',
      reason: `Protected reserve floor (${rule.guardrails.minReserveCoins} coins) would be breached.`,
      dateKey,
      idempotencyKey,
      grossCoins,
      creatorCreditedCoins: split.receiverCreditCoins,
      platformFeeCoins: split.platformFeeCoins,
    };
  }

  if (todayAutoSpentCoins + grossCoins > rule.guardrails.maxDailySpendCoins) {
    return {
      ruleId: rule.id,
      shouldExecute: false,
      decision: 'skipped_guardrail',
      reason: `Daily autonomous spend cap (${rule.guardrails.maxDailySpendCoins} coins) exceeded.`,
      dateKey,
      idempotencyKey,
      grossCoins,
      creatorCreditedCoins: split.receiverCreditCoins,
      platformFeeCoins: split.platformFeeCoins,
    };
  }

  return {
    ruleId: rule.id,
    shouldExecute: true,
    decision: 'due',
    reason: 'Date, time, and wallet guardrails satisfied.',
    dateKey,
    idempotencyKey,
    grossCoins,
    creatorCreditedCoins: split.receiverCreditCoins,
    platformFeeCoins: split.platformFeeCoins,
  };
}

export function computeDailyAutoSpentCoins(
  logs: AutonomousGiftExecutionLog[],
  dateKey: string
): number {
  return logs
    .filter((l) => l.status === 'executed' && l.scheduledDateKey === dateKey)
    .reduce((sum, l) => sum + l.coinsDebited, 0);
}

export function formatRuleDateMeta(
  rule: AutonomousGiftRule,
  isNe: boolean
): string {
  const triggerDate = parseIsoDateLocal(rule.nextTriggerDateIso);
  const bs = convertAdToBs(triggerDate);
  if (isNe) {
    return `${toNepaliDigits(bs.day)} ${bs.monthNameNe} ${toNepaliDigits(bs.year)} à¤µà¤¿.à¤¸à¤‚. Â· ${rule.nextTriggerDateIso} Â· ${rule.sendTimeLocal} NST`;
  }
  return `${rule.nextTriggerDateIso} (${bs.day} ${bs.monthNameEn} ${bs.year} BS) Â· ${rule.sendTimeLocal} NST`;
}

export function buildFestivalAutoRuleInput(
  festival: UpcomingNepaliFestival,
  gift: GiftItem,
  creator: CreatorProfile,
  sendTimeLocal = '08:30',
  referenceDate: Date = new Date()
): Omit<AutonomousGiftRule, 'id' | 'nextTriggerDateIso' | 'lastExecutedDateKey' | 'lastExecutedAt' | 'executionCount' | 'totalCoinsSpent' | 'createdAt' | 'updatedAt'> {
  const nextIso = findNextAdDateForBsDay(
    festival.bsMonthIndex,
    festival.bsDay,
    referenceDate,
    true
  );
  const shortFestName = festival.nameEn.split(' (')[0];
  return {
    title: `${shortFestName} Â· ${gift.name}`,
    recipientCreatorId: creator.id,
    recipientName: creator.displayName,
    recipientUsername: creator.username,
    recipientGender: creator.gender,
    giftId: gift.id,
    giftName: gift.name,
    giftEmoji: gift.emoji,
    giftCategory: gift.category,
    unitCoinCost: gift.coinCost,
    quantity: 1,
    triggerMode: 'bs_festival',
    recurrence: 'festival_yearly',
    targetDateIso: nextIso,
    bsMonthIndex: festival.bsMonthIndex,
    bsDay: festival.bsDay,
    festivalId: festival.id,
    sendTimeLocal,
    timezone: 'Asia/Kathmandu',
    note: festival.greetingEn,
    guardrails: { ...DEFAULT_AUTONOMOUS_GUARDRAILS, minReserveCoins: 150 },
    status: 'active',
  };
}

export function createDefaultSeedAutoGiftRules(
  referenceDate: Date = new Date()
): AutonomousGiftRule[] {
  const now = referenceDate.getTime();
  const upcomingFestivals = getUpcomingNepaliFestivals(referenceDate);
  const nextFest = upcomingFestivals[0] ?? NEPALI_FESTIVE_EVENTS[0];
  const dashainFest =
    upcomingFestivals.find((f) => f.id === 'dashain') ?? upcomingFestivals[0];
  const tiharFest =
    upcomingFestivals.find((f) => f.id === 'tihar') ?? upcomingFestivals[1] ?? nextFest;
  const holiFest =
    upcomingFestivals.find((f) => f.id === 'fagu_purnima') ?? upcomingFestivals[2] ?? nextFest;

  const sita = SEED_CREATORS[0];
  const sarangi = SEED_CREATORS[2] ?? SEED_CREATORS[0];
  const momo = SEED_CREATORS[1] ?? SEED_CREATORS[0];
  const maya = SEED_CREATORS[9] ?? SEED_CREATORS[0];

  const nextFestGift =
    GIFT_CATALOG.find((g) => g.id === nextFest.recommendedGiftId) ?? GIFT_CATALOG[0];
  const tikaJamaraGift =
    GIFT_CATALOG.find((g) => g.id === 'g_tika_jamara') ?? GIFT_CATALOG[0];
  const tiharDiyoGift =
    GIFT_CATALOG.find((g) => g.id === 'g_tihar_diyo') ?? GIFT_CATALOG[0];
  const holiAbirGift =
    GIFT_CATALOG.find((g) => g.id === 'g_holi_abir') ?? GIFT_CATALOG[0];
  const sarangiGift = GIFT_CATALOG.find((g) => g.id === 'g_sarangi') ?? GIFT_CATALOG[0];
  const chiyaGift = GIFT_CATALOG.find((g) => g.id === 'g_chiya') ?? GIFT_CATALOG[0];

  const nextFestIso = findNextAdDateForBsDay(
    nextFest.bsMonthIndex,
    nextFest.bsDay,
    referenceDate,
    true
  );
  const dashainIso = findNextAdDateForBsDay(
    dashainFest.bsMonthIndex,
    dashainFest.bsDay,
    referenceDate,
    true
  );
  const tiharIso = findNextAdDateForBsDay(
    tiharFest.bsMonthIndex,
    tiharFest.bsDay,
    referenceDate,
    true
  );
  const holiIso = findNextAdDateForBsDay(
    holiFest.bsMonthIndex,
    holiFest.bsDay,
    referenceDate,
    true
  );

  const tomorrowDate = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + 1,
    12,
    0,
    0,
    0
  );
  const tomorrowIso = toIsoDateKey(tomorrowDate);

  return [
    {
      id: 'auto_rule_fest_1',
      title: `${nextFest.nameEn.split(' (')[0]} Auto-Blessing`,
      recipientCreatorId: sita.id,
      recipientName: sita.displayName,
      recipientUsername: sita.username,
      recipientGender: sita.gender,
      giftId: nextFestGift.id,
      giftName: nextFestGift.name,
      giftEmoji: nextFestGift.emoji,
      giftCategory: nextFestGift.category,
      unitCoinCost: nextFestGift.coinCost,
      quantity: 1,
      triggerMode: 'bs_festival',
      recurrence: 'festival_yearly',
      targetDateIso: nextFestIso,
      bsMonthIndex: nextFest.bsMonthIndex,
      bsDay: nextFest.bsDay,
      festivalId: nextFest.id,
      sendTimeLocal: '08:30',
      timezone: 'Asia/Kathmandu',
      note: nextFest.greetingEn,
      guardrails: { ...DEFAULT_AUTONOMOUS_GUARDRAILS, minReserveCoins: 200 },
      status: 'active',
      nextTriggerDateIso: nextFestIso,
      lastExecutedDateKey: null,
      lastExecutedAt: null,
      executionCount: 0,
      totalCoinsSpent: 0,
      createdAt: now - 86_400_000 * 3,
      updatedAt: now - 86_400_000 * 3,
    },
    {
      id: 'auto_rule_dashain_3',
      title: 'Dashain Tika & Jamara Auto-Drop',
      recipientCreatorId: momo.id,
      recipientName: momo.displayName,
      recipientUsername: momo.username,
      recipientGender: momo.gender,
      giftId: tikaJamaraGift.id,
      giftName: tikaJamaraGift.name,
      giftEmoji: tikaJamaraGift.emoji,
      giftCategory: tikaJamaraGift.category,
      unitCoinCost: tikaJamaraGift.coinCost,
      quantity: 1,
      triggerMode: 'bs_festival',
      recurrence: 'festival_yearly',
      targetDateIso: dashainIso,
      bsMonthIndex: dashainFest.bsMonthIndex,
      bsDay: dashainFest.bsDay,
      festivalId: dashainFest.id,
      sendTimeLocal: '08:15',
      timezone: 'Asia/Kathmandu',
      note: 'Shubha Bijaya Dashami! Tika & Jamara blessing.',
      guardrails: { ...DEFAULT_AUTONOMOUS_GUARDRAILS },
      status: 'active',
      nextTriggerDateIso: dashainIso,
      lastExecutedDateKey: null,
      lastExecutedAt: null,
      executionCount: 0,
      totalCoinsSpent: 0,
      createdAt: now - 86_400_000 * 7,
      updatedAt: now - 86_400_000 * 7,
    },
    {
      id: 'auto_rule_tihar_4',
      title: 'Tihar Diyo & Rangoli Deepawali',
      recipientCreatorId: maya.id,
      recipientName: maya.displayName,
      recipientUsername: maya.username,
      recipientGender: maya.gender,
      giftId: tiharDiyoGift.id,
      giftName: tiharDiyoGift.name,
      giftEmoji: tiharDiyoGift.emoji,
      giftCategory: tiharDiyoGift.category,
      unitCoinCost: tiharDiyoGift.coinCost,
      quantity: 1,
      triggerMode: 'bs_festival',
      recurrence: 'festival_yearly',
      targetDateIso: tiharIso,
      bsMonthIndex: tiharFest.bsMonthIndex,
      bsDay: tiharFest.bsDay,
      festivalId: tiharFest.id,
      sendTimeLocal: '18:30',
      timezone: 'Asia/Kathmandu',
      note: 'Shubha Tihar! Lighting up the courtyard stage.',
      guardrails: { ...DEFAULT_AUTONOMOUS_GUARDRAILS },
      status: 'active',
      nextTriggerDateIso: tiharIso,
      lastExecutedDateKey: null,
      lastExecutedAt: null,
      executionCount: 0,
      totalCoinsSpent: 0,
      createdAt: now - 86_400_000 * 6,
      updatedAt: now - 86_400_000 * 6,
    },
    {
      id: 'auto_rule_holi_5',
      title: 'Fagu Purnima Holi Color Burst',
      recipientCreatorId: sarangi.id,
      recipientName: sarangi.displayName,
      recipientUsername: sarangi.username,
      recipientGender: sarangi.gender,
      giftId: holiAbirGift.id,
      giftName: holiAbirGift.name,
      giftEmoji: holiAbirGift.emoji,
      giftCategory: holiAbirGift.category,
      unitCoinCost: holiAbirGift.coinCost,
      quantity: 1,
      triggerMode: 'bs_festival',
      recurrence: 'festival_yearly',
      targetDateIso: holiIso,
      bsMonthIndex: holiFest.bsMonthIndex,
      bsDay: holiFest.bsDay,
      festivalId: holiFest.id,
      sendTimeLocal: '10:00',
      timezone: 'Asia/Kathmandu',
      note: 'Happy Holi! Seven colors from Basantapur.',
      guardrails: { ...DEFAULT_AUTONOMOUS_GUARDRAILS },
      status: 'active',
      nextTriggerDateIso: holiIso,
      lastExecutedDateKey: null,
      lastExecutedAt: null,
      executionCount: 0,
      totalCoinsSpent: 0,
      createdAt: now - 86_400_000 * 5,
      updatedAt: now - 86_400_000 * 5,
    },
    {
      id: 'auto_rule_monthly_2',
      title: 'Monthly Sarangi Studio Patron',
      recipientCreatorId: sarangi.id,
      recipientName: sarangi.displayName,
      recipientUsername: sarangi.username,
      recipientGender: sarangi.gender,
      giftId: sarangiGift.id,
      giftName: sarangiGift.name,
      giftEmoji: sarangiGift.emoji,
      giftCategory: sarangiGift.category,
      unitCoinCost: sarangiGift.coinCost,
      quantity: 1,
      triggerMode: 'recurring_day',
      recurrence: 'monthly',
      targetDateIso: tomorrowIso,
      sendTimeLocal: '19:00',
      timezone: 'Asia/Kathmandu',
      note: 'Keep the Himalayan Sarangi sessions alive!',
      guardrails: { ...DEFAULT_AUTONOMOUS_GUARDRAILS, minReserveCoins: 300 },
      status: 'active',
      nextTriggerDateIso: tomorrowIso,
      lastExecutedDateKey: null,
      lastExecutedAt: null,
      executionCount: 1,
      totalCoinsSpent: sarangiGift.coinCost,
      createdAt: now - 86_400_000 * 14,
      updatedAt: now - 86_400_000 * 2,
    },
    {
      id: 'auto_rule_batch_chiya_1',
      batchId: 'batch_weekly_chiya',
      batchLabel: 'Weekly Morning Chiya Circle',
      title: 'Weekly Morning Chiya Circle',
      recipientCreatorId: sita.id,
      recipientName: sita.displayName,
      recipientUsername: sita.username,
      recipientGender: sita.gender,
      giftId: chiyaGift.id,
      giftName: chiyaGift.name,
      giftEmoji: chiyaGift.emoji,
      giftCategory: chiyaGift.category,
      unitCoinCost: chiyaGift.coinCost,
      quantity: 3,
      triggerMode: 'recurring_day',
      recurrence: 'weekly',
      targetDateIso: tomorrowIso,
      sendTimeLocal: '08:00',
      timezone: 'Asia/Kathmandu',
      note: 'Weekly morning chiya fuel for Pokhara sunrise reels!',
      guardrails: { ...DEFAULT_AUTONOMOUS_GUARDRAILS, minReserveCoins: 200 },
      status: 'active',
      nextTriggerDateIso: tomorrowIso,
      lastExecutedDateKey: null,
      lastExecutedAt: null,
      executionCount: 2,
      totalCoinsSpent: chiyaGift.coinCost * 6,
      createdAt: now - 86_400_000 * 14,
      updatedAt: now - 86_400_000 * 7,
    },
    {
      id: 'auto_rule_batch_chiya_2',
      batchId: 'batch_weekly_chiya',
      batchLabel: 'Weekly Morning Chiya Circle',
      title: 'Weekly Morning Chiya Circle',
      recipientCreatorId: momo.id,
      recipientName: momo.displayName,
      recipientUsername: momo.username,
      recipientGender: momo.gender,
      giftId: chiyaGift.id,
      giftName: chiyaGift.name,
      giftEmoji: chiyaGift.emoji,
      giftCategory: chiyaGift.category,
      unitCoinCost: chiyaGift.coinCost,
      quantity: 3,
      triggerMode: 'recurring_day',
      recurrence: 'weekly',
      targetDateIso: tomorrowIso,
      sendTimeLocal: '08:00',
      timezone: 'Asia/Kathmandu',
      note: 'Weekly morning chiya fuel for Kathmandu street food tours!',
      guardrails: { ...DEFAULT_AUTONOMOUS_GUARDRAILS, minReserveCoins: 200 },
      status: 'active',
      nextTriggerDateIso: tomorrowIso,
      lastExecutedDateKey: null,
      lastExecutedAt: null,
      executionCount: 2,
      totalCoinsSpent: chiyaGift.coinCost * 6,
      createdAt: now - 86_400_000 * 14,
      updatedAt: now - 86_400_000 * 7,
    },
  ];
}

export function createSeedAutonomousGiftLogs(
  referenceDate: Date = new Date()
): AutonomousGiftLogRecord[] {
  const now = referenceDate.getTime();
  const sarangi = GIFT_CATALOG.find((g) => g.id === 'g_sarangi') ?? GIFT_CATALOG[0];
  const momo = GIFT_CATALOG.find((g) => g.id === 'g_momo') ?? GIFT_CATALOG[0];
  const marigold = GIFT_CATALOG.find((g) => g.id === 'g_marigold') ?? GIFT_CATALOG[0];
  const lantern = GIFT_CATALOG.find((g) => g.id === 'g_lantern') ?? GIFT_CATALOG[0];
  const dhaka = GIFT_CATALOG.find((g) => g.id === 'g_dhaka') ?? GIFT_CATALOG[0];

  const sarangiSplit = computeGiftCoinSplit(sarangi.coinCost);
  const momoSplit = computeGiftCoinSplit(momo.coinCost * 4);
  const marigoldSplit = computeGiftCoinSplit(marigold.coinCost);
  const lanternSplit = computeGiftCoinSplit(lantern.coinCost);
  const dhakaSplit = computeGiftCoinSplit(dhaka.coinCost);

  const d1 = new Date(now - 86_400_000 * 1);
  const d2 = new Date(now - 86_400_000 * 2);
  const d3 = new Date(now - 86_400_000 * 3);
  const d4 = new Date(now - 86_400_000 * 4);
  const d5 = new Date(now - 86_400_000 * 5);
  const d6 = new Date(now - 86_400_000 * 6);
  const d8 = new Date(now - 86_400_000 * 8);
  const d10 = new Date(now - 86_400_000 * 10);
  const d12 = new Date(now - 86_400_000 * 12);
  const tomorrow = new Date(now + 86_400_000);

  const chiya = GIFT_CATALOG.find((g) => g.id === 'g_chiya') ?? GIFT_CATALOG[0];
  const rose = GIFT_CATALOG.find((g) => g.id === 'g_rose') ?? GIFT_CATALOG[0];
  const selroti = GIFT_CATALOG.find((g) => g.id === 'g_selroti') ?? GIFT_CATALOG[0];
  const chiyaSplit = computeGiftCoinSplit(chiya.coinCost * 3);
  const roseSplit = computeGiftCoinSplit(rose.coinCost * 2);
  const selrotiSplit = computeGiftCoinSplit(selroti.coinCost);

  return [
    {
      id: 'auto_log_pending_rx_1',
      ruleTitle: 'Creator Circle Weekly Appreciation',
      direction: 'received',
      status: 'pending',
      giftName: dhaka.name,
      giftEmoji: dhaka.emoji,
      giftCategory: dhaka.category,
      coinCost: dhaka.coinCost,
      creatorCreditedCoins: dhakaSplit.receiverCreditCoins,
      platformFeeCoins: dhakaSplit.platformFeeCoins,
      quantity: 1,
      peerUsername: 'thamel_threads',
      peerDisplayName: 'Anisha Shakya',
      triggerMode: 'recurring_day',
      scheduledDateKey: toIsoDateKey(tomorrow),
      scheduledTimeLocal: '10:30',
      timestamp: tomorrow.getTime(),
      reason: 'Scheduled incoming creator-circle drop queued for 10:30 NST.',
    },
    {
      id: 'auto_log_proc_rx_1',
      ruleTitle: 'BS Cultural Greeting Auto-Gift',
      direction: 'received',
      status: 'processed',
      giftName: marigold.name,
      giftEmoji: marigold.emoji,
      giftCategory: marigold.category,
      coinCost: marigold.coinCost,
      creatorCreditedCoins: marigoldSplit.receiverCreditCoins,
      platformFeeCoins: marigoldSplit.platformFeeCoins,
      quantity: 1,
      peerUsername: 'sita_pokhara',
      peerDisplayName: 'Sita Gurung',
      triggerMode: 'bs_festival',
      scheduledDateKey: toIsoDateKey(d1),
      scheduledTimeLocal: '08:15',
      timestamp: d1.getTime(),
      reason: 'Autonomous festive greeting processed & credited to your creator wallet.',
    },
    {
      id: 'auto_log_proc_tx_1',
      ruleId: 'auto_rule_monthly_2',
      ruleTitle: 'Monthly Sarangi Studio Patron',
      direction: 'dispatched',
      status: 'processed',
      giftName: sarangi.name,
      giftEmoji: sarangi.emoji,
      giftCategory: sarangi.category,
      coinCost: sarangi.coinCost,
      creatorCreditedCoins: sarangiSplit.receiverCreditCoins,
      platformFeeCoins: sarangiSplit.platformFeeCoins,
      quantity: 1,
      peerUsername: 'sarangi_sessions',
      peerDisplayName: 'Prakash Gandharba',
      triggerMode: 'recurring_day',
      scheduledDateKey: toIsoDateKey(d2),
      scheduledTimeLocal: '19:00',
      timestamp: d2.getTime(),
      reason: 'Scheduled Cron dispatch processed via Asia/Kathmandu trigger.',
    },
    {
      id: 'auto_log_proc_tx_d3',
      ruleId: 'auto_rule_batch_chiya_1',
      ruleTitle: 'Weekly Morning Chiya Circle',
      direction: 'dispatched',
      status: 'processed',
      giftName: `${chiya.name} Ã—3`,
      giftEmoji: chiya.emoji,
      giftCategory: chiya.category,
      coinCost: chiya.coinCost * 3,
      creatorCreditedCoins: chiyaSplit.receiverCreditCoins,
      platformFeeCoins: chiyaSplit.platformFeeCoins,
      quantity: 3,
      peerUsername: 'sita_pokhara',
      peerDisplayName: 'Sita Gurung',
      triggerMode: 'recurring_day',
      scheduledDateKey: toIsoDateKey(d3),
      scheduledTimeLocal: '08:00',
      timestamp: d3.getTime(),
      reason: 'Weekly batch gift settled and verified on schedule.',
    },
    {
      id: 'auto_log_proc_rx_2',
      ruleTitle: 'Momo Friday Loyalty Auto-Tip',
      direction: 'received',
      status: 'processed',
      giftName: `${momo.name} Ã—4`,
      giftEmoji: momo.emoji,
      giftCategory: momo.category,
      coinCost: momo.coinCost * 4,
      creatorCreditedCoins: momoSplit.receiverCreditCoins,
      platformFeeCoins: momoSplit.platformFeeCoins,
      quantity: 4,
      peerUsername: 'momo_dai',
      peerDisplayName: 'Bikash Tamang',
      triggerMode: 'recurring_day',
      scheduledDateKey: toIsoDateKey(d4),
      scheduledTimeLocal: '13:00',
      timestamp: d4.getTime(),
      reason: 'Recurring supporter rule settled and verified.',
    },
    {
      id: 'auto_log_skip_tx_d5',
      ruleTitle: 'Creator Milestone Bonus',
      direction: 'dispatched',
      status: 'skipped_guardrail',
      giftName: `${rose.name} Ã—2`,
      giftEmoji: rose.emoji,
      giftCategory: rose.category,
      coinCost: rose.coinCost * 2,
      creatorCreditedCoins: roseSplit.receiverCreditCoins,
      platformFeeCoins: roseSplit.platformFeeCoins,
      quantity: 2,
      peerUsername: 'thamel_threads',
      peerDisplayName: 'Anisha Shakya',
      triggerMode: 'creator_anniversary',
      scheduledDateKey: toIsoDateKey(d5),
      scheduledTimeLocal: '18:00',
      timestamp: d5.getTime(),
      reason: 'Paused safely by min-reserve balance guardrail before top-up.',
    },
    {
      id: 'auto_log_proc_tx_d5',
      ruleId: 'auto_rule_batch_chiya_2',
      ruleTitle: 'Weekly Morning Chiya Circle',
      direction: 'dispatched',
      status: 'processed',
      giftName: `${chiya.name} Ã—3`,
      giftEmoji: chiya.emoji,
      giftCategory: chiya.category,
      coinCost: chiya.coinCost * 3,
      creatorCreditedCoins: chiyaSplit.receiverCreditCoins,
      platformFeeCoins: chiyaSplit.platformFeeCoins,
      quantity: 3,
      peerUsername: 'momo_dai',
      peerDisplayName: 'Bikash Tamang',
      triggerMode: 'recurring_day',
      scheduledDateKey: toIsoDateKey(d5),
      scheduledTimeLocal: '08:00',
      timestamp: d5.getTime() - 36_000_000,
      reason: 'Weekly batch gift settled via Asia/Kathmandu cron trigger.',
    },
    {
      id: 'auto_log_proc_tx_2',
      ruleTitle: 'Swayambhu Evening Gratitude',
      direction: 'dispatched',
      status: 'processed',
      giftName: lantern.name,
      giftEmoji: lantern.emoji,
      giftCategory: lantern.category,
      coinCost: lantern.coinCost,
      creatorCreditedCoins: lanternSplit.receiverCreditCoins,
      platformFeeCoins: lanternSplit.platformFeeCoins,
      quantity: 1,
      peerUsername: 'maya_melodies',
      peerDisplayName: 'Maya Limbu',
      triggerMode: 'gregorian_date',
      scheduledDateKey: toIsoDateKey(d6),
      scheduledTimeLocal: '18:30',
      timestamp: d6.getTime(),
      reason: 'Date-based dispatch completed and delivered with 3D effect.',
    },
    {
      id: 'auto_log_proc_tx_d8',
      ruleTitle: 'BS Tihar Heritage Appreciation',
      direction: 'dispatched',
      status: 'processed',
      giftName: selroti.name,
      giftEmoji: selroti.emoji,
      giftCategory: selroti.category,
      coinCost: selroti.coinCost,
      creatorCreditedCoins: selrotiSplit.receiverCreditCoins,
      platformFeeCoins: selrotiSplit.platformFeeCoins,
      quantity: 1,
      peerUsername: 'mustang_rider',
      peerDisplayName: 'Rohan Thakali',
      triggerMode: 'bs_festival',
      scheduledDateKey: toIsoDateKey(d8),
      scheduledTimeLocal: '09:00',
      timestamp: d8.getTime(),
      reason: 'Festive auto-gift delivered smoothly with zero retry delay.',
    },
    {
      id: 'auto_log_fail_tx_d10',
      ruleTitle: 'Late-Night Live Room Surprise',
      direction: 'dispatched',
      status: 'failed',
      giftName: rose.name,
      giftEmoji: rose.emoji,
      giftCategory: rose.category,
      coinCost: rose.coinCost,
      creatorCreditedCoins: Math.floor(rose.coinCost * 0.9),
      platformFeeCoins: rose.coinCost - Math.floor(rose.coinCost * 0.9),
      quantity: 1,
      peerUsername: 'ktm_comedy_club',
      peerDisplayName: 'Dipesh Aryal',
      triggerMode: 'gregorian_date',
      scheduledDateKey: toIsoDateKey(d10),
      scheduledTimeLocal: '22:15',
      timestamp: d10.getTime(),
      reason: 'Daily quota threshold exceeded during midnight window; rescheduled.',
    },
    {
      id: 'auto_log_proc_rx_d10',
      ruleTitle: 'Morning Listener Appreciation',
      direction: 'received',
      status: 'processed',
      giftName: `${chiya.name} Ã—3`,
      giftEmoji: chiya.emoji,
      giftCategory: chiya.category,
      coinCost: chiya.coinCost * 3,
      creatorCreditedCoins: chiyaSplit.receiverCreditCoins,
      platformFeeCoins: chiyaSplit.platformFeeCoins,
      quantity: 3,
      peerUsername: 'sita_pokhara',
      peerDisplayName: 'Sita Gurung',
      triggerMode: 'recurring_day',
      scheduledDateKey: toIsoDateKey(d10),
      scheduledTimeLocal: '08:30',
      timestamp: d10.getTime() - 18_000_000,
      reason: 'Automated creator-circle tip settled cleanly.',
    },
    {
      id: 'auto_log_proc_tx_d12',
      ruleTitle: 'Initial Birthday Milestone Rule',
      direction: 'dispatched',
      status: 'processed',
      giftName: `${rose.name} Ã—2`,
      giftEmoji: rose.emoji,
      giftCategory: rose.category,
      coinCost: rose.coinCost * 2,
      creatorCreditedCoins: roseSplit.receiverCreditCoins,
      platformFeeCoins: roseSplit.platformFeeCoins,
      quantity: 2,
      peerUsername: 'sita_pokhara',
      peerDisplayName: 'Sita Gurung',
      triggerMode: 'gregorian_date',
      scheduledDateKey: toIsoDateKey(d12),
      scheduledTimeLocal: '09:00',
      timestamp: d12.getTime(),
      reason: 'Birthday celebration gift delivered on exact AD/BS window.',
    },
  ];
}

// ============================================================================
// Server API Integration Helpers (/api/autonomous-gifts/*)
// ============================================================================

export async function syncAutonomousRulesToServer(
  rules: AutonomousGiftRule[]
): Promise<boolean> {
  try {
    const res = await fetch('/api/autonomous-gifts/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rules }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function evaluateAutonomousGiftsOnServer(payload: {
  rules: AutonomousGiftRule[];
  evaluationDateIso: string;
  evaluationTimeHHmm: string;
  coinBalance: number;
  todayAutoSpentCoins: number;
  myUsername: string;
  blockedUsernames: string[];
  executedIdempotencyKeys: string[];
  ignoreTimeWindow?: boolean;
}): Promise<{
  ok: boolean;
  evaluations?: AutonomousRuleEvaluation[];
}> {
  try {
    const res = await fetch('/api/autonomous-gifts/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as { evaluations?: AutonomousRuleEvaluation[] };
    return { ok: true, evaluations: data.evaluations };
  } catch {
    return { ok: false };
  }
}

