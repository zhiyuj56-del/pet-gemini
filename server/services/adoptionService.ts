import { BEIJING_DISTRICTS, config, DEMO_USER_ID } from '../config';
import { signAuthToken } from '../auth';
import {
  ApplicationRow,
  mapApplication,
  mapChatMessage,
  mapMessageThread,
  mapPet,
  mapShelter,
  mapUser,
  MessageThreadRow,
  PetRow,
  ShelterRow,
  UserRow,
} from '../mappers';
import { seedDatabaseIfEmpty } from '../seedData';
import { requireSupabase } from '../supabase';
import { formatNowDateTime, formatNowTime, generateApplicationCode, parseSelectedDistrict } from '../utils';
import { generateStaffReply } from './aiReply';
import { AdoptionApplication, ChatMessage, MessageThread, Pet, ShelterInfo } from '../../src/types/adoption';

export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface PetFilters {
  species?: string;
  urgent?: boolean;
  neutered?: boolean;
  vaccinated?: boolean;
  maxDistanceKm?: number;
  district?: string;
  q?: string;
}

const PET_SELECT = '*, shelters(*)';
const THREAD_SELECT = '*, shelters(id, name, avatar_url), pets(id, name), chat_messages(*)';

let seedChecked = false;
async function ensureSeeded(): Promise<void> {
  const sb = requireSupabase();
  if (!seedChecked) {
    await seedDatabaseIfEmpty(sb);
    seedChecked = true;
  }
}

export async function listPets(filters: PetFilters = {}): Promise<Pet[]> {
  await ensureSeeded();
  const sb = requireSupabase();

  let query = sb.from('pets').select(PET_SELECT).order('sort_order', { ascending: true });

  if (filters.species === 'cat' || filters.species === 'dog') {
    query = query.eq('species', filters.species);
  }
  if (filters.urgent) {
    query = query.eq('urgent', true);
  }
  if (filters.neutered) {
    query = query.eq('neutered', true);
  }
  if (filters.vaccinated) {
    query = query.eq('vaccinated', true);
  }
  if (typeof filters.maxDistanceKm === 'number' && !Number.isNaN(filters.maxDistanceKm)) {
    query = query.lte('distance_km', filters.maxDistanceKm);
  }
  if (filters.district && filters.district !== '全部城区') {
    query = query.eq('district', filters.district);
  }

  const { data, error } = await query;
  if (error) throw error;

  let pets = (data as PetRow[]).map(mapPet);

  if (filters.q && filters.q.trim()) {
    const q = filters.q.trim().toLowerCase();
    pets = pets.filter((pet) =>
      [pet.name, pet.breed, pet.summary, pet.story, pet.shelter.name, pet.district]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }

  return pets;
}

export async function getPetById(petId: string): Promise<Pet> {
  await ensureSeeded();
  const sb = requireSupabase();
  const { data, error } = await sb.from('pets').select(PET_SELECT).eq('id', petId).maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new HttpError(404, '未找到该宠物档案');
  }
  return mapPet(data as PetRow);
}

export async function listShelters(): Promise<ShelterInfo[]> {
  await ensureSeeded();
  const sb = requireSupabase();
  const { data, error } = await sb.from('shelters').select('*').order('adopted_count', { ascending: false });
  if (error) throw error;
  return (data as ShelterRow[]).map(mapShelter);
}

export async function getUserRecord(userId: string): Promise<UserRow> {
  await ensureSeeded();
  const sb = requireSupabase();
  const { data, error } = await sb.from('users').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  if (!data) {
    if (userId !== DEMO_USER_ID) {
      throw new HttpError(401, '登录状态已失效，请重新登录');
    }
    throw new HttpError(404, '用户不存在');
  }
  return data as UserRow;
}

