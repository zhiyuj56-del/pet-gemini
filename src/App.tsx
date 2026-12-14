import { useCallback, useEffect, useRef, useState } from 'react';
import { DiscoverScreen } from './components/DiscoverScreen';
import { MyAdoptionsScreen } from './components/MyAdoptionsScreen';
import { PetDetailScreen } from './components/PetDetailScreen';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  INITIAL_APPLICATIONS,
  INITIAL_FAVORITE_IDS,
  INITIAL_MESSAGE_THREADS,
  INITIAL_PETS,
} from './data/mockPets';
import { api, setAuthToken } from './services/api';
import {
  AdoptionApplication,
  MessageThread,
  MyAdoptionsTab,
  Pet,
  ScreenRoute,
  UserProfile,
} from './types/adoption';

const AUTO_SYNC_INTERVAL_MS = 3500;

function upsertThread(prev: MessageThread[], thread: MessageThread): MessageThread[] {
  return [thread, ...prev.filter((t) => t.id !== thread.id)];
}

function upsertApplication(
  prev: AdoptionApplication[],
  application: AdoptionApplication
): AdoptionApplication[] {
  const exists = prev.some((a) => a.id === application.id);
  if (exists) {
    return prev.map((a) => (a.id === application.id ? application : a));
  }
  return [application, ...prev];
}

