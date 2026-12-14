-- 暖爪领养 (WarmPaw Adoption) 初始示例数据
-- 请在执行 schema.sql 后执行本脚本

-- 1. 默认示例用户（用于游客/演示体验与默认手机号登录）
insert into public.users (id, name, phone, city, district, selected_district, verified)
values (
  '00000000-0000-0000-0000-000000000001',
  '林小满',
  '138****6210',
  '北京',
  '朝阳区',
  '北京 · 朝阳区',
  true
)
on conflict (id) do update set
  name = excluded.name,
  phone = excluded.phone,
  city = excluded.city,
  district = excluded.district,
  selected_district = excluded.selected_district,
  verified = excluded.verified;

-- 2. 认证救助站
insert into public.shelters (id, name, avatar_url, district, adopted_count, verified, response_time, address, phone)
values
  (
    'shelter-sunshine',
    '阳光小院救助站',
    '/src/assets/images/shelter-avatar.jpg',
    '朝阳区',
    128,
    true,
    '平均 30 分钟内回复',
    '北京市朝阳区高碑店文化新大街 18 号院',
    '010-6579-XXXX'
  ),
  (
    'shelter-city-home',
    '城市流浪动物之家',
    '/src/assets/images/shelter-avatar.jpg',
    '海淀区',
    215,
    true,
    '平均 1 小时内回复',
    '北京市海淀区四季青杏石口路 32 号',
    '010-8843-XXXX'
  ),
  (
    'shelter-zhaomu',
    '朝暮宠物庇护所',
    '/src/assets/images/shelter-avatar.jpg',
    '顺义区',
    94,
    true,
    '当日内回复',
    '北京市顺义区后沙峪安富街 9 号',
    '010-8049-XXXX'
  ),
  (
    'shelter-warm-heart',
    '暖心动物保护协会',
    '/src/assets/images/shelter-avatar.jpg',
    '东城区',
    162,
    true,
    '平均 45 分钟内回复',
    '北京市东城区和平里东街 11 号',
    '010-6421-XXXX'
  )
on conflict (id) do update set
  name = excluded.name,
  avatar_url = excluded.avatar_url,
  district = excluded.district,
  adopted_count = excluded.adopted_count,
  verified = excluded.verified,
  response_time = excluded.response_time,
  address = excluded.address,
  phone = excluded.phone;

