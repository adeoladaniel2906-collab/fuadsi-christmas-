import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, OrbitControls, Sparkles } from '@react-three/drei';
import { auth, api, ws } from '@appdeploy/client';
import {
  Gift,
  Bell,
  Snowflake,
  TreePine,
  Plus,
  ArrowUpRight,
  LogOut,
  Heart,
  Share2,
  X,
  Copy,
  Check,
  Sparkles as SparkleIcon,
} from 'lucide-react';
import * as THREE from 'three';

type TreeCustomization = {
  treeColor: string;
  lightColor: string;
  ornamentColor: string;
  topperColor: string;
  snowEnabled: boolean;
};
const DEFAULT_CUSTOMIZATION: TreeCustomization = {
  treeColor: '#237b59',
  lightColor: '#f2c94c',
  ornamentColor: '#c98543',
  topperColor: '#e6bd55',
  snowEnabled: true,
};
type TreeRecord = {
  id: string;
  ownerId: string;
  ownerName: string;
  slug: string;
  title: string;
  createdAt: string;
  giftCount: number;
  customization: TreeCustomization;
};
type GiftRecord = {
  id: string;
  senderName: string;
  message?: string;
  opened: boolean;
  createdAt: string;
  openAt: string;
};
type User = { userId: string; name?: string; email?: string };
type NotificationRecord = {
  id: string;
  treeId: string;
  treeTitle: string;
  createdAt: string;
  isRead: boolean;
};
function TreeModel({ customization }: { customization: TreeCustomization }) {
  const lights = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        y: 0.65 + i * 0.052,
        angle: i * 2.399,
        color: customization.lightColor,
      })),
    [customization.lightColor]
  );
  const snowPositions = useMemo(
    () =>
      Array.from(
        { length: 140 },
        () =>
          [
            (Math.random() - 0.5) * 7,
            Math.random() * 6,
            (Math.random() - 0.5) * 5,
          ] as [number, number, number]
      ),
    []
  );
  useFrame((state, delta) => {
    state.camera.position.x = THREE.MathUtils.damp(
      state.camera.position.x,
      Math.sin(state.clock.elapsedTime * 0.13) * 0.13,
      2,
      delta
    );
  });
  return (
    <group position={[0, -1.1, 0]}>
      <mesh position={[0, -0.05, 0]}>
        <cylinderGeometry args={[2.9, 3.15, 0.28, 64]} />
        <meshStandardMaterial color="#426f3c" roughness={0.92} />
      </mesh>
      <mesh position={[0, -0.2, 0]}>
        <cylinderGeometry args={[3.13, 3.13, 0.18, 64]} />
        <meshStandardMaterial color="#553b28" />
      </mesh>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.17, 0.22, 1.05, 16]} />
        <meshStandardMaterial color="#79502f" />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map(n => (
        <mesh key={n} position={[0, 0.45 + n * 0.48, 0]}>
          <cylinderGeometry
            args={[1.48 - n * 0.205, 0.25 + n * 0.25, 0.85, 48, 1]}
          />
          <meshStandardMaterial
            color={customization.treeColor}
            roughness={0.5}
            metalness={0.06}
          />
        </mesh>
      ))}
      {lights.map((l, i) => {
        const radius = Math.max(0.22, 1.47 - (l.y - 0.45) * 0.43);
        return (
          <mesh
            key={i}
            position={[
              Math.cos(l.angle) * radius,
              l.y,
              Math.sin(l.angle) * radius,
            ]}
          >
            <sphereGeometry args={[0.055, 12, 12]} />
            <meshStandardMaterial
              color={l.color}
              emissive={l.color}
              emissiveIntensity={1.8}
            />
          </mesh>
        );
      })}
      {Array.from({ length: 9 }, (_, i) => (
        <Float
          key={i}
          speed={1.5 + i * 0.12}
          rotationIntensity={0.15}
          floatIntensity={0.18}
        >
          <mesh
            position={[
              Math.cos(i * 2.4) * (0.5 + (i % 3) * 0.23),
              0.72 + (i % 5) * 0.48,
              Math.sin(i * 2.4) * (0.5 + (i % 3) * 0.23),
            ]}
          >
            <boxGeometry args={[0.14, 0.2, 0.09]} />
            <meshStandardMaterial color={customization.ornamentColor} roughness={0.8} />
          </mesh>
        </Float>
      ))}
      <Float speed={1.3} floatIntensity={0.25}>
        <mesh position={[0, 3.65, 0]}>
          <dodecahedronGeometry args={[0.28, 0]} />
          <meshStandardMaterial
            color={customization.topperColor}
            metalness={0.65}
            roughness={0.25}
            emissive="#a56d18"
            emissiveIntensity={0.3}
          />
        </mesh>
      </Float>
      {customization.snowEnabled && <Sparkles
        count={65}
        scale={[4.5, 5, 4.5]}
        size={2.2}
        speed={0.35}
        color="#fff7dc"
      />}
      {customization.snowEnabled && snowPositions.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.018 + (i % 3) * 0.009, 6, 6]} />
          <meshBasicMaterial color="white" transparent opacity={0.75} />
        </mesh>
      ))}
    </group>
  );
}

