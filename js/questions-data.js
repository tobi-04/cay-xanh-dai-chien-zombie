/* 9 câu hỏi lấy từ slide "Nhà nước & Cách mạng xã hội" (Nhóm 8), chia 3 vòng × 3 câu như Slide.pptx.
   answer: số thứ tự đáp án đúng (0 = A, 1 = B, 2 = C, 3 = D). */
const Q = (topic, q, options, answer, explain) => ({ topic, q, options, answer, explain });

const ROUND_QUESTIONS = [
  [ // VÒNG 1 — Nguồn gốc, bản chất, đặc trưng, chức năng của nhà nước
    Q('Nguồn gốc nhà nước', 'Theo V.I. Lênin, nhà nước là sản phẩm và biểu hiện của điều gì?',
      ['Sự thỏa thuận tự nguyện giữa các thành viên trong xã hội', 'Những mâu thuẫn giai cấp không thể điều hòa được', 'Ý chí của thần linh ban xuống cho các bộ lạc', 'Nhu cầu quản lý gia đình trong chế độ thị tộc'], 1,
      'Nhà nước ra đời khi xã hội chia thành các giai cấp đối kháng, mâu thuẫn gay gắt đến mức không thể điều hòa. Nguyên nhân sâu xa: lực lượng sản xuất phát triển → có của dư, xuất hiện tư hữu.'),
    Q('Đặc trưng nhà nước', 'Đặc trưng nào sau đây giúp phân biệt nhà nước với tổ chức thị tộc nguyên thủy?',
      ['Quản lý các thành viên theo quan hệ huyết thống', 'Mọi người cùng lao động và hưởng thụ như nhau', 'Quản lý dân cư theo lãnh thổ, không phân biệt huyết thống', 'Người đứng đầu là tù trưởng do cả cộng đồng bầu ra'], 2,
      'Ba đặc trưng của nhà nước: quản lý dân cư theo lãnh thổ; có bộ máy quyền lực chuyên nghiệp mang tính cưỡng chế (quân đội, cảnh sát, tòa án, nhà tù); có hệ thống thuế khóa.'),
    Q('Bản chất nhà nước', 'Xét về bản chất, nhà nước là gì?',
      ['Tổ chức chính trị của giai cấp thống trị về kinh tế, là công cụ chuyên chính', 'Tổ chức đứng trên mọi giai cấp, đại diện đều cho tất cả', 'Tổ chức tự quản của cộng đồng thị tộc nguyên thủy', 'Hiệp hội tự nguyện của những người cùng nghề nghiệp'], 0,
      'Nhà nước là tổ chức chính trị của giai cấp thống trị về kinh tế, dùng để bảo vệ trật tự hiện hành và đàn áp sự phản kháng của giai cấp khác. Không có nhà nước nào đứng trên hoặc đứng ngoài giai cấp.')
  ],
  [ // VÒNG 2 — Kiểu và hình thức nhà nước, 4 "hồ sơ" nhà nước
    Q('Kiểu và hình thức', 'Quân chủ và Cộng hòa là ví dụ của khái niệm nào?',
      ['Kiểu nhà nước', 'Hình thức nhà nước', 'Chức năng nhà nước', 'Bản chất nhà nước'], 1,
      'Kiểu nhà nước trả lời: bộ máy thuộc về giai cấp nào, dựa trên cơ sở kinh tế nào (chủ nô, phong kiến, tư sản…). Hình thức nhà nước là cách tổ chức và thực hiện quyền lực (quân chủ, cộng hòa).'),
    Q('Nhà nước tư sản', 'Nhà nước tư sản gắn với hình thức bóc lột chủ yếu nào?',
      ['Địa tô thu từ nông nô gắn với ruộng đất', 'Sở hữu cả thân thể người nô lệ', 'Cống nạp của các bộ lạc bị chinh phục', 'Giá trị thặng dư từ lao động làm thuê'], 3,
      'Nhà nước tư sản dựa trên chế độ tư hữu tư bản chủ nghĩa; bóc lột qua giá trị thặng dư. Quyền lực được che đậy khéo dưới vỏ bọc “tự do, bình đẳng” nhưng bản chất vẫn là chuyên chính tư sản.'),
    Q('Nhà nước vô sản', 'Vì sao nhà nước vô sản được gọi là “nửa nhà nước”?',
      ['Vì nó chuẩn bị điều kiện để giai cấp mất đi, rồi nhà nước tự tiêu vong', 'Vì nó chỉ quản lý một nửa lãnh thổ quốc gia', 'Vì nó không có quân đội, cảnh sát và tòa án', 'Vì quyền lực được chia đôi giữa tư sản và vô sản'], 0,
      'Nhà nước vô sản là kiểu nhà nước đặc biệt và cuối cùng, dựa trên liên minh công – nông. Sứ mệnh của nó là chuẩn bị điều kiện vật chất và tinh thần để giai cấp biến mất, từ đó nhà nước tự tiêu vong.')
  ],
  [ // VÒNG 3 — Cách mạng xã hội
    Q('Nguồn gốc CMXH', 'Nguyên nhân sâu xa của cách mạng xã hội là gì?',
      ['Sự xuất hiện của một lãnh tụ có tài năng xuất chúng', 'Mâu thuẫn giữa lực lượng sản xuất tiến bộ và quan hệ sản xuất đã lỗi thời', 'Sự can thiệp quân sự của các nước bên ngoài', 'Nạn đói và thiên tai kéo dài nhiều năm'], 1,
      'Nguyên nhân sâu xa: mâu thuẫn kinh tế lên đỉnh điểm — lực lượng sản xuất tiến bộ bị quan hệ sản xuất lỗi thời kìm hãm. Nguyên nhân trực tiếp: đấu tranh giai cấp.'),
    Q('Cách mạng hay đảo chính?', 'Hình thức nào chỉ thay đổi nhóm cầm quyền bằng bạo lực mà KHÔNG làm thay đổi bản chất chế độ xã hội?',
      ['Cách mạng xã hội', 'Cải cách xã hội', 'Tiến hóa xã hội', 'Đảo chính'], 3,
      'Cách mạng xã hội thay đổi căn bản cả hình thái kinh tế – xã hội (VD: Cách mạng Pháp 1789). Tiến hóa: thay đổi dần dần, cục bộ. Cải cách: thay đổi từng bộ phận, thường từ trên xuống (Minh Trị 1868). Đảo chính: chỉ thay nhóm cầm quyền.'),
    Q('Thời cơ cách mạng', '“Thời điểm vàng để phát lệnh Tổng khởi nghĩa” được gọi là gì?',
      ['Tình thế cách mạng', 'Nhân tố chủ quan', 'Thời cơ cách mạng', 'Cải cách xã hội'], 2,
      'Tình thế cách mạng là điều kiện khách quan (khủng hoảng tột đỉnh); nhân tố chủ quan là sự chuẩn bị của giai cấp lãnh đạo; thời cơ cách mạng là lúc hai yếu tố gặp nhau — như Tháng 8/1945.')
  ]
];

