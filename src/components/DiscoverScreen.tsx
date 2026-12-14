import React, { useMemo, useState } from 'react';
import { BEIJING_DISTRICTS } from '../data/mockPets';
import { AdvancedFilters, FilterChipType, Pet } from '../types/adoption';
import { BottomNav } from './BottomNav';
import { SafeImage } from './SafeImage';

interface DiscoverScreenProps {
  pets: Pet[];
  favoriteIds: string[];
  unreadMessageCount: number;
  applicationCount: number;
  selectedDistrict: string;
  onSelectDistrict: (district: string) => void;
  onToggleFavorite: (petId: string) => void;
  onSelectPet: (petId: string) => void;
  onNavigateFavorites: () => void;
  onNavigateMessages: () => void;
  onNavigateMyAdoptions: () => void;
  onBackToWelcome: () => void;
}

const FILTER_CHIPS: { key: FilterChipType; label: string }[] = [
  { key: 'all', label: '全部待领养' },
  { key: 'cat', label: '猫咪' },
  { key: 'dog', label: '狗狗' },
  { key: 'urgent', label: '急寻领养' },
];

export const DiscoverScreen: React.FC<DiscoverScreenProps> = ({
  pets,
  favoriteIds,
  unreadMessageCount,
  applicationCount,
  selectedDistrict,
  onSelectDistrict,
  onToggleFavorite,
  onSelectPet,
  onNavigateFavorites,
  onNavigateMessages,
  onNavigateMyAdoptions,
  onBackToWelcome,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterChipType>('all');
  const [showLocationSheet, setShowLocationSheet] = useState(false);
  const [showFilterSheet, setShowFilterSheet] = useState(false);

  const [advancedFilters, setAdvancedFilters] = useState<AdvancedFilters>({
    neuteredOnly: false,
    vaccinatedOnly: false,
    maxDistanceKm: null,
    district: '全部城区',
  });

  const hasActiveAdvanced =
    advancedFilters.neuteredOnly ||
    advancedFilters.vaccinatedOnly ||
    advancedFilters.maxDistanceKm !== null ||
    advancedFilters.district !== '全部城区';

  const spotlightPet = useMemo(() => pets.find((p) => p.isSpotlight) || pets[0], [pets]);

  const isDefaultView =
    activeFilter === 'all' && searchQuery.trim() === '' && !hasActiveAdvanced;

  const filteredPets = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return pets.filter((pet) => {
      if (activeFilter === 'cat' && pet.species !== 'cat') return false;
      if (activeFilter === 'dog' && pet.species !== 'dog') return false;
      if (activeFilter === 'urgent' && !pet.urgent) return false;

      if (advancedFilters.neuteredOnly && !pet.neutered) return false;
      if (advancedFilters.vaccinatedOnly && !pet.vaccinated) return false;
      if (
        advancedFilters.maxDistanceKm !== null &&
        pet.distanceKm > advancedFilters.maxDistanceKm
      ) {
        return false;
      }
      if (
        advancedFilters.district !== '全部城区' &&
        pet.district !== advancedFilters.district
      ) {
        return false;
      }

      if (query) {
        const hay = [
          pet.name,
          pet.breed,
          pet.summary,
          pet.story,
          pet.shelter.name,
          pet.district,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }

      return true;
    });
  }, [pets, activeFilter, searchQuery, advancedFilters]);

  // In default view (matching Stitch HTML), spotlight shows 年糕 and grid shows the 4 nearby pets
  const gridPets = useMemo(() => {
    if (isDefaultView) {
      return filteredPets.filter((p) => p.id !== spotlightPet?.id);
    }
    return filteredPets;
  }, [filteredPets, isDefaultView, spotlightPet]);

  const resetAllFilters = () => {
    setSearchQuery('');
    setActiveFilter('all');
    setAdvancedFilters({
      neuteredOnly: false,
      vaccinatedOnly: false,
      maxDistanceKm: null,
      district: '全部城区',
    });
  };

  return (
    <div className="min-h-screen w-full bg-light-surface flex flex-col pb-24">
      {/* Top App Header */}
      <header className="sticky top-0 z-20 bg-light-surface/95 backdrop-blur-md border-b border-light-outline-variant px-page-margin sm:px-6 lg:px-10 py-gutter-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onBackToWelcome}
              aria-label="返回欢迎页"
              className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] bg-light-primary text-light-on-primary shrink-0 hover:bg-light-primary-container transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">pets</span>
            </button>
            <div className="flex flex-col">
              <span className="font-title text-[16px] leading-6 font-semibold text-light-on-surface">
                暖爪领养
              </span>
              <button
                type="button"
                onClick={() => setShowLocationSheet(true)}
                className="inline-flex items-center gap-gutter-xs text-light-on-surface-variant hover:text-light-primary transition-colors text-left"
              >
                <span className="material-symbols-outlined text-[14px]">location_on</span>
                <span className="text-[12px] leading-[18px] whitespace-nowrap">
                  {selectedDistrict}
                </span>
                <span className="material-symbols-outlined text-[14px]">expand_more</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            aria-label="筛选条件"
            onClick={() => setShowFilterSheet(true)}
            className={`relative inline-flex items-center justify-center w-10 h-10 min-h-[44px] min-w-[44px] rounded-full border transition-colors duration-150 ${
              hasActiveAdvanced
                ? 'bg-light-primary text-light-on-primary border-light-primary'
                : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">tune</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-page-margin sm:px-6 lg:px-10 pt-gutter-lg flex flex-col gap-gutter-xl">
        {/* Search Bar & Filter Chips */}
        <section aria-label="搜索待领养宠物" className="flex flex-col gap-gutter-md">
          <div className="flex flex-col md:flex-row md:items-center gap-gutter-md">
            <label className="relative flex items-center w-full md:max-w-md">
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none">
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索品种、性格或救助站"
                aria-label="搜索品种、性格或救助站"
                className="w-full min-h-[44px] pl-10 pr-9 py-gutter-sm rounded-[8px] bg-light-surface-container-lowest border border-light-outline-variant text-[14px] leading-[22px] text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="清除搜索"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 w-6 h-6 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              )}
            </label>

            {/* Horizontal Species Filter Chips */}
            <div
              className="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar pb-gutter-xs md:pb-0"
              role="tablist"
              aria-label="宠物品类筛选"
            >
              {FILTER_CHIPS.map((chip) => {
                const isSelected = activeFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-pressed={isSelected}
                    onClick={() => setActiveFilter(chip.key)}
                    className={`shrink-0 inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm min-h-[40px] rounded-full font-label text-[14px] leading-5 font-semibold transition-colors duration-150 whitespace-nowrap ${
                      isSelected
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low'
                    }`}
                  >
                    <span>{chip.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Editorial Spotlight Card: 本周推荐领养 (shown in default unfiltered view) */}
        {isDefaultView && spotlightPet && (
          <section aria-label="本周推荐待领养" className="flex flex-col gap-gutter-md">
            <div className="flex items-baseline justify-between">
              <h1 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
                本周推荐领养
              </h1>
              <span className="text-[12px] leading-[18px] text-light-primary font-label font-medium">
                已体检认证
              </span>
            </div>

            <article
              onClick={() => onSelectPet(spotlightPet.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectPet(spotlightPet.id);
                }
              }}
              tabIndex={0}
              role="button"
              aria-label={`查看 ${spotlightPet.name} 领养档案`}
              className="rounded-[12px] bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex flex-col lg:grid lg:grid-cols-12 lg:items-stretch hover:border-light-primary transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-light-primary"
            >
              <div className="relative aspect-[4/3] lg:aspect-auto lg:h-full lg:min-h-[260px] lg:col-span-5 w-full bg-light-surface-container-low overflow-hidden">
                <SafeImage
                  src={spotlightPet.imageUrl}
                  alt={`${spotlightPet.breed}${spotlightPet.name}坐在米色亚麻垫上`}
                  className="w-full h-full object-cover"
                  fallbackLabel={spotlightPet.name}
                />
                {spotlightPet.urgentLabel && (
                  <span className="absolute top-3 left-3 px-gutter-md py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-[12px] leading-[18px] font-medium">
                    {spotlightPet.urgentLabel}
                  </span>
                )}
              </div>

              <div className="p-gutter-lg lg:p-6 lg:col-span-7 flex flex-col justify-between gap-gutter-sm lg:gap-4">
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-baseline gap-gutter-sm flex-wrap">
                      <h2 className="font-headline text-[20px] lg:text-[24px] leading-7 font-semibold text-light-on-surface">
                        {spotlightPet.name}
                      </h2>
                      <span className="text-[12px] lg:text-[13px] leading-[18px] text-light-on-surface-variant">
                        {spotlightPet.breed.replace('中华', '')} · {spotlightPet.age} ·{' '}
                        {spotlightPet.shortGender}
                      </span>
                    </div>
                    <span className="font-mono text-[12px] leading-4 font-medium text-light-on-surface-variant tabular-nums shrink-0">
                      {spotlightPet.distance}
                    </span>
                  </div>
                  <p className="text-[14px] leading-[22px] text-light-on-surface-variant text-pretty max-w-prose">
                    {spotlightPet.summary}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-gutter-xs lg:pt-3 border-t border-light-outline-variant">
                  <div className="flex items-center gap-gutter-xs text-light-primary">
                    <span className="material-symbols-outlined material-symbols-filled text-[16px]">
                      verified
                    </span>
                    <span className="text-[12px] leading-[18px] font-label font-medium">
                      {spotlightPet.shelter.name}
                    </span>
                  </div>
                  <span className="text-[14px] leading-5 text-light-primary font-label font-semibold whitespace-nowrap">
                    查看档案 →
                  </span>
                </div>
              </div>
            </article>
          </section>
        )}

        {/* 2-Column (mobile) / 3-4 Column (desktop) Pet Discovery Grid */}
        <section aria-label="附近待领养宠物" className="flex flex-col gap-gutter-md">
          <div className="flex items-baseline justify-between">
            <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
              {isDefaultView ? '附近待领养' : '筛选结果'}
            </h2>
            <div className="flex items-center gap-3">
              {!isDefaultView && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-[12px] font-medium text-light-primary hover:underline"
                >
                  重置筛选
                </button>
              )}
              <span className="font-mono text-[12px] leading-4 font-medium text-light-on-surface-variant tabular-nums">
                共 {gridPets.length} 只
              </span>
            </div>
          </div>

          {gridPets.length === 0 ? (
            <div className="rounded-[12px] bg-light-surface-container-lowest border border-light-outline-variant p-8 flex flex-col items-center justify-center text-center gap-3">
              <span className="material-symbols-outlined text-[36px] text-light-outline">
                search_off
              </span>
              <div className="flex flex-col gap-1">
                <p className="text-[16px] font-semibold text-light-on-surface">
                  暂无符合条件的待领养宠物
                </p>
                <p className="text-[13px] text-light-on-surface-variant">
                  您可以尝试放宽距离或切换其他品类条件查看
                </p>
              </div>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-1 px-4 py-2 min-h-[40px] rounded-[8px] bg-light-primary text-light-on-primary text-[13px] font-semibold hover:bg-light-primary-container transition-colors"
              >
                查看全部待领养
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-gutter-md lg:gap-4 items-stretch">
              {gridPets.map((pet) => {
                const isFav = favoriteIds.includes(pet.id);
                return (
                  <article
                    key={pet.id}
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
                    className="h-full rounded-[12px] bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex flex-col hover:border-light-primary transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-light-primary"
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
                        aria-label={isFav ? `取消收藏${pet.name}` : `收藏${pet.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(pet.id);
                        }}
                        className={`absolute top-2 right-2 w-9 h-9 rounded-full bg-light-surface-container-lowest/95 flex items-center justify-center border border-light-outline-variant transition-colors hover:bg-light-surface-container-low ${
                          isFav ? 'text-accent' : 'text-light-on-surface'
                        }`}
                      >
                        <span
                          className={`material-symbols-outlined text-[18px] ${
                            isFav ? 'material-symbols-filled' : ''
                          }`}
                        >
                          {isFav ? 'favorite' : 'favorite_border'}
                        </span>
                      </button>
                    </div>

                    <div className="p-gutter-md flex-1 flex flex-col justify-between gap-gutter-xs">
                      <div className="flex flex-col gap-gutter-xs">
                        <div className="flex items-center justify-between gap-gutter-xs">
                          <h3 className="font-title text-[16px] leading-6 font-semibold text-light-on-surface truncate">
                            {pet.name}
                          </h3>
                          <span className="shrink-0 px-gutter-sm py-0.5 rounded-full bg-success-container text-on-success-container text-[11px] leading-4 font-label font-medium whitespace-nowrap">
                            {pet.healthBadge}
                          </span>
                        </div>
                        <p className="text-[12px] leading-[18px] text-light-on-surface-variant truncate">
                          {pet.breed.replace('中华', '')} · {pet.age}
                        </p>
                      </div>
                      <p className="font-mono text-[12px] leading-4 font-medium text-light-on-surface-variant tabular-nums pt-gutter-xs">
                        {pet.distance}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Shared Bottom Navigation Shell */}
      <BottomNav
        activeTab="discover"
        favoriteCount={favoriteIds.length}
        unreadMessageCount={unreadMessageCount}
        applicationCount={applicationCount}
        onNavigateDiscover={() => {}}
        onNavigateFavorites={onNavigateFavorites}
        onNavigateMessages={onNavigateMessages}
        onNavigateMyAdoptions={onNavigateMyAdoptions}
      />

      {/* District Picker Bottom Sheet */}
      {showLocationSheet && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowLocationSheet(false)}
        >
          <div
            className="w-full max-w-md rounded-t-[20px] sm:rounded-[16px] bg-light-surface-container-lowest p-gutter-xl flex flex-col gap-gutter-md border border-light-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                切换所在城区
              </h2>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setShowLocationSheet(false)}
                className="w-8 h-8 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {BEIJING_DISTRICTS.map((dist) => {
                const isSelected = dist === selectedDistrict;
                return (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => {
                      onSelectDistrict(dist);
                      setShowLocationSheet(false);
                    }}
                    className={`min-h-[44px] px-3 py-2 rounded-[8px] border text-[13px] font-medium flex items-center justify-between transition-colors ${
                      isSelected
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-variant'
                    }`}
                  >
                    <span>{dist}</span>
                    {isSelected && (
                      <span className="material-symbols-outlined text-[16px]">check</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Advanced Filter Drawer */}
      {showFilterSheet && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowFilterSheet(false)}
        >
          <div
            className="w-full max-w-md rounded-t-[20px] sm:rounded-[16px] bg-light-surface-container-lowest p-gutter-xl flex flex-col gap-gutter-lg border border-light-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                精细筛选条件
              </h2>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setShowFilterSheet(false)}
                className="w-8 h-8 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-light-on-surface">
                  健康与免疫状态
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setAdvancedFilters((prev) => ({
                        ...prev,
                        neuteredOnly: !prev.neuteredOnly,
                      }))
                    }
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-[13px] font-medium border transition-colors ${
                      advancedFilters.neuteredOnly
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant'
                    }`}
                  >
                    已完成绝育
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAdvancedFilters((prev) => ({
                        ...prev,
                        vaccinatedOnly: !prev.vaccinatedOnly,
                      }))
                    }
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-[13px] font-medium border transition-colors ${
                      advancedFilters.vaccinatedOnly
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant'
                    }`}
                  >
                    已接种疫苗
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-light-on-surface">
                  距离范围
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: '不限', val: null },
                    { label: '2 km 内', val: 2 },
                    { label: '3.5 km 内', val: 3.5 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() =>
                        setAdvancedFilters((prev) => ({ ...prev, maxDistanceKm: opt.val }))
                      }
                      className={`min-h-[40px] px-3 py-1.5 rounded-[8px] text-[13px] font-medium border transition-colors ${
                        advancedFilters.maxDistanceKm === opt.val
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-light-on-surface">
                  救助站所在城区
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {['全部城区', '朝阳区', '海淀区', '东城区', '顺义区'].map((area) => (
                    <button
                      key={area}
                      type="button"
                      onClick={() =>
                        setAdvancedFilters((prev) => ({ ...prev, district: area }))
                      }
                      className={`min-h-[40px] px-2.5 py-1.5 rounded-[8px] text-[13px] font-medium border transition-colors ${
                        advancedFilters.district === area
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant'
                      }`}
                    >
                      {area}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  setAdvancedFilters({
                    neuteredOnly: false,
                    vaccinatedOnly: false,
                    maxDistanceKm: null,
                    district: '全部城区',
                  })
                }
                className="flex-1 min-h-[44px] rounded-[8px] border border-light-outline-variant text-light-on-surface text-[14px] font-semibold hover:bg-light-surface-container-low"
              >
                重置
              </button>
              <button
                type="button"
                onClick={() => setShowFilterSheet(false)}
                className="flex-1 min-h-[44px] rounded-[8px] bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container"
              >
                查看结果 ({filteredPets.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
