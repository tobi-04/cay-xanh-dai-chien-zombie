/* 5 bông hoa may mắn: mỗi bông giấu một số điểm ngẫu nhiên, luôn có 1–2 bông điểm âm
   và ít nhất 1 bông điểm cao (≥ 70) để việc chọn hoa có hồi hộp. */
const pickFrom = arr => arr[Math.floor(Math.random() * arr.length)];
const NEG = [-50, -40, -30, -20, -10];
const POS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const HIGH = [70, 80, 90, 100];

export const FLOWER_COUNT = 5;

export function makeFlowers() {
  const values = [pickFrom(NEG), pickFrom(HIGH)];
  if (Math.random() < .4) values.push(pickFrom(NEG));
  while (values.length < FLOWER_COUNT) values.push(pickFrom(POS));
  for (let i = values.length - 1; i > 0; i--) { // xáo trộn Fisher–Yates
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}
