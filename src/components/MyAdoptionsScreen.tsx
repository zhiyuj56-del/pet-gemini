import React, { useEffect, useState } from 'react';
import {
  AdoptionApplication,
  MessageThread,
  MyAdoptionsTab,
  Pet,
  UserProfile,
} from '../types/adoption';
import { BottomNav } from './BottomNav';
import { SafeImage } from './SafeImage';

interface MyAdoptionsScreenProps {
  pets: Pet[];
  applications: AdoptionApplication[];
  favoriteIds: string[];
  messageThreads: MessageThread[];
  activeThreadId: string | null;
  activeTab: MyAdoptionsTab;
  user: UserProfile;
  onChangeTab: (tab: MyAdoptionsTab) => void;
  onSelectThread: (threadId: string | null) => void;
  onOpenPetMessages: (petId: string) => void;
  onSendMessage: (threadId: string, content: string) => void;
  onSelectPet: (petId: string) => void;
  onToggleFavorite: (petId: string) => void;
  onConfirmMeeting: (applicationId: string, slot: string) => void;
  onCompleteAdoption: (applicationId: string) => void;
  onWithdrawApplication: (applicationId: string) => void;
  onNavigateDiscover: () => void;
  onUpdateUser: (name: string, phone: string) => void;
}

const STEP_LABELS = ['提交申请', '机构初审', '线下见面', '接宠回家'] as const;

const CONFIRM_SLOTS = [
  '本周六 14:00（推荐）',
  '本周六 16:00',
  '本周日 10:30',
  '本周日 14:30',
];

