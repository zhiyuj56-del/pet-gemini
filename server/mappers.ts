import {
  AdoptionApplication,
  ChatMessage,
  HealthAttribute,
  MessageThread,
  Pet,
  ShelterInfo,
  UserProfile,
} from '../src/types/adoption';

export interface ShelterRow {
  id: string;
  name: string;
  avatar_url: string;
  district: string;
  adopted_count: number;
  verified: boolean;
  response_time: string;
  address: string;
  phone: string;
}

export interface PetRow {
  id: string;
  shelter_id: string;
  name: string;
  species: 'cat' | 'dog';
  breed: string;
  age: string;
  gender: string;
  short_gender: string;
  weight: string;
  distance: string;
  distance_km: number;
  image_url: string;
  gallery: string[] | null;
  urgent: boolean;
  urgent_label: string | null;
  health_badge: string;
  neutered: boolean;
  vaccinated: boolean;
  dewormed: boolean;
  summary: string;
  story: string;
  district: string;
  is_spotlight: boolean;
  health_attributes: HealthAttribute[] | null;
  requirements: string[] | null;
  shelters?: ShelterRow | ShelterRow[] | null;
}

export interface UserRow {
  id: string;
  name: string;
  phone: string;
  city: string;
  district: string;
  selected_district: string;
  verified: boolean;
}

export interface ApplicationRow {
  id: string;
  user_id: string;
  pet_id: string;
  code: string;
  status_label: string;
  status_tone: 'warning' | 'neutral' | 'success';
  current_step: 1 | 2 | 3 | 4;
  status_description: string;
  housing: string;
  experience: string;
  submitted_at: string;
  meeting_slot: string | null;
  action_type: 'confirm-meeting' | 'view-detail' | 'completed';
}

export interface ChatMessageRow {
  id: string;
  thread_id: string;
  sender: 'staff' | 'user';
  sender_name: string;
  content: string;
  timestamp_label: string;
  confirmation_card: ChatMessage['confirmationCard'] | null;
  created_at?: string;
}

export interface MessageThreadRow {
  id: string;
  user_id: string;
  shelter_id: string;
  pet_id: string;
  unread_count: number;
  shelters?: Pick<ShelterRow, 'id' | 'name' | 'avatar_url'> | Pick<ShelterRow, 'id' | 'name' | 'avatar_url'>[] | null;
  pets?: { id: string; name: string } | { id: string; name: string }[] | null;
  chat_messages?: ChatMessageRow[] | null;
}

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export function mapShelter(row: ShelterRow): ShelterInfo {
  return {
    id: row.id,
    name: row.name,
    avatarUrl: row.avatar_url,
    district: row.district,
    adoptedCount: row.adopted_count,
    verified: row.verified,
    responseTime: row.response_time,
    address: row.address,
    phone: row.phone,
  };
}

export function mapPet(row: PetRow): Pet {
  const shelterRow = unwrapSingle(row.shelters);
  return {
    id: row.id,
    name: row.name,
    species: row.species,
    breed: row.breed,
    age: row.age,
    gender: row.gender,
    shortGender: row.short_gender,
    weight: row.weight,
    distance: row.distance,
    distanceKm: Number(row.distance_km),
    imageUrl: row.image_url,
    gallery: Array.isArray(row.gallery) ? row.gallery : [],
    urgent: Boolean(row.urgent),
    urgentLabel: row.urgent_label ?? undefined,
    healthBadge: row.health_badge,
    neutered: Boolean(row.neutered),
    vaccinated: Boolean(row.vaccinated),
    dewormed: Boolean(row.dewormed),
    summary: row.summary,
    story: row.story,
    district: row.district,
    isSpotlight: Boolean(row.is_spotlight),
    shelter: shelterRow
      ? mapShelter(shelterRow)
      : {
          id: row.shelter_id,
          name: '认证救助站',
          avatarUrl: '',
          district: row.district,
          adoptedCount: 0,
          verified: true,
          responseTime: '当日内回复',
          address: '',
          phone: '',
        },
    healthAttributes: Array.isArray(row.health_attributes) ? row.health_attributes : [],
    requirements: Array.isArray(row.requirements) ? row.requirements : [],
  };
}

export function mapUser(row: UserRow, isLoggedIn: boolean): UserProfile & { selectedDistrict: string; id: string } {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    city: row.city,
    district: row.district,
    selectedDistrict: row.selected_district || `${row.city} · ${row.district}`,
    verified: Boolean(row.verified),
    isLoggedIn,
  };
}

export function mapApplication(row: ApplicationRow): AdoptionApplication {
  return {
    id: row.id,
    code: row.code,
    petId: row.pet_id,
    statusLabel: row.status_label,
    statusTone: row.status_tone,
    currentStep: row.current_step,
    statusDescription: row.status_description,
    housing: row.housing,
    experience: row.experience,
    submittedAt: row.submitted_at,
    meetingSlot: row.meeting_slot ?? undefined,
    actionType: row.action_type,
  };
}

export function mapChatMessage(row: ChatMessageRow): ChatMessage {
  return {
    id: row.id,
    sender: row.sender,
    senderName: row.sender_name,
    content: row.content,
    timestamp: row.timestamp_label,
    confirmationCard: row.confirmation_card ?? undefined,
  };
}

export function mapMessageThread(row: MessageThreadRow): MessageThread {
  const shelter = unwrapSingle(row.shelters);
  const pet = unwrapSingle(row.pets);
  const messages = [...(row.chat_messages || [])].sort((a, b) => {
    if (a.created_at && b.created_at) {
      return a.created_at.localeCompare(b.created_at);
    }
    return 0;
  });

  return {
    id: row.id,
    shelterId: row.shelter_id,
    shelterName: shelter?.name || '认证救助站',
    shelterAvatar: shelter?.avatar_url || '',
    petId: row.pet_id,
    petName: pet?.name || '待领养宠物',
    unreadCount: row.unread_count,
    messages: messages.map(mapChatMessage),
  };
}
