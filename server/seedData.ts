import { INITIAL_APPLICATIONS, INITIAL_FAVORITE_IDS, INITIAL_MESSAGE_THREADS, INITIAL_PETS } from '../src/data/mockPets';
import { DEMO_USER_ID } from './config';

export async function seedDatabaseIfEmpty(supabase: import('@supabase/supabase-js').SupabaseClient): Promise<void> {
  // Fast check: if pets already exist, verify whether legacy broken googleusercontent URLs need upgrading
  const { data: existingPets, error: countErr } = await supabase
    .from('pets')
    .select('id, image_url');

  if (countErr) {
    throw countErr;
  }

  const petsCount = existingPets?.length ?? 0;
  const hasBrokenUrls = (existingPets || []).some((p) =>
    typeof p.image_url === 'string' && p.image_url.includes('lh3.googleusercontent.com/aida/')
  );

  if (petsCount > 0 && !hasBrokenUrls) {
    // Still ensure demo user exists in case only pets were seeded
    await ensureDemoUserRow(supabase);
    return;
  }

  // 1. Seed or refresh shelters (deduplicated)
  const shelterMap = new Map<string, (typeof INITIAL_PETS)[number]['shelter']>();
  for (const pet of INITIAL_PETS) {
    shelterMap.set(pet.shelter.id, pet.shelter);
  }
  const shelterRows = Array.from(shelterMap.values()).map((s) => ({
    id: s.id,
    name: s.name,
    avatar_url: s.avatarUrl,
    district: s.district,
    adopted_count: s.adoptedCount,
    verified: s.verified,
    response_time: s.responseTime,
    address: s.address,
    phone: s.phone,
  }));

  const { error: shelterErr } = await supabase.from('shelters').upsert(shelterRows, { onConflict: 'id' });
  if (shelterErr) throw shelterErr;

  // 2. Seed or refresh pets
  const petRows = INITIAL_PETS.map((p, idx) => ({
    id: p.id,
    shelter_id: p.shelter.id,
    name: p.name,
    species: p.species,
    breed: p.breed,
    age: p.age,
    gender: p.gender,
    short_gender: p.shortGender,
    weight: p.weight,
    distance: p.distance,
    distance_km: p.distanceKm,
    image_url: p.imageUrl,
    gallery: p.gallery,
    urgent: p.urgent,
    urgent_label: p.urgentLabel ?? null,
    health_badge: p.healthBadge,
    neutered: p.neutered,
    vaccinated: p.vaccinated,
    dewormed: p.dewormed,
    summary: p.summary,
    story: p.story,
    district: p.district,
    is_spotlight: Boolean(p.isSpotlight),
    health_attributes: p.healthAttributes,
    requirements: p.requirements,
    sort_order: idx + 1,
  }));

  const { error: petErr } = await supabase.from('pets').upsert(petRows, { onConflict: 'id' });
  if (petErr) throw petErr;

  if (petsCount > 0) {
    await ensureDemoUserRow(supabase);
    return;
  }

  // 3. Seed demo user & demo user's initial data
  await ensureDemoUserRow(supabase);

  const favoriteRows = INITIAL_FAVORITE_IDS.map((petId) => ({
    user_id: DEMO_USER_ID,
    pet_id: petId,
  }));
  await supabase.from('favorites').upsert(favoriteRows, { onConflict: 'user_id,pet_id', ignoreDuplicates: true });

  const appRows = INITIAL_APPLICATIONS.map((app) => ({
    id: app.id,
    user_id: DEMO_USER_ID,
    pet_id: app.petId,
    code: app.code,
    status_label: app.statusLabel,
    status_tone: app.statusTone,
    current_step: app.currentStep,
    status_description: app.statusDescription,
    housing: app.housing,
    experience: app.experience,
    submitted_at: app.submittedAt,
    meeting_slot: app.meetingSlot ?? null,
    action_type: app.actionType,
  }));
  await supabase.from('applications').upsert(appRows, { onConflict: 'id', ignoreDuplicates: true });

  for (const thread of INITIAL_MESSAGE_THREADS) {
    await supabase.from('message_threads').upsert(
      {
        id: thread.id,
        user_id: DEMO_USER_ID,
        shelter_id: thread.shelterId,
        pet_id: thread.petId,
        unread_count: thread.unreadCount,
      },
      { onConflict: 'id', ignoreDuplicates: true }
    );

    const msgRows = thread.messages.map((m) => ({
      id: m.id,
      thread_id: thread.id,
      sender: m.sender,
      sender_name: m.senderName,
      content: m.content,
      timestamp_label: m.timestamp,
      confirmation_card: m.confirmationCard ?? null,
    }));
    await supabase.from('chat_messages').upsert(msgRows, { onConflict: 'id', ignoreDuplicates: true });
  }
}

export async function ensureDemoUserRow(supabase: import('@supabase/supabase-js').SupabaseClient): Promise<void> {
  const { error } = await supabase.from('users').upsert(
    {
      id: DEMO_USER_ID,
      name: '林小满',
      phone: '138****6210',
      city: '北京',
      district: '朝阳区',
      selected_district: '北京 · 朝阳区',
      verified: true,
    },
    { onConflict: 'id', ignoreDuplicates: true }
  );
  if (error) throw error;
}
