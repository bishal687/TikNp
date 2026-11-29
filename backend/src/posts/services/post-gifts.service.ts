import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, Repository } from 'typeorm'
import { Post } from '../entities/post.entity'
import { User } from '../../users/entities/user.entity'
import { Follow } from '../../follows/entities/follow.entity'
import { Block } from '../../users/entities/block.entity'
import { UserPrivacySettings } from '../../users/entities/user-privacy-settings.entity'
import { Gift } from '../../gifts/entities/gift.entity'
import { GiftSend } from '../../gifts/entities/gift-send.entity'
import { GiftService } from '../../gifts/gift.service'
import { Wallet } from '../../wallet/entities/wallet.entity'
import { WalletLedger } from '../../wallet/entities/wallet-ledger.entity'
import { EarningsService } from '../../earnings/earnings.service'
import { evaluatePostVisibility } from '../../common/privacy/content-visibility'

@Injectable()
export class PostGiftsService {
  constructor(
    @InjectRepository(Post) private readonly postRepo: Repository<Post>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(Gift) private readonly giftRepo: Repository<Gift>,
    @InjectRepository(GiftSend) private readonly giftSendRepo: Repository<GiftSend>,
    private readonly dataSource: DataSource,
    private readonly earnings: EarningsService,
    private readonly gifts: GiftService,
  ) {}

  async sendGift(postPublicId: string, senderUserId: number, giftPublicId: string, idempotencyKey?: string) {
    const post = await this.postRepo.findOne({ where: { public_id: postPublicId } as any })
    if (!post) throw new NotFoundException('Post not found')

    const visibility = await evaluatePostVisibility(post, senderUserId, {
      users: this.userRepo,
      follows: this.dataSource.getRepository(Follow),
      blocks: this.dataSource.getRepository(Block),
      privacySettings: this.dataSource.getRepository(UserPrivacySettings),
    })
    if (!visibility.allowed) throw new NotFoundException('Post not found')

    const creatorId = Number(post.user_id)
    if (senderUserId === creatorId) throw new BadRequestException('Creators cannot send gifts to their own post')

    const gift = await this.giftRepo.findOne({ where: { public_id: giftPublicId, is_active: true } as any })
    if (!gift) throw new NotFoundException('Gift not found or inactive')
    this.gifts.assertSendable(gift)
    const coinAmount = Number(gift.coin_price)
    if (!Number.isFinite(coinAmount) || coinAmount <= 0) throw new BadRequestException('Invalid gift price')

    const key = typeof idempotencyKey === 'string' && idempotencyKey.trim() ? idempotencyKey.trim().slice(0, 64) : null
    const replay = await this.findReplay(key, senderUserId, Number(post.id), Number(gift.id))
    if (replay) return replay

    const sender = await this.userRepo.findOne({ where: { id: senderUserId } as any })
    if (!sender) throw new NotFoundException('Sender not found')

    let giftSend: any
    try {
      giftSend = await this.dataSource.transaction(async (manager) => {
        const giftSendRepo = manager.getRepository(GiftSend)
        const walletRepo = manager.getRepository(Wallet)
        const ledgerRepo = manager.getRepository(WalletLedger)

        let wallet: any = await walletRepo.findOne({ where: { user_id: senderUserId } as any, lock: { mode: 'pessimistic_write' } })
        if (!wallet) wallet = await walletRepo.save(walletRepo.create({ user_id: senderUserId } as any)) as any
        if (wallet.status !== 'active') throw new ForbiddenException('Wallet is not active')
        if (Number(wallet.balance) < coinAmount) {
          throw new BadRequestException(`Insufficient coins. Need ${coinAmount}, have ${Number(wallet.balance)}`)
        }

        const saved: any = await giftSendRepo.save(giftSendRepo.create({
          session_id: null,
          post_id: Number(post.id),
          sender_id: senderUserId,
          creator_id: creatorId,
          gift_id: Number(gift.id),
          coin_amount: coinAmount,
          idempotency_key: key,
          transaction_reference: null,
        } as any))

        wallet.balance = Number(wallet.balance) - coinAmount
        await walletRepo.save(wallet)

        await ledgerRepo.save(ledgerRepo.create({
          wallet_id: wallet.id,
          transaction_type: 'gift_send',
          direction: 'debit',
          coin_amount: coinAmount,
          idempotency_key: `gift_send:${saved.id}`,
          status: 'completed',
          description: `Gift "${gift.name}" sent on post`,
        } as any))

        return saved
      })
    } catch (error) {
      const concurrentReplay = await this.findReplay(key, senderUserId, Number(post.id), Number(gift.id))
      if (concurrentReplay) return concurrentReplay
      throw error
    }

    try {
      await this.earnings.ingestSource({
        creatorId,
        sourceType: 'post_gift',
        sourceReference: giftSend.public_id,
        liveSessionId: null,
        giftId: Number(gift.id),
        giftCoins: coinAmount,
        sourceTimestamp: giftSend.created_at ?? new Date(),
        metadata: { senderId: senderUserId, postPublicId: post.public_id, giftPublicId: gift.public_id },
      })
    } catch {}

    return {
      giftSendId: giftSend.public_id,
      coinAmount,
      alreadyExisted: false,
      gift: { id: gift.public_id, name: gift.name, imageUrl: gift.image_url, coinPrice: coinAmount, category: gift.category },
      sender: { id: String(sender.id), username: sender.username, displayName: (sender as any).display_name ?? sender.username, avatarUrl: (sender as any).avatar_url ?? null },
      createdAt: giftSend.created_at ?? new Date().toISOString(),
    }
  }

  private async findReplay(
    key: string | null,
    senderUserId: number,
    postId: number,
    giftId: number,
  ): Promise<{ giftSendId: string; coinAmount: number; alreadyExisted: true } | null> {
    if (!key) return null
    const existing = await this.giftSendRepo.findOne({ where: { idempotency_key: key } as any })
    if (!existing) return null
    if (
      Number(existing.sender_id) !== senderUserId ||
      Number(existing.post_id) !== postId ||
      Number(existing.gift_id) !== giftId
    ) {
      throw new ConflictException('Idempotency key was already used for a different gift send')
    }
    return { giftSendId: existing.public_id, coinAmount: Number(existing.coin_amount), alreadyExisted: true }
  }
}
