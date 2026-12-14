export type ScreenRoute = 'welcome' | 'discover' | 'detail' | 'my-adoptions';

export type PetSpecies = 'cat' | 'dog';

export type FilterChipType = 'all' | 'cat' | 'dog' | 'urgent';

export type MyAdoptionsTab = 'progress' | 'favorites' | 'messages';

export interface ChatMessage {
  id: string;
  sender: 'staff' | 'user';
  senderName: string;
  content: string;
  timestamp: string;
  confirmationCard?: {
    code: string;
    petName: string;
    shelterName: string;
    adoptedAt: string;
    followUpNote: string;
  };
}

export interface MessageThread {
  id: string;
  shelterId: string;
  shelterName: string;
  shelterAvatar: string;
  petId: string;
  petName: string;
  unreadCount: number;
  messages: ChatMessage[];
}

export interface HealthAttribute {
  icon: string;
  title: string;
  subtitle: string;
  verified: boolean;
}

export interface ShelterInfo {
  id: string;
  name: string;
  avatarUrl: string;
  district: string;
  adoptedCount: number;
  verified: boolean;
  responseTime: string;
  address: string;
  phone: string;
}

export interface Pet {
  id: string;
  name: string;
  species: PetSpecies;
  breed: string;
  age: string;
  gender: string;
  shortGender: string;
  weight: string;
  distance: string;
  distanceKm: number;
  imageUrl: string;
  gallery: string[];
  urgent: boolean;
  urgentLabel?: string;
  healthBadge: string;
  neutered: boolean;
  vaccinated: boolean;
  dewormed: boolean;
  summary: string;
  story: string;
  district: string;
  isSpotlight?: boolean;
  shelter: ShelterInfo;
  healthAttributes: HealthAttribute[];
  requirements: string[];
}

export type ApplicationStepStatus = 1 | 2 | 3 | 4;

export interface AdoptionApplication {
  id: string;
  code: string;
  petId: string;
  statusLabel: string;
  statusTone: 'warning' | 'neutral' | 'success';
  currentStep: ApplicationStepStatus;
  statusDescription: string;
  housing: string;
  experience: string;
  submittedAt: string;
  meetingSlot?: string;
  actionType: 'confirm-meeting' | 'view-detail' | 'completed';
}

export interface AdvancedFilters {
  neuteredOnly: boolean;
  vaccinatedOnly: boolean;
  maxDistanceKm: number | null;
  district: string;
}

export interface UserProfile {
  name: string;
  phone: string;
  city: string;
  district: string;
  verified: boolean;
  isLoggedIn: boolean;
}