/* 3 vòng như Slide.pptx: mỗi vòng một bản đồ, một loại cây, một kiểu tấn công và phần thưởng riêng.
   Tọa độ cây (py = mép trên) và zombie (zx, zy, zh) lấy theo slide 7, 16, 25 trong khung 1280×720. */
const ROUNDS = [
  { name: 'VÒNG 1', map: 'Nhà của bạn', island: 'island-1-house.gif', lawn: 'lawn-bg.jpg',
    plant: 'peashooter.gif', plantX: 294, plantW: 90, attack: 'pea', reward: 'sun',
    qbg: 'question-bg-1.png', qchar: 'char-snow-pea.png', qshooter: 'peashooter.gif', qshooterW: 150,
    lanes: [
      { py: 173, zx: 589, zy: 101, zh: 158, z: 'zombie-walk.gif' },
      { py: 331, zx: 576, zy: 252, zh: 158, z: 'zombie-walk.gif' },
      { py: 490, zx: 499, zy: 425, zh: 158, z: 'zombie-walk.gif' }] },
  { name: 'VÒNG 2', map: 'Ai Cập cổ đại', island: 'island-2-egypt.gif', lawn: 'lawn-egypt-bg.jpg',
    plant: 'twin-sunflower.gif', plantX: 262, plantW: 118, attack: 'ghost', reward: 'leaf',
    qbg: 'question-bg-2.jpg', qchar: 'char-squash.png', qshooter: 'twin-sunflower.gif', qshooterW: 170,
    lanes: [
      { py: 168, zx: 691, zy: 122, zh: 150, z: 'zombie-egypt.gif' },
      { py: 322, zx: 614, zy: 266, zh: 150, z: 'zombie-egypt.gif' },
      { py: 480, zx: 742, zy: 425, zh: 150, z: 'zombie-egypt.gif' }] },
  { name: 'VÒNG 3', map: 'Thành cổ bóng tối', island: 'island-3-dark.gif', lawn: 'lawn-dark-bg.jpg',
    plant: 'fire-peashooter.gif', plantX: 318, plantW: 132, attack: 'comet', reward: 'diamond',
    qbg: 'question-bg-3.jpg', qchar: 'char-pot-peas.png', qshooter: 'fire-peashooter.gif', qshooterW: 200,
    lanes: [
      { py: 128, zx: 760, zy: 70, zh: 170, z: 'zombie-cone.gif' },
      { py: 322, zx: 717, zy: 245, zh: 165, z: 'zombie-walk.gif' },
      { py: 488, zx: 704, zy: 420, zh: 170, z: 'zombie-cone.gif' }] }
];

const POINTS = 100; // mỗi câu đúng; câu sai 0 điểm và không được trả lời lại
const Q_PER_ROUND = 3;
const MAX_SCORE = POINTS * Q_PER_ROUND * 3;
const LETTERS = ['A', 'B', 'C', 'D'];
