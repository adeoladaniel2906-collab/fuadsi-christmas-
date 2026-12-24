import { router, json, error, db, requireAuth, notifications, auth } from '@appdeploy/sdk';
import { notifySubscribers, realtimeSubscriptionRoutes } from './realtime-subscribers';

type TreeCustomization = {
  treeColor: string;
  lightColor: string;
  ornamentColor: string;
  topperColor: string;
  snowEnabled: boolean;
};

type Tree = {
  ownerId: string;
  ownerName: string;
  slug: string;
  title: string;
  createdAt: string;
  customization?: TreeCustomization;
  visibility?: 'public'|'unlisted'|'private'; allowGifts?: boolean; anonymousGifts?: boolean; showGiftWall?: boolean;
};

type NotificationItem = {
  userId: string;
  treeId: string;
  treeTitle: string;
  createdAt: string;
  isRead: boolean;
};

type GiftItem = {
  treeId: string;
  senderId: string;
  senderName: string;
  message: string;
  createdAt: string;
  openAt: string;
};

const DEFAULT_CUSTOMIZATION: TreeCustomization = {
  treeColor: '#237b59',
  lightColor: '#f2c94c',
  ornamentColor: '#c98543',
  topperColor: '#e6bd55',
  snowEnabled: true,
};

const TREE_COLORS = ['#237b59', '#315b49', '#285f73', '#76518f', '#9b5c3d'];
const LIGHT_COLORS = ['#f2c94c', '#f5f0d8', '#e85d5d', '#5e9fe8', '#f28bb8'];
const ORNAMENT_COLORS = ['#c98543', '#e85d5d', '#5e9fe8', '#f2c94c', '#f28bb8'];
const TOPPER_COLORS = ['#e6bd55', '#f5f0d8', '#e85d5d', '#5e9fe8'];

function normalizeCustomization(value: unknown): TreeCustomization {
  const input = value && typeof value === 'object'
    ? value as Partial<TreeCustomization>
    : {};
  return {
    treeColor: typeof input.treeColor === 'string' && TREE_COLORS.includes(input.treeColor)
      ? input.treeColor
      : DEFAULT_CUSTOMIZATION.treeColor,
    lightColor: typeof input.lightColor === 'string' && LIGHT_COLORS.includes(input.lightColor)
      ? input.lightColor
      : DEFAULT_CUSTOMIZATION.lightColor,
    ornamentColor: typeof input.ornamentColor === 'string' && ORNAMENT_COLORS.includes(input.ornamentColor)
      ? input.ornamentColor
      : DEFAULT_CUSTOMIZATION.ornamentColor,
    topperColor: typeof input.topperColor === 'string' && TOPPER_COLORS.includes(input.topperColor)
      ? input.topperColor
      : DEFAULT_CUSTOMIZATION.topperColor,
    snowEnabled: typeof input.snowEnabled === 'boolean'
      ? input.snowEnabled
      : DEFAULT_CUSTOMIZATION.snowEnabled,
  };
}

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 36) || 'my-tree';

