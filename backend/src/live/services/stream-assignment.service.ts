import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { LiveStreamAssignment } from '../entities/live-stream-assignment.entity'
import { LiveStreamNode } from '../entities/live-stream-node.entity'
import { LiveSession } from '../entities/live-session.entity'
import { LiveAssignmentRole, LiveAssignmentStatus, LiveStreamNodeStatus } from '../enums/live.enums'
import { StreamingNodesService } from './streaming-nodes.service'

@Injectable()
export class StreamAssignmentService {
  constructor(
    @InjectRepository(LiveStreamAssignment) private readonly assignments: Repository<LiveStreamAssignment>,
    private readonly nodes: StreamingNodesService,
  ) {}

  async assignIngestNode(session: LiveSession, region?: string) {
    const existing = await this.assignments.findOne({ where: { session_id: session.id, role: LiveAssignmentRole.INGEST_ORIGIN, status: LiveAssignmentStatus.ACTIVE } as any, relations: { node: true } as any })
    if (existing?.node) return { assignment: existing, node: existing.node }

    const candidates = await this.nodes.findAvailable(region)
    const eligible = candidates.filter(n => ![LiveStreamNodeStatus.DRAINING, LiveStreamNodeStatus.OFFLINE, LiveStreamNodeStatus.FAILED, 'DRAINING', 'OFFLINE', 'FAILED'].includes(n.status as any))
    const chosen = eligible[0] || candidates[0]
    if (!chosen) return { assignment: null, node: null }

    const assignment = this.assignments.create({
      session_id: session.id,
      node_id: chosen.id,
      role: LiveAssignmentRole.INGEST_ORIGIN,
      status: LiveAssignmentStatus.ACTIVE,
      assigned_at: new Date(),
    } as any)
    const saved: any = await this.assignments.save(assignment as any)
    const entity = Array.isArray(saved) ? saved[0] : saved
    ;(entity as any).node = chosen
    return { assignment: entity, node: chosen }
  }

  async releaseSessionAssignments(sessionId: string) {
    await this.assignments.update({ session_id: sessionId, status: LiveAssignmentStatus.ACTIVE } as any, { status: LiveAssignmentStatus.RELEASED, released_at: new Date() } as any)
  }
}
