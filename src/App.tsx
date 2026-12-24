import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, OrbitControls, Sparkles } from '@react-three/drei';
import { auth, ws, notifications as pushNotifications } from '@appdeploy/client';
import { api } from './winterApi';
import { completeGoogleSignIn, getAuthProviders, getCurrentUser, signInEmail, signInGoogle, signOutWinter, signUpEmail } from './winterAuth';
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
import { CelebrationScene, celebrationLabel, type CelebrationType } from './CelebrationStudio';

type TreeCustomization = {
  treeColor: string;
  lightColor: string;
  ornamentColor: string;
  topperColor: string;
  snowEnabled: boolean;
};
const DEFAULT_CUSTOMIZATION: TreeCustomization = {
  treeColor: '#1d6548',
  lightColor: '#f5d986',
  ornamentColor: '#c9954f',
  topperColor: '#d9b45a',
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
  visibility?: 'public' | 'unlisted' | 'private'; allowGifts?: boolean; anonymousGifts?: boolean; showGiftWall?: boolean;
};
type GiftRecord = {
  id: string;
  senderName: string;
  message?: string;
  opened: boolean;
  canOpen?: boolean;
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
function TreeModel({ customization, explodeProgress }: { customization: TreeCustomization; explodeProgress: number }) {
  const tierRefs = useRef<Array<THREE.Group | null>>([]);
  const decorationRefs = useRef<Array<THREE.Group | null>>([]);
  const topperRef = useRef<THREE.Group | null>(null);
  const giftRefs = useRef<Array<THREE.Group | null>>([]);
  const easedProgress = useRef(0);

  const lights = useMemo(() => Array.from({ length: 54 }, (_, i) => {
    const y = 0.62 + (i / 54) * 2.62;
    const angle = i * 2.399;
    const radius = Math.max(0.2, 1.48 * (1 - (y - 0.5) / 3.7));
    return { y, angle, radius, color: customization.lightColor, tier: Math.min(4, Math.floor((y - 0.5) / 0.62)) };
  }), [customization.lightColor]);

  const ornaments = useMemo(() => Array.from({ length: 27 }, (_, i) => {
    const y = 0.68 + ((i * 7) % 27) / 27 * 2.48;
    const angle = i * 2.4 + 0.35;
    const radius = Math.max(0.2, 1.4 * (1 - (y - 0.5) / 3.55));
    return {
      position: [Math.cos(angle) * radius, y, Math.sin(angle) * radius] as [number, number, number],
      color: i % 4 === 0 ? '#a72e29' : i % 4 === 1 ? customization.ornamentColor : i % 4 === 2 ? '#e2c16d' : '#f3e8cb',
      tier: Math.min(4, Math.floor((y - 0.5) / 0.62)),
      size: i % 5 === 0 ? 0.12 : 0.09,
    };
  }), [customization.ornamentColor]);

  const starShape = useMemo(() => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 === 0 ? 0.34 : 0.15;
      const angle = Math.PI / 2 + i * Math.PI / 5;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);

  useFrame((state, delta) => {
    easedProgress.current = THREE.MathUtils.damp(easedProgress.current, explodeProgress, 5.5, delta);
    const progress = easedProgress.current;

    tierRefs.current.forEach((group, index) => {
      if (!group) return;
      group.position.y = THREE.MathUtils.damp(group.position.y, 0.48 + index * 0.55 + index * 0.43 * progress, 7, delta);
      group.position.x = THREE.MathUtils.damp(group.position.x, index * 0.025 * progress, 7, delta);
    });

    decorationRefs.current.forEach(group => {
      if (!group) return;
      const baseY = Number(group.userData.baseY || 0);
      const tier = Number(group.userData.tier || 0);
      group.position.y = THREE.MathUtils.damp(group.position.y, baseY + tier * 0.43 * progress, 7, delta);
    });

    if (topperRef.current) {
      topperRef.current.position.y = THREE.MathUtils.damp(topperRef.current.position.y, 3.42 + 1.25 * progress, 7, delta);
    }

    giftRefs.current.forEach((group, index) => {
      if (!group) return;
      const direction = index === 0 ? -1 : 1;
      group.position.x = THREE.MathUtils.damp(group.position.x, direction * (0.95 + 0.42 * progress), 7, delta);
      group.position.z = THREE.MathUtils.damp(group.position.z, 0.42 + 0.2 * progress, 7, delta);
    });

    state.camera.position.x = THREE.MathUtils.damp(state.camera.position.x, Math.sin(state.clock.elapsedTime * 0.11) * 0.06, 2, delta);
  });

  return (
    <group position={[0, -1.05, 0]}>
      <mesh position={[0, -0.1, 0]}>
        <cylinderGeometry args={[0.14, 0.2, 1.05, 16]} />
        <meshStandardMaterial color="#765033" roughness={0.95} />
      </mesh>

      {Array.from({ length: 5 }, (_, n) => (
        <group key={n} ref={el => { tierRefs.current[n] = el; }} position={[0, 0.48 + n * 0.55, 0]}>
          <mesh rotation={[0, n * 0.16, 0]}>
            <coneGeometry args={[1.62 - n * 0.255, 1.42, 20, 2]} />
            <meshStandardMaterial color={customization.treeColor} roughness={0.82} metalness={0.025} />
          </mesh>
          <mesh position={[0, -0.43, 0]} rotation={[0, n * 0.16, 0]}>
            <coneGeometry args={[1.62 - n * 0.255, 0.25, 20, 1]} />
            <meshStandardMaterial color={customization.treeColor} roughness={0.88} />
          </mesh>
        </group>
      ))}

      {lights.map((light, i) => (
        <group
          key={'light-' + i}
          ref={el => { decorationRefs.current[i] = el; }}
          position={[Math.cos(light.angle) * light.radius, light.y, Math.sin(light.angle) * light.radius]}
          userData={{ baseY: light.y, tier: light.tier }}
        >
          <mesh>
            <sphereGeometry args={[0.052, 12, 10]} />
            <meshStandardMaterial color={light.color} emissive={light.color} emissiveIntensity={1.8} roughness={0.22} />
          </mesh>
        </group>
      ))}

      {ornaments.map((ornament, i) => (
        <group
          key={'ornament-' + i}
          ref={el => { decorationRefs.current[lights.length + i] = el; }}
          position={ornament.position}
          userData={{ baseY: ornament.position[1], tier: ornament.tier }}
        >
          <mesh>
            <sphereGeometry args={[ornament.size, 16, 14]} />
            <meshStandardMaterial color={ornament.color} metalness={0.55} roughness={0.22} />
          </mesh>
          <mesh position={[0, ornament.size * 0.9, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.035, 8]} />
            <meshStandardMaterial color="#d9b45a" metalness={0.7} roughness={0.25} />
          </mesh>
        </group>
      ))}

      <group ref={topperRef} position={[0, 3.42, 0.03]}>
        <mesh geometry={starShape}>
          <meshStandardMaterial color={customization.topperColor} emissive={customization.topperColor} emissiveIntensity={0.55} metalness={0.62} roughness={0.22} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, -0.24, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.28, 10]} />
          <meshStandardMaterial color="#a47a37" metalness={0.5} />
        </mesh>
      </group>

      <group ref={el => { giftRefs.current[0] = el; }} position={[-0.95, -0.34, 0.42]} rotation={[0, -0.25, 0]}>
        <mesh><boxGeometry args={[0.48, 0.43, 0.42]} /><meshStandardMaterial color="#a72e29" roughness={0.4} /></mesh>
        <mesh position={[0, 0.22, 0]}><boxGeometry args={[0.52, 0.07, 0.46]} /><meshStandardMaterial color="#d9b45a" metalness={0.45} /></mesh>
        <mesh><boxGeometry args={[0.07, 0.48, 0.44]} /><meshStandardMaterial color="#e6c36b" metalness={0.3} /></mesh>
      </group>
      <group ref={el => { giftRefs.current[1] = el; }} position={[0.95, -0.37, 0.3]} rotation={[0, 0.3, 0]}>
        <mesh><boxGeometry args={[0.38, 0.34, 0.36]} /><meshStandardMaterial color="#d9b45a" roughness={0.38} /></mesh>
        <mesh position={[0, 0.18, 0]}><boxGeometry args={[0.42, 0.06, 0.4]} /><meshStandardMaterial color="#a72e29" /></mesh>
        <mesh><boxGeometry args={[0.06, 0.38, 0.38]} /><meshStandardMaterial color="#a72e29" /></mesh>
      </group>

      {customization.snowEnabled && <Sparkles count={34} scale={[4.4, 4.8, 4]} size={1.8} speed={0.18} color="#fff7e6" />}
    </group>
  );
}

