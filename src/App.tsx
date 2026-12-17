import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ExternalLink, LogIn, LogOut, Phone, QrCode } from 'lucide-react';
import { AccessGatePanel } from './components/AccessGatePanel';
import { BrandMascotLogo } from './components/BrandMascotLogo';
import { CodAndStaffPanel } from './components/CodAndStaffPanel';
import { DispatchBoardPanel } from './components/DispatchBoardPanel';
import { DraftOrdersPanel } from './components/DraftOrdersPanel';
import { DriverCockpitPanel } from './components/DriverCockpitPanel';
import { GuidedVisionPanel } from './components/GuidedVisionPanel';
import { ServiceShowcasePanel } from './components/ServiceShowcasePanel';
import { ShippingCalculator } from './components/ShippingCalculator';
import { VoiceLiveControl } from './components/VoiceLiveControl';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  AccessRequest,
  AuditLogEntry,
  CodSettlement,
  DispatchOrder,
  DraftOrder,
  GeminiVoiceId,
  GoodsRiskLevel,
  LiveMessage,
  OrderPriority,
  OrderStatus,
  PricingConfig,
  ServiceAreaType,
  ServiceTypeId,
  StaffAvailability,
  StaffMember,
  StaffRole,
  TimeSlotType,
} from './types/shiper';
import {
  BARGE_IN_STORAGE_KEY,
  DETAILED_AUDIO_STORAGE_KEY,
  getVoiceOption,
  loadSavedVoice,
  pickVietnameseSpeechVoice,
  saveVoicePreference,
} from './utils/geminiVoice';
import {
  BRAND_CONTACTS,
  buildZaloLinks,
  calculateShippingBreakdown,
  clampDistanceKm,
  DEFAULT_PRICING_CONFIG,
  detectRachGiaTimeSlot,
  DRAFTS_STORAGE_KEY,
  formatOrderMessage,
  formatVnd,
  generateOrderCode,
  GOODS_RISK_CATALOG,
  isValidPhoneFormat,
  loadPricingConfig,
  normalizePhoneDigits,
  PRICING_STORAGE_KEY,
  sanitizePhoneInput,
  sanitizeZaloUrl,
  SERVICE_TYPE_CATALOG,
} from './utils/pricing';

type WorkspaceTab = 'create' | 'showcase' | 'dispatch' | 'driver' | 'cod_staff';