function TreeScene({ customization = DEFAULT_CUSTOMIZATION }: { customization?: TreeCustomization }) {
  return (
    <div className="scene">
      <Canvas
        camera={{ position: [0, 2.1, 8.5], fov: 38 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={1.5} />
        <directionalLight position={[4, 7, 5]} intensity={2.2} />
        <pointLight position={[-4, 2, 3]} color="#ffdca1" intensity={1.5} />
        <Suspense fallback={null}>
          <TreeModel customization={customization} />
        </Suspense>
        <OrbitControls
          enablePan={false}
          minDistance={6.5}
          maxDistance={11}
          minPolarAngle={0.85}
          maxPolarAngle={1.75}
          autoRotate
          autoRotateSpeed={0.35}
        />
      </Canvas>
      <div className="scene-hint">
        <span>✦</span> Drag to explore
      </div>
    </div>
  );
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [trees, setTrees] = useState<TreeRecord[]>([]);
  const [myTree, setMyTree] = useState<TreeRecord | null>(null);
  const [gifts, setGifts] = useState<GiftRecord[]>([]);
  const [activeTree, setActiveTree] = useState<TreeRecord | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [draftCustomization, setDraftCustomization] = useState<TreeCustomization>(DEFAULT_CUSTOMIZATION);
  const [showGift, setShowGift] = useState(false);
  const [title, setTitle] = useState('');
  const [giftMessage, setGiftMessage] = useState('');
  const [senderName, setSenderName] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<'discover' | 'mytree'>('discover');
  const [countdown, setCountdown] = useState('');
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const wsRef = useRef<ReturnType<typeof ws.connect> | null>(null);
  useEffect(() => {
    let mounted = true;
    auth
      .getUser()
      .then(u => {
        if (mounted) {
          setUser(u);
          setAuthReady(true);
        }
      })
      .catch(() => {
        if (mounted) setAuthReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);
  const load = async () => {
    try {
      const r = await api.get('/api/trees');
      const list = (r.data?.trees || []) as TreeRecord[];
      setTrees(list);
      if (user) {
        const mine = list.find(t => t.ownerId === user.userId) || null;
        setMyTree(mine);
      }
      const sharedSlug = new URLSearchParams(window.location.search).get('tree');
      const sharedTree = sharedSlug ? list.find(t => t.slug === sharedSlug) : null;
      if (sharedTree) {
        setActiveTree(sharedTree);
        try {
          const giftsResponse = await api.get('/api/trees/' + sharedTree.id + '/gifts');
          setGifts(giftsResponse.data.gifts || []);
        } catch {
          setGifts([]);
        }
      }
    } catch {
      setNotice('Could not load the campus trees. Please refresh.');
    }
  };
  const loadNotifications = async () => {
    try {
      const r = await api.get('/api/notifications');
      setNotifications((r.data?.notifications || []) as NotificationRecord[]);
    } catch {
      // Keep the rest of the app usable if the inbox is temporarily unavailable.
    }
  };
  useEffect(() => {
    if (authReady) load();
  }, [authReady, user?.userId]);
  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    const connection = ws.connect();
    wsRef.current = connection;
    connection.onMessage(message => {
      if (
        message?.type === 'entity.update' &&
        message.payload?.entity_type === 'user' &&
        message.payload?.entity_id === user.userId
      ) {
        void loadNotifications();
      }
    });
    void loadNotifications();
    void connection.ready.then(async () => {
      if (!active || !connection.connectionId) return;
      await api.post('/api/subscriptions', {
        entity_type: 'user',
        entity_id: user.userId,
        connection_id: connection.connectionId,
      });
    }).catch(() => {
      if (active) setNotice('Live gift alerts are temporarily unavailable.');
    });
    return () => {
      active = false;
      connection.disconnect();
      if (wsRef.current === connection) wsRef.current = null;
    };
  }, [authReady, user?.userId]);
  useEffect(() => {
    const openingAt = new Date('2026-12-25T00:00:00+01:00').getTime();
    const updateCountdown = () => {
      const remaining = Math.max(0, openingAt - Date.now());
      const hours = Math.floor(remaining / 3600000);
      const minutes = Math.floor((remaining % 3600000) / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      setCountdown(remaining === 0 ? 'Gifts are opening now' : [hours, minutes, seconds].map(n => String(n).padStart(2, '0')).join(':'));
    };
    updateCountdown();
    const t = setInterval(updateCountdown, 1000);
    return () => clearInterval(t);
  }, []);
  const signIn = async () => {
    try {
      await auth.signInWithRedirect();
    } catch (e) {
      setNotice(
        e instanceof Error ? e.message : 'Sign-in could not start. Try again.'
      );
    }
  };
  const createTree = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      const r = await api.post('/api/trees', { title: title.trim(), customization: draftCustomization });
      setMyTree(r.data.tree);
      setShowCreate(false);
      setTitle('');
      setTab('mytree');
      await load();
      setNotice('Your tree is ready. Let the gifts begin.');
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Could not create your tree.');
    } finally {
      setBusy(false);
    }
  };
  const updateTree = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myTree || !title.trim()) return;
    setBusy(true);
    try {
      const r = await api.put('/api/trees/' + myTree.id, {
        title: title.trim(),
        customization: draftCustomization,
      });
      setMyTree(r.data.tree);
      setShowCustomize(false);
      setTitle('');
      await load();
      setNotice('Your tree has a fresh new look.');
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Could not save your tree design.');
    } finally {
      setBusy(false);
    }
  };
  const markNotificationRead = async (notificationId: string) => {
    try {
      await api.put('/api/notifications/' + notificationId + '/read', {});
      await loadNotifications();
    } catch {
      setNotice('Could not update that notification.');
    }
  };
  const openTree = async (tree: TreeRecord) => {
    setActiveTree(tree);
    setShowGift(false);
    try {
      const r = await api.get('/api/trees/' + tree.id + '/gifts');
      setGifts(r.data.gifts || []);
    } catch {
      setGifts([]);
    }
  };
  const sendGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTree || !giftMessage.trim()) return;
    setBusy(true);
    try {
      await api.post('/api/trees/' + activeTree.id + '/gifts', {
        message: giftMessage.trim(),
        senderName: senderName.trim() || user?.name || 'A FUADSI friend',
      });
      setGiftMessage('');
      setShowGift(false);
      setNotice('Gift delivered. You just made somebody smile.');
      await openTree(activeTree);
      await load();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Gift could not be sent.');
    } finally {
      setBusy(false);
    }
  };
  const share = async (tree: TreeRecord) => {
    const url =
      location.origin +
      location.pathname +
      '?tree=' +
      encodeURIComponent(tree.slug);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice(url);
    }
  };
  const fmt = (date: string) =>
    new Date(date).toLocaleDateString('en', { month: 'short', day: 'numeric' });
  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#">
          <span className="brand-mark">✳</span> FUADSI <b>WINTER</b>
        </a>
        <nav>
          <button
            className={tab === 'discover' ? 'nav-active' : ''}
            onClick={() => setTab('discover')}
          >
            Discover
          </button>
          <button
            className={tab === 'mytree' ? 'nav-active' : ''}
            onClick={() => setTab('mytree')}
          >
            My tree
          </button>
        </nav>
        <div className="account">
          {user ? (
            <>
              <div className="notification-wrap">
                <button className="icon-button notification-trigger" title="Notifications" onClick={() => setShowNotifications(!showNotifications)}>
                  <Bell size={18} />
                  {notifications.some(item => !item.isRead) && <span className="notification-dot" />}
                </button>
                {showNotifications && (
                  <div className="notification-panel">
                    <div className="notification-heading">
                      <strong>Notifications</strong>
                      <span>{notifications.filter(item => !item.isRead).length} new</span>
                    </div>
                    {notifications.length ? notifications.map(item => (
                      <button key={item.id} className={'notification-item' + (item.isRead ? '' : ' unread')} onClick={async () => {
                        await markNotificationRead(item.id);
                        const tree = trees.find(candidate => candidate.id === item.treeId);
                        if (tree) await openTree(tree);
                        setShowNotifications(false);
                      }}>
                        <strong>{item.treeTitle}</strong>
                        <span>Someone left a gift on your tree.</span>
                        <small>{fmt(item.createdAt)}</small>
                      </button>
                    )) : <p className="notification-empty">No gifts yet. Your little inbox is quiet.</p>}
                  </div>
                )}
              </div>
              <span className="avatar">
                {(user.name || user.email || 'F').slice(0, 1).toUpperCase()}
              </span>
              <button
                className="icon-button"
                title="Sign out"
                onClick={() =>
                  auth.signOut().then(() => {
                    setUser(null);
                    setMyTree(null);
                    setNotifications([]);
                    setShowNotifications(false);
                  })
                }
              >
                <LogOut size={17} />
              </button>
            </>
          ) : (
            <button className="sign-in" onClick={signIn}>
              Sign in <ArrowUpRight size={15} />
            </button>
          )}
        </div>
      </header>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span /> A LITTLE CAMPUS MAGIC
          </div>
          <h1>
            Make room for
            <br />
            <em>a little wonder.</em>
          </h1>
          <p>
            A shared Christmas corner for FUADSI. Create your tree, leave a
            thoughtful gift, and make someone's day a little brighter.
          </p>
          <div className="hero-actions">
            <button
              className="primary"
              onClick={() =>
                user
                  ? myTree
                    ? setTab('mytree')
                    : setShowCreate(true)
                  : signIn()
              }
            >
              <TreePine size={18} />{' '}
              {myTree ? 'Visit your tree' : 'Create your tree'}
            </button>
            <button
              className="secondary"
              onClick={() =>
                document
                  .getElementById('discover')
                  ?.scrollIntoView({ behavior: 'smooth' })
              }
            >
              Explore trees <ArrowUpRight size={16} />
            </button>
          </div>
                  <div className="hero-proof"><span className="proof-dots"><i/><i/><i/><i/></span><span>{trees.length} trees growing across FUADSI</span></div><div className="countdown-note"><span>🎁</span><div><small>GIFTS OPEN IN</small><strong>{countdown}</strong></div></div>
        </div>
        <div className="hero-art">
          <div className="art-glow" />
          <div className="art-label">
            <SparkleIcon size={14} /> THE SEASON OF GIVING
          </div>
          <TreeScene customization={myTree?.customization || DEFAULT_CUSTOMIZATION} />
          <div className="art-caption">
            <span>✦</span> A gift can mean everything.
          </div>
        </div>
      </section>
      <section className="ticker">
        <div>
          <Snowflake size={15} /> KINDNESS LOOKS GOOD ON EVERYONE <span>✳</span>{' '}
          ONE CAMPUS, MANY LITTLE SURPRISES <span>✳</span> MADE FOR FUADSI{' '}
          <span>✳</span> KINDNESS LOOKS GOOD ON EVERYONE <span>✳</span>
        </div>
      </section>
      <section className="discover-section" id="discover">
        <div className="section-head">
          <div>
            <div className="eyebrow">THE CAMPUS GARDEN</div>
            <h2>
              {tab === 'mytree'
                ? 'Your little corner'
                : 'Find a tree. Leave some joy.'}
            </h2>
            <p>
              {tab === 'mytree'
                ? 'Your tree, your gifts, your little bit of Christmas.'
                : 'Every tree has room for one more thoughtful surprise.'}
            </p>
          </div>
          <div className="section-actions">
            {myTree && (
              <button
                className="secondary compact"
                onClick={() => share(myTree)}
              >
                {copied ? <Check size={15} /> : <Share2 size={15} />}{' '}
                {copied ? 'Copied' : 'Share tree'}
              </button>
            )}
            <button
              className="primary compact"
              onClick={() =>
                user
                  ? myTree
                    ? setTab('mytree')
                    : setShowCreate(true)
                  : signIn()
              }
            >
              <Plus size={16} /> New tree
            </button>
          </div>
        </div>
        {notice && (
          <div className="notice" role="status">
            {notice}
            <button onClick={() => setNotice('')}>
              <X size={14} />
            </button>
          </div>
        )}
        {tab === 'mytree' && myTree ? (
          <div className="my-tree-card">
            <div className="mini-tree">🎄</div>
            <div className="my-tree-info">
              <span className="eyebrow">YOUR TREE IS GROWING</span>
              <h3>{myTree.title}</h3>
              <p>{myTree.giftCount} gifts waiting to make you smile.</p>
              <div className="my-tree-actions">
                <button className="text-link" onClick={() => openTree(myTree)}>
                  Open your tree <ArrowUpRight size={15} />
                </button>
                <button className="text-link" onClick={() => {
                  setTitle(myTree.title);
                  setDraftCustomization(myTree.customization || DEFAULT_CUSTOMIZATION);
                  setShowCustomize(true);
                }}>
                  Personalize <SparkleIcon size={14} />
                </button>
              </div>
            </div>
            <div className="tree-date">Created {fmt(myTree.createdAt)}</div>
          </div>
        ) : null}
        <div className="tree-grid">
          {(tab === 'mytree'
            ? trees.filter(t => t.ownerId === user?.userId)
            : trees
          ).map((tree, i) => (
            <article
              className="tree-card"
              key={tree.id}
              onClick={() => openTree(tree)}
            >
              <div className={'card-art card-' + (i % 4)}>
                <div className="card-snow">✳　·　✧　·　✳</div>
                <div className="card-tree">🎄</div>
                <div className="card-gift">🎁</div>
                <span className="gift-count">
                  <Gift size={13} /> {tree.giftCount}
                </span>
              </div>
              <div className="card-body">
                <div>
                  <h3>{tree.title}</h3>
                  <p>By {tree.ownerName}</p>
                </div>
                <ArrowUpRight size={17} />
              </div>
            </article>
          ))}
          {trees.length === 0 && (
            <div className="empty-state">
              <div>✧</div>
              <h3>The first tree is waiting.</h3>
              <p>Start the campus garden by creating yours.</p>
              <button
                className="primary compact"
                onClick={() => (user ? setShowCreate(true) : signIn())}
              >
                <Plus size={15} /> Plant the first tree
              </button>
            </div>
          )}
        </div>
      </section>
      <footer>
        <a className="brand" href="#">
          <span className="brand-mark">✳</span> FUADSI <b>WINTER</b>
        </a>
        <span>
          Made with a little extra kindness.{' '}
          <Heart size={13} fill="currentColor" />
        </span>
        <span>© 2026 FUADSI community</span>
      </footer>
      {(showCreate || showCustomize || showGift || activeTree) && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setShowCreate(false);
            setShowCustomize(false);
            setShowGift(false);
            setActiveTree(null);
          }}
        >
          <section className="modal" onClick={e => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => {
                setShowCreate(false);
                setShowGift(false);
                setActiveTree(null);
              }}
            >
              <X size={18} />
            </button>
            {showCreate || showCustomize ? (
              <>
                <div className="modal-icon">🎄</div>
                <span className="eyebrow">MAKE IT YOURS</span>
                <h2>{showCustomize ? 'Personalize your tree' : 'Create your tree'}</h2>
                <p>Choose the colours and details that make your tree feel like yours. You can change them later.</p>
                <form onSubmit={showCustomize ? updateTree : createTree}>
                  <label>Tree name</label>
                  <input
                    autoFocus
                    maxLength={48}
                    placeholder="e.g. Daniel's little corner"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                  />
                  <label>Tree colour</label>
                  <select value={draftCustomization.treeColor} onChange={e => setDraftCustomization({ ...draftCustomization, treeColor: e.target.value })}>
                    <option value="#237b59">Evergreen</option>
                    <option value="#315b49">Forest green</option>
                    <option value="#285f73">Winter teal</option>
                    <option value="#76518f">Royal purple</option>
                    <option value="#9b5c3d">Warm cedar</option>
                  </select>
                  <label>Light colour</label>
                  <select value={draftCustomization.lightColor} onChange={e => setDraftCustomization({ ...draftCustomization, lightColor: e.target.value })}>
                    <option value="#f2c94c">Golden</option>
                    <option value="#f5f0d8">Warm white</option>
                    <option value="#e85d5d">Ruby red</option>
                    <option value="#5e9fe8">Ice blue</option>
                    <option value="#f28bb8">Soft pink</option>
                  </select>
                  <label>Ornament colour</label>
                  <select value={draftCustomization.ornamentColor} onChange={e => setDraftCustomization({ ...draftCustomization, ornamentColor: e.target.value })}>
                    <option value="#c98543">Gingerbread</option>
                    <option value="#e85d5d">Crimson</option>
                    <option value="#5e9fe8">Blue</option>
                    <option value="#f2c94c">Gold</option>
                    <option value="#f28bb8">Pink</option>
                  </select>
                  <label>Tree topper</label>
                  <select value={draftCustomization.topperColor} onChange={e => setDraftCustomization({ ...draftCustomization, topperColor: e.target.value })}>
                    <option value="#e6bd55">Gold</option>
                    <option value="#f5f0d8">Pearl</option>
                    <option value="#e85d5d">Ruby</option>
                    <option value="#5e9fe8">Ice blue</option>
                  </select>
                  <label className="toggle-label">
                    <input type="checkbox" checked={draftCustomization.snowEnabled} onChange={e => setDraftCustomization({ ...draftCustomization, snowEnabled: e.target.checked })} /> Add falling snow
                  </label>
                  <div className="custom-preview"><TreeScene customization={draftCustomization} /></div>
                  <button className="primary full" disabled={busy || !title.trim()}>
                    {busy ? 'Saving…' : showCustomize ? 'Save my design' : 'Create my tree'} <ArrowUpRight size={16} />
                  </button>
                </form>
              </>
            ) : showGift && activeTree ? (
              <>
                <div className="modal-icon">🎁</div>
                <span className="eyebrow">A LITTLE SURPRISE</span>
                <h2>Leave a gift</h2>
                <p>
                  For <b>{activeTree.ownerName}</b>. A kind message is the best
                  wrapping.
                </p>
                <form onSubmit={sendGift}>
                  <label>
                    Your name <small>(optional)</small>
                  </label>
                  <input
                    maxLength={40}
                    placeholder={user?.name || 'A FUADSI friend'}
                    value={senderName}
                    onChange={e => setSenderName(e.target.value)}
                  />
                  <label>Your message</label>
                  <textarea
                    required
                    maxLength={400}
                    rows={4}
                    placeholder="A little something to make your day…"
                    value={giftMessage}
                    onChange={e => setGiftMessage(e.target.value)}
                  />
                  <button
                    className="primary full"
                    disabled={busy || !giftMessage.trim()}
                  >
                    {busy ? 'Sending…' : 'Send this gift'} <Gift size={16} />
                  </button>
                </form>
              </>
            ) : activeTree ? (
              <>
                <div className="modal-icon">🎄</div>
                <span className="eyebrow">A TREE IN THE GARDEN</span>
                <h2>{activeTree.title}</h2>
                <p>
                  By {activeTree.ownerName} · {activeTree.giftCount} gifts
                </p>
                <div className="tree-preview"><TreeScene customization={activeTree.customization || DEFAULT_CUSTOMIZATION} /></div>
                <div className="gift-list">
                  {gifts.length ? (
                    gifts.map(g => (
                      <div className="gift-row" key={g.id}>
                        <span>🎁</span>
                        <div>
                          <b>{g.opened ? g.senderName : 'A little mystery'}</b>
                          <p>
                            {g.opened
                              ? g.message
                              : 'A gift is waiting to be opened.'}
                          </p>
                          <small>
                            {g.opened ? 'Opened' : 'Opens ' + fmt(g.openAt)}
                          </small>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="no-gifts">
                      No gifts yet. You could be the first.
                    </p>
                  )}
                </div>
                <button
                  className="primary full"
                  onClick={() => {
                    if (!user) {
                      signIn();
                      return;
                    }
                    setShowGift(true);
                  }}
                >
                  <Gift size={16} /> Leave a gift
                </button>
                <button
                  className="secondary full"
                  onClick={() => share(activeTree)}
                >
                  <Copy size={15} /> Copy tree link
                </button>
              </>
            ) : null}
          </section>
        </div>
      )}
    </main>
  );
}
export default App;