function TreeScene({ customization = DEFAULT_CUSTOMIZATION, scrollDriven = false, showControls = false }: { customization?: TreeCustomization; scrollDriven?: boolean; showControls?: boolean }) {
  const [explodeProgress, setExplodeProgress] = useState(0);
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const exploded = explodeProgress >= 0.5;

  useEffect(() => {
    if (!scrollDriven) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const section = sceneRef.current?.closest('.experience-section');
        if (!section) return;
        const rect = section.getBoundingClientRect();
        const travel = Math.max(1, rect.height - window.innerHeight);
        const progress = THREE.MathUtils.clamp(-rect.top / travel, 0, 1);
        setExplodeProgress(progress);
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [scrollDriven]);

  return (
    <div className={'scene' + (scrollDriven ? ' scene-scroll-driven' : '')} ref={sceneRef}>
      <Canvas
        camera={{ position: [0, 2.1, 8.5], fov: 38 }}
        dpr={typeof window !== 'undefined' && window.innerWidth < 640 ? 0.75 : 1.1}
        gl={{ antialias: typeof window === 'undefined' || window.innerWidth >= 640, alpha: true, powerPreference: 'low-power' }}
      >
        <ambientLight intensity={1.35} />
        <hemisphereLight args={['#fff8e8', '#5b6c58', 0.85]} />
        <directionalLight position={[4, 7, 5]} intensity={2.15} />
        <pointLight position={[-4, 2, 3]} color="#ffe2a8" intensity={1.3} />
        <Suspense fallback={null}>
          <TreeModel customization={customization} explodeProgress={explodeProgress} />
        </Suspense>
        <OrbitControls
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          minDistance={6.5}
          maxDistance={11}
          minPolarAngle={0.85}
          maxPolarAngle={1.75}
          autoRotate={typeof window === 'undefined' || window.innerWidth >= 640}
          autoRotateSpeed={0.18}
        />
      </Canvas>
      {scrollDriven ? (
        <div className="scene-scroll-caption">
          <span>{explodeProgress > 0.78 ? 'THE DETAILS, REVEALED' : explodeProgress > 0.24 ? 'EVERY LAYER HAS A PLACE' : 'ONE TREE, MANY LITTLE DETAILS'}</span>
          <div className="scroll-progress-track"><i style={{ transform: 'scaleX(' + explodeProgress + ')' }} /></div>
          <small>Scroll to explore · Scroll back to bring it together</small>
        </div>
      ) : showControls ? (
        <>
          <div className="scene-controls">
            <button className="explode-control" onClick={() => setExplodeProgress(exploded ? 0 : 1)}>
              {exploded ? 'Reassemble tree' : 'Explore exploded view'}
            </button>
            <label className="explode-slider">
              <span>Assembled</span>
              <input aria-label="Tree exploded view" type="range" min="0" max="100" value={Math.round(explodeProgress * 100)} onChange={event => setExplodeProgress(Number(event.target.value) / 100)} />
              <span>Exploded</span>
            </label>
          </div>
          <div className="scene-hint"><span>✦</span> Drag to rotate · Slide to separate the layers</div>
        </>
      ) : null}
    </div>
  );
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [legacyLinked, setLegacyLinked] = useState(false);
  const [legacySession, setLegacySession] = useState(false);
  const [legacyLinking, setLegacyLinking] = useState(false);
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
  const [tab, setTab] = useState<'discover' | 'mytree' | 'activities'>('discover');
  const [activities, setActivities] = useState<any>({ events: [], trees: [], receivedGifts: [], sentGifts: [], notes: [] });
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [eventType, setEventType] = useState<CelebrationType>('campus');
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [revealedGift, setRevealedGift] = useState<{ senderName: string; message: string } | null>(null);
  const [countdown, setCountdown] = useState('');
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [pushState, setPushState] = useState('');
  const [visibility, setVisibility] = useState<'public'|'unlisted'|'private'>('public');
  const [allowGifts, setAllowGifts] = useState(true);
  const [anonymousGifts, setAnonymousGifts] = useState(false);
  const [showGiftWall, setShowGiftWall] = useState(true);
  const [events, setEvents] = useState<any[]>([]);
  const [showEventForm, setShowEventForm] = useState(false);
  const [eventTitle, setEventTitle] = useState(''); const [eventDate, setEventDate] = useState(''); const [eventVenue, setEventVenue] = useState(''); const [eventDetails, setEventDetails] = useState('');
  const wsRef = useRef<ReturnType<typeof ws.connect> | null>(null);
  useEffect(() => {
    let mounted = true;
    const initialize = async () => {
      try {
        await completeGoogleSignIn();
        let current = await getCurrentUser();
        const legacyUser = await auth.getUser().catch(() => null);

        if (
          sessionStorage.getItem('winter_link_legacy') === '1' &&
          current?.user &&
          legacyUser
        ) {
          const legacyToken = await auth.getAccessToken();
          if (legacyToken) {
            await api.post('/api/account/link-legacy', {
              legacyToken: 'Bearer ' + legacyToken,
            });
            sessionStorage.removeItem('winter_link_legacy');
            current = await getCurrentUser();
            if (mounted) setNotice('Your previous tree and account data have been restored.');
          }
        }

        let providers = { google: false };
        try {
          providers = await getAuthProviders();
        } catch {
          // Email/password sign-in remains available if provider discovery is unavailable.
        }

        if (mounted) {
          setUser(current?.user || null);
          setLegacyLinked(current?.legacyLinked === true);
          setLegacySession(Boolean(legacyUser));
          setGoogleEnabled(providers.google);
        }
      } catch (e) {
        if (mounted) setNotice(e instanceof Error ? e.message : 'Could not restore your account.');
      } finally {
        if (mounted) setAuthReady(true);
      }
    };

    void initialize();
    return () => {
      mounted = false;
    };
  }, []);
  const load = async () => {
    try {
      const r = await api.get('/api/trees'); const list = (r.data?.trees || []) as TreeRecord[]; setTrees(list);
      if (user) { try { const own = await api.get('/api/my-tree'); setMyTree(own.data?.tree || null); } catch { setMyTree(null); } }
      try { const ev = await api.get('/api/events'); setEvents(ev.data?.events || []); } catch { setEvents([]); }
      if (user) { try { const activity = await api.get('/api/activities'); setActivities(activity.data || { events: [], trees: [], receivedGifts: [], sentGifts: [] }); } catch { setActivities({ events: [], trees: [], receivedGifts: [], sentGifts: [] }); } }
      const eventId = new URLSearchParams(window.location.search).get('event');
      if (eventId) { const matchingEvent = (events.length ? events : (await api.get('/api/events')).data?.events || []).find((item: any) => item.id === eventId); if (matchingEvent) setSelectedEvent(matchingEvent); }
      const sharedSlug = new URLSearchParams(window.location.search).get('tree');
      let sharedTree = sharedSlug ? list.find(t => t.slug === sharedSlug) : null;
      if (sharedSlug && !sharedTree) { try { const shared = await api.get('/api/trees/slug/' + encodeURIComponent(sharedSlug)); sharedTree = shared.data?.tree || null; } catch { sharedTree = null; } }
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
    void loadNotifications();
    const poll = window.setInterval(() => {
      if (active) void loadNotifications();
    }, 30000);

    let connection: ReturnType<typeof ws.connect> | null = null;
    if (legacyLinked && legacySession) {
      connection = ws.connect();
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
      void connection.ready.then(async () => {
        if (!active || !connection?.connectionId) return;
        await api.post('/api/subscriptions', {
          entity_type: 'user',
          entity_id: user.userId,
          connection_id: connection.connectionId,
        });
      }).catch(() => {
        if (active) setNotice('Live gift alerts are temporarily unavailable. Your inbox will still refresh automatically.');
      });
    }

    return () => {
      active = false;
      window.clearInterval(poll);
      if (connection) connection.disconnect();
      if (wsRef.current === connection) wsRef.current = null;
    };
  }, [authReady, user?.userId, legacyLinked, legacySession]);
  useEffect(() => {
    const openingAt = new Date('2026-12-25T00:00:00+01:00').getTime();
    const updateCountdown = () => {
      const remaining = Math.max(0, openingAt - Date.now());
      const hours = Math.floor(remaining / 3600000);
      const minutes = Math.floor((remaining % 3600000) / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      setCountdown(remaining === 0 ? 'Gifts are open' : [hours, minutes, seconds].map(n => String(n).padStart(2, '0')).join(':'));
    };
    updateCountdown();
    const t = setInterval(updateCountdown, 1000);
    return () => clearInterval(t);
  }, []);
  const enablePush = async () => {
    if (!legacyLinked || !legacySession) {
      setPushState('Link your previous account first to enable device push alerts. Your in-app inbox still refreshes automatically.');
      return;
    }
    try {
      const env = await pushNotifications.getEnvironment();
      if (!env.isSupported) { setPushState('Push alerts are not supported in this browser.'); return; }
      await pushNotifications.subscribe();
      setPushState('Push alerts enabled on this device.');
    } catch (e) { setPushState(e instanceof Error ? e.message : 'Could not enable push alerts.'); }
  };
  const signIn = () => {
    setAuthMode('signin');
    setAuthError('');
    setShowAuth(true);
  };
  const submitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setAuthError('');
    try {
      const current = authMode === 'signup'
        ? await signUpEmail(authName, authEmail, authPassword)
        : await signInEmail(authEmail, authPassword);
      setUser(current.user);
      setLegacyLinked(current.legacyLinked);
      setAuthPassword('');
      setShowAuth(false);
      setNotice(authMode === 'signup' ? 'Your student account is ready.' : 'Welcome back.');
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Could not sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  const beginGoogleSignIn = async () => {
    setBusy(true);
    setAuthError('');
    try {
      await signInGoogle();
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Google sign-in could not start.');
      setBusy(false);
    }
  };
  const linkLegacyAccount = async () => {
    setLegacyLinking(true);
    try {
      const legacyUser = await auth.getUser();
      if (!legacyUser) {
        sessionStorage.setItem('winter_link_legacy', '1');
        await auth.signInWithRedirect();
        return;
      }
      const legacyToken = await auth.getAccessToken();
      if (!legacyToken) throw new Error('Your previous account session could not be restored.');
      await api.post('/api/account/link-legacy', {
        legacyToken: 'Bearer ' + legacyToken,
      });
      sessionStorage.removeItem('winter_link_legacy');
      const current = await getCurrentUser();
      if (current) {
        setUser(current.user);
        setLegacyLinked(current.legacyLinked);
        setLegacySession(true);
      }
      setNotice('Your previous tree and account data are now linked.');
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Could not link the previous account.');
    } finally {
      setLegacyLinking(false);
    }
  };
  const createTree = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      const r = await api.post('/api/trees', { title: title.trim(), customization: draftCustomization, visibility, allowGifts, anonymousGifts, showGiftWall });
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
        customization: draftCustomization, visibility, allowGifts, anonymousGifts, showGiftWall,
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
  const createEvent = async (e: React.FormEvent) => { e.preventDefault(); if (!eventTitle.trim() || !eventDate || !eventVenue.trim()) return; try { await api.post('/api/events',{title:eventTitle.trim(),startsAt:new Date(eventDate).toISOString(),venue:eventVenue.trim(),details:eventDetails.trim(),type:eventType}); setEventTitle('');setEventDate('');setEventVenue('');setEventDetails('');setEventType('campus');setShowEventForm(false);const r=await api.get('/api/events');setEvents(r.data?.events||[]);if(user){const a=await api.get('/api/activities');setActivities(a.data||activities);}setNotice('Your celebration is live. Share it with your people.'); } catch(e){setNotice(e instanceof Error?e.message:'Could not add event.');} };
  const deleteEvent = async (id:string) => { try { await api.delete('/api/events/'+id);setEvents(events.filter(ev=>ev.id!==id)); } catch(e){setNotice(e instanceof Error?e.message:'Could not remove event.');} };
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
  const reportTree = async (tree: TreeRecord) => {
    if (!user) { await signIn(); return; }
    const reason = window.prompt('Why are you reporting this tree? (Spam, harassment, inappropriate content, other)');
    if (!reason?.trim()) return;
    const details = window.prompt('Add details (optional)') || '';
    try {
      await api.post('/api/reports', { treeId: tree.id, reason, details });
      setNotice('Report submitted. It has been saved for moderation review.');
      setActiveTree(null);
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Could not submit report.'); }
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
  const shareToWhatsApp = (message: string, url: string) => {
    const text = message + '\\n' + url;
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener,noreferrer');
    setNotice('Opening WhatsApp with your share link.');
  };
  const share = async (tree: TreeRecord) => {
    const url = location.origin + location.pathname + '?tree=' + encodeURIComponent(tree.slug);
    shareToWhatsApp('Come and leave a little joy on ' + tree.title + ' on FUADSI Winter 🎁', url);
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* WhatsApp already has the link. */ }
  };
  const shareEvent = (event: any) => {
    const url = location.origin + location.pathname + '?event=' + encodeURIComponent(event.id);
    shareToWhatsApp('You are invited: ' + event.title + ' on FUADSI Winter ' + celebrationLabel(event.type || 'campus') + ' 📅', url);
  };
  const createNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    try {
      await api.post('/api/notes', { title: noteTitle.trim(), content: noteContent.trim() });
      setNoteTitle(''); setNoteContent('');
      const result = await api.get('/api/activities'); setActivities(result.data || activities);
      setNotice('Your note has been saved. Share it whenever you like.');
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Could not save your note.'); }
  };
  const shareNote = (note: any) => shareToWhatsApp(note.title + '\\n\\n' + note.content, location.origin + location.pathname);
  const openGift = async (gift: GiftRecord) => {
    if (!activeTree) return;
    try {
      const result = await api.post('/api/gifts/' + gift.id + '/open', {});
      setRevealedGift({ senderName: result.data.senderName || gift.senderName, message: result.data.message || '' });
      await openTree(activeTree);
      if (user) { const a = await api.get('/api/activities'); setActivities(a.data || activities); }
    } catch (e) { setNotice(e instanceof Error ? e.message : 'That gift could not be opened.'); }
  };
  const fmt = (date: string) =>
    new Date(date).toLocaleDateString('en', { month: 'short', day: 'numeric' });
  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#">
          <img className="university-crest" src="https://portal.fuadsi.edu.ng/assets/images/logo/logo.png" alt="FUADSI university crest" /> <span>FUADSI Winter</span>
        </a>
        <nav>
          <button
            className={tab === 'discover' ? 'nav-active' : ''}
            onClick={() => { setTab('discover'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          >
            Discover
          </button>
          <button
            className={tab === 'mytree' ? 'nav-active' : ''}
            onClick={() => { setTab('mytree'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          >
            My tree
          </button>
          {user && <button className={tab === 'activities' ? 'nav-active' : ''} onClick={() => { setTab('activities'); window.scrollTo({ top: 0, behavior: 'smooth' }); void api.get('/api/activities').then(r => setActivities(r.data || activities)).catch(() => {}); }}>My activities</button>}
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
              <button className="push-enable" onClick={enablePush} title="Enable alerts when the app is closed"><Bell size={14}/> Alerts</button>
              {!legacyLinked && <button className="push-enable" onClick={linkLegacyAccount} disabled={legacyLinking}>{legacyLinking ? "Linking…" : "Restore old tree"}</button>}
              <span className="avatar">
                {(user.name || user.email || 'F').slice(0, 1).toUpperCase()}
              </span>
              <button
                className="icon-button"
                title="Sign out"
                onClick={async () => {
                  await signOutWinter();
                  await auth.signOut().catch(() => {});
                  setUser(null);
                  setMyTree(null);
                  setNotifications([]);
                  setShowNotifications(false);
                  setLegacyLinked(false);
                  setLegacySession(false);
                  setAuthMode('signin');
                  setShowAuth(true);
                }}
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
      <section className="hero" style={{ display: tab === 'discover' ? undefined : 'none' }}>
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
                  <div className="hero-proof"><span className="proof-dots"><i/><i/><i/><i/></span><span>{trees.length} {trees.length === 1 ? 'tree' : 'trees'} growing across FUADSI</span></div><div className="countdown-note"><span>🎁</span><div><small>GIFTS OPEN IN</small><strong>{countdown}</strong></div></div>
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
      <section className="experience-section" style={{ display: tab === 'discover' ? undefined : 'none' }}>
        <div className="experience-sticky">
          <div className="experience-copy"><div className="eyebrow">THE FUADSI WINTER EXPERIENCE</div><h2>A little wonder,<br/><em>layer by layer.</em></h2><p>Keep scrolling to see the tree open up. Every branch, light and ornament finds its place. Scroll back and watch it come together again.</p></div>
          <div className="experience-art"><TreeScene customization={DEFAULT_CUSTOMIZATION} scrollDriven /></div>
        </div>
      </section>
      <section className="ticker" style={{ display: tab === 'discover' ? undefined : 'none' }}>
        <div>
          <Snowflake size={15} /> KINDNESS LOOKS GOOD ON EVERYONE <span>✳</span>{' '}
          ONE CAMPUS, MANY LITTLE SURPRISES <span>✳</span> MADE FOR FUADSI{' '}
          <span>✳</span> KINDNESS LOOKS GOOD ON EVERYONE <span>✳</span>
        </div>
      </section>
      <section className="events-section" style={{ display: tab === 'discover' ? undefined : 'none' }}><div className="section-head"><div><div className="eyebrow">CAMPUS CALENDAR</div><h2>What’s happening at FUADSI</h2><p>Share a gathering, celebration or campus activity.</p></div>{user && <button className="secondary compact" onClick={()=>setShowEventForm(!showEventForm)}><Plus size={15}/> Add event</button>}</div>{showEventForm && <form className="event-form" onSubmit={createEvent}><input required maxLength={70} placeholder="Event name" value={eventTitle} onChange={e=>setEventTitle(e.target.value)}/><label className="event-type-label">Choose its celebration theme<select value={eventType} onChange={e=>setEventType(e.target.value as CelebrationType)}><option value="campus">Campus celebration</option><option value="new-year">New Year</option><option value="birthday">Birthday</option><option value="graduation">Graduation</option><option value="valentines">Valentine’s Day</option><option value="christmas">Christmas</option><option value="custom">Custom occasion</option></select></label><div className="event-theme-preview"><CelebrationScene type={eventType} compact/><span>{celebrationLabel(eventType)} theme preview</span></div><input required type="datetime-local" value={eventDate} onChange={e=>setEventDate(e.target.value)}/><input required maxLength={90} placeholder="Venue" value={eventVenue} onChange={e=>setEventVenue(e.target.value)}/><textarea maxLength={300} placeholder="Details (optional)" value={eventDetails} onChange={e=>setEventDetails(e.target.value)}/><button className="primary compact">Publish celebration</button></form>}<div className="event-grid">{events.map(ev=><article className="event-card themed-event-card" key={ev.id}><div className="event-card-art"><CelebrationScene type={(ev.type || 'campus') as CelebrationType} compact/></div><span className="eyebrow">{celebrationLabel(ev.type || 'campus')} · {new Date(ev.startsAt).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})}</span><h3>{ev.title}</h3><p>{ev.venue}</p>{ev.details&&<small>{ev.details}</small>}<div className="event-card-actions"><button className="text-link" onClick={()=>setSelectedEvent(ev)}>View celebration <ArrowUpRight size={14}/></button><button className="text-link" onClick={()=>shareEvent(ev)}><Share2 size={14}/> WhatsApp</button>{ev.createdBy===user?.userId&&<button className="report-link" onClick={()=>deleteEvent(ev.id)}>Remove</button>}</div></article>)}{events.length===0&&<p className="no-events">No campus celebrations posted yet.</p>}</div></section>
      <section className="discover-section" id="discover" style={{ display: tab === 'discover' ? undefined : 'none' }}>
        <div className="tree-search"><input aria-label="Search students and trees" placeholder="Search students or trees" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />{pushState && <span role="status">{pushState}</span>}</div>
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
            {myTree && myTree.visibility !== 'private' && (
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
                  setVisibility(myTree.visibility || 'public'); setAllowGifts(myTree.allowGifts !== false); setAnonymousGifts(myTree.anonymousGifts === true); setShowGiftWall(myTree.showGiftWall !== false);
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
          ).filter(tree => (tree.title + ' ' + tree.ownerName).toLowerCase().includes(searchTerm.toLowerCase())).map((tree, i) => (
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
      {tab === 'activities' && (
        <section className="activities-page">
          <div className="mytree-heading"><div className="eyebrow">YOUR FUADSI WINTER HISTORY</div><h1>My activities</h1><p>Your celebrations, posts and little moments in one place.</p></div>
          {!user ? <div className="mytree-empty"><h2>Sign in to see your activities</h2><button className="primary" onClick={signIn}>Sign in</button></div> : <>
            <div className="activity-summary"><div><strong>{activities.events?.length || 0}</strong><span>Celebrations created</span></div><div><strong>{activities.trees?.length || 0}</strong><span>Personal corners</span></div><div><strong>{activities.receivedGifts?.length || 0}</strong><span>Gifts received</span></div></div>
            <div className="activity-group"><h2>Write a note</h2><p className="activity-empty">Save a thought, announcement or message. You can share it directly to WhatsApp.</p><form className="personal-note-form" onSubmit={createNote}><input required maxLength={80} placeholder="Give your note a title" value={noteTitle} onChange={e=>setNoteTitle(e.target.value)}/><textarea required maxLength={1200} rows={4} placeholder="Write something worth sharing…" value={noteContent} onChange={e=>setNoteContent(e.target.value)}/><button className="primary compact" disabled={!noteTitle.trim() || !noteContent.trim()}><Plus size={14}/> Save note</button></form></div>
            <div className="activity-group"><h2>Your notes</h2>{activities.notes?.length ? activities.notes.map((note: any)=><article className="activity-row note-row" key={note.id}><span className="activity-emoji">📝</span><div><strong>{note.title}</strong><small>{note.content}</small><small>Saved {fmt(note.createdAt)}</small></div><button className="text-link" onClick={()=>shareNote(note)}><Share2 size={14}/> Share</button><button className="text-link" onClick={async()=>{try{await api.delete('/api/notes/'+note.id);const r=await api.get('/api/activities');setActivities(r.data||activities);}catch(e){setNotice(e instanceof Error?e.message:'Could not delete note.');}}}>Delete</button></article>) : <p className="activity-empty">Your saved notes will appear here.</p>}</div>
            <div className="activity-group"><h2>Celebrations you created</h2>{activities.events?.length ? activities.events.map((ev: any)=><article className="activity-row" key={ev.id}><span className="activity-emoji">{ev.type === 'birthday' ? '🎂' : ev.type === 'new-year' ? '🎆' : ev.type === 'graduation' ? '🎓' : ev.type === 'valentines' ? '💝' : ev.type === 'christmas' ? '🎄' : '🎉'}</span><div><strong>{ev.title}</strong><small>{celebrationLabel(ev.type || 'campus')} · {new Date(ev.startsAt).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})}</small></div><button className="text-link" onClick={()=>shareEvent(ev)}><Share2 size={14}/> Share</button></article>) : <p className="activity-empty">You have not created a celebration yet.</p>}</div>
            <div className="activity-group"><h2>Your personal tree</h2>{activities.trees?.length ? activities.trees.map((tree: any)=><article className="activity-row" key={tree.id}><span className="activity-emoji">🎄</span><div><strong>{tree.title}</strong><small>Created {fmt(tree.createdAt)} · {tree.giftCount || 0} gifts</small></div><button className="text-link" onClick={()=>{setTab('mytree');window.scrollTo({top:0,behavior:'smooth'});}}>Open</button></article>) : <p className="activity-empty">No personal tree yet.</p>}</div>
            <div className="activity-group"><h2>Gifts received</h2>{activities.receivedGifts?.length ? activities.receivedGifts.map((gift: any)=><article className="activity-row" key={gift.id}><span className="activity-emoji">🎁</span><div><strong>{gift.opened ? 'Gift opened' : 'A surprise is waiting'}</strong><small>{gift.opened ? 'You revealed this message' : 'Open it from your tree when you are ready'}</small></div></article>) : <p className="activity-empty">No gifts received yet.</p>}</div>
            <div className="activity-group"><h2>Gifts you sent</h2>{activities.sentGifts?.length ? activities.sentGifts.map((gift: any)=><article className="activity-row" key={gift.id}><span className="activity-emoji">💌</span><div><strong>Gift sent</strong><small>{gift.opened ? 'The recipient opened it' : 'Waiting for the recipient to open it'}</small></div></article>) : <p className="activity-empty">You have not sent a gift yet.</p>}</div>
          </>}
        </section>
      )}
      {tab === 'mytree' && (
        <section className="mytree-page">
          <div className="mytree-heading"><div className="eyebrow">YOUR PERSONAL CORNER</div><h1>My tree</h1><p>Your tree, your gifts, your little bit of Christmas.</p></div>
          {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')}><X size={14}/></button></div>}
          {!user ? <div className="mytree-empty"><div className="modal-icon">🎄</div><h2>Sign in to see your tree</h2><p>Your personal Christmas corner will be waiting here.</p><button className="primary" onClick={signIn}>Sign in <ArrowUpRight size={15}/></button></div> : !myTree ? <div className="mytree-empty"><div className="modal-icon">🎄</div><h2>Your tree is waiting</h2><p>Create your own tree and let your friends leave you a little surprise.</p><button className="primary" onClick={() => setShowCreate(true)}><Plus size={16}/> Create my tree</button></div> : <div className="mytree-detail-card"><div className="mytree-tree-preview"><TreeScene customization={myTree.customization || DEFAULT_CUSTOMIZATION}/></div><div className="mytree-detail-copy"><div className="eyebrow">YOUR TREE IS GROWING</div><h2>{myTree.title}</h2><p>{myTree.giftCount} {myTree.giftCount === 1 ? 'gift' : 'gifts'} waiting to make you smile.</p><div className="my-tree-actions"><button className="primary compact" onClick={() => openTree(myTree)}>Open my tree <ArrowUpRight size={15}/></button><button className="secondary compact" onClick={() => { setTitle(myTree.title); setDraftCustomization(myTree.customization || DEFAULT_CUSTOMIZATION); setVisibility(myTree.visibility || 'public'); setAllowGifts(myTree.allowGifts !== false); setAnonymousGifts(myTree.anonymousGifts === true); setShowGiftWall(myTree.showGiftWall !== false); setShowCustomize(true); }}>Personalize <SparkleIcon size={14}/></button>{myTree.visibility !== 'private' && <button className="secondary compact" onClick={() => share(myTree)}>{copied ? <Check size={15}/> : <Share2 size={15}/>} {copied ? 'Copied' : 'Share tree'}</button>}</div></div></div>}
        </section>
      )}
      <footer style={{ display: tab === 'discover' ? undefined : 'none' }}>
        <a className="brand" href="#">
          <img className="university-crest" src="https://portal.fuadsi.edu.ng/assets/images/logo/logo.png" alt="FUADSI university crest" /> <span>FUADSI Winter</span>
        </a>
        <span>
          Made with a little extra kindness.{' '}
          <Heart size={13} fill="currentColor" />
        </span>
        <span>© 2026 FUADSI community</span>
      </footer>
      {(showCreate || showCustomize || showGift || activeTree || selectedEvent) && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setShowCreate(false);
            setShowCustomize(false);
            setShowGift(false);
            setActiveTree(null);
            setSelectedEvent(null);
          }}
        >
          <section className="modal" onClick={e => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => {
                setShowCreate(false);
                setShowGift(false);
                setActiveTree(null);
                setSelectedEvent(null);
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
                    maxLength={24}
                    placeholder="e.g. Daniel's little corner"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                  />
                  <label>Tree visibility</label><select value={visibility} onChange={e=>setVisibility(e.target.value as 'public'|'unlisted'|'private')}><option value="public">Public</option><option value="unlisted">Unlisted (link only)</option><option value="private">Private (only me)</option></select>
                  <label className="toggle-label"><input type="checkbox" checked={allowGifts} onChange={e=>setAllowGifts(e.target.checked)}/> Accept gifts</label><label className="toggle-label"><input type="checkbox" checked={anonymousGifts} onChange={e=>setAnonymousGifts(e.target.checked)}/> Hide sender names</label><label className="toggle-label"><input type="checkbox" checked={showGiftWall} onChange={e=>setShowGiftWall(e.target.checked)}/> Show gift wall</label>
                  <label>Tree colour</label>
                  <select value={draftCustomization.treeColor} onChange={e => setDraftCustomization({ ...draftCustomization, treeColor: e.target.value })}>
                    <option value="#1d6548">Evergreen</option>
                    <option value="#174d38">Forest green</option>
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
                    <option value="#c9954f">Harvest gold</option>
                    <option value="#a72e29">Christmas red</option>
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
            ) : selectedEvent ? (
              <>
                <div className="event-modal-art"><CelebrationScene type={(selectedEvent.type || 'campus') as CelebrationType}/></div>
                <span className="eyebrow">{celebrationLabel(selectedEvent.type || 'campus')}</span>
                <h2>{selectedEvent.title}</h2>
                <p>{new Date(selectedEvent.startsAt).toLocaleString([], {dateStyle:'full',timeStyle:'short'})} · {selectedEvent.venue}</p>
                {selectedEvent.details && <p>{selectedEvent.details}</p>}
                <button className="primary full" onClick={()=>shareEvent(selectedEvent)}><Share2 size={16}/> Share on WhatsApp</button>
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
                {activeTree.showGiftWall !== false && <div className="gift-list">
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
                          <small>{g.opened ? 'Opened' : g.canOpen ? 'Ready to reveal' : 'Opens ' + fmt(g.openAt)}</small>
                          {!g.opened && g.canOpen && user?.userId === activeTree.ownerId && <button className="open-gift-button" onClick={()=>openGift(g)}>Open gift <ArrowUpRight size={13}/></button>}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="no-gifts">
                      No gifts yet. You could be the first.
                    </p>
                  )}
                </div>}
                <button
                  className="primary full"
                  disabled={activeTree.allowGifts === false || user?.userId === activeTree.ownerId}
                  onClick={() => {
                    if (!user) {
                      signIn();
                      return;
                    }
                    setShowGift(true);
                  }}
                >
                  <Gift size={16} /> {user?.userId === activeTree.ownerId ? 'This is your tree' : activeTree.allowGifts === false ? 'Gifts are turned off' : 'Leave a gift'}
                </button>
                {activeTree.visibility !== 'private' && <button className="secondary full" onClick={() => share(activeTree)}><Copy size={15} /> Copy tree link</button>}
                {user?.userId !== activeTree.ownerId && <button className="report-link" onClick={() => reportTree(activeTree)}>Report this tree</button>}
              </>
            ) : null}
          </section>
        </div>
      )}
      {revealedGift && <div className="gift-reveal-backdrop" role="dialog" aria-modal="true"><div className="gift-reveal-card"><button className="modal-close" onClick={()=>setRevealedGift(null)}><X size={18}/></button><div className="gift-reveal-box">🎁</div><span className="eyebrow">A LITTLE SURPRISE, JUST FOR YOU</span><h2>Someone thought of you</h2><p className="gift-reveal-sender">From {revealedGift.senderName}</p><blockquote>{revealedGift.message}</blockquote><button className="primary full" onClick={()=>setRevealedGift(null)}>Keep this moment <Heart size={15}/></button></div></div>}
      {showAuth && (
        <div className="modal-backdrop auth-backdrop" role="dialog" aria-modal="true" aria-labelledby="auth-title">
          <section className="modal auth-modal">
            <button className="modal-close" aria-label="Close sign in" onClick={() => setShowAuth(false)}>
              <X size={18} />
            </button>
            <div className="modal-icon">🎄</div>
            <span className="eyebrow">{authMode === 'signup' ? 'JOIN THE CAMPUS GARDEN' : 'WELCOME BACK'}</span>
            <h2 id="auth-title">{authMode === 'signup' ? 'Create your account' : 'Your little corner awaits.'}</h2>
            <p>Use your email and password to access your own tree, gifts and campus activities.</p>
            {authError && <div className="auth-error" role="alert">{authError}</div>}
            <form onSubmit={submitAuth}>
              {authMode === 'signup' && (
                <>
                  <label htmlFor="winter-name">Full name</label>
                  <input id="winter-name" autoComplete="name" required maxLength={80} value={authName} onChange={e => setAuthName(e.target.value)} placeholder="Your full name" />
                </>
              )}
              <label htmlFor="winter-email">Email address</label>
              <input id="winter-email" type="email" autoComplete="email" required value={authEmail} onChange={e => setAuthEmail(e.target.value)} placeholder="you@example.com" />
              <label htmlFor="winter-password">Password</label>
              <input id="winter-password" type="password" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} minLength={8} required value={authPassword} onChange={e => setAuthPassword(e.target.value)} placeholder="At least 8 characters" />
              <button className="primary full" disabled={busy}>
                {busy ? 'Please wait…' : authMode === 'signup' ? 'Create account' : 'Sign in'}
                <ArrowUpRight size={15} />
              </button>
            </form>
            {googleEnabled && (
              <button className="secondary full auth-google" disabled={busy} onClick={beginGoogleSignIn}>
                Continue with Google
              </button>
            )}
            <button className="text-link auth-mode-switch" onClick={() => {
              setAuthMode(authMode === 'signup' ? 'signin' : 'signup');
              setAuthError('');
            }}>
              {authMode === 'signup' ? 'Already have an account? Sign in' : 'New to the garden? Create an account'}
            </button>
            <small className="auth-footnote">You can sign out and switch to another student account at any time.</small>
          </section>
        </div>
      )}
    </main>
  );
}
export default App;