export const MyAdoptionsScreen: React.FC<MyAdoptionsScreenProps> = ({
  pets,
  applications,
  favoriteIds,
  messageThreads,
  activeThreadId,
  activeTab,
  user,
  onChangeTab,
  onSelectThread,
  onOpenPetMessages,
  onSendMessage,
  onSelectPet,
  onToggleFavorite,
  onConfirmMeeting,
  onCompleteAdoption,
  onWithdrawApplication,
  onNavigateDiscover,
  onUpdateUser,
}) => {
  const [confirmingApp, setConfirmingApp] = useState<AdoptionApplication | null>(null);
  const [completingApp, setCompletingApp] = useState<AdoptionApplication | null>(null);
  const [chosenSlot, setChosenSlot] = useState(CONFIRM_SLOTS[0]);
  const [detailApp, setDetailApp] = useState<AdoptionApplication | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const [editName, setEditName] = useState(user.name);
  const [editPhone, setEditPhone] = useState(user.phone);
  const [chatInput, setChatInput] = useState('');

  useEffect(() => {
    setEditName(user.name);
    setEditPhone(user.phone);
  }, [user.name, user.phone]);

  // On mobile, null activeThreadId means showing list; on desktop lg:, auto-fallback to first thread
  const selectedThread =
    messageThreads.find((t) => t.id === activeThreadId) || null;

  const totalUnread = messageThreads.reduce((sum, t) => sum + t.unreadCount, 0);
  const favoritePets = pets.filter((pet) => favoriteIds.includes(pet.id));

  const getPetById = (id: string) => pets.find((p) => p.id === id);

  useEffect(() => {
    if (activeTab === 'messages' && activeThreadId) {
      setChatInput('');
    }
  }, [activeTab, activeThreadId]);

  const handleConfirmSlotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmingApp) return;
    onConfirmMeeting(confirmingApp.id, chosenSlot.replace('（推荐）', ''));
    setConfirmingApp(null);
  };

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim() || !editPhone.trim()) return;
    onUpdateUser(editName.trim(), editPhone.trim());
    setShowProfileModal(false);
  };

  const handleChatSubmit = (e: React.FormEvent, targetThreadId: string) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendMessage(targetThreadId, chatInput.trim());
    setChatInput('');
  };

  const desktopFallbackThread = selectedThread || messageThreads[0] || null;

  return (
    <div className="min-h-screen w-full bg-light-surface flex flex-col pb-24">
      {/* Top App Header */}
      <header className="sticky top-0 z-20 bg-light-surface/95 backdrop-blur-md border-b border-light-outline-variant px-page-margin sm:px-6 lg:px-10 py-gutter-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col">
            <h1 className="font-headline text-[24px] leading-8 font-bold tracking-[-0.25px] text-light-on-surface">
              我的领养
            </h1>
            <span className="text-[12px] leading-[18px] text-light-primary font-label font-medium">
              实名认证领养人 · {user.city}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onChangeTab('messages');
              }}
              aria-label="查看消息通知"
              className={`relative inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors ${
                activeTab === 'messages'
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">chat_bubble</span>
              {totalUnread > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-accent text-white font-mono text-[10px] leading-4 font-medium text-center tabular-nums">
                  {totalUnread}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditName(user.name);
                setEditPhone(user.phone);
                setShowProfileModal(true);
              }}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-[36px] rounded-full bg-success-container text-on-success-container font-label text-[12px] leading-[18px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined material-symbols-filled text-[15px]">
                verified_user
              </span>
              <span>已实名</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-page-margin sm:px-6 lg:px-10 pt-gutter-lg flex flex-col gap-gutter-xl">
        {/* Segmented Tabs: 领养进度 / 我的收藏 / 消息 */}
        <div
          className="grid grid-cols-3 gap-gutter-xs p-gutter-xs rounded-[8px] bg-light-surface-container-low border border-light-outline-variant max-w-lg w-full"
          role="tablist"
          aria-label="领养记录分类"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'progress'}
            onClick={() => onChangeTab('progress')}
            className={`py-gutter-sm px-2 sm:px-gutter-md min-h-[40px] rounded-[4px] font-label text-[13px] sm:text-[14px] leading-5 font-semibold transition-colors duration-150 whitespace-nowrap ${
              activeTab === 'progress'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-xs'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span className="tabular-nums">领养进度 ({applications.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'favorites'}
            onClick={() => onChangeTab('favorites')}
            className={`py-gutter-sm px-2 sm:px-gutter-md min-h-[40px] rounded-[4px] font-label text-[13px] sm:text-[14px] leading-5 font-semibold transition-colors duration-150 whitespace-nowrap ${
              activeTab === 'favorites'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-xs'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span className="tabular-nums">我的收藏 ({favoritePets.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'messages'}
            onClick={() => onChangeTab('messages')}
            className={`py-gutter-sm px-2 sm:px-gutter-md min-h-[40px] rounded-[4px] font-label text-[13px] sm:text-[14px] leading-5 font-semibold transition-colors duration-150 whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
              activeTab === 'messages'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-xs'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span>消息</span>
            {totalUnread > 0 ? (
              <span className="px-1.5 py-0.5 rounded-full bg-accent text-white font-mono text-[10px] leading-none tabular-nums">
                {totalUnread}
              </span>
            ) : (
              <span className="font-mono text-[12px] tabular-nums">
                ({messageThreads.length})
              </span>
            )}
          </button>
        </div>

        {/* Panel 1: 领养进度 */}
        {activeTab === 'progress' && (
          <section aria-label="领养进度列表" className="flex flex-col gap-gutter-lg">
            {applications.length === 0 ? (
              <div className="rounded-[12px] bg-light-surface-container-lowest border border-light-outline-variant p-8 flex flex-col items-center justify-center text-center gap-3">
                <span className="material-symbols-outlined text-[36px] text-light-outline">
                  assignment
                </span>
                <div className="flex flex-col gap-1">
                  <p className="text-[16px] font-semibold text-light-on-surface">
                    暂无进行中的领养申请
                  </p>
                  <p className="text-[13px] text-light-on-surface-variant">
                    前往发现页查看待领养猫狗档案，找到投缘的它并提交申请
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onNavigateDiscover}
                  className="mt-1 px-5 py-2.5 min-h-[44px] rounded-[8px] bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container transition-colors"
                >
                  去发现毛孩子
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
                {applications.map((app) => {
                  const pet = getPetById(app.petId);
                  if (!pet) return null;

                  const badgeToneClass =
                    app.statusTone === 'warning'
                      ? 'bg-warning-container text-on-warning-container'
                      : app.statusTone === 'success'
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-light-surface-variant text-light-on-surface-variant';

                  const isCompleted = app.actionType === 'completed' || app.currentStep === 4;
                  const canCompleteAdoption =
                    app.currentStep === 3 && Boolean(app.meetingSlot) && !isCompleted;

                  return (
                    <article
                      key={app.id}
                      className="rounded-[12px] bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-md"
                    >
                      <div className="flex flex-col gap-gutter-md">
                        <header className="flex items-start justify-between gap-gutter-sm">
                          <div className="flex items-center gap-gutter-md min-w-0">
                            <div className="w-14 h-14 rounded-[8px] overflow-hidden border border-light-outline-variant shrink-0 bg-light-surface-container-low">
                              <SafeImage
                                src={pet.imageUrl}
                                alt={`${pet.breed}${pet.name}`}
                                className="w-full h-full object-cover"
                                fallbackLabel={pet.name}
                              />
                            </div>
                            <div className="flex flex-col gap-gutter-xs min-w-0">
                              <h2 className="font-title text-[16px] leading-6 font-semibold text-light-on-surface truncate">
                                {pet.name} · {pet.breed.replace('中华', '')}
                              </h2>
                              <p className="font-mono text-[12px] leading-4 font-medium text-light-on-surface-variant tabular-nums">
                                {app.code}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 px-gutter-md py-gutter-xs rounded-full text-[12px] leading-[18px] font-label font-medium whitespace-nowrap ${badgeToneClass}`}
                          >
                            {app.statusLabel}
                          </span>
                        </header>

                        {/* 4-Step Progress Stepper */}
                        <div
                          className="grid grid-cols-4 gap-gutter-xs pt-gutter-xs"
                          aria-label="领养审核步骤"
                        >
                          {STEP_LABELS.map((stepName, index) => {
                            const stepNum = index + 1;
                            const isStepCompleted = stepNum < app.currentStep;
                            const isCurrent = stepNum === app.currentStep;
                            const isMeetingCurrent =
                              isCurrent &&
                              app.currentStep === 3 &&
                              app.actionType === 'confirm-meeting';

                            let barColor = 'bg-light-surface-container-highest';
                            let labelColor = 'text-light-on-surface-variant';

                            if (isStepCompleted || (isCurrent && !isMeetingCurrent)) {
                              barColor = 'bg-light-primary';
                              labelColor = 'text-light-primary font-medium';
                            } else if (isMeetingCurrent) {
                              barColor = 'bg-accent';
                              labelColor = 'text-light-secondary font-medium';
                            }

                            return (
                              <div key={stepName} className="flex flex-col gap-gutter-xs">
                                <div className={`h-1.5 rounded-full ${barColor}`} />
                                <span
                                  className={`text-[11px] leading-4 font-label tracking-[0.2px] ${labelColor}`}
                                >
                                  {stepName}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        <p className="text-[14px] leading-[22px] text-light-on-surface-variant text-pretty">
                          {app.statusDescription}
                        </p>
                      </div>

                      <footer className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
                        {isCompleted ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onOpenPetMessages(pet.id)}
                              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-gutter-md py-gutter-sm rounded-[8px] bg-light-primary text-light-on-primary font-label text-[14px] leading-5 font-semibold hover:bg-light-primary-container transition-colors whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-[17px]">
                                mark_chat_read
                              </span>
                              <span>查看工作人员确认消息</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDetailApp(app)}
                              className="min-h-[44px] inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-[8px] bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-[14px] leading-5 font-semibold hover:bg-light-surface-container-low transition-colors whitespace-nowrap"
                            >
                              申请详情
                            </button>
                          </>
                        ) : app.actionType === 'confirm-meeting' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onSelectPet(pet.id)}
                              className="flex-1 min-h-[44px] inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-[8px] bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-[14px] leading-5 font-semibold hover:bg-light-surface-container-low transition-colors whitespace-nowrap"
                            >
                              查看档案
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setChosenSlot(CONFIRM_SLOTS[0]);
                                setConfirmingApp(app);
                              }}
                              className="flex-1 min-h-[44px] inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-[8px] bg-light-primary text-light-on-primary font-label text-[14px] leading-5 font-semibold hover:bg-light-primary-container transition-colors duration-150 whitespace-nowrap"
                            >
                              确认见面时间
                            </button>
                          </>
                        ) : canCompleteAdoption ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onOpenPetMessages(pet.id)}
                              className="min-h-[44px] inline-flex items-center justify-center gap-1 px-gutter-md py-gutter-sm rounded-[8px] bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-[14px] leading-5 font-semibold hover:bg-light-surface-container-low transition-colors whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-[17px]">
                                chat_bubble_outline
                              </span>
                              <span>联系工作人员</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setCompletingApp(app)}
                              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-gutter-md py-gutter-sm rounded-[8px] bg-light-primary text-light-on-primary font-label text-[14px] leading-5 font-semibold hover:bg-light-primary-container transition-colors whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-[17px]">
                                pets
                              </span>
                              <span>确认接宠回家（完成领养）</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setDetailApp(app)}
                              className="flex-1 min-h-[44px] inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-[8px] bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-[14px] leading-5 font-semibold hover:bg-light-surface-container-low transition-colors whitespace-nowrap"
                            >
                              查看申请详情
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenPetMessages(pet.id)}
                              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-gutter-md py-gutter-sm rounded-[8px] bg-light-surface-container-low text-light-primary font-label text-[14px] leading-5 font-semibold hover:bg-light-surface-variant transition-colors whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-[17px]">
                                chat_bubble_outline
                              </span>
                              <span>沟通进度</span>
                            </button>
                          </>
                        )}
                      </footer>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Panel 2: 我的收藏 */}
        {activeTab === 'favorites' && (
          <section aria-label="我的收藏列表" className="flex flex-col gap-gutter-md">
            {favoritePets.length === 0 ? (
              <div className="rounded-[12px] bg-light-surface-container-lowest border border-light-outline-variant p-8 flex flex-col items-center justify-center text-center gap-3">
                <span className="material-symbols-outlined text-[36px] text-light-outline">
                  favorite_border
                </span>
                <div className="flex flex-col gap-1">
                  <p className="text-[16px] font-semibold text-light-on-surface">
                    还没有收藏任何毛孩子
                  </p>
                  <p className="text-[13px] text-light-on-surface-variant">
                    在发现页点击右上角红心，即可将心仪的宠物加入收藏夹对比
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onNavigateDiscover}
                  className="mt-1 px-5 py-2.5 min-h-[44px] rounded-[8px] bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container transition-colors"
                >
                  去逛逛待领养
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-gutter-md lg:gap-4 items-stretch">
                {favoritePets.map((pet) => (
                  <article
                    key={pet.id}
                    className="h-full rounded-[12px] bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex flex-col hover:border-light-primary transition-colors"
                  >
                    <div
                      onClick={() => onSelectPet(pet.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectPet(pet.id);
                        }
                      }}
                      tabIndex={0}
                      role="button"
                      aria-label={`查看 ${pet.name} 详情`}
                      className="cursor-pointer focus-visible:outline-2 focus-visible:outline-light-primary"
                    >
                      <div className="relative aspect-[4/3] w-full bg-light-surface-container-low overflow-hidden">
                        <SafeImage
                          src={pet.imageUrl}
                          alt={`${pet.breed}${pet.name}`}
                          className="w-full h-full object-cover"
                          fallbackLabel={pet.name}
                        />
                        <button
                          type="button"
                          aria-label={`取消收藏${pet.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(pet.id);
                          }}
                          className="absolute top-2 right-2 w-9 h-9 rounded-full bg-light-surface-container-lowest/95 text-accent flex items-center justify-center border border-light-outline-variant hover:bg-light-surface-container-low transition-colors"
                        >
                          <span className="material-symbols-outlined material-symbols-filled text-[18px]">
                            favorite
                          </span>
                        </button>
                      </div>
                      <div className="p-gutter-md pb-2 flex flex-col gap-gutter-xs">
                        <div className="flex items-center justify-between gap-1">
                          <h3 className="font-title text-[16px] leading-6 font-semibold text-light-on-surface truncate">
                            {pet.name}
                          </h3>
                          <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums shrink-0">
                            {pet.distance}
                          </span>
                        </div>
                        <p className="text-[12px] leading-[18px] text-light-on-surface-variant truncate">
                          {pet.breed.replace('中华', '')} · {pet.age}
                        </p>
                      </div>
                    </div>

                    <div className="mt-auto px-gutter-md pb-gutter-md pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenPetMessages(pet.id)}
                        className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-light-surface-container-low text-light-primary text-[12px] font-label font-semibold hover:bg-light-surface-variant transition-colors whitespace-nowrap"
                      >
                        <span className="material-symbols-outlined text-[15px]">
                          chat_bubble_outline
                        </span>
                        <span>联系工作人员</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Panel 3: 消息通知与工作人员确认 */}
        {activeTab === 'messages' && (
          <section aria-label="消息与救助站对话" className="flex flex-col gap-gutter-md">
            {messageThreads.length === 0 ? (
              <div className="rounded-[12px] bg-light-surface-container-lowest border border-light-outline-variant p-8 flex flex-col items-center justify-center text-center gap-3">
                <span className="material-symbols-outlined text-[36px] text-light-outline">
                  chat_bubble_outline
                </span>
                <div className="flex flex-col gap-1">
                  <p className="text-[16px] font-semibold text-light-on-surface">
                    暂无对话消息
                  </p>
                  <p className="text-[13px] text-light-on-surface-variant">
                    在宠物档案页、收藏夹或领养进度中点击联系救助站，即可与工作人员实时沟通
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onNavigateDiscover}
                  className="mt-1 px-5 py-2.5 min-h-[44px] rounded-[8px] bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container transition-colors"
                >
                  去查看待领养宠物
                </button>
              </div>
            ) : (
              <div className="lg:grid lg:grid-cols-12 lg:gap-6 items-stretch">
                {/* Thread List (hidden on mobile when a specific thread is open) */}
                <div
                  className={`lg:col-span-5 flex flex-col gap-2.5 ${
                    selectedThread ? 'hidden lg:flex' : 'flex'
                  }`}
                >
                  {messageThreads.map((thread) => {
                    const lastMsg = thread.messages[thread.messages.length - 1];
                    const isActive =
                      (selectedThread && selectedThread.id === thread.id) ||
                      (!selectedThread && desktopFallbackThread?.id === thread.id);

                    return (
                      <button
                        key={thread.id}
                        type="button"
                        onClick={() => onSelectThread(thread.id)}
                        className={`w-full text-left rounded-[12px] p-gutter-md border transition-colors flex items-start gap-gutter-md ${
                          isActive
                            ? 'bg-light-surface-container-lowest border-light-primary'
                            : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary/60'
                        }`}
                      >
                        <div className="relative w-12 h-12 rounded-full overflow-hidden border border-light-outline-variant shrink-0 bg-light-surface-container-low">
                          <SafeImage
                            src={thread.shelterAvatar}
                            alt={thread.shelterName}
                            className="w-full h-full object-cover"
                            fallbackLabel={thread.shelterName}
                          />
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1 min-w-0">
                              <span className="font-title text-[15px] font-semibold text-light-on-surface truncate">
                                {thread.shelterName}
                              </span>
                              <span className="material-symbols-outlined material-symbols-filled text-[14px] text-light-primary shrink-0">
                                verified
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums shrink-0">
                              {lastMsg?.timestamp || ''}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[12px] text-light-primary font-medium truncate">
                              关联宠物：{thread.petName}
                            </p>
                            {thread.unreadCount > 0 && (
                              <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-accent text-white font-mono text-[10px] leading-[18px] font-semibold text-center tabular-nums shrink-0">
                                {thread.unreadCount}
                              </span>
                            )}
                          </div>
                          <p className="text-[13px] text-light-on-surface-variant line-clamp-1">
                            {lastMsg?.content || '点击开始咨询沟通'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Active Conversation View */}
                {(selectedThread || desktopFallbackThread) && (
                  <div
                    className={`lg:col-span-7 rounded-[12px] bg-light-surface-container-lowest border border-light-outline-variant flex flex-col min-h-[480px] max-h-[640px] overflow-hidden ${
                      selectedThread ? 'flex' : 'hidden lg:flex'
                    }`}
                  >
                    {(() => {
                      const active = selectedThread || desktopFallbackThread!;
                      const threadPet = getPetById(active.petId);
                      return (
                        <>
                          {/* Thread Header */}
                          <div className="px-gutter-lg py-gutter-md bg-light-surface-container-low border-b border-light-outline-variant flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <button
                                type="button"
                                onClick={() => onSelectThread(null)}
                                aria-label="返回消息列表"
                                className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface shrink-0"
                              >
                                <span className="material-symbols-outlined text-[18px]">
                                  arrow_back
                                </span>
                              </button>
                              <div className="flex flex-col min-w-0">
                                <div className="flex items-center gap-1">
                                  <h2 className="font-title text-[15px] font-semibold text-light-on-surface truncate">
                                    {active.shelterName}
                                  </h2>
                                  <span className="material-symbols-outlined material-symbols-filled text-[15px] text-light-primary shrink-0">
                                    verified
                                  </span>
                                </div>
                                <span className="text-[12px] text-light-on-surface-variant truncate">
                                  正在沟通：{active.petName}
                                  {threadPet ? ` · ${threadPet.breed.replace('中华', '')}` : ''}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onSelectPet(active.petId)}
                              className="shrink-0 px-3 py-1.5 min-h-[36px] rounded-[8px] bg-light-surface-container-lowest border border-light-outline-variant text-light-primary text-[12px] font-semibold hover:bg-light-surface-variant transition-colors whitespace-nowrap"
                            >
                              查看宠物档案
                            </button>
                          </div>

                          {/* Messages Feed */}
                          <div className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-4 bg-light-surface/50">
                            {active.messages.map((msg) => {
                              const isUser = msg.sender === 'user';
                              return (
                                <div
                                  key={msg.id}
                                  className={`flex flex-col gap-1 max-w-[88%] ${
                                    isUser ? 'self-end items-end' : 'self-start items-start'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 text-[11px] text-light-on-surface-variant px-1">
                                    <span className="font-medium">{msg.senderName}</span>
                                    <span className="font-mono tabular-nums">{msg.timestamp}</span>
                                  </div>

                                  <div
                                    className={`rounded-[12px] px-3.5 py-2.5 text-[14px] leading-[22px] ${
                                      isUser
                                        ? 'bg-light-primary text-light-on-primary'
                                        : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface'
                                    }`}
                                  >
                                    <p className="text-pretty whitespace-pre-line">
                                      {msg.content}
                                    </p>

                                    {msg.confirmationCard && (
                                      <div className="mt-3 rounded-[8px] bg-success-container/70 border border-success/25 p-3 flex flex-col gap-1.5 text-[12px] text-on-success-container">
                                        <div className="flex items-center gap-1.5 font-semibold text-[13px]">
                                          <span className="material-symbols-outlined material-symbols-filled text-[17px] text-success">
                                            verified
                                          </span>
                                          <span>领养成功确认单</span>
                                        </div>
                                        <div className="flex justify-between gap-2">
                                          <span className="opacity-80">确认单号</span>
                                          <span className="font-mono font-semibold tabular-nums">
                                            {msg.confirmationCard.code}
                                          </span>
                                        </div>
                                        <div className="flex justify-between gap-2">
                                          <span className="opacity-80">被领养宠物</span>
                                          <span className="font-semibold">
                                            {msg.confirmationCard.petName}
                                          </span>
                                        </div>
                                        <div className="flex justify-between gap-2">
                                          <span className="opacity-80">送养机构</span>
                                          <span className="font-semibold">
                                            {msg.confirmationCard.shelterName}
                                          </span>
                                        </div>
                                        <div className="flex justify-between gap-2">
                                          <span className="opacity-80">生效时间</span>
                                          <span className="font-mono tabular-nums">
                                            {msg.confirmationCard.adoptedAt}
                                          </span>
                                        </div>
                                        <p className="pt-1 border-t border-success/20 text-[11px] leading-4 opacity-90">
                                          {msg.confirmationCard.followUpNote}
                                        </p>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Composer */}
                          <form
                            onSubmit={(e) => handleChatSubmit(e, active.id)}
                            className="p-gutter-md bg-light-surface-container-lowest border-t border-light-outline-variant flex items-center gap-2"
                          >
                            <input
                              type="text"
                              value={chatInput}
                              onChange={(e) => setChatInput(e.target.value)}
                              placeholder={`给${active.shelterName}发送消息...`}
                              aria-label="输入消息内容"
                              className="flex-1 min-h-[44px] rounded-[8px] border border-light-outline-variant bg-light-surface-container-low px-3.5 text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:bg-light-surface-container-lowest focus:border-light-primary focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="min-h-[44px] px-4 rounded-[8px] bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0"
                            >
                              发送
                            </button>
                          </form>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Shared Bottom Navigation Shell */}
      <BottomNav
        activeTab={
          activeTab === 'favorites'
            ? 'favorites'
            : activeTab === 'messages'
              ? 'messages'
              : 'my-adoptions'
        }
        favoriteCount={favoritePets.length}
        unreadMessageCount={totalUnread}
        applicationCount={applications.length}
        onNavigateDiscover={onNavigateDiscover}
        onNavigateFavorites={() => onChangeTab('favorites')}
        onNavigateMessages={() => onChangeTab('messages')}
        onNavigateMyAdoptions={() => onChangeTab('progress')}
      />

      {/* Confirm Meeting Time Sheet */}
      {confirmingApp && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmingApp(null)}
        >
          <div
            className="w-full max-w-md rounded-t-[20px] sm:rounded-[16px] bg-light-surface-container-lowest p-gutter-xl flex flex-col gap-gutter-lg border border-light-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                  确认线下见面时间
                </h2>
                <p className="text-[12px] text-light-on-surface-variant mt-0.5">
                  申请单号：{confirmingApp.code} ·{' '}
                  {getPetById(confirmingApp.petId)?.shelter.name}
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setConfirmingApp(null)}
                className="w-8 h-8 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form className="flex flex-col gap-4" onSubmit={handleConfirmSlotSubmit}>
              <div className="flex flex-col gap-2">
                {CONFIRM_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setChosenSlot(slot)}
                    className={`min-h-[44px] px-4 py-2.5 rounded-[8px] border text-[14px] font-medium flex items-center justify-between transition-colors ${
                      chosenSlot === slot
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-variant'
                    }`}
                  >
                    <span>{slot}</span>
                    {chosenSlot === slot && (
                      <span className="material-symbols-outlined text-[18px]">check_circle</span>
                    )}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-[8px] bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container transition-colors"
              >
                确认前往见面
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Complete Adoption Confirmation Modal */}
      {completingApp && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setCompletingApp(null)}
        >
          <div
            className="w-full max-w-md rounded-t-[20px] sm:rounded-[16px] bg-light-surface-container-lowest p-gutter-xl flex flex-col gap-gutter-md border border-light-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                确认完成领养 · {getPetById(completingApp.petId)?.name}
              </h2>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setCompletingApp(null)}
                className="w-8 h-8 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <p className="text-[14px] leading-6 text-light-on-surface-variant">
              确认已与「{getPetById(completingApp.petId)?.shelter.name}」完成线下交接并签署科学领养协议吗？确认后工作人员将立即向您发送领养成功确认单。
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCompletingApp(null)}
                className="flex-1 min-h-[44px] rounded-[8px] border border-light-outline-variant text-light-on-surface text-[14px] font-semibold hover:bg-light-surface-container-low"
              >
                暂未交接
              </button>
              <button
                type="button"
                onClick={() => {
                  onCompleteAdoption(completingApp.id);
                  setCompletingApp(null);
                }}
                className="flex-1 min-h-[44px] rounded-[8px] bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container"
              >
                确认领养成功
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Application Detail Modal */}
      {detailApp && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDetailApp(null)}
        >
          <div
            className="w-full max-w-md rounded-t-[20px] sm:rounded-[16px] bg-light-surface-container-lowest p-gutter-xl flex flex-col gap-gutter-md border border-light-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                领养申请详情 · {getPetById(detailApp.petId)?.name}
              </h2>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setDetailApp(null)}
                className="w-8 h-8 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="rounded-[12px] bg-light-surface-container-low p-4 flex flex-col gap-3 text-[13px]">
              <div className="flex justify-between gap-2">
                <span className="text-light-on-surface-variant">申请单号</span>
                <span className="font-mono font-medium text-light-on-surface tabular-nums">
                  {detailApp.code}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-light-on-surface-variant">提交时间</span>
                <span className="font-mono text-light-on-surface tabular-nums">
                  {detailApp.submittedAt}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-light-on-surface-variant">当前进度</span>
                <span className="font-semibold text-light-primary">{detailApp.statusLabel}</span>
              </div>
              {detailApp.meetingSlot && (
                <div className="flex justify-between gap-2">
                  <span className="text-light-on-surface-variant">见面时间</span>
                  <span className="font-semibold text-light-on-surface">
                    {detailApp.meetingSlot}
                  </span>
                </div>
              )}
              <div className="border-t border-light-outline-variant pt-2 flex flex-col gap-1">
                <span className="text-light-on-surface-variant">居住与封窗情况</span>
                <span className="text-light-on-surface font-medium">{detailApp.housing}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-light-on-surface-variant">养宠经验简述</span>
                <span className="text-light-on-surface">{detailApp.experience}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1">
              {detailApp.actionType !== 'completed' && (
                <button
                  type="button"
                  onClick={() => {
                    onWithdrawApplication(detailApp.id);
                    setDetailApp(null);
                  }}
                  className="flex-1 min-h-[44px] rounded-[8px] border border-light-outline-variant text-light-error text-[13px] font-semibold hover:bg-light-error-container/40 transition-colors"
                >
                  撤回申请
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const petId = detailApp.petId;
                  setDetailApp(null);
                  onOpenPetMessages(petId);
                }}
                className="flex-1 min-h-[44px] rounded-[8px] bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container transition-colors"
              >
                联系工作人员
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Adopter Profile / Verification Modal */}
      {showProfileModal && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowProfileModal(false)}
        >
          <div
            className="w-full max-w-md rounded-t-[20px] sm:rounded-[16px] bg-light-surface-container-lowest p-gutter-xl flex flex-col gap-gutter-md border border-light-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined material-symbols-filled text-success text-[20px]">
                  verified_user
                </span>
                <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                  实名领养人资料
                </h2>
              </div>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setShowProfileModal(false)}
                className="w-8 h-8 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form className="flex flex-col gap-3" onSubmit={handleProfileSave}>
              <div className="flex flex-col gap-1">
                <label className="text-[13px] font-semibold text-light-on-surface">
                  领养人姓名
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="min-h-[44px] rounded-[8px] border border-light-outline-variant px-3 text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[13px] font-semibold text-light-on-surface">
                  联系手机
                </label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="min-h-[44px] rounded-[8px] border border-light-outline-variant px-3 text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="mt-2 w-full min-h-[44px] rounded-[8px] bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container"
              >
                保存资料
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
