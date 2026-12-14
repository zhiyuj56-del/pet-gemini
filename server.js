// server/index.ts
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// server/auth.ts
import crypto from "crypto";

// server/config.ts
import dotenv from "dotenv";
dotenv.config();
var DEFAULT_PORT = 3001;
function normalizeSupabaseUrl(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname && parsed.pathname !== "/") {
      return parsed.origin;
    }
    return trimmed.replace(/\/+$/, "");
  } catch {
    return trimmed;
  }
}
function detectSupabaseKeyType(key) {
  if (!key) return "none";
  if (key.startsWith("sb_secret_")) return "service_role";
  if (key.startsWith("sb_publishable_")) return "anon_or_publishable";
  const parts = key.split(".");
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
      if (payload.role === "service_role") return "service_role";
      if (payload.role === "anon" || payload.role === "authenticated") return "anon_or_publishable";
    } catch {
      return "unknown";
    }
  }
  return "unknown";
}
var resolvedSupabaseKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
var config = {
  port: Number(process.env.PORT) || DEFAULT_PORT,
  nodeEnv: process.env.NODE_ENV || "development",
  supabaseUrl: normalizeSupabaseUrl(process.env.SUPABASE_URL || ""),
  supabaseKey: resolvedSupabaseKey,
  supabaseKeyType: detectSupabaseKeyType(resolvedSupabaseKey),
  authSecret: (process.env.AUTH_SECRET || "warmpaw-dev-secret-change-in-prod").trim(),
  allowDemoOtp: process.env.ALLOW_DEMO_OTP !== "false",
  geminiApiKey: (process.env.GEMINI_API_KEY || "").trim()
};
var DEMO_USER_ID = "00000000-0000-0000-0000-000000000001";
var BEIJING_DISTRICTS = [
  "\u5317\u4EAC \xB7 \u671D\u9633\u533A",
  "\u5317\u4EAC \xB7 \u6D77\u6DC0\u533A",
  "\u5317\u4EAC \xB7 \u4E1C\u57CE\u533A",
  "\u5317\u4EAC \xB7 \u897F\u57CE\u533A",
  "\u5317\u4EAC \xB7 \u987A\u4E49\u533A",
  "\u5317\u4EAC \xB7 \u901A\u5DDE\u533A"
];

// server/auth.ts
var TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1e3;
function base64UrlEncode(input) {
  return Buffer.from(input, "utf8").toString("base64url");
}
function base64UrlDecode(input) {
  return Buffer.from(input, "base64url").toString("utf8");
}
function signHmac(data) {
  return crypto.createHmac("sha256", config.authSecret).update(data).digest("base64url");
}
function signAuthToken(userId) {
  const payload = {
    sub: userId,
    exp: Date.now() + TOKEN_TTL_MS
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const signature = signHmac(encoded);
  return `${encoded}.${signature}`;
}
function verifyAuthToken(token) {
  try {
    const [encoded, signature] = token.split(".");
    if (!encoded || !signature) return null;
    const expected = signHmac(encoded);
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const payload = JSON.parse(base64UrlDecode(encoded));
    if (!payload.sub || typeof payload.exp !== "number" || payload.exp < Date.now()) {
      return null;
    }
    return payload.sub;
  } catch {
    return null;
  }
}
function authContextMiddleware(req, _res, next) {
  const authHeader = req.headers.authorization;
  let userId = null;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      userId = verifyAuthToken(token);
    }
  }
  const typedReq = req;
  if (userId) {
    typedReq.authUserId = userId;
    typedReq.isAuthenticated = true;
  } else {
    typedReq.authUserId = DEMO_USER_ID;
    typedReq.isAuthenticated = false;
  }
  next();
}

// server/routes/adoptionRoutes.ts
import { Router } from "express";

// server/mappers.ts
function unwrapSingle(val) {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}
function mapShelter(row) {
  return {
    id: row.id,
    name: row.name,
    avatarUrl: row.avatar_url,
    district: row.district,
    adoptedCount: row.adopted_count,
    verified: row.verified,
    responseTime: row.response_time,
    address: row.address,
    phone: row.phone
  };
}
function mapPet(row) {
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
    urgentLabel: row.urgent_label ?? void 0,
    healthBadge: row.health_badge,
    neutered: Boolean(row.neutered),
    vaccinated: Boolean(row.vaccinated),
    dewormed: Boolean(row.dewormed),
    summary: row.summary,
    story: row.story,
    district: row.district,
    isSpotlight: Boolean(row.is_spotlight),
    shelter: shelterRow ? mapShelter(shelterRow) : {
      id: row.shelter_id,
      name: "\u8BA4\u8BC1\u6551\u52A9\u7AD9",
      avatarUrl: "",
      district: row.district,
      adoptedCount: 0,
      verified: true,
      responseTime: "\u5F53\u65E5\u5185\u56DE\u590D",
      address: "",
      phone: ""
    },
    healthAttributes: Array.isArray(row.health_attributes) ? row.health_attributes : [],
    requirements: Array.isArray(row.requirements) ? row.requirements : []
  };
}
function mapUser(row, isLoggedIn) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    city: row.city,
    district: row.district,
    selectedDistrict: row.selected_district || `${row.city} \xB7 ${row.district}`,
    verified: Boolean(row.verified),
    isLoggedIn
  };
}
function mapApplication(row) {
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
    meetingSlot: row.meeting_slot ?? void 0,
    actionType: row.action_type
  };
}
function mapChatMessage(row) {
  return {
    id: row.id,
    sender: row.sender,
    senderName: row.sender_name,
    content: row.content,
    timestamp: row.timestamp_label,
    confirmationCard: row.confirmation_card ?? void 0
  };
}
function mapMessageThread(row) {
  const shelter = unwrapSingle(row.shelters);
  const pet = unwrapSingle(row.pets);
  const messages = [...row.chat_messages || []].sort((a, b) => {
    if (a.created_at && b.created_at) {
      return a.created_at.localeCompare(b.created_at);
    }
    return 0;
  });
  return {
    id: row.id,
    shelterId: row.shelter_id,
    shelterName: shelter?.name || "\u8BA4\u8BC1\u6551\u52A9\u7AD9",
    shelterAvatar: shelter?.avatar_url || "",
    petId: row.pet_id,
    petName: pet?.name || "\u5F85\u9886\u517B\u5BA0\u7269",
    unreadCount: row.unread_count,
    messages: messages.map(mapChatMessage)
  };
}

