import React, { useState } from 'react';
import { BEIJING_DISTRICTS, WELCOME_HERO_IMAGE } from '../data/mockPets';
import { api } from '../services/api';
import { UserProfile } from '../types/adoption';
import { SafeImage } from './SafeImage';

interface WelcomeScreenProps {
  user: UserProfile;
  selectedDistrict: string;
  onSelectDistrict: (district: string) => void;
  onStartExplore: () => void;
  onAuthComplete: (
    name: string,
    phone: string,
    code: string,
    mode: 'login' | 'register'
  ) => Promise<void>;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  user,
  selectedDistrict,
  onSelectDistrict,
  onStartExplore,
  onAuthComplete,
}) => {
  const [authModal, setAuthModal] = useState<'login' | 'register' | null>(null);
  const [showStationModal, setShowStationModal] = useState(false);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);

  const [phoneInput, setPhoneInput] = useState(user.phone || '138****6210');
  const [nameInput, setNameInput] = useState(user.name || '林小满');
  const [codeInput, setCodeInput] = useState('8429');
  const [codeTip, setCodeTip] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [formError, setFormError] = useState('');

  const cityStationShort = selectedDistrict.split(' · ')[0] + '站';

  const handleSendCode = async () => {
    if (!phoneInput.trim()) {
      setFormError('请先输入有效的手机号码');
      return;
    }
    setFormError('');
    setSendingCode(true);
    try {
      const res = await api.sendAuthCode(phoneInput.trim());
      if (res.devCode) {
        setCodeInput(res.devCode);
        setCodeTip(`验证码已生成并自动填入（演示验证码：${res.devCode}）`);
      } else {
        setCodeTip(res.message);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '验证码发送失败');
    } finally {
      setSendingCode(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneInput.trim()) {
      setFormError('请输入有效的手机号码');
      return;
    }
    if (!codeInput.trim()) {
      setFormError('请输入短信验证码');
      return;
    }
    if (authModal === 'register' && !nameInput.trim()) {
      setFormError('请输入您的称呼或实名姓名');
      return;
    }
    setFormError('');
    setSubmitting(true);
    try {
      await onAuthComplete(
        nameInput.trim() || '林小满',
        phoneInput.trim(),
        codeInput.trim(),
        authModal === 'register' ? 'register' : 'login'
      );
      setAuthModal(null);
      setCodeTip('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '登录失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-light-surface flex flex-col justify-between px-page-margin sm:px-6 lg:px-10 py-gutter-xl">
      <div className="w-full max-w-5xl mx-auto flex-1 flex flex-col justify-between gap-gutter-xl">
        {/* Brand Header */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-gutter-sm">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-[8px] bg-light-primary text-light-on-primary shrink-0">
              <span className="material-symbols-outlined text-[20px]">pets</span>
            </span>
            <div className="flex flex-col">
              <span className="font-title text-[16px] leading-6 font-semibold text-light-on-surface">
                暖爪领养
              </span>
              <span className="text-[12px] leading-[18px] text-light-on-surface-variant">
                认证救助站 · 科学领养
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowStationModal(true)}
            className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs min-h-[36px] rounded-full bg-light-surface-container-low border border-light-outline-variant text-[12px] leading-[18px] text-light-primary font-label font-medium hover:bg-light-surface-variant transition-colors whitespace-nowrap shrink-0"
          >
            <span>{cityStationShort}</span>
            <span className="material-symbols-outlined text-[15px]">expand_more</span>
          </button>
        </header>

        {/* Hero Visual & Value Proposition — stacked on mobile, balanced 2-col on desktop */}
        <main className="flex-1 flex flex-col lg:grid lg:grid-cols-12 lg:items-center justify-center gap-gutter-xl lg:gap-12 py-2">
          {/* Hero Visual Card */}
          <div className="lg:col-span-6 rounded-[12px] overflow-hidden border border-light-outline-variant bg-light-surface-container-lowest">
            <div className="aspect-[4/3] w-full bg-light-surface-container-low overflow-hidden">
              <SafeImage
                src={WELCOME_HERO_IMAGE}
                alt="温暖阳光下相依偎的橘猫与柯基犬"
                className="w-full h-full object-cover"
                fallbackLabel="暖爪领养 · 待领养毛孩子"
              />
            </div>
            <div className="px-gutter-lg py-gutter-md bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-xs text-light-primary">
                <span className="material-symbols-outlined material-symbols-filled text-[16px]">
                  verified
                </span>
                <span className="text-[12px] leading-[18px] font-label font-medium">
                  100% 实名救助档案
                </span>
              </div>
              <span className="font-mono text-[12px] leading-4 font-medium text-light-on-surface-variant tabular-nums">
                已帮助 1,240+ 家庭
              </span>
            </div>
          </div>

          {/* Copy + Actions */}
          <div className="lg:col-span-6 flex flex-col gap-gutter-xl">
            <section aria-label="欢迎介绍" className="flex flex-col gap-gutter-sm lg:gap-4">
              <h1 className="font-display text-[28px] leading-9 lg:text-[36px] lg:leading-[44px] font-bold tracking-[-0.25px] text-light-on-surface text-balance">
                用领养代替购买，遇见你的下一位家人
              </h1>
              <p className="font-body text-[14px] leading-[22px] lg:text-[15px] lg:leading-6 text-light-on-surface-variant text-pretty max-w-prose">
                每一只待领养的猫狗都已完成基础体检、疫苗与驱虫记录，透明对接本地认证救助站与个人送养人。
              </p>
            </section>

            {/* Primary Explore & Auth Actions */}
            <div className="flex flex-col gap-gutter-md pt-gutter-sm">
              <button
                type="button"
                onClick={onStartExplore}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-[8px] bg-light-primary text-light-on-primary font-label text-[14px] leading-5 font-semibold hover:bg-light-primary-container active:opacity-90 focus-visible:outline-2 focus-visible:outline-light-primary transition-colors duration-150 whitespace-nowrap"
              >
                <span>开始探索</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>

              {user.isLoggedIn ? (
                <div className="flex items-center justify-between px-gutter-lg py-gutter-md rounded-[8px] bg-light-surface-container-low border border-light-outline-variant">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined material-symbols-filled text-success text-[18px]">
                      verified_user
                    </span>
                    <span className="text-[13px] text-light-on-surface font-medium">
                      已登录：{user.name}（{user.phone}）
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuthModal('login')}
                    className="text-[12px] font-semibold text-light-primary hover:underline whitespace-nowrap"
                  >
                    切换账号
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-gutter-md">
                  <button
                    type="button"
                    onClick={() => {
                      setFormError('');
                      setAuthModal('login');
                    }}
                    className="w-full min-h-[44px] inline-flex items-center justify-center px-gutter-lg py-gutter-md rounded-[8px] bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-[14px] leading-5 font-semibold hover:bg-light-surface-container-low active:opacity-90 transition-colors duration-150 whitespace-nowrap"
                  >
                    登录
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFormError('');
                      setAuthModal('register');
                    }}
                    className="w-full min-h-[44px] inline-flex items-center justify-center px-gutter-lg py-gutter-md rounded-[8px] bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-[14px] leading-5 font-semibold hover:bg-light-surface-container-low active:opacity-90 transition-colors duration-150 whitespace-nowrap"
                  >
                    注册账号
                  </button>
                </div>
              )}

              <p className="text-center lg:text-left text-[12px] leading-[18px] text-light-on-surface-variant">
                继续使用即代表同意
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="text-light-primary hover:underline mx-0.5 font-medium"
                >
                  《暖爪领养用户协议》
                </button>
                与
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="text-light-primary hover:underline mx-0.5 font-medium"
                >
                  《隐私政策》
                </button>
              </p>
            </div>
          </div>
        </main>

        <div className="hidden lg:block h-2" aria-hidden="true" />
      </div>

      {/* Login / Register Sheet */}
      {authModal && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          onClick={() => setAuthModal(null)}
        >
          <div
            className="w-full max-w-md rounded-t-[20px] sm:rounded-[16px] bg-light-surface-container-lowest p-gutter-xl flex flex-col gap-gutter-lg border border-light-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2
                  id="auth-modal-title"
                  className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface"
                >
                  {authModal === 'login' ? '登录暖爪领养' : '注册领养人账号'}
                </h2>
                <p className="text-[12px] text-light-on-surface-variant mt-0.5">
                  {authModal === 'login'
                    ? '同步您的收藏宠物与领养审核进度'
                    : '实名认证后即可一键向救助站发起领养申请'}
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={() => setAuthModal(null)}
                className="w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center hover:bg-light-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form className="flex flex-col gap-gutter-md" onSubmit={handleAuthSubmit}>
              {authModal === 'register' && (
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="auth-name"
                    className="font-label text-[14px] font-semibold text-light-on-surface"
                  >
                    您的称呼
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="例如：林小满"
                    className="rounded-[8px] border border-light-outline-variant bg-light-surface-container-lowest text-[14px] text-light-on-surface py-gutter-sm px-gutter-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                  />
                </div>
              )}

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="auth-phone"
                  className="font-label text-[14px] font-semibold text-light-on-surface"
                >
                  手机号码
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="请输入手机号"
                  className="rounded-[8px] border border-light-outline-variant bg-light-surface-container-lowest text-[14px] text-light-on-surface py-gutter-sm px-gutter-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="auth-code"
                  className="font-label text-[14px] font-semibold text-light-on-surface"
                >
                  短信验证码
                </label>
                <div className="flex gap-2">
                  <input
                    id="auth-code"
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    placeholder="4位验证码"
                    className="flex-1 rounded-[8px] border border-light-outline-variant bg-light-surface-container-lowest text-[14px] font-mono text-light-on-surface py-gutter-sm px-gutter-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                  />
                  <button
                    type="button"
                    disabled={sendingCode}
                    onClick={handleSendCode}
                    className="px-3 py-2 rounded-[8px] bg-light-surface-container-low text-light-primary border border-light-outline-variant text-[13px] font-medium hover:bg-light-surface-variant whitespace-nowrap disabled:opacity-60"
                  >
                    {sendingCode ? '发送中...' : '获取验证码'}
                  </button>
                </div>
                {codeTip && (
                  <p className="text-[12px] text-light-primary">{codeTip}</p>
                )}
              </div>

              {formError && (
                <p className="text-[12px] text-light-error font-medium">{formError}</p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] py-gutter-md rounded-[8px] bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors mt-1 disabled:opacity-60"
              >
                {submitting
                  ? '正在提交...'
                  : authModal === 'login'
                    ? '确认登录并进入'
                    : '完成注册并开始探索'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* District / Station Modal */}
      {showStationModal && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowStationModal(false)}
        >
          <div
            className="w-full max-w-md rounded-t-[20px] sm:rounded-[16px] bg-light-surface-container-lowest p-gutter-xl flex flex-col gap-gutter-md border border-light-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                选择当前服务城区
              </h2>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setShowStationModal(false)}
                className="w-8 h-8 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {BEIJING_DISTRICTS.map((dist) => {
                const active = dist === selectedDistrict;
                return (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => {
                      onSelectDistrict(dist);
                      setShowStationModal(false);
                    }}
                    className={`min-h-[44px] px-3 py-2 rounded-[8px] border text-[13px] font-medium text-left flex items-center justify-between transition-colors ${
                      active
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-variant'
                    }`}
                  >
                    <span>{dist}</span>
                    {active && (
                      <span className="material-symbols-outlined text-[16px]">check</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Terms / Privacy Info Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="w-full max-w-md rounded-t-[20px] sm:rounded-[16px] bg-light-surface-container-lowest p-gutter-xl flex flex-col gap-gutter-md border border-light-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                {legalModal === 'terms' ? '暖爪领养用户协议' : '隐私保护政策'}
              </h2>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setLegalModal(null)}
                className="w-8 h-8 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <p className="text-[13px] leading-6 text-light-on-surface-variant">
              {legalModal === 'terms'
                ? '暖爪领养平台坚持“领养代替购买、科学规范喂养”原则。所有登记待领养宠物均经合作救助站完成基础体检、疫苗及驱虫建档。领养申请人需年满18周岁、具备稳定居住环境并接受必要的封窗安全核验与领养后回访。'
                : '您的实名信息、居住环境说明及联系方式仅用于向您所申请的合作救助站提交审核与预约线下见面，暖爪领养承诺严格加密存储并绝不向无关第三方披露您的个人隐私数据。'}
            </p>
            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="w-full min-h-[44px] py-2.5 rounded-[8px] bg-light-primary text-light-on-primary text-[14px] font-semibold"
            >
              我已了解
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