const BOOTSTRAP_ADMIN_EMAIL = (
  import.meta.env.VITE_BOOTSTRAP_ADMIN_EMAIL || 'hungsuashow99@gmail.com'
)
  .trim()
  .toLowerCase();

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export const App: React.FC = () => {
  const initialClock = useMemo(() => detectRachGiaTimeSlot(), []);

  // Navigation
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('create');

  // Firebase Auth & RBAC state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [currentStaff, setCurrentStaff] = useState<StaffMember | null>(null);
  const [staffChecked, setStaffChecked] = useState(false);
  const [myAccessRequest, setMyAccessRequest] = useState<AccessRequest | null>(null);

  // Live Firestore collections
  const [orders, setOrders] = useState<DispatchOrder[]>([]);
  const [driverOpenPoolOrders, setDriverOpenPoolOrders] = useState<DispatchOrder[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([]);
  const [settlements, setSettlements] = useState<CodSettlement[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Voice & Live controls
  const [selectedVoice, setSelectedVoice] = useState<GeminiVoiceId>(() => loadSavedVoice());
  const [bargeInEnabled, setBargeInEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(BARGE_IN_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [detailedAudioEnabled, setDetailedAudioEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(DETAILED_AUDIO_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [lastInterruptNote, setLastInterruptNote] = useState<string | null>(null);
  const [liveMessages, setLiveMessages] = useState<LiveMessage[]>([
    {
      id: 'welcome-1',
      role: 'gemini',
      text: `Chào bạn! ${BRAND_CONTACTS.brandName} Rạch Giá (Mua hộ, Nạp hộ, Ship 07:00 – 00:00 & Lái xe hộ 24/7 · Hotline ${BRAND_CONTACTS.hotlineOrderFormatted}). Nhập đơn, soi hàng hoặc ra lệnh giọng nói ngay nhé!`,
      timestamp: initialClock.timeLabel,
    },
  ]);

  // Order & Pricing states
  const [pricingConfig, setPricingConfig] = useState<PricingConfig>(() => loadPricingConfig());
  const [serviceType, setServiceType] = useState<ServiceTypeId>('express_delivery');
  const [serviceArea, setServiceArea] = useState<ServiceAreaType>('urban');
  const [orderPriority, setOrderPriority] = useState<OrderPriority>('priority');
  const [distanceKm, setDistanceKm] = useState<number>(3);
  const [timeSlot, setTimeSlot] = useState<TimeSlotType>(initialClock.slot);
  const [riskLevel, setRiskLevel] = useState<GoodsRiskLevel>('standard');
  const [codAmount, setCodAmount] = useState<number>(0);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [pickupAddress, setPickupAddress] = useState('Chợ Rạch Giá (Nguyễn Bỉnh Khiêm)');
  const [dropoffAddress, setDropoffAddress] = useState('Vincom Plaza Kiên Giang');
  const [goodsNote, setGoodsNote] = useState('');
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [isDispatching, setIsDispatching] = useState(false);
  const [toastText, setToastText] = useState<string | null>(null);

  const [drafts, setDrafts] = useState<DraftOrder[]>(() => {
    try {
      const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as DraftOrder[]) : [];
    } catch {
      return [];
    }
  });

  const fallbackSpeechTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const pricingSaveTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToastText(null), 2800);
  }, []);

  const appendLiveMessage = useCallback((role: LiveMessage['role'], text: string) => {
    const time = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    setLiveMessages((prev) => [
      ...prev.slice(-15),
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, role, text, timestamp: time },
    ]);
  }, []);

  const stopLiveSpeech = useCallback(
    (reason: 'user' | 'barge-in' | 'unmount' = 'user') => {
      if (fallbackSpeechTimerRef.current !== null) {
        window.clearTimeout(fallbackSpeechTimerRef.current);
        fallbackSpeechTimerRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
      setIsPaused(false);
      if (reason === 'barge-in') {
        const note = 'Đã tự động ngắt câu trả lời Live vì bạn vừa nói hoặc nhập lệnh (Barge-in).';
        setLastInterruptNote(note);
        appendLiveMessage('system', note);
      }
    },
    [appendLiveMessage]
  );

  useEffect(() => {
    return () => {
      if (fallbackSpeechTimerRef.current !== null) {
        window.clearTimeout(fallbackSpeechTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (pricingSaveTimerRef.current !== null) {
        window.clearTimeout(pricingSaveTimerRef.current);
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Auth listener & staff bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setStaffChecked(false);

      if (!nextUser) {
        setCurrentStaff(null);
        setMyAccessRequest(null);
        setOrders([]);
        setDriverOpenPoolOrders([]);
        setStaffList([]);
        setAccessRequests([]);
        setSettlements([]);
        setAuditLogs([]);
        setStaffChecked(true);
        return;
      }

      const staffRef = doc(db, 'staff', nextUser.uid);
      try {
        const snap = await getDoc(staffRef);
        if (snap.exists()) {
          const data = snap.data();
          const role = (data.role as StaffRole) || 'driver';
          setCurrentStaff({
            uid: nextUser.uid,
            displayName: String(data.displayName || nextUser.displayName || 'Nhân viên'),
            role,
            availability: (data.availability as StaffAvailability) || 'online',
            vehicleLabel: String(data.vehicleLabel || ''),
            zone: String(data.zone || 'Rạch Giá'),
          });
          setMyAccessRequest(null);
          if (role === 'driver') {
            setActiveTab('driver');
          }
        } else if (
          BOOTSTRAP_ADMIN_EMAIL &&
          nextUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
          nextUser.emailVerified
        ) {
          const displayName = (nextUser.displayName || `Chủ Tổng đài ${BRAND_CONTACTS.brandName}`).slice(0, 80);
          await setDoc(staffRef, {
            uid: nextUser.uid,
            displayName,
            role: 'admin',
            availability: 'online',
            vehicleLabel: 'Điều phối trung tâm',
            zone: 'Rạch Giá, Kiên Giang',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'staff', nextUser.uid, 'private', 'contact'), {
            uid: nextUser.uid,
            phone: '',
            email: nextUser.email || '',
            updatedAt: serverTimestamp(),
          });
          setCurrentStaff({
            uid: nextUser.uid,
            displayName,
            role: 'admin',
            availability: 'online',
            vehicleLabel: 'Điều phối trung tâm',
            zone: 'Rạch Giá, Kiên Giang',
          });
        } else {
          setCurrentStaff(null);
          const reqSnap = await getDoc(doc(db, 'accessRequests', nextUser.uid));
          if (reqSnap.exists()) {
            const r = reqSnap.data();
            setMyAccessRequest({
              uid: nextUser.uid,
              displayName: String(r.displayName || ''),
              requestedRole: r.requestedRole === 'dispatcher' ? 'dispatcher' : 'driver',
              vehicleLabel: String(r.vehicleLabel || ''),
              phone: String(r.phone || ''),
              note: String(r.note || ''),
              status:
                r.status === 'approved' || r.status === 'rejected' ? r.status : 'pending',
            });
          } else {
            setMyAccessRequest(null);
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `staff/${nextUser.uid}`);
      } finally {
        setStaffChecked(true);
      }
    });
    return unsub;
  }, []);

  const staffUid = currentStaff?.uid ?? '';
  const staffRole = currentStaff?.role ?? null;
  const isAdmin = staffRole === 'admin';
  const isDispatcherOrAdmin = staffRole === 'admin' || staffRole === 'dispatcher';
  const isDriver = staffRole === 'driver';

  // Shared pricing sync from Firestore
  useEffect(() => {
    if (!authReady || !staffUid) return;
    const pricingRef = doc(db, 'settings', 'pricing');
    const unsub = onSnapshot(
      pricingRef,
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const isLegacyTariff =
          Number(d.baseFee) === 15000 && Number(d.baseKm) === 2 && Number(d.perKmFee) === 5000;
        const resolvedZalo = normalizePhoneDigits(
          d.zaloPhone,
          DEFAULT_PRICING_CONFIG.zaloPhone
        );

        if (isLegacyTariff) {
          setPricingConfig({
            ...DEFAULT_PRICING_CONFIG,
            zaloPhone: resolvedZalo,
            zaloGroupUrl: String(d.zaloGroupUrl || ''),
            companyName: String(d.companyName || DEFAULT_PRICING_CONFIG.companyName),
          });
          return;
        }

        setPricingConfig({
          under3KmFee: Number(d.under3KmFee ?? DEFAULT_PRICING_CONFIG.under3KmFee),
          baseFee: Number(d.baseFee ?? DEFAULT_PRICING_CONFIG.baseFee),
          suburbanFee: Number(d.suburbanFee ?? DEFAULT_PRICING_CONFIG.suburbanFee),
          baseKm: Number(d.baseKm ?? DEFAULT_PRICING_CONFIG.baseKm),
          perKmFee: Number(d.perKmFee ?? DEFAULT_PRICING_CONFIG.perKmFee),
          nightEarlySurcharge: Number(
            d.nightEarlySurcharge ?? DEFAULT_PRICING_CONFIG.nightEarlySurcharge
          ),
          surcharges: {
            standard: 0,
            fragile: Number(d.fragileSurcharge ?? DEFAULT_PRICING_CONFIG.surcharges.fragile),
            hot_liquid: Number(
              d.hotLiquidSurcharge ?? DEFAULT_PRICING_CONFIG.surcharges.hot_liquid
            ),
            bulky: Number(d.bulkySurcharge ?? DEFAULT_PRICING_CONFIG.surcharges.bulky),
          },
          zaloPhone: resolvedZalo,
          zaloGroupUrl: String(d.zaloGroupUrl || ''),
          companyName: String(d.companyName || DEFAULT_PRICING_CONFIG.companyName),
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'settings/pricing');
      }
    );
    return unsub;
  }, [authReady, staffUid]);

  // Live Firestore subscriptions scoped strictly by role
  useEffect(() => {
    if (!authReady || !staffUid || !staffRole) return;

    const unsubscribers: Array<() => void> = [];

    const mapOrderDoc = (id: string, d: Record<string, unknown>): DispatchOrder => ({
      id,
      orderCode: String(d.orderCode || 'RG-0000'),
      customerName: String(d.customerName || 'Khách lẻ'),
      customerPhone: String(d.customerPhone || ''),
      pickupAddress: String(d.pickupAddress || ''),
      dropoffAddress: String(d.dropoffAddress || ''),
      goodsNote: String(d.goodsNote || ''),
      serviceType: (d.serviceType as ServiceTypeId) || 'express_delivery',
      serviceArea: d.serviceArea === 'suburban' ? 'suburban' : 'urban',
      distanceKm: Number(d.distanceKm || 1),
      timeSlot: d.timeSlot === 'night_early' ? 'night_early' : 'standard',
      riskLevel: (d.riskLevel as GoodsRiskLevel) || 'standard',
      baseFee: Number(d.baseFee || 0),
      extraKmFee: Number(d.extraKmFee || 0),
      timeSurcharge: Number(d.timeSurcharge || 0),
      goodsSurcharge: Number(d.goodsSurcharge || 0),
      shippingTotal: Number(d.shippingTotal || 0),
      codAmount: Number(d.codAmount || 0),
      grandTotal: Number(d.grandTotal || 0),
      status: (d.status as OrderStatus) || 'pending_assign',
      priority: d.priority === 'priority' ? 'priority' : 'other',
      assignedDriverId: String(d.assignedDriverId || ''),
      assignedDriverName: String(d.assignedDriverName || ''),
      driverNote: String(d.driverNote || ''),
      codSettled: Boolean(d.codSettled),
      createdByUid: String(d.createdByUid || ''),
      createdByName: String(d.createdByName || ''),
      createdAtMs: toMillis(d.createdAt),
      updatedAtMs: toMillis(d.updatedAt),
    });

    if (staffRole === 'admin' || staffRole === 'dispatcher') {
      const staffQuery = query(collection(db, 'staff'), limit(100));
      unsubscribers.push(
        onSnapshot(
          staffQuery,
          (snap) => {
            setStaffList(
              snap.docs.map((docSnap) => {
                const d = docSnap.data();
                return {
                  uid: docSnap.id,
                  displayName: String(d.displayName || 'Nhân viên'),
                  role: (d.role as StaffRole) || 'driver',
                  availability: (d.availability as StaffAvailability) || 'online',
                  vehicleLabel: String(d.vehicleLabel || ''),
                  zone: String(d.zone || 'Rạch Giá'),
                };
              })
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'staff')
        )
      );

      const ordersQuery = query(
        collection(db, 'orders'),
        orderBy('createdAt', 'desc'),
        limit(100)
      );
      unsubscribers.push(
        onSnapshot(
          ordersQuery,
          (snap) => {
            setOrders(snap.docs.map((docSnap) => mapOrderDoc(docSnap.id, docSnap.data())));
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
        )
      );

      const settlementsQuery = query(
        collection(db, 'codSettlements'),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      unsubscribers.push(
        onSnapshot(
          settlementsQuery,
          (snap) => {
            setSettlements(
              snap.docs.map((docSnap) => {
                const d = docSnap.data();
                return {
                  id: docSnap.id,
                  driverUid: String(d.driverUid || ''),
                  driverName: String(d.driverName || ''),
                  orderCount: Number(d.orderCount || 0),
                  totalShippingFee: Number(d.totalShippingFee || 0),
                  totalCodCollected: Number(d.totalCodCollected || 0),
                  netAmountHandedOver: Number(d.netAmountHandedOver || 0),
                  note: String(d.note || ''),
                  settledByUid: String(d.settledByUid || ''),
                  settledByName: String(d.settledByName || ''),
                  createdAtMs: toMillis(d.createdAt),
                };
              })
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'codSettlements')
        )
      );

      if (staffRole === 'admin') {
        const reqQuery = query(collection(db, 'accessRequests'), limit(50));
        unsubscribers.push(
          onSnapshot(
            reqQuery,
            (snap) => {
              setAccessRequests(
                snap.docs.map((docSnap) => {
                  const r = docSnap.data();
                  return {
                    uid: docSnap.id,
                    displayName: String(r.displayName || ''),
                    requestedRole: r.requestedRole === 'dispatcher' ? 'dispatcher' : 'driver',
                    vehicleLabel: String(r.vehicleLabel || ''),
                    phone: String(r.phone || ''),
                    note: String(r.note || ''),
                    status:
                      r.status === 'approved' || r.status === 'rejected' ? r.status : 'pending',
                  };
                })
              );
            },
            (error) => handleFirestoreError(error, OperationType.LIST, 'accessRequests')
          )
        );

        const auditQuery = query(
          collection(db, 'auditLogs'),
          orderBy('createdAt', 'desc'),
          limit(30)
        );
        unsubscribers.push(
          onSnapshot(
            auditQuery,
            (snap) => {
              setAuditLogs(
                snap.docs.map((docSnap) => {
                  const a = docSnap.data();
                  return {
                    id: docSnap.id,
                    action: a.action as AuditLogEntry['action'],
                    targetType: a.targetType as AuditLogEntry['targetType'],
                    targetId: String(a.targetId || ''),
                    summary: String(a.summary || ''),
                    actorUid: String(a.actorUid || ''),
                    actorName: String(a.actorName || ''),
                    actorRole: a.actorRole === 'dispatcher' ? 'dispatcher' : 'admin',
                    createdAtMs: toMillis(a.createdAt),
                  };
                })
              );
            },
            (error) => handleFirestoreError(error, OperationType.LIST, 'auditLogs')
          )
        );
      }
    } else if (staffRole === 'driver') {
      const myOrdersQuery = query(
        collection(db, 'orders'),
        where('assignedDriverId', '==', staffUid),
        limit(50)
      );
      unsubscribers.push(
        onSnapshot(
          myOrdersQuery,
          (snap) => {
            const list = snap.docs.map((docSnap) => mapOrderDoc(docSnap.id, docSnap.data()));
            list.sort((a, b) => b.createdAtMs - a.createdAtMs);
            setOrders(list);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
        )
      );

      const poolOrdersQuery = query(
        collection(db, 'orders'),
        where('status', '==', 'pending_assign'),
        limit(50)
      );
      unsubscribers.push(
        onSnapshot(
          poolOrdersQuery,
          (snap) => {
            const list = snap.docs.map((docSnap) => mapOrderDoc(docSnap.id, docSnap.data()));
            list.sort((a, b) => b.createdAtMs - a.createdAtMs);
            setDriverOpenPoolOrders(list);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
        )
      );

      const mySettlementsQuery = query(
        collection(db, 'codSettlements'),
        where('driverUid', '==', staffUid),
        limit(30)
      );
      unsubscribers.push(
        onSnapshot(
          mySettlementsQuery,
          (snap) => {
            const list = snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                driverUid: String(d.driverUid || ''),
                driverName: String(d.driverName || ''),
                orderCount: Number(d.orderCount || 0),
                totalShippingFee: Number(d.totalShippingFee || 0),
                totalCodCollected: Number(d.totalCodCollected || 0),
                netAmountHandedOver: Number(d.netAmountHandedOver || 0),
                note: String(d.note || ''),
                settledByUid: String(d.settledByUid || ''),
                settledByName: String(d.settledByName || ''),
                createdAtMs: toMillis(d.createdAt),
              };
            });
            list.sort((a, b) => b.createdAtMs - a.createdAtMs);
            setSettlements(list);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'codSettlements')
        )
      );
    }

    return () => {
      unsubscribers.forEach((u) => u());
    };
  }, [authReady, staffUid, staffRole]);

  const driversList = useMemo(
    () => staffList.filter((m) => m.role === 'driver' || m.role === 'admin'),
    [staffList]
  );

  const openPoolForDisplay = useMemo(() => {
    if (isDriver) return driverOpenPoolOrders;
    return orders.filter((o) => o.status === 'pending_assign');
  }, [isDriver, driverOpenPoolOrders, orders]);

  const myOrdersForDisplay = useMemo(() => {
    if (!currentStaff) return [];
    if (isDriver) return orders;
    return orders.filter((o) => o.assignedDriverId === currentStaff.uid);
  }, [currentStaff, isDriver, orders]);

  const speakText = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      stopLiveSpeech('user');
      setLastInterruptNote(null);

      const voiceMeta = getVoiceOption(selectedVoice);
      setIsSpeaking(true);
      setIsPaused(false);

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.lang = 'vi-VN';
        utterance.pitch = voiceMeta.pitch;
        utterance.rate = voiceMeta.rate;
        const chosenVoice = pickVietnameseSpeechVoice(selectedVoice);
        if (chosenVoice) {
          utterance.voice = chosenVoice;
        }
        utterance.onend = () => {
          setIsSpeaking(false);
          setIsPaused(false);
        };
        utterance.onerror = () => {
          setIsSpeaking(false);
          setIsPaused(false);
        };
        window.speechSynthesis.speak(utterance);

        const estDurationMs = Math.min(25000, Math.max(3500, clean.length * 75));
        fallbackSpeechTimerRef.current = window.setTimeout(() => {
          setIsSpeaking(false);
          setIsPaused(false);
        }, estDurationMs);
      } else {
        fallbackSpeechTimerRef.current = setTimeout(() => {
          setIsSpeaking(false);
          setIsPaused(false);
        }, 4000) as unknown as number;
      }
    },
    [selectedVoice, stopLiveSpeech]
  );

  const handlePauseLive = () => {
    if (!isSpeaking) return;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
    }
    setIsPaused(true);
  };

  const handleResumeLive = () => {
    if (!isSpeaking) return;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
    }
    setIsPaused(false);
  };

  const handleSelectVoice = (voiceId: GeminiVoiceId) => {
    setSelectedVoice(voiceId);
    saveVoicePreference(voiceId);
    showToast(`Đã lưu giọng Gemini: ${getVoiceOption(voiceId).label}`);
  };

  const handleToggleBargeIn = (enabled: boolean) => {
    setBargeInEnabled(enabled);
    try {
      window.localStorage.setItem(BARGE_IN_STORAGE_KEY, String(enabled));
    } catch {
      // ignore storage errors
    }
  };

  const handleToggleDetailedAudio = (enabled: boolean) => {
    setDetailedAudioEnabled(enabled);
    try {
      window.localStorage.setItem(DETAILED_AUDIO_STORAGE_KEY, String(enabled));
    } catch {
      // ignore storage errors
    }
  };

  const handleUpdatePricingConfig = (nextConfig: PricingConfig) => {
    setPricingConfig(nextConfig);
    try {
      window.localStorage.setItem(PRICING_STORAGE_KEY, JSON.stringify(nextConfig));
    } catch {
      // ignore storage errors
    }

    if (user && isDispatcherOrAdmin) {
      if (pricingSaveTimerRef.current !== null) {
        window.clearTimeout(pricingSaveTimerRef.current);
      }
      pricingSaveTimerRef.current = window.setTimeout(async () => {
        try {
          const safeZalo = normalizePhoneDigits(
            nextConfig.zaloPhone,
            BRAND_CONTACTS.dispatchZalo
          );
          const safeGroup = sanitizeZaloUrl(nextConfig.zaloGroupUrl) || '';
          await setDoc(doc(db, 'settings', 'pricing'), {
            under3KmFee: Math.min(1000000, Math.max(0, Math.round(nextConfig.under3KmFee))),
            baseFee: Math.min(1000000, Math.max(0, Math.round(nextConfig.baseFee))),
            suburbanFee: Math.min(1000000, Math.max(0, Math.round(nextConfig.suburbanFee))),
            baseKm: Math.min(15, Math.max(1, Math.round(nextConfig.baseKm))),
            perKmFee: Math.min(500000, Math.max(0, Math.round(nextConfig.perKmFee))),
            nightEarlySurcharge: Math.min(500000, Math.max(0, Math.round(nextConfig.nightEarlySurcharge))),
            fragileSurcharge: Math.min(500000, Math.max(0, Math.round(nextConfig.surcharges.fragile))),
            hotLiquidSurcharge: Math.min(500000, Math.max(0, Math.round(nextConfig.surcharges.hot_liquid))),
            bulkySurcharge: Math.min(500000, Math.max(0, Math.round(nextConfig.surcharges.bulky))),
            zaloPhone: safeZalo,
            zaloGroupUrl: safeGroup.slice(0, 180),
            companyName: (nextConfig.companyName || `${BRAND_CONTACTS.brandName} — Rạch Giá`).slice(0, 80),
            updatedBy: user.uid,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'settings/pricing');
        }
      }, 900);
    }
  };

  const breakdown = useMemo(
    () =>
      calculateShippingBreakdown(
        distanceKm,
        timeSlot,
        riskLevel,
        codAmount,
        pricingConfig,
        serviceType,
        serviceArea
      ),
    [distanceKm, timeSlot, riskLevel, codAmount, pricingConfig, serviceType, serviceArea]
  );

  const handleUserCommand = (commandText: string) => {
    appendLiveMessage('user', commandText);
    const lower = commandText.toLowerCase();

    let nextKm = distanceKm;
    const kmMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*km/);
    if (kmMatch) {
      nextKm = clampDistanceKm(Number(kmMatch[1].replace(',', '.')));
      setDistanceKm(nextKm);
    }

    let nextRisk: GoodsRiskLevel = riskLevel;
    if (/dễ vỡ|thủy tinh|gốm|chai|ly/.test(lower)) {
      nextRisk = 'fragile';
      setRiskLevel('fragile');
    } else if (/nóng|lỏng|trà sữa|bún|phở|cà phê/.test(lower)) {
      nextRisk = 'hot_liquid';
      setRiskLevel('hot_liquid');
    } else if (/cồng kềnh|to|thùng lớn/.test(lower)) {
      nextRisk = 'bulky';
      setRiskLevel('bulky');
    }

    let nextService: ServiceTypeId = serviceType;
    if (/nạp hộ|liên kết|cửa hàng/.test(lower)) {
      nextService = 'topup_store_link';
      setServiceType('topup_store_link');
    } else if (/lái.*ô tô|xe hơi|khi say|say/.test(lower)) {
      nextService = 'designated_driver_car';
      setServiceType('designated_driver_car');
    } else if (/lái.*xe máy|theo giờ|thuê tài xế/.test(lower)) {
      nextService = 'designated_driver_bike';
      setServiceType('designated_driver_bike');
    } else if (/đi tỉnh|miền tây|công tác/.test(lower)) {
      nextService = 'province_trip';
      setServiceType('province_trip');
    } else if (/mua hộ|đi chợ|siêu thị/.test(lower)) {
      nextService = 'buy_for_me';
      setServiceType('buy_for_me');
    } else if (/trà sữa|đồ ăn|cà phê|bún|phở/.test(lower)) {
      nextService = 'food_drink';
      setServiceType('food_drink');
    } else if (/bến tàu|sân bay|phú quốc/.test(lower)) {
      nextService = 'port_airport_errand';
      setServiceType('port_airport_errand');
    } else if (/liên huyện|châu thành|minh lương|hòn đất/.test(lower)) {
      nextService = 'interdistrict';
      setServiceType('interdistrict');
    }

    let nextArea: ServiceAreaType = serviceArea;
    if (/ngoại ô|vùng ven|châu thành|minh lương|tắc cậu|hòn đất|đi tỉnh/.test(lower)) {
      nextArea = 'suburban';
      setServiceArea('suburban');
    } else if (/nội ô/.test(lower)) {
      nextArea = 'urban';
      setServiceArea('urban');
    }

    let nextSlot: TimeSlotType = timeSlot;
    if (/đêm|khuya|sớm|tối/.test(lower)) {
      nextSlot = 'night_early';
      setTimeSlot('night_early');
    }

    if (/ưu tiên|gấp|hỏa tốc|nhanh/.test(lower)) {
      setOrderPriority('priority');
    } else if (/đơn khác|đơn thường|ghép chuyến/.test(lower)) {
      setOrderPriority('other');
    }

    const updatedBreakdown = calculateShippingBreakdown(
      nextKm,
      nextSlot,
      nextRisk,
      codAmount,
      pricingConfig,
      nextService,
      nextArea
    );
    const riskLabel = GOODS_RISK_CATALOG[nextRisk].label;
    const svcLabel = SERVICE_TYPE_CATALOG[nextService].shortLabel;
    const reply = `Đã cập nhật đơn ${svcLabel} (${updatedBreakdown.tierLabel}): ${nextKm} km, nhóm ${riskLabel}, tổng phí dịch vụ ${formatVnd(updatedBreakdown.shippingTotal)}, tổng thu khách ${formatVnd(updatedBreakdown.grandTotal)}.`;
    appendLiveMessage('gemini', reply);
    speakText(reply);
  };

  // Cloud Dispatch & Auth Actions
  const handleSignInGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Đã đăng nhập Tổng đài thành công!');
    } catch {
      showToast('Đăng nhập bị hủy hoặc trình duyệt chặn popup.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveTab('create');
    showToast('Đã đăng xuất khỏi Tổng đài.');
  };

  const handleSubmitAccessRequest = async (payload: {
    displayName: string;
    requestedRole: 'driver' | 'dispatcher';
    vehicleLabel: string;
    phone: string;
    note: string;
  }) => {
    if (!user) return;
    const path = `accessRequests/${user.uid}`;
    try {
      await setDoc(doc(db, 'accessRequests', user.uid), {
        uid: user.uid,
        displayName: payload.displayName.slice(0, 80),
        requestedRole: payload.requestedRole,
        vehicleLabel: payload.vehicleLabel.slice(0, 60),
        phone: payload.phone.slice(0, 24),
        note: payload.note.slice(0, 200),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setMyAccessRequest({
        uid: user.uid,
        displayName: payload.displayName,
        requestedRole: payload.requestedRole,
        vehicleLabel: payload.vehicleLabel,
        phone: payload.phone,
        note: payload.note,
        status: 'pending',
      });
      showToast('Đã gửi yêu cầu kích hoạt quyền tới Quản trị viên!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleDispatchToCloud = async () => {
    if (!user || !currentStaff || !isDispatcherOrAdmin) return;
    if (!isValidPhoneFormat(customerPhone, false)) {
      showToast('Số điện thoại khách không đúng định dạng (chỉ nhập số, +, -, dấu cách).');
      return;
    }

    setIsDispatching(true);
    const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const orderCode = generateOrderCode();
    const chosenDriver = driversList.find((d) => d.uid === selectedDriverId) ?? null;

    const baseFee = Math.round(breakdown.baseFee);
    const extraKmFee = Math.round(breakdown.extraKmFee);
    const timeSurcharge = Math.round(breakdown.timeSurcharge);
    const goodsSurcharge = Math.round(breakdown.goodsSurcharge);
    const shippingTotal = baseFee + extraKmFee + timeSurcharge + goodsSurcharge;
    const safeCod = Math.min(100000000, Math.max(0, Math.round(breakdown.codAmount)));
    const grandTotal = shippingTotal + safeCod;

    try {
      await setDoc(doc(db, 'orders', orderId), {
        orderCode,
        customerName: (customerName.trim() || 'Khách lẻ Rạch Giá').slice(0, 80),
        customerPhone: customerPhone.trim().slice(0, 20),
        pickupAddress: (pickupAddress.trim() || 'Nội ô Rạch Giá').slice(0, 180),
        dropoffAddress: (dropoffAddress.trim() || 'Nội ô Rạch Giá').slice(0, 180),
        goodsNote: goodsNote.trim().slice(0, 300),
        serviceType,
        serviceArea,
        distanceKm: breakdown.distanceKm,
        timeSlot,
        riskLevel,
        baseFee,
        extraKmFee,
        timeSurcharge,
        goodsSurcharge,
        shippingTotal,
        codAmount: safeCod,
        grandTotal,
        status: chosenDriver ? 'assigned' : 'pending_assign',
        priority: orderPriority,
        assignedDriverId: chosenDriver ? chosenDriver.uid : '',
        assignedDriverName: chosenDriver ? chosenDriver.displayName.slice(0, 80) : '',
        driverNote: '',
        codSettled: false,
        createdByUid: user.uid,
        createdByName: currentStaff.displayName.slice(0, 80),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(
        chosenDriver
          ? `Đã tạo đơn ${orderCode} & gán cho ${chosenDriver.displayName}!`
          : `Đã đẩy đơn ${orderCode} lên hàng chờ tổng đài!`
      );
      setActiveTab('dispatch');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
    } finally {
      setIsDispatching(false);
    }
  };

  const handleAssignDriver = async (orderId: string, driver: StaffMember | null) => {
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        assignedDriverId: driver ? driver.uid : '',
        assignedDriverName: driver ? driver.displayName.slice(0, 80) : '',
        status: driver ? 'assigned' : 'pending_assign',
        updatedAt: serverTimestamp(),
      });
      showToast(driver ? `Đã gán đơn cho ${driver.displayName}` : 'Đã đưa đơn về hàng chờ');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, nextStatus: OrderStatus) => {
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast('Đã cập nhật trạng thái đơn hàng.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleToggleOrderPriority = async (orderId: string, nextPriority: OrderPriority) => {
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        priority: nextPriority,
        updatedAt: serverTimestamp(),
      });
      showToast(
        nextPriority === 'priority' ? 'Đã chuyển sang nhóm Ưu tiên!' : 'Đã chuyển sang nhóm Đơn khác.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!user || !currentStaff || !isAdmin) return;
    const path = `orders/${orderId}`;
    const targetOrder = orders.find((o) => o.id === orderId);
    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'orders', orderId));
      batch.set(doc(db, 'auditLogs', logId), {
        action: 'order_delete',
        targetType: 'order',
        targetId: orderId,
        summary: `Xóa đơn ${targetOrder?.orderCode || orderId} (${targetOrder?.customerName || 'Khách lẻ'})`,
        actorUid: user.uid,
        actorName: currentStaff.displayName.slice(0, 80),
        actorRole: 'admin',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast('Đã xóa đơn hàng và ghi nhật ký.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleChangeAvailability = async (availability: StaffAvailability) => {
    if (!currentStaff) return;
    const path = `staff/${currentStaff.uid}`;
    try {
      await updateDoc(doc(db, 'staff', currentStaff.uid), {
        availability,
        updatedAt: serverTimestamp(),
      });
      setCurrentStaff({ ...currentStaff, availability });
      showToast('Đã cập nhật trạng thái ca làm việc.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleClaimOrder = async (orderId: string) => {
    if (!currentStaff) return;
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'assigned',
        assignedDriverId: currentStaff.uid,
        assignedDriverName: currentStaff.displayName.slice(0, 80),
        updatedAt: serverTimestamp(),
      });
      showToast('Nhận cuốc thành công!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleAdvanceOrderStatus = async (
    orderId: string,
    nextStatus: OrderStatus,
    driverNote: string
  ) => {
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: nextStatus,
        driverNote: driverNote.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
      showToast('Đã cập nhật tiến độ giao hàng.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleSettleDriverCod = async (
    driverUid: string,
    driverName: string,
    ordersToSettle: DispatchOrder[],
    note: string
  ) => {
    if (!user || !currentStaff || !isDispatcherOrAdmin || ordersToSettle.length === 0) return;
    const settlementId = `set_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const totalShippingFee = Math.round(
      ordersToSettle.reduce((acc, o) => acc + o.shippingTotal, 0)
    );
    const totalCodCollected = Math.round(ordersToSettle.reduce((acc, o) => acc + o.codAmount, 0));
    const netAmountHandedOver = totalShippingFee + totalCodCollected;

    try {
      const batch = writeBatch(db);
      for (const ord of ordersToSettle) {
        batch.update(doc(db, 'orders', ord.id), {
          codSettled: true,
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'codSettlements', settlementId), {
        driverUid,
        driverName: driverName.slice(0, 80),
        orderCount: ordersToSettle.length,
        totalShippingFee,
        totalCodCollected,
        netAmountHandedOver,
        note: note.trim().slice(0, 200),
        settledByUid: user.uid,
        settledByName: currentStaff.displayName.slice(0, 80),
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'auditLogs', logId), {
        action: 'cod_settlement',
        targetType: 'settlement',
        targetId: settlementId,
        summary: `Chốt sổ COD tài xế ${driverName}: ${ordersToSettle.length} đơn · ${formatVnd(netAmountHandedOver)}`,
        actorUid: user.uid,
        actorName: currentStaff.displayName.slice(0, 80),
        actorRole: currentStaff.role === 'admin' ? 'admin' : 'dispatcher',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(`Đã chốt sổ COD cho ${driverName} (${formatVnd(netAmountHandedOver)})!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `codSettlements/${settlementId}`);
    }
  };

  const handleApproveRequest = async (req: AccessRequest, role: 'driver' | 'dispatcher') => {
    if (!user || !currentStaff || !isAdmin) return;
    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'staff', req.uid), {
        uid: req.uid,
        displayName: req.displayName.slice(0, 80),
        role,
        availability: 'online',
        vehicleLabel: req.vehicleLabel.slice(0, 60),
        zone: 'Rạch Giá',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'staff', req.uid, 'private', 'contact'), {
        uid: req.uid,
        phone: req.phone.slice(0, 24),
        email: '',
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'accessRequests', req.uid), {
        status: 'approved',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'auditLogs', logId), {
        action: 'access_approve',
        targetType: 'accessRequest',
        targetId: req.uid,
        summary: `Duyệt ${req.displayName} làm ${role === 'driver' ? 'Tài xế' : 'Tổng đài viên'}`,
        actorUid: user.uid,
        actorName: currentStaff.displayName.slice(0, 80),
        actorRole: 'admin',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(`Đã duyệt ${req.displayName} vào đội ngũ!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `staff/${req.uid}`);
    }
  };

  const handleRejectRequest = async (req: AccessRequest) => {
    if (!user || !currentStaff || !isAdmin) return;
    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'accessRequests', req.uid), {
        status: 'rejected',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'auditLogs', logId), {
        action: 'access_reject',
        targetType: 'accessRequest',
        targetId: req.uid,
        summary: `Từ chối đăng ký nhân sự của ${req.displayName}`,
        actorUid: user.uid,
        actorName: currentStaff.displayName.slice(0, 80),
        actorRole: 'admin',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(`Đã từ chối yêu cầu của ${req.displayName}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `accessRequests/${req.uid}`);
    }
  };

  const handleChangeStaffRole = async (member: StaffMember, nextRole: StaffRole) => {
    if (!user || !currentStaff || !isAdmin || member.uid === user.uid) return;
    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'staff', member.uid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'auditLogs', logId), {
        action: 'staff_role_change',
        targetType: 'staff',
        targetId: member.uid,
        summary: `Đổi vai trò ${member.displayName}: ${member.role} -> ${nextRole}`,
        actorUid: user.uid,
        actorName: currentStaff.displayName.slice(0, 80),
        actorRole: 'admin',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(`Đã đổi vai trò ${member.displayName} và ghi nhật ký.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `staff/${member.uid}`);
    }
  };

  // Drafts (local)
  const persistDrafts = (nextDrafts: DraftOrder[]) => {
    setDrafts(nextDrafts);
    try {
      window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(nextDrafts));
    } catch {
      // ignore storage errors
    }
  };

  const handleSaveDraft = () => {
    const newDraft: DraftOrder = {
      id: `draft-${Date.now()}`,
      createdAt: new Date().toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      }),
      customerName,
      customerPhone,
      pickupAddress,
      dropoffAddress,
      goodsNote,
      serviceType,
      serviceArea,
      priority: orderPriority,
      distanceKm,
      timeSlot,
      riskLevel,
      codAmount,
      breakdown,
    };
    persistDrafts([newDraft, ...drafts]);
    showToast('Đã lưu vào kho đơn & sao chép tin nhắn!');
  };

  const handleLoadDraft = (draft: DraftOrder) => {
    setCustomerName(draft.customerName);
    setCustomerPhone(draft.customerPhone);
    setPickupAddress(draft.pickupAddress);
    setDropoffAddress(draft.dropoffAddress);
    setGoodsNote(draft.goodsNote);
    if (draft.serviceType) setServiceType(draft.serviceType);
    setServiceArea(draft.serviceArea ?? draft.breakdown?.serviceArea ?? 'urban');
    setOrderPriority(draft.priority ?? 'other');
    setDistanceKm(draft.distanceKm);
    setTimeSlot(draft.timeSlot);
    setRiskLevel(draft.riskLevel);
    setCodAmount(draft.codAmount);
    setActiveTab('create');
    showToast('Đã nạp lại thông tin đơn lưu!');
  };

  const handleToggleDraftPriority = (id: string) => {
    const updated = drafts.map((d) =>
      d.id === id
        ? { ...d, priority: ((d.priority ?? 'other') === 'priority' ? 'other' : 'priority') as OrderPriority }
        : d
    );
    persistDrafts(updated);
    showToast('Đã đổi phân loại Ưu tiên / Khác!');
  };

  const handleDeleteDraft = (id: string) => {
    persistDrafts(drafts.filter((d) => d.id !== id));
    showToast('Đã xóa đơn lưu.');
  };

  const copyTextToClipboard = async (text: string) => {
    const fallbackCopy = () => {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (!ok) {
        throw new Error('Fallback copy failed');
      }
    };

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          fallbackCopy();
        }
      } else {
        fallbackCopy();
      }
      showToast('Đã sao chép tin nhắn đơn hàng!');
    } catch {
      showToast('Không thể tự sao chép, vui lòng kiểm tra quyền clipboard.');
    }
  };

  const headerZaloLinks = useMemo(
    () => buildZaloLinks(pricingConfig.zaloPhone, pricingConfig.zaloGroupUrl),
    [pricingConfig.zaloPhone, pricingConfig.zaloGroupUrl]
  );

  const driverZaloLinks = useMemo(
    () => buildZaloLinks(BRAND_CONTACTS.hotlineDriver),
    []
  );

  const handleNotifyZaloOpen = () => {
    showToast(`Đã chép tin & mở Zalo (${headerZaloLinks.formattedDigits})!`);
  };

  const handleQuickBook = async (payload: {
    pickupAddress: string;
    dropoffAddress: string;
    customerName: string;
    customerPhone: string;
    serviceType: ServiceTypeId;
    serviceArea: ServiceAreaType;
    priority: OrderPriority;
    goodsNote: string;
  }) => {
    const nextRisk = SERVICE_TYPE_CATALOG[payload.serviceType].defaultRisk;
    const nextBreakdown = calculateShippingBreakdown(
      distanceKm,
      timeSlot,
      nextRisk,
      codAmount,
      pricingConfig,
      payload.serviceType,
      payload.serviceArea
    );

    setPickupAddress(payload.pickupAddress);
    setDropoffAddress(payload.dropoffAddress);
    setCustomerName(payload.customerName);
    setCustomerPhone(payload.customerPhone);
    setServiceType(payload.serviceType);
    setServiceArea(payload.serviceArea);
    setOrderPriority(payload.priority);
    setRiskLevel(nextRisk);
    setGoodsNote(payload.goodsNote);

    const newDraft: DraftOrder = {
      id: `draft-${Date.now()}`,
      createdAt: new Date().toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      }),
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      pickupAddress: payload.pickupAddress,
      dropoffAddress: payload.dropoffAddress,
      goodsNote: payload.goodsNote,
      serviceType: payload.serviceType,
      serviceArea: payload.serviceArea,
      priority: payload.priority,
      distanceKm,
      timeSlot,
      riskLevel: nextRisk,
      codAmount,
      breakdown: nextBreakdown,
    };
    persistDrafts([newDraft, ...drafts]);

    const message = formatOrderMessage({
      priority: payload.priority,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      pickupAddress: payload.pickupAddress,
      dropoffAddress: payload.dropoffAddress,
      goodsNote: payload.goodsNote,
      serviceType: payload.serviceType,
      serviceArea: payload.serviceArea,
      riskLevel: nextRisk,
      timeSlot,
      breakdown: nextBreakdown,
    });
    await copyTextToClipboard(message);
    showToast('Đã tạo phiếu đặt nhanh, lưu kho & chép tin nhắn Zalo!');
  };

  return (
    <div className="min-h-screen bg-[#070b06] text-[#eef5ea]">
      {/* Sticky Header - 3 zone clean contract */}
      <header className="sticky top-0 z-30 border-b border-[#8bc53f]/20 bg-[#070b06]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className="shrink-0 whitespace-nowrap text-left"
          >
            <BrandMascotLogo size={42} isLive={isSpeaking && !isPaused} showWordmark />
          </button>

          <nav className="hidden items-center gap-5 text-sm font-medium text-[#9cb496] md:flex">
            <button
              type="button"
              onClick={() => setActiveTab('create')}
              className={`whitespace-nowrap transition-colors ${
                activeTab === 'create' ? 'font-bold text-[#8bc53f]' : 'hover:text-[#eef5ea]'
              }`}
            >
              Tạo đơn & AI
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('showcase')}
              className={`whitespace-nowrap transition-colors ${
                activeTab === 'showcase' ? 'font-bold text-[#f2c94c]' : 'hover:text-[#eef5ea]'
              }`}
            >
              Dịch vụ & Đặt xe
            </button>
            {!isDriver && (
              <button
                type="button"
                onClick={() => setActiveTab('dispatch')}
                className={`whitespace-nowrap transition-colors ${
                  activeTab === 'dispatch' ? 'font-bold text-[#8bc53f]' : 'hover:text-[#eef5ea]'
                }`}
              >
                Điều phối ({orders.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('driver')}
              className={`whitespace-nowrap transition-colors ${
                activeTab === 'driver' ? 'font-bold text-[#8bc53f]' : 'hover:text-[#eef5ea]'
              }`}
            >
              Tài xế
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('cod_staff')}
              className={`whitespace-nowrap transition-colors ${
                activeTab === 'cod_staff' ? 'font-bold text-[#8bc53f]' : 'hover:text-[#eef5ea]'
              }`}
            >
              {isDriver ? 'COD của tôi' : 'Đối soát COD'}
            </button>
          </nav>

          <div className="flex shrink-0 items-center">
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#111a10] px-3.5 py-2 text-xs font-bold text-[#eef5ea] transition hover:border-red-400/50"
              >
                <LogOut className="h-3.5 w-3.5 text-[#9cb496]" />
                Đăng xuất
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignInGoogle()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#8bc53f] px-4 py-2 text-xs font-extrabold text-[#070b06] transition hover:brightness-105"
              >
                <LogIn className="h-3.5 w-3.5" />
                Đăng nhập Tổng đài
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        {/* Brand Highlight Card */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#8bc53f]/30 bg-gradient-to-r from-[#111a10] via-[#142012] to-[#111a10] p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-center gap-4">
            <BrandMascotLogo size={68} isLive={isSpeaking && !isPaused} />
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9cb496]">
                <span className="font-semibold text-[#8bc53f]">Rạch Giá, An Giang / Kiên Giang</span>
                <span aria-hidden="true">·</span>
                <span>
                  07:00 – 00:00 ({initialClock.isOperatingHours ? 'Đang hoạt động' : 'Ngoài giờ'}) · Lái xe hộ 24/7
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {currentStaff
                    ? `${currentStaff.displayName} (${
                        currentStaff.role === 'admin'
                          ? 'Quản trị tổng đài'
                          : currentStaff.role === 'dispatcher'
                          ? 'Tổng đài viên'
                          : 'Tài xế'
                      })`
                    : 'Đúng là chạy'}
                </span>
              </div>
              <h1 className="mt-1 text-balance text-xl font-extrabold tracking-tight text-[#eef5ea] sm:text-2xl">
                Tổng đài điều phối thông minh <span className="text-[#f2c94c]">{BRAND_CONTACTS.brandName}</span>
              </h1>
              <p className="mt-0.5 text-xs text-[#9cb496] sm:text-sm">
                Mua hộ · Nạp hộ · Liên kết cửa hàng/Đồ ăn · Ship nhanh &amp; Lái xe hộ 24/7 · Soi hàng AI · Đối soát COD
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <a
                  href={`tel:${BRAND_CONTACTS.hotlineOrder}`}
                  className="inline-flex items-center gap-1 font-bold text-[#f2c94c] tabular-nums hover:underline"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Hotline: {BRAND_CONTACTS.hotlineOrderFormatted}
                </a>
                <span className="text-white/20" aria-hidden="true">·</span>
                <a
                  href={headerZaloLinks.directChatUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#8bc53f] tabular-nums hover:underline"
                >
                  Zalo: {headerZaloLinks.formattedDigits}
                </a>
                <span className="text-white/20" aria-hidden="true">·</span>
                <a
                  href={driverZaloLinks.directChatUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#cde0c8] tabular-nums hover:text-[#eef5ea] hover:underline"
                >
                  Lái xe hộ: {driverZaloLinks.formattedDigits}
                </a>
                <span className="text-white/20" aria-hidden="true">·</span>
                <a
                  href={BRAND_CONTACTS.tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#cde0c8] hover:text-[#eef5ea] hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  {BRAND_CONTACTS.tiktokHandle}
                </a>
                <span className="text-white/20" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('showcase')}
                  className="inline-flex items-center gap-1 font-bold text-[#f2c94c] underline hover:brightness-110"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  Bảng giá, QR &amp; Đặt nhanh
                </button>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-start border-t border-white/10 pt-3 tabular-nums sm:items-end sm:border-t-0 sm:border-l sm:border-white/10 sm:pl-5 sm:pt-0">
            <span className="text-xs text-[#9cb496]">Ước tính đơn hiện tại</span>
            <span className="text-2xl font-extrabold text-[#f2c94c]">
              {formatVnd(breakdown.grandTotal)}
            </span>
            <span className="text-xs text-[#8bc53f]">
              {distanceKm} km · Phí {formatVnd(breakdown.shippingTotal)}
            </span>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 md:hidden">
          {(
            [
              { id: 'create', label: 'Tạo đơn & AI' },
              { id: 'showcase', label: 'Dịch vụ & Đặt xe' },
              ...(!isDriver
                ? [{ id: 'dispatch' as WorkspaceTab, label: `Điều phối (${orders.length})` }]
                : []),
              { id: 'driver', label: 'Tài xế' },
              { id: 'cod_staff', label: isDriver ? 'COD của tôi' : 'Đối soát COD' },
            ] as Array<{ id: WorkspaceTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold ${
                activeTab === t.id
                  ? 'bg-[#8bc53f] text-[#070b06]'
                  : 'border border-white/10 bg-[#111a10] text-[#9cb496]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Active View */}
        {activeTab === 'create' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-6">
              <VoiceLiveControl
                selectedVoice={selectedVoice}
                onSelectVoice={handleSelectVoice}
                bargeInEnabled={bargeInEnabled}
                onToggleBargeIn={handleToggleBargeIn}
                isSpeaking={isSpeaking}
                isPaused={isPaused}
                lastInterruptNote={lastInterruptNote}
                onSpeakText={speakText}
                onPauseLive={handlePauseLive}
                onResumeLive={handleResumeLive}
                onStopLive={stopLiveSpeech}
                onUserCommand={handleUserCommand}
                liveMessages={liveMessages}
              />

              <GuidedVisionPanel
                detailedAudioEnabled={detailedAudioEnabled}
                onToggleDetailedAudio={handleToggleDetailedAudio}
                activeRiskLevel={riskLevel}
                onApplyRiskLevel={setRiskLevel}
                onSpeakDescription={speakText}
              />
            </div>

            <div className="space-y-5 lg:col-span-6">
              <ShippingCalculator
                serviceType={serviceType}
                onChangeServiceType={setServiceType}
                serviceArea={serviceArea}
                onChangeServiceArea={setServiceArea}
                orderPriority={orderPriority}
                onChangeOrderPriority={setOrderPriority}
                distanceKm={distanceKm}
                onChangeDistanceKm={setDistanceKm}
                timeSlot={timeSlot}
                onChangeTimeSlot={setTimeSlot}
                riskLevel={riskLevel}
                onChangeRiskLevel={setRiskLevel}
                codAmount={codAmount}
                onChangeCodAmount={setCodAmount}
                customerName={customerName}
                onChangeCustomerName={setCustomerName}
                customerPhone={customerPhone}
                onChangeCustomerPhone={setCustomerPhone}
                pickupAddress={pickupAddress}
                onChangePickupAddress={setPickupAddress}
                dropoffAddress={dropoffAddress}
                onChangeDropoffAddress={setDropoffAddress}
                goodsNote={goodsNote}
                onChangeGoodsNote={setGoodsNote}
                pricingConfig={pricingConfig}
                onUpdatePricingConfig={handleUpdatePricingConfig}
                breakdown={breakdown}
                onSaveDraft={handleSaveDraft}
                onCopyMessage={copyTextToClipboard}
                onNotifyZaloOpen={handleNotifyZaloOpen}
                canDispatchCloud={Boolean(user && currentStaff && isDispatcherOrAdmin)}
                drivers={driversList}
                selectedDriverId={selectedDriverId}
                onSelectDriverId={setSelectedDriverId}
                isDispatching={isDispatching}
                onDispatchToCloud={handleDispatchToCloud}
              />

              <DraftOrdersPanel
                drafts={drafts}
                zaloPhone={pricingConfig.zaloPhone}
                zaloGroupUrl={pricingConfig.zaloGroupUrl}
                onLoadDraft={handleLoadDraft}
                onToggleDraftPriority={handleToggleDraftPriority}
                onDeleteDraft={handleDeleteDraft}
                onCopyMessage={copyTextToClipboard}
                onNotifyZaloOpen={handleNotifyZaloOpen}
              />
            </div>
          </div>
        )}

        {activeTab === 'showcase' && (
          <ServiceShowcasePanel
            pricingConfig={pricingConfig}
            onQuickBook={handleQuickBook}
            onSelectServiceAndGoCreate={(selectedSvc) => {
              setServiceType(selectedSvc);
              setRiskLevel(SERVICE_TYPE_CATALOG[selectedSvc].defaultRisk);
              if (selectedSvc === 'interdistrict' || selectedSvc === 'province_trip') {
                setServiceArea('suburban');
              }
              setActiveTab('create');
              showToast(`Đã chọn dịch vụ: ${SERVICE_TYPE_CATALOG[selectedSvc].label}`);
            }}
            onNotifyZaloOpen={handleNotifyZaloOpen}
          />
        )}

        {activeTab !== 'create' && activeTab !== 'showcase' && (!user || !staffChecked || !currentStaff) && (
          <AccessGatePanel
            isSignedIn={Boolean(user)}
            userEmail={user?.email || ''}
            userName={user?.displayName || ''}
            existingRequest={myAccessRequest}
            onSignInGoogle={handleSignInGoogle}
            onSubmitAccessRequest={handleSubmitAccessRequest}
          />
        )}

        {activeTab === 'dispatch' && user && currentStaff && (
          isDispatcherOrAdmin ? (
            <DispatchBoardPanel
              orders={orders}
              drivers={driversList}
              isAdmin={isAdmin}
              zaloPhone={pricingConfig.zaloPhone}
              zaloGroupUrl={pricingConfig.zaloGroupUrl}
              onAssignDriver={handleAssignDriver}
              onUpdateStatus={handleUpdateOrderStatus}
              onToggleOrderPriority={handleToggleOrderPriority}
              onDeleteOrder={handleDeleteOrder}
              onCopyMessage={copyTextToClipboard}
              onNotifyZaloOpen={handleNotifyZaloOpen}
            />
          ) : (
            <DriverCockpitPanel
              currentStaff={currentStaff}
              myOrders={myOrdersForDisplay}
              openPoolOrders={openPoolForDisplay}
              onChangeAvailability={handleChangeAvailability}
              onClaimOrder={handleClaimOrder}
              onAdvanceOrderStatus={handleAdvanceOrderStatus}
            />
          )
        )}

        {activeTab === 'driver' && user && currentStaff && (
          <DriverCockpitPanel
            currentStaff={currentStaff}
            myOrders={myOrdersForDisplay}
            openPoolOrders={openPoolForDisplay}
            onChangeAvailability={handleChangeAvailability}
            onClaimOrder={handleClaimOrder}
            onAdvanceOrderStatus={handleAdvanceOrderStatus}
          />
        )}

        {activeTab === 'cod_staff' && user && currentStaff && (
          <CodAndStaffPanel
            isAdmin={isAdmin}
            isDriverOnly={isDriver}
            canSettleCod={isDispatcherOrAdmin}
            currentUid={currentStaff.uid}
            orders={isDriver ? myOrdersForDisplay : orders}
            settlements={settlements}
            staffList={isDispatcherOrAdmin ? staffList : []}
            accessRequests={isAdmin ? accessRequests : []}
            auditLogs={isAdmin ? auditLogs : []}
            onSettleDriverCod={handleSettleDriverCod}
            onApproveRequest={handleApproveRequest}
            onRejectRequest={handleRejectRequest}
            onChangeStaffRole={handleChangeStaffRole}
          />
        )}
      </main>

      {/* Floating Toast */}
      {toastText && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-[#8bc53f]/60 bg-[#111a10] px-4 py-2.5 text-xs font-bold text-[#eef5ea] shadow-2xl">
          {toastText}
        </div>
      )}
    </div>
  );
};

export default App;