// src/data/mockPets.ts
var WELCOME_HERO_IMAGE = "/src/assets/images/welcome-hero.jpg";
var SHELTER_AVATAR_IMAGE = "/src/assets/images/shelter-avatar.jpg";
var SHELTERS = {
  sunshine: {
    id: "shelter-sunshine",
    name: "\u9633\u5149\u5C0F\u9662\u6551\u52A9\u7AD9",
    avatarUrl: SHELTER_AVATAR_IMAGE,
    district: "\u671D\u9633\u533A",
    adoptedCount: 128,
    verified: true,
    responseTime: "\u5E73\u5747 30 \u5206\u949F\u5185\u56DE\u590D",
    address: "\u5317\u4EAC\u5E02\u671D\u9633\u533A\u9AD8\u7891\u5E97\u6587\u5316\u65B0\u5927\u8857 18 \u53F7\u9662",
    phone: "010-6579-XXXX"
  },
  cityHome: {
    id: "shelter-city-home",
    name: "\u57CE\u5E02\u6D41\u6D6A\u52A8\u7269\u4E4B\u5BB6",
    avatarUrl: SHELTER_AVATAR_IMAGE,
    district: "\u6D77\u6DC0\u533A",
    adoptedCount: 215,
    verified: true,
    responseTime: "\u5E73\u5747 1 \u5C0F\u65F6\u5185\u56DE\u590D",
    address: "\u5317\u4EAC\u5E02\u6D77\u6DC0\u533A\u56DB\u5B63\u9752\u674F\u77F3\u53E3\u8DEF 32 \u53F7",
    phone: "010-8843-XXXX"
  },
  zhaomu: {
    id: "shelter-zhaomu",
    name: "\u671D\u66AE\u5BA0\u7269\u5E87\u62A4\u6240",
    avatarUrl: SHELTER_AVATAR_IMAGE,
    district: "\u987A\u4E49\u533A",
    adoptedCount: 94,
    verified: true,
    responseTime: "\u5F53\u65E5\u5185\u56DE\u590D",
    address: "\u5317\u4EAC\u5E02\u987A\u4E49\u533A\u540E\u6C99\u5CEA\u5B89\u5BCC\u8857 9 \u53F7",
    phone: "010-8049-XXXX"
  },
  warmHeart: {
    id: "shelter-warm-heart",
    name: "\u6696\u5FC3\u52A8\u7269\u4FDD\u62A4\u534F\u4F1A",
    avatarUrl: SHELTER_AVATAR_IMAGE,
    district: "\u4E1C\u57CE\u533A",
    adoptedCount: 162,
    verified: true,
    responseTime: "\u5E73\u5747 45 \u5206\u949F\u5185\u56DE\u590D",
    address: "\u5317\u4EAC\u5E02\u4E1C\u57CE\u533A\u548C\u5E73\u91CC\u4E1C\u8857 11 \u53F7",
    phone: "010-6421-XXXX"
  }
};
var PET_IMAGE_URLS = {
  niangao: "/src/assets/images/pet-niangao.jpg",
  doubao: "/src/assets/images/pet-doubao.jpg",
  meiqiu: "/src/assets/images/pet-meiqiu.jpg",
  naicha: "/src/assets/images/pet-naicha.jpg",
  zhima: "/src/assets/images/pet-zhima.jpg"
};
var INITIAL_PETS = [
  {
    id: "niangao",
    name: "\u5E74\u7CD5",
    species: "cat",
    breed: "\u6A58\u767D\u4E2D\u534E\u7530\u56ED\u732B",
    age: "1\u5C81\u534A",
    gender: "\u7537\u751F",
    shortGender: "\u516C",
    weight: "4.2 kg",
    distance: "1.2 km",
    distanceKm: 1.2,
    imageUrl: PET_IMAGE_URLS.niangao,
    gallery: [
      PET_IMAGE_URLS.niangao,
      WELCOME_HERO_IMAGE,
      PET_IMAGE_URLS.niangao
    ],
    urgent: true,
    urgentLabel: "\u4EB2\u4EBA\u7C98\u4EBA \xB7 \u6025\u5BFB\u65B0\u5BB6",
    healthBadge: "\u5DF2\u7EDD\u80B2",
    neutered: true,
    vaccinated: true,
    dewormed: true,
    summary: "\u5DF2\u5B8C\u6210\u4E09\u8054\u75AB\u82D7\u4E0E\u7EDD\u80B2\uFF0C\u6027\u683C\u6E29\u548C\u4E0D\u6311\u98DF\uFF0C\u9002\u5408\u9996\u6B21\u517B\u732B\u5BB6\u5EAD\u3002",
    story: "\u5E74\u7CD5\u4ECA\u5E74\u5341\u6708\u5728\u671D\u9633\u533A\u4E00\u5904\u8001\u65E7\u5C0F\u533A\u88AB\u5FD7\u613F\u8005\u6551\u52A9\u3002\u5B83\u975E\u5E38\u4EB2\u4EBA\uFF0C\u559C\u6B22\u5728\u4EBA\u5DE5\u4F5C\u65F6\u5B89\u9759\u8DB4\u5728\u65C1\u8FB9\u6253\u76F9\uFF0C\u4F1A\u719F\u7EC3\u4F7F\u7528\u8C46\u8150\u732B\u7802\uFF0C\u4E0D\u6311\u98DF\u4E5F\u4E0D\u4E71\u6293\u5BB6\u5177\u3002\u5E0C\u671B\u80FD\u627E\u5230\u6709\u5C01\u7A97\u6761\u4EF6\u3001\u79D1\u5B66\u5582\u517B\u7684\u5317\u4EAC\u672C\u5730\u5BB6\u5EAD\u3002",
    district: "\u671D\u9633\u533A",
    isSpotlight: true,
    shelter: SHELTERS.sunshine,
    healthAttributes: [
      { icon: "verified", title: "\u4E09\u8054\u75AB\u82D7", subtitle: "\u5DF2\u63A5\u79CD\u9F50\u5168", verified: true },
      { icon: "health_and_safety", title: "\u7EDD\u80B2\u624B\u672F", subtitle: "\u5DF2\u5B8C\u6210\u6062\u590D", verified: true },
      { icon: "medical_services", title: "\u4F53\u5185\u5916\u9A71\u866B", subtitle: "\u6BCF\u6708\u6309\u65F6", verified: true }
    ],
    requirements: [
      "\u5317\u4EAC\u672C\u5730\u7A33\u5B9A\u4F4F\u6240\uFF0C\u5168\u5C4B\u9633\u53F0\u53CA\u7A97\u6237\u5DF2\u5C01\u7F51",
      "\u63A5\u53D7\u9886\u517B\u524D\u7EBF\u4E0B\u89C1\u9762\u53CA\u9886\u517B\u540E\u524D3\u4E2A\u6708\u7167\u7247\u56DE\u8BBF"
    ]
  },
  {
    id: "doubao",
    name: "\u8C46\u5305",
    species: "dog",
    breed: "\u67EF\u57FA\u4E32\u4E32",
    age: "1\u5C81\u534A",
    gender: "\u7537\u751F",
    shortGender: "\u516C",
    weight: "9.8 kg",
    distance: "1.8 km",
    distanceKm: 1.8,
    imageUrl: PET_IMAGE_URLS.doubao,
    gallery: [
      PET_IMAGE_URLS.doubao,
      WELCOME_HERO_IMAGE,
      PET_IMAGE_URLS.doubao
    ],
    urgent: false,
    healthBadge: "\u5DF2\u7EDD\u80B2",
    neutered: true,
    vaccinated: true,
    dewormed: true,
    summary: "\u6027\u683C\u5F00\u6717\u542C\u8BDD\uFF0C\u5B9A\u70B9\u5982\u5395\u4E60\u60EF\u826F\u597D\uFF0C\u9002\u5408\u90FD\u5E02\u966A\u4F34\u578B\u5BB6\u5EAD\u3002",
    story: "\u8C46\u5305\u6027\u683C\u6E29\u987A\u6D3B\u6CFC\uFF0C\u89C1\u5230\u964C\u751F\u4EBA\u4E5F\u4F1A\u70ED\u60C5\u6447\u5C3E\u5DF4\uFF0C\u5DF2\u5B66\u4F1A\u5750\u4E0B\u3001\u63E1\u624B\u548C\u7275\u5F15\u968F\u884C\u3002\u6BCF\u5929\u65E9\u665A\u5404\u6563\u6B65\u534A\u5C0F\u65F6\u5373\u53EF\u6EE1\u8DB3\u8FD0\u52A8\u9700\u6C42\uFF0C\u5BF9\u5C0F\u670B\u53CB\u548C\u5176\u4ED6\u5C0F\u52A8\u7269\u90FD\u5F88\u53CB\u597D\u3002",
    district: "\u6D77\u6DC0\u533A",
    shelter: SHELTERS.cityHome,
    healthAttributes: [
      { icon: "verified", title: "\u8054\u82D7\u72C2\u72AC", subtitle: "\u5DF2\u63A5\u79CD\u9F50\u5168", verified: true },
      { icon: "health_and_safety", title: "\u7EDD\u80B2\u624B\u672F", subtitle: "\u5DF2\u5B8C\u6210\u6062\u590D", verified: true },
      { icon: "medical_services", title: "\u4F53\u5185\u5916\u9A71\u866B", subtitle: "\u6BCF\u6708\u6309\u65F6", verified: true }
    ],
    requirements: [
      "\u5317\u4EAC\u672C\u5730\u5E38\u4F4F\uFF0C\u80FD\u591F\u4FDD\u8BC1\u6BCF\u65E5\u65E9\u665A\u89C4\u5F8B\u905B\u72D7",
      "\u51FA\u95E8\u5FC5\u987B\u4F69\u6234\u7275\u5F15\u7EF3\uFF0C\u529E\u7406\u5408\u6CD5\u517B\u72AC\u767B\u8BB0\u8BC1"
    ]
  },
  {
    id: "meiqiu",
    name: "\u7164\u7403",
    species: "cat",
    breed: "\u7530\u56ED\u9ED1\u732B",
    age: "8\u4E2A\u6708",
    gender: "\u5973\u751F",
    shortGender: "\u6BCD",
    weight: "3.1 kg",
    distance: "2.4 km",
    distanceKm: 2.4,
    imageUrl: PET_IMAGE_URLS.meiqiu,
    gallery: [
      PET_IMAGE_URLS.meiqiu,
      PET_IMAGE_URLS.niangao,
      PET_IMAGE_URLS.meiqiu
    ],
    urgent: true,
    urgentLabel: "\u7231\u8E6D\u4EBA \xB7 \u6025\u5BFB\u9886\u517B",
    healthBadge: "\u5DF2\u75AB\u82D7",
    neutered: false,
    vaccinated: true,
    dewormed: true,
    summary: "\u6BDB\u53D1\u4E4C\u9ED1\u53D1\u4EAE\uFF0C\u559C\u6B22\u7528\u5934\u8E6D\u4EBA\u624B\u5FC3\uFF0C\u591C\u95F4\u5B89\u9759\u4E0D\u5435\u95F9\u3002",
    story: "\u7164\u7403\u662F\u5728\u516C\u56ED\u704C\u6728\u4E1B\u91CC\u88AB\u53D1\u73B0\u7684\u5C0F\u9ED1\u732B\uFF0C\u867D\u7136\u5916\u8868\u9177\u9177\u7684\uFF0C\u5176\u5B9E\u975E\u5E38\u7231\u6492\u5A07\u3002\u53EA\u8981\u8E72\u4E0B\u5C31\u4F1A\u4E3B\u52A8\u8DD1\u8FC7\u6765\u8E29\u5976\uFF0C\u5DF2\u63A5\u79CD\u5B8C\u732B\u4E09\u8054\uFF0C\u8FBE\u9F84\u540E\u6551\u52A9\u7AD9\u53EF\u534F\u52A9\u5B89\u6392\u4F18\u60E0\u7EDD\u80B2\u3002",
    district: "\u671D\u9633\u533A",
    shelter: SHELTERS.sunshine,
    healthAttributes: [
      { icon: "verified", title: "\u4E09\u8054\u75AB\u82D7", subtitle: "\u5DF2\u63A5\u79CD\u9F50\u5168", verified: true },
      { icon: "health_and_safety", title: "\u7EDD\u80B2\u9884\u7EA6", subtitle: "\u5F85\u8FBE\u9F84\u7EDD\u80B2", verified: false },
      { icon: "medical_services", title: "\u4F53\u5185\u5916\u9A71\u866B", subtitle: "\u6BCF\u6708\u6309\u65F6", verified: true }
    ],
    requirements: [
      "\u5317\u4EAC\u672C\u5730\u7A33\u5B9A\u4F4F\u6240\uFF0C\u5168\u5C4B\u5C01\u7A97\u4E14\u9700\u7B7E\u8BA2\u9002\u9F84\u7EDD\u80B2\u534F\u8BAE",
      "\u79D1\u5B66\u5582\u517B\uFF0C\u4E0D\u5582\u98DF\u751F\u51B7\u9AD8\u76D0\u4EBA\u7C7B\u98DF\u7269"
    ]
  },
  {
    id: "naicha",
    name: "\u5976\u8336",
    species: "dog",
    breed: "\u91D1\u6BDB\u5BFB\u56DE\u72AC",
    age: "2\u5C81",
    gender: "\u5973\u751F",
    shortGender: "\u6BCD",
    weight: "24.5 kg",
    distance: "3.1 km",
    distanceKm: 3.1,
    imageUrl: PET_IMAGE_URLS.naicha,
    gallery: [
      PET_IMAGE_URLS.naicha,
      WELCOME_HERO_IMAGE,
      PET_IMAGE_URLS.naicha
    ],
    urgent: false,
    healthBadge: "\u5DF2\u7EDD\u80B2",
    neutered: true,
    vaccinated: true,
    dewormed: true,
    summary: "\u6E29\u987A\u61C2\u4E8B\u7684\u5927\u6696\u5973\uFF0C\u4ECE\u4E0D\u62A4\u98DF\uFF0C\u9002\u5408\u6709\u966A\u4F34\u65F6\u95F4\u7684\u5BB6\u5EAD\u3002",
    story: "\u5976\u8336\u56E0\u539F\u4E3B\u4EBA\u51FA\u56FD\u6258\u4ED8\u7ED9\u5E87\u62A4\u6240\u91CD\u65B0\u627E\u5BB6\uFF0C\u793E\u4F1A\u5316\u7A0B\u5EA6\u6781\u9AD8\uFF0C\u4E58\u5750\u7535\u68AF\u3001\u6C7D\u8F66\u90FD\u5F88\u5B89\u9759\uFF0C\u559C\u6B22\u6361\u7403\u6E38\u620F\u3002\u5E0C\u671B\u80FD\u627E\u5230\u80FD\u7ED9\u5979\u5145\u8DB3\u7A7A\u95F4\u4E0E\u966A\u4F34\u7684\u65B0\u4E3B\u4EBA\u3002",
    district: "\u987A\u4E49\u533A",
    shelter: SHELTERS.zhaomu,
    healthAttributes: [
      { icon: "verified", title: "\u8054\u82D7\u72C2\u72AC", subtitle: "\u5DF2\u63A5\u79CD\u9F50\u5168", verified: true },
      { icon: "health_and_safety", title: "\u7EDD\u80B2\u624B\u672F", subtitle: "\u5DF2\u5B8C\u6210\u6062\u590D", verified: true },
      { icon: "medical_services", title: "\u4F53\u68C0\u62A5\u544A", subtitle: "\u6307\u6807\u5747\u5065\u5EB7", verified: true }
    ],
    requirements: [
      "\u5BB6\u5EAD\u5168\u5458\u540C\u610F\u517B\u5927\u578B\u72AC\uFF0C\u5177\u5907\u8DB3\u591F\u6D3B\u52A8\u7A7A\u95F4",
      "\u6309\u65F6\u529E\u7406\u5E74\u5EA6\u72AC\u8BC1\u53CA\u514D\u75AB\uFF0C\u5916\u51FA\u5168\u7A0B\u7275\u5F15"
    ]
  },
  {
    id: "zhima",
    name: "\u829D\u9EBB",
    species: "cat",
    breed: "\u84DD\u732B\u4E32\u4E32",
    age: "10\u4E2A\u6708",
    gender: "\u7537\u751F",
    shortGender: "\u516C",
    weight: "3.8 kg",
    distance: "4.0 km",
    distanceKm: 4,
    imageUrl: PET_IMAGE_URLS.zhima,
    gallery: [
      PET_IMAGE_URLS.zhima,
      PET_IMAGE_URLS.meiqiu,
      PET_IMAGE_URLS.zhima
    ],
    urgent: false,
    healthBadge: "\u5DF2\u75AB\u82D7",
    neutered: false,
    vaccinated: true,
    dewormed: true,
    summary: "\u5706\u8138\u539A\u6BDB\u6027\u683C\u7A33\u91CD\uFF0C\u559C\u6B22\u6652\u592A\u9633\u548C\u9017\u732B\u68D2\uFF0C\u72EC\u7ACB\u4E0D\u9ECF\u4EBA\u3002",
    story: "\u829D\u9EBB\u662F\u4E00\u53EA\u5B89\u9759\u4E56\u5DE7\u7684\u5C0F\u84DD\u732B\uFF0C\u5E73\u65F6\u6700\u559C\u6B22\u5728\u7A97\u53F0\u9633\u5149\u4E0B\u6253\u76F9\u3002\u9002\u5408\u4E0A\u73ED\u65CF\u9886\u517B\uFF0C\u72EC\u5904\u65F6\u4E5F\u5F88\u4E56\u5DE7\uFF0C\u4E0B\u73ED\u56DE\u5BB6\u4F1A\u5230\u95E8\u53E3\u8FCE\u63A5\u4F60\u3002",
    district: "\u4E1C\u57CE\u533A",
    shelter: SHELTERS.warmHeart,
    healthAttributes: [
      { icon: "verified", title: "\u4E09\u8054\u75AB\u82D7", subtitle: "\u5DF2\u63A5\u79CD\u9F50\u5168", verified: true },
      { icon: "health_and_safety", title: "\u7EDD\u80B2\u9884\u7EA6", subtitle: "\u53EF\u9884\u7EA6\u624B\u672F", verified: false },
      { icon: "medical_services", title: "\u4F53\u5185\u5916\u9A71\u866B", subtitle: "\u6BCF\u6708\u6309\u65F6", verified: true }
    ],
    requirements: [
      "\u5317\u4EAC\u672C\u5730\u7A33\u5B9A\u4F4F\u6240\uFF0C\u5168\u5C4B\u9633\u53F0\u53CA\u7A97\u6237\u5DF2\u5C01\u7F51",
      "\u9886\u517B\u540E\u9700\u5728\u4E09\u4E2A\u6708\u5185\u5B8C\u6210\u7EDD\u80B2\u5E76\u53D1\u9001\u56DE\u8BBF\u53CD\u9988"
    ]
  }
];
var INITIAL_FAVORITE_IDS = ["niangao", "meiqiu", "naicha", "zhima"];
var INITIAL_APPLICATIONS = [
  {
    id: "app-1",
    code: "AD-20261208",
    petId: "niangao",
    statusLabel: "\u5F85\u7EBF\u4E0B\u89C1\u9762",
    statusTone: "warning",
    currentStep: 3,
    statusDescription: "\u9633\u5149\u5C0F\u9662\u6551\u52A9\u7AD9\u5DF2\u901A\u8FC7\u60A8\u7684\u521D\u5BA1\uFF0C\u5EFA\u8BAE\u9884\u7EA6\u672C\u5468\u516D 14:00 \u7EBF\u4E0B\u4E92\u52A8\u89C1\u9762\u3002",
    housing: "\u6574\u79DF\u516C\u5BD3 \xB7 \u5DF2\u5B89\u88C5\u91D1\u521A\u7F51\u5C01\u7A97",
    experience: "\u6709\u4E24\u5E74\u79D1\u5B66\u517B\u732B\u7ECF\u9A8C\uFF0C\u5C45\u5BB6\u529E\u516C\u65F6\u95F4\u8F83\u591A\uFF0C\u53EF\u6BCF\u65E5\u966A\u4F34\u5582\u517B\u3002",
    submittedAt: "2026-12-08 10:24",
    actionType: "confirm-meeting"
  },
  {
    id: "app-2",
    code: "AD-20261129",
    petId: "doubao",
    statusLabel: "\u673A\u6784\u521D\u5BA1\u4E2D",
    statusTone: "neutral",
    currentStep: 2,
    statusDescription: "\u57CE\u5E02\u6D41\u6D6A\u52A8\u7269\u4E4B\u5BB6\u6B63\u5728\u6838\u5BF9\u60A8\u7684\u5C45\u4F4F\u73AF\u5883\u8BF4\u660E\uFF0C\u9884\u8BA1 24 \u5C0F\u65F6\u5185\u53CD\u9988\u7ED3\u679C\u3002",
    housing: "\u81EA\u6709\u4F4F\u623F \xB7 \u671D\u9633\u533A\u7535\u68AF\u516C\u5BD3",
    experience: "\u4ECE\u5C0F\u5BB6\u4E2D\u517B\u8FC7\u4E2D\u578B\u72AC\uFF0C\u719F\u6089\u7275\u5F15\u4E60\u60EF\u4E0E\u65E5\u5E38\u905B\u72D7\u4F5C\u606F\u3002",
    submittedAt: "2026-11-29 18:15",
    actionType: "view-detail"
  }
];
var INITIAL_MESSAGE_THREADS = [
  {
    id: "thread-niangao",
    shelterId: "shelter-sunshine",
    shelterName: "\u9633\u5149\u5C0F\u9662\u6551\u52A9\u7AD9",
    shelterAvatar: SHELTER_AVATAR_IMAGE,
    petId: "niangao",
    petName: "\u5E74\u7CD5",
    unreadCount: 1,
    messages: [
      {
        id: "msg-1",
        sender: "staff",
        senderName: "\u9648\u5FD7\u8FDC\uFF08\u6551\u52A9\u7AD9\u8D1F\u8D23\u4EBA\uFF09",
        content: "\u60A8\u597D\uFF01\u60A8\u63D0\u4EA4\u7684\u300C\u5E74\u7CD5\u300D\u9886\u517B\u7533\u8BF7\u521D\u5BA1\u5DF2\u7ECF\u901A\u8FC7\u5566\u3002\u5E74\u7CD5\u6700\u8FD1\u80C3\u53E3\u5F88\u597D\uFF0C\u5DF2\u7ECF\u51C6\u5907\u597D\u4E09\u8054\u75AB\u82D7\u672C\u548C\u7EDD\u80B2\u8BC1\u660E\u3002\u5EFA\u8BAE\u60A8\u786E\u8BA4\u672C\u5468\u516D 14:00 \u8FC7\u6765\u548C\u5B83\u5148\u4E92\u52A8\u719F\u6089\u4E00\u4E0B\u3002",
        timestamp: "10:32"
      }
    ]
  },
  {
    id: "thread-doubao",
    shelterId: "shelter-city-home",
    shelterName: "\u57CE\u5E02\u6D41\u6D6A\u52A8\u7269\u4E4B\u5BB6",
    shelterAvatar: SHELTER_AVATAR_IMAGE,
    petId: "doubao",
    petName: "\u8C46\u5305",
    unreadCount: 0,
    messages: [
      {
        id: "msg-2",
        sender: "staff",
        senderName: "\u6797\u6653\uFF08\u9001\u517B\u5BA1\u6838\u4E13\u5458\uFF09",
        content: "\u60A8\u597D\uFF0C\u6211\u4EEC\u5DF2\u7ECF\u6536\u5230\u60A8\u5173\u4E8E\u300C\u8C46\u5305\u300D\u7684\u9886\u517B\u7533\u8BF7\uFF08\u5355\u53F7 AD-20261129\uFF09\uFF0C\u5FD7\u613F\u8005\u6B63\u5728\u6838\u5BF9\u60A8\u7684\u5C45\u4F4F\u73AF\u5883\u8BF4\u660E\uFF0C\u5982\u6709\u7591\u95EE\u4F1A\u968F\u65F6\u5728\u8FD9\u91CC\u4E0E\u60A8\u6C9F\u901A\u3002",
        timestamp: "\u6628\u5929 18:20"
      }
    ]
  }
];

