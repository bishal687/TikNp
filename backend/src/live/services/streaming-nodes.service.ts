import { Injectable, Inject, Optional, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, In } from 'typeorm'
import Redis from 'ioredis'
import { LiveStreamNode } from '../entities/live-stream-node.entity'
import { RegisterNodeDto, NodeHeartbeatDto } from '../dto/live-requests.dto'
import { LiveStreamNodeStatus } from '../enums/live.enums'
import { LIVE_REDIS } from '../live-redis.module'

@Injectable()
export class StreamingNodesService {
  private readonly logger = new Logger(StreamingNodesService.name)

  constructor(
    @InjectRepository(LiveStreamNode) private readonly nodes: Repository<LiveStreamNode>,
    @Optional() @Inject(LIVE_REDIS) private readonly redis: Redis | null,
  ) {}

  async register(dto: RegisterNodeDto) {
    const node = this.nodes.create({
      name: dto.name,
      region: dto.region ?? null,
      provider: dto.provider ?? null,
      role: dto.role ?? 'mixed',
      base_url_internal: dto.baseUrlInternal ?? null,
      public_urls: dto.publicUrls ?? null,
      capabilities: dto.capabilities ?? null,
      capacity: dto.capacity ?? null,
      version: dto.version ?? null,
      status: LiveStreamNodeStatus.HEALTHY,
      last_heartbeat_at: new Date(),
    } as any)
    const saved: any = await this.nodes.save(node as any)
    const entity = Array.isArray(saved) ? saved[0] : saved
    await this.cacheNode(entity).catch(() => {})
    return this.toPublic(entity)
  }

  async heartbeat(publicId: string, dto: NodeHeartbeatDto) {
    const node = await this.nodes.findOne({ where: { public_id: publicId } as any })
    if (!node) return null
    if (dto.status) node.status = dto.status.toUpperCase()
    if (dto.capacity) node.capacity = dto.capacity as any
    node.last_heartbeat_at = new Date()
    await this.nodes.save(node)
    await this.cacheNode(node).catch(() => {})
    return this.toPublic(node)
  }

  async list(status?: string) {
    const where: any = {}
    if (status) where.status = status.toUpperCase()
    const items = await this.nodes.find({ where, order: { updated_at: 'DESC' } as any })
    return items.map(n => this.toPublic(n))
  }

  async findAvailable(region?: string) {
    const q: any = { status: In([LiveStreamNodeStatus.HEALTHY]) }
    if (region) q.region = region
    let candidates = await this.nodes.find({ where: q, order: { last_heartbeat_at: 'DESC' } as any })
    if (!candidates.length) {
      candidates = await this.nodes.find({ where: { status: In([LiveStreamNodeStatus.HEALTHY]) } as any, order: { last_heartbeat_at: 'DESC' } as any })
    }
    return candidates
  }

  async markStatus(publicId: string, status: string, reason?: string) {
    const node = await this.nodes.findOne({ where: { public_id: publicId } as any })
    if (!node) return null
    node.status = status.toUpperCase()
    await this.nodes.save(node)
    await this.cacheNode(node).catch(() => {})
    return this.toPublic(node)
  }

  private async cacheNode(node: LiveStreamNode) {
    if (!this.redis) return
    await this.redis.set(`live:node:${node.public_id}:heartbeat`, JSON.stringify({ status: node.status, at: new Date().toISOString() }), 'EX', 120)
  }

  toPublic(node: LiveStreamNode) {
    return {
      id: node.public_id,
      name: node.name,
      region: node.region,
      provider: (node as any).provider ?? null,
      role: node.role,
      status: node.status,
      capacity: node.capacity,
      capabilities: node.capabilities,
      publicUrls: node.public_urls,
      lastHeartbeatAt: node.last_heartbeat_at,
      version: node.version,
      createdAt: node.created_at,
      updatedAt: node.updated_at,
    }
  }
}
