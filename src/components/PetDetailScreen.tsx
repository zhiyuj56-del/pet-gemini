import React, { useState } from 'react';
import { AdoptionApplication, Pet } from '../types/adoption';
import { SafeImage } from './SafeImage';

interface PetDetailScreenProps {
  pet: Pet;
  isFavorite: boolean;
  existingApplication?: AdoptionApplication;
  onBack: () => void;
  onToggleFavorite: (petId: string) => void;
  onSubmitApplication: (petId: string, housing: string, experience: string) => void;
  onBookMeeting: (petId: string, slot: string, note: string) => void;
  onSendShelterMessage: (petId: string, content: string) => void;
  onOpenPetMessages: (petId: string) => void;
  onGoToMyAdoptions: () => void;
}

const HOUSING_OPTIONS = [
  '自有住房 · 已全屋封窗',
  '整租公寓 · 已安装金刚网封窗',
  '合租 · 征得室友同意并封窗',
];

const MEETING_SLOTS = [
  '本周六 10:30',
  '本周六 14:00',
  '本周日 10:30',
  '本周日 15:30',
];

export const PetDetailScreen: React.FC<PetDetailScreenProps> = ({
  pet,
  isFavorite,
  existingApplication,
  onBack,
  onToggleFavorite,
  onSubmitApplication,
  onBookMeeting,
  onSendShelterMessage,
  onOpenPetMessages,
  onGoToMyAdoptions,
}) => {
  const [photoIndex, setPhotoIndex] = useState(0);
  const [showApplySheet, setShowApplySheet] = useState(false);
  const [showMeetingSheet, setShowMeetingSheet] = useState(false);
  const [showContactSheet, setShowContactSheet] = useState(false);

  const [housing, setHousing] = useState(HOUSING_OPTIONS[0]);
  const [experience, setExperience] = useState('');
  const [applyError, setApplyError] = useState('');

  const [selectedSlot, setSelectedSlot] = useState(MEETING_SLOTS[1]);
  const [meetingNote, setMeetingNote] = useState('');

  const [contactMsg, setContactMsg] = useState('');
  const [contactSent, setContactSent] = useState(false);

  const photos = pet.gallery.length > 0 ? pet.gallery : [pet.imageUrl];

  const handleNextPhoto = () => {
    setPhotoIndex((prev) => (prev + 1) % photos.length);
  };

  const handlePrevPhoto = () => {
    setPhotoIndex((prev) => (prev - 1 + photos.length) % photos.length);
  };

  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!experience.trim()) {
      setApplyError('请简述您的日常作息与养宠经验，方便救助站快速评估');
      return;
    }
    setApplyError('');
    onSubmitApplication(pet.id, housing, experience.trim());
    setShowApplySheet(false);
  };

  const handleMeetingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onBookMeeting(pet.id, selectedSlot, meetingNote.trim());
    setShowMeetingSheet(false);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactMsg.trim()) return;
    onSendShelterMessage(pet.id, contactMsg.trim());
    setContactSent(true);
    setContactMsg('');
  };

  return (
    <div className="min-h-screen w-full bg-light-surface flex flex-col pb-28">
      {/* Contextual Header */}
      <header className="sticky top-0 z-20 bg-light-surface/95 backdrop-blur-md border-b border-light-outline-variant px-page-margin sm:px-6 lg:px-10 py-gutter-md">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={onBack}
            aria-label="返回宠物发现首页"
            className="inline-flex items-center justify-center w-10 h-10 min-h-[44px] min-w-[44px] rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-150"
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          </button>

          <span className="font-title text-[16px] leading-6 font-semibold text-light-on-surface">
            宠物档案
          </span>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => onToggleFavorite(pet.id)}
              aria-label={isFavorite ? `取消收藏${pet.name}` : `收藏${pet.name}`}
              className="inline-flex items-center justify-center w-10 h-10 min-h-[44px] min-w-[44px] rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-150"
            >
              <span
                className={`material-symbols-outlined text-[20px] ${
                  isFavorite ? 'material-symbols-filled text-accent' : 'text-light-on-surface'
                }`}
              >
                {isFavorite ? 'favorite' : 'favorite_border'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto flex flex-col lg:grid lg:grid-cols-12 lg:gap-8 lg:px-10 lg:pt-8">
        {/* Hero Photo */}
        <section
          aria-label="宠物照片"
          className="relative w-full lg:col-span-6 aspect-[4/3] lg:aspect-auto lg:h-[460px] lg:rounded-[12px] lg:border lg:border-light-outline-variant bg-light-surface-container-low overflow-hidden select-none"
        >
          <SafeImage
            src={photos[photoIndex]}
            alt={`${pet.breed}${pet.name}照片 ${photoIndex + 1}`}
            className="w-full h-full object-cover transition-opacity duration-200"
            fallbackLabel={pet.name}
          />

          {photos.length > 1 && (
            <>
              <button
                type="button"
                aria-label="上一张照片"
                onClick={handlePrevPhoto}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-light-inverse-surface/65 text-light-inverse-on-surface flex items-center justify-center hover:bg-light-inverse-surface/85 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">chevron_left</span>
              </button>
              <button
                type="button"
                aria-label="下一张照片"
                onClick={handleNextPhoto}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-light-inverse-surface/65 text-light-inverse-on-surface flex items-center justify-center hover:bg-light-inverse-surface/85 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">chevron_right</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleNextPhoto}
            aria-label="切换下一张照片"
            className="absolute bottom-3 right-3 px-gutter-md py-gutter-xs rounded-full bg-light-inverse-surface/85 text-light-inverse-on-surface font-mono text-[12px] leading-4 font-medium tabular-nums"
          >
            {photoIndex + 1} / {photos.length}
          </button>
        </section>

        {/* Details Column */}
        <div className="px-page-margin sm:px-6 lg:px-0 pt-gutter-xl lg:pt-0 lg:col-span-6 flex flex-col gap-gutter-xl">
          {/* Title & Basic Attributes */}
          <section aria-label="基本信息" className="flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center gap-gutter-sm flex-wrap">
                  <h1 className="font-display text-[28px] leading-9 font-bold tracking-[-0.25px] text-light-on-surface">
                    {pet.name}
                  </h1>
                  {pet.urgent && (
                    <span className="px-gutter-md py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-[12px] leading-[18px] font-medium whitespace-nowrap">
                      急寻领养
                    </span>
                  )}
                </div>
                <p className="text-[14px] leading-[22px] text-light-on-surface-variant">
                  {pet.breed} · {pet.age} · {pet.gender} · {pet.weight}
                </p>
              </div>
              <span className="font-mono text-[12px] leading-4 font-medium text-light-on-surface-variant tabular-nums pt-1 shrink-0">
                {pet.distance}
              </span>
            </div>

            {/* 3-Column Health Attributes */}
            <div className="grid grid-cols-3 gap-gutter-sm">
              {pet.healthAttributes.map((attr) => (
                <div
                  key={attr.title}
                  className="rounded-[12px] bg-light-surface-container-low p-gutter-md flex flex-col items-start gap-gutter-xs"
                >
                  <span
                    className={`material-symbols-outlined material-symbols-filled text-[18px] ${
                      attr.verified ? 'text-success' : 'text-warning'
                    }`}
                  >
                    {attr.icon}
                  </span>
                  <span className="font-label text-[14px] leading-5 font-semibold text-light-on-surface">
                    {attr.title}
                  </span>
                  <span className="text-[12px] leading-[18px] text-light-on-surface-variant">
                    {attr.subtitle}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Rescue Story & Personality */}
          <section aria-label="性格与救助故事" className="flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
              性格与救助故事
            </h2>
            <p className="text-[14px] leading-[22px] text-light-on-surface-variant max-w-prose text-pretty">
              {pet.story}
            </p>
          </section>

          {/* Verified Shelter / Rescuer Card */}
          <section aria-label="送养机构信息">
            <article className="rounded-[12px] bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-md min-w-0">
                <div className="w-12 h-12 rounded-full overflow-hidden border border-light-outline-variant shrink-0 bg-light-surface-container-low">
                  <SafeImage
                    src={pet.shelter.avatarUrl}
                    alt={`${pet.shelter.name}负责人`}
                    className="w-full h-full object-cover"
                    fallbackLabel={pet.shelter.name}
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs min-w-0">
                  <div className="flex items-center gap-gutter-xs">
                    <h3 className="font-title text-[16px] leading-6 font-semibold text-light-on-surface truncate">
                      {pet.shelter.name}
                    </h3>
                    {pet.shelter.verified && (
                      <span className="material-symbols-outlined material-symbols-filled text-[16px] text-light-primary shrink-0">
                        verified
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] leading-[18px] text-light-on-surface-variant truncate tabular-nums">
                    已成功送养 {pet.shelter.adoptedCount} 只 · {pet.shelter.district}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setContactSent(false);
                  setShowContactSheet(true);
                }}
                className="shrink-0 min-h-[40px] px-gutter-md py-gutter-sm rounded-[8px] bg-light-surface-container-low text-light-primary font-label text-[14px] leading-5 font-semibold hover:bg-light-surface-variant transition-colors duration-150 whitespace-nowrap"
              >
                联系
              </button>
            </article>
          </section>

          {/* Adoption Requirements Summary */}
          <section
            aria-label="领养基本要求"
            className="rounded-[12px] bg-light-surface-container-low p-gutter-lg flex flex-col gap-gutter-sm"
          >
            <h2 className="font-title text-[16px] leading-6 font-semibold text-light-on-surface">
              领养基本要求
            </h2>
            <ul className="flex flex-col gap-gutter-xs text-[14px] leading-[22px] text-light-on-surface-variant">
              {pet.requirements.map((req) => (
                <li key={req} className="flex items-start gap-gutter-sm">
                  <span className="material-symbols-outlined text-[18px] text-light-primary shrink-0 mt-0.5">
                    check_circle
                  </span>
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>

      {/* Sticky Bottom CTA Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest/95 backdrop-blur-md border-t border-light-outline-variant px-page-margin py-gutter-md">
        <div className="flex items-center gap-gutter-md max-w-md lg:max-w-lg mx-auto">
          <button
            type="button"
            onClick={() => setShowMeetingSheet(true)}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center px-gutter-lg py-gutter-md rounded-[8px] bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-[14px] leading-5 font-semibold hover:bg-light-surface-container-low transition-colors duration-150 whitespace-nowrap"
          >
            预约线下见面
          </button>

          {existingApplication ? (
            <button
              type="button"
              onClick={onGoToMyAdoptions}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center px-gutter-lg py-gutter-md rounded-[8px] bg-light-primary text-light-on-primary font-label text-[14px] leading-5 font-semibold hover:bg-light-primary-container transition-colors duration-150 whitespace-nowrap"
            >
              查看申请进度
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setApplyError('');
                setShowApplySheet(true);
              }}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center px-gutter-lg py-gutter-md rounded-[8px] bg-light-primary text-light-on-primary font-label text-[14px] leading-5 font-semibold hover:bg-light-primary-container transition-colors duration-150 whitespace-nowrap"
            >
              立即申请领养
            </button>
          )}
        </div>
      </div>

      {/* Quick-Apply Bottom Sheet */}
      {showApplySheet && (
        <div
          className="fixed inset-0 z-40 bg-light-inverse-surface/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="apply-sheet-title"
          onClick={() => setShowApplySheet(false)}
        >
          <div
            className="w-full max-w-md rounded-t-[20px] sm:rounded-[16px] bg-light-surface-container-lowest p-gutter-xl flex flex-col gap-gutter-lg border border-light-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2
                id="apply-sheet-title"
                className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface"
              >
                填写领养申请 · {pet.name}
              </h2>
              <button
                type="button"
                aria-label="关闭申请弹窗"
                onClick={() => setShowApplySheet(false)}
                className="w-8 h-8 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center hover:bg-light-surface-variant"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form className="flex flex-col gap-gutter-md" onSubmit={handleApplySubmit}>
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="housing"
                  className="font-label text-[14px] leading-5 font-semibold text-light-on-surface"
                >
                  居住与封窗情况
                </label>
                <select
                  id="housing"
                  value={housing}
                  onChange={(e) => setHousing(e.target.value)}
                  className="min-h-[44px] rounded-[8px] border border-light-outline-variant bg-light-surface-container-lowest text-[14px] text-light-on-surface py-gutter-sm px-gutter-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                >
                  {HOUSING_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="experience"
                  className="font-label text-[14px] leading-5 font-semibold text-light-on-surface"
                >
                  养宠经验简述
                </label>
                <textarea
                  id="experience"
                  rows={3}
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder="请简单介绍您的作息与养宠经验..."
                  className="rounded-[8px] border border-light-outline-variant bg-light-surface-container-lowest text-[14px] text-light-on-surface py-gutter-sm px-gutter-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
                {applyError && (
                  <p className="text-[12px] text-light-error font-medium">{applyError}</p>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] py-gutter-md rounded-[8px] bg-light-primary text-light-on-primary font-label text-[14px] leading-5 font-semibold hover:bg-light-primary-container transition-colors duration-150"
              >
                提交领养申请
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Offline Meeting Scheduling Sheet */}
      {showMeetingSheet && (
        <div
          className="fixed inset-0 z-40 bg-light-inverse-surface/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowMeetingSheet(false)}
        >
          <div
            className="w-full max-w-md rounded-t-[20px] sm:rounded-[16px] bg-light-surface-container-lowest p-gutter-xl flex flex-col gap-gutter-lg border border-light-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
                  预约线下见面 · {pet.name}
                </h2>
                <p className="text-[12px] text-light-on-surface-variant mt-0.5">
                  地点：{pet.shelter.address}
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setShowMeetingSheet(false)}
                className="w-8 h-8 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form className="flex flex-col gap-gutter-md" onSubmit={handleMeetingSubmit}>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-[14px] font-semibold text-light-on-surface">
                  选择希望到访时段
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {MEETING_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      className={`min-h-[44px] px-3 py-2 rounded-[8px] border text-[13px] font-medium transition-colors ${
                        selectedSlot === slot
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-variant'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="meeting-note"
                  className="font-label text-[14px] font-semibold text-light-on-surface"
                >
                  同行人数或备注（选填）
                </label>
                <input
                  id="meeting-note"
                  type="text"
                  value={meetingNote}
                  onChange={(e) => setMeetingNote(e.target.value)}
                  placeholder="例如：与家人两人一同前往"
                  className="min-h-[44px] rounded-[8px] border border-light-outline-variant bg-light-surface-container-lowest text-[14px] text-light-on-surface px-gutter-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] py-gutter-md rounded-[8px] bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors"
              >
                确认预约时段
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Shelter Contact Sheet */}
      {showContactSheet && (
        <div
          className="fixed inset-0 z-40 bg-light-inverse-surface/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowContactSheet(false)}
        >
          <div
            className="w-full max-w-md rounded-t-[20px] sm:rounded-[16px] bg-light-surface-container-lowest p-gutter-xl flex flex-col gap-gutter-md border border-light-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                  联系 {pet.shelter.name}
                </h2>
                <span className="material-symbols-outlined material-symbols-filled text-[16px] text-light-primary">
                  verified
                </span>
              </div>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setShowContactSheet(false)}
                className="w-8 h-8 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="rounded-[8px] bg-light-surface-container-low p-3 flex flex-col gap-1.5 text-[13px] text-light-on-surface-variant">
              <div className="flex items-center justify-between">
                <span>服务地址</span>
                <span className="text-light-on-surface font-medium text-right">
                  {pet.shelter.address}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>机构电话</span>
                <span className="font-mono text-light-on-surface tabular-nums">
                  {pet.shelter.phone}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>响应时效</span>
                <span className="text-light-primary font-medium">
                  {pet.shelter.responseTime}
                </span>
              </div>
            </div>

            {contactSent ? (
              <div className="rounded-[8px] bg-success-container text-on-success-container p-4 flex flex-col gap-2 text-center">
                <span className="material-symbols-outlined material-symbols-filled text-[28px] mx-auto">
                  check_circle
                </span>
                <p className="text-[14px] font-semibold">留言已发送至救助站志愿者</p>
                <p className="text-[12px]">工作人员已收到您的消息，您可以在消息列表继续对话</p>
                <button
                  type="button"
                  onClick={() => {
                    setShowContactSheet(false);
                    onOpenPetMessages(pet.id);
                  }}
                  className="mt-1 w-full min-h-[40px] rounded-[8px] bg-light-primary text-light-on-primary text-[13px] font-semibold hover:bg-light-primary-container transition-colors"
                >
                  前往消息查看回复
                </button>
              </div>
            ) : (
              <form className="flex flex-col gap-3" onSubmit={handleSendMessage}>
                <label
                  htmlFor="shelter-msg"
                  className="text-[13px] font-semibold text-light-on-surface"
                >
                  向志愿者咨询关于「{pet.name}」的问题
                </label>
                <textarea
                  id="shelter-msg"
                  rows={3}
                  value={contactMsg}
                  onChange={(e) => setContactMsg(e.target.value)}
                  placeholder="例如：请问目前饮食习惯如何？周末方便过去看看它吗？"
                  className="rounded-[8px] border border-light-outline-variant bg-light-surface-container-lowest text-[14px] text-light-on-surface py-2 px-3 focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-[8px] bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container transition-colors"
                >
                  发送咨询留言
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