// server/seedData.ts
async function seedDatabaseIfEmpty(supabase) {
  const { data: existingPets, error: countErr } = await supabase.from("pets").select("id, image_url");
  if (countErr) {
    throw countErr;
  }
  const petsCount = existingPets?.length ?? 0;
  const hasBrokenUrls = (existingPets || []).some(
    (p) => typeof p.image_url === "string" && p.image_url.includes("lh3.googleusercontent.com/aida/")
  );
  if (petsCount > 0 && !hasBrokenUrls) {
    await ensureDemoUserRow(supabase);
    return;
  }
  const shelterMap = /* @__PURE__ */ new Map();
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
    phone: s.phone
  }));
  const { error: shelterErr } = await supabase.from("shelters").upsert(shelterRows, { onConflict: "id" });
  if (shelterErr) throw shelterErr;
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
    sort_order: idx + 1
  }));
  const { error: petErr } = await supabase.from("pets").upsert(petRows, { onConflict: "id" });
  if (petErr) throw petErr;
  if (petsCount > 0) {
    await ensureDemoUserRow(supabase);
    return;
  }
  await ensureDemoUserRow(supabase);
  const favoriteRows = INITIAL_FAVORITE_IDS.map((petId) => ({
    user_id: DEMO_USER_ID,
    pet_id: petId
  }));
  await supabase.from("favorites").upsert(favoriteRows, { onConflict: "user_id,pet_id", ignoreDuplicates: true });
  const appRows = INITIAL_APPLICATIONS.map((app2) => ({
    id: app2.id,
    user_id: DEMO_USER_ID,
    pet_id: app2.petId,
    code: app2.code,
    status_label: app2.statusLabel,
    status_tone: app2.statusTone,
    current_step: app2.currentStep,
    status_description: app2.statusDescription,
    housing: app2.housing,
    experience: app2.experience,
    submitted_at: app2.submittedAt,
    meeting_slot: app2.meetingSlot ?? null,
    action_type: app2.actionType
  }));
  await supabase.from("applications").upsert(appRows, { onConflict: "id", ignoreDuplicates: true });
  for (const thread of INITIAL_MESSAGE_THREADS) {
    await supabase.from("message_threads").upsert(
      {
        id: thread.id,
        user_id: DEMO_USER_ID,
        shelter_id: thread.shelterId,
        pet_id: thread.petId,
        unread_count: thread.unreadCount
      },
      { onConflict: "id", ignoreDuplicates: true }
    );
    const msgRows = thread.messages.map((m) => ({
      id: m.id,
      thread_id: thread.id,
      sender: m.sender,
      sender_name: m.senderName,
      content: m.content,
      timestamp_label: m.timestamp,
      confirmation_card: m.confirmationCard ?? null
    }));
    await supabase.from("chat_messages").upsert(msgRows, { onConflict: "id", ignoreDuplicates: true });
  }
}
async function ensureDemoUserRow(supabase) {
  const { error } = await supabase.from("users").upsert(
    {
      id: DEMO_USER_ID,
      name: "\u6797\u5C0F\u6EE1",
      phone: "138****6210",
      city: "\u5317\u4EAC",
      district: "\u671D\u9633\u533A",
      selected_district: "\u5317\u4EAC \xB7 \u671D\u9633\u533A",
      verified: true
    },
    { onConflict: "id", ignoreDuplicates: true }
  );
  if (error) throw error;
}

