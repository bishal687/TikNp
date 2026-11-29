'use strict';

const assert = require('assert');

// Mock repositories
class MockRepository {
  constructor(data = []) {
    this.data = data;
    this._find = null;
    this._findOne = null;
    this._save = null;
    this._remove = null;
  }

  find(options) {
    if (this._find) return this._find(options);
    return Promise.resolve(this.data || []);
  }

  findOne(options) {
    if (this._findOne) return this._findOne(options);
    return Promise.resolve(null);
  }

  save(entity) {
    if (this._save) return this._save(entity);
    return Promise.resolve(entity);
  }

  remove(entity) {
    if (this._remove) return this._remove(entity);
    return Promise.resolve(entity);
  }

  create(dto) {
    return { ...dto, id: 1, created_at: new Date() };
  }
}

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.log(`  FAIL: ${name} - ${err.message}`);
    failed++;
  }
}

// Helper: create a mock query builder that supports all QB methods
function makeMockQb(extra = {}) {
  const mockQb = {
    select: () => mockQb,
    addSelect: () => mockQb,
    from: () => mockQb,
    innerJoin: () => mockQb,
    andWhere: () => mockQb,
    orderBy: () => mockQb,
    addOrderBy: () => mockQb,
    take: () => mockQb,
    getRawMany: async () => [],
    ...extra,
  };
  return mockQb;
}

