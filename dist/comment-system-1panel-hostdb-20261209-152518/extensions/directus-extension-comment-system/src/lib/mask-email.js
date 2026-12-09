import { randomInt } from 'crypto';

const EMAIL_DOMAINS = [
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'yahoo.com',
  'yahoo.co.uk',
  'yahoo.co.jp',
  'icloud.com',
  'me.com',
  'proton.me',
  'live.com',
  'msn.com',
  'aol.com',
  'mail.com',
  'gmx.net',
  'gmx.de',
  'web.de',
  'outlook.de',
  'outlook.fr',
  'ymail.com',
  'rocketmail.com',
  'fastmail.com',
  'tutanota.com',
  'zoho.com',
  'inbox.com',
  'pm.me',
  'protonmail.com',
  'yandex.com',
  'mail.ru',
  'btinternet.com',
  'sky.com',
  'laposte.net',
];

const NAME_PARTS = [
  'alex', 'sam', 'jake', 'luna', 'mia', 'noah', 'emma', 'liam', 'zoe', 'ryan',
  'kate', 'tom', 'amy', 'ben', 'ivy', 'leo', 'nina', 'max', 'ruby', 'jay',
  'chris', 'taylor', 'jordan', 'casey', 'morgan', 'riley', 'avery', 'quinn',
];

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';

function pickChar(pool) {
  return pool[randomInt(pool.length)];
}

function pickRun(pool, min, max) {
  const len = min + randomInt(max - min + 1);
  let out = '';
  for (let i = 0; i < len; i += 1) out += pickChar(pool);
  return out;
}

function pickLetterStartLocal(builder) {
  const local = builder();
  if (/^[a-z]/.test(local)) return local;
  return `${pickChar(LETTERS)}${local}`;
}

function pickName() {
  return NAME_PARTS[randomInt(NAME_PARTS.length)];
}

/** 生成看起来杂乱的假邮箱：多域名、字母数字混排、非统一格式 */
export function generateFakeEmail() {
  const domain = EMAIL_DOMAINS[randomInt(EMAIL_DOMAINS.length)];
  const style = randomInt(10);
  const n1 = pickRun(DIGITS, 1, 3);
  const n2 = pickRun(DIGITS, 2, 5);
  const n3 = pickRun(DIGITS, 2, 4);
  const a = pickName();
  const b = pickName();

  let local = pickLetterStartLocal(() => {
    switch (style) {
      case 0:
        return `${pickRun(LETTERS, 4, 9)}${n2}`;
      case 1:
        return `${a}.${b}`;
      case 2:
        return `${a}_${b}${n3}`;
      case 3:
        return `${a}.${b}${n1}`;
      case 4:
        return `${pickRun(LETTERS, 5, 10)}${n2}`;
      case 5:
        return `${a}${n2}${pickRun(LETTERS, 1, 2)}`;
      case 6:
        return `${a}.${pickRun(LETTERS, 2, 4)}.${n3}`;
      case 7:
        return `${n2}${a}`;
      case 8:
        return `${a}+${b}${n1}`;
      default:
        return `${pickRun(LETTERS, 2, 4)}-${b}-${n3}`;
    }
  });

  if (randomInt(4) === 0) {
    local += String(1978 + randomInt(28));
  }

  return `${local}@${domain}`;
}

/** @deprecated 使用 generateFakeEmail */
export function generateFakeGmailEmail() {
  return generateFakeEmail();
}

/** 公开接口返回时脱敏邮箱（首字符 + ***@域名） */
export function maskEmailForPublic(email) {
  if (!email || typeof email !== 'string') return null;
  const at = email.indexOf('@');
  if (at <= 0) return 'u***';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (!domain) return 'u***';
  return `${local.slice(0, 1)}***@${domain}`;
}