export const handler = router({
  ...realtimeSubscriptionRoutes,
  'POST /api/reports': [
    requireAuth(),
    async ctx => {
      const body = ctx.body as { treeId?: string; reason?: string; details?: string };
      if (!body?.treeId || !body.reason?.trim()) return error('Choose a reason for the report.', 400);
      const [tree] = await db.get<Tree>('trees', [body.treeId]);
      if (!tree) return error('That tree could not be found.', 404);
      if (tree.ownerId === ctx.user!.userId) return error('You cannot report your own tree.', 400);
      const createdAt = new Date().toISOString();
      const [id] = await db.add('reports', [{ treeId: body.treeId, treeTitle: tree.title, reporterId: ctx.user!.userId, reason: body.reason.trim().slice(0, 80), details: (body.details || '').trim().slice(0, 500), createdAt, status: 'pending' }]);
      if (!id) return error('Your report could not be saved. Try again.', 503);
      return json({ ok: true, reportId: id, status: 'pending' }, 201);
    },
  ],
  'GET /api/_healthcheck': [
    async () => json({ ok: true, service: 'fuadsi-winter' }),
  ],
  'GET /api/events': [async () => { const p=await db.list<any>('events',{limit:80}); return json({events:p.items.filter(e=>e.startsAt&&Date.parse(e.startsAt)>=Date.now()-86400000).sort((x,y)=>x.startsAt.localeCompare(y.startsAt))});}],
  'POST /api/events': [requireAuth(),async ctx=>{const v=ctx.body as {title?:string;startsAt?:string;venue?:string;details?:string};if(!v.title?.trim()||!v.startsAt||!v.venue?.trim()||!Number.isFinite(Date.parse(v.startsAt))||Date.parse(v.startsAt)<Date.now())return error('Enter an event name, future date and venue.',400);const [id]=await db.add('events',[{title:v.title.trim().slice(0,70),startsAt:new Date(v.startsAt).toISOString(),venue:v.venue.trim().slice(0,90),details:(v.details||'').trim().slice(0,300),createdBy:ctx.user!.userId,createdAt:new Date().toISOString()}]);if(!id)return error('Could not save event.',503);return json({ok:true,id},201);}],
  'DELETE /api/events/:id': [requireAuth(),async ctx=>{const [ev]=await db.get<any>('events',[ctx.params.id]);if(!ev)return error('Event not found.',404);if(ev.createdBy!==ctx.user!.userId)return error('Only the creator can remove this event.',403);await db.delete('events',[ctx.params.id]);return json({ok:true});}],
  'GET /api/trees': [
    async () => {
      const page = await db.list<Tree>('trees', { limit: 60 });
      const giftsPage = await db.list<GiftItem>('gifts', { limit: 100 });
      const trees = page.items.filter(item => !item.visibility || item.visibility === 'public').map(item => ({
        id: item.id,
        ownerId: item.ownerId,
        ownerName: item.ownerName,
        slug: item.slug,
        title: item.title,
        createdAt: item.createdAt,
        customization: normalizeCustomization(item.customization), visibility:item.visibility||'public', allowGifts:item.allowGifts!==false, anonymousGifts:item.anonymousGifts===true, showGiftWall:item.showGiftWall!==false,
        giftCount: giftsPage.items.filter(g => g.treeId === item.id).length,
      }));
      return json({
        trees: trees.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      });
    },
  ],
  'GET /api/my-tree': [requireAuth(),async ctx=>{const p=await db.list<Tree>('trees',{limit:60});const t=p.items.find(item=>item.ownerId===ctx.user!.userId);return json({tree:t?{...t,visibility:t.visibility||'public',allowGifts:t.allowGifts!==false,anonymousGifts:t.anonymousGifts===true,showGiftWall:t.showGiftWall!==false,customization:normalizeCustomization(t.customization)}:null});}],
  'GET /api/trees/slug/:slug': [async ctx=>{const p=await db.list<Tree>('trees',{limit:60});const t=p.items.find(item=>item.slug===ctx.params.slug);if(!t||t.visibility==='private')return error('Tree is private or unavailable.',404);return json({tree:{...t,visibility:t.visibility||'public',allowGifts:t.allowGifts!==false,anonymousGifts:t.anonymousGifts===true,showGiftWall:t.showGiftWall!==false,customization:normalizeCustomization(t.customization)}});}],
  'POST /api/trees': [
    requireAuth(),
    async ctx => {
      const body = ctx.body as { title?: string; customization?: unknown; visibility?:string; allowGifts?:boolean; anonymousGifts?:boolean; showGiftWall?:boolean };
      const title = (body?.title || '').trim().slice(0, 24);
      if (!title) return error('Give your tree a name first.', 400);
      const existing = await db.list<Tree>('trees', {
        filter: { ownerId: ctx.user!.userId },
        limit: 1,
      });
      if (existing.items.length)
        return error('You already have a tree. Find it in My tree.', 409);
      const createdAt = new Date().toISOString();
      const customization = normalizeCustomization(body.customization);
      const slug = slugify(title) + '-' + ctx.user!.userId.slice(0, 6);
      const [id] = await db.add('trees', [{
        ownerId: ctx.user!.userId,
        ownerName: ctx.user!.name || ctx.user!.email?.split('@')[0] || 'FUADSI student',
        slug,
        title,
        createdAt,
        customization, visibility:['public','unlisted','private'].includes(body.visibility||'')?body.visibility:'public', allowGifts:body.allowGifts!==false, anonymousGifts:body.anonymousGifts===true, showGiftWall:body.showGiftWall!==false,
      }]);
      if (!id) return error('Your tree could not be saved. Try again.', 503);
      return json({
        tree: {
          id,
          ownerId: ctx.user!.userId,
          ownerName: ctx.user!.name || ctx.user!.email?.split('@')[0] || 'FUADSI student',
          slug,
          title,
          createdAt,
          giftCount: 0,
          customization, visibility:['public','unlisted','private'].includes(body.visibility||'')?body.visibility:'public', allowGifts:body.allowGifts!==false, anonymousGifts:body.anonymousGifts===true, showGiftWall:body.showGiftWall!==false,
        },
      }, 201);
    },
  ],
  'PUT /api/trees/:id': [
    requireAuth(),
    async ctx => {
      const [tree] = await db.get<Tree>('trees', [ctx.params.id], { consistent: true });
      if (!tree) return error('That tree could not be found.', 404);
      if (tree.ownerId !== ctx.user!.userId)
        return error('You can only personalize your own tree.', 403);
      const body = ctx.body as { title?: string; customization?: unknown; visibility?:string; allowGifts?:boolean; anonymousGifts?:boolean; showGiftWall?:boolean };
      const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 24) : tree.title;
      if (!title) return error('Give your tree a name first.', 400);
      const customization = normalizeCustomization(body?.customization);
      const updated = await db.update('trees', [{
        id: ctx.params.id,
        record: { ...tree, title, customization, visibility:['public','unlisted','private'].includes(body.visibility||'')?body.visibility:(tree.visibility||'public'), allowGifts:body.allowGifts!==false, anonymousGifts:body.anonymousGifts===true, showGiftWall:body.showGiftWall!==false },
      }]);
      if (!updated[0]) return error('Your design could not be saved. Try again.', 503);
      return json({
        tree: {
          id: ctx.params.id,
          ...tree,
          title,
          customization,
        },
      });
    },
  ],
  'GET /api/notifications': [
    requireAuth(),
    async ctx => {
      const page = await db.list<NotificationItem>('notifications', {
        filter: { userId: ctx.user!.userId },
        limit: 50,
      });
      return json({
        notifications: page.items
          .map(item => ({
            id: item.id,
            treeId: item.treeId,
            treeTitle: item.treeTitle,
            createdAt: item.createdAt,
            isRead: item.isRead,
          }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      });
    },
  ],
  'PUT /api/notifications/:id/read': [
    requireAuth(),
    async ctx => {
      const [notification] = await db.get<NotificationItem>(
        'notifications',
        [ctx.params.id],
        { consistent: true }
      );
      if (!notification) return error('Notification not found.', 404);
      if (notification.userId !== ctx.user!.userId)
        return error('You can only update your own notifications.', 403);
      const updated = await db.update('notifications', [{
        id: ctx.params.id,
        record: { ...notification, isRead: true },
      }]);
      if (!updated[0]) return error('Could not update notification.', 503);
      return json({ ok: true });
    },
  ],
  'GET /api/trees/:id/gifts': [
    async ctx => {
      const [tree] = await db.get<Tree>('trees', [ctx.params.id]);
      if (!tree) return error('That tree could not be found.', 404);
      if (tree.visibility === 'private') { const viewer = await auth.getUser(ctx.event); if (!viewer || viewer.userId !== tree.ownerId) return error('That tree is private.', 404); }
      if (tree.showGiftWall === false) return json({ gifts: [] });
      const page = await db.list<GiftItem>('gifts', { limit: 100 });
      const gifts = page.items
        .filter(g => g.treeId === ctx.params.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const now = Date.now();
      return json({
        gifts: gifts.map(g => ({
          id: g.id,
          senderName: g.openAt && now >= Date.parse(g.openAt) ? g.senderName : 'A little mystery',
          message: g.openAt && now >= Date.parse(g.openAt) ? g.message : undefined,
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
      if (tree.allowGifts === false) return error('This student is not accepting gifts.', 403);
      if (tree.visibility === 'private') return error('This tree is private and is not accepting gifts.', 403);
      if (tree.ownerId === ctx.user!.userId)
        return error('You cannot leave a gift for your own tree.', 400);
      const createdAt = new Date().toISOString();
      const openingTime = new Date('2026-12-25T00:00:00+01:00');
      if (Date.now() >= openingTime.getTime())
        return error('The gift window has closed. Christmas gifts are opening now.', 410);
      const openAt = openingTime.toISOString();
      const [id] = await db.add('gifts', [{
        treeId: ctx.params.id,
        senderId: ctx.user!.userId,
        senderName: tree.anonymousGifts === true ? 'Anonymous' : (body?.senderName || ctx.user!.name || 'A FUADSI friend').trim().slice(0, 40),
        message,
        createdAt,
        openAt,
      }]);
      if (!id) return error('Your gift could not be delivered. Try again.', 503);
      const [notificationId] = await db.add('notifications', [{
        userId: tree.ownerId,
        treeId: ctx.params.id,
        treeTitle: tree.title,
        createdAt,
        isRead: false,
      }]);
      if (notificationId) {
        try {
          await notifications.send({ userIds: [tree.ownerId], notification: { title: 'A gift is waiting on your tree', body: 'Someone at FUADSI left you a little surprise.', url: '/?tree=' + encodeURIComponent(tree.slug) }, data: { kind: 'gift.received', treeId: ctx.params.id } });
          await notifySubscribers('user', tree.ownerId, {
            type: 'gift.received',
            notificationId,
            treeId: ctx.params.id,
          });
        } catch {
          // The durable inbox item remains available on the next inbox load.
        }
      }
      return json({ giftId: id, opensAt: openAt }, 201);
    },
  ],
});
