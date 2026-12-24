import { router, json, error, db, requireAuth } from '@appdeploy/sdk';

type Tree = {
  ownerId: string;
  ownerName: string;
  slug: string;
  title: string;
  createdAt: string;
};
type GiftItem = {
  treeId: string;
  senderId: string;
  senderName: string;
  message: string;
  createdAt: string;
  openAt: string;
};

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 36) || 'my-tree';

export const handler = router({
  'GET /api/_healthcheck': [
    async () => json({ ok: true, service: 'fuadsi-winter' }),
  ],
  'GET /api/trees': [
    async () => {
      const page = await db.list<Tree>('trees', { limit: 60 });
      const giftsPage = await db.list<GiftItem>('gifts', { limit: 100 });
      const trees = page.items.map(item => {
          return {
            id: item.id,
            ownerId: item.ownerId,
            ownerName: item.ownerName,
            slug: item.slug,
            title: item.title,
            createdAt: item.createdAt,
            giftCount: giftsPage.items.filter(g => g.treeId === item.id).length,
          };
      });
      return json({
        trees: trees.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      });
    },
  ],
  'POST /api/trees': [
    requireAuth(),
    async ctx => {
      const body = ctx.body as { title?: string };
      const title = (body?.title || '').trim().slice(0, 48);
      if (!title) return error('Give your tree a name first.', 400);
      const existing = await db.list<Tree>('trees', {
        filter: { ownerId: ctx.user!.userId },
        limit: 1,
      });
      if (existing.items.length)
        return error('You already have a tree. Find it in My tree.', 409);
      const createdAt = new Date().toISOString();
      const [id] = await db.add('trees', [
        {
          ownerId: ctx.user!.userId,
          ownerName:
            ctx.user!.name ||
            ctx.user!.email?.split('@')[0] ||
            'FUADSI student',
          slug: slugify(title) + '-' + ctx.user!.userId.slice(0, 6),
          title,
          createdAt,
        },
      ]);
      if (!id) return error('Your tree could not be saved. Try again.', 503);
      return json(
        {
          tree: {
            id,
            ownerId: ctx.user!.userId,
            ownerName: ctx.user!.name || 'FUADSI student',
            slug: slugify(title) + '-' + ctx.user!.userId.slice(0, 6),
            title,
            createdAt,
            giftCount: 0,
          },
        },
        201
      );
    },
  ],
  'GET /api/trees/:id/gifts': [
    async ctx => {
      const page = await db.list<GiftItem>('gifts', { limit: 100 });
      const gifts = page.items
        .filter(g => g.treeId === ctx.params.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const now = Date.now();
      return json({
        gifts: gifts.map(g => ({
          id: g.id,
          senderName:
            g.openAt && now >= Date.parse(g.openAt)
              ? g.senderName
              : 'A little mystery',
          message:
            g.openAt && now >= Date.parse(g.openAt) ? g.message : undefined,
          opened: !g.openAt || now >= Date.parse(g.openAt),
          createdAt: g.createdAt,
          openAt: g.openAt,
        })),
      });
    },
  ],
  'POST /api/trees/:id/gifts': [
    requireAuth(),
    async ctx => {
      const body = ctx.body as { message?: string; senderName?: string };
      const message = (body?.message || '').trim().slice(0, 400);
      if (!message) return error('Write a little message before sending.', 400);
      const [tree] = await db.get<Tree>('trees', [ctx.params.id]);
      if (!tree) return error('That tree could not be found.', 404);
      if (tree.ownerId === ctx.user!.userId)
        return error('You cannot leave a gift for your own tree.', 400);
      const createdAt = new Date().toISOString();
      const openingTime = new Date('2026-12-25T00:00:00+01:00');
      if (Date.now() >= openingTime.getTime()) return error('The gift window has closed. Christmas gifts are opening now.', 410);
      const openAt = openingTime.toISOString();
      const [id] = await db.add('gifts', [
        {
          treeId: ctx.params.id,
          senderId: ctx.user!.userId,
          senderName: (body?.senderName || ctx.user!.name || 'A FUADSI friend')
            .trim()
            .slice(0, 40),
          message,
          createdAt,
          openAt,
        },
      ]);
      if (!id)
        return error('Your gift could not be delivered. Try again.', 503);
      return json({ giftId: id, opensAt: openAt }, 201);
    },
  ],
});