export default function App() {
  const [route, setRoute] = useState<ScreenRoute>('welcome');
  const [previousRoute, setPreviousRoute] = useState<ScreenRoute>('discover');
  const [pets, setPets] = useState<Pet[]>(INITIAL_PETS);
  const [selectedPetId, setSelectedPetId] = useState<string>(INITIAL_PETS[0].id);
  const [myAdoptionsTab, setMyAdoptionsTab] = useState<MyAdoptionsTab>('progress');
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);

  const [selectedDistrict, setSelectedDistrict] = useState<string>('北京 · 朝阳区');
  const [favoriteIds, setFavoriteIds] = useState<string[]>(INITIAL_FAVORITE_IDS);
  const [applications, setApplications] = useState<AdoptionApplication[]>(INITIAL_APPLICATIONS);
  const [messageThreads, setMessageThreads] = useState<MessageThread[]>(INITIAL_MESSAGE_THREADS);
  const [user, setUser] = useState<UserProfile>({
    name: '林小满',
    phone: '138****6210',
    city: '北京',
    district: '朝阳区',
    verified: true,
    isLoggedIn: false,
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [backendNotice, setBackendNotice] = useState<string | null>(null);

  const routeRef = useRef<ScreenRoute>(route);
  const selectedPetIdRef = useRef<string>(selectedPetId);
  const pendingMutationsRef = useRef<number>(0);
  const isSyncingRef = useRef<boolean>(false);
  const hasHydratedRef = useRef<boolean>(false);
  const snapshotsRef = useRef({
    pets: '',
    petIds: [] as string[],
    favorites: '',
    applications: '',
    threads: '',
    user: '',
  });

  useEffect(() => {
    routeRef.current = route;
  }, [route]);

  useEffect(() => {
    selectedPetIdRef.current = selectedPetId;
  }, [selectedPetId]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const syncFromServer = useCallback(
    async (isInitial = false) => {
      if (!isInitial && (pendingMutationsRef.current > 0 || isSyncingRef.current)) {
        return;
      }
      isSyncingRef.current = true;
      try {
        const data = await api.fetchBootstrap();
        if (!isInitial && pendingMutationsRef.current > 0) {
          return;
        }

        const nextPetsJson = JSON.stringify(data.pets);
        const nextFavJson = JSON.stringify(data.favoriteIds);
        const nextAppsJson = JSON.stringify(data.applications);
        const nextThreadsJson = JSON.stringify(data.messageThreads);
        const nextUserJson = JSON.stringify(data.user);

        const prevPetIds = snapshotsRef.current.petIds;
        const nextPetIds = data.pets.map((p) => p.id);

        if (nextPetsJson !== snapshotsRef.current.pets) {
          setPets(data.pets);

          if (hasHydratedRef.current) {
            const addedCount = nextPetIds.filter((id) => !prevPetIds.includes(id)).length;
            const removedCount = prevPetIds.filter((id) => !nextPetIds.includes(id)).length;

            if (
              routeRef.current === 'detail' &&
              !nextPetIds.includes(selectedPetIdRef.current)
            ) {
              setRoute('discover');
              showToast('当前查看的宠物已被领养或已下线，已为您返回发现页');
            } else if (addedCount > 0) {
              showToast(`发现页已自动同步新增 ${addedCount} 只待领养毛孩子`);
            } else if (removedCount > 0 && routeRef.current === 'discover') {
              showToast('宠物上线状态已实时更新');
            }
          }

          if (data.pets.length > 0) {
            setSelectedPetId((prev) =>
              data.pets.some((p) => p.id === prev) ? prev : data.pets[0].id
            );
          }

          snapshotsRef.current.pets = nextPetsJson;
          snapshotsRef.current.petIds = nextPetIds;
        }

        if (nextFavJson !== snapshotsRef.current.favorites) {
          setFavoriteIds(data.favoriteIds);
          snapshotsRef.current.favorites = nextFavJson;
        }

        if (nextAppsJson !== snapshotsRef.current.applications) {
          setApplications(data.applications);
          snapshotsRef.current.applications = nextAppsJson;
        }

        if (nextThreadsJson !== snapshotsRef.current.threads) {
          setMessageThreads(data.messageThreads);
          snapshotsRef.current.threads = nextThreadsJson;
        }

        if (nextUserJson !== snapshotsRef.current.user) {
          setUser(data.user);
          if (data.user.selectedDistrict) {
            setSelectedDistrict(data.user.selectedDistrict);
          }
          snapshotsRef.current.user = nextUserJson;
        }

        hasHydratedRef.current = true;
        setBackendNotice(null);
      } catch (err) {
        if (isInitial) {
          const msg = err instanceof Error ? err.message : '后端连接失败';
          setBackendNotice(msg);
        }
      } finally {
        isSyncingRef.current = false;
      }
    },
    [showToast]
  );

  useEffect(() => {
    void syncFromServer(true);

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncFromServer(false);
      }
    }, AUTO_SYNC_INTERVAL_MS);

    const handleWakeSync = () => {
      if (document.visibilityState === 'visible') {
        void syncFromServer(false);
      }
    };

    window.addEventListener('focus', handleWakeSync);
    document.addEventListener('visibilitychange', handleWakeSync);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleWakeSync);
      document.removeEventListener('visibilitychange', handleWakeSync);
    };
  }, [syncFromServer]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const withMutation = async <T,>(fn: () => Promise<T>): Promise<T> => {
    pendingMutationsRef.current += 1;
    try {
      return await fn();
    } finally {
      pendingMutationsRef.current = Math.max(0, pendingMutationsRef.current - 1);
    }
  };

  const unreadMessageCount = messageThreads.reduce(
    (sum, t) => sum + t.unreadCount,
    0
  );

  const markThreadAsRead = async (threadId: string) => {
    setMessageThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t))
    );
    try {
      await withMutation(() => api.markThreadAsRead(threadId));
    } catch {
      // ignore non-critical read state sync error
    }
  };

  const handleSelectDistrict = async (district: string, notifyToast = false) => {
    setSelectedDistrict(district);
    const parts = district.split('·').map((s) => s.trim());
    if (parts.length >= 2) {
      setUser((prev) => ({ ...prev, city: parts[0], district: parts[1] }));
    }
    if (notifyToast) {
      showToast(`已切换至 ${district}`);
    }
    try {
      const res = await withMutation(() => api.updateProfile({ selectedDistrict: district }));
      setUser(res.user);
      snapshotsRef.current.user = JSON.stringify(res.user);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '地区同步失败');
    }
  };

  const handleSelectThread = (threadId: string | null) => {
    setActiveThreadId(threadId);
    if (threadId) {
      void markThreadAsRead(threadId);
    }
  };

  const handleOpenPetMessages = async (petId: string) => {
    try {
      const { thread } = await withMutation(() => api.ensureThreadForPet(petId));
      setMessageThreads((prev) => upsertThread(prev, thread));
      setActiveThreadId(thread.id);
      await markThreadAsRead(thread.id);
    } catch (err) {
      const existing = messageThreads.find((t) => t.petId === petId);
      if (existing) {
        setActiveThreadId(existing.id);
      }
      showToast(err instanceof Error ? err.message : '打开会话失败');
    }
    setMyAdoptionsTab('messages');
    setRoute('my-adoptions');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleSendMessage = async (threadId: string, content: string) => {
    const optimisticMsg = {
      id: `msg-temp-${Date.now()}`,
      sender: 'user' as const,
      senderName: user.name || '我',
      content,
      timestamp: '发送中...',
    };

    setMessageThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? { ...t, unreadCount: 0, messages: [...t.messages, optimisticMsg] }
          : t
      )
    );

    try {
      const res = await withMutation(() => api.sendThreadMessage(threadId, content));
      setMessageThreads((prev) => {
        const next = prev.map((t) => (t.id === threadId ? res.thread : t));
        snapshotsRef.current.threads = JSON.stringify(next);
        return next;
      });
    } catch (err) {
      setMessageThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? { ...t, messages: t.messages.filter((m) => m.id !== optimisticMsg.id) }
            : t
        )
      );
      showToast(err instanceof Error ? err.message : '消息发送失败');
    }
  };

  const handleSendShelterMessageFromDetail = async (petId: string, content: string) => {
    try {
      const res = await withMutation(() => api.sendQuickPetMessage(petId, content));
      setMessageThreads((prev) => {
        const next = upsertThread(prev, res.thread);
        snapshotsRef.current.threads = JSON.stringify(next);
        return next;
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : '发送留言失败');
    }
  };

  const handleToggleFavorite = async (petId: string) => {
    const pet = pets.find((p) => p.id === petId);
    try {
      const res = await withMutation(() => api.toggleFavorite(petId));
      setFavoriteIds(res.favoriteIds);
      snapshotsRef.current.favorites = JSON.stringify(res.favoriteIds);
      if (pet) {
        showToast(res.favorited ? `已收藏「${pet.name}」` : `已将「${pet.name}」移出收藏`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '收藏操作失败');
    }
  };

  const handleOpenPetDetail = (petId: string) => {
    setSelectedPetId(petId);
    setPreviousRoute(route === 'detail' ? 'discover' : route);
    setRoute('detail');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleSubmitApplication = async (
    petId: string,
    housing: string,
    experience: string
  ) => {
    const pet = pets.find((p) => p.id === petId);
    try {
      const res = await withMutation(() =>
        api.submitApplication({ petId, housing, experience })
      );
      setApplications((prev) => {
        const next = upsertApplication(prev, res.application);
        snapshotsRef.current.applications = JSON.stringify(next);
        return next;
      });
      setMessageThreads((prev) => {
        const next = upsertThread(prev, res.thread);
        snapshotsRef.current.threads = JSON.stringify(next);
        return next;
      });
      setMyAdoptionsTab('progress');
      setRoute('my-adoptions');
      window.scrollTo({ top: 0, behavior: 'instant' });
      showToast(`已提交「${pet?.name ?? '宠物'}」的领养申请`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '提交领养申请失败');
    }
  };

  const handleBookMeeting = async (petId: string, slot: string, note: string) => {
    const pet = pets.find((p) => p.id === petId);
    try {
      const res = await withMutation(() => api.bookMeeting({ petId, slot, note }));
      setApplications((prev) => {
        const next = upsertApplication(prev, res.application);
        snapshotsRef.current.applications = JSON.stringify(next);
        return next;
      });
      setMessageThreads((prev) => {
        const next = upsertThread(prev, res.thread);
        snapshotsRef.current.threads = JSON.stringify(next);
        return next;
      });
      showToast(`已预约 ${slot} 与「${pet?.name ?? '宠物'}」见面`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '预约见面失败');
    }
  };

  const handleConfirmMeeting = async (applicationId: string, slot: string) => {
    try {
      const res = await withMutation(() => api.confirmMeeting(applicationId, slot));
      setApplications((prev) => {
        const next = upsertApplication(prev, res.application);
        snapshotsRef.current.applications = JSON.stringify(next);
        return next;
      });
      setMessageThreads((prev) => {
        const next = upsertThread(prev, res.thread);
        snapshotsRef.current.threads = JSON.stringify(next);
        return next;
      });
      showToast(`已确认见面时间：${slot}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '确认见面时间失败');
    }
  };

  const handleCompleteAdoption = async (applicationId: string) => {
    const targetApp = applications.find((a) => a.id === applicationId);
    const pet = targetApp ? pets.find((p) => p.id === targetApp.petId) : undefined;
    try {
      const res = await withMutation(() => api.completeAdoption(applicationId));
      setApplications((prev) => {
        const next = upsertApplication(prev, res.application);
        snapshotsRef.current.applications = JSON.stringify(next);
        return next;
      });
      setMessageThreads((prev) => {
        const next = upsertThread(prev, res.thread);
        snapshotsRef.current.threads = JSON.stringify(next);
        return next;
      });
      showToast(`「${pet?.name ?? '毛孩子'}」领养成功！工作人员已发来确认消息`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '确认领养失败');
    }
  };

  const handleWithdrawApplication = async (applicationId: string) => {
    try {
      await withMutation(() => api.withdrawApplication(applicationId));
      setApplications((prev) => {
        const next = prev.filter((a) => a.id !== applicationId);
        snapshotsRef.current.applications = JSON.stringify(next);
        return next;
      });
      showToast('已撤回该条领养申请');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '撤回申请失败');
    }
  };

  const handleAuthComplete = async (
    name: string,
    phone: string,
    code: string,
    mode: 'login' | 'register'
  ) => {
    const res = await withMutation(() =>
      api.loginOrRegister({
        name,
        phone,
        code,
        mode,
        selectedDistrict,
      })
    );
    setAuthToken(res.token);
    setUser(res.user);
    setFavoriteIds(res.favoriteIds);
    setApplications(res.applications);
    setMessageThreads(res.messageThreads);
    snapshotsRef.current.user = JSON.stringify(res.user);
    snapshotsRef.current.favorites = JSON.stringify(res.favoriteIds);
    snapshotsRef.current.applications = JSON.stringify(res.applications);
    snapshotsRef.current.threads = JSON.stringify(res.messageThreads);
    if (res.user.selectedDistrict) {
      setSelectedDistrict(res.user.selectedDistrict);
    }
    setBackendNotice(null);
    setRoute('discover');
    window.scrollTo({ top: 0, behavior: 'instant' });
    showToast(
      mode === 'register'
        ? `欢迎加入暖爪领养，${res.user.name}`
        : `欢迎回来，${res.user.name}`
    );
  };

  const handleUpdateUser = async (name: string, phone: string) => {
    try {
      const res = await withMutation(() => api.updateProfile({ name, phone }));
      setUser(res.user);
      snapshotsRef.current.user = JSON.stringify(res.user);
      showToast('实名领养人资料已更新');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新资料失败');
    }
  };

  const activePet = pets.find((p) => p.id === selectedPetId) || pets[0] || INITIAL_PETS[0];
  const existingAppForActivePet = applications.find(
    (app) => app.petId === activePet.id
  );

  return (
    <>
      {backendNotice && (
        <div
          role="alert"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-[12px] flex items-center justify-center gap-2 text-center"
        >
          <span className="font-semibold">后端/Supabase 未就绪：</span>
          <span>{backendNotice}</span>
        </div>
      )}

      {route === 'welcome' && (
        <WelcomeScreen
          user={user}
          selectedDistrict={selectedDistrict}
          onSelectDistrict={(dist) => void handleSelectDistrict(dist, false)}
          onStartExplore={() => {
            setRoute('discover');
            window.scrollTo({ top: 0, behavior: 'instant' });
          }}
          onAuthComplete={handleAuthComplete}
        />
      )}

      {route === 'discover' && (
        <DiscoverScreen
          pets={pets}
          favoriteIds={favoriteIds}
          unreadMessageCount={unreadMessageCount}
          applicationCount={applications.length}
          selectedDistrict={selectedDistrict}
          onSelectDistrict={(dist) => void handleSelectDistrict(dist, true)}
          onToggleFavorite={(petId) => void handleToggleFavorite(petId)}
          onSelectPet={handleOpenPetDetail}
          onNavigateFavorites={() => {
            setMyAdoptionsTab('favorites');
            setRoute('my-adoptions');
            window.scrollTo({ top: 0, behavior: 'instant' });
          }}
          onNavigateMessages={() => {
            setMyAdoptionsTab('messages');
            setRoute('my-adoptions');
            window.scrollTo({ top: 0, behavior: 'instant' });
          }}
          onNavigateMyAdoptions={() => {
            setMyAdoptionsTab('progress');
            setRoute('my-adoptions');
            window.scrollTo({ top: 0, behavior: 'instant' });
          }}
          onBackToWelcome={() => {
            setRoute('welcome');
            window.scrollTo({ top: 0, behavior: 'instant' });
          }}
        />
      )}

      {route === 'detail' && (
        <PetDetailScreen
          pet={activePet}
          isFavorite={favoriteIds.includes(activePet.id)}
          existingApplication={existingAppForActivePet}
          onBack={() => {
            setRoute(previousRoute === 'my-adoptions' ? 'my-adoptions' : 'discover');
            window.scrollTo({ top: 0, behavior: 'instant' });
          }}
          onToggleFavorite={(petId) => void handleToggleFavorite(petId)}
          onSubmitApplication={(petId, housing, experience) =>
            void handleSubmitApplication(petId, housing, experience)
          }
          onBookMeeting={(petId, slot, note) =>
            void handleBookMeeting(petId, slot, note)
          }
          onSendShelterMessage={(petId, content) =>
            void handleSendShelterMessageFromDetail(petId, content)
          }
          onOpenPetMessages={(petId) => void handleOpenPetMessages(petId)}
          onGoToMyAdoptions={() => {
            setMyAdoptionsTab('progress');
            setRoute('my-adoptions');
            window.scrollTo({ top: 0, behavior: 'instant' });
          }}
        />
      )}

      {route === 'my-adoptions' && (
        <MyAdoptionsScreen
          pets={pets}
          applications={applications}
          favoriteIds={favoriteIds}
          messageThreads={messageThreads}
          activeThreadId={activeThreadId}
          activeTab={myAdoptionsTab}
          user={user}
          onChangeTab={(tab) => {
            setMyAdoptionsTab(tab);
            if (tab === 'messages' && activeThreadId) {
              void markThreadAsRead(activeThreadId);
            }
          }}
          onSelectThread={handleSelectThread}
          onOpenPetMessages={(petId) => void handleOpenPetMessages(petId)}
          onSendMessage={(threadId, content) =>
            void handleSendMessage(threadId, content)
          }
          onSelectPet={handleOpenPetDetail}
          onToggleFavorite={(petId) => void handleToggleFavorite(petId)}
          onConfirmMeeting={(appId, slot) => void handleConfirmMeeting(appId, slot)}
          onCompleteAdoption={(appId) => void handleCompleteAdoption(appId)}
          onWithdrawApplication={(appId) => void handleWithdrawApplication(appId)}
          onNavigateDiscover={() => {
            setRoute('discover');
            window.scrollTo({ top: 0, behavior: 'instant' });
          }}
          onUpdateUser={(name, phone) => void handleUpdateUser(name, phone)}
        />
      )}

      {/* Subtle Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-light-inverse-surface text-light-inverse-on-surface text-[13px] font-medium shadow-md pointer-events-none whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </>
  );
}