async function runTests() {
  console.log('\n=== TikNP Following Feed Unit Tests ===\n');

  // Import compiled modules
  const { PostsService } = require('../../dist/posts/services/posts.service');
  const { FollowsService } = require('../../dist/follows/services/follows.service');
  const { FollowStatus } = require('../../dist/common/dto/enums.dto');

  const mockUser = (id, publicId, username, isPrivate = false, accountStatus = 'active') => ({
    id,
    public_id: publicId,
    username,
    full_name: `User ${username}`,
    email: null,
    phone_number: null,
    password: 'hashed',
    date_of_birth: null,
    account_status: accountStatus,
    is_verified: false,
    is_private: isPrivate,
    email_verified_at: null,
    phone_verified_at: null,
    last_login_at: null,
    avatar_storage_key: null,
    created_at: new Date(),
    updated_at: new Date(),
    deleted_at: null,
  });

  const mockPost = (id, publicId, userId, caption = null, status = 'published', visibility = 'public', publishedAt = new Date()) => ({
    id,
    public_id: publicId,
    user_id: userId,
    caption,
    visibility,
    status,
    comments_enabled: true,
    likes_count: 0,
    comments_count: 0,
    views_count: 0,
    published_at: publishedAt,
    created_at: new Date(),
    updated_at: new Date(),
    deleted_at: null,
  });

  // ============ PostsService.getFollowingFeed Tests ============
  console.log('PostsService.getFollowingFeed:');

  // Test 1: Returns posts from followed users only
  await test('returns posts from followed users only', async () => {
    const viewerId = 1;
    const followedUser = mockUser(2, 'followed-uuid', 'followeduser', false);
    const unfollowedUser = mockUser(3, 'unfollowed-uuid', 'unfolloweduser', false);

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    const likeRepo = new MockRepository();
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    const mentionRepo = new MockRepository();
    const userRepo = new MockRepository([followedUser, unfollowedUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [
      { follower_id: viewerId, following_id: 2, status: 'accepted' },
    ];
    blockRepo._find = async () => [];
    const saveRepo = new MockRepository();
    const shareRepo = new MockRepository();
    const postViewRepo = new MockRepository();
    const reportRepo = new MockRepository();

    const mockQb = makeMockQb({ getRawMany: async () => [] });
    const dataSource = { createQueryBuilder: () => mockQb, query: async () => [] };

    const service = new PostsService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo,
      saveRepo, shareRepo, postViewRepo, reportRepo,
      userRepo, followRepo, blockRepo,
      dataSource,
    );

    const result = await service.getFollowingFeed(viewerId);
    assert.deepStrictEqual(result.items, []);
    assert.deepStrictEqual(result.pagination, { nextCursor: null, hasMore: false });
  });

  // Test 2: Excludes draft posts
  await test('excludes draft posts', async () => {
    const viewerId = 1;
    const followedUser = mockUser(2, 'followed-uuid', 'followeduser', false);

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    const likeRepo = new MockRepository();
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    const mentionRepo = new MockRepository();
    const userRepo = new MockRepository([followedUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];
    const saveRepo = new MockRepository();
    const shareRepo = new MockRepository();
    const postViewRepo = new MockRepository();
    const reportRepo = new MockRepository();

    const whereCalls = [];
    const mockQb = makeMockQb({
      andWhere: (cond, params = {}) => { whereCalls.push({ cond, params }); return mockQb; },
      getRawMany: async () => [],
    });
    const dataSource = { createQueryBuilder: () => mockQb, query: async () => [] };

    const service = new PostsService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo,
      saveRepo, shareRepo, postViewRepo, reportRepo,
      userRepo, followRepo, blockRepo,
      dataSource,
    );

    await service.getFollowingFeed(viewerId);

    const statusCall = whereCalls.find(c => c.cond.includes('post.status'));
    assert.ok(statusCall, 'Should filter by post.status');
    assert.strictEqual(statusCall.params.post_visibility_status, 'published', 'Should only include published posts');
  });

  // Test 3: Excludes deleted posts
  await test('excludes deleted posts', async () => {
    const viewerId = 1;
    const followedUser = mockUser(2, 'followed-uuid', 'followeduser', false);

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    const likeRepo = new MockRepository();
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    const mentionRepo = new MockRepository();
    const userRepo = new MockRepository([followedUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];
    const saveRepo = new MockRepository();
    const shareRepo = new MockRepository();
    const postViewRepo = new MockRepository();
    const reportRepo = new MockRepository();

    const whereCalls = [];
    const mockQb = makeMockQb({
      andWhere: (cond, params = {}) => { whereCalls.push({ cond, params }); return mockQb; },
      getRawMany: async () => [],
    });
    const dataSource = { createQueryBuilder: () => mockQb, query: async () => [] };

    const service = new PostsService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo,
      saveRepo, shareRepo, postViewRepo, reportRepo,
      userRepo, followRepo, blockRepo,
      dataSource,
    );

    await service.getFollowingFeed(viewerId);

    const deletedCall = whereCalls.find(c => c.cond.includes('deleted_at'));
    assert.ok(deletedCall, 'Should filter out deleted posts');
  });

  // Test 4: Excludes blocked users
  await test('excludes blocked users in both directions', async () => {
    const viewerId = 1;
    const blockedUser = mockUser(2, 'blocked-uuid', 'blockeduser', false);

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    const likeRepo = new MockRepository();
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    const mentionRepo = new MockRepository();
    const userRepo = new MockRepository([blockedUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [{ blocker_id: viewerId, blocked_id: 2 }];
    const saveRepo = new MockRepository();
    const shareRepo = new MockRepository();
    const postViewRepo = new MockRepository();
    const reportRepo = new MockRepository();

    const whereCalls = [];
    const mockQb = makeMockQb({
      andWhere: (cond, params = {}) => { whereCalls.push({ cond, params }); return mockQb; },
      getRawMany: async () => [],
    });
    const dataSource = { createQueryBuilder: () => mockQb, query: async () => [] };

    const service = new PostsService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo,
      saveRepo, shareRepo, postViewRepo, reportRepo,
      userRepo, followRepo, blockRepo,
      dataSource,
    );

    await service.getFollowingFeed(viewerId);

    const blockCalls = whereCalls.filter(c => c.cond.includes('NOT EXISTS') && c.cond.includes('FROM blocks'));
    assert.strictEqual(blockCalls.length, 2, 'Should exclude blocked users in both directions');
    assert.strictEqual(blockCalls.filter(c => c.params.post_visibility_viewer === viewerId).length, 1);
  });

  // Test 5: Excludes suspended accounts
  await test('excludes suspended/deactivated accounts', async () => {
    const viewerId = 1;
    const suspendedUser = mockUser(2, 'suspended-uuid', 'suspendeduser', false, 'suspended');

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    const likeRepo = new MockRepository();
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    const mentionRepo = new MockRepository();
    const userRepo = new MockRepository([suspendedUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];
    const saveRepo = new MockRepository();
    const shareRepo = new MockRepository();
    const postViewRepo = new MockRepository();
    const reportRepo = new MockRepository();

    const whereCalls = [];
    const mockQb = makeMockQb({
      andWhere: (cond, params = {}) => { whereCalls.push({ cond, params }); return mockQb; },
      getRawMany: async () => [],
    });
    const dataSource = { createQueryBuilder: () => mockQb, query: async () => [] };

    const service = new PostsService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo,
      saveRepo, shareRepo, postViewRepo, reportRepo,
      userRepo, followRepo, blockRepo,
      dataSource,
    );

    await service.getFollowingFeed(viewerId);

    const statusCall = whereCalls.find(c => c.cond.includes('account_status'));
    assert.ok(statusCall, 'Should filter by account_status');
    assert.strictEqual(statusCall.params.post_visibility_account, 'active', 'Should only include active accounts');
  });

  // Test 6: Returns posts with likes, hashtags, and mentions
  await test('returns posts with likes, hashtags, and mentions', async () => {
    const viewerId = 1;
    const followedUser = mockUser(2, 'followed-uuid', 'followeduser', false);
    const postId = 100;

    const now = new Date('2026-10-31T10:00:00Z');    const rawRow = {
      id: postId,
      publicId: 'post-uuid-100',
      caption: 'Hello #nepal @friend',
      visibility: 'public',
      publishedAt: now,
      creatorPublicId: 'user-uuid-2',
      creatorUsername: 'followeduser',
      creatorFullName: 'User followeduser',
      creatorAvatarKey: null,
      creatorIsVerified: false,
      creatorAccountStatus: 'active',
      likesCount: 10,
      commentsCount: 5,
      viewsCount: 100,
    };

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    mediaRepo._find = async () => [{ post_id: postId, public_id: 'm-video', media_type: 'video', processing_status: 'completed', storage_key: 'video.mp4', display_order: 0 }];
    const likeRepo = new MockRepository();
    likeRepo._find = async () => [{ user_id: viewerId, post_id: postId }];
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    postHashtagRepo._find = async () => [{ post_id: postId, hashtag_id: 1 }];
    hashtagRepo._find = async () => [{ id: 1, name: 'nepal', usage_count: 1 }];
    const mentionRepo = new MockRepository();
    mentionRepo._find = async () => [{ post_id: postId, mentioned_user_id: 3 }];
    const userRepo = new MockRepository([followedUser, mockUser(3, 'friend-uuid', 'friend', false)]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];
    const saveRepo = new MockRepository();
    const shareRepo = new MockRepository();
    const postViewRepo = new MockRepository();
    const reportRepo = new MockRepository();

    const mockQb = makeMockQb({ getRawMany: async () => [rawRow] });
    const dataSource = { createQueryBuilder: () => mockQb, query: async () => [] };

    const service = new PostsService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo,
      saveRepo, shareRepo, postViewRepo, reportRepo,
      userRepo, followRepo, blockRepo,
      dataSource,
    );

    const result = await service.getFollowingFeed(viewerId);

    assert.strictEqual(result.items.length, 1);
    assert.strictEqual(result.items[0].id, 'post-uuid-100');
    assert.strictEqual(result.items[0].caption, 'Hello #nepal @friend');
    assert.strictEqual(result.items[0].likesCount, 10);
    assert.strictEqual(result.items[0].isLiked, true, 'Should mark post as liked by viewer');
    assert.deepStrictEqual(result.items[0].hashtags, ['nepal'], 'Should include hashtags');
    assert.strictEqual(result.items[0].mentions.length, 1, 'Should include mentions');
    assert.strictEqual(result.items[0].mentions[0].username, 'friend');
    assert.strictEqual(result.items[0].creator.username, 'followeduser');
    assert.strictEqual(result.items[0].sharesCount, 0, 'Should default sharesCount to 0');
    assert.strictEqual(result.items[0].savesCount, 0, 'Should default savesCount to 0');
  });

  // Test 6b: returns sharesCount per post
  await test('returns sharesCount per post', async () => {
    const viewerId = 1;
    const followedUser = mockUser(2, 'followed-uuid', 'followeduser', false);
    const postId = 200;

    const rawRow = {
      id: postId,
      publicId: 'post-uuid-200',
      caption: 'Has shares',
      visibility: 'public',
      publishedAt: new Date(),
      creatorPublicId: 'user-uuid-2',
      creatorUsername: 'followeduser',
      creatorFullName: 'User followeduser',
      creatorAvatarKey: null,
      creatorIsVerified: false,
      creatorAccountStatus: 'active',
      likesCount: 0,
      commentsCount: 0,
      viewsCount: 0,
    };

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    mediaRepo._find = async () => [{ post_id: postId, public_id: 'm-video', media_type: 'video', processing_status: 'completed', storage_key: 'video.mp4', display_order: 0 }];
    const likeRepo = new MockRepository();
    likeRepo._find = async () => [];
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    postHashtagRepo._find = async () => [];
    const mentionRepo = new MockRepository();
    mentionRepo._find = async () => [];
    const userRepo = new MockRepository([followedUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];

    // 3 shares on this post
    const shareRepo = new MockRepository();
    shareRepo._find = async () => [
      { post_id: postId, user_id: 3 },
      { post_id: postId, user_id: 4 },
      { post_id: postId, user_id: 5 },
    ];
    const saveRepo = new MockRepository();
    saveRepo._find = async () => [];
    const postViewRepo = new MockRepository();
    const reportRepo = new MockRepository();

    const mockQb = makeMockQb({ getRawMany: async () => [rawRow] });
    const dataSource = { createQueryBuilder: () => mockQb, query: async () => [] };

    const service = new PostsService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo,
      saveRepo, shareRepo, postViewRepo, reportRepo,
      userRepo, followRepo, blockRepo,
      dataSource,
    );

    const result = await service.getFollowingFeed(viewerId);

    assert.strictEqual(result.items.length, 1);
    assert.strictEqual(result.items[0].sharesCount, 3, 'Should return batched share count');
    assert.strictEqual(result.items[0].savesCount, 0, 'Should default savesCount to 0');
  });

  // Test 6c: returns isSaved for viewer
  await test('returns isSaved for viewer', async () => {
    const viewerId = 1;
    const followedUser = mockUser(2, 'followed-uuid', 'followeduser', false);
    const postId = 300;

    const rawRow = {
      id: postId,
      publicId: 'post-uuid-300',
      caption: 'Saved post',
      visibility: 'public',
      publishedAt: new Date(),
      creatorPublicId: 'user-uuid-2',
      creatorUsername: 'followeduser',
      creatorFullName: 'User followeduser',
      creatorAvatarKey: null,
      creatorIsVerified: false,
      creatorAccountStatus: 'active',
      likesCount: 0,
      commentsCount: 0,
      viewsCount: 0,
    };

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    mediaRepo._find = async () => [{ post_id: postId, public_id: 'm-video', media_type: 'video', processing_status: 'completed', storage_key: 'video.mp4', display_order: 0 }];
    const likeRepo = new MockRepository();
    likeRepo._find = async () => [];
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    postHashtagRepo._find = async () => [];
    const mentionRepo = new MockRepository();
    mentionRepo._find = async () => [];
    const userRepo = new MockRepository([followedUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];

    const shareRepo = new MockRepository();
    shareRepo._find = async () => [];
    // Viewer has saved this post
    const saveRepo = new MockRepository();
    saveRepo._find = async () => [{ user_id: viewerId, post_id: postId }];
    const postViewRepo = new MockRepository();
    const reportRepo = new MockRepository();

    const mockQb = makeMockQb({ getRawMany: async () => [rawRow] });
    const dataSource = { createQueryBuilder: () => mockQb, query: async () => [] };

    const service = new PostsService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo,
      saveRepo, shareRepo, postViewRepo, reportRepo,
      userRepo, followRepo, blockRepo,
      dataSource,
    );

    const result = await service.getFollowingFeed(viewerId);

    assert.strictEqual(result.items.length, 1);
    assert.strictEqual(result.items[0].isSaved, true, 'Should mark post as saved by viewer');
    assert.strictEqual(result.items[0].savesCount, 1, 'Should return batched save count');
  });

  // Test 6d: excludes media that is not finished processing
  await test('excludes media that is not completed processing', async () => {
    const viewerId = 1;
    const followedUser = mockUser(2, 'followed-uuid', 'followeduser', false);
    const postId = 400;

    const rawRow = {
      id: postId,
      publicId: 'post-uuid-400',
      caption: 'Media pending',
      visibility: 'public',
      publishedAt: new Date(),
      creatorPublicId: 'user-uuid-2',
      creatorUsername: 'followeduser',
      creatorFullName: 'User followeduser',
      creatorAvatarKey: null,
      creatorIsVerified: false,
      creatorAccountStatus: 'active',
      likesCount: 0,
      commentsCount: 0,
      viewsCount: 0,
    };

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    mediaRepo._find = async (opts) => {
      const all = [
        { post_id: postId, public_id: 'm-completed', media_type: 'video', processing_status: 'completed' },
        { post_id: postId, public_id: 'm-pending', media_type: 'video', processing_status: 'pending' },
        { post_id: postId, public_id: 'm-failed', media_type: 'video', processing_status: 'failed' },
      ];
      if (opts?.where?.processing_status) {
        return all.filter((m) => m.processing_status === opts.where.processing_status);
      }
      return all;
    };
    const likeRepo = new MockRepository();
    likeRepo._find = async () => [];
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    postHashtagRepo._find = async () => [];
    const mentionRepo = new MockRepository();
    mentionRepo._find = async () => [];
    const userRepo = new MockRepository([followedUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];

    const saveRepo = new MockRepository();
    saveRepo._find = async () => [];
    const shareRepo = new MockRepository();
    shareRepo._find = async () => [];
    const postViewRepo = new MockRepository();
    const reportRepo = new MockRepository();

    const mockQb = makeMockQb({ getRawMany: async () => [rawRow] });
    const dataSource = { createQueryBuilder: () => mockQb, query: async () => [] };

    const service = new PostsService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo,
      saveRepo, shareRepo, postViewRepo, reportRepo,
      userRepo, followRepo, blockRepo,
      dataSource,
    );

    const result = await service.getFollowingFeed(viewerId);

    assert.strictEqual(result.items.length, 1);
    assert.strictEqual(result.items[0].media.length, 1, 'Should only include completed media');
    assert.strictEqual(result.items[0].media[0].id, 'm-completed');
  });

  // Test 7: Cursor pagination works
  await test('supports cursor-based pagination', async () => {
    const viewerId = 1;
    const followedUser = mockUser(2, 'followed-uuid', 'followeduser', false);
    const rows = [100, 200].map(id => ({
      id,
      publicId: `post-uuid-${id}`,
      caption: `Post ${id}`,
      visibility: 'public',
      publishedAt: new Date(),
      creatorPublicId: 'user-uuid-2',
      creatorUsername: 'followeduser',
      creatorFullName: 'User followeduser',
      creatorAvatarKey: null,
      creatorIsVerified: false,
      creatorAccountStatus: 'active',
      likesCount: 0,
      commentsCount: 0,
      viewsCount: 0,
    }));

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    mediaRepo._find = async () => rows.map(row => ({ post_id: row.id, public_id: `m-${row.id}`, media_type: 'video', processing_status: 'completed', storage_key: 'video.mp4', display_order: 0 }));
    const likeRepo = new MockRepository();
    likeRepo._find = async () => [];
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    postHashtagRepo._find = async () => [];
    const mentionRepo = new MockRepository();
    mentionRepo._find = async () => [];
    const userRepo = new MockRepository([followedUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];
    const saveRepo = new MockRepository();
    const shareRepo = new MockRepository();
    const postViewRepo = new MockRepository();
    const reportRepo = new MockRepository();

    let pageIdsArg = null;
    const mockQb = makeMockQb({
      andWhere: (cond, params) => { if (cond && cond.includes('pageIds')) pageIdsArg = params; return mockQb; },
      getRawMany: async () => rows,
    });
    const dataSource = { createQueryBuilder: () => mockQb, query: async () => [] };

    const service = new PostsService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo,
      saveRepo, shareRepo, postViewRepo, reportRepo,
      userRepo, followRepo, blockRepo,
      dataSource,
    );
    service.redisClient = { get: async key => key.endsWith(':snapshot-one') ? JSON.stringify([100, 200]) : null };

    const cursor = Buffer.from(JSON.stringify({ s: 'snapshot-one', p: 1 })).toString('base64');
    const result = await service.getFollowingFeed(viewerId, cursor, 20);

    assert.deepStrictEqual(pageIdsArg.pageIds, [200], 'Should page through the stored snapshot');
    assert.strictEqual(result.items.length, 1);
    assert.strictEqual(result.items[0].id, 'post-uuid-200');
    assert.strictEqual(result.pagination.hasMore, false);
  });

  // Test 8: Default limit is 20, max is 50
  await test('applies default limit of 20 and max of 50', async () => {
    const viewerId = 1;
    const followedUser = mockUser(2, 'followed-uuid', 'followeduser', false);
    const rows = Array.from({ length: 51 }, (_, index) => {
      const id = index + 1;
      return {
        id,
        publicId: `post-uuid-${id}`,
        caption: `Post ${id}`,
        visibility: 'public',
        publishedAt: new Date(),
        creatorPublicId: 'user-uuid-2',
        creatorUsername: 'followeduser',
        creatorFullName: 'User followeduser',
        creatorAvatarKey: null,
        creatorIsVerified: false,
        creatorAccountStatus: 'active',
        likesCount: 0,
        commentsCount: 0,
        viewsCount: 0,
      };
    });

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    mediaRepo._find = async () => rows.map(row => ({ post_id: row.id, public_id: `m-${row.id}`, media_type: 'video', processing_status: 'completed', storage_key: 'video.mp4', display_order: 0 }));
    const likeRepo = new MockRepository();
    likeRepo._find = async () => [];
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    postHashtagRepo._find = async () => [];
    const mentionRepo = new MockRepository();
    mentionRepo._find = async () => [];
    const userRepo = new MockRepository([followedUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];
    const saveRepo = new MockRepository();
    const shareRepo = new MockRepository();
    const postViewRepo = new MockRepository();
    const reportRepo = new MockRepository();

    const mockQb = makeMockQb({ getRawMany: async () => rows });
    const dataSource = { createQueryBuilder: () => mockQb, query: async () => [] };

    const service = new PostsService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo,
      saveRepo, shareRepo, postViewRepo, reportRepo,
      userRepo, followRepo, blockRepo,
      dataSource,
    );
    service.redisClient = {
      get: async key => key.endsWith(':default-page') ? JSON.stringify(rows.slice(0, 21).map(row => row.id)) : JSON.stringify(rows.map(row => row.id)),
    };

    const defaultPage = await service.getFollowingFeed(viewerId, Buffer.from(JSON.stringify({ s: 'default-page', p: 0 })).toString('base64'));
    assert.strictEqual(defaultPage.items.length, 20, 'Default page size is 20');
    assert.strictEqual(defaultPage.pagination.hasMore, true);
    assert.ok(defaultPage.pagination.nextCursor, 'Should return a snapshot cursor when more posts exist');

    const maxPage = await service.getFollowingFeed(viewerId, Buffer.from(JSON.stringify({ s: 'large-page', p: 0 })).toString('base64'), 100);
    assert.strictEqual(maxPage.items.length, 50, 'Maximum page size is 50');
    assert.strictEqual(maxPage.pagination.hasMore, true);
  });

  // Test 9: No duplicate posts via stable ordering
  await test('prevents duplicate posts via stable ordering', async () => {
    const viewerId = 1;
    const followedUser = mockUser(2, 'followed-uuid', 'followeduser', false);

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    mediaRepo._find = async () => [];
    const likeRepo = new MockRepository();
    likeRepo._find = async () => [];
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    postHashtagRepo._find = async () => [];
    const mentionRepo = new MockRepository();
    mentionRepo._find = async () => [];
    const userRepo = new MockRepository([followedUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];
    const saveRepo = new MockRepository();
    const shareRepo = new MockRepository();
    const postViewRepo = new MockRepository();
    const reportRepo = new MockRepository();

    const orderCalls = [];
    const mockQb = makeMockQb({
      orderBy: (field, dir) => { orderCalls.push({ field, dir }); return mockQb; },
      addOrderBy: (field, dir) => { orderCalls.push({ field, dir }); return mockQb; },
      getRawMany: async () => [],
    });
    const dataSource = { createQueryBuilder: () => mockQb, query: async () => [] };

    const service = new PostsService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo,
      saveRepo, shareRepo, postViewRepo, reportRepo,
      userRepo, followRepo, blockRepo,
      dataSource,
    );

    await service.getFollowingFeed(viewerId);

    const publishedOrder = orderCalls.find(c => c.field === 'post.published_at');
    const idOrder = orderCalls.find(c => c.field === 'post.id');
    assert.ok(publishedOrder, 'Should order by published_at DESC');
    assert.ok(idOrder, 'Should order by id DESC for stable ordering');
  });

  // ============ FollowStatus Tests ============
  console.log('\nFollowStatus:');

  await test('follow status returns accepted for followed user', async () => {
    const viewerId = 1;
    const targetUser = mockUser(2, 'target-uuid', 'targetuser', false);

    const followRepo = new MockRepository();
    followRepo._findOne = async () => ({ follower_id: viewerId, following_id: 2, status: 'accepted' });
    const userRepo = new MockRepository([targetUser]);
    userRepo._findOne = async () => targetUser;
    const blockRepo = new MockRepository();
    blockRepo._findOne = async () => null;
    const dataSource = { transaction: async (cb) => cb({}), getRepository: () => ({ findOne: async () => null }) };

    const service = new FollowsService(followRepo, userRepo, blockRepo, dataSource);
    const result = await service.getFollowStatus(viewerId, 'target-uuid');

    assert.strictEqual(result.isFollowing, true);
    assert.strictEqual(result.status, 'accepted');
    assert.strictEqual(result.isPrivate, false);
    assert.strictEqual(result.isBlocked, false);
  });

  await test('follow status returns null for non-followed user', async () => {
    const viewerId = 1;
    const targetUser = mockUser(2, 'target-uuid', 'targetuser', false);

    const followRepo = new MockRepository();
    followRepo._findOne = async () => null;
    const userRepo = new MockRepository([targetUser]);
    userRepo._findOne = async () => targetUser;
    const blockRepo = new MockRepository();
    blockRepo._findOne = async () => null;
    const dataSource = { transaction: async (cb) => cb({}), getRepository: () => ({ findOne: async () => null }) };

    const service = new FollowsService(followRepo, userRepo, blockRepo, dataSource);
    const result = await service.getFollowStatus(viewerId, 'target-uuid');

    assert.strictEqual(result.isFollowing, false);
    assert.strictEqual(result.status, null);
  });

  // ============ HashtagService Tests ============
  console.log('HashtagService:');

  await test('normalize valid hashtag', async () => {
    const { HashtagService } = require('../../dist/hashtags/services/hashtag.service');
    const service = new HashtagService({}, {}, {}, {}, {}, {}, {}, {}, {});
    const result = service.normalizeHashtag('#Nepal');
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.normalized, 'nepal');
    assert.strictEqual(result.error, null);
  });

  await test('normalize hashtag without hash', async () => {
    const { HashtagService } = require('../../dist/hashtags/services/hashtag.service');
    const service = new HashtagService({}, {}, {}, {}, {}, {}, {}, {}, {});
    const result = service.normalizeHashtag('Nepal');
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.normalized, 'nepal');
  });

  await test('reject invalid hashtag with spaces', async () => {
    const { HashtagService } = require('../../dist/hashtags/services/hashtag.service');
    const service = new HashtagService({}, {}, {}, {}, {}, {}, {}, {}, {});
    const result = service.normalizeHashtag('#nepal travel');
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.error, 'Hashtag can only contain letters, numbers, and underscores');
  });

  await test('reject empty hashtag', async () => {
    const { HashtagService } = require('../../dist/hashtags/services/hashtag.service');
    const service = new HashtagService({}, {}, {}, {}, {}, {}, {}, {}, {});
    const result = service.normalizeHashtag('#');
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.error, 'Hashtag cannot be empty');
  });

  await test('reject hashtag too short', async () => {
    const { HashtagService } = require('../../dist/hashtags/services/hashtag.service');
    const service = new HashtagService({}, {}, {}, {}, {}, {}, {}, {}, {});
    const result = service.normalizeHashtag('#a');
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.error, 'Hashtag must be at least 2 characters');
  });

  await test('compute trending score with time decay', async () => {
    const { HashtagService } = require('../../dist/hashtags/services/hashtag.service');
    const service = new HashtagService({}, {}, {}, {}, {}, {}, {}, {}, {});
    const now = new Date();
    const oldDate = new Date(now.getTime() - 48 * 60 * 60 * 1000); // 48 hours ago
    const score = service.computeHashtagTrendingScore(200, oldDate);
    // Score = 200 * 2^(-48/24) = 200 * 0.25 = 50
    assert.strictEqual(score, 50);
  });

  await test('compute post trending score', async () => {
    const { HashtagService } = require('../../dist/hashtags/services/hashtag.service');
    const service = new HashtagService({}, {}, {}, {}, {}, {}, {}, {}, {});
    const score = service.computePostTrendingScore(100, 10, 5, null);
    // Score = 100*1.0 + 10*5.0 + 5*10.0 = 200
    assert.strictEqual(score, 200);
  });

  // ============ Summary ============
  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
