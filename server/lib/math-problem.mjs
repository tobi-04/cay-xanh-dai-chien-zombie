/* Sinh đề "đua toán" (phép chia viết là ":" như trong sách giáo khoa Việt Nam): 2 phép tính, số từ 1 đến 20, kết quả là số nguyên không âm.
   Kèm 4 đáp án trắc nghiệm, trong đó có đáp án "tính sai thứ tự" để bẫy người vội. */
const OPS = ['+', '−', '×', ':'];
const rand = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));

function apply(a, op, b) {
  if (op === '+') return a + b;
  if (op === '−') return a - b;
  if (op === '×') return a * b;
  return b !== 0 && a % b === 0 ? a / b : NaN; // chỉ nhận phép chia hết
}

const strong = op => op === '×' || op === ':';

/* a op1 b op2 c theo đúng thứ tự ưu tiên (nhân chia trước, cộng trừ sau) */
export function evaluate(a, op1, b, op2, c) {
  if (strong(op2) && !strong(op1)) return apply(a, op1, apply(b, op2, c));
  return apply(apply(a, op1, b), op2, c);
}

/* Tính sai kiểu từ phải sang trái/trái sang phải — lỗi hay gặp khi vội */
function naive(a, op1, b, op2, c) {
  return strong(op2) && !strong(op1) ? apply(apply(a, op1, b), op2, c) : apply(a, op1, apply(b, op2, c));
}

const shuffle = arr => arr.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(([, v]) => v);

export function makeProblem() {
  for (let tries = 0; tries < 2000; tries++) {
    const op1 = OPS[rand(0, 3)], op2 = OPS[rand(0, 3)];
    if (op1 === op2 && strong(op1)) continue; // tránh 3 số nhân/chia liền nhau quá khó
    const a = rand(2, 20), b = rand(2, strong(op1) || strong(op2) ? 12 : 20), c = rand(2, strong(op2) ? 12 : 20);
    const answer = evaluate(a, op1, b, op2, c);
    if (!Number.isInteger(answer) || answer < 0 || answer > 250) continue;
    if (strong(op1) && strong(op2) && answer > 200) continue;
    const pool = new Set([answer]);
    const trap = naive(a, op1, b, op2, c);
    if (Number.isInteger(trap) && trap >= 0 && trap !== answer) pool.add(trap);
    for (const d of shuffle([1, -1, 2, -2, 10, -10, 3, -3, 5])) {
      if (pool.size >= 4) break;
      if (answer + d >= 0) pool.add(answer + d);
    }
    const choices = shuffle([...pool].slice(0, 4));
    return { text: `${a} ${op1} ${b} ${op2} ${c}`, choices, answer: choices.indexOf(answer) };
  }
  throw new Error('Không sinh được đề');
}