// server/supabase.ts
import { createClient } from "@supabase/supabase-js";
var client = null;
function isPlaceholder(val) {
  return !val || val.includes("YOUR_") || val.includes("MY_") || val === "https://your-project.supabase.co";
}
function isSupabaseConfigured() {
  return !isPlaceholder(config.supabaseUrl) && !isPlaceholder(config.supabaseKey);
}
function getSupabaseClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }
  return client;
}
var ServiceUnavailableError = class extends Error {
  constructor(message) {
    super(message);
    this.statusCode = 503;
    this.name = "ServiceUnavailableError";
  }
};
function requireSupabase() {
  const sb = getSupabaseClient();
  if (!sb) {
    throw new ServiceUnavailableError(
      "Supabase \u5C1A\u672A\u914D\u7F6E\uFF1A\u8BF7\u5728 .env \u6587\u4EF6\u4E2D\u586B\u5199 SUPABASE_URL \u4E0E SUPABASE_SERVICE_ROLE_KEY\uFF08\u6216 SUPABASE_ANON_KEY\uFF09\uFF0C\u5E76\u5728 Supabase SQL Editor \u4E2D\u6267\u884C supabase/schema.sql"
    );
  }
  return sb;
}

// server/utils.ts
function formatNowTime() {
  const now = /* @__PURE__ */ new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}
