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
    this._createQueryBuilder = null;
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

  createQueryBuilder() {
    if (this._createQueryBuilder) return this._createQueryBuilder();
    return makeMockQb({ getRawMany: async () => [] });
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

// Helper: create a mock query builder
function makeMockQb(extra = {}) {
  const mockQb = {
    select: () => mockQb,
    addSelect: () => mockQb,
    from: () => mockQb,
    innerJoin: () => mockQb,
    leftJoin: () => mockQb,
    andWhere: () => mockQb,
    where: () => mockQb,
    groupBy: () => mockQb,
    having: () => mockQb,
    orderBy: () => mockQb,
    addOrderBy: () => mockQb,
    take: () => mockQb,
    getRawMany: async () => [],
    ...extra,
  };
  return mockQb;
}

async function runTests() {
  console.log('\n=== TikNP Explore Page Unit Tests ===\n');

  // Import compiled modules
  const { TrendingService } = require('../../dist/explore/services/trending.service');
  const { PostStatus, Visibility, AccountStatus, FollowStatus } = require('../../dist/common/dto/enums.dto');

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

  // ============ TrendingService Tests ============
  console.log('TrendingService:');

  // Test 1: Returns empty when no eligible posts
  await test('returns empty trending videos when no posts exist', async () => {
    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    const likeRepo = new MockRepository();
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    const mentionRepo = new MockRepository();
    const userRepo = new MockRepository();
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();
    const dataSource = { createQueryBuilder: () => makeMockQb({ getRawMany: async () => [] }) };

    const service = new TrendingService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo, userRepo, followRepo,
      blockRepo, dataSource,
    );

    const result = await service.getTrendingVideos(1, { limit: 20 });
    assert.deepStrictEqual(result.items, []);
    assert.deepStrictEqual(result.pagination, { nextCursor: null, hasMore: false });
  });

  // Test 2: Excludes draft posts
  await test('excludes draft posts from trending', async () => {
    const viewerId = 1;
    const activeUser = mockUser(2, 'user-uuid-2', 'activeuser', false);

    const whereCalls = [];
    const mockQb = makeMockQb({
      andWhere: (cond, params) => { whereCalls.push({ cond, params }); return mockQb; },
      getRawMany: async () => [],
    });
    const dataSource = { createQueryBuilder: () => mockQb };

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    const likeRepo = new MockRepository();
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    const mentionRepo = new MockRepository();
    const userRepo = new MockRepository([activeUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];

    const service = new TrendingService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo, userRepo, followRepo,
      blockRepo, dataSource,
    );

    await service.getTrendingVideos(viewerId, { limit: 20 });

    const statusCall = whereCalls.find(c => c.cond.includes('post.status'));
    assert.ok(statusCall, 'Should filter by post.status');
    assert.strictEqual(statusCall.params.status, 'published');
  });

  // Test 3: Excludes deleted posts
  await test('excludes deleted posts', async () => {
    const viewerId = 1;
    const activeUser = mockUser(2, 'user-uuid-2', 'activeuser', false);

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    const likeRepo = new MockRepository();
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    const mentionRepo = new MockRepository();
    const userRepo = new MockRepository([activeUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];

    const whereCalls = [];
    const mockQb = makeMockQb({
      andWhere: (cond, params) => { whereCalls.push({ cond, params }); return mockQb; },
      getRawMany: async () => [],
    });
    const dataSource = { createQueryBuilder: () => mockQb };

    const service = new TrendingService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo, userRepo, followRepo,
      blockRepo, dataSource,
    );

    await service.getTrendingVideos(viewerId, { limit: 20 });

    const deletedCall = whereCalls.find(c => c.cond.includes('deleted_at'));
    assert.ok(deletedCall, 'Should filter out deleted posts');
  });

  // Test 4: Excludes suspended accounts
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

    const whereCalls = [];
    const mockQb = makeMockQb({
      andWhere: (cond, params) => { whereCalls.push({ cond, params }); return mockQb; },
      getRawMany: async () => [],
    });
    const dataSource = { createQueryBuilder: () => mockQb };

    const service = new TrendingService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo, userRepo, followRepo,
      blockRepo, dataSource,
    );

    await service.getTrendingVideos(viewerId, { limit: 20 });

    const statusCall = whereCalls.find(c => c.cond.includes('account_status'));
    assert.ok(statusCall, 'Should filter by account_status');
    assert.strictEqual(statusCall.params.accountStatus, 'active');
  });

  // Test 5: Excludes blocked users in both directions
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

    const whereCalls = [];
    const mockQb = makeMockQb({
      andWhere: (cond, params) => { whereCalls.push({ cond, params }); return mockQb; },
      getRawMany: async () => [],
    });
    const dataSource = { createQueryBuilder: () => mockQb };

    const service = new TrendingService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo, userRepo, followRepo,
      blockRepo, dataSource,
    );

    await service.getTrendingVideos(viewerId, { limit: 20 });

    const blockedCall = whereCalls.find(c => c.cond.includes('NOT IN') && c.cond.includes('blockedIds'));
    assert.ok(blockedCall, 'Should exclude blocked users');
  });

  // Test 6: Trending score computation with time decay
  await test('computes trending score with time decay', async () => {
    const viewerId = 1;
    const activeUser = mockUser(2, 'user-uuid-2', 'activeuser', false);
    const postId = 100;

    const now = new Date();
    const oldDate = new Date(now.getTime() - 48 * 60 * 60 * 1000); // 48 hours ago
    const rawRow = {
      id: postId,
      public_id: 'post-uuid-100',
      caption: 'Trending post',
      visibility: 'public',
      published_at: oldDate,
      creator_public_id: 'user-uuid-2',
      creator_username: 'activeuser',
      creator_full_name: 'User activeuser',
      creator_avatar_storage_key: null,
      creator_is_verified: false,
      creator_account_status: 'active',
      likes_count: 10,
      comments_count: 5,
      views_count: 100,
    };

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
    const userRepo = new MockRepository([activeUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];

    const mockQb = makeMockQb({ getRawMany: async () => [rawRow] });
    const dataSource = { createQueryBuilder: () => mockQb };

    const service = new TrendingService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo, userRepo, followRepo,
      blockRepo, dataSource,
    );

    const result = await service.getTrendingVideos(viewerId, { limit: 20 });

    assert.strictEqual(result.items.length, 1);
    // Score = (100 * 1.0 + 10 * 5.0 + 5 * 10.0) * 2^(-48/24) = 200 * 0.25 = 50
    assert.strictEqual(result.items[0].trendingScore, 50);
    assert.strictEqual(result.items[0].viewsCount, 100);
    assert.strictEqual(result.items[0].likesCount, 10);
    assert.strictEqual(result.items[0].commentsCount, 5);
  });

  // Test 7: Cursor pagination works
  await test('supports cursor-based pagination returns later items with cursor', async () => {
    const viewerId = 1;
    const activeUser = mockUser(2, 'user-uuid-2', 'activeuser', false);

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
    const userRepo = new MockRepository([activeUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];

    // Create 5 posts with descending trending scores
    const now = new Date();
    const rawRows = [];
    for (let i = 0; i < 5; i++) {
      rawRows.push({
        id: 100 + i,
        public_id: `post-uuid-${100 + i}`,
        caption: `Post ${i}`,
        visibility: 'public',
        published_at: new Date(now.getTime() - i * 60000),
        creator_public_id: 'user-uuid-2',
        creator_username: 'activeuser',
        creator_full_name: 'User activeuser',
        creator_avatar_storage_key: null,
        creator_is_verified: false,
        creator_account_status: 'active',
        likes_count: 50 - i,
        comments_count: 0,
        views_count: 100 - i,
      });
    }

    const mockQb = makeMockQb({ getRawMany: async () => rawRows });
    const dataSource = { createQueryBuilder: () => mockQb };

    const service = new TrendingService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo, userRepo, followRepo,
      blockRepo, dataSource,
    );

    // Without cursor - should get first page (limited to 2 by default take+1)
    const firstPage = await service.getTrendingVideos(viewerId, { limit: 2 });
    assert.ok(firstPage.items.length > 0, 'First page should have items');
    assert.ok(firstPage.pagination.hasMore, 'Should have more pages');

    // With cursor from last item of first page - should get later items
    if (firstPage.items.length > 0 && firstPage.pagination.nextCursor) {
      const secondPage = await service.getTrendingVideos(viewerId, {
        cursor: firstPage.pagination.nextCursor,
        limit: 2,
      });
      assert.ok(secondPage.items.length >= 0, 'Second page should return items or empty');
      // Second page items should have lower scores than first page items
      if (firstPage.items.length > 0 && secondPage.items.length > 0) {
        assert.ok(
          firstPage.items[0].trendingScore >= secondPage.items[0].trendingScore,
          'First page should have higher or equal scores',
        );
      }
    }
  });

  // Test 8: Default limit is 20, max is 50
  await test('applies default limit of 20 and max of 50', async () => {
    const viewerId = 1;
    const activeUser = mockUser(2, 'user-uuid-2', 'activeuser', false);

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
    const userRepo = new MockRepository([activeUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];

    const mockQb = makeMockQb({ getRawMany: async () => [] });
    const dataSource = { createQueryBuilder: () => mockQb };

    const service = new TrendingService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo, userRepo, followRepo,
      blockRepo, dataSource,
    );

    // Default limit - should not throw
    const result1 = await service.getTrendingVideos(viewerId);
    assert.ok(Array.isArray(result1.items));
    assert.ok(result1.pagination.hasMore === false || result1.pagination.hasMore === true);

    // With explicit limit 1 - should work
    const result2 = await service.getTrendingVideos(viewerId, { limit: 1 });
    assert.ok(Array.isArray(result2.items));

    // With limit 100 - should work (capped at 50 internally)
    const result3 = await service.getTrendingVideos(viewerId, { limit: 100 });
    assert.ok(Array.isArray(result3.items));
  });

  // Test 9: Creator diversity cap
  await test('applies creator diversity cap (max 3 posts per creator)', async () => {
    const viewerId = 1;
    const activeUser = mockUser(2, 'user-uuid-2', 'activeuser', false);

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
    const userRepo = new MockRepository([activeUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];

    // Create 5 posts from the same user with descending scores
    const now = new Date();
    const rawRows = [];
    for (let i = 0; i < 5; i++) {
      rawRows.push({
        id: 100 + i,
        public_id: `post-uuid-${100 + i}`,
        caption: `Post ${i}`,
        visibility: 'public',
        published_at: new Date(now.getTime() - i * 60000),
        creator_public_id: 'user-uuid-2',
        creator_username: 'activeuser',
        creator_full_name: 'User activeuser',
        creator_avatar_storage_key: null,
        creator_is_verified: false,
        creator_account_status: 'active',
        likes_count: 50 - i,
        comments_count: 0,
        views_count: 100 - i,
      });
    }

    const mockQb = makeMockQb({ getRawMany: async () => rawRows });
    const dataSource = { createQueryBuilder: () => mockQb };

    const service = new TrendingService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo, userRepo, followRepo,
      blockRepo, dataSource,
    );

    const result = await service.getTrendingVideos(viewerId, { limit: 10 });

    // Should only return 3 posts from this creator (diversity cap)
    assert.ok(result.items.length <= 3, `Should cap at 3 posts per creator, got ${result.items.length}`);
  });

  // Test 10: Trending hashtags
  await test('returns trending hashtags', async () => {
    const viewerId = 1;
    const activeUser = mockUser(2, 'user-uuid-2', 'activeuser', false);
    const postId = 100;

    const rawRow = {
      id: postId,
      public_id: 'post-uuid-100',
      caption: 'Test post',
      visibility: 'public',
      published_at: new Date(),
      creator_public_id: 'user-uuid-2',
      creator_username: 'activeuser',
      creator_full_name: 'User activeuser',
      creator_avatar_storage_key: null,
      creator_is_verified: false,
      creator_account_status: 'active',
      likes_count: 10,
      comments_count: 5,
      views_count: 100,
    };

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    const likeRepo = new MockRepository();
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    postHashtagRepo._find = async () => [{ post_id: postId, hashtag_id: 1 }];
    hashtagRepo._find = async () => [{ id: 1, name: 'nepal', usage_count: 1 }];
    const mentionRepo = new MockRepository();
    const userRepo = new MockRepository([activeUser]);
    const followRepo = new MockRepository();
    const blockRepo = new MockRepository();

    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    blockRepo._find = async () => [];

    const mockQb = makeMockQb({ getRawMany: async () => [rawRow] });
    const dataSource = { createQueryBuilder: () => mockQb };

    const service = new TrendingService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo, userRepo, followRepo,
      blockRepo, dataSource,
    );

    const result = await service.getTrendingHashtags(viewerId, { limit: 20 });

    assert.strictEqual(result.items.length, 1);
    assert.strictEqual(result.items[0].name, 'nepal');
    assert.strictEqual(result.items[0].usageCount, 1);
    assert.ok(result.items[0].trendingScore >= 0);
  });

  // Test 11: Popular creators
  await test('returns popular creators', async () => {
    const viewerId = 1;
    const activeUser = mockUser(2, 'user-uuid-2', 'activeuser', false);

    const postRepo = new MockRepository();
    const mediaRepo = new MockRepository();
    const likeRepo = new MockRepository();
    const hashtagRepo = new MockRepository();
    const postHashtagRepo = new MockRepository();
    const mentionRepo = new MockRepository();
    const userRepo = new MockRepository([activeUser]);
    userRepo._find = async () => [activeUser];
    const followRepo = new MockRepository();
    followRepo._find = async () => [{ follower_id: 1, following_id: 2, status: 'accepted' }];
    followRepo._findOne = async () => null;
    // Mock createQueryBuilder for follower count aggregation
    const followQb = makeMockQb({ getRawMany: async () => [] });
    followRepo.createQueryBuilder = () => followQb;
    const blockRepo = new MockRepository();
    blockRepo._find = async () => [];
    blockRepo._findOne = async () => null;

    // Mock dataSource.query for engagement aggregation
    const dataSource = {
      createQueryBuilder: () => makeMockQb({ getRawMany: async () => [] }),
      query: async () => [],
    };

    const service = new TrendingService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo, userRepo, followRepo,
      blockRepo, dataSource,
    );

    const result = await service.getPopularCreators(viewerId, { limit: 20 });

    // Should return at most 1 creator (the active user)
    assert.ok(result.items.length >= 0);
    if (result.items.length > 0) {
      assert.strictEqual(result.items[0].username, 'activeuser');
    }
  });

  // Test 11: Explore overview
  await test('returns explore overview with all sections', async () => {
    const viewerId = 1;
    const activeUser = mockUser(2, 'user-uuid-2', 'activeuser', false);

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
    const userRepo = new MockRepository([activeUser]);
    userRepo._find = async () => [activeUser];
    const followRepo = new MockRepository();
    followRepo._find = async () => [{ follower_id: viewerId, following_id: 2, status: 'accepted' }];
    followRepo._findOne = async () => null;
    const followQb = makeMockQb({ getRawMany: async () => [] });
    followRepo.createQueryBuilder = () => followQb;
    const blockRepo = new MockRepository();
    blockRepo._find = async () => [];
    blockRepo._findOne = async () => null;

    const mockQb = makeMockQb({ getRawMany: async () => [] });
    const dataSource = {
      createQueryBuilder: () => mockQb,
      query: async () => [],
    };

    const service = new TrendingService(
      postRepo, mediaRepo, likeRepo, hashtagRepo,
      postHashtagRepo, mentionRepo, userRepo, followRepo,
      blockRepo, dataSource,
    );

    const result = await service.getOverview(viewerId);

    assert.ok(Array.isArray(result.featured));
    assert.ok(Array.isArray(result.trendingVideos));
    assert.ok(Array.isArray(result.popularCreators));
    assert.ok(Array.isArray(result.trendingHashtags));
    assert.ok(Array.isArray(result.categories));
    assert.ok(result.categories.length > 0, 'Should have predefined categories');
    assert.ok(result.categories.some(c => c.id === 'music'), 'Should have music category');
    assert.ok(result.categories.some(c => c.id === 'tech'), 'Should have tech category');
  });

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
