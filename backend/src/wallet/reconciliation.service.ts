import { Injectable, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource } from 'typeorm'
import { Wallet } from './entities/wallet.entity'
import { WalletLedger } from './entities/wallet-ledger.entity'
import { PaymentOrder } from './entities/payment-order.entity'

/**
 * Read-only wallet reconciliation.
 * Compares stored wallet.balance against the ledger-derived balance:
 *   derived = SUM(coin_amount WHERE direction='credit' AND status='completed')
 *           - SUM(coin_amount WHERE direction='debit'  AND status='completed')
 * Reports discrepancies; never mutates balances or ledger rows.
 * Bounded: processes wallets in batches, never loads full history.
 */
@Injectable()
export class ReconciliationService {
  private readonly logger = new Logger(ReconciliationService.name)

  constructor(
    @InjectRepository(Wallet) private readonly walletRepo: Repository<Wallet>,
    @InjectRepository(WalletLedger) private readonly ledgerRepo: Repository<WalletLedger>,
    @InjectRepository(PaymentOrder) private readonly orderRepo: Repository<PaymentOrder>,
    private readonly dataSource: DataSource,
  ) {}

  async runReconciliation(batchSize = 200): Promise<{
    status: 'ok' | 'discrepancy'
    walletsChecked: number
    discrepancies: Array<{ walletPublicId: string; userId: number; storedBalance: number; ledgerBalance: number; delta: number }>
    missingLedgerWallets: string[]
    orphanLedgerWallets: string[]
  }> {
    const discrepancies: any[] = []
    const missingLedgerWallets: string[] = []
    const orphanLedgerWallets: string[] = []
    let walletsChecked = 0
    let lastId = 0

    // Orphan check: ledger rows pointing at nonexistent wallets.
    const orphans = await this.dataSource.query(`
      SELECT DISTINCT l.wallet_id FROM wallet_ledger l
      LEFT JOIN wallets w ON w.id = l.wallet_id
      WHERE w.id IS NULL LIMIT 100
    `)
    orphanLedgerWallets.push(...orphans.map((o: any) => String(o.wallet_id)))

    for (;;) {
      const wallets = await this.walletRepo.find({
        where: {},
        order: { id: 'ASC' },
        take: batchSize,
      }).then(rows => rows.filter(r => Number(r.id) > lastId))

      if (wallets.length === 0) break
      lastId = Number(wallets[wallets.length - 1].id)

      for (const wallet of wallets) {
        walletsChecked++
        const derived = await this.ledgerRepo
          .createQueryBuilder('l')
          .select(`COALESCE(SUM(CASE WHEN l.direction = 'credit' THEN l.coin_amount ELSE -l.coin_amount END), 0)`, 'balance')
          .where('l.wallet_id = :wid AND l.status = :st', { wid: Number(wallet.id), st: 'completed' })
          .getRawOne()
        const ledgerBalance = Number(derived?.balance ?? 0)
        const stored = Number(wallet.balance)
        if (ledgerBalance !== stored) {
          discrepancies.push({
            walletPublicId: wallet.public_id,
            userId: Number(wallet.user_id),
            storedBalance: stored,
            ledgerBalance,
            delta: stored - ledgerBalance,
          })
        }
        // Wallets with balance but zero ledger activity are flagged separately.
        if (stored !== 0 && ledgerBalance === 0 && walletsChecked <= batchSize) {
          // Only flag when ledger has literally no rows for this wallet.
          const hasAny = await this.ledgerRepo.count({ where: { wallet_id: Number(wallet.id) } })
          if (hasAny === 0) missingLedgerWallets.push(wallet.public_id)
        }
      }

      if (wallets.length < batchSize) break
    }

    const status = discrepancies.length === 0 && missingLedgerWallets.length === 0 && orphanLedgerWallets.length === 0 ? 'ok' : 'discrepancy'
    if (status === 'discrepancy') {
      this.logger.warn(`Wallet reconciliation discrepancy: ${discrepancies.length} balance mismatches, ${missingLedgerWallets.length} missing-ledger wallets, ${orphanLedgerWallets.length} orphan ledger wallets`)
    }
    return { status, walletsChecked, discrepancies, missingLedgerWallets, orphanLedgerWallets }
  }

  /**
   * Read-only payment-order reconciliation. Detects:
   *  - SUCCESS orders missing their purchase ledger credit
   *  - purchase ledger credits whose order is not SUCCESS
   *  - stale unpaid orders (CREATED/PENDING/INITIATED older than TTL)
   *  - duplicate provider_transaction_id across distinct orders
   * Never mutates financial records.
   */
  async runPaymentReconciliation(staleHours = 24): Promise<{
    status: 'ok' | 'discrepancy'
    successMissingCredit: string[]
    creditWithoutSuccess: string[]
    staleUnpaidOrders: string[]
    duplicateProviderTxIds: string[]
  }> {
    const successMissingCredit = await this.dataSource.query(`
      SELECT o.public_id FROM payment_orders o
      WHERE o.status = 'SUCCESS'
        AND NOT EXISTS (SELECT 1 FROM wallet_ledger l WHERE l.payment_order_id = o.id AND l.transaction_type = 'purchase')
      LIMIT 200
    `)
    const creditWithoutSuccess = await this.dataSource.query(`
      SELECT DISTINCT o.public_id FROM wallet_ledger l
      JOIN payment_orders o ON o.id = l.payment_order_id
      WHERE l.transaction_type = 'purchase' AND o.status <> 'SUCCESS'
      LIMIT 200
    `)
    const staleUnpaidOrders = await this.dataSource.query(`
      SELECT public_id FROM payment_orders
      WHERE status IN ('CREATED','PENDING','INITIATED')
        AND created_at < now() - interval '${Math.floor(staleHours)} hours'
      LIMIT 200
    `)
    const duplicateProviderTxIds = await this.dataSource.query(`
      SELECT provider_transaction_id FROM payment_orders
      WHERE provider_transaction_id IS NOT NULL
      GROUP BY provider_transaction_id HAVING COUNT(*) > 1 LIMIT 200
    `)

    const mapIds = (rows: any[]) => rows.map(r => String(r.public_id ?? r.provider_transaction_id))
    const result = {
      status: 'ok' as 'ok' | 'discrepancy',
      successMissingCredit: mapIds(successMissingCredit),
      creditWithoutSuccess: mapIds(creditWithoutSuccess),
      staleUnpaidOrders: mapIds(staleUnpaidOrders),
      duplicateProviderTxIds: mapIds(duplicateProviderTxIds),
    }
    if (result.successMissingCredit.length || result.creditWithoutSuccess.length || result.duplicateProviderTxIds.length) {
      result.status = 'discrepancy'
      this.logger.warn(`Payment reconciliation discrepancy: ${JSON.stringify({ smc: result.successMissingCredit.length, cws: result.creditWithoutSuccess.length, dup: result.duplicateProviderTxIds.length })}`)
    }
    return result
  }
}