-- 3. 待领养宠物档案
insert into public.pets (
  id, shelter_id, name, species, breed, age, gender, short_gender, weight,
  distance, distance_km, image_url, gallery, urgent, urgent_label,
  health_badge, neutered, vaccinated, dewormed, summary, story,
  district, is_spotlight, health_attributes, requirements, sort_order
)
values
  (
    'niangao',
    'shelter-sunshine',
    '年糕',
    'cat',
    '橘白中华田园猫',
    '1岁半',
    '男生',
    '公',
    '4.2 kg',
    '1.2 km',
    1.2,
    '/src/assets/images/pet-niangao.jpg',
    '["/src/assets/images/pet-niangao.jpg","/src/assets/images/welcome-hero.jpg","/src/assets/images/pet-niangao.jpg"]'::jsonb,
    true,
    '亲人粘人 · 急寻新家',
    '已绝育',
    true,
    true,
    true,
    '已完成三联疫苗与绝育，性格温和不挑食，适合首次养猫家庭。',
    '年糕今年十月在朝阳区一处老旧小区被志愿者救助。它非常亲人，喜欢在人工作时安静趴在旁边打盹，会熟练使用豆腐猫砂，不挑食也不乱抓家具。希望能找到有封窗条件、科学喂养的北京本地家庭。',
    '朝阳区',
    true,
    '[{"icon":"verified","title":"三联疫苗","subtitle":"已接种齐全","verified":true},{"icon":"health_and_safety","title":"绝育手术","subtitle":"已完成恢复","verified":true},{"icon":"medical_services","title":"体内外驱虫","subtitle":"每月按时","verified":true}]'::jsonb,
    '["北京本地稳定住所，全屋阳台及窗户已封网","接受领养前线下见面及领养后前3个月照片回访"]'::jsonb,
    1
  ),
  (
    'doubao',
    'shelter-city-home',
    '豆包',
    'dog',
    '柯基串串',
    '1岁半',
    '男生',
    '公',
    '9.8 kg',
    '1.8 km',
    1.8,
    '/src/assets/images/pet-doubao.jpg',
    '["/src/assets/images/pet-doubao.jpg","/src/assets/images/welcome-hero.jpg","/src/assets/images/pet-doubao.jpg"]'::jsonb,
    false,
    null,
    '已绝育',
    true,
    true,
    true,
    '性格开朗听话，定点如厕习惯良好，适合都市陪伴型家庭。',
    '豆包性格温顺活泼，见到陌生人也会热情摇尾巴，已学会坐下、握手和牵引随行。每天早晚各散步半小时即可满足运动需求，对小朋友和其他小动物都很友好。',
    '海淀区',
    false,
    '[{"icon":"verified","title":"联苗狂犬","subtitle":"已接种齐全","verified":true},{"icon":"health_and_safety","title":"绝育手术","subtitle":"已完成恢复","verified":true},{"icon":"medical_services","title":"体内外驱虫","subtitle":"每月按时","verified":true}]'::jsonb,
    '["北京本地常住，能够保证每日早晚规律遛狗","出门必须佩戴牵引绳，办理合法养犬登记证"]'::jsonb,
    2
  ),
  (
    'meiqiu',
    'shelter-sunshine',
    '煤球',
    'cat',
    '田园黑猫',
    '8个月',
    '女生',
    '母',
    '3.1 kg',
    '2.4 km',
    2.4,
    '/src/assets/images/pet-meiqiu.jpg',
    '["/src/assets/images/pet-meiqiu.jpg","/src/assets/images/pet-niangao.jpg","/src/assets/images/pet-meiqiu.jpg"]'::jsonb,
    true,
    '爱蹭人 · 急寻领养',
    '已疫苗',
    false,
    true,
    true,
    '毛发乌黑发亮，喜欢用头蹭人手心，夜间安静不吵闹。',
    '煤球是在公园灌木丛里被发现的小黑猫，虽然外表酷酷的，其实非常爱撒娇。只要蹲下就会主动跑过来踩奶，已接种完猫三联，达龄后救助站可协助安排优惠绝育。',
    '朝阳区',
    false,
    '[{"icon":"verified","title":"三联疫苗","subtitle":"已接种齐全","verified":true},{"icon":"health_and_safety","title":"绝育预约","subtitle":"待达龄绝育","verified":false},{"icon":"medical_services","title":"体内外驱虫","subtitle":"每月按时","verified":true}]'::jsonb,
    '["北京本地稳定住所，全屋封窗且需签订适龄绝育协议","科学喂养，不喂食生冷高盐人类食物"]'::jsonb,
    3
  ),
  (
    'naicha',
    'shelter-zhaomu',
    '奶茶',
    'dog',
    '金毛寻回犬',
    '2岁',
    '女生',
    '母',
    '24.5 kg',
    '3.1 km',
    3.1,
    '/src/assets/images/pet-naicha.jpg',
    '["/src/assets/images/pet-naicha.jpg","/src/assets/images/welcome-hero.jpg","/src/assets/images/pet-naicha.jpg"]'::jsonb,
    false,
    null,
    '已绝育',
    true,
    true,
    true,
    '温顺懂事的大暖女，从不护食，适合有陪伴时间的家庭。',
    '奶茶因原主人出国托付给庇护所重新找家，社会化程度极高，乘坐电梯、汽车都很安静，喜欢捡球游戏。希望能找到能给她充足空间与陪伴的新主人。',
    '顺义区',
    false,
    '[{"icon":"verified","title":"联苗狂犬","subtitle":"已接种齐全","verified":true},{"icon":"health_and_safety","title":"绝育手术","subtitle":"已完成恢复","verified":true},{"icon":"medical_services","title":"体检报告","subtitle":"指标均健康","verified":true}]'::jsonb,
    '["家庭全员同意养大型犬，具备足够活动空间","按时办理年度犬证及免疫，外出全程牵引"]'::jsonb,
    4
  ),
  (
    'zhima',
    'shelter-warm-heart',
    '芝麻',
    'cat',
    '蓝猫串串',
    '10个月',
    '男生',
    '公',
    '3.8 kg',
    '4.0 km',
    4.0,
    '/src/assets/images/pet-zhima.jpg',
    '["/src/assets/images/pet-zhima.jpg","/src/assets/images/pet-meiqiu.jpg","/src/assets/images/pet-zhima.jpg"]'::jsonb,
    false,
    null,
    '已疫苗',
    false,
    true,
    true,
    '圆脸厚毛性格稳重，喜欢晒太阳和逗猫棒，独立不黏人。',
    '芝麻是一只安静乖巧的小蓝猫，平时最喜欢在窗台阳光下打盹。适合上班族领养，独处时也很乖巧，下班回家会到门口迎接你。',
    '东城区',
    false,
    '[{"icon":"verified","title":"三联疫苗","subtitle":"已接种齐全","verified":true},{"icon":"health_and_safety","title":"绝育预约","subtitle":"可预约手术","verified":false},{"icon":"medical_services","title":"体内外驱虫","subtitle":"每月按时","verified":true}]'::jsonb,
    '["北京本地稳定住所，全屋阳台及窗户已封网","领养后需在三个月内完成绝育并发送回访反馈"]'::jsonb,
    5
  )