export async function listFavoriteIds(userId: string): Promise<string[]> {
  await ensureSeeded();
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('favorites')
    .select('pet_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as { pet_id: string }[]).map((r) => r.pet_id);
}

export async function listApplications(userId: string): Promise<AdoptionApplication[]> {
  await ensureSeeded();
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('applications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as ApplicationRow[]).map(mapApplication);
}

export async function listMessageThreads(userId: string): Promise<MessageThread[]> {
  await ensureSeeded();
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('message_threads')
    .select(THREAD_SELECT)
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw error;

  const threads = (data as MessageThreadRow[]).map(mapMessageThread);
  const missingPetIds = Array.from(
    new Set(threads.filter((t) => t.petName === '待领养宠物').map((t) => t.petId))
  );
  if (missingPetIds.length > 0) {
    const { data: adminPets } = await sb
      .from('admin_pets')
      .select('id, name')
      .in('id', missingPetIds);
    if (adminPets && adminPets.length > 0) {
      const nameMap = new Map(
        (adminPets as { id: string; name: string }[]).map((p) => [p.id, p.name])
      );
      for (const thread of threads) {
        const realName = nameMap.get(thread.petId);
        if (realName) {
          thread.petName = realName;
        }
      }
    }
  }
  return threads;
}

export async function getBootstrapData(userId: string, isAuthenticated: boolean) {
  await ensureSeeded();
  const [userRow, pets, favoriteIds, applications, messageThreads] = await Promise.all([
    getUserRecord(userId),
    listPets(),
    listFavoriteIds(userId),
    listApplications(userId),
    listMessageThreads(userId),
  ]);

  return {
    user: mapUser(userRow, isAuthenticated),
    pets,
    favoriteIds,
    applications,
    messageThreads,
    districts: BEIJING_DISTRICTS,
  };
}

export async function sendOtpCode(phone: string): Promise<{ message: string; devCode?: string }> {
  await ensureSeeded();
  const sb = requireSupabase();
  const cleanPhone = phone.trim();
  if (!cleanPhone) {
    throw new HttpError(400, '请输入有效的手机号码');
  }

  const code = String(Math.floor(1000 + Math.random() * 9000));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  const { error } = await sb.from('otp_codes').insert({
    phone: cleanPhone,
    code,
    expires_at: expiresAt,
    used: false,
  });
  if (error) throw error;

  return {
    message: `验证码已发送至 ${cleanPhone}`,
    devCode: config.nodeEnv !== 'production' || config.allowDemoOtp ? code : undefined,
  };
}

export async function loginOrRegister(params: {
  phone: string;
  code: string;
  name?: string;
  mode: 'login' | 'register';
  selectedDistrict?: string;
}) {
  await ensureSeeded();
  const sb = requireSupabase();

  const cleanPhone = params.phone.trim();
  const cleanCode = params.code.trim();
  const cleanName = (params.name || '').trim();

  if (!cleanPhone) {
    throw new HttpError(400, '请输入有效的手机号码');
  }
  if (!cleanCode) {
    throw new HttpError(400, '请输入短信验证码');
  }
  if (params.mode === 'register' && !cleanName) {
    throw new HttpError(400, '请输入您的称呼或实名姓名');
  }

  // Verify OTP against otp_codes table or allow demo code 8429 if enabled
  const isDemoBypass = config.allowDemoOtp && cleanCode === '8429';
  if (!isDemoBypass) {
    const { data: otpRow, error: otpErr } = await sb
      .from('otp_codes')
      .select('*')
      .eq('phone', cleanPhone)
      .eq('code', cleanCode)
      .eq('used', false)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (otpErr) throw otpErr;
    if (!otpRow) {
      throw new HttpError(400, '短信验证码无效或已过期，请重新获取');
    }

    await sb.from('otp_codes').update({ used: true }).eq('id', otpRow.id);
  }

  const { data: existingUser, error: findErr } = await sb
    .from('users')
    .select('*')
    .eq('phone', cleanPhone)
    .maybeSingle();
  if (findErr) throw findErr;

  let userRow: UserRow;
  if (existingUser) {
    if (params.mode === 'register' && cleanName) {
      const { data: updated, error: updErr } = await sb
        .from('users')
        .update({ name: cleanName })
        .eq('id', existingUser.id)
        .select('*')
        .single();
      if (updErr) throw updErr;
      userRow = updated as UserRow;
    } else {
      userRow = existingUser as UserRow;
    }
  } else {
    const selectedDistrict = params.selectedDistrict || '北京 · 朝阳区';
    const parsed = parseSelectedDistrict(selectedDistrict);
    const { data: created, error: createErr } = await sb
      .from('users')
      .insert({
        name: cleanName || '林小满',
        phone: cleanPhone,
        city: parsed.city,
        district: parsed.district,
        selected_district: selectedDistrict,
        verified: true,
      })
      .select('*')
      .single();
    if (createErr) throw createErr;
    userRow = created as UserRow;
  }

  const token = signAuthToken(userRow.id);
  const [favoriteIds, applications, messageThreads] = await Promise.all([
    listFavoriteIds(userRow.id),
    listApplications(userRow.id),
    listMessageThreads(userRow.id),
  ]);

  return {
    token,
    user: mapUser(userRow, true),
    favoriteIds,
    applications,
    messageThreads,
  };
}

export async function updateUserProfile(
  userId: string,
  updates: { name?: string; phone?: string; selectedDistrict?: string },
  isAuthenticated: boolean
) {
  await ensureSeeded();
  const sb = requireSupabase();

  const patch: Record<string, unknown> = {};
  if (updates.name !== undefined && updates.name.trim()) {
    patch.name = updates.name.trim();
  }
  if (updates.phone !== undefined && updates.phone.trim()) {
    patch.phone = updates.phone.trim();
  }
  if (updates.selectedDistrict !== undefined && updates.selectedDistrict.trim()) {
    const sd = updates.selectedDistrict.trim();
    const parsed = parseSelectedDistrict(sd);
    patch.selected_district = sd;
    patch.city = parsed.city;
    patch.district = parsed.district;
  }

  if (Object.keys(patch).length === 0) {
    const existing = await getUserRecord(userId);
    return mapUser(existing, isAuthenticated);
  }

  const { data, error } = await sb
    .from('users')
    .update(patch)
    .eq('id', userId)
    .select('*')
    .single();
  if (error) {
    if (error.code === '23505') {
      throw new HttpError(409, '该手机号码已被其他账号绑定');
    }
    throw error;
  }

  return mapUser(data as UserRow, isAuthenticated);
}

export async function toggleFavorite(userId: string, petId: string): Promise<{ favorited: boolean; favoriteIds: string[] }> {
  await ensureSeeded();
  const sb = requireSupabase();
  await getPetById(petId);

  const { data: existing, error: findErr } = await sb
    .from('favorites')
    .select('id')
    .eq('user_id', userId)
    .eq('pet_id', petId)
    .maybeSingle();
  if (findErr) throw findErr;

  let favorited: boolean;
  if (existing) {
    const { error: delErr } = await sb.from('favorites').delete().eq('id', existing.id);
    if (delErr) throw delErr;
    favorited = false;
  } else {
    const { error: insErr } = await sb.from('favorites').insert({ user_id: userId, pet_id: petId });
    if (insErr) throw insErr;
    favorited = true;
  }

  const favoriteIds = await listFavoriteIds(userId);
  return { favorited, favoriteIds };
}

async function getThreadById(threadId: string, userId: string): Promise<MessageThread> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('message_threads')
    .select(THREAD_SELECT)
    .eq('id', threadId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new HttpError(404, '未找到消息会话');
  }
  return mapMessageThread(data as MessageThreadRow);
}

export async function ensureThreadForPet(userId: string, petId: string): Promise<MessageThread> {
  await ensureSeeded();
  const sb = requireSupabase();
  const pet = await getPetById(petId);

  const { data: existing, error: findErr } = await sb
    .from('message_threads')
    .select(THREAD_SELECT)
    .eq('user_id', userId)
    .eq('pet_id', petId)
    .maybeSingle();
  if (findErr) throw findErr;
  if (existing) {
    return mapMessageThread(existing as MessageThreadRow);
  }

  const threadId = `thread-${petId}-${Date.now()}`;
  const { error: insThreadErr } = await sb.from('message_threads').insert({
    id: threadId,
    user_id: userId,
    shelter_id: pet.shelter.id,
    pet_id: pet.id,
    unread_count: 0,
  });
  if (insThreadErr) throw insThreadErr;

  const welcomeMsg = {
    id: `msg-welcome-${Date.now()}`,
    thread_id: threadId,
    sender: 'staff' as const,
    sender_name: `${pet.shelter.name}工作人员`,
    content: `您好！感谢关注「${pet.name}」（${pet.breed}）。请问有什么想了解的健康、性格或见面预约问题吗？`,
    timestamp_label: formatNowTime(),
    confirmation_card: null,
  };
  const { error: insMsgErr } = await sb.from('chat_messages').insert(welcomeMsg);
  if (insMsgErr) throw insMsgErr;

  return getThreadById(threadId, userId);
}

async function appendStaffMessageToPet(
  userId: string,
  pet: Pet,
  params: {
    idPrefix: string;
    content: string;
    confirmationCard?: ChatMessage['confirmationCard'];
    incrementUnread?: boolean;
  }
): Promise<MessageThread> {
  const sb = requireSupabase();
  const incrementUnread = params.incrementUnread ?? true;

  const { data: existing, error: findErr } = await sb
    .from('message_threads')
    .select('id, unread_count')
    .eq('user_id', userId)
    .eq('pet_id', pet.id)
    .maybeSingle();
  if (findErr) throw findErr;

  let threadId: string;
  if (existing) {
    threadId = existing.id;
    const nextUnread = incrementUnread ? existing.unread_count + 1 : 0;
    const { error: updErr } = await sb
      .from('message_threads')
      .update({ unread_count: nextUnread, updated_at: new Date().toISOString() })
      .eq('id', threadId);
    if (updErr) throw updErr;
  } else {
    threadId = `thread-${pet.id}-${Date.now()}`;
    const { error: insThreadErr } = await sb.from('message_threads').insert({
      id: threadId,
      user_id: userId,
      shelter_id: pet.shelter.id,
      pet_id: pet.id,
      unread_count: incrementUnread ? 1 : 0,
    });
    if (insThreadErr) throw insThreadErr;
  }

  const { error: insMsgErr } = await sb.from('chat_messages').insert({
    id: `${params.idPrefix}-${Date.now()}`,
    thread_id: threadId,
    sender: 'staff',
    sender_name: `${pet.shelter.name}工作人员`,
    content: params.content,
    timestamp_label: formatNowTime(),
    confirmation_card: params.confirmationCard ?? null,
  });
  if (insMsgErr) throw insMsgErr;

  return getThreadById(threadId, userId);
}

export async function markThreadAsRead(userId: string, threadId: string): Promise<void> {
  await ensureSeeded();
  const sb = requireSupabase();
  const { error } = await sb
    .from('message_threads')
    .update({ unread_count: 0 })
    .eq('id', threadId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function sendThreadMessage(
  userId: string,
  threadId: string,
  content: string
): Promise<{ userMessage: ChatMessage; staffMessage: ChatMessage; thread: MessageThread }> {
  await ensureSeeded();
  const sb = requireSupabase();
  const cleanContent = content.trim();
  if (!cleanContent) {
    throw new HttpError(400, '消息内容不能为空');
  }

  const [thread, userRow] = await Promise.all([
    getThreadById(threadId, userId),
    getUserRecord(userId),
  ]);
  const pet = await getPetById(thread.petId);

  const userMsgRow = {
    id: `msg-u-${Date.now()}`,
    thread_id: threadId,
    sender: 'user' as const,
    sender_name: userRow.name || '我',
    content: cleanContent,
    timestamp_label: formatNowTime(),
    confirmation_card: null,
  };

  const { error: uErr } = await sb.from('chat_messages').insert(userMsgRow);
  if (uErr) throw uErr;

  const replyContent = await generateStaffReply({
    pet,
    userMessage: cleanContent,
    mode: 'thread',
  });

  const staffMsgRow = {
    id: `msg-s-${Date.now() + 1}`,
    thread_id: threadId,
    sender: 'staff' as const,
    sender_name: `${pet.shelter.name}工作人员`,
    content: replyContent,
    timestamp_label: formatNowTime(),
    confirmation_card: null,
  };

  const { error: sErr } = await sb.from('chat_messages').insert(staffMsgRow);
  if (sErr) throw sErr;

  await sb
    .from('message_threads')
    .update({ unread_count: 0, updated_at: new Date().toISOString() })
    .eq('id', threadId)
    .eq('user_id', userId);

  const updatedThread = await getThreadById(threadId, userId);
  return {
    userMessage: mapChatMessage(userMsgRow),
    staffMessage: mapChatMessage(staffMsgRow),
    thread: updatedThread,
  };
}

export async function sendQuickPetMessage(
  userId: string,
  petId: string,
  content: string
): Promise<{ userMessage: ChatMessage; staffMessage: ChatMessage; thread: MessageThread }> {
  await ensureSeeded();
  const sb = requireSupabase();
  const cleanContent = content.trim();
  if (!cleanContent) {
    throw new HttpError(400, '留言内容不能为空');
  }

  const [pet, userRow] = await Promise.all([getPetById(petId), getUserRecord(userId)]);
  const thread = await ensureThreadForPet(userId, petId);

  const userMsgRow = {
    id: `msg-u-${Date.now()}`,
    thread_id: thread.id,
    sender: 'user' as const,
    sender_name: userRow.name || '我',
    content: cleanContent,
    timestamp_label: formatNowTime(),
    confirmation_card: null,
  };
  const { error: uErr } = await sb.from('chat_messages').insert(userMsgRow);
  if (uErr) throw uErr;

  const replyContent = await generateStaffReply({
    pet,
    userMessage: cleanContent,
    mode: 'detail',
  });

  const staffMsgRow = {
    id: `msg-s-${Date.now() + 1}`,
    thread_id: thread.id,
    sender: 'staff' as const,
    sender_name: `${pet.shelter.name}工作人员`,
    content: replyContent,
    timestamp_label: formatNowTime(),
    confirmation_card: null,
  };
  const { error: sErr } = await sb.from('chat_messages').insert(staffMsgRow);
  if (sErr) throw sErr;

  await sb
    .from('message_threads')
    .update({
      unread_count: thread.unreadCount + 1,
      updated_at: new Date().toISOString(),
    })
    .eq('id', thread.id)
    .eq('user_id', userId);

  const updatedThread = await getThreadById(thread.id, userId);
  return {
    userMessage: mapChatMessage(userMsgRow),
    staffMessage: mapChatMessage(staffMsgRow),
    thread: updatedThread,
  };
}

export async function submitApplication(
  userId: string,
  params: { petId: string; housing: string; experience: string }
): Promise<{ application: AdoptionApplication; thread: MessageThread }> {
  await ensureSeeded();
  const sb = requireSupabase();
  const pet = await getPetById(params.petId);

  const housing = params.housing.trim();
  const experience = params.experience.trim();
  if (!housing || !experience) {
    throw new HttpError(400, '请填写完整的居住条件与养宠经验说明');
  }

  const code = generateApplicationCode('AD');
  const appRow: ApplicationRow = {
    id: `app-${Date.now()}`,
    user_id: userId,
    pet_id: pet.id,
    code,
    status_label: '机构初审中',
    status_tone: 'neutral',
    current_step: 2,
    status_description: `${pet.shelter.name}已收到您的领养申请，正在核对您的居住与养宠说明，预计 24 小时内反馈结果。`,
    housing,
    experience,
    submitted_at: formatNowDateTime(),
    meeting_slot: null,
    action_type: 'view-detail',
  };

  const { data, error } = await sb.from('applications').insert(appRow).select('*').single();
  if (error) throw error;

  const thread = await appendStaffMessageToPet(userId, pet, {
    idPrefix: 'msg-app',
    content: `您好，我们已收到您提交的「${pet.name}」领养申请（单号 ${code}），审核结果与见面安排会第一时间通过此消息通知您。`,
    incrementUnread: true,
  });

  return {
    application: mapApplication(data as ApplicationRow),
    thread,
  };
}

export async function bookMeeting(
  userId: string,
  params: { petId: string; slot: string; note?: string }
): Promise<{ application: AdoptionApplication; thread: MessageThread }> {
  await ensureSeeded();
  const sb = requireSupabase();
  const pet = await getPetById(params.petId);
  const slot = params.slot.trim();
  const note = (params.note || '').trim();

  if (!slot) {
    throw new HttpError(400, '请选择预约见面时段');
  }

  const { data: existing, error: findErr } = await sb
    .from('applications')
    .select('*')
    .eq('user_id', userId)
    .eq('pet_id', pet.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (findErr) throw findErr;

  let savedRow: ApplicationRow;
  if (existing) {
    const { data, error } = await sb
      .from('applications')
      .update({
        status_label: '已预约见面',
        status_tone: 'success',
        current_step: 3,
        meeting_slot: slot,
        status_description: `已为您锁定 ${slot} 前往${pet.shelter.name}与「${pet.name}」线下见面${note ? `（备注：${note}）` : ''}。`,
        action_type: 'view-detail',
      })
      .eq('id', existing.id)
      .select('*')
      .single();
    if (error) throw error;
    savedRow = data as ApplicationRow;
  } else {
    const newRow: ApplicationRow = {
      id: `app-${Date.now()}`,
      user_id: userId,
      pet_id: pet.id,
      code: generateApplicationCode('MT'),
      status_label: '已预约见面',
      status_tone: 'success',
      current_step: 3,
      status_description: `已成功预约 ${slot} 前往${pet.shelter.name}线下互动见面${note ? `（备注：${note}）` : ''}。`,
      housing: '待线下见面后补充领养评估表',
      experience: note || '已预约线下实地互动见面',
      submitted_at: formatNowDateTime(),
      meeting_slot: slot,
      action_type: 'view-detail',
    };
    const { data, error } = await sb.from('applications').insert(newRow).select('*').single();
    if (error) throw error;
    savedRow = data as ApplicationRow;
  }

  const thread = await appendStaffMessageToPet(userId, pet, {
    idPrefix: 'msg-meet',
    content: `您预约的「${pet.name}」线下见面时段（${slot}）已登记成功！地址：${pet.shelter.address}，期待与您见面。`,
    incrementUnread: true,
  });

  return {
    application: mapApplication(savedRow),
    thread,
  };
}

export async function confirmMeeting(
  userId: string,
  applicationId: string,
  slot: string
): Promise<{ application: AdoptionApplication; thread: MessageThread }> {
  await ensureSeeded();
  const sb = requireSupabase();
  const cleanSlot = slot.trim();
  if (!cleanSlot) {
    throw new HttpError(400, '请选择见面时间');
  }

  const { data: targetApp, error: findErr } = await sb
    .from('applications')
    .select('*')
    .eq('id', applicationId)
    .eq('user_id', userId)
    .maybeSingle();
  if (findErr) throw findErr;
  if (!targetApp) {
    throw new HttpError(404, '未找到对应的领养申请');
  }

  const pet = await getPetById(targetApp.pet_id);
  const { data: updated, error: updErr } = await sb
    .from('applications')
    .update({
      status_label: '已预约见面',
      status_tone: 'success',
      current_step: 3,
      meeting_slot: cleanSlot,
      status_description: `已确认 ${cleanSlot} 前往${pet.shelter.name}线下互动见面，完成见面后可点击确认接宠回家。`,
      action_type: 'view-detail',
    })
    .eq('id', applicationId)
    .eq('user_id', userId)
    .select('*')
    .single();
  if (updErr) throw updErr;

  const thread = await appendStaffMessageToPet(userId, pet, {
    idPrefix: 'msg-slot',
    content: `已收到您确认的见面时间：${cleanSlot}。届时请携带身份证件前往${pet.shelter.address}，我们将安排志愿者带您与「${pet.name}」互动。`,
    incrementUnread: true,
  });

  return {
    application: mapApplication(updated as ApplicationRow),
    thread,
  };
}

export async function completeAdoption(
  userId: string,
  applicationId: string
): Promise<{ application: AdoptionApplication; thread: MessageThread }> {
  await ensureSeeded();
  const sb = requireSupabase();

  const [{ data: targetApp, error: findErr }, userRow] = await Promise.all([
    sb.from('applications').select('*').eq('id', applicationId).eq('user_id', userId).maybeSingle(),
    getUserRecord(userId),
  ]);
  if (findErr) throw findErr;
  if (!targetApp) {
    throw new HttpError(404, '未找到对应的领养申请');
  }

  const pet = await getPetById(targetApp.pet_id);
  const confirmedAt = formatNowDateTime();

  const { data: updated, error: updErr } = await sb
    .from('applications')
    .update({
      status_label: '领养成功',
      status_tone: 'success',
      current_step: 4,
      status_description: `恭喜！您已正式领养「${pet.name}」，救助站工作人员已发送领养成功确认消息至您的消息列表。`,
      action_type: 'completed',
    })
    .eq('id', applicationId)
    .eq('user_id', userId)
    .select('*')
    .single();
  if (updErr) throw updErr;

  // Increment shelter's adopted_count
  await sb
    .from('shelters')
    .update({ adopted_count: pet.shelter.adoptedCount + 1 })
    .eq('id', pet.shelter.id);

  const thread = await appendStaffMessageToPet(userId, pet, {
    idPrefix: 'msg-confirm',
    content: `恭喜 ${userRow.name || '领养人'}！您对「${pet.name}」的领养手续已全部审核并核验完成。欢迎「${pet.name}」正式成为您的家人，以下为您的电子领养确认单，有任何喂养适应问题随时在这里联系我们。`,
    confirmationCard: {
      code: targetApp.code,
      petName: `${pet.name}（${pet.breed}）`,
      shelterName: pet.shelter.name,
      adoptedAt: confirmedAt,
      followUpNote: '温馨提示：接宠回家前7天请保持原饮食与作息规律，前3个月将由工作人员定期温和回访。',
    },
    incrementUnread: true,
  });

  return {
    application: mapApplication(updated as ApplicationRow),
    thread,
  };
}

export async function withdrawApplication(userId: string, applicationId: string): Promise<void> {
  await ensureSeeded();
  const sb = requireSupabase();
  const { error } = await sb
    .from('applications')
    .delete()
    .eq('id', applicationId)
    .eq('user_id', userId);
  if (error) throw error;
}