function formatNowDateTime() {
  const now = /* @__PURE__ */ new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;
}
function generateApplicationCode(prefix = "AD") {
  const now = /* @__PURE__ */ new Date();
  const dateCode = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate()
  ).padStart(2, "0")}`;
  const randomSuffix = String(Math.floor(10 + Math.random() * 89));
  return `${prefix}-${dateCode}-${randomSuffix}`;
}
function parseSelectedDistrict(selectedDistrict) {
  const parts = selectedDistrict.split("\xB7").map((s) => s.trim());
  if (parts.length >= 2) {
    return { city: parts[0], district: parts[1] };
  }
  return { city: "\u5317\u4EAC", district: selectedDistrict.trim() || "\u671D\u9633\u533A" };
}

// server/services/aiReply.ts
import { GoogleGenAI } from "@google/genai";
function isValidGeminiKey(key) {
  return Boolean(key && !key.includes("MY_") && !key.includes("YOUR_"));
}
async function generateStaffReply(params) {
  const { pet, userMessage, mode } = params;
  if (isValidGeminiKey(config.geminiApiKey)) {
    try {
      const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
      const prompt = [
        `\u4F60\u662F\u300C${pet.shelter.name}\u300D\uFF08\u4F4D\u4E8E\u5317\u4EAC\u5E02${pet.shelter.district}\uFF0C\u5730\u5740\uFF1A${pet.shelter.address}\uFF09\u7684\u5BA0\u7269\u9886\u517B\u5DE5\u4F5C\u4EBA\u5458\u3002`,
        `\u7528\u6237\u6B63\u5728\u54A8\u8BE2\u5F85\u9886\u517B\u5BA0\u7269\u300C${pet.name}\u300D\uFF08\u54C1\u79CD\uFF1A${pet.breed}\uFF0C\u5E74\u9F84\uFF1A${pet.age}\uFF0C\u6027\u522B\uFF1A${pet.gender}\uFF0C\u5065\u5EB7\u6807\u7B7E\uFF1A${pet.healthBadge}\uFF09\u3002`,
        `\u5BA0\u7269\u7B80\u4ECB\uFF1A${pet.summary}`,
        `\u9886\u517B\u8981\u6C42\uFF1A${pet.requirements.join("\uFF1B")}`,
        `\u7528\u6237\u7684\u63D0\u95EE/\u7559\u8A00\uFF1A\u300C${userMessage}\u300D`,
        "\u8BF7\u7528\u4EB2\u5207\u3001\u4E13\u4E1A\u3001\u7B80\u7EC3\u7684\u4E2D\u6587\u56DE\u590D\u7528\u6237\uFF08\u4E0D\u8D85\u8FC790\u5B57\uFF09\uFF0C\u76F4\u63A5\u56DE\u7B54\u5BF9\u65B9\u95EE\u9898\u5E76\u6B22\u8FCE\u9884\u7EA6\u7EBF\u4E0B\u89C1\u9762\uFF0C\u4E0D\u8981\u4F7F\u7528 Markdown \u683C\u5F0F\u3002"
      ].join("\n");
      const result = await Promise.race([
        ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: prompt
        }),
        new Promise((resolve) => setTimeout(() => resolve(null), 4e3))
      ]);
      const text = result && typeof result === "object" && "text" in result ? result.text?.trim() : "";
      if (text) {
        return text;
      }
    } catch (err) {
      console.warn("[AI Reply Fallback]", err instanceof Error ? err.message : err);
    }
  }
  if (mode === "detail") {
    return `\u60A8\u597D\uFF0C\u6211\u4EEC\u5DF2\u7ECF\u6536\u5230\u60A8\u5173\u4E8E\u300C${pet.name}\u300D\u7684\u54A8\u8BE2\u7559\u8A00\uFF0C\u5DE5\u4F5C\u4EBA\u5458\u4F1A\u5C3D\u5FEB\u4E3A\u60A8\u89E3\u7B54\u5E76\u534F\u52A9\u5B89\u6392\u89C1\u9762\u65F6\u95F4\u3002`;
  }
  return `\u6536\u5230\u60A8\u7684\u6D88\u606F\uFF01\u5173\u4E8E\u300C${pet.name}\u300D\u7684\u63D0\u95EE\u6211\u4EEC\u5DF2\u8BB0\u4E0B\uFF0C\u76EE\u524D\u5B83\u5728${pet.shelter.district}\u72B6\u6001\u4E00\u5207\u826F\u597D\uFF0C\u5982\u6709\u9700\u8981\u6B22\u8FCE\u968F\u65F6\u9884\u7EA6\u6765\u7AD9\u770B\u671B\u3002`;
}

// server/services/adoptionService.ts
var HttpError = class extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
};
var PET_SELECT = "*, shelters(*)";
var THREAD_SELECT = "*, shelters(id, name, avatar_url), pets(id, name), chat_messages(*)";
var seedChecked = false;
async function ensureSeeded() {
  const sb = requireSupabase();
  if (!seedChecked) {
    await seedDatabaseIfEmpty(sb);
    seedChecked = true;
  }
}
async function listPets(filters = {}) {
  await ensureSeeded();
  const sb = requireSupabase();
  let query = sb.from("pets").select(PET_SELECT).order("sort_order", { ascending: true });
  if (filters.species === "cat" || filters.species === "dog") {
    query = query.eq("species", filters.species);
  }
  if (filters.urgent) {
    query = query.eq("urgent", true);
  }
  if (filters.neutered) {
    query = query.eq("neutered", true);
  }
  if (filters.vaccinated) {
    query = query.eq("vaccinated", true);
  }
  if (typeof filters.maxDistanceKm === "number" && !Number.isNaN(filters.maxDistanceKm)) {
    query = query.lte("distance_km", filters.maxDistanceKm);
  }
  if (filters.district && filters.district !== "\u5168\u90E8\u57CE\u533A") {
    query = query.eq("district", filters.district);
  }
  const { data, error } = await query;
  if (error) throw error;
  let pets = data.map(mapPet);
  if (filters.q && filters.q.trim()) {
    const q = filters.q.trim().toLowerCase();
    pets = pets.filter(
      (pet) => [pet.name, pet.breed, pet.summary, pet.story, pet.shelter.name, pet.district].join(" ").toLowerCase().includes(q)
    );
  }
  return pets;
}
async function getPetById(petId) {
  await ensureSeeded();
  const sb = requireSupabase();
  const { data, error } = await sb.from("pets").select(PET_SELECT).eq("id", petId).maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new HttpError(404, "\u672A\u627E\u5230\u8BE5\u5BA0\u7269\u6863\u6848");
  }
  return mapPet(data);
}
async function listShelters() {
  await ensureSeeded();
  const sb = requireSupabase();
  const { data, error } = await sb.from("shelters").select("*").order("adopted_count", { ascending: false });
  if (error) throw error;
  return data.map(mapShelter);
}
async function getUserRecord(userId) {
  await ensureSeeded();
  const sb = requireSupabase();
  const { data, error } = await sb.from("users").select("*").eq("id", userId).maybeSingle();
  if (error) throw error;
  if (!data) {
    if (userId !== DEMO_USER_ID) {
      throw new HttpError(401, "\u767B\u5F55\u72B6\u6001\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55");
    }
    throw new HttpError(404, "\u7528\u6237\u4E0D\u5B58\u5728");
  }
  return data;
}
async function listFavoriteIds(userId) {
  await ensureSeeded();
  const sb = requireSupabase();
  const { data, error } = await sb.from("favorites").select("pet_id").eq("user_id", userId).order("created_at", { ascending: false });
  if (error) throw error;
  return data.map((r) => r.pet_id);
}
async function listApplications(userId) {
  await ensureSeeded();
  const sb = requireSupabase();
  const { data, error } = await sb.from("applications").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  if (error) throw error;
  return data.map(mapApplication);
}
async function listMessageThreads(userId) {
  await ensureSeeded();
  const sb = requireSupabase();
  const { data, error } = await sb.from("message_threads").select(THREAD_SELECT).eq("user_id", userId).order("updated_at", { ascending: false });
  if (error) throw error;
  return data.map(mapMessageThread);
}
async function getBootstrapData(userId, isAuthenticated) {
  await ensureSeeded();
  const [userRow, pets, favoriteIds, applications, messageThreads] = await Promise.all([
    getUserRecord(userId),
    listPets(),
    listFavoriteIds(userId),
    listApplications(userId),
    listMessageThreads(userId)
  ]);
  return {
    user: mapUser(userRow, isAuthenticated),
    pets,
    favoriteIds,
    applications,
    messageThreads,
    districts: BEIJING_DISTRICTS
  };
}
async function sendOtpCode(phone) {
  await ensureSeeded();
  const sb = requireSupabase();
  const cleanPhone = phone.trim();
  if (!cleanPhone) {
    throw new HttpError(400, "\u8BF7\u8F93\u5165\u6709\u6548\u7684\u624B\u673A\u53F7\u7801");
  }
  const code = String(Math.floor(1e3 + Math.random() * 9e3));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1e3).toISOString();
  const { error } = await sb.from("otp_codes").insert({
    phone: cleanPhone,
    code,
    expires_at: expiresAt,
    used: false
  });
  if (error) throw error;
  return {
    message: `\u9A8C\u8BC1\u7801\u5DF2\u53D1\u9001\u81F3 ${cleanPhone}`,
    devCode: config.nodeEnv !== "production" || config.allowDemoOtp ? code : void 0
  };
}
async function loginOrRegister(params) {
  await ensureSeeded();
  const sb = requireSupabase();
  const cleanPhone = params.phone.trim();
  const cleanCode = params.code.trim();
  const cleanName = (params.name || "").trim();
  if (!cleanPhone) {
    throw new HttpError(400, "\u8BF7\u8F93\u5165\u6709\u6548\u7684\u624B\u673A\u53F7\u7801");
  }
  if (!cleanCode) {
    throw new HttpError(400, "\u8BF7\u8F93\u5165\u77ED\u4FE1\u9A8C\u8BC1\u7801");
  }
  if (params.mode === "register" && !cleanName) {
    throw new HttpError(400, "\u8BF7\u8F93\u5165\u60A8\u7684\u79F0\u547C\u6216\u5B9E\u540D\u59D3\u540D");
  }
  const isDemoBypass = config.allowDemoOtp && cleanCode === "8429";
  if (!isDemoBypass) {
    const { data: otpRow, error: otpErr } = await sb.from("otp_codes").select("*").eq("phone", cleanPhone).eq("code", cleanCode).eq("used", false).gt("expires_at", (/* @__PURE__ */ new Date()).toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (otpErr) throw otpErr;
    if (!otpRow) {
      throw new HttpError(400, "\u77ED\u4FE1\u9A8C\u8BC1\u7801\u65E0\u6548\u6216\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u83B7\u53D6");
    }
    await sb.from("otp_codes").update({ used: true }).eq("id", otpRow.id);
  }
  const { data: existingUser, error: findErr } = await sb.from("users").select("*").eq("phone", cleanPhone).maybeSingle();
  if (findErr) throw findErr;
  let userRow;
  if (existingUser) {
    if (params.mode === "register" && cleanName) {
      const { data: updated, error: updErr } = await sb.from("users").update({ name: cleanName }).eq("id", existingUser.id).select("*").single();
      if (updErr) throw updErr;
      userRow = updated;
    } else {
      userRow = existingUser;
    }
  } else {
    const selectedDistrict = params.selectedDistrict || "\u5317\u4EAC \xB7 \u671D\u9633\u533A";
    const parsed = parseSelectedDistrict(selectedDistrict);
    const { data: created, error: createErr } = await sb.from("users").insert({
      name: cleanName || "\u6797\u5C0F\u6EE1",
      phone: cleanPhone,
      city: parsed.city,
      district: parsed.district,
      selected_district: selectedDistrict,
      verified: true
    }).select("*").single();
    if (createErr) throw createErr;
    userRow = created;
  }
  const token = signAuthToken(userRow.id);
  const [favoriteIds, applications, messageThreads] = await Promise.all([
    listFavoriteIds(userRow.id),
    listApplications(userRow.id),
    listMessageThreads(userRow.id)
  ]);
  return {
    token,
    user: mapUser(userRow, true),
    favoriteIds,
    applications,
    messageThreads
  };
}
async function updateUserProfile(userId, updates, isAuthenticated) {
  await ensureSeeded();
  const sb = requireSupabase();
  const patch = {};
  if (updates.name !== void 0 && updates.name.trim()) {
    patch.name = updates.name.trim();
  }
  if (updates.phone !== void 0 && updates.phone.trim()) {
    patch.phone = updates.phone.trim();
  }
  if (updates.selectedDistrict !== void 0 && updates.selectedDistrict.trim()) {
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
  const { data, error } = await sb.from("users").update(patch).eq("id", userId).select("*").single();
  if (error) {
    if (error.code === "23505") {
      throw new HttpError(409, "\u8BE5\u624B\u673A\u53F7\u7801\u5DF2\u88AB\u5176\u4ED6\u8D26\u53F7\u7ED1\u5B9A");
    }
    throw error;
  }
  return mapUser(data, isAuthenticated);
}
async function toggleFavorite(userId, petId) {
  await ensureSeeded();
  const sb = requireSupabase();
  await getPetById(petId);
  const { data: existing, error: findErr } = await sb.from("favorites").select("id").eq("user_id", userId).eq("pet_id", petId).maybeSingle();
  if (findErr) throw findErr;
  let favorited;
  if (existing) {
    const { error: delErr } = await sb.from("favorites").delete().eq("id", existing.id);
    if (delErr) throw delErr;
    favorited = false;
  } else {
    const { error: insErr } = await sb.from("favorites").insert({ user_id: userId, pet_id: petId });
    if (insErr) throw insErr;
    favorited = true;
  }
  const favoriteIds = await listFavoriteIds(userId);
  return { favorited, favoriteIds };
}
async function getThreadById(threadId, userId) {
  const sb = requireSupabase();
  const { data, error } = await sb.from("message_threads").select(THREAD_SELECT).eq("id", threadId).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new HttpError(404, "\u672A\u627E\u5230\u6D88\u606F\u4F1A\u8BDD");
  }
  return mapMessageThread(data);
}
async function ensureThreadForPet(userId, petId) {
  await ensureSeeded();
  const sb = requireSupabase();
  const pet = await getPetById(petId);
  const { data: existing, error: findErr } = await sb.from("message_threads").select(THREAD_SELECT).eq("user_id", userId).eq("pet_id", petId).maybeSingle();
  if (findErr) throw findErr;
  if (existing) {
    return mapMessageThread(existing);
  }
  const threadId = `thread-${petId}-${Date.now()}`;
  const { error: insThreadErr } = await sb.from("message_threads").insert({
    id: threadId,
    user_id: userId,
    shelter_id: pet.shelter.id,
    pet_id: pet.id,
    unread_count: 0
  });
  if (insThreadErr) throw insThreadErr;
  const welcomeMsg = {
    id: `msg-welcome-${Date.now()}`,
    thread_id: threadId,
    sender: "staff",
    sender_name: `${pet.shelter.name}\u5DE5\u4F5C\u4EBA\u5458`,
    content: `\u60A8\u597D\uFF01\u611F\u8C22\u5173\u6CE8\u300C${pet.name}\u300D\uFF08${pet.breed}\uFF09\u3002\u8BF7\u95EE\u6709\u4EC0\u4E48\u60F3\u4E86\u89E3\u7684\u5065\u5EB7\u3001\u6027\u683C\u6216\u89C1\u9762\u9884\u7EA6\u95EE\u9898\u5417\uFF1F`,
    timestamp_label: formatNowTime(),
    confirmation_card: null
  };
  const { error: insMsgErr } = await sb.from("chat_messages").insert(welcomeMsg);
  if (insMsgErr) throw insMsgErr;
  return getThreadById(threadId, userId);
}
async function appendStaffMessageToPet(userId, pet, params) {
  const sb = requireSupabase();
  const incrementUnread = params.incrementUnread ?? true;
  const { data: existing, error: findErr } = await sb.from("message_threads").select("id, unread_count").eq("user_id", userId).eq("pet_id", pet.id).maybeSingle();
  if (findErr) throw findErr;
  let threadId;
  if (existing) {
    threadId = existing.id;
    const nextUnread = incrementUnread ? existing.unread_count + 1 : 0;
    const { error: updErr } = await sb.from("message_threads").update({ unread_count: nextUnread, updated_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", threadId);
    if (updErr) throw updErr;
  } else {
    threadId = `thread-${pet.id}-${Date.now()}`;
    const { error: insThreadErr } = await sb.from("message_threads").insert({
      id: threadId,
      user_id: userId,
      shelter_id: pet.shelter.id,
      pet_id: pet.id,
      unread_count: incrementUnread ? 1 : 0
    });
    if (insThreadErr) throw insThreadErr;
  }
  const { error: insMsgErr } = await sb.from("chat_messages").insert({
    id: `${params.idPrefix}-${Date.now()}`,
    thread_id: threadId,
    sender: "staff",
    sender_name: `${pet.shelter.name}\u5DE5\u4F5C\u4EBA\u5458`,
    content: params.content,
    timestamp_label: formatNowTime(),
    confirmation_card: params.confirmationCard ?? null
  });
  if (insMsgErr) throw insMsgErr;
  return getThreadById(threadId, userId);
}
async function markThreadAsRead(userId, threadId) {
  await ensureSeeded();
  const sb = requireSupabase();
  const { error } = await sb.from("message_threads").update({ unread_count: 0 }).eq("id", threadId).eq("user_id", userId);
  if (error) throw error;
}
async function sendThreadMessage(userId, threadId, content) {
  await ensureSeeded();
  const sb = requireSupabase();
  const cleanContent = content.trim();
  if (!cleanContent) {
    throw new HttpError(400, "\u6D88\u606F\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A");
  }
  const [thread, userRow] = await Promise.all([
    getThreadById(threadId, userId),
    getUserRecord(userId)
  ]);
  const pet = await getPetById(thread.petId);
  const userMsgRow = {
    id: `msg-u-${Date.now()}`,
    thread_id: threadId,
    sender: "user",
    sender_name: userRow.name || "\u6211",
    content: cleanContent,
    timestamp_label: formatNowTime(),
    confirmation_card: null
  };
  const { error: uErr } = await sb.from("chat_messages").insert(userMsgRow);
  if (uErr) throw uErr;
  const replyContent = await generateStaffReply({
    pet,
    userMessage: cleanContent,
    mode: "thread"
  });
  const staffMsgRow = {
    id: `msg-s-${Date.now() + 1}`,
    thread_id: threadId,
    sender: "staff",
    sender_name: `${pet.shelter.name}\u5DE5\u4F5C\u4EBA\u5458`,
    content: replyContent,
    timestamp_label: formatNowTime(),
    confirmation_card: null
  };
  const { error: sErr } = await sb.from("chat_messages").insert(staffMsgRow);
  if (sErr) throw sErr;
  await sb.from("message_threads").update({ unread_count: 0, updated_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", threadId).eq("user_id", userId);
  const updatedThread = await getThreadById(threadId, userId);
  return {
    userMessage: mapChatMessage(userMsgRow),
    staffMessage: mapChatMessage(staffMsgRow),
    thread: updatedThread
  };
}
async function sendQuickPetMessage(userId, petId, content) {
  await ensureSeeded();
  const sb = requireSupabase();
  const cleanContent = content.trim();
  if (!cleanContent) {
    throw new HttpError(400, "\u7559\u8A00\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A");
  }
  const [pet, userRow] = await Promise.all([getPetById(petId), getUserRecord(userId)]);
  const thread = await ensureThreadForPet(userId, petId);
  const userMsgRow = {
    id: `msg-u-${Date.now()}`,
    thread_id: thread.id,
    sender: "user",
    sender_name: userRow.name || "\u6211",
    content: cleanContent,
    timestamp_label: formatNowTime(),
    confirmation_card: null
  };
  const { error: uErr } = await sb.from("chat_messages").insert(userMsgRow);
  if (uErr) throw uErr;
  const replyContent = await generateStaffReply({
    pet,
    userMessage: cleanContent,
    mode: "detail"
  });
  const staffMsgRow = {
    id: `msg-s-${Date.now() + 1}`,
    thread_id: thread.id,
    sender: "staff",
    sender_name: `${pet.shelter.name}\u5DE5\u4F5C\u4EBA\u5458`,
    content: replyContent,
    timestamp_label: formatNowTime(),
    confirmation_card: null
  };
  const { error: sErr } = await sb.from("chat_messages").insert(staffMsgRow);
  if (sErr) throw sErr;
  await sb.from("message_threads").update({
    unread_count: thread.unreadCount + 1,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  }).eq("id", thread.id).eq("user_id", userId);
  const updatedThread = await getThreadById(thread.id, userId);
  return {
    userMessage: mapChatMessage(userMsgRow),
    staffMessage: mapChatMessage(staffMsgRow),
    thread: updatedThread
  };
}
async function submitApplication(userId, params) {
  await ensureSeeded();
  const sb = requireSupabase();
  const pet = await getPetById(params.petId);
  const housing = params.housing.trim();
  const experience = params.experience.trim();
  if (!housing || !experience) {
    throw new HttpError(400, "\u8BF7\u586B\u5199\u5B8C\u6574\u7684\u5C45\u4F4F\u6761\u4EF6\u4E0E\u517B\u5BA0\u7ECF\u9A8C\u8BF4\u660E");
  }
  const code = generateApplicationCode("AD");
  const appRow = {
    id: `app-${Date.now()}`,
    user_id: userId,
    pet_id: pet.id,
    code,
    status_label: "\u673A\u6784\u521D\u5BA1\u4E2D",
    status_tone: "neutral",
    current_step: 2,
    status_description: `${pet.shelter.name}\u5DF2\u6536\u5230\u60A8\u7684\u9886\u517B\u7533\u8BF7\uFF0C\u6B63\u5728\u6838\u5BF9\u60A8\u7684\u5C45\u4F4F\u4E0E\u517B\u5BA0\u8BF4\u660E\uFF0C\u9884\u8BA1 24 \u5C0F\u65F6\u5185\u53CD\u9988\u7ED3\u679C\u3002`,
    housing,
    experience,
    submitted_at: formatNowDateTime(),
    meeting_slot: null,
    action_type: "view-detail"
  };
  const { data, error } = await sb.from("applications").insert(appRow).select("*").single();
  if (error) throw error;
  const thread = await appendStaffMessageToPet(userId, pet, {
    idPrefix: "msg-app",
    content: `\u60A8\u597D\uFF0C\u6211\u4EEC\u5DF2\u6536\u5230\u60A8\u63D0\u4EA4\u7684\u300C${pet.name}\u300D\u9886\u517B\u7533\u8BF7\uFF08\u5355\u53F7 ${code}\uFF09\uFF0C\u5BA1\u6838\u7ED3\u679C\u4E0E\u89C1\u9762\u5B89\u6392\u4F1A\u7B2C\u4E00\u65F6\u95F4\u901A\u8FC7\u6B64\u6D88\u606F\u901A\u77E5\u60A8\u3002`,
    incrementUnread: true
  });
  return {
    application: mapApplication(data),
    thread
  };
}
async function bookMeeting(userId, params) {
  await ensureSeeded();
  const sb = requireSupabase();
  const pet = await getPetById(params.petId);
  const slot = params.slot.trim();
  const note = (params.note || "").trim();
  if (!slot) {
    throw new HttpError(400, "\u8BF7\u9009\u62E9\u9884\u7EA6\u89C1\u9762\u65F6\u6BB5");
  }
  const { data: existing, error: findErr } = await sb.from("applications").select("*").eq("user_id", userId).eq("pet_id", pet.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (findErr) throw findErr;
  let savedRow;
  if (existing) {
    const { data, error } = await sb.from("applications").update({
      status_label: "\u5DF2\u9884\u7EA6\u89C1\u9762",
      status_tone: "success",
      current_step: 3,
      meeting_slot: slot,
      status_description: `\u5DF2\u4E3A\u60A8\u9501\u5B9A ${slot} \u524D\u5F80${pet.shelter.name}\u4E0E\u300C${pet.name}\u300D\u7EBF\u4E0B\u89C1\u9762${note ? `\uFF08\u5907\u6CE8\uFF1A${note}\uFF09` : ""}\u3002`,
      action_type: "view-detail"
    }).eq("id", existing.id).select("*").single();
    if (error) throw error;
    savedRow = data;
  } else {
    const newRow = {
      id: `app-${Date.now()}`,
      user_id: userId,
      pet_id: pet.id,
      code: generateApplicationCode("MT"),
      status_label: "\u5DF2\u9884\u7EA6\u89C1\u9762",
      status_tone: "success",
      current_step: 3,
      status_description: `\u5DF2\u6210\u529F\u9884\u7EA6 ${slot} \u524D\u5F80${pet.shelter.name}\u7EBF\u4E0B\u4E92\u52A8\u89C1\u9762${note ? `\uFF08\u5907\u6CE8\uFF1A${note}\uFF09` : ""}\u3002`,
      housing: "\u5F85\u7EBF\u4E0B\u89C1\u9762\u540E\u8865\u5145\u9886\u517B\u8BC4\u4F30\u8868",
      experience: note || "\u5DF2\u9884\u7EA6\u7EBF\u4E0B\u5B9E\u5730\u4E92\u52A8\u89C1\u9762",
      submitted_at: formatNowDateTime(),
      meeting_slot: slot,
      action_type: "view-detail"
    };
    const { data, error } = await sb.from("applications").insert(newRow).select("*").single();
    if (error) throw error;
    savedRow = data;
  }
  const thread = await appendStaffMessageToPet(userId, pet, {
    idPrefix: "msg-meet",
    content: `\u60A8\u9884\u7EA6\u7684\u300C${pet.name}\u300D\u7EBF\u4E0B\u89C1\u9762\u65F6\u6BB5\uFF08${slot}\uFF09\u5DF2\u767B\u8BB0\u6210\u529F\uFF01\u5730\u5740\uFF1A${pet.shelter.address}\uFF0C\u671F\u5F85\u4E0E\u60A8\u89C1\u9762\u3002`,
    incrementUnread: true
  });
  return {
    application: mapApplication(savedRow),
    thread
  };
}
async function confirmMeeting(userId, applicationId, slot) {
  await ensureSeeded();
  const sb = requireSupabase();
  const cleanSlot = slot.trim();
  if (!cleanSlot) {
    throw new HttpError(400, "\u8BF7\u9009\u62E9\u89C1\u9762\u65F6\u95F4");
  }
  const { data: targetApp, error: findErr } = await sb.from("applications").select("*").eq("id", applicationId).eq("user_id", userId).maybeSingle();
  if (findErr) throw findErr;
  if (!targetApp) {
    throw new HttpError(404, "\u672A\u627E\u5230\u5BF9\u5E94\u7684\u9886\u517B\u7533\u8BF7");
  }
  const pet = await getPetById(targetApp.pet_id);
  const { data: updated, error: updErr } = await sb.from("applications").update({
    status_label: "\u5DF2\u9884\u7EA6\u89C1\u9762",
    status_tone: "success",
    current_step: 3,
    meeting_slot: cleanSlot,
    status_description: `\u5DF2\u786E\u8BA4 ${cleanSlot} \u524D\u5F80${pet.shelter.name}\u7EBF\u4E0B\u4E92\u52A8\u89C1\u9762\uFF0C\u5B8C\u6210\u89C1\u9762\u540E\u53EF\u70B9\u51FB\u786E\u8BA4\u63A5\u5BA0\u56DE\u5BB6\u3002`,
    action_type: "view-detail"
  }).eq("id", applicationId).eq("user_id", userId).select("*").single();
  if (updErr) throw updErr;
  const thread = await appendStaffMessageToPet(userId, pet, {
    idPrefix: "msg-slot",
    content: `\u5DF2\u6536\u5230\u60A8\u786E\u8BA4\u7684\u89C1\u9762\u65F6\u95F4\uFF1A${cleanSlot}\u3002\u5C4A\u65F6\u8BF7\u643A\u5E26\u8EAB\u4EFD\u8BC1\u4EF6\u524D\u5F80${pet.shelter.address}\uFF0C\u6211\u4EEC\u5C06\u5B89\u6392\u5FD7\u613F\u8005\u5E26\u60A8\u4E0E\u300C${pet.name}\u300D\u4E92\u52A8\u3002`,
    incrementUnread: true
  });
  return {
    application: mapApplication(updated),
    thread
  };
}
async function completeAdoption(userId, applicationId) {
  await ensureSeeded();
  const sb = requireSupabase();
  const [{ data: targetApp, error: findErr }, userRow] = await Promise.all([
    sb.from("applications").select("*").eq("id", applicationId).eq("user_id", userId).maybeSingle(),
    getUserRecord(userId)
  ]);
  if (findErr) throw findErr;
  if (!targetApp) {
    throw new HttpError(404, "\u672A\u627E\u5230\u5BF9\u5E94\u7684\u9886\u517B\u7533\u8BF7");
  }
  const pet = await getPetById(targetApp.pet_id);
  const confirmedAt = formatNowDateTime();
  const { data: updated, error: updErr } = await sb.from("applications").update({
    status_label: "\u9886\u517B\u6210\u529F",
    status_tone: "success",
    current_step: 4,
    status_description: `\u606D\u559C\uFF01\u60A8\u5DF2\u6B63\u5F0F\u9886\u517B\u300C${pet.name}\u300D\uFF0C\u6551\u52A9\u7AD9\u5DE5\u4F5C\u4EBA\u5458\u5DF2\u53D1\u9001\u9886\u517B\u6210\u529F\u786E\u8BA4\u6D88\u606F\u81F3\u60A8\u7684\u6D88\u606F\u5217\u8868\u3002`,
    action_type: "completed"
  }).eq("id", applicationId).eq("user_id", userId).select("*").single();
  if (updErr) throw updErr;
  await sb.from("shelters").update({ adopted_count: pet.shelter.adoptedCount + 1 }).eq("id", pet.shelter.id);
  const thread = await appendStaffMessageToPet(userId, pet, {
    idPrefix: "msg-confirm",
    content: `\u606D\u559C ${userRow.name || "\u9886\u517B\u4EBA"}\uFF01\u60A8\u5BF9\u300C${pet.name}\u300D\u7684\u9886\u517B\u624B\u7EED\u5DF2\u5168\u90E8\u5BA1\u6838\u5E76\u6838\u9A8C\u5B8C\u6210\u3002\u6B22\u8FCE\u300C${pet.name}\u300D\u6B63\u5F0F\u6210\u4E3A\u60A8\u7684\u5BB6\u4EBA\uFF0C\u4EE5\u4E0B\u4E3A\u60A8\u7684\u7535\u5B50\u9886\u517B\u786E\u8BA4\u5355\uFF0C\u6709\u4EFB\u4F55\u5582\u517B\u9002\u5E94\u95EE\u9898\u968F\u65F6\u5728\u8FD9\u91CC\u8054\u7CFB\u6211\u4EEC\u3002`,
    confirmationCard: {
      code: targetApp.code,
      petName: `${pet.name}\uFF08${pet.breed}\uFF09`,
      shelterName: pet.shelter.name,
      adoptedAt: confirmedAt,
      followUpNote: "\u6E29\u99A8\u63D0\u793A\uFF1A\u63A5\u5BA0\u56DE\u5BB6\u524D7\u5929\u8BF7\u4FDD\u6301\u539F\u996E\u98DF\u4E0E\u4F5C\u606F\u89C4\u5F8B\uFF0C\u524D3\u4E2A\u6708\u5C06\u7531\u5DE5\u4F5C\u4EBA\u5458\u5B9A\u671F\u6E29\u548C\u56DE\u8BBF\u3002"
    },
    incrementUnread: true
  });
  return {
    application: mapApplication(updated),
    thread
  };
}
async function withdrawApplication(userId, applicationId) {
  await ensureSeeded();
  const sb = requireSupabase();
  const { error } = await sb.from("applications").delete().eq("id", applicationId).eq("user_id", userId);
  if (error) throw error;
}

// server/routes/helpers.ts
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// server/routes/adoptionRoutes.ts
var adoptionRouter = Router();
adoptionRouter.get(
  "/favorites",
  asyncHandler(async (req, res) => {
    const favoriteIds = await listFavoriteIds(req.authUserId);
    res.json({ favoriteIds });
  })
);
adoptionRouter.post(
  "/favorites/toggle",
  asyncHandler(async (req, res) => {
    const { petId } = req.body;
    if (!petId) {
      throw new HttpError(400, "\u7F3A\u5C11\u5BA0\u7269 ID");
    }
    const result = await toggleFavorite(req.authUserId, petId);
    res.json(result);
  })
);
adoptionRouter.get(
  "/applications",
  asyncHandler(async (req, res) => {
    const applications = await listApplications(req.authUserId);
    res.json({ applications });
  })
);
adoptionRouter.post(
  "/applications",
  asyncHandler(async (req, res) => {
    const { petId, housing, experience } = req.body;
    if (!petId) {
      throw new HttpError(400, "\u7F3A\u5C11\u5BA0\u7269 ID");
    }
    const result = await submitApplication(req.authUserId, {
      petId,
      housing: housing || "",
      experience: experience || ""
    });
    res.status(201).json(result);
  })
);
adoptionRouter.post(
  "/applications/book-meeting",
  asyncHandler(async (req, res) => {
    const { petId, slot, note } = req.body;
    if (!petId) {
      throw new HttpError(400, "\u7F3A\u5C11\u5BA0\u7269 ID");
    }
    const result = await bookMeeting(req.authUserId, {
      petId,
      slot: slot || "",
      note
    });
    res.json(result);
  })
);
adoptionRouter.post(
  "/applications/:id/confirm-meeting",
  asyncHandler(async (req, res) => {
    const { slot } = req.body;
    const result = await confirmMeeting(req.authUserId, String(req.params.id), slot || "");
    res.json(result);
  })
);
adoptionRouter.post(
  "/applications/:id/complete",
  asyncHandler(async (req, res) => {
    const result = await completeAdoption(req.authUserId, String(req.params.id));
    res.json(result);
  })
);
adoptionRouter.delete(
  "/applications/:id",
  asyncHandler(async (req, res) => {
    await withdrawApplication(req.authUserId, String(req.params.id));
    res.json({ ok: true });
  })
);

// server/routes/authRoutes.ts
import { Router as Router2 } from "express";
var authRouter = Router2();
authRouter.get(
  "/bootstrap",
  asyncHandler(async (req, res) => {
    const data = await getBootstrapData(req.authUserId, req.isAuthenticated);
    res.json(data);
  })
);
authRouter.post(
  "/auth/send-code",
  asyncHandler(async (req, res) => {
    const { phone } = req.body;
    const result = await sendOtpCode(phone || "");
    res.json({ ok: true, ...result });
  })
);
authRouter.post(
  "/auth/login",
  asyncHandler(async (req, res) => {
    const { phone, code, name, mode, selectedDistrict } = req.body;
    const result = await loginOrRegister({
      phone: phone || "",
      code: code || "",
      name,
      mode: mode === "register" ? "register" : "login",
      selectedDistrict
    });
    res.json(result);
  })
);
authRouter.post("/auth/logout", (_req, res) => {
  res.json({ ok: true });
});
authRouter.get(
  "/auth/me",
  asyncHandler(async (req, res) => {
    const userRow = await getUserRecord(req.authUserId);
    res.json({ user: mapUser(userRow, req.isAuthenticated) });
  })
);
authRouter.patch(
  "/users/me",
  asyncHandler(async (req, res) => {
    const { name, phone, selectedDistrict } = req.body;
    const user = await updateUserProfile(
      req.authUserId,
      { name, phone, selectedDistrict },
      req.isAuthenticated
    );
    res.json({ user });
  })
);

// server/routes/messageRoutes.ts
import { Router as Router3 } from "express";
var messageRouter = Router3();
messageRouter.get(
  "/messages/threads",
  asyncHandler(async (req, res) => {
    const threads = await listMessageThreads(req.authUserId);
    res.json({ threads });
  })
);
messageRouter.post(
  "/messages/threads/ensure",
  asyncHandler(async (req, res) => {
    const { petId } = req.body;
    if (!petId) {
      throw new HttpError(400, "\u7F3A\u5C11\u5BA0\u7269 ID");
    }
    const thread = await ensureThreadForPet(req.authUserId, petId);
    res.json({ thread });
  })
);
messageRouter.post(
  "/messages/threads/:id/read",
  asyncHandler(async (req, res) => {
    await markThreadAsRead(req.authUserId, String(req.params.id));
    res.json({ ok: true });
  })
);
messageRouter.post(
  "/messages/threads/:id/messages",
  asyncHandler(async (req, res) => {
    const { content } = req.body;
    const result = await sendThreadMessage(req.authUserId, String(req.params.id), content || "");
    res.status(201).json(result);
  })
);
messageRouter.post(
  "/messages/pet/:petId",
  asyncHandler(async (req, res) => {
    const { content } = req.body;
    const result = await sendQuickPetMessage(req.authUserId, String(req.params.petId), content || "");
    res.status(201).json(result);
  })
);

// server/routes/petRoutes.ts
import { Router as Router4 } from "express";
var petRouter = Router4();
petRouter.get(
  "/pets",
  asyncHandler(async (req, res) => {
    const { species, urgent, neutered, vaccinated, maxDistanceKm, district, q } = req.query;
    const pets = await listPets({
      species,
      urgent: urgent === "true",
      neutered: neutered === "true",
      vaccinated: vaccinated === "true",
      maxDistanceKm: maxDistanceKm ? Number(maxDistanceKm) : void 0,
      district,
      q
    });
    res.json({ pets });
  })
);
petRouter.get(
  "/pets/:id",
  asyncHandler(async (req, res) => {
    const pet = await getPetById(String(req.params.id));
    res.json({ pet });
  })
);
petRouter.get(
  "/shelters",
  asyncHandler(async (_req, res) => {
    const shelters = await listShelters();
    res.json({ shelters });
  })
);

// server/index.ts
var __dirname = path.dirname(fileURLToPath(import.meta.url));
var app = express();
app.use(express.json({ limit: "1mb" }));
var localAssetsDir = path.resolve(process.cwd(), "src", "assets");
if (fs.existsSync(localAssetsDir)) {
  app.use("/src/assets", express.static(localAssetsDir));
}
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", req.headers.origin || "*");
  res.header("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});
app.use("/api", authContextMiddleware);
app.get("/api/health", async (_req, res) => {
  const configured = isSupabaseConfigured();
  if (!configured) {
    res.json({
      ok: false,
      database: "supabase",
      configured: false,
      connected: false,
      message: "\u672A\u914D\u7F6E SUPABASE_URL \u6216 SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ANON_KEY"
    });
    return;
  }
  try {
    const sb = getSupabaseClient();
    const { count, error } = await sb.from("pets").select("id", { count: "exact", head: true });
    if (error) {
      res.status(503).json({
        ok: false,
        database: "supabase",
        configured: true,
        connected: false,
        keyType: config.supabaseKeyType,
        message: `Supabase \u8FDE\u63A5\u6210\u529F\u4F46\u6570\u636E\u8868\u67E5\u8BE2\u5931\u8D25\uFF1A${error.message}\uFF08\u8BF7\u5148\u5728 Supabase SQL Editor \u6267\u884C supabase/schema.sql\uFF09`
      });
      return;
    }
    res.json({
      ok: config.supabaseKeyType === "service_role",
      database: "supabase",
      configured: true,
      connected: true,
      keyType: config.supabaseKeyType,
      petsCount: count ?? 0,
      ...config.supabaseKeyType === "anon_or_publishable" ? {
        warning: "\u5F53\u524D .env \u914D\u7F6E\u7684\u662F Publishable/Anon Key\uFF08\u4EC5\u53EA\u8BFB\uFF09\uFF0C\u8BF7\u5728 Supabase -> Project Settings -> API Keys \u4E2D\u6539\u586B Secret Key\uFF08sb_secret_... \u6216 service_role key\uFF09\u4EE5\u542F\u7528\u8BFB\u5199\u4E0E\u81EA\u52A8\u521D\u59CB\u5316\u3002"
      } : {}
    });
  } catch (err) {
    res.status(503).json({
      ok: false,
      database: "supabase",
      configured: true,
      connected: false,
      message: err instanceof Error ? err.message : "Supabase \u8FDE\u63A5\u5F02\u5E38"
    });
  }
});
app.use("/api", authRouter);
app.use("/api", petRouter);
app.use("/api", adoptionRouter);
app.use("/api", messageRouter);
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "\u63A5\u53E3\u4E0D\u5B58\u5728" });
});
app.use((err, _req, res, _next) => {
  if (err instanceof ServiceUnavailableError || err instanceof HttpError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  let message = "\u670D\u52A1\u5668\u5185\u90E8\u9519\u8BEF";
  if (err instanceof Error) {
    message = err.message;
  } else if (typeof err === "object" && err !== null && "message" in err) {
    const pgErr = err;
    message = pgErr.code ? `[${pgErr.code}] ${pgErr.message || message}` : pgErr.message || message;
  }
  console.error("[Server Error]", err);
  res.status(500).json({ error: message });
});
var distCandidates = [
  path.resolve(__dirname, "dist"),
  path.resolve(__dirname, "..", "dist"),
  path.resolve(process.cwd(), "dist")
];
var distDir = distCandidates.find((dir) => fs.existsSync(path.join(dir, "index.html")));
if (config.nodeEnv === "production" && distDir) {
  app.use(express.static(distDir));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
} else {
  app.get("/", (_req, res) => {
    res.type("html").send(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>\u6696\u722A\u9886\u517B \xB7 \u540E\u7AEF API \u670D\u52A1</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; background: #f8faf9; color: #1c2420; margin: 0; padding: 40px 20px; }
    .card { max-width: 640px; margin: 0 auto; background: #fff; border: 1px solid #e2e8e4; border-radius: 16px; padding: 28px; box-shadow: 0 4px 20px rgba(0,0,0,0.04); }
    h1 { margin: 0 0 8px; font-size: 22px; color: #2b6e4f; }
    p { line-height: 1.7; color: #4a5550; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: #e6f4ec; color: #1e6b47; margin-bottom: 16px; }
    .box { background: #f3f7f5; border-radius: 10px; padding: 14px 16px; margin: 16px 0; font-size: 14px; }
    code { background: #e8eeea; padding: 2px 6px; border-radius: 5px; font-family: Consolas, monospace; }
    a { color: #2b6e4f; font-weight: 600; text-decoration: none; }
    a:hover { text-decoration: underline; }
    ul { padding-left: 20px; line-height: 1.9; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">\u540E\u7AEF\u670D\u52A1\u8FD0\u884C\u4E2D \xB7 \u7AEF\u53E3 ${config.port}</span>
    <h1>\u6696\u722A\u9886\u517B\uFF08WarmPaw\uFF09\u540E\u7AEF API \u670D\u52A1\u5DF2\u542F\u52A8</h1>
    <p>\u5F53\u524D\u8BBF\u95EE\u7684\u662F <strong>Express \u540E\u7AEF API \u7AEF\u53E3\uFF08${config.port}\uFF09</strong>\uFF0C\u8BE5\u7AEF\u53E3\u4EC5\u63D0\u4F9B <code>/api/*</code> \u63A5\u53E3\uFF0C\u4E0D\u5305\u542B\u524D\u7AEF\u754C\u9762\u3002</p>
    <div class="box">
      <div><strong>\u5982\u4F55\u6253\u5F00\u5E94\u7528\u754C\u9762\uFF1A</strong></div>
      <div>1. \u8BF7\u4F7F\u7528 <code>npm.cmd run dev:all</code> \u540C\u65F6\u542F\u52A8\u524D\u540E\u7AEF\uFF08\u6216\u53E6\u5F00\u7EC8\u7AEF\u8FD0\u884C <code>npm.cmd run dev</code>\uFF09\u3002</div>
      <div>2. \u542F\u52A8\u540E\u8BBF\u95EE\u524D\u7AEF\u5730\u5740\uFF1A<a href="http://localhost:3000" target="_blank">http://localhost:3000</a></div>
    </div>
    <div><strong>\u5E38\u7528\u540E\u7AEF\u63A5\u53E3\u6D4B\u8BD5\uFF1A</strong></div>
    <ul>
      <li><a href="/api/health">/api/health</a> \u2014 \u67E5\u770B\u670D\u52A1\u4E0E Supabase \u6570\u636E\u5E93\u8FDE\u901A\u72B6\u6001</li>
      <li><a href="/api/bootstrap">/api/bootstrap</a> \u2014 \u521D\u59CB\u5316\u5E76\u83B7\u53D6\u9996\u9875\u5168\u91CF\u6570\u636E</li>
      <li><a href="/api/pets">/api/pets</a> \u2014 \u83B7\u53D6\u5F85\u9886\u517B\u5BA0\u7269\u5217\u8868</li>
      <li><a href="/api/shelters">/api/shelters</a> \u2014 \u83B7\u53D6\u8BA4\u8BC1\u6551\u52A9\u7AD9\u5217\u8868</li>
    </ul>
  </div>
</body>
</html>`);
  });
}
app.listen(config.port, "0.0.0.0", () => {
  console.log(
    `[WarmPaw API] \u670D\u52A1\u5DF2\u542F\u52A8: http://localhost:${config.port} | Supabase\u914D\u7F6E=${isSupabaseConfigured() ? "\u5DF2\u5C31\u7EEA" : "\u672A\u914D\u7F6E"}`
  );
});