on conflict (id) do update set
  shelter_id = excluded.shelter_id,
  name = excluded.name,
  species = excluded.species,
  breed = excluded.breed,
  age = excluded.age,
  gender = excluded.gender,
  short_gender = excluded.short_gender,
  weight = excluded.weight,
  distance = excluded.distance,
  distance_km = excluded.distance_km,
  image_url = excluded.image_url,
  gallery = excluded.gallery,
  urgent = excluded.urgent,
  urgent_label = excluded.urgent_label,
  health_badge = excluded.health_badge,
  neutered = excluded.neutered,
  vaccinated = excluded.vaccinated,
  dewormed = excluded.dewormed,
  summary = excluded.summary,
  story = excluded.story,
  district = excluded.district,
  is_spotlight = excluded.is_spotlight,
  health_attributes = excluded.health_attributes,
  requirements = excluded.requirements,
  sort_order = excluded.sort_order;

-- 4. 默认示例收藏
insert into public.favorites (user_id, pet_id)
values
  ('00000000-0000-0000-0000-000000000001', 'niangao'),
  ('00000000-0000-0000-0000-000000000001', 'meiqiu'),
  ('00000000-0000-0000-0000-000000000001', 'naicha'),
  ('00000000-0000-0000-0000-000000000001', 'zhima')
on conflict (user_id, pet_id) do nothing;

-- 5. 默认示例领养申请
insert into public.applications (
  id, user_id, pet_id, code, status_label, status_tone, current_step,
  status_description, housing, experience, submitted_at, action_type
)
values
  (
    'app-1',
    '00000000-0000-0000-0000-000000000001',
    'niangao',
    'AD-20261208',
    '待线下见面',
    'warning',
    3,
    '阳光小院救助站已通过您的初审，建议预约本周六 14:00 线下互动见面。',
    '整租公寓 · 已安装金刚网封窗',
    '有两年科学养猫经验，居家办公时间较多，可每日陪伴喂养。',
    '2026-12-08 10:24',
    'confirm-meeting'
  ),
  (
    'app-2',
    '00000000-0000-0000-0000-000000000001',
    'doubao',
    'AD-20261129',
    '机构初审中',
    'neutral',
    2,
    '城市流浪动物之家正在核对您的居住环境说明，预计 24 小时内反馈结果。',
    '自有住房 · 朝阳区电梯公寓',
    '从小家中养过中型犬，熟悉牵引习惯与日常遛狗作息。',
    '2026-11-29 18:15',
    'view-detail'
  )
on conflict (id) do nothing;

-- 6. 默认示例消息会话与消息
insert into public.message_threads (id, user_id, shelter_id, pet_id, unread_count)
values
  (
    'thread-niangao',
    '00000000-0000-0000-0000-000000000001',
    'shelter-sunshine',
    'niangao',
    1
  ),
  (
    'thread-doubao',
    '00000000-0000-0000-0000-000000000001',
    'shelter-city-home',
    'doubao',
    0
  )
on conflict (id) do nothing;

insert into public.chat_messages (id, thread_id, sender, sender_name, content, timestamp_label)
values
  (
    'msg-1',
    'thread-niangao',
    'staff',
    '陈志远（救助站负责人）',
    '您好！您提交的「年糕」领养申请初审已经通过啦。年糕最近胃口很好，已经准备好三联疫苗本和绝育证明。建议您确认本周六 14:00 过来和它先互动熟悉一下。',
    '10:32'
  ),
  (
    'msg-2',
    'thread-doubao',
    'staff',
    '林晓（送养审核专员）',
    '您好，我们已经收到您关于「豆包」的领养申请（单号 AD-20261129），志愿者正在核对您的居住环境说明，如有疑问会随时在这里与您沟通。',
    '昨天 18:20'
  )
on conflict (id) do nothing;
